package rss

import (
	"context"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
)

const (
	// MediaKindVideo labels a standard YouTube upload.
	MediaKindVideo = "Video"
	// MediaKindLivestream labels a YouTube livestream or VOD from the UULV feed.
	MediaKindLivestream = "Livestream"

	minYouTubeVideoIDLen = 6
	maxYouTubeVideoIDLen = 20

	defaultYouTubeWatchBaseURL = "https://www.youtube.com"
	youtubeConsentCookie       = "SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg"
	youtubeWatchUserAgent      = "vitrine-site/1.0 (+https://wimpys.world)"
	maxYouTubeWatchBodyBytes   = 4 << 20
	maxYouTubeWatchConcurrency = 5
)

var (
	reYouTubeMetaDuration    = regexp.MustCompile(`(?i)<meta\b[^>]*\bitemprop=["']duration["'][^>]*\bcontent=["'](P[^"']+)["']`)
	reYouTubeMetaDurationAlt = regexp.MustCompile(`(?i)<meta\b[^>]*\bcontent=["'](P[^"']+)["'][^>]*\bitemprop=["']duration["']`)
	reYouTubeLengthSeconds   = regexp.MustCompile(`"lengthSeconds"\s*:\s*"(\d+)"`)
	reISO8601Duration        = regexp.MustCompile(`(?i)^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)(?:\.\d+)?S)?$`)
)

// ValidYouTubeVideoID reports whether id matches ^[A-Za-z0-9_-]{6,20}$.
func ValidYouTubeVideoID(id string) bool {
	if len(id) < minYouTubeVideoIDLen || len(id) > maxYouTubeVideoIDLen {
		return false
	}
	for i := range len(id) {
		ch := id[i]
		isLetter := (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')
		isDigit := ch >= '0' && ch <= '9'
		if !isLetter && !isDigit && ch != '_' && ch != '-' {
			return false
		}
	}
	return true
}

// ExtractYouTubeVideoID extracts and validates a YouTube video ID from a
// youtube.com, youtube-nocookie.com, or youtu.be URL.
func ExtractYouTubeVideoID(rawURL string) string {
	parsed, err := url.Parse(strings.TrimSpace(rawURL))
	if err != nil {
		return ""
	}
	host := strings.ToLower(strings.TrimPrefix(parsed.Hostname(), "www."))
	host = strings.TrimPrefix(host, "m.")

	var candidate string
	switch host {
	case "youtu.be":
		trimmed := strings.Trim(parsed.Path, "/")
		if seg, _, _ := strings.Cut(trimmed, "/"); seg != "" {
			candidate = seg
		}
	case "youtube.com", "youtube-nocookie.com":
		if v := strings.TrimSpace(parsed.Query().Get("v")); v != "" {
			candidate = v
		} else {
			parts := strings.Split(strings.Trim(parsed.Path, "/"), "/")
			if len(parts) >= 2 {
				switch strings.ToLower(parts[0]) {
				case "live", "shorts", "embed", "v":
					candidate = strings.TrimSpace(parts[1])
				}
			}
		}
	default:
		return ""
	}

	if ValidYouTubeVideoID(candidate) {
		return candidate
	}
	return ""
}

// YouTubePlaylistURLs derives the UULF (regular videos) and UULV (livestreams)
// Atom playlist feed URLs from a YouTube channel_id=UC<rest> feed URL.
func YouTubePlaylistURLs(channelFeedURL string) (videosURL, livestreamsURL string, ok bool) {
	parsed, err := url.Parse(strings.TrimSpace(channelFeedURL))
	if err != nil {
		return "", "", false
	}
	q := parsed.Query()
	channelID := strings.TrimSpace(q.Get("channel_id"))
	if !strings.HasPrefix(channelID, "UC") || len(channelID) <= 2 {
		return "", "", false
	}
	rest := channelID[2:]

	buildPlaylistURL := func(prefix string) string {
		clone := *parsed
		pq := clone.Query()
		pq.Del("channel_id")
		pq.Set("playlist_id", prefix+rest)
		clone.RawQuery = pq.Encode()
		return clone.String()
	}

	return buildPlaylistURL("UULF"), buildPlaylistURL("UULV"), true
}

// FetchYouTube fetches recent YouTube uploads and livestreams.
// When feedURL carries channel_id=UC<rest>, it queries both playlist_id=UULF<rest>
// (regular videos) and playlist_id=UULV<rest> (livestreams), falling back to the
// original channel_id feed if either playlist fetch fails. Items are deduplicated
// by VideoID (preserving "Livestream" when present in both), sorted newest-first
// by PublishedAt, and capped at limit.
func FetchYouTube(ctx context.Context, client *http.Client, feedURL string, limit int) ([]Item, error) {
	if err := validateHTTPURL(feedURL); err != nil {
		return nil, fmt.Errorf("invalid youtube feed url: %w", err)
	}

	videosURL, streamsURL, hasChannelID := YouTubePlaylistURLs(feedURL)
	if !hasChannelID {
		items, err := Fetch(ctx, client, feedURL, 0)
		if err != nil {
			return nil, err
		}
		tagMediaKind(items, MediaKindVideo)
		return MergeYouTubeItems(limit, items), nil
	}

	videoItems, videoErr := Fetch(ctx, client, videosURL, 0)
	if videoErr == nil {
		tagMediaKind(videoItems, MediaKindVideo)
	}

	streamItems, streamErr := Fetch(ctx, client, streamsURL, 0)
	if streamErr == nil {
		tagMediaKind(streamItems, MediaKindLivestream)
	}

	var fallbackItems []Item
	var fallbackErr error
	if videoErr != nil || streamErr != nil {
		fallbackItems, fallbackErr = Fetch(ctx, client, feedURL, 0)
		if fallbackErr == nil {
			tagMediaKind(fallbackItems, MediaKindVideo)
		}
	}

	if videoErr != nil && streamErr != nil && fallbackErr != nil {
		return nil, fmt.Errorf("fetch youtube feeds: %w", errors.Join(videoErr, streamErr, fallbackErr))
	}

	return MergeYouTubeItems(limit, streamItems, videoItems, fallbackItems), nil
}

// MergeYouTubeItems deduplicates YouTube feed slices by VideoID (preferring
// MediaKindLivestream when an item appears in both feeds), sorts newest-first
// by PublishedAt, and trims to limit when limit > 0.
func MergeYouTubeItems(limit int, groups ...[]Item) []Item {
	merged := make([]Item, 0)
	indexByKey := make(map[string]int)

	for _, group := range groups {
		for _, item := range group {
			if !ValidYouTubeVideoID(item.VideoID) {
				item.VideoID = ExtractYouTubeVideoID(item.URL)
			}
			if item.MediaKind == "" {
				item.MediaKind = MediaKindVideo
			}

			key := youtubeDedupeKey(item)
			if key != "" {
				if idx, exists := indexByKey[key]; exists {
					merged[idx] = mergeYouTubeItem(merged[idx], item)
					continue
				}
				indexByKey[key] = len(merged)
			}
			merged = append(merged, item)
		}
	}

	slices.SortStableFunc(merged, func(a, b Item) int {
		if a.PublishedAt.After(b.PublishedAt) {
			return -1
		}
		if a.PublishedAt.Before(b.PublishedAt) {
			return 1
		}
		return 0
	})

	if limit > 0 && len(merged) > limit {
		merged = merged[:limit]
	}
	return merged
}

func tagMediaKind(items []Item, kind string) {
	for i := range items {
		items[i].MediaKind = kind
	}
}

func youtubeDedupeKey(item Item) string {
	if item.VideoID != "" {
		return "id:" + item.VideoID
	}
	if u := strings.TrimSpace(item.URL); u != "" {
		return "url:" + u
	}
	if t := strings.TrimSpace(item.Title); t != "" {
		return "title:" + strings.ToLower(t)
	}
	return ""
}

func mergeYouTubeItem(existing, incoming Item) Item {
	if existing.MediaKind != MediaKindLivestream && incoming.MediaKind == MediaKindLivestream {
		existing.MediaKind = MediaKindLivestream
	}
	if existing.Title == "" {
		existing.Title = incoming.Title
	}
	if existing.URL == "" {
		existing.URL = incoming.URL
	}
	if existing.PublishedAt.IsZero() {
		existing.PublishedAt = incoming.PublishedAt
	}
	if existing.Summary == "" {
		existing.Summary = incoming.Summary
	}
	if existing.ThumbnailURL == "" {
		existing.ThumbnailURL = incoming.ThumbnailURL
	}
	if existing.VideoID == "" {
		existing.VideoID = incoming.VideoID
	}
	if existing.Duration == "" {
		existing.Duration = incoming.Duration
	}
	return existing
}

// EnrichYouTubeDurations concurrently fetches public YouTube watch pages for
// items with a valid VideoID and empty Duration, populating Duration in place.
// Per-video failures are non-fatal and returned so callers can log warnings
// while keeping already-fetched feed items.
//
// watchBaseURL defaults to https://www.youtube.com when empty and may be
// overridden in tests.
func EnrichYouTubeDurations(ctx context.Context, client *http.Client, items []Item, watchBaseURL string) []error {
	if len(items) == 0 {
		return nil
	}
	if client == nil {
		client = &http.Client{Timeout: defaultHTTPTimeout}
	}

	baseURL := strings.TrimRight(strings.TrimSpace(watchBaseURL), "/")
	if baseURL == "" {
		baseURL = defaultYouTubeWatchBaseURL
	}
	if err := validateHTTPURL(baseURL); err != nil {
		return []error{fmt.Errorf("invalid youtube watch base url: %w", err)}
	}

	durations := make([]string, len(items))
	fetchErrs := make([]error, len(items))
	sem := make(chan struct{}, maxYouTubeWatchConcurrency)
	var wg sync.WaitGroup

	for i := range items {
		if strings.TrimSpace(items[i].Duration) != "" {
			continue
		}
		videoID := strings.TrimSpace(items[i].VideoID)
		if !ValidYouTubeVideoID(videoID) {
			videoID = ExtractYouTubeVideoID(items[i].URL)
		}
		if !ValidYouTubeVideoID(videoID) {
			continue
		}

		wg.Add(1)
		go func(idx int, id string) {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				fetchErrs[idx] = fmt.Errorf("youtube watch %s: %w", id, ctx.Err())
				return
			}

			dur, err := fetchYouTubeWatchDuration(ctx, client, baseURL, id)
			if err != nil {
				fetchErrs[idx] = err
				return
			}
			durations[idx] = dur
		}(i, videoID)
	}
	wg.Wait()

	var errs []error
	for i := range items {
		if durations[i] != "" {
			items[i].Duration = durations[i]
		}
		if fetchErrs[i] != nil {
			errs = append(errs, fetchErrs[i])
		}
	}
	return errs
}

func fetchYouTubeWatchDuration(ctx context.Context, client *http.Client, baseURL, videoID string) (string, error) {
	watchURL := baseURL + "/watch?v=" + url.QueryEscape(videoID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, watchURL, http.NoBody)
	if err != nil {
		return "", fmt.Errorf("create youtube watch request %s: %w", videoID, err)
	}
	req.Header.Set("User-Agent", youtubeWatchUserAgent)
	req.Header.Set("Accept", "text/html")
	req.Header.Set("Accept-Language", "en-US,en;q=0.9")
	req.Header.Set("Cookie", youtubeConsentCookie)

	// #nosec G704 -- watch URL uses a validated base URL and validated YouTube video ID.
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("fetch youtube watch %s: %w", videoID, err)
	}
	defer func() {
		_ = resp.Body.Close()
	}()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("fetch youtube watch %s: unexpected status %d", videoID, resp.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxYouTubeWatchBodyBytes))
	if err != nil {
		return "", fmt.Errorf("read youtube watch %s: %w", videoID, err)
	}

	dur := parseYouTubeWatchDuration(string(body))
	if dur == "" {
		return "", fmt.Errorf("parse youtube watch %s: duration not found", videoID)
	}
	return dur, nil
}

func parseYouTubeWatchDuration(htmlDoc string) string {
	for _, re := range []*regexp.Regexp{reYouTubeMetaDuration, reYouTubeMetaDurationAlt} {
		if m := re.FindStringSubmatch(htmlDoc); len(m) == 2 {
			if secs, ok := parseISO8601DurationSeconds(m[1]); ok && secs > 0 {
				return formatDurationSeconds(secs)
			}
		}
	}
	if m := reYouTubeLengthSeconds.FindStringSubmatch(htmlDoc); len(m) == 2 {
		if secs, ok := parseNonNegInt(m[1]); ok && secs > 0 {
			return formatDurationSeconds(secs)
		}
	}
	return ""
}

func parseISO8601DurationSeconds(raw string) (int, bool) {
	s := strings.TrimSpace(raw)
	m := reISO8601Duration.FindStringSubmatch(s)
	if len(m) != 5 {
		return 0, false
	}
	if m[1] == "" && m[2] == "" && m[3] == "" && m[4] == "" {
		return 0, false
	}

	multipliers := [4]int{86400, 3600, 60, 1}
	total := 0
	for i := range 4 {
		if m[i+1] == "" {
			continue
		}
		v, ok := parseNonNegInt(m[i+1])
		if !ok {
			return 0, false
		}
		if v > (math.MaxInt-total)/multipliers[i] {
			return 0, false
		}
		total += v * multipliers[i]
	}
	return total, true
}
