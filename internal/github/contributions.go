package github

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"net/url"
	"slices"
	"strings"
	"time"
)

const (
	maxContributionEventPages  = 3
	maxPushesCheckedPerRepo    = 5
	maxReleaseCandidateRepos   = 20
	contributorReleasesPerPage = 10
	contributionSearchPerPage  = "30"
)

// ContributionKind identifies the category of an external repository contribution.
type ContributionKind string

const (
	// ContributionKindPR is an authored pull request (opened or merged).
	ContributionKindPR ContributionKind = "pr"
	// ContributionKindIssue is an authored issue (opened or closed).
	ContributionKindIssue ContributionKind = "issue"
	// ContributionKindCommit is a direct non-PR commit push.
	ContributionKindCommit ContributionKind = "commit"
	// ContributionKindRelease is a published release containing an authored commit.
	ContributionKindRelease ContributionKind = "release"
)

// Contribution records a recent external contribution in a public repository.
type Contribution struct {
	Kind         ContributionKind
	RepoFullName string
	RepoURL      string
	Action       string
	ActionURL    string
	Description  string
	OccurredAt   time.Time
}

type contributionKey struct {
	repoLower string
	kind      ContributionKind
}

type apiEventPayload struct {
	Head string `json:"head"`
}

type apiCompareResponse struct {
	TotalCommits int                     `json:"total_commits"`
	Commits      []apiContributionCommit `json:"commits"`
}

type apiContributionCommit struct {
	SHA    string                      `json:"sha"`
	Author *apiOwner                   `json:"author"`
	Commit apiContributionCommitDetail `json:"commit"`
}

type apiContributionCommitDetail struct {
	Message string `json:"message"`
}

type apiCommitPull struct {
	Number int `json:"number"`
}

type pushCandidate struct {
	repoFullName string
	headSHA      string
	occurredAt   time.Time
}

type releaseCandidate struct {
	repoFullName string
	occurredAt   time.Time
}

type contributionCollector struct {
	username          string
	cutoff            time.Time
	cutoffDate        string
	excludedSet       map[string]bool
	excludedList      []string
	excludedRepoSet   map[string]bool
	excludedRepoList  []string
	byRepoKind        map[contributionKey]Contribution
	mergedPRURLs      map[string]bool
	closedIssueURLs   map[string]bool
	repoCache         map[string]apiRepo
	repoMissing       map[string]bool
	releaseCandidates map[string]releaseCandidate
}

func newContributionCollector(
	username string,
	cutoff time.Time,
	excludedSet map[string]bool,
	excludedList []string,
	excludedRepoSet map[string]bool,
	excludedRepoList []string,
) *contributionCollector {
	return &contributionCollector{
		username:          username,
		cutoff:            cutoff,
		cutoffDate:        cutoff.Format("2006-01-02"),
		excludedSet:       excludedSet,
		excludedList:      excludedList,
		excludedRepoSet:   excludedRepoSet,
		excludedRepoList:  excludedRepoList,
		byRepoKind:        make(map[contributionKey]Contribution),
		mergedPRURLs:      make(map[string]bool),
		closedIssueURLs:   make(map[string]bool),
		repoCache:         make(map[string]apiRepo),
		repoMissing:       make(map[string]bool),
		releaseCandidates: make(map[string]releaseCandidate),
	}
}

func (s *contributionCollector) isExcluded(repoFullName string) bool {
	if isExcludedRepo(repoFullName, s.excludedSet) {
		return true
	}
	if len(s.excludedRepoSet) == 0 {
		return false
	}
	key := strings.ToLower(strings.Trim(strings.TrimSpace(repoFullName), "/"))
	return s.excludedRepoSet[key]
}

func (s *contributionCollector) noteReleaseCandidate(repoFullName string, at time.Time) {
	key := strings.ToLower(strings.TrimSpace(repoFullName))
	if key == "" {
		return
	}
	existing, ok := s.releaseCandidates[key]
	if !ok || at.After(existing.occurredAt) {
		s.releaseCandidates[key] = releaseCandidate{
			repoFullName: repoFullName,
			occurredAt:   at,
		}
	}
}

func (s *contributionCollector) record(item Contribution) {
	key := contributionKey{
		repoLower: strings.ToLower(strings.TrimSpace(item.RepoFullName)),
		kind:      item.Kind,
	}
	if key.repoLower == "" {
		return
	}
	existing, ok := s.byRepoKind[key]
	if !ok || item.OccurredAt.After(existing.OccurredAt) ||
		(item.OccurredAt.Equal(existing.OccurredAt) && actionPriority(item.Action) > actionPriority(existing.Action)) {
		s.byRepoKind[key] = item
	}
}

func actionPriority(action string) int {
	switch {
	case strings.Contains(action, "merged"), strings.Contains(action, "closed"):
		return 2
	default:
		return 1
	}
}

// FetchRecentContributions gathers recent external public contributions by
// username within the past windowDays (defaulting to 180 when non-positive).
// It combines authored merged/open pull requests, authored closed/open issues,
// direct non-PR PushEvent commits on non-fork repositories, and published
// releases containing a commit authored by username, excluding repositories
// owned by excludeOwners, repositories listed in excludeRepos, private
// repositories, and archived repositories.
// Entries are deduplicated by (repository, kind) and sorted newest first.
func (c *Client) FetchRecentContributions(
	ctx context.Context,
	username string,
	excludeOwners []string,
	excludeRepos []string,
	windowDays, limit int,
) ([]Contribution, error) {
	user := strings.TrimSpace(username)
	if user == "" {
		return nil, errors.New("github: username must not be empty")
	}
	if limit <= 0 {
		return nil, nil
	}
	if windowDays <= 0 {
		windowDays = defaultContributionsWindowDays
	}

	cutoff := c.nowUTC().AddDate(0, 0, -windowDays)
	excludedSet, excludedList := buildExcludedOwners(excludeOwners)
	excludedRepoSet, excludedRepoList := buildExcludedRepos(excludeRepos)
	state := newContributionCollector(user, cutoff, excludedSet, excludedList, excludedRepoSet, excludedRepoList)

	var firstErr error
	recordErr := func(err error) error {
		if err == nil {
			return nil
		}
		if ctx.Err() != nil {
			return err
		}
		if firstErr == nil && !isSearchDegradableError(err) {
			firstErr = err
		}
		return nil
	}

	if err := recordErr(c.collectPRContributions(ctx, state)); err != nil {
		return nil, err
	}
	if err := recordErr(c.collectIssueContributions(ctx, state)); err != nil {
		return nil, err
	}
	if err := recordErr(c.collectDirectCommitContributions(ctx, state)); err != nil {
		return nil, err
	}
	if err := recordErr(c.collectContributorReleaseContributions(ctx, state)); err != nil {
		return nil, err
	}

	if len(state.byRepoKind) == 0 && firstErr != nil {
		return nil, firstErr
	}

	return sortAndSliceContributions(state.byRepoKind, limit), nil
}

func (c *Client) searchContributionIssues(
	ctx context.Context,
	state *contributionCollector,
	terms []string,
	sortField string,
	errLabel string,
) ([]apiSearchIssue, error) {
	allTerms := make([]string, 0, len(terms)+len(state.excludedList)+len(state.excludedRepoList)+3)
	allTerms = append(allTerms, fmt.Sprintf("author:%s", state.username), "is:public", "archived:false")
	allTerms = append(allTerms, terms...)
	for _, owner := range state.excludedList {
		allTerms = append(allTerms, fmt.Sprintf("-user:%s", owner))
	}
	for _, repo := range state.excludedRepoList {
		allTerms = append(allTerms, fmt.Sprintf("-repo:%s", repo))
	}

	q := url.Values{}
	q.Set("q", strings.Join(allTerms, " "))
	q.Set("sort", sortField)
	q.Set("order", "desc")
	q.Set("per_page", contributionSearchPerPage)
	endpoint := fmt.Sprintf("%s/search/issues?%s", c.apiBaseURL(), q.Encode())

	var res apiSearchIssuesResponse
	if _, err := c.getAPIJSON(ctx, endpoint, acceptJSON, &res); err != nil {
		return nil, fmt.Errorf("%s: %w", errLabel, err)
	}
	return res.Items, nil
}

func (c *Client) collectPRContributions(ctx context.Context, state *contributionCollector) error {
	var firstErr error

	mergedItems, err := c.searchContributionIssues(
		ctx,
		state,
		[]string{"type:pr", "is:merged", "merged:>=" + state.cutoffDate},
		"updated",
		fmt.Sprintf("fetch merged pull requests for %s", state.username),
	)
	if err != nil {
		if ctx.Err() != nil {
			return err
		}
		firstErr = err
	} else {
		c.processMergedPRs(state, mergedItems)
	}

	openItems, err := c.searchContributionIssues(
		ctx,
		state,
		[]string{"type:pr", "is:open", "created:>=" + state.cutoffDate},
		"created",
		fmt.Sprintf("fetch open pull requests for %s", state.username),
	)
	if err != nil {
		if ctx.Err() != nil {
			return err
		}
		if firstErr == nil {
			firstErr = err
		}
		return firstErr
	}
	c.processOpenPRs(state, openItems)
	return firstErr
}

func (c *Client) processMergedPRs(state *contributionCollector, items []apiSearchIssue) {
	for _, item := range items {
		repoName := repoFullNameFromURLs(item.RepositoryURL, item.HTMLURL)
		if repoName == "" || state.isExcluded(repoName) {
			continue
		}
		occurredAt := mergedTimestamp(item)
		if occurredAt.IsZero() || occurredAt.Before(state.cutoff) {
			continue
		}
		if key := strings.ToLower(strings.TrimSpace(item.HTMLURL)); key != "" {
			state.mergedPRURLs[key] = true
		}
		state.noteReleaseCandidate(repoName, occurredAt)
		state.record(Contribution{
			Kind:         ContributionKindPR,
			RepoFullName: repoName,
			RepoURL:      repoWebURL(item.HTMLURL, repoName, c.webBaseURL()),
			Action:       formatNumberedAction("PR", item.Number, "merged"),
			ActionURL:    strings.TrimSpace(item.HTMLURL),
			Description:  firstLine(item.Title),
			OccurredAt:   occurredAt,
		})
	}
}

func (c *Client) processOpenPRs(state *contributionCollector, items []apiSearchIssue) {
	for _, item := range items {
		repoName := repoFullNameFromURLs(item.RepositoryURL, item.HTMLURL)
		if repoName == "" || state.isExcluded(repoName) {
			continue
		}
		if key := strings.ToLower(strings.TrimSpace(item.HTMLURL)); key != "" && state.mergedPRURLs[key] {
			continue
		}
		if item.CreatedAt.IsZero() || item.CreatedAt.Before(state.cutoff) {
			continue
		}
		state.record(Contribution{
			Kind:         ContributionKindPR,
			RepoFullName: repoName,
			RepoURL:      repoWebURL(item.HTMLURL, repoName, c.webBaseURL()),
			Action:       formatNumberedAction("PR", item.Number, "opened"),
			ActionURL:    strings.TrimSpace(item.HTMLURL),
			Description:  firstLine(item.Title),
			OccurredAt:   item.CreatedAt,
		})
	}
}

func (c *Client) collectIssueContributions(ctx context.Context, state *contributionCollector) error {
	var firstErr error

	closedItems, err := c.searchContributionIssues(
		ctx,
		state,
		[]string{"type:issue", "is:closed", "closed:>=" + state.cutoffDate},
		"updated",
		fmt.Sprintf("fetch closed issues for %s", state.username),
	)
	if err != nil {
		if ctx.Err() != nil {
			return err
		}
		firstErr = err
	} else {
		c.processClosedIssues(state, closedItems)
	}

	openItems, err := c.searchContributionIssues(
		ctx,
		state,
		[]string{"type:issue", "is:open", "created:>=" + state.cutoffDate},
		"created",
		fmt.Sprintf("fetch open issues for %s", state.username),
	)
	if err != nil {
		if ctx.Err() != nil {
			return err
		}
		if firstErr == nil {
			firstErr = err
		}
		return firstErr
	}
	c.processOpenIssues(state, openItems)
	return firstErr
}

func (c *Client) processClosedIssues(state *contributionCollector, items []apiSearchIssue) {
	for _, item := range items {
		repoName := repoFullNameFromURLs(item.RepositoryURL, item.HTMLURL)
		if repoName == "" || state.isExcluded(repoName) {
			continue
		}
		if item.ClosedAt == nil || item.ClosedAt.IsZero() || item.ClosedAt.Before(state.cutoff) {
			continue
		}
		if key := strings.ToLower(strings.TrimSpace(item.HTMLURL)); key != "" {
			state.closedIssueURLs[key] = true
		}
		state.record(Contribution{
			Kind:         ContributionKindIssue,
			RepoFullName: repoName,
			RepoURL:      repoWebURL(item.HTMLURL, repoName, c.webBaseURL()),
			Action:       formatNumberedAction("Issue", item.Number, "closed"),
			ActionURL:    strings.TrimSpace(item.HTMLURL),
			Description:  firstLine(item.Title),
			OccurredAt:   *item.ClosedAt,
		})
	}
}

func (c *Client) processOpenIssues(state *contributionCollector, items []apiSearchIssue) {
	for _, item := range items {
		repoName := repoFullNameFromURLs(item.RepositoryURL, item.HTMLURL)
		if repoName == "" || state.isExcluded(repoName) {
			continue
		}
		if key := strings.ToLower(strings.TrimSpace(item.HTMLURL)); key != "" && state.closedIssueURLs[key] {
			continue
		}
		if item.CreatedAt.IsZero() || item.CreatedAt.Before(state.cutoff) {
			continue
		}
		state.record(Contribution{
			Kind:         ContributionKindIssue,
			RepoFullName: repoName,
			RepoURL:      repoWebURL(item.HTMLURL, repoName, c.webBaseURL()),
			Action:       formatNumberedAction("Issue", item.Number, "opened"),
			ActionURL:    strings.TrimSpace(item.HTMLURL),
			Description:  firstLine(item.Title),
			OccurredAt:   item.CreatedAt,
		})
	}
}

func (c *Client) collectDirectCommitContributions(ctx context.Context, state *contributionCollector) error {
	pushesByRepo, repoOrder, err := c.fetchExternalPushEvents(ctx, state)
	if err != nil {
		return err
	}

	for _, repoKey := range repoOrder {
		pushes := pushesByRepo[repoKey]
		if len(pushes) == 0 {
			continue
		}
		repo, ok, err := c.fetchCachedRepo(ctx, state, pushes[0].repoFullName)
		if err != nil {
			if ctx.Err() != nil {
				return err
			}
			continue
		}
		if !ok || repo.Private || repo.Archived || repo.Fork {
			continue
		}
		if err := c.recordFirstNonPRPush(ctx, state, repo, pushes); err != nil && ctx.Err() != nil {
			return err
		}
	}
	return nil
}

func (c *Client) fetchExternalPushEvents(
	ctx context.Context,
	state *contributionCollector,
) (map[string][]pushCandidate, []string, error) {
	pushesByRepo := make(map[string][]pushCandidate)
	var repoOrder []string

	nextURL := fmt.Sprintf("%s/users/%s/events/public?per_page=100", c.apiBaseURL(), url.PathEscape(state.username))
	for page := 0; nextURL != "" && page < maxContributionEventPages; page++ {
		var events []apiEvent
		hdr, err := c.getAPIJSON(ctx, nextURL, acceptJSON, &events)
		if err != nil {
			if page == 0 {
				return nil, nil, fmt.Errorf("fetch public events for %s: %w", state.username, err)
			}
			break
		}
		reachedCutoff := appendExternalPushEvents(events, state, pushesByRepo, &repoOrder)
		if reachedCutoff {
			break
		}
		nextURL = parseNextLink(hdr.Get("Link"), c.apiBaseURL())
	}
	return pushesByRepo, repoOrder, nil
}

func appendExternalPushEvents(
	events []apiEvent,
	state *contributionCollector,
	pushesByRepo map[string][]pushCandidate,
	repoOrder *[]string,
) bool {
	for _, ev := range events {
		if ev.CreatedAt.Before(state.cutoff) {
			return true
		}
		if ev.Type != "PushEvent" {
			continue
		}
		repoName := strings.TrimSpace(ev.Repo.Name)
		headSHA := strings.TrimSpace(ev.Payload.Head)
		if repoName == "" || headSHA == "" || state.isExcluded(repoName) {
			continue
		}
		key := strings.ToLower(repoName)
		if _, seen := pushesByRepo[key]; !seen {
			*repoOrder = append(*repoOrder, key)
		}
		if len(pushesByRepo[key]) < maxPushesCheckedPerRepo {
			pushesByRepo[key] = append(pushesByRepo[key], pushCandidate{
				repoFullName: repoName,
				headSHA:      headSHA,
				occurredAt:   ev.CreatedAt,
			})
		}
	}
	return false
}

func (c *Client) recordFirstNonPRPush(
	ctx context.Context,
	state *contributionCollector,
	repo apiRepo,
	pushes []pushCandidate,
) error {
	repoFull := repo.FullName
	if repoFull == "" {
		repoFull = pushes[0].repoFullName
	}
	repoURL := repo.HTMLURL
	if repoURL == "" {
		repoURL = fmt.Sprintf("%s/%s", c.webBaseURL(), repoFull)
	}

	for _, push := range pushes {
		hasPR, err := c.commitHasPullRequest(ctx, repoFull, push.headSHA)
		if err != nil {
			if ctx.Err() != nil {
				return err
			}
			continue
		}
		if hasPR {
			continue
		}

		subject := c.fetchCommitSubject(ctx, repoFull, push.headSHA)
		if subject == "" {
			subject = strings.TrimSpace(repo.Description)
		}
		state.noteReleaseCandidate(repoFull, push.occurredAt)
		state.record(Contribution{
			Kind:         ContributionKindCommit,
			RepoFullName: repoFull,
			RepoURL:      repoURL,
			Action:       fmt.Sprintf("`%s` committed", shortSHA(push.headSHA)),
			ActionURL:    fmt.Sprintf("%s/commit/%s", strings.TrimRight(repoURL, "/"), url.PathEscape(push.headSHA)),
			Description:  subject,
			OccurredAt:   push.occurredAt,
		})
		return nil
	}
	return nil
}

func (c *Client) commitHasPullRequest(ctx context.Context, fullName, sha string) (bool, error) {
	owner, repo, err := splitRepoFullName(fullName)
	if err != nil {
		return false, err
	}
	endpoint := fmt.Sprintf(
		"%s/repos/%s/%s/commits/%s/pulls",
		c.apiBaseURL(),
		url.PathEscape(owner),
		url.PathEscape(repo),
		url.PathEscape(sha),
	)
	var pulls []apiCommitPull
	if _, err := c.getAPIJSON(ctx, endpoint, acceptJSON, &pulls); err != nil {
		if errors.Is(err, ErrNotFound) {
			return false, nil
		}
		return false, err
	}
	return len(pulls) > 0, nil
}

func (c *Client) fetchCommitSubject(ctx context.Context, fullName, sha string) string {
	owner, repo, err := splitRepoFullName(fullName)
	if err != nil {
		return ""
	}
	endpoint := fmt.Sprintf(
		"%s/repos/%s/%s/commits/%s",
		c.apiBaseURL(),
		url.PathEscape(owner),
		url.PathEscape(repo),
		url.PathEscape(sha),
	)
	var commit apiContributionCommit
	if _, err := c.getAPIJSON(ctx, endpoint, acceptJSON, &commit); err != nil {
		return ""
	}
	return firstLine(commit.Commit.Message)
}

func (c *Client) collectContributorReleaseContributions(ctx context.Context, state *contributionCollector) error {
	candidates := make([]releaseCandidate, 0, len(state.releaseCandidates))
	for _, cand := range state.releaseCandidates {
		candidates = append(candidates, cand)
	}
	slices.SortFunc(candidates, func(a, b releaseCandidate) int {
		if !a.occurredAt.Equal(b.occurredAt) {
			if a.occurredAt.After(b.occurredAt) {
				return -1
			}
			return 1
		}
		return cmp.Compare(a.repoFullName, b.repoFullName)
	})
	if len(candidates) > maxReleaseCandidateRepos {
		candidates = candidates[:maxReleaseCandidateRepos]
	}

	for _, cand := range candidates {
		repo, ok, err := c.fetchCachedRepo(ctx, state, cand.repoFullName)
		if err != nil {
			if ctx.Err() != nil {
				return err
			}
			continue
		}
		if !ok || repo.Private || repo.Archived {
			continue
		}
		if err := c.recordNewestContributorRelease(ctx, state, repo); err != nil && ctx.Err() != nil {
			return err
		}
	}
	return nil
}

func (c *Client) recordNewestContributorRelease(
	ctx context.Context,
	state *contributionCollector,
	repo apiRepo,
) error {
	owner, name, err := splitRepoFullName(repo.FullName)
	if err != nil {
		return nil
	}
	endpoint := fmt.Sprintf(
		"%s/repos/%s/%s/releases?per_page=%d",
		c.apiBaseURL(),
		url.PathEscape(owner),
		url.PathEscape(name),
		contributorReleasesPerPage,
	)
	var rawReleases []apiRelease
	if _, err := c.getAPIJSON(ctx, endpoint, acceptJSON, &rawReleases); err != nil {
		if ctx.Err() != nil {
			return err
		}
		return nil
	}

	stable := filterStableReleases(rawReleases)
	repoURL := repo.HTMLURL
	if repoURL == "" {
		repoURL = fmt.Sprintf("%s/%s", c.webBaseURL(), repo.FullName)
	}

	for i, rel := range stable {
		publishedAt := releaseTimestamp(rel)
		if publishedAt.IsZero() || publishedAt.Before(state.cutoff) {
			break
		}
		var prevTag string
		var prevDate time.Time
		if i+1 < len(stable) {
			prevTag = stable[i+1].TagName
			prevDate = releaseTimestamp(stable[i+1])
		} else if len(rawReleases) >= contributorReleasesPerPage {
			break
		}
		included, err := c.releaseIncludesAuthor(ctx, repo.FullName, prevTag, rel.TagName, prevDate, state.username)
		if err != nil {
			if ctx.Err() != nil {
				return err
			}
			continue
		}
		if !included {
			continue
		}

		releaseURL := strings.TrimSpace(rel.HTMLURL)
		if releaseURL == "" {
			releaseURL = fmt.Sprintf("%s/releases/tag/%s", strings.TrimRight(repoURL, "/"), url.PathEscape(rel.TagName))
		}
		state.record(Contribution{
			Kind:         ContributionKindRelease,
			RepoFullName: repo.FullName,
			RepoURL:      repoURL,
			Action:       fmt.Sprintf("`%s` released", rel.TagName),
			ActionURL:    releaseURL,
			Description:  strings.TrimSpace(repo.Description),
			OccurredAt:   publishedAt,
		})
		return nil
	}
	return nil
}

func filterStableReleases(raw []apiRelease) []apiRelease {
	stable := make([]apiRelease, 0, len(raw))
	for _, rel := range raw {
		if rel.Draft || rel.Prerelease || strings.TrimSpace(rel.TagName) == "" {
			continue
		}
		stable = append(stable, rel)
	}
	return stable
}

func (c *Client) releaseIncludesAuthor(
	ctx context.Context,
	fullName, prevTag, tag string,
	prevDate time.Time,
	username string,
) (bool, error) {
	owner, repo, err := splitRepoFullName(fullName)
	if err != nil {
		return false, err
	}

	if prevTag != "" {
		compareURL := fmt.Sprintf(
			"%s/repos/%s/%s/compare/%s...%s",
			c.apiBaseURL(),
			url.PathEscape(owner),
			url.PathEscape(repo),
			url.PathEscape(prevTag),
			url.PathEscape(tag),
		)
		var cmpRes apiCompareResponse
		if _, err := c.getAPIJSON(ctx, compareURL, acceptJSON, &cmpRes); err == nil {
			if commitsContainAuthor(cmpRes.Commits, username) {
				return true, nil
			}
			if cmpRes.TotalCommits <= len(cmpRes.Commits) {
				return false, nil
			}
		} else if ctx.Err() != nil {
			return false, err
		}
	}

	q := url.Values{}
	q.Set("sha", tag)
	q.Set("author", username)
	q.Set("per_page", "1")
	if !prevDate.IsZero() {
		q.Set("since", prevDate.UTC().Format(time.RFC3339))
	}
	commitsURL := fmt.Sprintf(
		"%s/repos/%s/%s/commits?%s",
		c.apiBaseURL(),
		url.PathEscape(owner),
		url.PathEscape(repo),
		q.Encode(),
	)
	var commits []apiContributionCommit
	if _, err := c.getAPIJSON(ctx, commitsURL, acceptJSON, &commits); err != nil {
		if errors.Is(err, ErrNotFound) {
			return false, nil
		}
		return false, err
	}
	return len(commits) > 0, nil
}

func commitsContainAuthor(commits []apiContributionCommit, username string) bool {
	for _, commit := range commits {
		if commit.Author != nil && strings.EqualFold(strings.TrimSpace(commit.Author.Login), username) {
			return true
		}
	}
	return false
}

func (c *Client) fetchCachedRepo(
	ctx context.Context,
	state *contributionCollector,
	fullName string,
) (apiRepo, bool, error) {
	key := strings.ToLower(strings.TrimSpace(fullName))
	if key == "" || state.repoMissing[key] {
		return apiRepo{}, false, nil
	}
	if cached, ok := state.repoCache[key]; ok {
		return cached, true, nil
	}
	repo, err := c.fetchAPIRepo(ctx, fullName)
	if err != nil {
		if errors.Is(err, ErrNotFound) || errors.Is(err, ErrInvalidRepo) {
			state.repoMissing[key] = true
			return apiRepo{}, false, nil
		}
		return apiRepo{}, false, err
	}
	if strings.TrimSpace(repo.FullName) == "" {
		repo.FullName = fullName
	}
	state.repoCache[key] = repo
	return repo, true, nil
}

func sortAndSliceContributions(byRepoKind map[contributionKey]Contribution, limit int) []Contribution {
	contributions := make([]Contribution, 0, len(byRepoKind))
	for _, item := range byRepoKind {
		contributions = append(contributions, item)
	}
	slices.SortFunc(contributions, func(a, b Contribution) int {
		if !a.OccurredAt.Equal(b.OccurredAt) {
			if a.OccurredAt.After(b.OccurredAt) {
				return -1
			}
			return 1
		}
		if c := cmp.Compare(a.RepoFullName, b.RepoFullName); c != 0 {
			return c
		}
		if c := cmp.Compare(kindRank(a.Kind), kindRank(b.Kind)); c != 0 {
			return c
		}
		return cmp.Compare(a.Action, b.Action)
	})
	if len(contributions) > limit {
		contributions = contributions[:limit]
	}
	return contributions
}

func kindRank(kind ContributionKind) int {
	switch kind {
	case ContributionKindRelease:
		return 0
	case ContributionKindPR:
		return 1
	case ContributionKindCommit:
		return 2
	case ContributionKindIssue:
		return 3
	default:
		return 4
	}
}

func mergedTimestamp(item apiSearchIssue) time.Time {
	if item.PullRequest != nil && item.PullRequest.MergedAt != nil && !item.PullRequest.MergedAt.IsZero() {
		return *item.PullRequest.MergedAt
	}
	if item.ClosedAt != nil && !item.ClosedAt.IsZero() {
		return *item.ClosedAt
	}
	return time.Time{}
}

func releaseTimestamp(rel apiRelease) time.Time {
	if !rel.PublishedAt.IsZero() {
		return rel.PublishedAt
	}
	return rel.CreatedAt
}

func repoWebURL(itemHTMLURL, repoFullName, webBase string) string {
	if u, err := url.Parse(strings.TrimSpace(itemHTMLURL)); err == nil && u.Scheme != "" && u.Host != "" {
		return fmt.Sprintf("%s://%s/%s", u.Scheme, u.Host, repoFullName)
	}
	return fmt.Sprintf("%s/%s", webBase, repoFullName)
}

func formatNumberedAction(noun string, number int, verb string) string {
	if number > 0 {
		return fmt.Sprintf("%s #%d %s", noun, number, verb)
	}
	return fmt.Sprintf("%s %s", noun, verb)
}

func shortSHA(sha string) string {
	trimmed := strings.TrimSpace(sha)
	if len(trimmed) > 7 {
		return trimmed[:7]
	}
	return trimmed
}

func firstLine(s string) string {
	trimmed := strings.TrimSpace(s)
	if idx := strings.IndexAny(trimmed, "\r\n"); idx >= 0 {
		return strings.TrimSpace(trimmed[:idx])
	}
	return trimmed
}

func buildExcludedOwners(excludeOwners []string) (map[string]bool, []string) {
	excluded := make(map[string]bool, len(excludeOwners))
	ordered := make([]string, 0, len(excludeOwners))
	for _, raw := range excludeOwners {
		owner := strings.ToLower(strings.TrimSpace(raw))
		if owner == "" || excluded[owner] {
			continue
		}
		excluded[owner] = true
		ordered = append(ordered, owner)
	}
	return excluded, ordered
}

func buildExcludedRepos(excludeRepos []string) (map[string]bool, []string) {
	excluded := make(map[string]bool, len(excludeRepos))
	ordered := make([]string, 0, len(excludeRepos))
	for _, raw := range excludeRepos {
		repo := strings.ToLower(strings.Trim(strings.TrimSpace(raw), "/"))
		if repo == "" || !strings.Contains(repo, "/") || excluded[repo] {
			continue
		}
		excluded[repo] = true
		ordered = append(ordered, repo)
	}
	return excluded, ordered
}

func isExcludedRepo(repoFullName string, excluded map[string]bool) bool {
	if len(excluded) == 0 {
		return false
	}
	trimmed := strings.Trim(strings.TrimSpace(repoFullName), "/")
	owner, _, hasSlash := strings.Cut(trimmed, "/")
	if !hasSlash || owner == "" {
		return false
	}
	return excluded[strings.ToLower(owner)]
}
