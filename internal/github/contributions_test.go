package github

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestFetchRecentContributionsPRsAndIssuesDeduplication(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	mergedAt := time.Date(2026, 11, 20, 10, 0, 0, 0, time.UTC)
	issueOpenedAt := time.Date(2026, 11, 18, 9, 0, 0, 0, time.UTC)
	issueClosedAt := time.Date(2026, 11, 15, 8, 0, 0, 0, time.UTC)
	prOpenedAt := time.Date(2026, 11, 12, 7, 0, 0, 0, time.UTC)
	tooOld := now.AddDate(0, 0, -95)

	var searchQueries []string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/search/issues":
			q := r.URL.Query().Get("q")
			searchQueries = append(searchQueries, q)
			switch {
			case strings.Contains(q, "type:pr") && strings.Contains(q, "is:merged"):
				writeJSON(t, w, map[string]any{
					"total_count": 2,
					"items": []map[string]any{
						{
							"number":         3964,
							"title":          "Cache uniform values per program\n\nDetails",
							"html_url":       "https://github.com/hajimehoshi/ebiten/pull/3964",
							"repository_url": "https://api.github.com/repos/hajimehoshi/ebiten",
							"state":          "closed",
							"created_at":     mergedAt.Add(-48 * time.Hour),
							"updated_at":     now,
							"pull_request":   map[string]any{"merged_at": mergedAt},
						},
						{
							"number":         10,
							"title":          "Old PR necroed by bot comment",
							"html_url":       "https://github.com/stale/repo/pull/10",
							"repository_url": "https://api.github.com/repos/stale/repo",
							"state":          "closed",
							"created_at":     tooOld,
							"updated_at":     now,
							"pull_request":   map[string]any{"merged_at": tooOld},
						},
					},
				})
			case strings.Contains(q, "type:pr") && strings.Contains(q, "is:open"):
				writeJSON(t, w, map[string]any{
					"total_count": 2,
					"items": []map[string]any{
						{
							// Same PR already seen as merged; must be filtered out.
							"number":         3964,
							"title":          "Cache uniform values per program",
							"html_url":       "https://github.com/hajimehoshi/ebiten/pull/3964",
							"repository_url": "https://api.github.com/repos/hajimehoshi/ebiten",
							"state":          "open",
							"created_at":     mergedAt.Add(time.Hour),
						},
						{
							"number":         51,
							"title":          "Transform each vertex once",
							"html_url":       "https://github.com/SolarLune/tetra3d/pull/51",
							"repository_url": "https://api.github.com/repos/SolarLune/tetra3d",
							"state":          "open",
							"created_at":     prOpenedAt,
						},
						{
							// Excluded via excludeRepos; must be filtered out client-side too.
							"number":         99,
							"title":          "Should be excluded by repo filter",
							"html_url":       "https://github.com/excluded/project/pull/99",
							"repository_url": "https://api.github.com/repos/excluded/project",
							"state":          "open",
							"created_at":     now,
						},
					},
				})
			case strings.Contains(q, "type:issue") && strings.Contains(q, "is:closed"):
				writeJSON(t, w, map[string]any{
					"total_count": 1,
					"items": []map[string]any{
						{
							"number":         42,
							"title":          "Wakeup pointer motion",
							"html_url":       "https://github.com/AlynxZhou/reframe/issues/42",
							"repository_url": "https://api.github.com/repos/AlynxZhou/reframe",
							"state":          "closed",
							"created_at":     issueClosedAt.Add(-24 * time.Hour),
							"closed_at":      issueClosedAt,
						},
					},
				})
			case strings.Contains(q, "type:issue") && strings.Contains(q, "is:open"):
				writeJSON(t, w, map[string]any{
					"total_count": 2,
					"items": []map[string]any{
						{
							// Same issue already seen as closed; must be filtered out.
							"number":         42,
							"title":          "Wakeup pointer motion",
							"html_url":       "https://github.com/AlynxZhou/reframe/issues/42",
							"repository_url": "https://api.github.com/repos/AlynxZhou/reframe",
							"state":          "open",
							"created_at":     issueClosedAt.Add(time.Hour),
						},
						{
							"number":         3965,
							"title":          "Remove per-frame heap allocations on macOS",
							"html_url":       "https://github.com/hajimehoshi/ebiten/issues/3965",
							"repository_url": "https://api.github.com/repos/hajimehoshi/ebiten",
							"state":          "open",
							"created_at":     issueOpenedAt,
						},
					},
				})
			default:
				http.Error(w, "unexpected search query: "+q, http.StatusBadRequest)
			}
		case "/users/flexiondotorg/events/public":
			writeJSON(t, w, []any{})
		case "/repos/hajimehoshi/ebiten":
			writeJSON(t, w, map[string]any{
				"full_name":   "hajimehoshi/ebiten",
				"html_url":    "https://github.com/hajimehoshi/ebiten",
				"description": "A dead simple 2D game engine for Go",
			})
		case "/repos/hajimehoshi/ebiten/releases":
			writeJSON(t, w, []any{})
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	client := &Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		now:        func() time.Time { return now },
	}
	got, err := client.FetchRecentContributions(
		context.Background(),
		"flexiondotorg",
		[]string{"flexiondotorg", "wimpysworld", " ", "WimpysWorld", "chainguard-dev"},
		[]string{"excluded/project", "Excluded/Project"},
		90,
		5,
	)
	if err != nil {
		t.Fatalf("FetchRecentContributions error: %v", err)
	}

	if len(searchQueries) != 4 {
		t.Fatalf("expected 4 lifecycle search queries, got %d: %v", len(searchQueries), searchQueries)
	}
	for _, q := range searchQueries {
		if !strings.Contains(q, "author:flexiondotorg is:public archived:false") {
			t.Errorf("query missing author/public/archived filter: %q", q)
		}
		if !strings.Contains(q, "-user:flexiondotorg -user:wimpysworld -user:chainguard-dev") {
			t.Errorf("query missing deduplicated owner exclusions: %q", q)
		}
		if !strings.Contains(q, "-repo:excluded/project") {
			t.Errorf("query missing deduplicated repo exclusions: %q", q)
		}
		if strings.Contains(q, "involves:") || strings.Contains(q, "updated:>=") {
			t.Errorf("query must not use involves: or updated:>=: %q", q)
		}
	}

	if len(got) != 4 {
		t.Fatalf("expected 4 contributions, got %d: %+v", len(got), got)
	}
	if got[0].Kind != ContributionKindPR || got[0].RepoFullName != "hajimehoshi/ebiten" || got[0].Action != "PR #3964 merged" || got[0].Description != "Cache uniform values per program" {
		t.Fatalf("unexpected contribution[0]: %+v", got[0])
	}
	if got[1].Kind != ContributionKindIssue || got[1].RepoFullName != "hajimehoshi/ebiten" || got[1].Action != "Issue #3965 opened" {
		t.Fatalf("unexpected contribution[1] (separate issue slot for same repo): %+v", got[1])
	}
	if got[2].Kind != ContributionKindIssue || got[2].RepoFullName != "AlynxZhou/reframe" || got[2].Action != "Issue #42 closed" || !got[2].OccurredAt.Equal(issueClosedAt) {
		t.Fatalf("unexpected contribution[2] (closed must replace opened): %+v", got[2])
	}
	if got[3].Kind != ContributionKindPR || got[3].RepoFullName != "SolarLune/tetra3d" || got[3].Action != "PR #51 opened" {
		t.Fatalf("unexpected contribution[3]: %+v", got[3])
	}
}

func TestFetchRecentContributionsDirectPushAndContributorReleases(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	pushAt := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	mergedAt := time.Date(2026, 10, 23, 6, 0, 0, 0, time.UTC)
	backportReleaseAt := time.Date(2026, 11, 7, 4, 0, 0, 0, time.UTC)
	featureReleaseAt := time.Date(2026, 11, 25, 12, 0, 0, 0, time.UTC)
	truncatedReleaseAt := time.Date(2026, 12, 1, 8, 0, 0, 0, time.UTC)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/search/issues":
			q := r.URL.Query().Get("q")
			if strings.Contains(q, "type:pr") && strings.Contains(q, "is:merged") {
				writeJSON(t, w, map[string]any{
					"total_count": 2,
					"items": []map[string]any{
						{
							"number":         3964,
							"title":          "Cache uniform values per program",
							"html_url":       "https://github.com/hajimehoshi/ebiten/pull/3964",
							"repository_url": "https://api.github.com/repos/hajimehoshi/ebiten",
							"pull_request":   map[string]any{"merged_at": mergedAt},
						},
						{
							"number":         49,
							"title":          "Invalid glTF texture index error",
							"html_url":       "https://github.com/SolarLune/tetra3d/pull/49",
							"repository_url": "https://api.github.com/repos/SolarLune/tetra3d",
							"pull_request":   map[string]any{"merged_at": mergedAt.Add(-24 * time.Hour)},
						},
					},
				})
				return
			}
			writeJSON(t, w, map[string]any{"total_count": 0, "items": []any{}})
		case "/users/flexiondotorg/events/public":
			writeJSON(t, w, []map[string]any{
				// Contributor fork of own repo: must be dropped (fork=true).
				{"type": "PushEvent", "repo": map[string]string{"name": "monochromec/jive-vocals"}, "payload": map[string]string{"head": "forksha1"}, "created_at": pushAt.Add(time.Hour)},
				// Archived repo: must be dropped.
				{"type": "PushEvent", "repo": map[string]string{"name": "legacy/archived"}, "payload": map[string]string{"head": "archsha1"}, "created_at": pushAt.Add(30 * time.Minute)},
				// Private repo: must be dropped.
				{"type": "PushEvent", "repo": map[string]string{"name": "secret/private-repo"}, "payload": map[string]string{"head": "privsha1"}, "created_at": pushAt.Add(20 * time.Minute)},
				// PR-linked push on mate-desktop: must be skipped in favour of direct push below.
				{"type": "PushEvent", "repo": map[string]string{"name": "mate-desktop/libmatekbd"}, "payload": map[string]string{"head": "prcommit123456"}, "created_at": pushAt.Add(10 * time.Minute)},
				// Direct non-PR push on mate-desktop: must be included.
				{"type": "PushEvent", "repo": map[string]string{"name": "mate-desktop/libmatekbd"}, "payload": map[string]string{"head": "a1b2c3d4e5f67890"}, "created_at": pushAt},
			})
		case "/repos/monochromec/jive-vocals":
			writeJSON(t, w, map[string]any{"full_name": "monochromec/jive-vocals", "fork": true})
		case "/repos/legacy/archived":
			writeJSON(t, w, map[string]any{"full_name": "legacy/archived", "archived": true})
		case "/repos/secret/private-repo":
			writeJSON(t, w, map[string]any{"full_name": "secret/private-repo", "private": true})
		case "/repos/mate-desktop/libmatekbd":
			writeJSON(t, w, map[string]any{
				"full_name":   "mate-desktop/libmatekbd",
				"html_url":    "https://github.com/mate-desktop/libmatekbd",
				"description": "Keyboard management library",
			})
		case "/repos/mate-desktop/libmatekbd/commits/prcommit123456/pulls":
			writeJSON(t, w, []map[string]any{{"number": 99}})
		case "/repos/mate-desktop/libmatekbd/commits/a1b2c3d4e5f67890/pulls":
			writeJSON(t, w, []any{})
		case "/repos/mate-desktop/libmatekbd/commits/a1b2c3d4e5f67890":
			writeJSON(t, w, map[string]any{
				"sha":    "a1b2c3d4e5f67890",
				"commit": map[string]any{"message": "Fix keyboard layout switching\n\nSigned-off-by: Martin"},
			})
		case "/repos/mate-desktop/libmatekbd/releases":
			// Release exceeds 250-commit compare cap; fallback to /commits?author= confirms inclusion.
			writeJSON(t, w, []map[string]any{
				{"tag_name": "v1.28.1", "html_url": "https://github.com/mate-desktop/libmatekbd/releases/tag/v1.28.1", "published_at": truncatedReleaseAt},
				{"tag_name": "v1.28.0", "html_url": "https://github.com/mate-desktop/libmatekbd/releases/tag/v1.28.0", "published_at": mergedAt.Add(-72 * time.Hour)},
			})
		case "/repos/mate-desktop/libmatekbd/compare/v1.28.0...v1.28.1":
			writeJSON(t, w, map[string]any{
				"total_commits": 300,
				"commits":       []map[string]any{{"sha": "other1", "author": map[string]string{"login": "someone"}}},
			})
		case "/repos/mate-desktop/libmatekbd/commits":
			if r.URL.Query().Get("sha") == "v1.28.1" && r.URL.Query().Get("author") == "flexiondotorg" && r.URL.Query().Get("since") != "" {
				writeJSON(t, w, []map[string]any{{"sha": "a1b2c3d4e5f67890"}})
				return
			}
			writeJSON(t, w, []any{})
		case "/repos/hajimehoshi/ebiten":
			writeJSON(t, w, map[string]any{
				"full_name":   "hajimehoshi/ebiten",
				"html_url":    "https://github.com/hajimehoshi/ebiten",
				"description": "A dead simple 2D game engine for Go",
			})
		case "/repos/hajimehoshi/ebiten/releases":
			// v2.10.6 is a backport release without flexiondotorg's commit; must NOT be emitted.
			writeJSON(t, w, []map[string]any{
				{"tag_name": "v2.11.0-alpha.1", "prerelease": true, "published_at": now},
				{"tag_name": "v2.10.6", "html_url": "https://github.com/hajimehoshi/ebiten/releases/tag/v2.10.6", "published_at": backportReleaseAt},
				{"tag_name": "v2.10.5", "html_url": "https://github.com/hajimehoshi/ebiten/releases/tag/v2.10.5", "published_at": mergedAt.Add(-30 * 24 * time.Hour)},
			})
		case "/repos/hajimehoshi/ebiten/compare/v2.10.5...v2.10.6":
			writeJSON(t, w, map[string]any{
				"total_commits": 2,
				"commits": []map[string]any{
					{"sha": "c1", "author": map[string]string{"login": "hajimehoshi"}},
					{"sha": "c2", "author": map[string]string{"login": "hajimehoshi"}},
				},
			})
		case "/repos/SolarLune/tetra3d":
			writeJSON(t, w, map[string]any{
				"full_name":   "SolarLune/tetra3d",
				"html_url":    "https://github.com/SolarLune/tetra3d",
				"description": "3D software renderer for Ebitengine",
			})
		case "/repos/SolarLune/tetra3d/releases":
			writeJSON(t, w, []map[string]any{
				{"tag_name": "v0.19.0", "html_url": "https://github.com/SolarLune/tetra3d/releases/tag/v0.19.0", "published_at": featureReleaseAt},
				{"tag_name": "v0.18.0", "html_url": "https://github.com/SolarLune/tetra3d/releases/tag/v0.18.0", "published_at": mergedAt.Add(-60 * 24 * time.Hour)},
			})
		case "/repos/SolarLune/tetra3d/compare/v0.18.0...v0.19.0":
			writeJSON(t, w, map[string]any{
				"total_commits": 2,
				"commits": []map[string]any{
					{"sha": "c1", "author": map[string]string{"login": "SolarLune"}},
					{"sha": "c2", "author": map[string]string{"login": "FlexionDotOrg"}},
				},
			})
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	client := &Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		now:        func() time.Time { return now },
	}
	got, err := client.FetchRecentContributions(
		context.Background(),
		"flexiondotorg",
		[]string{"flexiondotorg", "wimpysworld"},
		nil,
		180,
		10,
	)
	if err != nil {
		t.Fatalf("FetchRecentContributions error: %v", err)
	}

	if len(got) != 5 {
		t.Fatalf("expected 5 contributions (direct commit + 2 releases + 2 merged PRs), got %d: %+v", len(got), got)
	}
	// Expected newest-first order:
	// 0: mate-desktop/libmatekbd commit (Dec 2)
	// 1: mate-desktop/libmatekbd v1.28.1 release via >250-commit fallback (Dec 1)
	// 2: SolarLune/tetra3d v0.19.0 release via compare (Nov 25)
	// 3: hajimehoshi/ebiten PR #3964 merged (Oct 23) — v2.10.6 backport must be absent
	// 4: SolarLune/tetra3d PR #49 merged (Oct 22)
	if got[0].Kind != ContributionKindCommit || got[0].RepoFullName != "mate-desktop/libmatekbd" || got[0].Action != "`a1b2c3d` committed" || got[0].Description != "Fix keyboard layout switching" {
		t.Fatalf("unexpected contribution[0]: %+v", got[0])
	}
	if got[1].Kind != ContributionKindRelease || got[1].RepoFullName != "mate-desktop/libmatekbd" || got[1].Action != "`v1.28.1` released" {
		t.Fatalf("unexpected contribution[1]: %+v", got[1])
	}
	if got[2].Kind != ContributionKindRelease || got[2].RepoFullName != "SolarLune/tetra3d" || got[2].Action != "`v0.19.0` released" || got[2].Description != "3D software renderer for Ebitengine" {
		t.Fatalf("unexpected contribution[2]: %+v", got[2])
	}
	if got[3].Kind != ContributionKindPR || got[3].RepoFullName != "hajimehoshi/ebiten" || got[3].Action != "PR #3964 merged" {
		t.Fatalf("unexpected contribution[3]: %+v", got[3])
	}
	if got[4].Kind != ContributionKindPR || got[4].RepoFullName != "SolarLune/tetra3d" || got[4].Action != "PR #49 merged" {
		t.Fatalf("unexpected contribution[4]: %+v", got[4])
	}
}

func TestFetchRecentContributionsFullReleasePageSkipsUnboundedFallback(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	mergedAt := now.AddDate(0, 0, -2)

	releases := make([]map[string]any, 0, contributorReleasesPerPage)
	for i := range contributorReleasesPerPage {
		tag := fmt.Sprintf("v1.%d.0", contributorReleasesPerPage-i)
		releases = append(releases, map[string]any{
			"tag_name":     tag,
			"html_url":     "https://github.com/active/repo/releases/tag/" + tag,
			"published_at": now.AddDate(0, 0, -(i + 3)),
		})
	}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.URL.Path == "/search/issues":
			q := r.URL.Query().Get("q")
			if strings.Contains(q, "type:pr") && strings.Contains(q, "is:merged") {
				writeJSON(t, w, map[string]any{
					"total_count": 1,
					"items": []map[string]any{
						{
							"number":         101,
							"title":          "Unreleased merged PR",
							"html_url":       "https://github.com/active/repo/pull/101",
							"repository_url": "https://api.github.com/repos/active/repo",
							"pull_request":   map[string]any{"merged_at": mergedAt},
						},
					},
				})
				return
			}
			writeJSON(t, w, map[string]any{"total_count": 0, "items": []any{}})
		case r.URL.Path == "/users/flexiondotorg/events/public":
			writeJSON(t, w, []any{})
		case r.URL.Path == "/repos/active/repo":
			writeJSON(t, w, map[string]any{
				"full_name":   "active/repo",
				"html_url":    "https://github.com/active/repo",
				"description": "Fast-releasing upstream repository",
			})
		case r.URL.Path == "/repos/active/repo/releases":
			writeJSON(t, w, releases)
		case strings.HasPrefix(r.URL.Path, "/repos/active/repo/compare/"):
			writeJSON(t, w, map[string]any{
				"total_commits": 1,
				"commits": []map[string]any{
					{"sha": "other1", "author": map[string]string{"login": "maintainer"}},
				},
			})
		case r.URL.Path == "/repos/active/repo/commits":
			// Simulates a historical commit from years earlier reachable from the oldest tag on the page.
			writeJSON(t, w, []map[string]any{{"sha": "ancientcommit"}})
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	client := &Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		now:        func() time.Time { return now },
	}
	got, err := client.FetchRecentContributions(
		context.Background(),
		"flexiondotorg",
		[]string{"flexiondotorg"},
		nil,
		90,
		10,
	)
	if err != nil {
		t.Fatalf("FetchRecentContributions error: %v", err)
	}

	if len(got) != 1 || got[0].Kind != ContributionKindPR {
		t.Fatalf("expected only the merged PR without a false release match on a full page, got %+v", got)
	}
}
