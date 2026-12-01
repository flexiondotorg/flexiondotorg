package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	gh "github.com/flexiondotorg/flexiondotorg/internal/github"
	"github.com/flexiondotorg/flexiondotorg/internal/site"
)

func TestVersionFlagSkipsNetwork(t *testing.T) {
	t.Parallel()

	var stdout, stderr bytes.Buffer
	err := run(context.Background(), []string{"-version"}, runtimeDeps{
		stdout: &stdout,
		stderr: &stderr,
	})
	if err != nil {
		t.Fatalf("run -version error: %v", err)
	}
	if strings.TrimSpace(stdout.String()) != version {
		t.Fatalf("stdout = %q, want %q", strings.TrimSpace(stdout.String()), version)
	}
}

func TestRunEndToEndOfflineFixtures(t *testing.T) {
	t.Parallel()

	fixedNow := time.Date(2026, 11, 24, 12, 0, 0, 0, time.UTC)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/haberdasher.yaml":
			_, _ = w.Write([]byte("sources:\n  - wimpysworld/deb-get\n"))
		case "/hosts/apt.wimpys.world/haberdasher.json":
			writeTestJSON(t, w, map[string]any{
				"assets": []map[string]any{
					{
						"identity": map[string]string{"name": "deb-get"},
						"source":   map[string]string{"repository": "wimpysworld/deb-get"},
					},
				},
				"homepages": map[string]string{
					"wimpysworld/deb-get": "https://wimpysworld.github.io/deb-get",
				},
			})
		case "/hosts/apt.wimpys.world/logo.svg":
			_, _ = w.Write([]byte(`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>`))
		case "/repos/wimpysworld/deb-get":
			writeTestJSON(t, w, map[string]any{
				"full_name":        "wimpysworld/deb-get",
				"name":             "deb-get",
				"owner":            map[string]string{"login": "wimpysworld"},
				"description":      "apt-get functionality for third-party .debs",
				"homepage":         "https://wimpysworld.github.io/deb-get",
				"html_url":         "https://github.com/wimpysworld/deb-get",
				"default_branch":   "main",
				"language":         "Shell",
				"stargazers_count": 4200,
			})
		case "/repos/wimpysworld/deb-get/releases/latest":
			writeTestJSON(t, w, map[string]any{
				"tag_name":     "v0.4.5",
				"html_url":     "https://github.com/wimpysworld/deb-get/releases/tag/v0.4.5",
				"published_at": fixedNow.Add(-48 * time.Hour),
			})
		case "/wimpysworld/deb-get/main/pages/icon.svg":
			_, _ = w.Write([]byte(`<svg viewBox="0 0 32 32"><rect width="32" height="32"/></svg>`))
		case "/repos/wimpysworld/extra-tool":
			writeTestJSON(t, w, map[string]any{
				"full_name":        "wimpysworld/extra-tool",
				"name":             "extra-tool",
				"owner":            map[string]string{"login": "wimpysworld"},
				"description":      "Standalone Nix utility",
				"html_url":         "https://github.com/wimpysworld/extra-tool",
				"default_branch":   "main",
				"language":         "Nix",
				"stargazers_count": 210,
			})
		case "/users/exampleuser":
			writeTestJSON(t, w, map[string]any{"login": "exampleuser", "followers": 77, "public_repos": 15})
		case "/users/exampleuser/repos":
			writeTestJSON(t, w, []map[string]any{
				{
					"full_name":        "exampleuser/site",
					"name":             "site",
					"owner":            map[string]string{"login": "exampleuser"},
					"html_url":         "https://github.com/exampleuser/site",
					"stargazers_count": 300,
					"pushed_at":        fixedNow.Add(-24 * time.Hour),
				},
			})
		case "/search/commits":
			writeTestJSON(t, w, map[string]any{"total_count": 1500})
		case "/search/issues":
			writeTestJSON(t, w, map[string]any{"total_count": 12, "items": []any{}})
		case "/users/exampleuser/events/public", "/users/exampleuser/starred":
			writeTestJSON(t, w, []any{})
		case "/sponsors/exampleuser/sponsors_partial":
			if r.URL.Query().Get("filter") == "inactive" {
				_, _ = w.Write([]byte(`<html><img alt="@bob"></html>`))
				return
			}
			_, _ = w.Write([]byte(`<html><img alt="@alice"></html>`))
		case "/discord/invites/testcode":
			writeTestJSON(t, w, map[string]any{
				"guild":                      map[string]string{"name": "Wimpy's World Discord"},
				"approximate_presence_count": 195,
				"approximate_member_count":   1600,
			})
		case "/podcast.xml":
			_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><item><title>Episode 94</title><link>https://linuxmatters.sh/episode/94</link><pubDate>Mon, 23 Nov 2026 08:00:00 +0000</pubDate><itunes:episode>94</itunes:episode><itunes:duration>38:00</itunes:duration><itunes:subtitle>Linux Matters episode summary.</itunes:subtitle></item></channel></rss>`))
		case "/blog.xml":
			var b strings.Builder
			b.WriteString(`<?xml version="1.0"?><rss version="2.0"><channel>`)
			for i := 1; i <= 12; i++ {
				pub := fixedNow.Add(-time.Duration(i) * 24 * time.Hour).Format(time.RFC1123Z)
				b.WriteString(`<item><title>Blog Post `)
				b.WriteString(strings.Repeat("I", i))
				b.WriteString(`</title><link>https://wimpys.world/blog/posts/post-`)
				b.WriteString(time.Date(2026, 11, 24-i, 10, 0, 0, 0, time.UTC).Format("20060102"))
				b.WriteString(`/</link><pubDate>`)
				b.WriteString(pub)
				b.WriteString(`</pubDate><description>Launching wimpys.world.</description></item>`)
			}
			b.WriteString(`</channel></rss>`)
			_, _ = w.Write([]byte(b.String()))
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)

	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "vitrine.yaml")
	cfgYAML := `profile:
  name: "Martin Wimpress"
  handle: "exampleuser"
  hero_title: "WIMPY'S WORLD"
  hero_subtitle: "Linux enthusiast. Nix wrangler."
  bio: "Open-source developer at [Oval Tutu](https://oval-tutu.com)."
discord:
  enabled: true
  name: "Wimpy's World Discord"
  url: "https://wimpysworld.io/discord"
  invite_code: "testcode"
  guild_id: "123456"
  invite_base_url: "` + srv.URL + `/discord/invites"
  widget_base_url: "` + srv.URL + `/discord/guilds"
  shields_base_url: "` + srv.URL + `/discord/shields"
github:
  username: "exampleuser"
  sponsors_url: "https://github.com/sponsors/exampleuser"
haberdasher:
  enabled: true
  config_url: "` + srv.URL + `/haberdasher.yaml"
  sort: stars
  hosts:
    - "apt.wimpys.world"
projects:
  - repo: "wimpysworld/extra-tool"
feeds:
  podcast:
    enabled: true
    title: "Linux Matters Podcast"
    url: "` + srv.URL + `/podcast.xml"
    site_url: "https://linuxmatters.sh"
    max_items: 5
    links:
      - label: "RSS"
        url: "https://linuxmatters.sh/episode/index.xml"
        icon: "rss"
  blog:
    enabled: true
    title: "Blog"
    url: "` + srv.URL + `/blog.xml"
    site_url: "https://wimpysworld.com"
    max_items: 5
site:
  title: "Wimpy's World"
  description: "Linux enthusiast. Nix wrangler."
  domain: "wimpys.world"
  url: "https://wimpys.world"
  default_deck: "projects"
  links:
    - title: "Wimpy's World Discord"
      slug: "discord"
      category: "Community"
      description: "Friendly Linux hub."
      url: "https://wimpysworld.io/discord"
      icon: "discord"
    - title: "GitHub Sponsors"
      slug: "github-sponsors"
      category: "Support"
      description: "Sponsor ongoing work."
      url: "https://github.com/sponsors/exampleuser"
      icon: "heart"
`
	if err := os.WriteFile(cfgPath, []byte(cfgYAML), 0o600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	outDir := filepath.Join(dir, "dist")
	ghClient := &gh.Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		RawBaseURL: srv.URL,
		WebBaseURL: srv.URL,
	}

	var stdout, stderr bytes.Buffer
	err := run(context.Background(), []string{
		"-verbose",
		"-config", cfgPath,
		"-out", outDir,
	}, runtimeDeps{
		now:          func() time.Time { return fixedNow },
		httpClient:   srv.Client(),
		githubClient: ghClient,
		socialFetcher: &site.SocialFetcher{
			HTTPClient:        srv.Client(),
			BlueskyAPIBaseURL: srv.URL,
			DecapiBaseURL:     srv.URL,
		},
		haberdasherHostBaseFn: func(host string) string {
			return srv.URL + "/hosts/" + host
		},
		stdout: &stdout,
		stderr: &stderr,
	})
	if err != nil {
		t.Fatalf("run failed: %v\nstderr:\n%s", err, stderr.String())
	}

	dataBytes, err := os.ReadFile(filepath.Join(outDir, "data.json"))
	if err != nil {
		t.Fatalf("read data.json: %v", err)
	}

	var got site.SiteData
	if err := json.Unmarshal(dataBytes, &got); err != nil {
		t.Fatalf("unmarshal data.json: %v", err)
	}

	if len(got.Projects) != 2 {
		t.Fatalf("len(Projects) = %d, want 2", len(got.Projects))
	}
	if got.Projects[0].Name != "Deb Get" || got.Projects[0].Slug != "deb-get" || got.Projects[1].Name != "Extra Tool" || got.Projects[1].Slug != "extra-tool" {
		t.Errorf("unexpected project order or display names: %+v", got.Projects)
	}
	if len(got.Packages) != 1 || got.Packages[0].Host != "apt.wimpys.world" {
		t.Errorf("unexpected packages: %+v", got.Packages)
	}
	if len(got.Links) != 2 || got.Links[0].Badge != "195 online" || got.Links[1].Badge != "1 active" {
		t.Errorf("unexpected links enrichment: %+v", got.Links)
	}
	if len(got.Media) != 1 || got.Media[0].Kind != "episode" {
		t.Errorf("len(Media) = %d, want 1 episode only: %+v", len(got.Media), got.Media)
	}
	if len(got.Blog) != 10 {
		t.Errorf("len(Blog) = %d, want 10", len(got.Blog))
	}
	for _, rel := range []string{"vendor/pixi.min.mjs", "vendor/pixi.LICENSE"} {
		if _, err := os.Stat(filepath.Join(outDir, rel)); err != nil {
			t.Errorf("expected vendored asset %q: %v", rel, err)
		}
	}
	if !strings.Contains(stderr.String(), "site: done in") {
		t.Errorf("expected verbose completion log in stderr, got: %s", stderr.String())
	}
}

func TestRunErrorsOnMissingConfig(t *testing.T) {
	t.Parallel()

	var stderr bytes.Buffer
	err := run(context.Background(), []string{"-config", filepath.Join(t.TempDir(), "missing.yaml")}, runtimeDeps{
		stderr: &stderr,
	})
	if err == nil {
		t.Fatal("expected error for missing config")
	}
}

func TestRunGitHubOutageFallsBackToCachedData(t *testing.T) {
	t.Parallel()

	fixedNow := time.Date(2026, 11, 25, 10, 0, 0, 0, time.UTC)

	cached := site.SiteData{
		DefaultSort: "stars",
		HostLogos:   map[string]string{"apt.wimpys.world": "<svg>apt</svg>"},
		Stats: site.StatsData{
			TotalStars:     5000,
			StarsFormatted: "5,000",
			Followers:      800,
			ActiveSponsors: 5,
			DiscordOnline:  150,
			DiscordMembers: 1400,
		},
		Projects: []site.ProjectCard{
			{
				ID:             "deb-get",
				FullName:       "wimpysworld/deb-get",
				Name:           "Deb Get",
				Slug:           "deb-get",
				Description:    "Cached deb-get description",
				Language:       "Shell",
				Stars:          4200,
				StarsFormatted: "4,200",
				StarsCompact:   "4.2k",
				LatestTag:      "v0.4.5",
			},
			{
				ID:             "extra-tool",
				FullName:       "wimpysworld/extra-tool",
				Name:           "Extra Tool",
				Slug:           "extra-tool",
				Description:    "Cached extra-tool description",
				Language:       "Nix",
				Stars:          210,
				StarsFormatted: "210",
				StarsCompact:   "210",
			},
		},
		Packages: []site.PackageHostCard{
			{ID: "apt", Name: "apt", Host: "apt.wimpys.world", PackageCount: 4},
		},
		Links: []site.LinkCard{
			{
				ID:       "github",
				Badge:    "5 active",
				Stats:    []site.StatRow{{Label: "STARS", Value: "5,000"}},
				Sponsors: []site.SponsorRef{{Login: "alice", URL: "https://github.com/alice"}},
			},
		},
	}

	// Simulate total GitHub outage (503) while blog RSS and fallback data.json succeed.
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/fallback/data.json":
			writeTestJSON(t, w, cached)
		case "/blog.xml":
			_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><item><title>Fresh Blog Post</title><link>https://wimpys.world/blog/posts/fresh/</link><pubDate>Wed, 25 Nov 2026 09:00:00 +0000</pubDate><description>Live post during GitHub outage.</description></item></channel></rss>`))
		default:
			http.Error(w, "GitHub unavailable", http.StatusServiceUnavailable)
		}
	}))
	t.Cleanup(srv.Close)

	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "vitrine.yaml")
	cfgYAML := `profile:
  name: "Martin Wimpress"
  handle: "exampleuser"
github:
  username: "exampleuser"
  sponsors_url: "https://github.com/sponsors/exampleuser"
haberdasher:
  enabled: true
  config_url: "` + srv.URL + `/haberdasher.yaml"
  sort: stars
  hosts:
    - "apt.wimpys.world"
projects:
  - repo: "wimpysworld/extra-tool"
feeds:
  blog:
    enabled: true
    title: "Blog"
    url: "` + srv.URL + `/blog.xml"
    site_url: "https://wimpys.world/blog"
    max_items: 5
site:
  title: "Wimpy's World"
  description: "Updated offline tagline"
  domain: "wimpys.world"
  url: "https://wimpys.world"
  default_deck: "projects"
  links:
    - title: "GitHub"
      slug: "github"
      category: "Code"
      description: "Open-source repositories."
      url: "https://github.com/exampleuser"
      icon: "github"
`
	if err := os.WriteFile(cfgPath, []byte(cfgYAML), 0o600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	outDir := filepath.Join(dir, "dist")
	cacheFile := filepath.Join(dir, "cache", "site-data.json")
	ghClient := &gh.Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		RawBaseURL: srv.URL,
		WebBaseURL: srv.URL,
	}

	var stderr bytes.Buffer
	err := run(context.Background(), []string{
		"-config", cfgPath,
		"-out", outDir,
		"-fallback-data", srv.URL + "/fallback/data.json",
		"-cache", cacheFile,
	}, runtimeDeps{
		now:          func() time.Time { return fixedNow },
		httpClient:   srv.Client(),
		githubClient: ghClient,
		haberdasherHostBaseFn: func(host string) string {
			return srv.URL + "/hosts/" + host
		},
		stderr: &stderr,
	})
	if err != nil {
		t.Fatalf("run during GitHub outage failed: %v\nstderr:\n%s", err, stderr.String())
	}

	dataBytes, err := os.ReadFile(filepath.Join(outDir, "data.json"))
	if err != nil {
		t.Fatalf("read data.json: %v", err)
	}
	var got site.SiteData
	if err := json.Unmarshal(dataBytes, &got); err != nil {
		t.Fatalf("unmarshal data.json: %v", err)
	}

	if got.Profile.Subtitle != "Updated offline tagline" {
		t.Errorf("Subtitle = %q, want Updated offline tagline", got.Profile.Subtitle)
	}
	if len(got.Projects) != 2 || got.Projects[0].Stars != 4200 || got.Projects[1].Stars != 210 {
		t.Errorf("expected cached projects restored and sorted, got: %+v", got.Projects)
	}
	if len(got.Packages) != 1 || got.Stats.TotalStars != 5000 {
		t.Errorf("expected cached packages and stats restored: packages=%d stats=%+v", len(got.Packages), got.Stats)
	}
	if len(got.Links) != 1 || len(got.Links[0].Sponsors) != 1 || got.Links[0].Badge != "5 active" {
		t.Errorf("expected cached GitHub link sponsors/badge restored: %+v", got.Links)
	}
	if len(got.Media) != 0 {
		t.Errorf("expected empty Media when only blog feed is enabled, got: %+v", got.Media)
	}
	if len(got.Blog) != 1 || got.Blog[0].Title != "Fresh Blog Post" {
		t.Errorf("expected fresh live blog post alongside cached GitHub data: %+v", got.Blog)
	}
	if _, err := os.Stat(cacheFile); err != nil {
		t.Errorf("expected cache file written at %q: %v", cacheFile, err)
	}
	if !strings.Contains(stderr.String(), "warning: applied fallback data") {
		t.Errorf("expected fallback warning in stderr, got: %s", stderr.String())
	}
}

func TestRunFetchesDualYouTubeFeedEvenWhenDisabledForVitrine(t *testing.T) {
	t.Parallel()

	fixedNow := time.Date(2026, 11, 25, 12, 0, 0, 0, time.UTC)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.URL.Path == "/feeds/videos.xml" && r.URL.Query().Get("playlist_id") == "UULFdemo1234":
			_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <entry><yt:videoId>vid0001</yt:videoId><title>Video 1</title><link rel="alternate" href="https://www.youtube.com/watch?v=vid0001"/><published>2026-11-25T10:00:00Z</published><media:group><media:description>V1</media:description></media:group></entry>
  <entry><yt:videoId>both001</yt:videoId><title>Both Stream and Video</title><link rel="alternate" href="https://www.youtube.com/watch?v=both001"/><published>2026-11-23T10:00:00Z</published><media:group><media:description>Shared</media:description></media:group></entry>
  <entry><yt:videoId>vid0003</yt:videoId><title>Video 3</title><link rel="alternate" href="https://www.youtube.com/watch?v=vid0003"/><published>2026-11-21T10:00:00Z</published><media:group><media:description>V3</media:description></media:group></entry>
  <entry><yt:videoId>vid0004</yt:videoId><title>Video 4</title><link rel="alternate" href="https://www.youtube.com/watch?v=vid0004"/><published>2026-11-19T10:00:00Z</published><media:group><media:description>V4</media:description></media:group></entry>
</feed>`))
		case r.URL.Path == "/feeds/videos.xml" && r.URL.Query().Get("playlist_id") == "UULVdemo1234":
			_, _ = w.Write([]byte(`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <entry><yt:videoId>live001</yt:videoId><title>Stream 1</title><link rel="alternate" href="https://www.youtube.com/watch?v=live001"/><published>2026-11-24T10:00:00Z</published><media:group><media:description>S1</media:description></media:group></entry>
  <entry><yt:videoId>both001</yt:videoId><title>Both Stream and Video</title><link rel="alternate" href="https://www.youtube.com/watch?v=both001"/><published>2026-11-23T10:00:00Z</published><media:group><media:description>Shared</media:description></media:group></entry>
  <entry><yt:videoId>live003</yt:videoId><title>Stream 3</title><link rel="alternate" href="https://www.youtube.com/watch?v=live003"/><published>2026-11-22T10:00:00Z</published><media:group><media:description>S3</media:description></media:group></entry>
</feed>`))
		case r.URL.Path == "/watch":
			switch r.URL.Query().Get("v") {
			case "vid0001":
				_, _ = w.Write([]byte(`<meta itemprop="duration" content="PT25M10S">`))
			case "live001":
				_, _ = w.Write([]byte(`<meta itemprop="duration" content="PT3H10M0S">`))
			case "both001":
				_, _ = w.Write([]byte(`<script>{"lengthSeconds":"5400"}</script>`))
			case "live003":
				_, _ = w.Write([]byte(`<meta itemprop="duration" content="PT2H5M0S">`))
			case "vid0003":
				_, _ = w.Write([]byte(`<meta itemprop="duration" content="PT40M0S">`))
			default:
				http.NotFound(w, r)
			}
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)

	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "vitrine.yaml")
	cfgYAML := `profile:
  name: "Martin Wimpress"
  handle: "exampleuser"
haberdasher:
  enabled: false
feeds:
  youtube:
    enabled: false
    title: "YouTube"
    url: "` + srv.URL + `/feeds/videos.xml?channel_id=UCdemo1234"
    site_url: "https://youtube.com/WimpysWorld"
    max_items: 5
site:
  title: "Wimpy's World"
  domain: "wimpys.world"
  url: "https://wimpys.world"
  links:
    - title: "Wimpy's World Blog"
      slug: "wimpys-world-blog"
      category: "Sites"
      url: "https://wimpys.world/blog"
      icon: "blog"
    - title: "YouTube"
      slug: "youtube"
      category: "Video"
      url: "https://youtube.com/WimpysWorld"
      icon: "youtube"
`
	if err := os.WriteFile(cfgPath, []byte(cfgYAML), 0o600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	outDir := filepath.Join(dir, "dist")
	ghClient := &gh.Client{
		HTTPClient: srv.Client(),
		APIBaseURL: srv.URL,
		RawBaseURL: srv.URL,
		WebBaseURL: srv.URL,
	}

	var stderr bytes.Buffer
	err := run(context.Background(), []string{"-config", cfgPath, "-out", outDir}, runtimeDeps{
		now:                 func() time.Time { return fixedNow },
		httpClient:          srv.Client(),
		githubClient:        ghClient,
		youtubeWatchBaseURL: srv.URL,
		stderr:              &stderr,
	})
	if err != nil {
		t.Fatalf("run failed: %v\nstderr:\n%s", err, stderr.String())
	}

	dataBytes, err := os.ReadFile(filepath.Join(outDir, "data.json"))
	if err != nil {
		t.Fatalf("read data.json: %v", err)
	}
	var got site.SiteData
	if err := json.Unmarshal(dataBytes, &got); err != nil {
		t.Fatalf("unmarshal data.json: %v", err)
	}

	if len(got.Links) != 1 || got.Links[0].ID != "youtube" {
		t.Fatalf("expected blog excluded from Links, got: %+v", got.Links)
	}
	if len(got.Media) != 5 {
		t.Fatalf("len(Media) = %d, want top 5 YouTube cards: %+v", len(got.Media), got.Media)
	}

	wantOrder := []struct {
		videoID  string
		kind     string
		duration string
	}{
		{"vid0001", "Video", "25 min"},
		{"live001", "Livestream", "3h 10m"},
		{"both001", "Livestream", "1h 30m"},
		{"live003", "Livestream", "2h 5m"},
		{"vid0003", "Video", "40 min"},
	}
	for i, tc := range wantOrder {
		if got.Media[i].VideoID != tc.videoID || got.Media[i].MediaKind != tc.kind || got.Media[i].Badge != tc.kind || got.Media[i].Duration != tc.duration {
			t.Errorf("Media[%d] = (video_id=%q, media_kind=%q, badge=%q, duration=%q), want (%q, %q, %q)", i, got.Media[i].VideoID, got.Media[i].MediaKind, got.Media[i].Badge, got.Media[i].Duration, tc.videoID, tc.kind, tc.duration)
		}
	}
}

func writeTestJSON(t *testing.T, w http.ResponseWriter, v any) {
	t.Helper()
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		t.Fatalf("encode test JSON: %v", err)
	}
}

func TestRunEnrichesProjectRepoStatsWithTokenAndSkipsWithout(t *testing.T) {
	t.Parallel()

	fixedNow := time.Date(2026, 11, 24, 12, 0, 0, 0, time.UTC)

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/repos/wimpysworld/demo-app":
			writeTestJSON(t, w, map[string]any{
				"full_name":         "wimpysworld/demo-app",
				"name":              "demo-app",
				"owner":             map[string]string{"login": "wimpysworld"},
				"description":       "Demo tool",
				"html_url":          "https://github.com/wimpysworld/demo-app",
				"default_branch":    "main",
				"language":          "Go",
				"stargazers_count":  321,
				"open_issues_count": 7,
				"has_issues":        true,
			})
		case "/repos/wimpysworld/demo-app/releases/latest":
			writeTestJSON(t, w, map[string]any{
				"tag_name":     "v1.2.0",
				"html_url":     "https://github.com/wimpysworld/demo-app/releases/tag/v1.2.0",
				"published_at": fixedNow.Add(-72 * time.Hour),
			})
		case "/repos/wimpysworld/demo-app/commits":
			w.Header().Set("Link", `<https://api.github.com/repos/wimpysworld/demo-app/commits?per_page=1&page=88>; rel="last"`)
			writeTestJSON(t, w, []map[string]any{
				{"commit": map[string]any{"committer": map[string]any{"date": fixedNow.Add(-24 * time.Hour)}}},
			})
		case "/repos/wimpysworld/demo-app/contributors":
			w.Header().Set("Link", `<https://api.github.com/repos/wimpysworld/demo-app/contributors?per_page=1&anon=false&page=5>; rel="last"`)
			writeTestJSON(t, w, []map[string]any{{"login": "flexiondotorg"}})
		case "/repos/wimpysworld/demo-app/pulls":
			if r.URL.Query().Get("state") == "open" {
				w.Header().Set("Link", `<https://api.github.com/repos/wimpysworld/demo-app/pulls?state=open&per_page=1&page=2>; rel="last"`)
				writeTestJSON(t, w, []map[string]any{{"id": 1}})
				return
			}
			w.Header().Set("Link", `<https://api.github.com/repos/wimpysworld/demo-app/pulls?state=closed&per_page=1&page=19>; rel="last"`)
			writeTestJSON(t, w, []map[string]any{{"id": 2}})
		case "/search/issues":
			writeTestJSON(t, w, map[string]any{"total_count": 34, "items": []any{}})
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)

	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "vitrine.yaml")
	cfgYAML := `profile:
  name: "Martin Wimpress"
haberdasher:
  enabled: false
projects:
  - repo: "wimpysworld/demo-app"
site:
  title: "Martin Wimpress"
`
	if err := os.WriteFile(cfgPath, []byte(cfgYAML), 0o600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	// 1. With token: repo_stats is fetched and persisted.
	outWithToken := filepath.Join(dir, "dist-token")
	cacheFile := filepath.Join(dir, "cache.json")
	var stderrToken bytes.Buffer
	err := run(context.Background(), []string{
		"-verbose",
		"-config", cfgPath,
		"-out", outWithToken,
		"-cache", cacheFile,
	}, runtimeDeps{
		now:        func() time.Time { return fixedNow },
		httpClient: srv.Client(),
		githubClient: &gh.Client{
			HTTPClient: srv.Client(),
			APIBaseURL: srv.URL,
			RawBaseURL: srv.URL,
			WebBaseURL: srv.URL,
			Token:      "test-token",
		},
		stderr: &stderrToken,
	})
	if err != nil {
		t.Fatalf("run with token failed: %v\nstderr:\n%s", err, stderrToken.String())
	}

	raw, err := os.ReadFile(filepath.Join(outWithToken, "data.json"))
	if err != nil {
		t.Fatalf("read data.json: %v", err)
	}
	var gotToken site.SiteData
	if err := json.Unmarshal(raw, &gotToken); err != nil {
		t.Fatalf("unmarshal data.json: %v", err)
	}
	if len(gotToken.Projects) != 1 || gotToken.Projects[0].RepoStats == nil {
		t.Fatalf("expected 1 project with RepoStats, got: %+v", gotToken.Projects)
	}
	rs := gotToken.Projects[0].RepoStats
	if rs.Commits != 88 || rs.LastCommitAge != "1d ago" || !rs.HasIssues || rs.OpenIssues != 5 || rs.ClosedIssues == nil || *rs.ClosedIssues != 34 || rs.OpenPRs != 2 || rs.ClosedPRs != 19 || rs.Contributors != 5 {
		t.Errorf("unexpected RepoStats: %+v", rs)
	}

	// 2. Without token: skips per-repo stats API calls and backfills from cache with refreshed LastCommitAge.
	outNoToken := filepath.Join(dir, "dist-notoken")
	var stderrNoToken bytes.Buffer
	laterNow := fixedNow.Add(48 * time.Hour)
	err = run(context.Background(), []string{
		"-verbose",
		"-config", cfgPath,
		"-out", outNoToken,
		"-cache", cacheFile,
	}, runtimeDeps{
		now:        func() time.Time { return laterNow },
		httpClient: srv.Client(),
		githubClient: &gh.Client{
			HTTPClient: srv.Client(),
			APIBaseURL: srv.URL,
			RawBaseURL: srv.URL,
			WebBaseURL: srv.URL,
			Token:      "",
		},
		stderr: &stderrNoToken,
	})
	if err != nil {
		t.Fatalf("run without token failed: %v\nstderr:\n%s", err, stderrNoToken.String())
	}
	if !strings.Contains(stderrNoToken.String(), "skipping per-repository GitHub stats") {
		t.Errorf("expected skip message in stderr, got: %s", stderrNoToken.String())
	}

	rawNoToken, err := os.ReadFile(filepath.Join(outNoToken, "data.json"))
	if err != nil {
		t.Fatalf("read no-token data.json: %v", err)
	}
	var gotNoToken site.SiteData
	if err := json.Unmarshal(rawNoToken, &gotNoToken); err != nil {
		t.Fatalf("unmarshal no-token data.json: %v", err)
	}
	if len(gotNoToken.Projects) != 1 || gotNoToken.Projects[0].RepoStats == nil {
		t.Fatalf("expected cached RepoStats backfilled, got: %+v", gotNoToken.Projects)
	}
	if gotNoToken.Projects[0].RepoStats.LastCommitAge != "3d ago" {
		t.Errorf("backfilled LastCommitAge = %q, want 3d ago", gotNoToken.Projects[0].RepoStats.LastCommitAge)
	}
}
