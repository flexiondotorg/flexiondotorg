package render

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/flexiondotorg/flexiondotorg/internal/config"
	gh "github.com/flexiondotorg/flexiondotorg/internal/github"
	"github.com/flexiondotorg/flexiondotorg/internal/rss"
)

func TestHumanizeTime(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 11, 23, 12, 0, 0, 0, time.UTC)
	cases := []struct {
		name string
		at   time.Time
		want string
	}{
		{name: "zero", at: time.Time{}, want: ""},
		{name: "future", at: now.Add(2 * time.Hour), want: "today"},
		{name: "hours ago", at: now.Add(-6 * time.Hour), want: "today"},
		{name: "one day", at: now.Add(-24 * time.Hour), want: "1 day ago"},
		{name: "five days", at: now.Add(-5 * 24 * time.Hour), want: "5 days ago"},
		{name: "one week", at: now.Add(-7 * 24 * time.Hour), want: "1 week ago"},
		{name: "two weeks", at: now.Add(-15 * 24 * time.Hour), want: "2 weeks ago"},
		{name: "one month", at: now.Add(-35 * 24 * time.Hour), want: "1 month ago"},
		{name: "three months", at: now.Add(-95 * 24 * time.Hour), want: "3 months ago"},
		{name: "one year", at: now.Add(-400 * 24 * time.Hour), want: "1 year ago"},
		{name: "two years", at: now.Add(-800 * 24 * time.Hour), want: "2 years ago"},
	}

	for _, tc := range cases {
		if got := HumanizeTime(tc.at, now); got != tc.want {
			t.Errorf("%s: HumanizeTime() = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestFormatCompactAge(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 11, 23, 12, 0, 0, 0, time.UTC)
	cases := []struct {
		at   time.Time
		want string
	}{
		{at: time.Time{}, want: ""},
		{at: now.Add(-3 * time.Hour), want: "today"},
		{at: now.Add(-3 * 24 * time.Hour), want: "3d ago"},
		{at: now.Add(-14 * 24 * time.Hour), want: "2w ago"},
		{at: now.Add(-90 * 24 * time.Hour), want: "3mo ago"},
		{at: now.Add(-400 * 24 * time.Hour), want: "1y ago"},
	}

	for _, tc := range cases {
		if got := FormatCompactAge(tc.at, now); got != tc.want {
			t.Errorf("FormatCompactAge(%v) = %q, want %q", tc.at, got, tc.want)
		}
	}
}

func TestJoinAssetURLAndFormatInt(t *testing.T) {
	t.Parallel()

	urlCases := []struct {
		base string
		file string
		want string
	}{
		{base: "./assets", file: "hero.svg", want: "./assets/hero.svg"},
		{base: "https://raw.githubusercontent.com/o/r/abc123/", file: "/hero.svg", want: "https://raw.githubusercontent.com/o/r/abc123/hero.svg"},
		{base: "", file: "hero.svg", want: "hero.svg"},
		{base: "./assets", file: "", want: ""},
		{base: "./assets", file: "https://example.com/a.svg", want: "https://example.com/a.svg"},
	}
	for _, tc := range urlCases {
		if got := JoinAssetURL(tc.base, tc.file); got != tc.want {
			t.Errorf("JoinAssetURL(%q, %q) = %q, want %q", tc.base, tc.file, got, tc.want)
		}
	}

	intCases := []struct {
		n    int
		want string
	}{
		{n: 0, want: "0"},
		{n: 42, want: "42"},
		{n: 999, want: "999"},
		{n: 1000, want: "1,000"},
		{n: 4698, want: "4,698"},
		{n: 1234567, want: "1,234,567"},
		{n: -12345, want: "-12,345"},
	}
	for _, tc := range intCases {
		if got := FormatInt(tc.n); got != tc.want {
			t.Errorf("FormatInt(%d) = %q, want %q", tc.n, got, tc.want)
		}
	}
}

func TestPictureTag(t *testing.T) {
	t.Parallel()

	gotWithWidth := PictureTag("https://example.com/assets/", "hero", `Wimpy's "World" & Friends`, 840)
	wantWithWidth := `<picture><source media="(prefers-color-scheme: dark)" srcset="https://example.com/assets/hero-dark.svg"><img src="https://example.com/assets/hero-light.svg" alt="Wimpy&#39;s &#34;World&#34; &amp; Friends" width="840"></picture>`
	if gotWithWidth != wantWithWidth {
		t.Errorf("PictureTag(width=840) =\n%s\nwant:\n%s", gotWithWidth, wantWithWidth)
	}

	gotNoWidth := PictureTag("./assets", "nav-mastodon", "Mastodon", 0)
	wantNoWidth := `<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/nav-mastodon-dark.svg"><img src="./assets/nav-mastodon-light.svg" alt="Mastodon"></picture>`
	if gotNoWidth != wantNoWidth {
		t.Errorf("PictureTag(width=0) =\n%s\nwant:\n%s", gotNoWidth, wantNoWidth)
	}

	if gotEmpty := PictureTag("./assets", "", "Empty", 100); gotEmpty != "" {
		t.Errorf("PictureTag(empty) = %q, want empty", gotEmpty)
	}

	gotAligned := PictureTagAligned("./assets", "podcast-logo", "Linux Matters Podcast", "right", 160, 160)
	wantAligned := `<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-logo-dark.svg"><img align="right" src="./assets/podcast-logo-light.svg" alt="Linux Matters Podcast" width="160" height="160"></picture>`
	if gotAligned != wantAligned {
		t.Errorf("PictureTagAligned() =\n%s\nwant:\n%s", gotAligned, wantAligned)
	}
}

func TestRenderTemplateHelpersAndConditionals(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 11, 23, 12, 0, 0, 0, time.UTC)
	tmpl := `Hero: {{assetURL .HeroFile}}
Picture: {{pictureTag .AssetBaseURL .HeroBase "Hero <Banner>" 840}}
Explicit: {{assetURL .AssetBaseURL .StatsFile}}
Stars: {{formatInt .GitHub.Stats.TotalStars}}
Tags: {{upper (join (index .Projects 0).Hosts ", ")}} / {{lower "HELLO"}}
Age: {{humanize (index .Projects 0).PublishedAt}}
{{- if and .YouTube .YouTube.Enabled .YouTube.Items}}
YOUTUBE_SECTION
{{- end}}
{{- if and .Twitch .Twitch.Enabled .Twitch.File}}
TWITCH_SECTION:{{assetURL .Twitch.File}}
{{- end}}`

	baseData := RenderData{
		Config:       &config.Config{},
		GeneratedAt:  now,
		AssetBaseURL: "https://example.com/assets",
		HeroBase:     "hero",
		HeroFile:     "hero-light.svg",
		StatsBase:    "stats",
		StatsFile:    "stats-light.svg",
		Projects: []ProjectView{
			{
				Name:        "Sample",
				Hosts:       []string{"apt", "nix"},
				PublishedAt: now.Add(-14 * 24 * time.Hour),
			},
		},
		GitHub: &gh.ProfileData{
			Stats: gh.Stats{TotalStars: 4698},
		},
		YouTube: &FeedView{
			Enabled: false,
			Items:   []rss.Item{{Title: "Video 1", URL: "https://youtube.example/1", PublishedAt: now}},
		},
		Twitch: &TwitchView{
			Enabled:  false,
			Live:     true,
			BaseName: "twitch-status",
			File:     "twitch-status-light.svg",
		},
	}

	outDisabled, err := Template(tmpl, baseData)
	if err != nil {
		t.Fatalf("Template (disabled) error: %v", err)
	}
	textDisabled := string(outDisabled)
	for _, want := range []string{
		"Hero: https://example.com/assets/hero-light.svg",
		`Picture: <picture><source media="(prefers-color-scheme: dark)" srcset="https://example.com/assets/hero-dark.svg"><img src="https://example.com/assets/hero-light.svg" alt="Hero &lt;Banner&gt;" width="840"></picture>`,
		"Explicit: https://example.com/assets/stats-light.svg",
		"Stars: 4,698",
		"Tags: APT, NIX / hello",
		"Age: 2 weeks ago",
	} {
		if !strings.Contains(textDisabled, want) {
			t.Errorf("missing %q in output:\n%s", want, textDisabled)
		}
	}
	if strings.Contains(textDisabled, "YOUTUBE_SECTION") || strings.Contains(textDisabled, "TWITCH_SECTION") {
		t.Errorf("expected disabled YouTube and Twitch sections to be omitted:\n%s", textDisabled)
	}

	baseData.YouTube.Enabled = true
	baseData.Twitch.Enabled = true
	outEnabled, err := Template(tmpl, baseData)
	if err != nil {
		t.Fatalf("Template (enabled) error: %v", err)
	}
	textEnabled := string(outEnabled)
	if !strings.Contains(textEnabled, "YOUTUBE_SECTION") {
		t.Errorf("expected enabled YouTube section in output:\n%s", textEnabled)
	}
	if !strings.Contains(textEnabled, "TWITCH_SECTION:https://example.com/assets/twitch-status-light.svg") {
		t.Errorf("expected enabled Twitch section in output:\n%s", textEnabled)
	}
}

func TestRenderFileAndErrors(t *testing.T) {
	t.Parallel()

	if _, err := File("", RenderData{}); err == nil {
		t.Fatal("expected error for empty template path")
	}

	dir := t.TempDir()
	path := filepath.Join(dir, "README.md.tpl")
	if err := os.WriteFile(path, []byte("Hello {{.Config.Profile.Name}}"), 0o600); err != nil {
		t.Fatalf("write template: %v", err)
	}

	out, err := File(path, RenderData{
		Config: &config.Config{
			Profile: config.ProfileConfig{Name: "Example"},
		},
	})
	if err != nil {
		t.Fatalf("File error: %v", err)
	}
	if string(out) != "Hello Example\n" {
		t.Fatalf("File = %q, want %q", string(out), "Hello Example\n")
	}
}

func TestRenderREADMETemplateLayoutAndVideosSection(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 11, 24, 12, 0, 0, 0, time.UTC)
	tmplPath := filepath.Join("..", "..", "templates", "README.md.tpl")

	makeData := func() RenderData {
		return RenderData{
			Config: &config.Config{
				Profile: config.ProfileConfig{
					HeroTitle: "WIMPY'S WORLD",
					HeroURL:   "https://wimpys.world",
					Bio:       "Short bio line.",
				},
				GitHub: config.GitHubConfig{
					Username:    "flexiondotorg",
					SponsorsURL: "https://github.com/sponsors/flexiondotorg",
				},
			},
			GeneratedAt:  now,
			AssetBaseURL: "./assets",
			HeroBase:     "hero",
			HeroFile:     "hero-light.svg",
			NavPills: []NavPillView{
				{Label: "Mastodon", URL: "https://example.social/@dev", BaseName: "nav-mastodon"},
			},
			Discord: &DiscordView{
				Enabled:  true,
				Name:     "Wimpy's World Discord",
				URL:      "https://wimpysworld.io/discord",
				BaseName: "discord",
			},
			Sponsors: &SponsorsView{
				Enabled:  true,
				URL:      "https://github.com/sponsors/flexiondotorg",
				Alt:      "Sponsor on GitHub",
				BaseName: "sponsors",
			},
			StatsBase: "stats",
			StatsFile: "stats-light.svg",
			Projects: []ProjectView{
				{Name: "Quickemu", URL: "https://github.com/quickemu-project/quickemu", BaseName: "project-quickemu"},
			},
			PackageHosts: []PackageHostView{
				{Name: "APT", Host: "apt.wimpys.world", URL: "https://apt.wimpys.world", BaseName: "host-apt"},
			},
			SectionBases: map[string]string{
				"projects":      "section-projects",
				"packages":      "section-packages",
				"contributions": "section-contributions",
				"releases":      "section-releases",
				"starred":       "section-starred",
				"podcast":       "section-podcast",
				"blog":          "section-blog",
				"videos":        "section-videos",
			},
			FooterBase:    "footer",
			FooterFile:    "footer-light.svg",
			VideosHeading: "VIDEOS & STREAMS",
			GitHub: &gh.ProfileData{
				Contributions: []gh.Contribution{
					{
						Kind:         gh.ContributionKindPR,
						RepoFullName: "upstream/project",
						RepoURL:      "https://github.com/upstream/project",
						Action:       "PR #12 merged",
						ActionURL:    "https://github.com/upstream/project/pull/12",
						Description:  "Upstream fix",
						OccurredAt:   now.Add(-24 * time.Hour),
					},
				},
				Releases: []gh.Release{
					{RepoFullName: "wimpysworld/tool", RepoURL: "https://github.com/wimpysworld/tool", TagName: "v1.2.3", ReleaseURL: "https://github.com/wimpysworld/tool/releases/tag/v1.2.3", PublishedAt: now.Add(-48 * time.Hour)},
				},
				Starred: []gh.StarredRepo{
					{RepoFullName: "other/repo", RepoURL: "https://github.com/other/repo", Stars: 1234, Description: "Nice repo"},
				},
			},
			Podcast: &FeedView{
				Enabled:   true,
				Title:     "Linux Matters Podcast",
				SiteURL:   "https://linuxmatters.sh",
				CoverURL:  "https://example.com/cover.png",
				CoverBase: "podcast-logo",
				Items: []rss.Item{
					{
						Title:       "Episode 1",
						URL:         "https://linuxmatters.sh/1",
						PublishedAt: now,
						Episode:     "94",
						Duration:    "35 min",
						Subtitle:    "Short episode subtitle.",
					},
					{
						Title:       "Episode Plain",
						URL:         "https://linuxmatters.sh/2",
						PublishedAt: now.Add(-48 * time.Hour),
					},
				},
				Links: []NavPillView{
					{Label: "Apple Podcasts", URL: "https://geo.itunes.apple.com/podcast/feed/id1682797246", BaseName: "podcast-apple-podcasts"},
					{Label: "Spotify", URL: "https://open.spotify.com/show/388W00MbvHGI69accqEHQK", BaseName: "podcast-spotify"},
					{Label: "YouTube", URL: "https://www.youtube.com/@Linux-Matters", BaseName: "podcast-youtube"},
					{Label: "RSS", URL: "https://linuxmatters.sh/episode/index.xml", BaseName: "podcast-rss"},
				},
			},
			Blog: &FeedView{
				Enabled: true,
				Title:   "Blog",
				SiteURL: "https://blog.wimpys.world",
				Items: []rss.Item{
					{
						Title:           "Post 1",
						URL:             "https://wimpysworld.com/1",
						PublishedAt:     now,
						ReadTimeMinutes: 4,
						Subtitle:        "Short blog summary.",
					},
					{
						Title:       "Post Plain",
						URL:         "https://wimpysworld.com/2",
						PublishedAt: now.Add(-72 * time.Hour),
					},
				},
			},
			Twitch: &TwitchView{
				Enabled:  true,
				Channel:  "WimpysWorld",
				URL:      "https://twitch.tv/WimpysWorld",
				Alt:      "Twitch offline",
				BaseName: "twitch-status",
			},
			YouTube: &FeedView{
				Enabled: true,
				Title:   "YouTube",
				Items:   []rss.Item{{Title: "Video 1", URL: "https://youtube.com/watch?v=1", PublishedAt: now}},
			},
		}
	}

	out, err := File(tmplPath, makeData())
	if err != nil {
		t.Fatalf("File(README.md.tpl) error: %v", err)
	}
	readme := string(out)

	orderMarkers := []string{
		"./assets/hero-dark.svg",
		"./assets/nav-mastodon-dark.svg",
		"Short bio line.",
		"./assets/discord-dark.svg",
		"./assets/stats-dark.svg",
		"./assets/section-projects-dark.svg",
		"./assets/project-quickemu-dark.svg",
		`<a href="https://github.com/sponsors/flexiondotorg"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/sponsors-dark.svg"><img src="./assets/sponsors-light.svg" alt="Sponsor on GitHub" width="840"></picture></a>`,
		"./assets/section-podcast-dark.svg",
		`<a href="https://linuxmatters.sh"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-logo-dark.svg"><img align="right" src="./assets/podcast-logo-light.svg" alt="Linux Matters Podcast" width="160" height="160"></picture></a>`,
		"- **#94** · **[Episode 1](https://linuxmatters.sh/1)** · `35 min` (today)",
		"  - Short episode subtitle.",
		"- **[Episode Plain](https://linuxmatters.sh/2)** (2 days ago)",
		"<br clear=\"right\" />",
		`<a href="https://geo.itunes.apple.com/podcast/feed/id1682797246"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-apple-podcasts-dark.svg"><img src="./assets/podcast-apple-podcasts-light.svg" alt="Apple Podcasts"></picture></a>`,
		`<a href="https://open.spotify.com/show/388W00MbvHGI69accqEHQK"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-spotify-dark.svg"><img src="./assets/podcast-spotify-light.svg" alt="Spotify"></picture></a>`,
		`<a href="https://www.youtube.com/@Linux-Matters"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-youtube-dark.svg"><img src="./assets/podcast-youtube-light.svg" alt="YouTube"></picture></a>`,
		`<a href="https://linuxmatters.sh/episode/index.xml"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/podcast-rss-dark.svg"><img src="./assets/podcast-rss-light.svg" alt="RSS"></picture></a>`,
		"./assets/section-packages-dark.svg",
		"./assets/section-releases-dark.svg",
		"./assets/section-contributions-dark.svg",
		"- [**upstream/project**](https://github.com/upstream/project) ([PR #12 merged](https://github.com/upstream/project/pull/12), 1 day ago) - Upstream fix",
		"./assets/section-starred-dark.svg",
		`<a href="https://blog.wimpys.world"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/section-blog-dark.svg"><img src="./assets/section-blog-light.svg" alt="Blog" width="840"></picture></a>`,
		"- **[Post 1](https://wimpysworld.com/1)** · `4 min read` (today)",
		"  - Short blog summary.",
		"- **[Post Plain](https://wimpysworld.com/2)** (3 days ago)",
		`./assets/section-videos-dark.svg`,
		`alt="VIDEOS &amp; STREAMS"`,
		"[Video 1](https://youtube.com/watch?v=1)",
		"./assets/twitch-status-dark.svg",
		`<a href="https://github.com/flexiondotorg/flexiondotorg/tree/main/cmd/vitrine"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/footer-dark.svg"><img src="./assets/footer-light.svg" alt="Crafted with Vitrine" width="840"></picture></a>`,
	}
	prevIdx := -1
	for _, marker := range orderMarkers {
		idx := strings.Index(readme, marker)
		if idx < 0 {
			t.Fatalf("rendered README missing marker %q:\n%s", marker, readme)
		}
		if idx <= prevIdx {
			t.Errorf("marker %q (pos %d) must appear after previous marker (pos %d):\n%s", marker, idx, prevIdx, readme)
		}
		prevIdx = idx
	}

	const wantFooter = "<p align=\"center\">\n  <a href=\"https://github.com/flexiondotorg/flexiondotorg/tree/main/cmd/vitrine\"><picture><source media=\"(prefers-color-scheme: dark)\" srcset=\"./assets/footer-dark.svg\"><img src=\"./assets/footer-light.svg\" alt=\"Crafted with Vitrine\" width=\"840\"></picture></a>\n</p>"
	if !strings.HasSuffix(strings.TrimSpace(readme), wantFooter) {
		t.Errorf("rendered README must end with Vitrine footer %q:\n%s", wantFooter, readme)
	}

	t.Run("youtube only", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.Twitch = nil
		d.VideosHeading = "VIDEOS"
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		if !strings.Contains(got, `alt="VIDEOS"`) || !strings.Contains(got, "[Video 1](https://youtube.com/watch?v=1)") {
			t.Errorf("youtube-only output missing VIDEOS divider or item:\n%s", got)
		}
		if strings.Contains(got, "twitch-status") {
			t.Errorf("youtube-only output must not contain twitch-status:\n%s", got)
		}
	})

	t.Run("twitch only", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.YouTube.Enabled = false
		d.VideosHeading = "STREAMS"
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		if !strings.Contains(got, `alt="STREAMS"`) || !strings.Contains(got, "twitch-status-dark.svg") {
			t.Errorf("twitch-only output missing STREAMS divider or tile:\n%s", got)
		}
		if strings.Contains(got, "[Video 1]") {
			t.Errorf("twitch-only output must not contain YouTube videos:\n%s", got)
		}
	})

	t.Run("neither videos nor streams", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.Twitch.Enabled = false
		d.YouTube.Enabled = false
		d.VideosHeading = ""
		delete(d.SectionBases, "videos")
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		if strings.Contains(got, "section-videos") || strings.Contains(got, "twitch-status") || strings.Contains(got, "[Video 1]") {
			t.Errorf("disabled videos/streams must be omitted:\n%s", got)
		}
		if !strings.HasSuffix(strings.TrimSpace(got), wantFooter) {
			t.Errorf("rendered README without videos/streams must still end with Vitrine footer %q:\n%s", wantFooter, got)
		}
	})

	t.Run("podcast without links", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.Podcast.Links = nil
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		if strings.Contains(got, "podcast-apple-podcasts") || strings.Contains(got, "podcast-spotify") {
			t.Errorf("podcast without links must not emit subscribe pills:\n%s", got)
		}
		if !strings.Contains(got, "<br clear=\"right\" />") {
			t.Errorf("podcast without links must still emit clear break:\n%s", got)
		}
	})

	t.Run("nil sponsors fallback", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.Sponsors = nil
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		if strings.Contains(got, "sponsors-dark.svg") {
			t.Errorf("nil Sponsors must not emit sponsors-dark.svg:\n%s", got)
		}
		if !strings.Contains(got, `href="https://github.com/sponsors/flexiondotorg">Sponsor on GitHub</a>`) {
			t.Errorf("nil Sponsors fallback link missing:\n%s", got)
		}
	})

	t.Run("empty footer fallback", func(t *testing.T) {
		t.Parallel()
		d := makeData()
		d.FooterBase = ""
		b, err := File(tmplPath, d)
		if err != nil {
			t.Fatalf("File error: %v", err)
		}
		got := string(b)
		const fallbackFooter = `<p align="center"><sub>Crafted with <a href="https://github.com/flexiondotorg/flexiondotorg/tree/main/cmd/vitrine">Vitrine</a></sub></p>`
		if !strings.HasSuffix(strings.TrimSpace(got), fallbackFooter) {
			t.Errorf("empty FooterBase must fall back to text footer %q:\n%s", fallbackFooter, got)
		}
	})
}
