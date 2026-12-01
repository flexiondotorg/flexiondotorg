package github

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const defaultRepoStatsConcurrency = 4

var linkLastRe = regexp.MustCompile(`<([^>]+)>;\s*rel="last"`)

// RepoStats holds per-repository commit, issue, pull request, and contributor
// counts fetched from GitHub REST endpoints.
type RepoStats struct {
	Commits      int
	LastCommitAt time.Time
	HasIssues    bool
	OpenIssues   int
	ClosedIssues *int
	OpenPRs      int
	ClosedPRs    int
	Contributors int
}

// RepoStatsRequest identifies one repository and its metadata inputs for
// batch per-repository stats enrichment.
type RepoStatsRequest struct {
	FullName        string
	OpenIssuesCount int
	HasIssues       bool
}

type apiCommit struct {
	Commit apiCommitDetail `json:"commit"`
}

type apiCommitDetail struct {
	Committer apiCommitActor `json:"committer"`
	Author    apiCommitActor `json:"author"`
}

type apiCommitActor struct {
	Date time.Time `json:"date"`
}

// FetchRepoStats retrieves per-repository commit count, latest commit timestamp,
// contributor count, open and closed pull request counts, derived open issue
// count, and optional closed issue count from GitHub REST endpoints.
//
// Search rate-limit or permission failures (HTTP 403, 422, 429) leave
// ClosedIssues nil without failing the remaining statistics.
func (c *Client) FetchRepoStats(
	ctx context.Context,
	fullName string,
	openIssuesCount int,
	hasIssues bool,
) (RepoStats, error) {
	return c.fetchRepoStats(ctx, fullName, openIssuesCount, hasIssues, nil)
}

// FetchRepoStatsBatch fetches per-repository statistics for reqs using bounded
// concurrency. Errors are returned per repository without aborting the rest,
// and the first Search API rate-limit response disables further closed-issue
// search queries for the remainder of the batch.
func (c *Client) FetchRepoStatsBatch(
	ctx context.Context,
	reqs []RepoStatsRequest,
	concurrency int,
) (map[string]RepoStats, []error) {
	if len(reqs) == 0 {
		return nil, nil
	}
	if concurrency <= 0 {
		concurrency = defaultRepoStatsConcurrency
	}
	workers := min(concurrency, len(reqs))

	type slotResult struct {
		key   string
		stats RepoStats
		err   error
	}

	results := make([]slotResult, len(reqs))
	jobs := make(chan int, len(reqs))
	for i := range reqs {
		jobs <- i
	}
	close(jobs)

	var searchLimited atomic.Bool
	var wg sync.WaitGroup
	wg.Add(workers)
	for range workers {
		go func() {
			defer wg.Done()
			for idx := range jobs {
				req := reqs[idx]
				key := strings.ToLower(strings.TrimSpace(req.FullName))
				if key == "" {
					continue
				}
				stats, err := c.fetchRepoStats(ctx, req.FullName, req.OpenIssuesCount, req.HasIssues, &searchLimited)
				results[idx] = slotResult{key: key, stats: stats, err: err}
			}
		}()
	}
	wg.Wait()

	out := make(map[string]RepoStats, len(reqs))
	var errs []error
	for _, res := range results {
		if res.key == "" {
			continue
		}
		if res.err != nil {
			errs = append(errs, fmt.Errorf("%s: %w", res.key, res.err))
			continue
		}
		out[res.key] = res.stats
	}
	return out, errs
}

func (c *Client) fetchRepoStats(
	ctx context.Context,
	fullName string,
	openIssuesCount int,
	hasIssues bool,
	searchLimited *atomic.Bool,
) (RepoStats, error) {
	owner, repo, err := splitRepoFullName(fullName)
	if err != nil {
		return RepoStats{}, err
	}

	commits, lastCommitAt, err := c.fetchCommitStats(ctx, owner, repo)
	if err != nil {
		return RepoStats{}, err
	}

	contributorsURL := fmt.Sprintf(
		"%s/repos/%s/%s/contributors?per_page=1&anon=false",
		c.apiBaseURL(), url.PathEscape(owner), url.PathEscape(repo),
	)
	contributors, err := c.fetchPaginatedCount(ctx, contributorsURL)
	if err != nil {
		return RepoStats{}, fmt.Errorf("fetch contributors for %s: %w", fullName, err)
	}

	openPRsURL := fmt.Sprintf(
		"%s/repos/%s/%s/pulls?state=open&per_page=1",
		c.apiBaseURL(), url.PathEscape(owner), url.PathEscape(repo),
	)
	openPRs, err := c.fetchPaginatedCount(ctx, openPRsURL)
	if err != nil {
		return RepoStats{}, fmt.Errorf("fetch open pull requests for %s: %w", fullName, err)
	}

	closedPRsURL := fmt.Sprintf(
		"%s/repos/%s/%s/pulls?state=closed&per_page=1",
		c.apiBaseURL(), url.PathEscape(owner), url.PathEscape(repo),
	)
	closedPRs, err := c.fetchPaginatedCount(ctx, closedPRsURL)
	if err != nil {
		return RepoStats{}, fmt.Errorf("fetch closed pull requests for %s: %w", fullName, err)
	}

	openIssues := 0
	var closedIssues *int
	if hasIssues {
		openIssues = max(0, openIssuesCount-openPRs)
		if searchLimited == nil || !searchLimited.Load() {
			count, limited := c.fetchRepoClosedIssues(ctx, owner, repo)
			if limited && searchLimited != nil {
				searchLimited.Store(true)
			}
			closedIssues = count
		}
	}

	return RepoStats{
		Commits:      commits,
		LastCommitAt: lastCommitAt,
		HasIssues:    hasIssues,
		OpenIssues:   openIssues,
		ClosedIssues: closedIssues,
		OpenPRs:      openPRs,
		ClosedPRs:    closedPRs,
		Contributors: contributors,
	}, nil
}

func (c *Client) fetchCommitStats(ctx context.Context, owner, repo string) (int, time.Time, error) {
	endpoint := fmt.Sprintf(
		"%s/repos/%s/%s/commits?per_page=1",
		c.apiBaseURL(), url.PathEscape(owner), url.PathEscape(repo),
	)
	var items []apiCommit
	hdr, empty, err := c.getRepoStatPage(ctx, endpoint, &items)
	if err != nil {
		return 0, time.Time{}, fmt.Errorf("fetch commits for %s/%s: %w", owner, repo, err)
	}
	if empty {
		return 0, time.Time{}, nil
	}

	count := len(items)
	if lastPage, ok := parseLastPage(hdr.Get("Link")); ok {
		count = lastPage
	}

	var latest time.Time
	if len(items) > 0 {
		latest = items[0].Commit.Committer.Date
		if latest.IsZero() {
			latest = items[0].Commit.Author.Date
		}
	}
	return count, latest, nil
}

func (c *Client) fetchPaginatedCount(ctx context.Context, endpoint string) (int, error) {
	var items []json.RawMessage
	hdr, empty, err := c.getRepoStatPage(ctx, endpoint, &items)
	if err != nil {
		return 0, err
	}
	if empty {
		return 0, nil
	}
	if lastPage, ok := parseLastPage(hdr.Get("Link")); ok {
		return lastPage, nil
	}
	return len(items), nil
}

func (c *Client) fetchRepoClosedIssues(ctx context.Context, owner, repo string) (*int, bool) {
	count, err := c.fetchSearchIssuesCount(
		ctx,
		fmt.Sprintf("repo:%s/%s type:issue state:closed", owner, repo),
		fmt.Sprintf("closed issue count for %s/%s", owner, repo),
	)
	if err != nil {
		return nil, isSearchDegradableError(err)
	}
	return &count, false
}

func (c *Client) getRepoStatPage(ctx context.Context, endpoint string, out any) (http.Header, bool, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, false, fmt.Errorf("create request for %s: %w", endpoint, err)
	}
	req.Header.Set("Accept", acceptJSON)
	req.Header.Set("User-Agent", c.userAgent())
	req.Header.Set("X-GitHub-Api-Version", apiVersion)
	if tok := c.token(); tok != "" {
		req.Header.Set("Authorization", "Bearer "+tok)
	}

	resp, err := c.httpClient().Do(req)
	if err != nil {
		return nil, false, fmt.Errorf("request %s: %w", endpoint, err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode == http.StatusNoContent || resp.StatusCode == http.StatusConflict {
		return resp.Header, true, nil
	}
	if resp.StatusCode == http.StatusNotFound {
		return resp.Header, false, fmt.Errorf("%s: %w", endpoint, ErrNotFound)
	}
	if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return resp.Header, false, &apiStatusError{
			Endpoint:   endpoint,
			StatusCode: resp.StatusCode,
			Body:       strings.TrimSpace(string(body)),
		}
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxJSONBodyBytes+1))
	if err != nil {
		return resp.Header, false, fmt.Errorf("read response from %s: %w", endpoint, err)
	}
	if len(data) > maxJSONBodyBytes {
		return resp.Header, false, fmt.Errorf("response from %s exceeds %d bytes", endpoint, maxJSONBodyBytes)
	}
	if len(strings.TrimSpace(string(data))) == 0 {
		return resp.Header, true, nil
	}
	if err := json.Unmarshal(data, out); err != nil {
		return resp.Header, false, fmt.Errorf("decode response from %s: %w", endpoint, err)
	}
	return resp.Header, false, nil
}

func parseLastPage(headerVal string) (int, bool) {
	if headerVal == "" {
		return 0, false
	}
	m := linkLastRe.FindStringSubmatch(headerVal)
	if len(m) < 2 {
		return 0, false
	}
	parsed, err := url.Parse(strings.TrimSpace(m[1]))
	if err != nil {
		return 0, false
	}
	rawPage := strings.TrimSpace(parsed.Query().Get("page"))
	if rawPage == "" {
		return 0, false
	}
	page, err := strconv.Atoi(rawPage)
	if err != nil || page <= 0 {
		return 0, false
	}
	return page, true
}
