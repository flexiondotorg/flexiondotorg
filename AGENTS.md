# flexiondotorg

This repository builds the `flexiondotorg` GitHub profile README through `cmd/vitrine` ([docs/vitrine.md](docs/vitrine.md)) and the `https://wimpys.world` portfolio site ([docs/portfolio-site.md](docs/portfolio-site.md)).

## Setup

- Enter the Nix development shell with `direnv allow`, or run `nix develop` when `direnv` is absent.
- Stage any new file under `nix/` or `flake.nix` with `git add` before flake evaluation, because Nix flakes ignore untracked files.
- Run `direnv reload` after Nix file changes, because `.envrc` enables `nix_direnv_manual_reload`.
- Use the Nix-provided `playwright-mcp` server (`.mcp.json`, headless Chromium) against `just serve` to inspect site output.

## Build and test

Run every command from the repository root inside the Nix development shell:

- Build Go binaries into `bin/`: `just build`
- Run `go vet` and atomic-coverage tests: `just test`
- Run race-detector Go tests: `go test -race ./...`
- Check workflows, `go mod tidy`, formatting, `golangci-lint`, `govulncheck`, and `gocyclo`: `just lint`
- Tidy `go.mod` and format Go source with `gofumpt` in place: `just lint correct`
- Validate GitHub Actions workflows only: `actionlint`
- Build and serve the portfolio site locally at `http://127.0.0.1:18475`: `just serve`
- Build the portfolio site into `dist/` with live `data.json` fallback: `just site-build`
- Upload a Cloudflare Workers preview of `wimpys.world`: `just preview`
- Build and deploy `wimpys.world` with Wrangler: `just publish`
- Render and serve the Vitrine profile locally at `http://127.0.0.1:18474`: `just profile`
- Audit repository health files and GitHub settings against `.tailor.yml`: `tailor measure`
- Preview Tailor template changes without file writes: `tailor baste`

## Code style

- Format Go code with `gofumpt` via `just lint correct`, not plain `gofmt`.
- Satisfy `.golangci.yml` checks in all Go packages, including `noctx` (pass `context.Context` to HTTP requests), `bodyclose`, `errorlint`, `gosec`, `revive`, and `staticcheck`.
- Keep all repository code and documentation compatible with the `BlueOak-1.0.0` licence.

## PR and commit conventions

- Write commit messages in Conventional Commits 1.0.0 format.
- Do not add AI identities to `Signed-off-by` or `Co-authored-by` commit trailers.
- Run `just test`, `just lint`, and `actionlint` before you push changes.
- Merge pull requests with squash or rebase only, because `.tailor.yml` disables merge commits.

## Architecture notes

- Put the reusable profile README generator CLI in `cmd/vitrine/` and place shared fetchers, renderers, and domain packages in `internal/`.
- Keep the profile README refresh workflow in `.github/workflows/vitrine.yml` and deploy `https://wimpys.world` through Cloudflare Workers Static Assets (`wrangler.jsonc`, Worker `wimpys-world`).
- Keep `wimpys-world` on the `wimpys.world` Custom Domain. The companion `flexiondotorg/blog` Worker (`wimpys-world-blog`) serves `wimpys.world/blog` and `wimpys.world/blog/*` via Cloudflare Worker Routes (which take precedence over the Custom Domain), and Cloudflare 301 Redirect Rules forward `blog.wimpys.world/*` to `https://wimpys.world/blog/*`.
- Maintain the 5-deck tabletop (`About` default landing with the interactive Bio hero card above the Scrabble tiles and 14 rotating `7 x 7` Scrabble mini-boards, `Projects`, `Links` with `Discord`, `Media` with Podcasts and dual-feed `UULF`/`UULV` YouTube embeds, and `Blog`).
- Keep the header brand as text-only `Martin Wimpress` (no `W` badge and no `.site-nav` pills), and swap `.header-search` with `.header-github-btn` in the right utility slot when `Blog` is active.
- Keep the persistent SPA Blog shell in `internal/site/web/app.js`, `index.html`, and `style.css`: selecting `Blog` runs `fetch('/blog/')` in parallel with deck or Scrabble recall, then swaps `#blog-spa-header`, `#blog-spa-pagination`, PixiJS Blog cards parsed from Hugo's `#blog-cards-data` JSON, and `#blog-article-view` (lazy-loading `/blog/css/chroma.css`) via `history.pushState` and `popstate` with zero WebGL reload.
- Store generated profile README SVGs on the dedicated `assets` branch, never on `main`.
- Do not commit dynamically generated `https://wimpys.world` site HTML (`dist/` or `.cache/`) to the repository. Build and deploy it via Cloudflare Workers Builds or `just publish`.
- Leave `wrangler` out of `flake.nix` so the user's system `wrangler` wrapper is not shadowed on `PATH`.
- Keep `-fallback-data https://wimpys.world/data.json -cache .cache/site-data.json` working in `cmd/site` so builds degrade cleanly when GitHub REST APIs are unavailable.
- Put custom build, test, or lint hooks in `just/project/build.sh`, `just/project/test.sh`, or `just/project/lint.sh`. Do not edit Tailor-managed `just/tailor.just`.
- Update `.tailor.yml` instead of files marked `alteration: always` (`SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SUPPORT.md`, and Tailor-managed workflows).

## Visual design language

Apply these rules consistently across Vitrine README SVGs, `wimpys.world`, and the companion `/blog/` site:

- **Neutral structural borders:** Frame web cards, article sheets, pagers, TOCs, modals, and non-hero Vitrine SVGs with plain neutral grey borders (`1.5px solid var(--surface1)` on web surfaces; lifted subtly to `var(--overlay0)` on hover with shadow only). Never tint outer card borders with per-category colours or add multi-coloured corner glows.
- **Single tapered top-edge highlight:** Where a component carries a signature accent (playing cards, Bio hero card, `.post-sheet`, `.pager-card`, `.post-card`, Open Graph card, and Vitrine hero/section SVGs), use one thin (`1–2px`) tapered Mauve -> Blue -> Teal top-edge gradient (`transparent -> mauve -> blue -> teal -> transparent`). Never use thick `3–4px` flat category bars or full-perimeter coloured outlines.
- **Quiet internal colour punctuation:** Keep Catppuccin category accents scoped to small internal details (eyebrow dots, tag text, links, avatar ring) rather than whole container borders.
- **Restrained motion:** Keep ambient animations calm and periodic (gentle idle float, periodic Bio card jiggle paused on hover, staggered `16–24s` SVG glints invisible at rest) and honour `prefers-reduced-motion: reduce` everywhere.
- **Shared identity and assets:** Text-only `Martin Wimpress` header (no brand icon), vendored circular GitHub avatar for favicons (`favicon.png`) and the Bio card (`avatar.png`), shared `1280 x 640` Open Graph image at `https://wimpys.world/og.png`, `Work Sans` for UI and headings, `Fira Code` for code and metadata, and Catppuccin Mocha + Latte tokens.

## Companion repository

This repository pairs with `flexiondotorg/blog` (`https://wimpys.world/blog/`, Worker `wimpys-world-blog`).

- Keep shared chrome identical across `wimpys.world` (`internal/site/web/`) and `/blog/`: sticky frosted header (`min(1320px, 100%)`, `1.5px` aurora bottom hairline, text-only `Martin Wimpress` brand with no `W` badge and no `.site-nav` pills, `184px x 36px` right utility slot, three-way theme switch), circular GitHub avatar favicon (`favicon.png`), shared `https://wimpys.world/og.png` (`1280 x 640`), three-column frosted footer (`0.88rem`, `6px` CSS circle pip, copyright, stack credit, `Sponsor ♥`), `scrollbar-gutter: stable`, and `overflow-x: clip`.
- Keep Catppuccin Mocha and Latte tokens, `Work Sans` and `Fira Code` fonts, and the shared `localStorage` theme key (`wimpys-world-theme`) aligned across both sites.
- Keep the clock-synced neutral mist/smoke WebGL swirl stops (`#101114`, `#17191e`, `#20232a`, `#2a2e37` for Mocha and `#e4e6ea`, `#dadde3`, `#cfd3db`, `#c5cad4` for Latte), swirl clock `(Date.now() / 1000) % (200 * Math.PI)`, and static reduced-motion phase `42.0` identical across both sites.
- Keep PixiJS card geometry and edge rendering aligned (`CARD_PAD = 2`, `maxAnisotropy: 4`, feathered top neon curve `2.4 px` / `1.2 px`, and the 14 `MINI_SCRABBLE_BOARDS`).
- Keep `/vendor/pixi.min.mjs` and `/data.json` published at those same-origin paths because `flexiondotorg/blog` consumes both on direct loads.
- `vitrine.yaml` consumes `https://wimpys.world/blog/posts/rss.xml` for the GitHub profile README and `wimpys.world` Media cards. Do not hardcode legacy `wimpysworld.com` or `blog.wimpys.world` hostnames in `internal/site/web/app.js`.
- Whenever you change the shared header, footer, palette tokens, theme key, swirl stops or clock, PixiJS card rendering, `/vendor/pixi.min.mjs`, `/data.json`, or Blog SPA selectors here, update `flexiondotorg/blog` or explicitly flag the matching edit.

## Security and secrets

- Require zero long-lived Personal Access Tokens (PATs) and zero third-party API secrets for automated workflows.
- Authenticate GitHub Actions with `GITHUB_TOKEN` only. Set top-level `permissions: {}` and grant minimal per-job permissions (the repository default is `read`).
- Pin GitHub Actions `uses:` references to full commit SHAs with version comments.
- Call GitHub REST endpoints only. Never call user-scoped GraphQL fields (`viewer`, `contributionsCollection`, `repositoriesContributedTo`, `sponsorshipsAsMaintainer`), because `GITHUB_TOKEN` cannot query them.
- Scrape GitHub Sponsors data from the public sponsors HTML page instead of authenticated GraphQL APIs.
- Treat `wimpysworld/.github` as a pull-mirror only. Never add organisation community-health defaults there, because they override repository health files.

## Gotchas

- Keep `ruleset.rules.pull_request.enabled: false` in `.tailor.yml`. GitHub rejects `GITHUB_TOKEN` in `bypass_actors` with HTTP 422, which blocks scheduled `README.md` commits to `main`.
- Keep `.goreleaser.yaml`, `.github/workflows/build-go.yml`, and `Dockerfile` set to `alteration: never` in `.tailor.yml` so Tailor does not scaffold unused release artefacts.
- Keep `pages.enabled: false` in `.tailor.yml` so Tailor does not scaffold `.github/workflows/tailor-pages.yml`, because `https://wimpys.world` deploys to Cloudflare Workers Static Assets.
- Render profile README SVGs for `<img>` display only. Omit internal `<a href>`, `:hover`, `<script>`, external URLs, and external fonts.
- Wrap each clickable SVG tile in an outer HTML `<a>` tag in `README.md`, inline all logos, and honour `prefers-reduced-motion`.
- Reference `assets` branch SVGs in `README.md` with commit-hashed URLs so GitHub's `camo` proxy busts cached images on every update.
- Parse `<published>` instead of `<updated>` from YouTube Atom feeds, because YouTube bumps `<updated>` on non-publish metadata edits.
- Fetch live Twitch status from `decapi.me` as the primary source and fall back to Shields JSON to avoid Twitch API secrets.
