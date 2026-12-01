package site

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestMergeFallbackRestoresFullGitHubOutage(t *testing.T) {
	t.Parallel()

	fallback := &SiteData{
		DefaultSort: "stars",
		HostLogos: map[string]string{
			"apt.wimpys.world": "<svg>apt</svg>",
		},
		Stats: StatsData{
			TotalStars:     9500,
			StarsFormatted: "9,500",
			Followers:      1200,
			PublicRepos:    90,
			TotalCommits:   4200,
			ProjectCount:   2,
			HostCount:      1,
			ActiveSponsors: 12,
			PastSponsors:   40,
			DiscordOnline:  180,
			DiscordMembers: 1500,
		},
		Projects: []ProjectCard{
			{
				ID:             "deb-get",
				FullName:       "wimpysworld/deb-get",
				Name:           "Deb Get",
				Slug:           "deb-get",
				Description:    "apt-get for third-party debs",
				Language:       "Shell",
				LanguageColor:  "#89e051",
				Stars:          4200,
				StarsFormatted: "4,200",
				StarsCompact:   "4.2k",
				LatestTag:      "v0.4.5",
				ReleaseURL:     "https://github.com/wimpysworld/deb-get/releases/tag/v0.4.5",
				LogoSVG:        "<svg>deb</svg>",
				Hosts:          []ProjectHostRef{{Name: "apt", Host: "apt.wimpys.world", URL: "https://apt.wimpys.world/#deb-get"}},
			},
			{
				ID:             "tailor",
				FullName:       "wimpysworld/tailor",
				Name:           "Tailor",
				Slug:           "tailor",
				Description:    "Ready-to-wear project templates",
				Language:       "Go",
				LanguageColor:  "#00ADD8",
				Stars:          250,
				StarsFormatted: "250",
				StarsCompact:   "250",
				LatestTag:      "v0.7.0",
			},
		},
		Packages: []PackageHostCard{
			{ID: "apt", Name: "apt", Host: "apt.wimpys.world", PackageCount: 6},
		},
		Links: []LinkCard{
			{
				ID:           "github",
				Badge:        "12 active",
				Stats:        []StatRow{{Label: "STARS", Value: "9,500"}, {Label: "FOLLOWERS", Value: "1,200"}},
				Meta:         []string{"9,500 stars"},
				Sponsors:     []SponsorRef{{Login: "alice", URL: "https://github.com/alice"}},
				PastSponsors: []SponsorRef{{Login: "bob", URL: "https://github.com/bob"}},
			},
			{
				ID:    "discord",
				Badge: "180 online",
				Stats: []StatRow{{Label: "ONLINE", Value: "180"}, {Label: "MEMBERS", Value: "1,500"}},
			},
		},
		Media: []MediaCard{
			{ID: "ep-94", Kind: "episode", Title: "Episode 94"},
			{ID: "post-legacy", Kind: "post", Title: "Legacy Media Post"},
			{ID: "vid-1", Kind: "video", Title: "Disabled Video"},
		},
		Blog: []MediaCard{
			{ID: "post-1", Kind: "post", Title: "Old Post"},
		},
	}

	// Simulate GitHub + Haberdasher + Podcast outage while blog RSS still succeeds
	// and configured project deb-get has zero live stars/description.
	current := &SiteData{
		DefaultSort: "stars",
		Profile:     ProfileData{Title: "Fresh Title"},
		HostLogos:   map[string]string{},
		Projects: []ProjectCard{
			{
				ID:       "deb-get",
				FullName: "wimpysworld/deb-get",
				Name:     "Deb Get",
				Slug:     "deb-get",
			},
		},
		Packages: []PackageHostCard{},
		Links: []LinkCard{
			{
				ID:          "github",
				Title:       "Updated GitHub Title",
				Description: "Updated description",
				Stats:       []StatRow{{Label: "GITHUB", Value: "@flexiondotorg"}},
			},
			{
				ID:    "discord",
				Title: "Discord",
				Stats: []StatRow{{Label: "SITE", Value: "wimpysworld.io"}},
			},
		},
		Media: []MediaCard{},
		Blog: []MediaCard{
			{ID: "post-new", Kind: "post", Title: "Fresh Blog Post"},
		},
	}

	enabled := map[string]bool{
		"episode": true,
		"post":    true,
		"video":   false,
	}

	report := MergeFallback(current, fallback, enabled)
	if !report.Used() {
		t.Fatal("expected fallback report to indicate fallback was used")
	}
	if report.ProjectsEnriched != 1 || report.ProjectsRestored != 1 {
		t.Errorf("projects report = enriched:%d restored:%d, want 1 and 1", report.ProjectsEnriched, report.ProjectsRestored)
	}
	if len(current.Projects) != 2 || current.Projects[0].Stars != 4200 || current.Projects[1].Slug != "tailor" {
		t.Errorf("unexpected merged projects: %+v", current.Projects)
	}
	if !report.PackagesRestored || len(current.Packages) != 1 || current.HostLogos["apt.wimpys.world"] == "" {
		t.Errorf("expected packages and host logos restored: %+v %+v", current.Packages, current.HostLogos)
	}
	if !report.StatsRestored || current.Stats.TotalStars != 9500 || current.Stats.ActiveSponsors != 12 || current.Stats.DiscordMembers != 1500 {
		t.Errorf("unexpected merged stats: %+v", current.Stats)
	}
	if report.LinksRestored != 2 {
		t.Errorf("LinksRestored = %d, want 2", report.LinksRestored)
	}
	if current.Links[0].Title != "Updated GitHub Title" || len(current.Links[0].Sponsors) != 1 {
		t.Errorf("expected link copy preserved and sponsors restored: %+v", current.Links[0])
	}
	if len(current.Media) != 1 || current.Media[0].Title != "Episode 94" {
		t.Fatalf("unexpected merged media (want restored episode only, no posts or disabled video): %+v", current.Media)
	}
	if len(current.Blog) != 1 || current.Blog[0].Title != "Fresh Blog Post" || report.BlogRestored != 0 {
		t.Fatalf("unexpected merged blog (fresh blog should be preserved): blog=%+v restored=%d", current.Blog, report.BlogRestored)
	}
	if current.Profile.Title != "Fresh Title" {
		t.Errorf("profile title overwritten: %q", current.Profile.Title)
	}
	if report.Summary() == "" {
		t.Error("expected non-empty fallback summary")
	}

	// Verify blog outage restores from fallback.Blog and falls back to legacy fallback.Media posts.
	blogOutage := &SiteData{}
	blogReport := MergeFallback(blogOutage, fallback, enabled)
	if blogReport.BlogRestored != 1 || len(blogOutage.Blog) != 1 || blogOutage.Blog[0].Title != "Old Post" {
		t.Errorf("expected blog outage to restore from fallback.Blog: report=%+v blog=%+v", blogReport, blogOutage.Blog)
	}
	legacyOutage := &SiteData{}
	legacyFallback := &SiteData{Media: fallback.Media}
	legacyReport := MergeFallback(legacyOutage, legacyFallback, enabled)
	if legacyReport.BlogRestored != 1 || len(legacyOutage.Blog) != 1 || legacyOutage.Blog[0].Title != "Legacy Media Post" {
		t.Errorf("expected legacy fallback to restore posts into Blog: report=%+v blog=%+v", legacyReport, legacyOutage.Blog)
	}
	if len(legacyOutage.Media) != 1 || legacyOutage.Media[0].Kind != "episode" {
		t.Errorf("expected legacy fallback not to leak posts into Media: %+v", legacyOutage.Media)
	}
}

func TestLoadDataAndSaveDataCache(t *testing.T) {
	t.Parallel()

	sample := &SiteData{
		Profile: ProfileData{Title: "Wimpy's World"},
		Stats:   StatsData{TotalStars: 1234},
	}

	cachePath := filepath.Join(t.TempDir(), "nested", "site-data.json")
	if err := SaveDataCache(cachePath, sample); err != nil {
		t.Fatalf("SaveDataCache error: %v", err)
	}

	fromFile, err := LoadData(context.Background(), nil, cachePath)
	if err != nil {
		t.Fatalf("LoadData(file) error: %v", err)
	}
	if fromFile.Stats.TotalStars != 1234 {
		t.Fatalf("fromFile.Stats.TotalStars = %d, want 1234", fromFile.Stats.TotalStars)
	}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(sample)
	}))
	t.Cleanup(srv.Close)

	fromURL, err := LoadData(context.Background(), srv.Client(), srv.URL+"/data.json")
	if err != nil {
		t.Fatalf("LoadData(url) error: %v", err)
	}
	if fromURL.Profile.Title != "Wimpy's World" {
		t.Fatalf("fromURL.Profile.Title = %q, want Wimpy's World", fromURL.Profile.Title)
	}
}

func TestMergeFallbackPreservesCachedYouTubeCards(t *testing.T) {
	t.Parallel()

	fallback := &SiteData{
		Media: []MediaCard{
			{ID: "podcast-ep-1", Kind: "episode", Title: "Old Episode"},
			{
				ID:        "youtube-1",
				Kind:      "video",
				Title:     "Cached Livestream",
				URL:       "https://www.youtube.com/watch?v=Stream_1234",
				VideoID:   "Stream_1234",
				MediaKind: "Livestream",
				Badge:     "Livestream",
			},
			{
				ID:    "youtube-2",
				Kind:  "video",
				Title: "Legacy Cached Video Without VideoID",
				URL:   "https://www.youtube.com/watch?v=Legacy_5678",
			},
		},
	}

	current := &SiteData{
		Media: []MediaCard{
			{ID: "podcast-ep-1", Kind: "episode", Title: "Fresh Episode"},
		},
	}

	enabled := map[string]bool{
		"episode": true,
		"post":    true,
		"video":   true,
	}

	report := MergeFallback(current, fallback, enabled)
	if !report.Used() || len(report.MediaKindsRestored) != 1 || report.MediaKindsRestored[0] != "video" {
		t.Fatalf("unexpected fallback report: %+v", report)
	}
	if len(current.Media) != 3 {
		t.Fatalf("len(Media) = %d, want 3 (1 live episode + 2 cached videos)", len(current.Media))
	}
	if current.Media[0].Title != "Fresh Episode" {
		t.Errorf("live episode overwritten: %+v", current.Media[0])
	}
	if current.Media[1].VideoID != "Stream_1234" || current.Media[1].MediaKind != "Livestream" {
		t.Errorf("cached livestream card altered: %+v", current.Media[1])
	}
	if current.Media[2].VideoID != "Legacy_5678" || current.Media[2].MediaKind != "Video" {
		t.Errorf("legacy cached video not backfilled: %+v", current.Media[2])
	}
}

func TestMergeFallbackRestoresStaticChannelAndCreatorLinkStats(t *testing.T) {
	t.Parallel()

	fallback := &SiteData{
		Links: []LinkCard{
			{
				ID:    "youtube",
				Stats: []StatRow{{Label: "SUBSCRIBERS", Value: "4.48K"}, {Label: "VIDEOS", Value: "144"}},
			},
			{
				ID:    "twitch",
				Stats: []StatRow{{Label: "FOLLOWERS", Value: "1,533"}},
			},
			{
				ID:    "itchio",
				Stats: []StatRow{{Label: "GAMES", Value: "2"}},
			},
		},
	}

	current := &SiteData{
		Links: []LinkCard{
			{
				ID:    "youtube",
				Title: "YouTube",
				Stats: []StatRow{{Label: "CHANNEL", Value: "@WimpysWorld"}},
			},
			{
				ID:    "twitch",
				Title: "Twitch",
				Stats: []StatRow{{Label: "CHANNEL", Value: "WimpysWorld"}},
			},
			{
				ID:    "itchio",
				Title: "itch.io",
				Stats: []StatRow{{Label: "CREATOR", Value: "wimpysworld.itch.io"}},
			},
		},
	}

	report := MergeFallback(current, fallback, nil)
	if report.LinksRestored != 3 {
		t.Fatalf("LinksRestored = %d, want 3", report.LinksRestored)
	}
	if len(current.Links[0].Stats) != 2 || current.Links[0].Stats[0] != (StatRow{Label: "SUBSCRIBERS", Value: "4.48K"}) {
		t.Errorf("youtube stats = %+v, want cached SUBSCRIBERS 4.48K + VIDEOS 144", current.Links[0].Stats)
	}
	if len(current.Links[1].Stats) != 1 || current.Links[1].Stats[0] != (StatRow{Label: "FOLLOWERS", Value: "1,533"}) {
		t.Errorf("twitch stats = %+v, want cached FOLLOWERS 1,533", current.Links[1].Stats)
	}
	if len(current.Links[2].Stats) != 1 || current.Links[2].Stats[0] != (StatRow{Label: "GAMES", Value: "2"}) {
		t.Errorf("itchio stats = %+v, want cached GAMES 2", current.Links[2].Stats)
	}
}

func TestMergeFallbackBackfillsYouTubeVideoDurations(t *testing.T) {
	t.Parallel()

	fallback := &SiteData{
		Media: []MediaCard{
			{
				ID:       "youtube-1",
				Kind:     "video",
				Title:    "Old Position 1 Video",
				URL:      "https://www.youtube.com/watch?v=OldVid_1111",
				VideoID:  "OldVid_1111",
				Duration: "3h 10m",
			},
			{
				ID:       "youtube-2",
				Kind:     "video",
				Title:    "Cached By URL Only",
				URL:      "https://www.youtube.com/watch?v=UrlVid_2222",
				Duration: "42 min",
			},
			{
				ID:       "youtube-3",
				Kind:     "video",
				Title:    "Cached Live Already Present",
				URL:      "https://www.youtube.com/watch?v=LiveOk_3333",
				VideoID:  "LiveOk_3333",
				Duration: "55 min",
			},
			{
				ID:       "youtube-4",
				Kind:     "video",
				Title:    "Cached ID Only",
				Duration: "18 min",
			},
		},
	}

	current := &SiteData{
		Media: []MediaCard{
			{
				ID:      "youtube-1",
				Kind:    "video",
				Title:   "Brand New Video At Slot 1",
				URL:     "https://www.youtube.com/watch?v=NewVid_9999",
				VideoID: "NewVid_9999",
			},
			{
				ID:      "youtube-2",
				Kind:    "video",
				Title:   "Shifted Old Video Matched By VideoID",
				URL:     "https://youtu.be/OldVid_1111",
				VideoID: "OldVid_1111",
			},
			{
				ID:    "youtube-3",
				Kind:  "video",
				Title: "Matched By URL",
				URL:   "https://www.youtube.com/watch?v=UrlVid_2222",
			},
			{
				ID:       "youtube-4",
				Kind:     "video",
				Title:    "Live Duration Must Not Be Overwritten",
				URL:      "https://www.youtube.com/watch?v=LiveOk_3333",
				VideoID:  "LiveOk_3333",
				Duration: "1h 5m",
			},
			{
				ID:    "youtube-4",
				Kind:  "video",
				Title: "Matched By ID When VideoID And URL Absent",
			},
		},
	}

	enabled := map[string]bool{
		"episode": true,
		"post":    true,
		"video":   true,
	}

	report := MergeFallback(current, fallback, enabled)
	if !report.Used() || report.MediaEnriched != 3 || len(report.MediaKindsRestored) != 0 {
		t.Fatalf("unexpected fallback report: %+v", report)
	}
	if !strings.Contains(report.Summary(), "3 media items backfilled") {
		t.Errorf("report.Summary() = %q, want 3 media items backfilled", report.Summary())
	}

	wantDurations := []string{"", "3h 10m", "42 min", "1h 5m", "18 min"}
	for i, want := range wantDurations {
		if current.Media[i].Duration != want {
			t.Errorf("Media[%d] (%s) Duration = %q, want %q", i, current.Media[i].Title, current.Media[i].Duration, want)
		}
	}
}

func TestMergeFallbackBackfillsProjectRepoStats(t *testing.T) {
	t.Parallel()

	closed78 := 78
	closedZero := 0
	fallback := &SiteData{
		GeneratedAt: "2026-11-20T12:00:00Z",
		Projects: []ProjectCard{
			{
				ID:       "quickemu",
				FullName: "quickemu-project/quickemu",
				Name:     "Quickemu",
				Slug:     "quickemu",
				Stars:    16826,
				RepoStats: &ProjectRepoStats{
					Commits:       2336,
					LastCommitAt:  "2026-11-18T12:00:00Z",
					LastCommitAge: "2d ago",
					HasIssues:     true,
					OpenIssues:    40,
					ClosedIssues:  &closed78,
					OpenPRs:       12,
					ClosedPRs:     410,
					Contributors:  151,
				},
			},
			{
				ID:       "tailor",
				FullName: "wimpysworld/tailor",
				Name:     "Tailor",
				Slug:     "tailor",
				Stars:    250,
				RepoStats: &ProjectRepoStats{
					Commits:       140,
					LastCommitAt:  "2026-11-19T12:00:00Z",
					LastCommitAge: "1d ago",
					HasIssues:     true,
					OpenIssues:    3,
					ClosedIssues:  &closedZero,
					OpenPRs:       1,
					ClosedPRs:     20,
					Contributors:  4,
				},
			},
		},
	}

	// Simulate an unauthenticated build (quickemu RepoStats == nil) and a
	// partially rate-limited build (tailor has RepoStats with ClosedIssues == nil).
	current := &SiteData{
		GeneratedAt: "2026-11-24T12:00:00Z",
		Projects: []ProjectCard{
			{
				ID:       "quickemu",
				FullName: "quickemu-project/quickemu",
				Name:     "Quickemu",
				Slug:     "quickemu",
				Stars:    16900,
			},
			{
				ID:       "tailor",
				FullName: "wimpysworld/tailor",
				Name:     "Tailor",
				Slug:     "tailor",
				Stars:    260,
				RepoStats: &ProjectRepoStats{
					Commits:       145,
					LastCommitAt:  "2026-11-23T12:00:00Z",
					LastCommitAge: "1d ago",
					HasIssues:     true,
					OpenIssues:    2,
					ClosedIssues:  nil,
					OpenPRs:       0,
					ClosedPRs:     22,
					Contributors:  4,
				},
			},
		},
	}

	report := MergeFallback(current, fallback, nil)
	if !report.Used() || report.ProjectsEnriched != 2 {
		t.Fatalf("unexpected fallback report: %+v", report)
	}

	qe := current.Projects[0].RepoStats
	if qe == nil {
		t.Fatal("expected quickemu RepoStats backfilled from fallback")
	}
	if qe.Commits != 2336 || qe.OpenIssues != 40 || qe.ClosedIssues == nil || *qe.ClosedIssues != 78 || qe.Contributors != 151 {
		t.Errorf("unexpected quickemu backfilled RepoStats: %+v", qe)
	}
	// LastCommitAt 2026-11-18T12:00:00Z vs current GeneratedAt 2026-11-24T12:00:00Z = 6d ago.
	if qe.LastCommitAge != "6d ago" {
		t.Errorf("quickemu LastCommitAge = %q, want 6d ago", qe.LastCommitAge)
	}

	tl := current.Projects[1].RepoStats
	if tl == nil {
		t.Fatal("expected tailor RepoStats present")
	}
	if tl.Commits != 145 || tl.OpenIssues != 2 || tl.ClosedPRs != 22 {
		t.Errorf("live tailor RepoStats overwritten: %+v", tl)
	}
	if tl.ClosedIssues == nil || *tl.ClosedIssues != 0 {
		t.Errorf("expected tailor nil ClosedIssues backfilled to 0, got %v", tl.ClosedIssues)
	}
}
