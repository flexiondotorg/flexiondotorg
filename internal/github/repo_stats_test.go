package github

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestParseLastPage(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name   string
		header string
		want   int
		ok     bool
	}{
		{
			name:   "standard next and last",
			header: `<https://api.github.com/repos/quickemu-project/quickemu/commits?per_page=1&page=2>; rel="next", <https://api.github.com/repos/quickemu-project/quickemu/commits?per_page=1&page=2336>; rel="last"`,
			want:   2336,
			ok:     true,
		},
		{
			name:   "page parameter first",
			header: `<https://api.github.com/repos/a/b/pulls?page=42&state=closed&per_page=1>; rel="last"`,
			want:   42,
			ok:     true,
		},
		{
			name:   "no last link",
			header: `<https://api.github.com/repos/a/b/commits?page=1>; rel="prev"`,
			want:   0,
			ok:     false,
		},
		{
			name:   "empty header",
			header: "",
			want:   0,
			ok:     false,
		},
		{
			name:   "non-positive page rejected",
			header: `<https://api.github.com/repos/a/b/commits?page=0>; rel="last"`,
			want:   0,
			ok:     false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			got, ok := parseLastPage(tc.header)
			if ok != tc.ok || got != tc.want {
				t.Errorf("parseLastPage(%q) = (%d, %v), want (%d, %v)", tc.header, got, ok, tc.want, tc.ok)
			}
		})
	}
}

func TestFetchRepoStatsCompleteAndEdgeCases(t *testing.T) {
	t.Parallel()

	committerTime := time.Date(2026, 11, 20, 15, 30, 0, 0, time.UTC)
	authorTime := time.Date(2026, 11, 18, 9, 0, 0, 0, time.UTC)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/repos/quickemu-project/quickemu/commits":
			w.Header().Set("Link", `<https://api.github.com/repos/quickemu-project/quickemu/commits?per_page=1&page=2>; rel="next", <https://api.github.com/repos/quickemu-project/quickemu/commits?per_page=1&page=2336>; rel="last"`)
			_ = json.NewEncoder(w).Encode([]map[string]any{
				{"commit": map[string]any{
					"committer": map[string]any{"date": committerTime},
					"author":    map[string]any{"date": authorTime},
				}},
			})
		case "/repos/quickemu-project/quickemu/contributors":
			w.Header().Set("Link", `<https://api.github.com/repos/quickemu-project/quickemu/contributors?per_page=1&anon=false&page=151>; rel="last"`)
			_ = json.NewEncoder(w).Encode([]map[string]any{{"login": "flexiondotorg"}})
		case "/repos/quickemu-project/quickemu/pulls":
			if r.URL.Query().Get("state") == "open" {
				w.Header().Set("Link", `<https://api.github.com/repos/quickemu-project/quickemu/pulls?state=open&per_page=1&page=12>; rel="last"`)
				_ = json.NewEncoder(w).Encode([]map[string]any{{"id": 1}})
				return
			}
			w.Header().Set("Link", `<https://api.github.com/repos/quickemu-project/quickemu/pulls?state=closed&per_page=1&page=410>; rel="last"`)
			_ = json.NewEncoder(w).Encode([]map[string]any{{"id": 2}})
		case "/search/issues":
			q := r.URL.Query().Get("q")
			if strings.Contains(q, "quickemu-project/quickemu") {
				_ = json.NewEncoder(w).Encode(map[string]any{"total_count": 789})
				return
			}
			if strings.Contains(q, "wimpysworld/zero-closed") {
				_ = json.NewEncoder(w).Encode(map[string]any{"total_count": 0})
				return
			}
			if strings.Contains(q, "wimpysworld/rate-limited") {
				w.WriteHeader(http.StatusTooManyRequests)
				_, _ = w.Write([]byte(`{"message":"rate limit exceeded"}`))
				return
			}
			http.NotFound(w, r)

		// Empty repo: 409 on commits, 204 on contributors, empty arrays on pulls, has_issues=false.
		case "/repos/wimpysworld/empty-repo/commits":
			w.WriteHeader(http.StatusConflict)
		case "/repos/wimpysworld/empty-repo/contributors":
			w.WriteHeader(http.StatusNoContent)
		case "/repos/wimpysworld/empty-repo/pulls":
			_ = json.NewEncoder(w).Encode([]any{})

		// Single-item pages (no Link header) + author date fallback + 0 closed issues.
		case "/repos/wimpysworld/zero-closed/commits":
			_ = json.NewEncoder(w).Encode([]map[string]any{
				{"commit": map[string]any{
					"author": map[string]any{"date": authorTime},
				}},
			})
		case "/repos/wimpysworld/zero-closed/contributors":
			_ = json.NewEncoder(w).Encode([]map[string]any{{"login": "flexiondotorg"}})
		case "/repos/wimpysworld/zero-closed/pulls":
			if r.URL.Query().Get("state") == "open" {
				_ = json.NewEncoder(w).Encode([]map[string]any{{"id": 1}})
				return
			}
			_ = json.NewEncoder(w).Encode([]any{})

		// Search rate-limited repo: core endpoints succeed, search returns 429.
		case "/repos/wimpysworld/rate-limited/commits":
			_ = json.NewEncoder(w).Encode([]map[string]any{
				{"commit": map[string]any{
					"committer": map[string]any{"date": committerTime},
				}},
			})
		case "/repos/wimpysworld/rate-limited/contributors":
			_ = json.NewEncoder(w).Encode([]map[string]any{{"login": "flexiondotorg"}})
		case "/repos/wimpysworld/rate-limited/pulls":
			_ = json.NewEncoder(w).Encode([]any{})

		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)

	client := &Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		Token:      "test-token",
	}

	t.Run("paginated counts and derived open issues", func(t *testing.T) {
		got, err := client.FetchRepoStats(context.Background(), "quickemu-project/quickemu", 52, true)
		if err != nil {
			t.Fatalf("FetchRepoStats error: %v", err)
		}
		if got.Commits != 2336 || !got.LastCommitAt.Equal(committerTime) {
			t.Errorf("commits = (%d, %v), want (2336, %v)", got.Commits, got.LastCommitAt, committerTime)
		}
		if got.Contributors != 151 {
			t.Errorf("contributors = %d, want 151", got.Contributors)
		}
		if got.OpenPRs != 12 || got.ClosedPRs != 410 {
			t.Errorf("PRs = (%d, %d), want (12, 410)", got.OpenPRs, got.ClosedPRs)
		}
		if !got.HasIssues || got.OpenIssues != 40 {
			t.Errorf("issues = (has=%v, open=%d), want (true, 40)", got.HasIssues, got.OpenIssues)
		}
		if got.ClosedIssues == nil || *got.ClosedIssues != 789 {
			t.Errorf("closed issues = %v, want 789", got.ClosedIssues)
		}
	})

	t.Run("empty repo 409 and 204 with issues disabled", func(t *testing.T) {
		got, err := client.FetchRepoStats(context.Background(), "wimpysworld/empty-repo", 5, false)
		if err != nil {
			t.Fatalf("FetchRepoStats error: %v", err)
		}
		if got.Commits != 0 || !got.LastCommitAt.IsZero() || got.Contributors != 0 || got.OpenPRs != 0 || got.ClosedPRs != 0 {
			t.Errorf("expected all zeroes for empty repo, got %+v", got)
		}
		if got.HasIssues || got.OpenIssues != 0 || got.ClosedIssues != nil {
			t.Errorf("expected issues disabled and nil closed issues, got %+v", got)
		}
	})

	t.Run("single item fallback, author date, and explicit zero closed issues", func(t *testing.T) {
		// openIssuesCount (0) < openPRs (1) clamps OpenIssues to 0.
		got, err := client.FetchRepoStats(context.Background(), "wimpysworld/zero-closed", 0, true)
		if err != nil {
			t.Fatalf("FetchRepoStats error: %v", err)
		}
		if got.Commits != 1 || !got.LastCommitAt.Equal(authorTime) {
			t.Errorf("commits = (%d, %v), want (1, %v)", got.Commits, got.LastCommitAt, authorTime)
		}
		if got.Contributors != 1 || got.OpenPRs != 1 || got.ClosedPRs != 0 || got.OpenIssues != 0 {
			t.Errorf("unexpected single-item counts: %+v", got)
		}
		if got.ClosedIssues == nil || *got.ClosedIssues != 0 {
			t.Errorf("expected non-nil *int(0) for ClosedIssues, got %v", got.ClosedIssues)
		}
	})

	t.Run("search 429 degrades ClosedIssues to nil without failing", func(t *testing.T) {
		got, err := client.FetchRepoStats(context.Background(), "wimpysworld/rate-limited", 7, true)
		if err != nil {
			t.Fatalf("FetchRepoStats should degrade on search 429, got error: %v", err)
		}
		if got.Commits != 1 || got.OpenIssues != 7 || got.ClosedIssues != nil {
			t.Errorf("unexpected degraded stats: %+v", got)
		}
	})

	t.Run("invalid repo name returns ErrInvalidRepo", func(t *testing.T) {
		_, err := client.FetchRepoStats(context.Background(), "not-a-repo", 0, false)
		if !errors.Is(err, ErrInvalidRepo) {
			t.Errorf("err = %v, want ErrInvalidRepo", err)
		}
	})
}

func TestFetchRepoStatsBatchShortCircuitsSearchRateLimit(t *testing.T) {
	t.Parallel()

	var searchCalls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case strings.HasSuffix(r.URL.Path, "/commits"):
			_ = json.NewEncoder(w).Encode([]map[string]any{
				{"commit": map[string]any{"committer": map[string]any{"date": time.Date(2026, 11, 20, 0, 0, 0, 0, time.UTC)}}},
			})
		case strings.HasSuffix(r.URL.Path, "/contributors"):
			_ = json.NewEncoder(w).Encode([]map[string]any{{"login": "flexiondotorg"}})
		case strings.HasSuffix(r.URL.Path, "/pulls"):
			_ = json.NewEncoder(w).Encode([]any{})
		case r.URL.Path == "/search/issues":
			searchCalls.Add(1)
			w.WriteHeader(http.StatusForbidden)
			_, _ = w.Write([]byte(`{"message":"API rate limit exceeded"}`))
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)

	client := &Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		Token:      "test-token",
	}

	reqs := []RepoStatsRequest{
		{FullName: "wimpysworld/a", OpenIssuesCount: 3, HasIssues: true},
		{FullName: "wimpysworld/b", OpenIssuesCount: 4, HasIssues: true},
		{FullName: "wimpysworld/c", OpenIssuesCount: 5, HasIssues: true},
		{FullName: "wimpysworld/d", OpenIssuesCount: 6, HasIssues: true},
	}

	// Sequential batch verifies short-circuit stops after first 403.
	stats, errs := client.FetchRepoStatsBatch(context.Background(), reqs, 1)
	if len(errs) != 0 {
		t.Fatalf("unexpected batch errors: %v", errs)
	}
	if len(stats) != 4 {
		t.Fatalf("len(stats) = %d, want 4", len(stats))
	}
	if got := searchCalls.Load(); got != 1 {
		t.Errorf("searchCalls = %d, want 1 (should short-circuit after first 403)", got)
	}
	for _, r := range reqs {
		st := stats[r.FullName]
		if st.Commits != 1 || st.OpenIssues != r.OpenIssuesCount || st.ClosedIssues != nil {
			t.Errorf("stats[%s] = %+v, want commits=1 open=%d closed=nil", r.FullName, st, r.OpenIssuesCount)
		}
	}
}
