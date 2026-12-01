import * as PIXI from './vendor/pixi.min.mjs';

const DECKS = [
  { key: 'about', label: 'About', accent: 'rosewater', isScrabble: true },
  { key: 'projects', label: 'Projects', accent: 'mauve' },
  { key: 'links', label: 'Links', accent: 'blue' },
  { key: 'media', label: 'Media', accent: 'teal' },
  { key: 'blog', label: 'Blog', accent: 'peach' },
];

const ABOUT_LINES = [
  'WELCOME',
  'CLICK THE DECKS TO VIEW',
  'MY PROJECTS, LINKS',
  'AND MEDIA',
];
const ABOUT_LINES_NARROW = [
  'WELCOME',
  'CLICK THE DECKS',
  'TO VIEW',
  'MY PROJECTS,',
  'LINKS AND MEDIA',
];
const ABOUT_SR_TEXT = 'Welcome. Click the decks to view my projects, links and media.';

const SCRABBLE_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

const ABOUT_TILE_SPECS = (() => {
  const out = [];
  for (let lineIdx = 0; lineIdx < ABOUT_LINES.length; lineIdx += 1) {
    const line = ABOUT_LINES[lineIdx];
    for (let charIdx = 0; charIdx < line.length; charIdx += 1) {
      const ch = line[charIdx];
      if (ch === ' ') {
        continue;
      }
      out.push({ ch, lineIdx, charIdx });
    }
  }
  return out;
})();

// Canonical Scrabble tile texture geometry (logical px, baked at 2x with 2px bleed).
const SCRABBLE_TEX_BASE = 64;
const SCRABBLE_TILE_PAD = 2;
const SCRABBLE_TEX_SIZE = SCRABBLE_TEX_BASE + SCRABBLE_TILE_PAD * 2;
const SCRABBLE_TILE_RADIUS = 9;
const SCRABBLE_DEAL_STAGGER_SEC = 0.014;
const SCRABBLE_RECALL_STAGGER_SEC = 0.005;
const SCRABBLE_RECALL_FLIGHT_SEC = 0.27;
const MINI_EMPTY_TOTAL_SEC = 0.55;
const MINI_EMPTY_TILE_DUR = 0.16;
const MINI_EMPTY_LIFT_PX = 6;
const MINI_POPULATE_LEAD_SEC = 0.14;
const MINI_POPULATE_TOTAL_SEC = 0.50;
const MINI_POPULATE_TILE_DUR = 0.18;

function buildMiniScrabbleBoard(words) {
  const seen = new Set();
  const tiles = [];
  for (const entry of words) {
    for (let i = 0; i < entry.word.length; i += 1) {
      const col = entry.dir === 'h' ? entry.col + i : entry.col;
      const row = entry.dir === 'v' ? entry.row + i : entry.row;
      const key = `${col},${row}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      tiles.push({ col, row, ch: entry.word[i] });
    }
  }
  return tiles;
}

// 14 verified off-centre 7 x 7 miniature Scrabble boards (intersection cells deduplicated).
const MINI_SCRABBLE_BOARDS = [
  // Board 1: SOURCE x OPEN x CODE (12 tiles)
  buildMiniScrabbleBoard([
    { word: 'SOURCE', col: 1, row: 0, dir: 'v' },
    { word: 'OPEN', col: 1, row: 1, dir: 'h' },
    { word: 'CODE', col: 1, row: 4, dir: 'h' },
  ]),
  // Board 2: DEVELOP x FOSS x NIXOS (14 tiles)
  buildMiniScrabbleBoard([
    { word: 'DEVELOP', col: 0, row: 1, dir: 'h' },
    { word: 'FOSS', col: 5, row: 0, dir: 'v' },
    { word: 'NIXOS', col: 1, row: 3, dir: 'h' },
  ]),
  // Board 3: CONSOLE x SHELL x LINUX (15 tiles)
  buildMiniScrabbleBoard([
    { word: 'CONSOLE', col: 0, row: 2, dir: 'h' },
    { word: 'SHELL', col: 3, row: 2, dir: 'v' },
    { word: 'LINUX', col: 5, row: 2, dir: 'v' },
  ]),
  // Board 4: INDIE x GAME x DEV (10 tiles)
  buildMiniScrabbleBoard([
    { word: 'INDIE', col: 4, row: 1, dir: 'v' },
    { word: 'GAME', col: 1, row: 5, dir: 'h' },
    { word: 'DEV', col: 4, row: 3, dir: 'h' },
  ]),
  // Board 5: PODCAST x HOST x COMMIT (15 tiles)
  buildMiniScrabbleBoard([
    { word: 'PODCAST', col: 0, row: 1, dir: 'h' },
    { word: 'HOST', col: 1, row: 0, dir: 'v' },
    { word: 'COMMIT', col: 3, row: 1, dir: 'v' },
  ]),
  // Board 6: ARCADE x RETRO x PLAYER (15 tiles)
  buildMiniScrabbleBoard([
    { word: 'ARCADE', col: 4, row: 0, dir: 'v' },
    { word: 'RETRO', col: 1, row: 1, dir: 'h' },
    { word: 'PLAYER', col: 0, row: 5, dir: 'h' },
  ]),
  // Board 7: PATCH x SHIP x HACK (11 tiles)
  buildMiniScrabbleBoard([
    { word: 'PATCH', col: 3, row: 0, dir: 'v' },
    { word: 'SHIP', col: 0, row: 0, dir: 'h' },
    { word: 'HACK', col: 3, row: 4, dir: 'h' },
  ]),
  // Board 8: RELEASE x BUILD x TAG (13 tiles)
  buildMiniScrabbleBoard([
    { word: 'RELEASE', col: 0, row: 4, dir: 'h' },
    { word: 'BUILD', col: 2, row: 1, dir: 'v' },
    { word: 'TAG', col: 4, row: 3, dir: 'v' },
  ]),
  // Board 9: BRANCH x MERGE x CLONE (14 tiles)
  buildMiniScrabbleBoard([
    { word: 'BRANCH', col: 1, row: 2, dir: 'h' },
    { word: 'MERGE', col: 2, row: 0, dir: 'v' },
    { word: 'CLONE', col: 5, row: 2, dir: 'v' },
  ]),
  // Board 10: DISTRO x LINUX x ISO (12 tiles)
  buildMiniScrabbleBoard([
    { word: 'DISTRO', col: 2, row: 0, dir: 'v' },
    { word: 'LINUX', col: 1, row: 1, dir: 'h' },
    { word: 'ISO', col: 0, row: 5, dir: 'h' },
  ]),
  // Board 11: SOCKET x DAEMON x PORT (14 tiles)
  buildMiniScrabbleBoard([
    { word: 'SOCKET', col: 0, row: 2, dir: 'h' },
    { word: 'DAEMON', col: 4, row: 0, dir: 'v' },
    { word: 'PORT', col: 3, row: 4, dir: 'h' },
  ]),
  // Board 12: KERNEL x PIPE x UNIX (12 tiles)
  buildMiniScrabbleBoard([
    { word: 'KERNEL', col: 0, row: 4, dir: 'h' },
    { word: 'PIPE', col: 4, row: 1, dir: 'v' },
    { word: 'UNIX', col: 2, row: 2, dir: 'h' },
  ]),
  // Board 13: SCRIPT x BASH x CURL x PIPE (15 tiles)
  buildMiniScrabbleBoard([
    { word: 'SCRIPT', col: 2, row: 0, dir: 'v' },
    { word: 'BASH', col: 0, row: 0, dir: 'h' },
    { word: 'CURL', col: 0, row: 2, dir: 'h' },
    { word: 'PIPE', col: 2, row: 4, dir: 'h' },
  ]),
  // Board 14: REBOOT x SUDO (9 tiles)
  buildMiniScrabbleBoard([
    { word: 'REBOOT', col: 0, row: 3, dir: 'h' },
    { word: 'SUDO', col: 3, row: 0, dir: 'v' },
  ]),
];

// Portrait 5:7 Top Trumps playing-card geometry (logical px, baked at 2x).
const CARD_W = 224;
const CARD_H = 314;
const CARD_PAD = 2;
const CARD_TEX_W = CARD_W + CARD_PAD * 2;
const CARD_TEX_H = CARD_H + CARD_PAD * 2;
const CARD_RADIUS = 14;
const TEX_SCALE = 2;
const MODAL_MAX_W = 619;
const MODAL_MAX_H = 868;

const PALETTES = {
  mocha: {
    name: 'mocha',
    crust: '#11111b',
    crustHex: 0x11111b,
    mantle: '#181825',
    base: '#1e1e2e',
    surface0: '#313244',
    surface1: '#45475a',
    surface2: '#585b70',
    text: '#cdd6f4',
    subtext: '#bac2de',
    muted: '#a6adc8',
    mauve: '#cba6f7',
    lavender: '#b4befe',
    blue: '#89b4fa',
    sapphire: '#74c7ec',
    teal: '#94e2d5',
    green: '#a6e3a1',
    yellow: '#f9e2af',
    starYellow: '#f9e2af',
    peach: '#fab387',
    red: '#f38ba8',
    pink: '#f5c2e7',
    rosewater: '#f5e0dc',
    flamingo: '#f2cdcd',
    linkText: '#89b4fa',
    freshText: '#a6e3a1',
    freshBg: 'rgba(166, 227, 161, 0.14)',
    rowEven: 'rgba(24, 24, 37, 0.82)',
    rowOdd: 'rgba(49, 50, 68, 0.44)',
    innerFrame: 'rgba(205, 214, 244, 0.08)',
    badgeBg: '#181825',
    shadowAlpha: 0.42,
    foilAlpha: 0.13,
    swirlA: '#101114',
    swirlB: '#17191e',
    swirlC: '#20232a',
    swirlAccent: '#2a2e37',
  },
  latte: {
    name: 'latte',
    crust: '#dce0e8',
    crustHex: 0xdce0e8,
    mantle: '#e6e9ef',
    base: '#eff1f5',
    surface0: '#ccd0da',
    surface1: '#bcc0cc',
    surface2: '#acb0be',
    text: '#4c4f69',
    subtext: '#5c5f77',
    muted: '#5c5f77',
    mauve: '#8839ef',
    lavender: '#7287fd',
    blue: '#1e66f5',
    sapphire: '#209fb5',
    teal: '#179299',
    green: '#40a02b',
    yellow: '#df8e1d',
    starYellow: '#b87300',
    peach: '#fe640b',
    red: '#d20f39',
    pink: '#ea76cb',
    rosewater: '#dc8a78',
    flamingo: '#dd7878',
    linkText: '#1752c8',
    freshText: '#2a6f1d',
    freshBg: 'rgba(64, 160, 43, 0.14)',
    rowEven: 'rgba(230, 233, 239, 0.92)',
    rowOdd: 'rgba(204, 208, 218, 0.48)',
    innerFrame: 'rgba(76, 79, 105, 0.09)',
    badgeBg: '#e6e9ef',
    shadowAlpha: 0.22,
    foilAlpha: 0.11,
    swirlA: '#e4e6ea',
    swirlB: '#dadde3',
    swirlC: '#cfd3db',
    swirlAccent: '#c5cad4',
  },
};

// Exact Haberdasher vendor platform colours from https://<host>.wimpys.world/logo.svg
const HOST_META = {
  apt: { label: 'APT', subtitle: 'Debian / Ubuntu', dark: '#E95420', light: '#E95420' },
  rpm: { label: 'RPM', subtitle: 'Fedora / RHEL', dark: '#EE0000', light: '#EE0000' },
  pkg: { label: 'PKG', subtitle: 'Arch Linux', dark: '#1793D1', light: '#1793D1' },
  apk: { label: 'APK', subtitle: 'Alpine Linux', dark: '#7FC0E3', light: '#0D597F' },
  flatpak: { label: 'Flatpak', subtitle: 'Linux Sandboxed', dark: '#4A90D9', light: '#4A90D9' },
  brew: { label: 'Homebrew', subtitle: 'macOS / Linux', dark: '#E2A843', light: '#A8700F' },
  scoop: { label: 'Scoop', subtitle: 'Windows', dark: '#F77FB5', light: '#D9488F' },
  nix: { label: 'Nix', subtitle: 'Nix Flakes', dark: '#7EBAE4', light: '#5277C3' },
};

const FLIP_IN_MS = 460;
const FLIP_OUT_MS = 340;
const LINK_FLIP_SEC = 0.42;
const DECK_STACK_SLICES = 7;
const DECK_STACK_MAX_LIFT = 14;
const DEAL_STAGGER_SEC = 0.062;
const RECALL_STAGGER_SEC = 0.03;
const RECALL_FLIGHT_SEC = 0.31;
const CHAIN_PAUSE_SEC = 0.09;
const TILT_MAX_Y = 12 * (Math.PI / 180);
const TILT_MAX_X = 10 * (Math.PI / 180);
const TILT_PERSPECTIVE_D = 850;
const FLAT_CARD_CORNERS = [
  -(CARD_W / 2 + CARD_PAD), -(CARD_H / 2 + CARD_PAD),
  CARD_W / 2 + CARD_PAD, -(CARD_H / 2 + CARD_PAD),
  CARD_W / 2 + CARD_PAD, CARD_H / 2 + CARD_PAD,
  -(CARD_W / 2 + CARD_PAD), CARD_H / 2 + CARD_PAD,
];

const SWIRL_PERIOD_SEC = 200 * Math.PI;
const SWIRL_STATIC_PHASE = 42.0;

function sharedSwirlPhase(reduced) {
  if (reduced) {
    return SWIRL_STATIC_PHASE;
  }
  return (Date.now() / 1000) % SWIRL_PERIOD_SEC;
}

const BALATRO_FRAG = `
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
uniform vec3 uAccent;

void main(void) {
  vec4 src = texture(uTexture, vTextureCoord);
  vec2 res = max(uResolution, vec2(1.0));
  vec2 fragPx = vTextureCoord * uInputSize.xy;
  vec2 uv = (fragPx - 0.5 * res) / min(res.x, res.y);
  float dist = length(uv);
  float angle = atan(uv.y, uv.x);
  float twist = angle + 0.95 / (dist + 0.55) + uTime * 0.12;
  vec2 p = vec2(cos(twist), sin(twist)) * dist * 1.45;

  for (int i = 0; i < 4; i++) {
    float fi = float(i) * 0.65;
    p += 0.28 * sin(p.yx * 2.15 + vec2(uTime * 0.35 + fi, -uTime * 0.28 + fi));
  }

  float band1 = 0.5 + 0.5 * sin(p.x * 2.6 + p.y * 1.8 + uTime * 0.18);
  float band2 = 0.5 + 0.5 * cos(p.y * 3.1 - p.x * 1.4 - uTime * 0.14);
  float ribbon = smoothstep(0.68, 0.98, band1 * band2);

  vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.85, band1));
  col = mix(col, uColorC, smoothstep(0.25, 0.92, band2) * 0.62);
  col = mix(col, uAccent, ribbon * 0.45);

  float vignette = smoothstep(1.38, 0.22, dist);
  col = mix(uColorA, col, 0.52 + 0.48 * vignette);
  finalColor = vec4(col, src.a);
}
`;

const FONT_SANS = "'Work Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

// Exact Primer Octicon "book" icon used for Blog cards across wimpys.world and /blog/.
const BLOG_ICON_PATH = 'M0 3.75A.75.75 0 0 1 .75 3h7.497c1.566 0 2.945.8 3.751 2.014A4.495 4.495 0 0 1 15.75 3h7.5a.75.75 0 0 1 .75.75v15.063a.752.752 0 0 1-.755.75l-7.682-.052a3 3 0 0 0-2.142.878l-.89.891a.75.75 0 0 1-1.061 0l-.902-.901a2.996 2.996 0 0 0-2.121-.879H.75a.75.75 0 0 1-.75-.75Zm12.75 15.232a4.503 4.503 0 0 1 2.823-.971l6.927.047V4.5h-6.75a3 3 0 0 0-3 3ZM11.247 7.497a3 3 0 0 0-3-2.997H1.5V18h6.947c1.018 0 2.006.346 2.803.98Z';
const BLOG_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${BLOG_ICON_PATH}" fill="currentColor"/></svg>`;
const blogIconPath2D = typeof window.Path2D === 'function' ? new window.Path2D(BLOG_ICON_PATH) : null;

const colorSchemeMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : { matches: false };
const reducedMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

const els = {
  pixiRoot: document.getElementById('pixi-root'),
  scrollSpacer: document.getElementById('scroll-spacer'),
  a11yDecks: document.getElementById('a11y-decks'),
  a11yCards: document.getElementById('a11y-cards'),
  headerGithubBtn: document.getElementById('header-github-btn') || document.querySelector('.header-github-btn'),
  headerBlogSearch: document.getElementById('header-blog-search') || document.querySelector('.header-search'),
  blogSpaHeader: document.getElementById('blog-spa-header'),
  blogSpaPagination: document.getElementById('blog-spa-pagination'),
  blogArticleView: document.getElementById('blog-article-view'),
  liveStatus: document.getElementById('live-status'),
  modal: document.getElementById('card-modal'),
  flipFloatWrap: document.getElementById('flip-float-wrap'),
  flipScene: document.getElementById('flip-scene'),
  flipCard: document.getElementById('flip-card'),
  flipFront: document.getElementById('flip-face-front'),
  flipBack: document.getElementById('flip-face-back'),
  themeButtons: Array.from(document.querySelectorAll('.theme-opt[data-theme-mode]')),
  sfxToggle: document.getElementById('sfx-toggle'),
};

let svgMountSeq = 0;

const state = {
  data: null,
  homeTitle: document.title || 'Martin Wimpress',
  themeMode: document.documentElement.dataset.themeMode || 'system',
  theme: document.documentElement.dataset.theme === 'latte' ? 'latte' : 'mocha',
  activeDeck: 'about',
  blogMode: 'none', // 'none' | 'list' | 'article'
  blogUrl: '',
  blogCards: null,
  blogNavSeq: 0,
  recallWaiters: [],
  chromaLoaded: false,
  blogSearchIndex: null,
  blogSearchPromise: null,
  modalOpen: false,
  modalPhase: 'closed', // 'closed' | 'flippingIn' | 'open' | 'flippingOut'
  modalAnimRaf: 0,
  suppressHoverSfxUntil: 0,
  mediaCleanup: null,
  podcastAudioPlaying: false,
  activeCard: null,
  lastFocusedEl: null,
  openedByKeyboard: false,
  lastFullscreenExitAt: -Infinity,

  // PixiJS scene objects
  app: null,
  bgSprite: null,
  bgFilter: null,
  world: null,
  decksLayer: null,
  cardsLayer: null,
  particlesLayer: null,
  shadowTex: null,
  tileShadowTex: null,
  deckShadowTex: null,
  deckSliceTex: null,
  cardBackTex: null,
  foilTexA: null,
  foilTexB: null,
  sparkleTex: null,

  // Live records
  deckRecords: [],
  cardRecords: [],
  recallingCards: [],
  scrabbleTiles: [],
  recallingScrabbleTiles: [],
  scrabbleTexCache: new Map(),
  miniBoardIdx: Math.floor(Math.random() * MINI_SCRABBLE_BOARDS.length),
  pendingDeck: null,
  chainDelay: 0,
  particles: [],
  artworkCache: new Map(),

  // Pointer & layout
  pointer: { x: 0, y: 0, active: false },
  hoveredDeckKey: null,
  hoveredCardId: null,
  hoveredTileIdx: -1,
  focusedCardId: null,
  layout: {
    originY: 96,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
    deckW: 104,
    deckH: 146,
    deckGap: 24,
    cardScale: 1,
    cols: 4,
    tileSize: 44,
  },
  resizeTimer: 0,
};

function palette() {
  return PALETTES[state.theme] || PALETTES.mocha;
}

function accentColor(p, name) {
  if (!name) {
    return p.mauve;
  }
  const key = String(name).toLowerCase().trim();
  return p[key] || p.mauve;
}

function hexToRgb01(hex) {
  const clean = String(hex || '#11111b').replace('#', '');
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function hexToNumber(hex) {
  return parseInt(String(hex || '#cba6f7').replace('#', ''), 16);
}

function hexToRgba(hex, alpha) {
  const n = hexToNumber(hex);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function seeded(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function isReducedMotion() {
  return Boolean(reducedMotionMQ && reducedMotionMQ.matches);
}

function announce(msg) {
  if (!els.liveStatus) {
    return;
  }
  els.liveStatus.textContent = '';
  window.setTimeout(() => {
    els.liveStatus.textContent = msg;
  }, 20);
}

function isSafeRelativeBlogPath(raw) {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return false;
  }
  return trimmed === '/blog' || trimmed.startsWith('/blog/') || trimmed.startsWith('/blog?') || trimmed.startsWith('/blog#');
}

function isSafeURL(raw) {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:')) {
    return true;
  }
  return isSafeRelativeBlogPath(trimmed);
}

function isSafeImageURI(raw) {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return true;
  }
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('./')) {
    return true;
  }
  return trimmed.startsWith('data:image/') && trimmed.includes(';base64,');
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = String(text);
  }
  return node;
}

const MODAL_INTERACTIVE_SELECTOR = 'a, button, iframe, input, select, textarea, label, .media-player, .video-embed';

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isInteractiveModalTarget(target) {
  const node = target instanceof Element ? target : (target && target.parentElement);
  return Boolean(node && node.closest(MODAL_INTERACTIVE_SELECTOR));
}

function shouldSuppressModalEscape() {
  return Boolean(getFullscreenElement()) || (performance.now() - state.lastFullscreenExitAt < 300);
}

function linkEl(href, className, text) {
  const a = el('a', className, text);
  let spaTarget = '';
  if (isSafeURL(href)) {
    const blogNav = isBlogSPANavigableURL(href);
    if (blogNav.ok) {
      spaTarget = blogNav.pathWithSearchHash;
      a.href = spaTarget;
    } else {
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  } else {
    a.href = '#';
  }
  a.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (spaTarget && !ev.defaultPrevented && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey && ev.button === 0) {
      ev.preventDefault();
      navigateBlogSPA(spaTarget);
    }
  });
  return a;
}

function deckItems(deckKey) {
  if (deckKey === 'about') {
    return ABOUT_TILE_SPECS;
  }
  if (!state.data) {
    return [];
  }
  if (deckKey === 'projects') {
    const list = (state.data.projects || []).slice();
    const sortMode = String(state.data.default_sort || 'stars').toLowerCase();
    if (sortMode === 'release') {
      list.sort((a, b) => {
        if ((b.published_unix || 0) !== (a.published_unix || 0)) {
          return (b.published_unix || 0) - (a.published_unix || 0);
        }
        if ((b.stars || 0) !== (a.stars || 0)) {
          return (b.stars || 0) - (a.stars || 0);
        }
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
    } else {
      list.sort((a, b) => {
        if ((b.stars || 0) !== (a.stars || 0)) {
          return (b.stars || 0) - (a.stars || 0);
        }
        if ((b.published_unix || 0) !== (a.published_unix || 0)) {
          return (b.published_unix || 0) - (a.published_unix || 0);
        }
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
    }
    return list;
  }
  if (deckKey === 'links') {
    return state.data.links || [];
  }
  if (deckKey === 'media') {
    return (state.data.media || []).filter((item) => item && item.kind !== 'post');
  }
  if (deckKey === 'blog') {
    if (state.blogMode === 'list' && Array.isArray(state.blogCards)) {
      return state.blogCards;
    }
    if (Array.isArray(state.data.blog) && state.data.blog.length > 0) {
      return state.data.blog;
    }
    return (state.data.media || []).filter((item) => item && item.kind === 'post');
  }
  return [];
}

// ---------------------------------------------------------------------------
// Theme management (3-way System / Light / Dark)
// ---------------------------------------------------------------------------

function resolveThemeFromMode(mode) {
  if (mode === 'light') {
    return 'latte';
  }
  if (mode === 'dark') {
    return 'mocha';
  }
  return colorSchemeMQ.matches ? 'latte' : 'mocha';
}

function syncThemeControls() {
  for (const btn of els.themeButtons) {
    const isCurrent = btn.dataset.themeMode === state.themeMode;
    btn.setAttribute('aria-pressed', String(isCurrent));
  }
}

function applyThemeMode(mode, shouldAnnounce) {
  if (mode !== 'system' && mode !== 'light' && mode !== 'dark') {
    mode = 'system';
  }
  state.themeMode = mode;
  const nextTheme = resolveThemeFromMode(mode);
  const changed = nextTheme !== state.theme;
  state.theme = nextTheme;

  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.theme = nextTheme;
  try {
    localStorage.setItem('wimpys-world-theme', mode);
  } catch (_) {
    // Ignore storage quota or privacy-mode errors.
  }

  syncThemeControls();
  if (changed) {
    syncGiscusTheme(nextTheme);
  }
  if (changed && state.modalPhase !== 'closed') {
    cancelCardModal(false);
  }
  if (changed && state.app) {
    refreshPixiForTheme();
  }
  if (shouldAnnounce) {
    const label = mode === 'system'
      ? `System theme (${nextTheme === 'latte' ? 'Catppuccin Latte' : 'Catppuccin Mocha'})`
      : (nextTheme === 'latte' ? 'Catppuccin Latte light theme' : 'Catppuccin Mocha dark theme');
    announce(`Switched to ${label}.`);
  }
}

// ---------------------------------------------------------------------------
// Subtle Web Audio tabletop SFX engine (tiles & cards, lazy gesture unlock)
// ---------------------------------------------------------------------------

const SFX_STORAGE_KEY = 'wimpys-world-sfx';
const SFX_BASE_MASTER_GAIN = 0.22;
const SFX_MAX_VOICES = 6;
const SFX_TILE_HOVER_COOLDOWN_MS = 60;
const SFX_CARD_HOVER_COOLDOWN_MS = 90;
const SFX_CARD_UNHOVER_COOLDOWN_MS = 75;
const SFX_CARD_UNHOVER_DEBOUNCE_MS = 110;
const SFX_CARD_DEAL_COOLDOWN_MS = 45;
const SFX_CARD_STACK_COOLDOWN_MS = 50;
const SFX_TILE_DEAL_COOLDOWN_MS = 42;
const SFX_TILE_STACK_COOLDOWN_MS = 55;

const SFX_POOLS = {
  tileDeal: ['tile-deal-1', 'tile-deal-2', 'tile-deal-3', 'tile-deal-4', 'tile-deal-5', 'tile-deal-6'],
  tileHover: ['tile-hover-1', 'tile-hover-2'],
  cardDeal: ['card-deal-1', 'card-deal-2', 'card-deal-3', 'card-deal-4', 'card-deal-5'],
  cardHover: ['card-hover-1'],
};

const SFX_ALL_CLIPS = [
  ...SFX_POOLS.tileDeal,
  ...SFX_POOLS.tileHover,
  ...SFX_POOLS.cardDeal,
  ...SFX_POOLS.cardHover,
  'card-flip-open',
  'card-flip-close',
  'card-spin',
];

const tabletopSfx = (() => {
  let enabled = true;
  try {
    if (window.localStorage.getItem(SFX_STORAGE_KEY) === 'off') {
      enabled = false;
    }
  } catch (_) {
    // Ignore storage access errors in privacy-restricted contexts.
  }

  let unlocked = false;
  let audioCtx = null;
  let masterGain = null;
  let ext = '';
  let preloadPromise = null;
  let lastTileHoverAt = -Infinity;
  let lastCardHoverAt = -Infinity;
  let lastCardUnhoverAt = -Infinity;
  let lastCardDealAt = -Infinity;
  let lastCardStackAt = -Infinity;
  let lastTileDealAt = -Infinity;
  let lastTileStackAt = -Infinity;
  let pendingCardUnhoverTimer = null;
  let playCount = 0;

  const buffers = new Map();
  const activeVoices = new Set();
  const lastPoolIdx = new Map();

  function detectExt() {
    if (ext) {
      return ext;
    }
    try {
      const probe = new Audio();
      if (typeof probe.canPlayType === 'function' && probe.canPlayType('audio/ogg; codecs="opus"') !== '') {
        ext = 'ogg';
        return ext;
      }
    } catch (_) {
      // Fall back to MP3 when HTMLAudioElement probing is unavailable.
    }
    ext = 'mp3';
    return ext;
  }

  function isMediaSpeaking() {
    if (state.podcastAudioPlaying) {
      return true;
    }
    try {
      if (window.speechSynthesis && window.speechSynthesis.speaking) {
        return true;
      }
    } catch (_) {
      // Ignore speechSynthesis access errors.
    }
    return false;
  }

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (typeof Ctx !== 'function') {
        return null;
      }
      try {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = SFX_BASE_MASTER_GAIN;
        masterGain.connect(audioCtx.destination);
      } catch (_) {
        audioCtx = null;
        masterGain = null;
        return null;
      }
    }
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function preload() {
    if (preloadPromise) {
      return preloadPromise;
    }
    const ctx = ensureContext();
    if (!ctx) {
      return Promise.resolve();
    }
    const format = detectExt();
    preloadPromise = Promise.allSettled(
      SFX_ALL_CLIPS.map(async (name) => {
        try {
          const resp = await fetch(`/sfx/${name}.${format}`, { credentials: 'same-origin' });
          if (!resp.ok) {
            return;
          }
          const raw = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(raw.slice(0));
          if (decoded) {
            buffers.set(name, decoded);
          }
        } catch (_) {
          // Non-fatal on offline, aborted, or unsupported decode paths.
        }
      })
    );
    return preloadPromise;
  }

  function unlock() {
    unlocked = true;
    if (!enabled) {
      return;
    }
    ensureContext();
    preload();
  }

  function pickNonRepeating(poolName) {
    const pool = SFX_POOLS[poolName];
    if (!pool || pool.length === 0) {
      return '';
    }
    if (pool.length === 1) {
      return pool[0];
    }
    const prev = lastPoolIdx.has(poolName) ? lastPoolIdx.get(poolName) : -1;
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === prev) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    lastPoolIdx.set(poolName, idx);
    return pool[idx];
  }

  function playClip(name, opts) {
    if (!enabled || !unlocked || !name || isMediaSpeaking()) {
      return false;
    }
    const ctx = ensureContext();
    if (!ctx || !masterGain) {
      return false;
    }
    const buffer = buffers.get(name);
    if (!buffer || activeVoices.size >= SFX_MAX_VOICES) {
      return false;
    }

    const options = opts || {};
    const targetGain = Number.isFinite(options.gain) ? options.gain : SFX_BASE_MASTER_GAIN;
    const rate = Number.isFinite(options.rate) ? Math.max(0.5, Math.min(2.0, options.rate)) : 1.0;

    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = Math.max(0, Math.min(1.5, targetGain / SFX_BASE_MASTER_GAIN));

      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        const vw = Math.max(1, state.layout.viewportW || window.innerWidth || 1);
        const rawPan = Number.isFinite(options.x) ? ((options.x / vw) * 2 - 1) * 0.35 : 0;
        panner.pan.value = Math.max(-0.35, Math.min(0.35, rawPan));
        src.connect(voiceGain);
        voiceGain.connect(panner);
        panner.connect(masterGain);
      } else {
        src.connect(voiceGain);
        voiceGain.connect(masterGain);
      }

      activeVoices.add(src);
      src.onended = () => {
        activeVoices.delete(src);
      };
      src.start(0);
      playCount += 1;
      return true;
    } catch (_) {
      return false;
    }
  }

  function jitterRate(base, spread) {
    return base * (1 + (Math.random() * 2 - 1) * spread);
  }

  function playTileDeal(x) {
    if (!enabled || !unlocked || isReducedMotion() || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastTileDealAt < SFX_TILE_DEAL_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('tileDeal');
    if (playClip(clip, { gain: 0.16, rate: jitterRate(1.0, 0.06), x })) {
      lastTileDealAt = now;
    }
  }

  function playTileStack(x) {
    if (!enabled || !unlocked || isReducedMotion() || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastTileStackAt < SFX_TILE_STACK_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('tileDeal');
    if (playClip(clip, { gain: 0.14, rate: jitterRate(1.0, 0.06), x })) {
      lastTileStackAt = now;
    }
  }

  function playTileHover(x) {
    if (!enabled || !unlocked || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastTileHoverAt < SFX_TILE_HOVER_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('tileHover');
    if (playClip(clip, { gain: 0.14, rate: jitterRate(1.0, 0.06), x })) {
      lastTileHoverAt = now;
    }
  }

  function playCardDeal(x) {
    if (!enabled || !unlocked || isReducedMotion() || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastCardDealAt < SFX_CARD_DEAL_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('cardDeal');
    if (playClip(clip, { gain: 0.18, rate: jitterRate(1.0, 0.05), x })) {
      lastCardDealAt = now;
    }
  }

  function playCardStack(x) {
    if (!enabled || !unlocked || isReducedMotion() || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastCardStackAt < SFX_CARD_STACK_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('cardDeal');
    if (playClip(clip, { gain: 0.15, rate: jitterRate(1.0, 0.05), x })) {
      lastCardStackAt = now;
    }
  }

  function cancelPendingCardUnhover() {
    if (pendingCardUnhoverTimer !== null) {
      window.clearTimeout(pendingCardUnhoverTimer);
      pendingCardUnhoverTimer = null;
    }
  }

  function playCardHover(x) {
    cancelPendingCardUnhover();
    if (!enabled || !unlocked || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastCardHoverAt < SFX_CARD_HOVER_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('cardHover');
    if (playClip(clip, { gain: 0.11, rate: jitterRate(1.0, 0.05), x })) {
      lastCardHoverAt = now;
    }
  }

  function playCardUnhover(x) {
    if (!enabled || !unlocked || isMediaSpeaking()) {
      return;
    }
    const now = performance.now();
    if (now - lastCardUnhoverAt < SFX_CARD_UNHOVER_COOLDOWN_MS) {
      return;
    }
    const clip = pickNonRepeating('cardHover');
    if (playClip(clip, { gain: 0.07, rate: jitterRate(0.86, 0.03), x })) {
      lastCardUnhoverAt = now;
    }
  }

  function scheduleCardUnhover(x, shouldPlayFn) {
    cancelPendingCardUnhover();
    if (!enabled || !unlocked || isMediaSpeaking()) {
      return;
    }
    pendingCardUnhoverTimer = window.setTimeout(() => {
      pendingCardUnhoverTimer = null;
      if (typeof shouldPlayFn === 'function' && !shouldPlayFn()) {
        return;
      }
      playCardUnhover(x);
    }, SFX_CARD_UNHOVER_DEBOUNCE_MS);
  }

  function playCardFlipOpen(x) {
    cancelPendingCardUnhover();
    playClip('card-flip-open', { gain: 0.22, rate: jitterRate(1.0, 0.05), x });
  }

  function playCardFlipClose(x) {
    playClip('card-flip-close', { gain: 0.18, rate: jitterRate(1.0, 0.05), x });
  }

  function playCardSpin(x) {
    cancelPendingCardUnhover();
    playClip('card-spin', { gain: 0.22, rate: jitterRate(1.0, 0.05), x });
  }

  function syncToggleUI() {
    document.documentElement.dataset.sfx = enabled ? 'on' : 'off';
    const btn = els.sfxToggle;
    if (!btn) {
      return;
    }
    const label = enabled ? 'Mute tabletop sounds' : 'Enable tabletop sounds';
    btn.setAttribute('aria-pressed', String(enabled));
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    const onIcon = btn.querySelector('.sfx-icon--on');
    const offIcon = btn.querySelector('.sfx-icon--off');
    if (onIcon) {
      onIcon.hidden = !enabled;
    }
    if (offIcon) {
      offIcon.hidden = enabled;
    }
  }

  function toggle() {
    cancelPendingCardUnhover();
    enabled = !enabled;
    try {
      window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch (_) {
      // Ignore storage quota or privacy-mode errors.
    }
    if (enabled) {
      unlock();
    }
    syncToggleUI();
    announce(enabled ? 'Tabletop sounds enabled.' : 'Tabletop sounds muted.');
  }

  function bindUnlockGestures() {
    const onFirstGesture = (ev) => {
      const target = ev && ev.target instanceof Element ? ev.target : null;
      if (target && els.sfxToggle && els.sfxToggle.contains(target)) {
        return;
      }
      unlock();
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
    };
    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('click', onFirstGesture, { capture: true, passive: true });
  }

  function getState() {
    return {
      enabled,
      unlocked,
      ext: detectExt(),
      ctxState: audioCtx ? audioCtx.state : 'uncreated',
      decodedCount: buffers.size,
      totalClips: SFX_ALL_CLIPS.length,
      activeVoices: activeVoices.size,
      playCount,
    };
  }

  return {
    unlock,
    toggle,
    syncToggleUI,
    bindUnlockGestures,
    playTileDeal,
    playTileStack,
    playTileHover,
    playCardDeal,
    playCardStack,
    playCardHover,
    playCardUnhover,
    scheduleCardUnhover,
    cancelPendingCardUnhover,
    playCardFlipOpen,
    playCardFlipClose,
    playCardSpin,
    getState,
  };
})();

window.__sfxDebug = () => tabletopSfx.getState();

// ---------------------------------------------------------------------------
// Canvas & SVG helpers (high-DPI 2x textures with crisp typography & logos)
// ---------------------------------------------------------------------------

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * TEX_SCALE);
  canvas.height = Math.round(h * TEX_SCALE);
  const ctx = canvas.getContext('2d');
  ctx.scale(TEX_SCALE, TEX_SCALE);
  return { canvas, ctx };
}

function canvasToTexture(canvas) {
  const source = new PIXI.CanvasSource({
    resource: canvas,
    resolution: TEX_SCALE,
    scaleMode: 'linear',
    autoGenerateMipmaps: true,
    maxAnisotropy: 4,
  });
  return new PIXI.Texture({ source });
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function truncateText(ctx, text, maxW) {
  const str = String(text || '').trim();
  if (!str) {
    return '';
  }
  if (ctx.measureText(str).width <= maxW) {
    return str;
  }
  const ellipsis = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(str.slice(0, mid).trimEnd() + ellipsis).width <= maxW) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return str.slice(0, Math.max(1, lo)).trimEnd() + ellipsis;
}

function wrapLines(ctx, text, maxW, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxW || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(truncateText(ctx, rest, maxW));
        return lines;
      }
      current = words[i];
    }
  }
  if (current) {
    lines.push(truncateText(ctx, current, maxW));
  }
  return lines.slice(0, maxLines);
}

// Prepares standalone inline SVG markup for Image rasterization onto 2D canvas:
// ensures xmlns, resolves CSS var(--token) and currentColor, and sets raster size.
function prepareSVGForImage(rawSVG, accentHex, p) {
  if (!rawSVG || typeof rawSVG !== 'string') {
    return '';
  }
  let svg = rawSVG.trim();
  if (!svg.toLowerCase().startsWith('<svg')) {
    return '';
  }

  if (!/^<svg\b[^>]*\bxmlns=/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const varMap = {
    '--crust': p.crust,
    '--mantle': p.mantle,
    '--base': p.base,
    '--surface0': p.surface0,
    '--surface1': p.surface1,
    '--surface2': p.surface2,
    '--text': p.text,
    '--subtext': p.subtext,
    '--muted-text': p.muted,
    '--mauve': p.mauve,
    '--lavender': p.lavender,
    '--blue': p.blue,
    '--sapphire': p.sapphire,
    '--teal': p.teal,
    '--green': p.green,
    '--yellow': p.yellow,
    '--peach': p.peach,
    '--red': p.red,
    '--pink': p.pink,
    '--accent-text': accentHex || p.mauve,
    '--link-text': p.linkText,
    '--fresh-text': p.freshText,
  };

  svg = svg.replace(/var\((--[a-z0-9-]+)\)/gi, (_, name) => varMap[name.toLowerCase()] || p.text);
  svg = svg.replace(/currentColor/gi, accentHex || p.mauve);

  const openTagMatch = svg.match(/^<svg\b[^>]*>/i);
  if (openTagMatch) {
    let openTag = openTagMatch[0];
    if (!/\bwidth=/i.test(openTag)) {
      openTag = openTag.replace(/^<svg\b/i, '<svg width="256"');
    }
    if (!/\bheight=/i.test(openTag)) {
      openTag = openTag.replace(/^<svg\b/i, '<svg height="256"');
    }
    svg = openTag + svg.slice(openTagMatch[0].length);
  }
  return svg;
}

function loadSVGAsImage(rawSVG, accentHex, p) {
  return new Promise((resolve) => {
    const svgText = prepareSVGForImage(rawSVG, accentHex, p);
    if (!svgText) {
      resolve(null);
      return;
    }
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function loadBitmapImage(src) {
  return new Promise((resolve) => {
    if (!isSafeImageURI(src)) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (src.startsWith('http://') || src.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function cardArtworkCacheKey(deckKey, item, p) {
  return `${p.name}|${deckKey}|${(item && (item.id || item.name || item.title)) || ''}`;
}

async function resolveCardArtwork(deckKey, item, p) {
  const accent = resolveCardAccent(deckKey, item, p);
  const cacheKey = cardArtworkCacheKey(deckKey, item, p);
  if (state.artworkCache.has(cacheKey)) {
    return state.artworkCache.get(cacheKey);
  }

  let result = null;
  if (item.cover_url && isSafeImageURI(item.cover_url)) {
    const cover = await loadBitmapImage(item.cover_url);
    if (cover) {
      result = { img: cover, isCover: true };
    }
  }
  if (!result && item.logo_svg) {
    const svgImg = await loadSVGAsImage(item.logo_svg, accent, p);
    if (svgImg) {
      result = { img: svgImg, isCover: false, isLogoSVG: true };
    }
  }
  if (!result && item.logo_data_uri && isSafeImageURI(item.logo_data_uri)) {
    const bmp = await loadBitmapImage(item.logo_data_uri);
    if (bmp) {
      result = { img: bmp, isCover: false, isLogoBitmap: true };
    }
  }
  if (!result && item.icon_svg) {
    const iconImg = await loadSVGAsImage(item.icon_svg, accent, p);
    if (iconImg) {
      result = { img: iconImg, isCover: false, isIcon: true };
    }
  }

  state.artworkCache.set(cacheKey, result);
  return result;
}

// ---------------------------------------------------------------------------
// Shared procedural textures (soft drop shadows, Balatro foil sheen, sparkles)
// ---------------------------------------------------------------------------

function buildSoftShadowTexture(w, h, r, pad) {
  const totalW = w + pad * 2;
  const totalH = h + pad * 2;
  const { canvas, ctx } = createCanvas(totalW, totalH);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = pad * 0.72;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  roundedRectPath(ctx, pad, pad, w, h, r);
  ctx.fill();
  ctx.restore();
  return canvasToTexture(canvas);
}

function buildFoilTexture(w, h, r, flipDiagonal) {
  const { canvas, ctx } = createCanvas(w + CARD_PAD * 2, h + CARD_PAD * 2);
  ctx.save();
  ctx.translate(CARD_PAD, CARD_PAD);
  roundedRectPath(ctx, 0, 0, w, h, r);
  ctx.clip();

  const grad = flipDiagonal
    ? ctx.createLinearGradient(w, 0, 0, h)
    : ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0.0, 'rgba(245, 194, 231, 0.0)');
  grad.addColorStop(0.24, 'rgba(203, 166, 247, 0.24)');
  grad.addColorStop(0.40, 'rgba(137, 180, 250, 0.34)');
  grad.addColorStop(0.50, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.60, 'rgba(148, 226, 213, 0.32)');
  grad.addColorStop(0.76, 'rgba(249, 226, 175, 0.20)');
  grad.addColorStop(1.0, 'rgba(245, 194, 231, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  return canvasToTexture(canvas);
}

function buildCardBackTexture(p) {
  const { canvas, ctx } = createCanvas(CARD_TEX_W, CARD_TEX_H);
  ctx.save();
  ctx.translate(CARD_PAD, CARD_PAD);

  ctx.save();
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.fillStyle = p.mantle;
  ctx.fill();
  ctx.clip();

  // Subtle vertical sheen tint
  const bgTint = ctx.createLinearGradient(0, 1, 0, CARD_H);
  bgTint.addColorStop(0, p.name === 'latte' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.04)');
  bgTint.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 1, CARD_W, CARD_H);

  // Diagonal playing-card back diamond lattice
  ctx.strokeStyle = p.name === 'latte' ? 'rgba(76, 79, 105, 0.08)' : 'rgba(205, 214, 244, 0.07)';
  ctx.lineWidth = 1;
  for (let x = -CARD_H; x < CARD_W + CARD_H; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + CARD_H, CARD_H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + CARD_H, 0);
    ctx.lineTo(x, CARD_H);
    ctx.stroke();
  }

  // Ornate inner playing-card frame
  roundedRectPath(ctx, 9.5, 11.5, CARD_W - 19, CARD_H - 23, 10);
  ctx.strokeStyle = p.surface1;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Subtle corner diamond pips
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillStyle = p.mauve;
  ctx.globalAlpha = 0.8;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('◆', 16, 17);
  ctx.fillStyle = p.teal;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('◆', CARD_W - 16, CARD_H - 16);
  ctx.globalAlpha = 1;

  // Centred Catppuccin diamond crest
  const cx = CARD_W / 2;
  const cy = CARD_H / 2;
  const crestGrad = ctx.createLinearGradient(cx - 32, cy - 42, cx + 32, cy + 42);
  crestGrad.addColorStop(0, p.mauve);
  crestGrad.addColorStop(0.5, p.blue);
  crestGrad.addColorStop(1, p.teal);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 44);
  ctx.lineTo(cx + 32, cy);
  ctx.lineTo(cx, cy + 44);
  ctx.lineTo(cx - 32, cy);
  ctx.closePath();
  ctx.fillStyle = p.base;
  ctx.fill();
  ctx.strokeStyle = crestGrad;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 26);
  ctx.lineTo(cx + 18, cy);
  ctx.lineTo(cx, cy + 26);
  ctx.lineTo(cx - 18, cy);
  ctx.closePath();
  ctx.strokeStyle = crestGrad;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Outer crisp 1.5px neutral border
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.strokeStyle = p.surface1;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tapered Catppuccin top-edge highlight matching card fronts
  const topGrad = ctx.createLinearGradient(0.75, 0, CARD_W - 0.75, 0);
  topGrad.addColorStop(0, hexToRgba(p.mauve, 0));
  topGrad.addColorStop(0.1, p.mauve);
  topGrad.addColorStop(0.5, p.blue);
  topGrad.addColorStop(0.9, p.teal);
  topGrad.addColorStop(1, hexToRgba(p.teal, 0));
  ctx.beginPath();
  ctx.moveTo(0.75, 0.75 + CARD_RADIUS);
  ctx.arcTo(0.75, 0.75, 0.75 + CARD_RADIUS, 0.75, CARD_RADIUS);
  ctx.lineTo(CARD_W - 0.75 - CARD_RADIUS, 0.75);
  ctx.arcTo(CARD_W - 0.75, 0.75, CARD_W - 0.75, 0.75 + CARD_RADIUS, CARD_RADIUS);
  ctx.strokeStyle = topGrad;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  return canvasToTexture(canvas);
}

function getCardBackTexture(p) {
  if (!state.cardBackTex) {
    state.cardBackTex = buildCardBackTexture(p || palette());
  }
  return state.cardBackTex;
}

function buildSparkleTexture() {
  const s = 20;
  const { canvas, ctx } = createCanvas(s, s);
  const c = s / 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(c, 1);
  ctx.quadraticCurveTo(c + 1.5, c - 1.5, s - 1, c);
  ctx.quadraticCurveTo(c + 1.5, c + 1.5, c, s - 1);
  ctx.quadraticCurveTo(c - 1.5, c + 1.5, 1, c);
  ctx.quadraticCurveTo(c - 1.5, c - 1.5, c, 1);
  ctx.closePath();
  ctx.fill();
  return canvasToTexture(canvas);
}

// ---------------------------------------------------------------------------
// Top Trumps card face painter (224 x 314 @ 2x)
// ---------------------------------------------------------------------------

function isLinuxMattersItem(deckKey, item) {
  if (!item) {
    return false;
  }
  const url = String(item.site_url || item.url || '').toLowerCase();
  if (deckKey === 'media' && item.kind === 'episode' && url.includes('linuxmatters')) {
    return true;
  }
  return deckKey === 'links' && (item.id === 'linux-matters' || url.includes('linuxmatters'));
}

function resolveCardAccent(deckKey, item, p) {
  if (deckKey === 'projects') {
    return item.language_color || p.mauve;
  }
  if (isLinuxMattersItem(deckKey, item)) {
    return p.name === 'latte' ? '#c98800' : '#feb81e';
  }
  return accentColor(p, item.accent);
}

function mediaHostLabel(item, fallback) {
  const raw = String((item && (item.site_url || item.url)) || '').trim();
  if (raw) {
    try {
      const host = new URL(raw).hostname.replace(/^www\./i, '');
      if (host) {
        return host;
      }
    } catch (_) {}
  }
  return fallback;
}

function selectPrimaryLinkStat(item) {
  if (!item) {
    return null;
  }
  const icon = String(item.icon || '').toLowerCase();
  const isDiscord = icon === 'discord' || item.id === 'discord';
  const badgeLower = String(item.badge || '').toLowerCase();

  if (Array.isArray(item.stats) && item.stats.length > 0) {
    if (isDiscord && badgeLower.includes('online')) {
      const nonOnline = item.stats.find((st) => String((st && st.label) || '').toUpperCase() !== 'ONLINE');
      if (nonOnline) {
        return {
          label: String(nonOnline.label || '').toUpperCase(),
          value: String(nonOnline.value || '—'),
          highlight: Boolean(nonOnline.highlight),
        };
      }
    }
    const first = item.stats[0];
    if (first) {
      return {
        label: String(first.label || '').toUpperCase(),
        value: String(first.value || '—'),
        highlight: Boolean(first.highlight),
      };
    }
  }
  if (item.host_label) {
    return { label: 'SITE', value: String(item.host_label), highlight: false };
  }
  return null;
}

function extractCardTopTrumpsModel(deckKey, item, p) {
  const accent = resolveCardAccent(deckKey, item, p);

  if (deckKey === 'projects') {
    const rows = [
      {
        label: 'RELEASED',
        value: item.release_age || '—',
        valueColor: item.fresh ? p.freshText : p.subtext,
      },
      {
        label: 'STARS',
        prefix: '★ ',
        prefixColor: p.starYellow || p.yellow,
        value: String(item.stars_formatted || item.stars || 0),
        valueColor: p.text,
      },
    ];
    return {
      accent,
      topLeft: item.language || item.owner || 'GitHub',
      dotColor: item.language_color || p.mauve,
      topBadge: '',
      topBadgeFresh: false,
      title: item.name || item.full_name || 'Project',
      desc: item.description || item.full_name || '',
      rows,
    };
  }

  if (deckKey === 'links') {
    const icon = String(item.icon || '').toLowerCase();
    const isDiscord = icon === 'discord' || item.id === 'discord';
    const rows = [];
    const primaryStat = selectPrimaryLinkStat(item);
    if (primaryStat) {
      rows.push({
        label: primaryStat.label,
        value: primaryStat.value,
        valueColor: primaryStat.highlight ? p.freshText : p.text,
      });
    }

    return {
      accent,
      topLeft: item.category || 'Link',
      dotColor: accent,
      topBadge: item.badge || '',
      topBadgeFresh: isDiscord && Boolean(item.badge),
      title: item.title || 'Link',
      desc: '',
      rows,
    };
  }

  // Media deck (deduplicated 2-row layout so descriptions have room to breathe)
  const rows = [];
  if (item.kind === 'episode') {
    rows.push({ label: 'DURATION', value: item.duration || '—', valueColor: p.text });
    rows.push({ label: 'PUBLISHED', value: item.age || item.date_label || '—', valueColor: p.subtext });
  } else if (item.kind === 'podcast-hub') {
    const entries = item.entries || [];
    const latest = entries[0];
    rows.push({ label: 'LATEST', value: latest && latest.episode ? `#${latest.episode}` : (latest && latest.age) || '—', valueColor: p.text });
    rows.push({ label: 'LISTEN', value: `${(item.subscribe_links || []).length || 1} feeds`, valueColor: p.linkText });
  } else if (item.kind === 'blog-hub') {
    const entries = item.entries || [];
    const latest = entries[0];
    rows.push({ label: 'LATEST', value: (latest && (latest.age || latest.date_label)) || '—', valueColor: p.text });
    rows.push({ label: 'SITE', value: mediaHostLabel(item, 'wimpys.world/blog'), valueColor: p.subtext });
  } else if (deckKey === 'blog' || item.kind === 'post') {
    const readTime = Number(item.read_time_minutes || item.readTime) || 0;
    const readTimeVal = readTime > 0 ? `${readTime} min` : (item.duration || '—');
    rows.push({ label: 'READ TIME', value: readTimeVal, valueColor: p.text });
    rows.push({ label: 'PUBLISHED', value: item.date_label || item.age || '—', valueColor: p.subtext });
  } else {
    rows.push({ label: 'DURATION', value: item.duration || '—', valueColor: p.text });
    rows.push({ label: 'PUBLISHED', value: item.date_label || item.age || '—', valueColor: p.subtext });
  }

  const hideTopBadge = item.kind === 'post' || (deckKey === 'blog' && item.kind !== 'blog-hub');

  return {
    accent,
    topLeft: item.category || (deckKey === 'blog' ? 'Blog' : 'Media'),
    dotColor: accent,
    topBadge: hideTopBadge ? '' : (item.badge || item.media_kind || ''),
    topBadgeFresh: false,
    title: item.title || (deckKey === 'blog' ? 'Blog Post' : 'Media'),
    desc: item.summary || item.subtitle || '',
    rows,
  };
}

function drawBioHeroCardToCanvas(ctx, item, p, artwork) {
  const padX = 14;
  const accent = p.rosewater || p.peach || p.mauve;

  ctx.save();
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.fillStyle = p.base;
  ctx.fill();
  ctx.clip();

  // Subtle warm top sheen
  const bgTint = ctx.createLinearGradient(0, 1, 0, 140);
  bgTint.addColorStop(0, p.name === 'latte' ? 'rgba(255,255,255,0.52)' : 'rgba(245, 224, 220, 0.06)');
  bgTint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 1, CARD_W, 140);

  // Inner hairline frame
  roundedRectPath(ctx, 5.5, 8.5, CARD_W - 11, CARD_H - 14, 10);
  ctx.strokeStyle = p.innerFrame;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top index row
  const topY = 23;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(padX + 4, topY, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = p.subtext;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('ABOUT', padX + 12, topY + 0.5);

  ctx.textAlign = 'right';
  ctx.fillText(`@${(item && item.handle) || 'flexiondotorg'}`, CARD_W - padX, topY + 0.5);

  // Circular GitHub avatar with soft halo + accent ring
  const avCx = CARD_W / 2;
  const avCy = 114;
  const avR = 54;

  const halo = ctx.createRadialGradient(avCx, avCy, avR * 0.45, avCx, avCy, avR + 24);
  halo.addColorStop(0, p.name === 'latte' ? 'rgba(220, 138, 120, 0.22)' : 'rgba(245, 224, 220, 0.22)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(avCx, avCy, avR + 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = p.surface0;
  ctx.fill();
  ctx.clip();

  if (artwork && artwork.img) {
    const img = artwork.img;
    const iw = img.naturalWidth || img.width || 256;
    const ih = img.naturalHeight || img.height || 256;
    const scale = Math.max((avR * 2) / iw, (avR * 2) / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, avCx - dw / 2, avCy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = accent;
    ctx.font = `700 34px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MW', avCx, avCy + 2);
  }
  ctx.restore();

  // Crisp accent border ring around avatar
  ctx.beginPath();
  ctx.arc(avCx, avCy, avR + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Name
  ctx.fillStyle = p.text;
  ctx.font = `700 17px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, (item && item.name) || 'Martin Wimpress', CARD_W - 28), avCx, 198);

  // Prominent "Click Me" callout pill
  const pillW = 160;
  const pillH = 44;
  const pillX = (CARD_W - pillW) / 2;
  const pillY = 228;

  roundedRectPath(ctx, pillX, pillY, pillW, pillH, 12);
  ctx.fillStyle = p.name === 'latte' ? 'rgba(220, 138, 120, 0.16)' : 'rgba(245, 224, 220, 0.14)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = p.text;
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Click Me', avCx, pillY + pillH / 2 + 0.5);

  ctx.restore();

  // Outer crisp 1.5px border (exact match to all other cards)
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.strokeStyle = p.surface1;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tapered Catppuccin top-edge highlight with baked optical feather following CARD_RADIUS corners
  const topGrad = ctx.createLinearGradient(0.75, 0, CARD_W - 0.75, 0);
  topGrad.addColorStop(0, hexToRgba(p.mauve, 0));
  topGrad.addColorStop(0.1, p.mauve);
  topGrad.addColorStop(0.5, p.blue);
  topGrad.addColorStop(0.9, p.teal);
  topGrad.addColorStop(1, hexToRgba(p.teal, 0));
  ctx.beginPath();
  ctx.moveTo(0.75, 0.75 + CARD_RADIUS);
  ctx.arcTo(0.75, 0.75, 0.75 + CARD_RADIUS, 0.75, CARD_RADIUS);
  ctx.lineTo(CARD_W - 0.75 - CARD_RADIUS, 0.75);
  ctx.arcTo(CARD_W - 0.75, 0.75, CARD_W - 0.75, 0.75 + CARD_RADIUS, CARD_RADIUS);
  ctx.strokeStyle = topGrad;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawLinkCardToCanvas(ctx, item, p, artwork) {
  const model = extractCardTopTrumpsModel('links', item, p);
  const padX = 14;

  ctx.save();
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.fillStyle = p.base;
  ctx.fill();
  ctx.clip();

  // Subtle vertical sheen tint from top
  const bgTint = ctx.createLinearGradient(0, 1, 0, 130);
  bgTint.addColorStop(0, p.name === 'latte' ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.035)');
  bgTint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 1, CARD_W, 130);

  // Subtle inner hairline frame
  roundedRectPath(ctx, 5.5, 8.5, CARD_W - 11, CARD_H - 14, 10);
  ctx.strokeStyle = p.innerFrame;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 1. Top index row (category + optional badge such as Discord online count)
  const topY = 23;
  ctx.fillStyle = model.dotColor;
  ctx.beginPath();
  ctx.arc(padX + 4, topY, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = p.subtext;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const maxLeftW = model.topBadge ? 82 : CARD_W - padX * 2 - 14;
  ctx.fillText(truncateText(ctx, model.topLeft, maxLeftW), padX + 12, topY + 0.5);

  if (model.topBadge) {
    ctx.font = `600 10px ${FONT_MONO}`;
    const badgeStr = truncateText(ctx, model.topBadge, 108);
    const textW = ctx.measureText(badgeStr).width;
    const pillW = textW + 12;
    const pillH = 18;
    const pillX = CARD_W - padX - pillW;
    const pillY = topY - pillH / 2;

    roundedRectPath(ctx, pillX, pillY, pillW, pillH, 9);
    ctx.fillStyle = model.topBadgeFresh ? p.freshBg : p.badgeBg;
    ctx.fill();
    ctx.strokeStyle = model.topBadgeFresh ? p.green : p.surface1;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = model.topBadgeFresh ? p.freshText : p.text;
    ctx.textAlign = 'center';
    ctx.fillText(badgeStr, pillX + pillW / 2, topY + 0.5);
  }

  // 2. Prominent centred brand logo (92px frame for raster logos, 88px for monochrome vector icons)
  const artCx = CARD_W / 2;
  const artCy = 122;
  const halo = ctx.createRadialGradient(artCx, artCy, 8, artCx, artCy, 64);
  halo.addColorStop(0, hexToRgba(model.accent, p.name === 'latte' ? 0.12 : 0.15));
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(artCx, artCy, 64, 0, Math.PI * 2);
  ctx.fill();

  if (artwork && artwork.img) {
    const img = artwork.img;
    const iw = img.naturalWidth || img.width || 92;
    const ih = img.naturalHeight || img.height || 92;

    if (artwork.isCover || artwork.isLogoBitmap) {
      const box = 94;
      const bx = artCx - box / 2;
      const by = artCy - box / 2;
      const coverScale = Math.max(box / iw, box / ih);
      const dw = iw * coverScale;
      const dh = ih * coverScale;
      ctx.save();
      roundedRectPath(ctx, bx, by, box, box, 16);
      ctx.fillStyle = p.surface0;
      ctx.fill();
      ctx.clip();
      ctx.drawImage(img, artCx - dw / 2, artCy - dh / 2, dw, dh);
      ctx.restore();

      roundedRectPath(ctx, bx + 0.5, by + 0.5, box - 1, box - 1, 16);
      ctx.strokeStyle = hexToRgba(p.surface1, 0.85);
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const box = artwork.isIcon ? 88 : 92;
      const ratio = Math.min(box / iw, box / ih);
      const dw = iw * ratio;
      const dh = ih * ratio;
      ctx.drawImage(img, artCx - dw / 2, artCy - dh / 2, dw, dh);
    }
  } else {
    roundedRectPath(ctx, artCx - 34, artCy - 34, 68, 68, 16);
    ctx.fillStyle = p.surface0;
    ctx.fill();
    ctx.strokeStyle = p.surface1;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((model.title || 'W').slice(0, 2).toUpperCase(), artCx, artCy + 1);
  }

  // 3. Centred bold title below the logo (no description on Links fronts)
  const textW = CARD_W - padX * 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.text;
  ctx.font = `700 18.5px ${FONT_SANS}`;
  const singleTitleW = ctx.measureText(model.title).width;
  if (singleTitleW <= textW) {
    ctx.fillText(model.title, artCx, 206);
  } else {
    ctx.font = `700 16px ${FONT_SANS}`;
    const titleLines = wrapLines(ctx, model.title, textW, 2);
    const startY = titleLines.length > 1 ? 198 : 206;
    for (let li = 0; li < titleLines.length; li += 1) {
      ctx.fillText(titleLines[li], artCx, startY + li * 20);
    }
  }

  // 4. Single essential bottom-anchored stat row
  const row = model.rows[0];
  if (row) {
    const rowH = 28;
    const rowW = CARD_W - padX * 2;
    const ry = 272;

    roundedRectPath(ctx, padX, ry, rowW, rowH, 7);
    ctx.fillStyle = p.rowEven;
    ctx.fill();
    ctx.strokeStyle = p.innerFrame;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStr = row.label;
    ctx.fillText(labelStr, padX + 9, ry + rowH / 2 + 0.5);
    const labelW = ctx.measureText(labelStr).width;

    const maxValW = Math.max(76, rowW - 24 - labelW);
    let valFontPx = 11;
    ctx.font = `600 ${valFontPx}px ${FONT_MONO}`;
    if (ctx.measureText(row.value).width > maxValW) {
      valFontPx = 10;
      ctx.font = `600 ${valFontPx}px ${FONT_MONO}`;
    }
    if (ctx.measureText(row.value).width > maxValW) {
      valFontPx = 9.2;
      ctx.font = `600 ${valFontPx}px ${FONT_MONO}`;
    }
    ctx.fillStyle = row.valueColor || p.text;
    ctx.textAlign = 'right';
    const valStr = truncateText(ctx, row.value, maxValW);
    ctx.fillText(valStr, padX + rowW - 9, ry + rowH / 2 + 0.5);
  }

  ctx.restore(); // End clip

  // Outer crisp 1.5px neutral border
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.strokeStyle = p.surface1;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tapered Catppuccin top-edge highlight matching all other cards
  const topGrad = ctx.createLinearGradient(0.75, 0, CARD_W - 0.75, 0);
  topGrad.addColorStop(0, hexToRgba(p.mauve, 0));
  topGrad.addColorStop(0.1, p.mauve);
  topGrad.addColorStop(0.5, p.blue);
  topGrad.addColorStop(0.9, p.teal);
  topGrad.addColorStop(1, hexToRgba(p.teal, 0));
  ctx.beginPath();
  ctx.moveTo(0.75, 0.75 + CARD_RADIUS);
  ctx.arcTo(0.75, 0.75, 0.75 + CARD_RADIUS, 0.75, CARD_RADIUS);
  ctx.lineTo(CARD_W - 0.75 - CARD_RADIUS, 0.75);
  ctx.arcTo(CARD_W - 0.75, 0.75, CARD_W - 0.75, 0.75 + CARD_RADIUS, CARD_RADIUS);
  ctx.strokeStyle = topGrad;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawCardFaceToCanvas(canvas, deckKey, item, p, artwork, renderScale = TEX_SCALE, pad = CARD_PAD) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, CARD_W + pad * 2, CARD_H + pad * 2);
  ctx.translate(pad, pad);

  if (deckKey === 'about') {
    drawBioHeroCardToCanvas(ctx, item, p, artwork);
    ctx.restore();
    return;
  }

  if (deckKey === 'links') {
    drawLinkCardToCanvas(ctx, item, p, artwork);
    ctx.restore();
    return;
  }

  const model = extractCardTopTrumpsModel(deckKey, item, p);
  const padX = 14;

  // Card body clipped to rounded playing-card silhouette
  ctx.save();
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.fillStyle = p.base;
  ctx.fill();
  ctx.clip();

  // Subtle vertical sheen tint from top
  const bgTint = ctx.createLinearGradient(0, 1, 0, 121);
  bgTint.addColorStop(0, p.name === 'latte' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.03)');
  bgTint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 1, CARD_W, 120);

  // Subtle Top Trumps inner hairline frame
  roundedRectPath(ctx, 5.5, 8.5, CARD_W - 11, CARD_H - 14, 10);
  ctx.strokeStyle = p.innerFrame;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 1. Top index row (y = 14..32)
  const topY = 23;
  ctx.fillStyle = model.dotColor;
  ctx.beginPath();
  ctx.arc(padX + 4, topY, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `500 10.5px ${FONT_MONO}`;
  ctx.fillStyle = p.subtext;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const maxLeftW = model.topBadge ? 74 : CARD_W - padX * 2 - 14;
  ctx.fillText(truncateText(ctx, model.topLeft, maxLeftW), padX + 12, topY + 0.5);

  if (model.topBadge) {
    ctx.font = `600 10px ${FONT_MONO}`;
    const badgeStr = truncateText(ctx, model.topBadge, 110);
    const textW = ctx.measureText(badgeStr).width;
    const pillW = textW + 12;
    const pillH = 18;
    const pillX = CARD_W - padX - pillW;
    const pillY = topY - pillH / 2;

    roundedRectPath(ctx, pillX, pillY, pillW, pillH, 9);
    ctx.fillStyle = model.topBadgeFresh ? p.freshBg : p.badgeBg;
    ctx.fill();
    ctx.strokeStyle = model.topBadgeFresh ? p.green : p.surface1;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = model.topBadgeFresh ? p.freshText : p.text;
    ctx.textAlign = 'center';
    ctx.fillText(badgeStr, pillX + pillW / 2, topY + 0.5);
  }

  // 2. Upper unframed illustration panel (y = 38..108)
  const artCx = CARD_W / 2;
  const artCy = 73;
  const halo = ctx.createRadialGradient(artCx, artCy, 4, artCx, artCy, 38);
  halo.addColorStop(
    0,
    deckKey === 'blog'
      ? hexToRgba(model.accent, p.name === 'latte' ? 0.14 : 0.16)
      : (p.name === 'latte' ? 'rgba(136, 57, 239, 0.10)' : 'rgba(203, 166, 247, 0.13)'),
  );
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(artCx, artCy, 38, 0, Math.PI * 2);
  ctx.fill();

  if (artwork && artwork.img) {
    const img = artwork.img;
    const box = artwork.isCover ? 62 : (artwork.isIcon ? 44 : 58);
    const iw = img.naturalWidth || img.width || box;
    const ih = img.naturalHeight || img.height || box;
    const ratio = Math.min(box / iw, box / ih);
    const dw = iw * ratio;
    const dh = ih * ratio;
    const dx = artCx - dw / 2;
    const dy = artCy - dh / 2;

    if (artwork.isCover) {
      ctx.save();
      roundedRectPath(ctx, artCx - box / 2, artCy - box / 2, box, box, 12);
      ctx.clip();
      ctx.drawImage(img, artCx - box / 2, artCy - box / 2, box, box);
      ctx.restore();
    } else {
      ctx.drawImage(img, dx, dy, dw, dh);
    }
  } else if (deckKey === 'blog' && blogIconPath2D) {
    const iconBox = 44;
    const iconScale = iconBox / 24;
    ctx.save();
    ctx.translate(artCx - iconBox / 2, artCy - iconBox / 2);
    ctx.scale(iconScale, iconScale);
    ctx.fillStyle = model.accent;
    ctx.fill(blogIconPath2D);
    ctx.restore();
  } else {
    // Crisp fallback initial badge while artwork loads
    roundedRectPath(ctx, artCx - 24, artCy - 24, 48, 48, 12);
    ctx.fillStyle = p.surface0;
    ctx.fill();
    ctx.strokeStyle = model.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initial = (model.title || 'W').slice(0, 2).toUpperCase();
    ctx.fillText(initial, artCx, artCy + 1);
  }

  // 3. Bold Work Sans title + crisp 2-line description (y = 114..180)
  const textW = CARD_W - padX * 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 15.5px ${FONT_SANS}`;
  ctx.fillStyle = p.text;

  const titleLines = wrapLines(ctx, model.title, textW, 2);
  let cursorY = 114;
  if (titleLines.length === 1) {
    ctx.fillText(titleLines[0], padX, cursorY);
    cursorY += 22;
  } else {
    ctx.font = `700 14px ${FONT_SANS}`;
    const tightTitle = wrapLines(ctx, model.title, textW, 2);
    for (const line of tightTitle) {
      ctx.fillText(line, padX, cursorY);
      cursorY += 17;
    }
    cursorY += 3;
  }

  // Compute bottom-anchored stat band first so the description uses every
  // available line inside the fixed 224 x 314 card geometry.
  const visibleRows = model.rows.slice(0, 2);
  const rowH = 25;
  const rowGap = 3;
  const rowW = CARD_W - padX * 2;
  const rowCount = visibleRows.length;
  const rowsBlockH = rowCount > 0 ? rowCount * rowH + (rowCount - 1) * rowGap : 0;
  const rowsStartY = rowCount > 0 ? 302 - rowsBlockH : 302;

  const isProjects = deckKey === 'projects';
  const descFontSize = isProjects ? 12.4 : 11.2;
  const descLineH = isProjects ? 16.5 : 15;
  ctx.font = `400 ${descFontSize}px ${FONT_SANS}`;
  ctx.fillStyle = p.subtext;
  const availDescH = Math.max(descLineH * 2, rowsStartY - 8 - cursorY);
  const maxDescLines = Math.max(2, Math.floor(availDescH / descLineH));
  const descLines = wrapLines(ctx, model.desc, textW, maxDescLines);
  for (const line of descLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += descLineH;
  }

  // 4. Bottom-anchored Top Trumps stat rows (1-2 rows ending at y = 302)
  for (let r = 0; r < rowCount; r += 1) {
    const row = visibleRows[r];
    const ry = rowsStartY + r * (rowH + rowGap);

    roundedRectPath(ctx, padX, ry, rowW, rowH, 6);
    ctx.fillStyle = r % 2 === 0 ? p.rowEven : p.rowOdd;
    ctx.fill();

    // Left uppercase label
    ctx.font = `600 9px ${FONT_MONO}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStr = row.label;
    ctx.fillText(labelStr, padX + 8, ry + rowH / 2 + 0.5);
    const labelW = ctx.measureText(labelStr).width;

    // Right tabular value (with optional tinted leading glyph such as ★)
    ctx.font = `600 10.5px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    const maxValW = Math.max(68, rowW - 22 - labelW);
    const rightX = padX + rowW - 8;
    const centerY = ry + rowH / 2 + 0.5;
    if (row.prefix) {
      const prefixW = ctx.measureText(row.prefix).width;
      const valStr = truncateText(ctx, row.value, Math.max(24, maxValW - prefixW));
      const valW = ctx.measureText(valStr).width;
      ctx.fillStyle = row.valueColor || p.text;
      ctx.fillText(valStr, rightX, centerY);
      ctx.fillStyle = row.prefixColor || row.valueColor || p.text;
      ctx.fillText(row.prefix, rightX - valW, centerY);
    } else {
      ctx.fillStyle = row.valueColor || p.text;
      const valStr = truncateText(ctx, row.value, maxValW);
      ctx.fillText(valStr, rightX, centerY);
    }
  }

  ctx.restore(); // End clip

  // Outer crisp 1.5px border
  roundedRectPath(ctx, 0.75, 0.75, CARD_W - 1.5, CARD_H - 1.5, CARD_RADIUS);
  ctx.strokeStyle = p.surface1;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tapered Catppuccin top-edge highlight with baked optical feather following CARD_RADIUS corners
  const topGrad = ctx.createLinearGradient(0.75, 0, CARD_W - 0.75, 0);
  topGrad.addColorStop(0, hexToRgba(p.mauve, 0));
  topGrad.addColorStop(0.1, p.mauve);
  topGrad.addColorStop(0.5, p.blue);
  topGrad.addColorStop(0.9, p.teal);
  topGrad.addColorStop(1, hexToRgba(p.teal, 0));
  ctx.beginPath();
  ctx.moveTo(0.75, 0.75 + CARD_RADIUS);
  ctx.arcTo(0.75, 0.75, 0.75 + CARD_RADIUS, 0.75, CARD_RADIUS);
  ctx.lineTo(CARD_W - 0.75 - CARD_RADIUS, 0.75);
  ctx.arcTo(CARD_W - 0.75, 0.75, CARD_W - 0.75, 0.75 + CARD_RADIUS, CARD_RADIUS);
  ctx.strokeStyle = topGrad;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scrabble tile texture cache & miniature Catppuccin Scrabble board painter
// ---------------------------------------------------------------------------

const MINI_BOARD_BONUSES = {
  '0,0': 'tw', '6,0': 'tw', '0,6': 'tw', '6,6': 'tw',
  '1,1': 'dw', '5,1': 'dw', '1,5': 'dw', '5,5': 'dw',
  '3,0': 'tl', '0,3': 'tl', '6,3': 'tl', '3,6': 'tl',
  '2,2': 'dl', '4,2': 'dl', '2,4': 'dl', '4,4': 'dl',
  '3,3': 'star',
};

function computeMiniBoardGrid(w, h) {
  const padX = w < 74 ? 5 : 8;
  const gridSize = Math.min(w - padX * 2, Math.floor(h * 0.62));
  const cell = gridSize / 7;
  const gx = (w - gridSize) / 2;
  const gy = w < 74 ? 9 : 12;
  return { gridSize, cell, gx, gy };
}

function pickNextMiniBoardIdx() {
  const count = MINI_SCRABBLE_BOARDS.length;
  if (count <= 1) {
    return 0;
  }
  return (state.miniBoardIdx + 1 + Math.floor(Math.random() * (count - 1))) % count;
}

function buildScrabbleTileTexture(ch, p) {
  const { canvas, ctx } = createCanvas(SCRABBLE_TEX_SIZE, SCRABBLE_TEX_SIZE);
  const s = SCRABBLE_TEX_BASE;
  const r = SCRABBLE_TILE_RADIUS;
  const bevelH = 6;
  const faceH = s - bevelH;

  ctx.save();
  ctx.translate(SCRABBLE_TILE_PAD, SCRABBLE_TILE_PAD);

  // Warm Peach / Flamingo 3D bottom bevel body
  roundedRectPath(ctx, 0.5, 0.5, s - 1, s - 1, r);
  const bevelGrad = ctx.createLinearGradient(0, faceH - 6, 0, s);
  bevelGrad.addColorStop(0, '#f2cdcd');
  bevelGrad.addColorStop(0.58, '#fab387');
  bevelGrad.addColorStop(1, '#e69b72');
  ctx.fillStyle = bevelGrad;
  ctx.fill();

  // Catppuccin Rosewater top face
  ctx.save();
  roundedRectPath(ctx, 0.5, 0.5, s - 1, faceH, r);
  const faceGrad = ctx.createLinearGradient(0, 0, 0, faceH);
  faceGrad.addColorStop(0, '#faf0ed');
  faceGrad.addColorStop(0.28, '#f5e0dc');
  faceGrad.addColorStop(1, '#ecd0ca');
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.clip();

  // Subtle horizontal woodgrain lines
  ctx.strokeStyle = 'rgba(130, 82, 68, 0.045)';
  ctx.lineWidth = 1;
  for (let y = 7; y < faceH; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y + 0.5);
    ctx.stroke();
  }

  // Crisp top sheen & warm bottom face lip
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(r, 1.5);
  ctx.lineTo(s - r, 1.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(250, 179, 135, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(r * 0.7, faceH - 0.5);
  ctx.lineTo(s - r * 0.7, faceH - 0.5);
  ctx.stroke();
  ctx.restore();

  // Subtle outer tile edge for contrast on both Mocha and Latte
  roundedRectPath(ctx, 0.5, 0.5, s - 1, s - 1, r);
  ctx.strokeStyle = p.name === 'latte' ? 'rgba(76, 79, 105, 0.24)' : 'rgba(242, 205, 205, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Bold uppercase Work Sans letter in Crust (#1e1e2e)
  const upper = String(ch).toUpperCase();
  const pts = Object.prototype.hasOwnProperty.call(SCRABBLE_POINTS, upper) ? SCRABBLE_POINTS[upper] : null;
  ctx.fillStyle = '#1e1e2e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (pts !== null) {
    ctx.font = `700 33px ${FONT_SANS}`;
    ctx.fillText(upper, s * 0.47, faceH * 0.51);

    ctx.font = `700 ${pts >= 10 ? 11 : 12.5}px ${FONT_MONO}`;
    ctx.fillStyle = 'rgba(30, 30, 46, 0.84)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(pts), s - 6.5, faceH - 5.5);
  } else {
    ctx.font = `700 34px ${FONT_SANS}`;
    ctx.fillText(upper, s * 0.5, faceH * 0.52);
  }

  ctx.restore();
  return canvasToTexture(canvas);
}

function getScrabbleTileTexture(ch, p) {
  const upper = String(ch).toUpperCase();
  const key = `${p.name}:${upper}`;
  if (state.scrabbleTexCache.has(key)) {
    return state.scrabbleTexCache.get(key);
  }
  const tex = buildScrabbleTileTexture(upper, p);
  state.scrabbleTexCache.set(key, tex);
  return tex;
}

function drawScrabbleDockCanvas(canvas, deck, isHighlighted, isStacked, w, h, p) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(TEX_SCALE, 0, 0, TEX_SCALE, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const acc = accentColor(p, deck.accent);
  const radius = 11;
  const isLatte = p.name === 'latte';
  const boardSurface = isLatte ? '#e6e9ef' : '#1e1e2e';

  // Outer card-footprint miniature Scrabble board casing
  ctx.save();
  roundedRectPath(ctx, 1, 1, w - 2, h - 2, radius);
  if (isStacked) {
    ctx.fillStyle = boardSurface;
  } else {
    ctx.fillStyle = isLatte ? 'rgba(230, 233, 239, 0.68)' : 'rgba(30, 30, 46, 0.72)';
  }
  ctx.fill();
  ctx.clip();

  // Top Catppuccin aurora bar matching neighbouring decks
  const topGrad = ctx.createLinearGradient(0, 0, w, 0);
  topGrad.addColorStop(0, acc);
  topGrad.addColorStop(0.55, p.peach);
  topGrad.addColorStop(1, p.teal);
  ctx.fillStyle = topGrad;
  ctx.globalAlpha = isStacked ? 1 : 0.72;
  ctx.fillRect(0, 0, w, isHighlighted ? 4 : 3);
  ctx.globalAlpha = 1;

  // Empty 7x7 miniature Scrabble board grid (child PIXI.Sprites render the live tiles)
  const { gridSize, cell, gx, gy } = computeMiniBoardGrid(w, h);

  roundedRectPath(ctx, gx - 1.5, gy - 1.5, gridSize + 3, gridSize + 3, 4);
  ctx.fillStyle = isLatte ? '#dce0e8' : '#181825';
  ctx.fill();

  const bonusFill = {
    tw: isLatte ? 'rgba(210, 15, 57, 0.22)' : 'rgba(243, 139, 168, 0.28)',
    dw: isLatte ? 'rgba(254, 100, 11, 0.20)' : 'rgba(250, 179, 135, 0.26)',
    tl: isLatte ? 'rgba(30, 102, 245, 0.20)' : 'rgba(137, 180, 250, 0.26)',
    dl: isLatte ? 'rgba(23, 146, 153, 0.20)' : 'rgba(148, 226, 213, 0.25)',
    star: isLatte ? 'rgba(220, 138, 120, 0.30)' : 'rgba(245, 224, 220, 0.24)',
  };

  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const cx = gx + col * cell;
      const cy = gy + row * cell;
      const bonus = MINI_BOARD_BONUSES[`${col},${row}`];
      ctx.fillStyle = bonus
        ? bonusFill[bonus]
        : (isLatte ? 'rgba(239, 241, 245, 0.72)' : 'rgba(49, 50, 68, 0.56)');
      ctx.fillRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
    }
  }

  // Subtle 7x7 grid lines
  ctx.strokeStyle = isLatte ? 'rgba(76, 79, 105, 0.16)' : 'rgba(205, 214, 244, 0.12)';
  ctx.lineWidth = 0.75;
  for (let i = 0; i <= 7; i += 1) {
    const px = gx + i * cell;
    const py = gy + i * cell;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px, gy + gridSize);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx + gridSize, py);
    ctx.stroke();
  }

  // Centre star pip on the empty grid (covered whenever a tile sits at (3,3))
  ctx.fillStyle = acc;
  ctx.globalAlpha = isStacked ? 0.72 : 0.85;
  ctx.font = `700 ${Math.max(7, Math.round(cell * 0.72))}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', gx + 3.5 * cell, gy + 3.5 * cell + 0.5);
  ctx.globalAlpha = 1;

  // Board frame rim
  roundedRectPath(ctx, gx - 1.5, gy - 1.5, gridSize + 3, gridSize + 3, 4);
  ctx.strokeStyle = isHighlighted ? acc : p.surface1;
  ctx.globalAlpha = isHighlighted ? 0.65 : 0.72;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Footer label beneath the miniature board
  const footerTop = gy + gridSize + 4;
  const footerH = h - footerTop - 4;
  ctx.font = `700 ${w < 84 ? 11.5 : 13.5}px ${FONT_SANS}`;
  ctx.fillStyle = isHighlighted ? p.text : p.subtext;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(deck.label, w / 2, footerTop + footerH * 0.52);

  ctx.restore();

  // Outer lifted border (dashed when dealt out, solid when stacked)
  roundedRectPath(ctx, 1, 1, w - 2, h - 2, radius);
  if (!isStacked) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = isHighlighted ? acc : p.surface1;
    ctx.globalAlpha = isHighlighted ? 0.85 : 0.65;
    ctx.lineWidth = isHighlighted ? 1.8 : 1.3;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = isHighlighted ? acc : p.surface1;
    ctx.lineWidth = isHighlighted ? 2 : 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

function clearMiniBoardSprites(miniBoard) {
  if (!miniBoard) {
    return;
  }
  while (miniBoard.tiles.length > 0) {
    const entry = miniBoard.tiles.pop();
    // Shared cached letter textures stay alive in state.scrabbleTexCache.
    entry.sprite.destroy();
  }
}

function rebuildMiniBoardSprites(drec, p, initialMode) {
  if (!drec || !drec.miniBoard) {
    return;
  }
  const miniBoard = drec.miniBoard;
  clearMiniBoardSprites(miniBoard);

  const { deckW, deckH } = state.layout;
  const { cell, gx, gy } = computeMiniBoardGrid(deckW, deckH);
  const inset = Math.max(0.4, cell * 0.05);
  const baseScale = (cell - inset * 2) / SCRABBLE_TEX_BASE;
  const board = MINI_SCRABBLE_BOARDS[state.miniBoardIdx] || MINI_SCRABBLE_BOARDS[0];
  const showNow = initialMode === 'shown';

  for (let i = 0; i < board.length; i += 1) {
    const spec = board[i];
    const tex = getScrabbleTileTexture(spec.ch, p);
    const sprite = new PIXI.Sprite(tex);
    sprite.anchor.set(0.5);

    const baseX = gx + (spec.col + 0.5) * cell - deckW / 2;
    const baseY = gy + (spec.row + 0.5) * cell - deckH / 2;

    sprite.position.set(baseX, baseY);
    sprite.scale.set(showNow ? baseScale : 0);
    sprite.alpha = showNow ? 1 : 0;
    sprite.visible = showNow;
    miniBoard.container.addChild(sprite);

    miniBoard.tiles.push({
      sprite,
      col: spec.col,
      row: spec.row,
      ch: spec.ch,
      baseX,
      baseY,
      baseScale,
      startScale: baseScale,
      startAlpha: 1,
      delay: 0,
      dur: MINI_EMPTY_TILE_DUR,
    });
  }

  miniBoard.mode = showNow ? 'shown' : 'hidden';
  miniBoard.elapsed = 0;
}

function snapMiniBoard(drec, shown) {
  if (!drec || !drec.miniBoard) {
    return;
  }
  const miniBoard = drec.miniBoard;
  miniBoard.mode = shown ? 'shown' : 'hidden';
  miniBoard.elapsed = 0;
  for (const tile of miniBoard.tiles) {
    tile.sprite.position.set(tile.baseX, tile.baseY);
    tile.sprite.scale.set(shown ? tile.baseScale : 0);
    tile.sprite.alpha = shown ? 1 : 0;
    tile.sprite.visible = shown;
  }
}

function configureMiniBoardPopulateTimings(miniBoard) {
  const n = miniBoard.tiles.length;
  const staggerSpan = Math.max(0, MINI_POPULATE_TOTAL_SEC - MINI_POPULATE_TILE_DUR);
  for (let i = 0; i < n; i += 1) {
    const tile = miniBoard.tiles[i];
    tile.delay = MINI_POPULATE_LEAD_SEC + (n > 1 ? (i / (n - 1)) * staggerSpan : 0);
    tile.dur = MINI_POPULATE_TILE_DUR;
  }
  miniBoard.mode = 'populating';
  miniBoard.elapsed = 0;
}

function startMiniBoardEmpty(drec, reduced) {
  if (!drec || !drec.miniBoard) {
    return;
  }
  if (reduced) {
    snapMiniBoard(drec, false);
    return;
  }
  const miniBoard = drec.miniBoard;
  const n = miniBoard.tiles.length;
  if (n === 0) {
    miniBoard.mode = 'hidden';
    return;
  }
  const staggerSpan = Math.max(0, MINI_EMPTY_TOTAL_SEC - MINI_EMPTY_TILE_DUR);
  for (let i = 0; i < n; i += 1) {
    const tile = miniBoard.tiles[i];
    tile.startScale = tile.sprite.visible ? (tile.sprite.scale.x || tile.baseScale) : 0;
    tile.startAlpha = tile.sprite.visible ? tile.sprite.alpha : 0;
    tile.delay = n > 1 ? (i / (n - 1)) * staggerSpan : 0;
    tile.dur = MINI_EMPTY_TILE_DUR;
  }
  miniBoard.mode = 'emptying';
  miniBoard.elapsed = 0;
}

function startMiniBoardPopulate(drec, reduced) {
  if (!drec || !drec.miniBoard) {
    return;
  }
  state.miniBoardIdx = pickNextMiniBoardIdx();
  const p = palette();
  if (reduced) {
    rebuildMiniBoardSprites(drec, p, 'shown');
    return;
  }
  rebuildMiniBoardSprites(drec, p, 'hidden');
  configureMiniBoardPopulateTimings(drec.miniBoard);
}

function updateMiniBoard(drec, dt, reduced) {
  const miniBoard = drec && drec.miniBoard;
  if (!miniBoard || miniBoard.mode === 'shown' || miniBoard.mode === 'hidden') {
    return;
  }
  if (reduced) {
    snapMiniBoard(drec, miniBoard.mode === 'populating');
    return;
  }

  miniBoard.elapsed += dt;
  let allDone = true;

  if (miniBoard.mode === 'emptying') {
    for (const tile of miniBoard.tiles) {
      if (tile.startAlpha <= 0 || tile.startScale <= 0) {
        tile.sprite.visible = false;
        tile.sprite.alpha = 0;
        tile.sprite.scale.set(0);
        continue;
      }
      const raw = (miniBoard.elapsed - tile.delay) / tile.dur;
      if (raw <= 0) {
        allDone = false;
        continue;
      }
      if (raw >= 1) {
        tile.sprite.visible = false;
        tile.sprite.alpha = 0;
        tile.sprite.scale.set(0);
        continue;
      }
      allDone = false;
      const lift = (1 - (1 - raw) * (1 - raw)) * MINI_EMPTY_LIFT_PX;
      const scaleFrac = 1 - raw * raw;
      tile.sprite.visible = true;
      tile.sprite.position.set(tile.baseX, tile.baseY - lift);
      tile.sprite.scale.set(tile.startScale * scaleFrac);
      tile.sprite.alpha = tile.startAlpha * (1 - raw);
    }
    if (allDone) {
      snapMiniBoard(drec, false);
    }
  } else if (miniBoard.mode === 'populating') {
    for (const tile of miniBoard.tiles) {
      const raw = (miniBoard.elapsed - tile.delay) / tile.dur;
      if (raw <= 0) {
        allDone = false;
        tile.sprite.visible = false;
        tile.sprite.alpha = 0;
        tile.sprite.scale.set(0);
        continue;
      }
      if (raw >= 1) {
        tile.sprite.visible = true;
        tile.sprite.position.set(tile.baseX, tile.baseY);
        tile.sprite.scale.set(tile.baseScale);
        tile.sprite.alpha = 1;
        continue;
      }
      allDone = false;
      let scaleMul;
      if (raw < 0.65) {
        scaleMul = 1.15 * easeOutCubic(raw / 0.65);
      } else {
        const p2 = (raw - 0.65) / 0.35;
        const smooth = p2 * p2 * (3 - 2 * p2);
        scaleMul = 1.15 - 0.15 * smooth;
      }
      const drop = (1 - easeOutCubic(raw)) * 3;
      tile.sprite.visible = true;
      tile.sprite.position.set(tile.baseX, tile.baseY - drop);
      tile.sprite.scale.set(tile.baseScale * scaleMul);
      tile.sprite.alpha = Math.min(1, raw / 0.35);
    }
    if (allDone) {
      snapMiniBoard(drec, true);
    }
  }
}

// ---------------------------------------------------------------------------
// Portrait 5:7 physical card-deck painters (placeholder, stack slice, card back)
// ---------------------------------------------------------------------------

function buildDeckSliceTexture(w, h, p) {
  const { canvas, ctx } = createCanvas(w, h);
  const radius = 11;
  roundedRectPath(ctx, 1, 1, w - 2, h - 2, radius);
  ctx.fillStyle = p.name === 'latte' ? p.surface0 : p.mantle;
  ctx.fill();
  ctx.strokeStyle = p.surface1;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle bottom card-edge highlight so stacked layers read clearly
  ctx.strokeStyle = p.name === 'latte' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(205, 214, 244, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(radius, h - 2.2);
  ctx.lineTo(w - radius, h - 2.2);
  ctx.stroke();

  return canvasToTexture(canvas);
}

function drawDeckPlaceholderCanvas(canvas, deck, totalCount, isActive, w, h, p) {
  if (deck.isScrabble) {
    drawScrabbleDockCanvas(canvas, deck, isActive, false, w, h, p);
    return;
  }
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(TEX_SCALE, 0, 0, TEX_SCALE, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const acc = accentColor(p, deck.accent);
  const radius = 11;

  // Recessed tabletop card slot
  roundedRectPath(ctx, 1.5, 1.5, w - 3, h - 3, radius);
  ctx.fillStyle = p.name === 'latte' ? 'rgba(188, 192, 204, 0.34)' : 'rgba(17, 17, 27, 0.44)';
  ctx.fill();

  // Crisp dashed placeholder border
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = isActive ? acc : p.surface1;
  ctx.globalAlpha = isActive ? 0.85 : 0.65;
  ctx.lineWidth = isActive ? 1.8 : 1.3;
  ctx.stroke();
  ctx.restore();

  // Subtle corner registration pips
  ctx.fillStyle = isActive ? acc : p.muted;
  ctx.globalAlpha = isActive ? 0.72 : 0.4;
  ctx.font = `600 9px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('◆', 9, 8);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('◆', w - 9, h - 8);
  ctx.globalAlpha = 1;

  // Centred deck label + dealt indicator
  ctx.font = `700 ${w < 96 ? 12.5 : 14}px ${FONT_SANS}`;
  ctx.fillStyle = isActive ? p.text : p.subtext;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(deck.label, w / 2, h * 0.45);

  const subStr = `${totalCount} dealt`;
  ctx.font = `600 ${w < 96 ? 9 : 10}px ${FONT_MONO}`;
  const pillW = Math.min(w - 18, ctx.measureText(subStr).width + 14);
  const pillH = 18;
  const pillX = w / 2 - pillW / 2;
  const pillY = h * 0.65 - pillH / 2;
  roundedRectPath(ctx, pillX, pillY, pillW, pillH, 9);
  ctx.fillStyle = p.name === 'latte' ? 'rgba(239, 241, 245, 0.75)' : 'rgba(30, 30, 46, 0.72)';
  ctx.fill();
  ctx.strokeStyle = isActive ? acc : p.surface1;
  ctx.globalAlpha = isActive ? 0.65 : 0.5;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = isActive ? acc : p.muted;
  ctx.fillText(subStr, w / 2, pillY + pillH / 2 + 0.5);

  ctx.restore();
}

function drawDeckTopCardCanvas(canvas, deck, isHighlighted, w, h, p) {
  if (deck.isScrabble) {
    drawScrabbleDockCanvas(canvas, deck, isHighlighted, true, w, h, p);
    return;
  }
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(TEX_SCALE, 0, 0, TEX_SCALE, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const acc = accentColor(p, deck.accent);
  const radius = 11;

  ctx.save();
  roundedRectPath(ctx, 1, 1, w - 2, h - 2, radius);
  ctx.fillStyle = isHighlighted ? p.base : p.mantle;
  ctx.fill();
  ctx.clip();

  // Balatro diagonal card-back diamond lattice
  ctx.strokeStyle = isHighlighted
    ? (p.name === 'latte' ? 'rgba(136, 57, 239, 0.13)' : 'rgba(203, 166, 247, 0.13)')
    : (p.name === 'latte' ? 'rgba(76, 79, 105, 0.07)' : 'rgba(205, 214, 244, 0.06)');
  ctx.lineWidth = 1;
  for (let x = -h; x < w + h; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Top Catppuccin aurora bar
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, acc);
  grad.addColorStop(0.65, p.blue);
  grad.addColorStop(1, p.teal);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, isHighlighted ? 4 : 3);

  // Ornate inner playing-card frame
  roundedRectPath(ctx, 6, 7.5, w - 12, h - 13.5, 7);
  ctx.strokeStyle = isHighlighted ? acc : p.surface1;
  ctx.globalAlpha = isHighlighted ? 0.55 : 0.72;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Subtle corner card pips
  ctx.fillStyle = acc;
  ctx.globalAlpha = 0.78;
  ctx.font = `600 9px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('◆', 10, 11);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('◆', w - 10, h - 10);
  ctx.globalAlpha = 1;

  // Deck title
  ctx.font = `700 ${w < 96 ? 13 : 14.5}px ${FONT_SANS}`;
  ctx.fillStyle = p.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(deck.label, w / 2, h * 0.44);

  // Pill backing for dynamic PIXI.Text live count
  const pillW = w < 96 ? 50 : 58;
  const pillH = 20;
  const pillX = w / 2 - pillW / 2;
  const pillY = h * 0.65 - pillH / 2;
  roundedRectPath(ctx, pillX, pillY, pillW, pillH, 10);
  ctx.fillStyle = isHighlighted ? acc : p.base;
  ctx.fill();
  if (!isHighlighted) {
    ctx.strokeStyle = p.surface1;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();

  // Outer crisp playing-card border
  roundedRectPath(ctx, 1, 1, w - 2, h - 2, radius);
  ctx.strokeStyle = isHighlighted ? acc : p.surface1;
  ctx.lineWidth = isHighlighted ? 2 : 1.5;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// PixiJS v8 Tabletop Initialization
// ---------------------------------------------------------------------------

async function initPixi() {
  if (!els.pixiRoot) {
    return false;
  }

  const p = palette();
  const app = new PIXI.Application();

  try {
    await app.init({
      preference: 'webgl',
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      width: window.innerWidth,
      height: window.innerHeight,
      background: p.crustHex,
      backgroundAlpha: 1,
    });
  } catch (_) {
    try {
      await app.init({
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        width: window.innerWidth,
        height: window.innerHeight,
        background: p.crustHex,
        backgroundAlpha: 1,
      });
    } catch (_) {
      return false;
    }
  }

  els.pixiRoot.textContent = '';
  els.pixiRoot.appendChild(app.canvas);
  state.app = app;

  // 1. Subtle Balatro Catppuccin swirling background shader
  const bgSprite = new PIXI.Sprite(PIXI.Texture.WHITE);
  bgSprite.width = window.innerWidth;
  bgSprite.height = window.innerHeight;
  bgSprite.tint = p.crustHex;

  try {
    const filter = PIXI.Filter.from({
      gl: {
        vertex: PIXI.defaultFilterVert,
        fragment: BALATRO_FRAG,
      },
      resources: {
        balatroUniforms: {
          uTime: { value: sharedSwirlPhase(isReducedMotion()), type: 'f32' },
          uResolution: { value: new Float32Array([window.innerWidth, window.innerHeight]), type: 'vec2<f32>' },
          uColorA: { value: new Float32Array(hexToRgb01(p.swirlA)), type: 'vec3<f32>' },
          uColorB: { value: new Float32Array(hexToRgb01(p.swirlB)), type: 'vec3<f32>' },
          uColorC: { value: new Float32Array(hexToRgb01(p.swirlC)), type: 'vec3<f32>' },
          uAccent: { value: new Float32Array(hexToRgb01(p.swirlAccent)), type: 'vec3<f32>' },
        },
      },
    });
    bgSprite.filterArea = new PIXI.Rectangle(0, 0, window.innerWidth, window.innerHeight);
    bgSprite.filters = [filter];
    state.bgFilter = filter;
  } catch (_) {
    state.bgFilter = null;
  }

  state.bgSprite = bgSprite;
  app.stage.addChild(bgSprite);

  // 2. Scroll-synced world container
  const world = new PIXI.Container();
  world.sortableChildren = true;
  app.stage.addChild(world);
  state.world = world;

  const decksLayer = new PIXI.Container();
  decksLayer.zIndex = 10;
  world.addChild(decksLayer);
  state.decksLayer = decksLayer;

  const cardsLayer = new PIXI.Container();
  cardsLayer.zIndex = 20;
  cardsLayer.sortableChildren = true;
  world.addChild(cardsLayer);
  state.cardsLayer = cardsLayer;

  const particlesLayer = new PIXI.Container();
  particlesLayer.zIndex = 30;
  world.addChild(particlesLayer);
  state.particlesLayer = particlesLayer;

  // Shared procedural textures
  state.shadowTex = buildSoftShadowTexture(CARD_W, CARD_H, CARD_RADIUS, 26);
  state.tileShadowTex = buildSoftShadowTexture(SCRABBLE_TEX_BASE, SCRABBLE_TEX_BASE, SCRABBLE_TILE_RADIUS, 12);
  state.cardBackTex = buildCardBackTexture(p);
  state.foilTexA = buildFoilTexture(CARD_W, CARD_H, CARD_RADIUS, false);
  state.foilTexB = buildFoilTexture(CARD_W, CARD_H, CARD_RADIUS, true);
  state.sparkleTex = buildSparkleTexture();

  app.ticker.add(onTick);
  return true;
}

function updateBackgroundTheme() {
  const p = palette();
  if (state.app && state.app.renderer && state.app.renderer.background) {
    state.app.renderer.background.color = p.crustHex;
  }
  if (state.bgSprite) {
    state.bgSprite.tint = p.crustHex;
  }
  if (state.bgFilter && state.bgFilter.resources && state.bgFilter.resources.balatroUniforms) {
    const u = state.bgFilter.resources.balatroUniforms.uniforms;
    u.uColorA.set(hexToRgb01(p.swirlA));
    u.uColorB.set(hexToRgb01(p.swirlB));
    u.uColorC.set(hexToRgb01(p.swirlC));
    u.uAccent.set(hexToRgb01(p.swirlAccent));
  }
}

function findDeckRecord(deckKey) {
  return state.deckRecords.find((d) => d.deck.key === deckKey) || null;
}

function effectiveDeckKey() {
  return state.pendingDeck || state.activeDeck;
}

function redrawDeckRecordTextures(drec, p) {
  const { deckW, deckH } = state.layout;
  const isSelected = effectiveDeckKey() === drec.deck.key;
  drawDeckPlaceholderCanvas(drec.placeholderCanvas, drec.deck, drec.totalCount, isSelected, deckW, deckH, p);
  drec.placeholderTex.source.update();
  drawDeckTopCardCanvas(drec.topCardCanvas, drec.deck, isSelected, deckW, deckH, p);
  drec.topCardTex.source.update();
  if (drec.countText) {
    drec.countText.style.fill = isSelected ? (p.name === 'latte' ? '#eff1f5' : '#11111b') : p.subtext;
  }
}

function syncDeckVisual(drec, p, dt, snap) {
  const maxLift = drec.deck.isScrabble ? 5 : DECK_STACK_MAX_LIFT;
  const maxSlices = drec.deck.isScrabble ? 3 : DECK_STACK_SLICES;
  const ratio = drec.totalCount > 0
    ? Math.max(0, Math.min(1, drec.remainingCount / drec.totalCount))
    : 0;
  const targetLift = drec.remainingCount > 0
    ? Math.max(1.5, ratio * maxLift)
    : 0;
  const targetStackScale = drec.remainingCount > 0
    ? (drec.deck.isScrabble ? 0.97 + 0.03 * ratio : 0.93 + 0.07 * ratio)
    : (drec.deck.isScrabble ? 0.97 : 0.93);

  if (snap) {
    drec.visualLift = targetLift;
    drec.stackScale = targetStackScale;
  } else {
    const step = Math.min(1, dt * 22);
    drec.visualLift += (targetLift - drec.visualLift) * step;
    drec.stackScale += (targetStackScale - drec.stackScale) * step;
  }

  const hasCards = drec.remainingCount > 0;
  const visibleSlices = drec.remainingCount > 1
    ? Math.max(1, Math.min(maxSlices, Math.ceil(((drec.remainingCount - 1) / Math.max(1, drec.totalCount - 1)) * maxSlices)))
    : 0;

  drec.stackGroup.visible = hasCards;
  for (let k = 0; k < drec.stackSlices.length; k += 1) {
    const sl = drec.stackSlices[k];
    const show = k < visibleSlices;
    sl.visible = show;
    if (show) {
      const frac = k / Math.max(1, visibleSlices);
      const liftY = -(frac * drec.visualLift);
      sl.position.set(0, liftY);
      const sliceScale = 0.93 + 0.07 * ((k + 1) / Math.max(1, maxSlices)) * ratio;
      sl.scale.set(sliceScale);
    }
  }

  drec.topCardGroup.visible = hasCards;
  if (hasCards) {
    const catchScale = drec.catchBump > 0 ? Math.sin(drec.catchBump * Math.PI) * 0.05 : 0;
    const recoilY = drec.recoil > 0 ? Math.sin(drec.recoil * Math.PI) * 3.5 : 0;
    drec.topCardGroup.position.set(0, -drec.visualLift + recoilY);
    drec.topCardGroup.scale.set(drec.stackScale + catchScale);

    const countStr = String(drec.remainingCount);
    if (drec.lastRenderedCount !== countStr && drec.countText) {
      drec.countText.text = countStr;
      drec.lastRenderedCount = countStr;
    }
  }

  if (drec.miniBoard) {
    if (hasCards) {
      drec.miniBoard.container.position.copyFrom(drec.topCardGroup.position);
      drec.miniBoard.container.scale.copyFrom(drec.topCardGroup.scale);
    } else {
      drec.miniBoard.container.position.set(0, 0);
      drec.miniBoard.container.scale.set(1);
    }
  }

  if (drec.shadowSprite) {
    drec.shadowSprite.alpha = hasCards ? p.shadowAlpha * 0.85 * (0.42 + 0.58 * ratio) : 0;
    drec.shadowSprite.y = 5 + drec.visualLift * 0.35;
  }
}

function refreshPixiForTheme() {
  const p = palette();
  updateBackgroundTheme();

  if (state.deckSliceTex) {
    state.deckSliceTex.destroy(true);
  }
  state.deckSliceTex = buildDeckSliceTexture(state.layout.deckW, state.layout.deckH, p);

  for (const drec of state.deckRecords) {
    for (const sl of drec.stackSlices) {
      sl.texture = state.deckSliceTex;
    }
    redrawDeckRecordTextures(drec, p);
    syncDeckVisual(drec, p, 0, true);
  }

  // Swap Scrabble tile sprites to fresh theme textures before releasing old cache entries.
  const oldScrabbleTextures = Array.from(state.scrabbleTexCache.values());
  state.scrabbleTexCache = new Map();
  for (const tile of state.scrabbleTiles) {
    if (!tile.destroyed) {
      tile.tileSprite.texture = getScrabbleTileTexture(tile.ch, p);
      tile.shadowSprite.alpha = p.shadowAlpha * 0.78;
    }
  }
  for (const tile of state.recallingScrabbleTiles) {
    if (!tile.destroyed) {
      tile.tileSprite.texture = getScrabbleTileTexture(tile.ch, p);
      tile.shadowSprite.alpha = p.shadowAlpha * 0.78;
    }
  }
  const aboutDeck = findDeckRecord('about');
  if (aboutDeck && aboutDeck.miniBoard) {
    for (const mini of aboutDeck.miniBoard.tiles) {
      mini.sprite.texture = getScrabbleTileTexture(mini.ch, p);
    }
  }
  for (const tex of oldScrabbleTextures) {
    tex.destroy(true);
  }

  const oldCardBackTex = state.cardBackTex;
  state.cardBackTex = buildCardBackTexture(p);

  for (const rec of state.cardRecords) {
    rec.shadowSprite.alpha = p.shadowAlpha;
    if (rec.showingBack && rec.cardMesh) {
      rec.cardMesh.texture = state.cardBackTex;
    }
    drawCardFaceToCanvas(rec.canvas, rec.deckKey, rec.item, p, null);
    rec.texture.source.update();
    const alreadyPaintedBlogIcon = rec.deckKey === 'blog' && Boolean(blogIconPath2D) && !rec.item.cover_url && !rec.item.logo_svg && !rec.item.logo_data_uri;
    if (!alreadyPaintedBlogIcon) {
      resolveCardArtwork(rec.deckKey, rec.item, p).then((art) => {
        if (rec.destroyed || state.theme !== p.name) {
          return;
        }
        drawCardFaceToCanvas(rec.canvas, rec.deckKey, rec.item, p, art);
        rec.texture.source.update();
      });
    }
  }
  if (oldCardBackTex) {
    oldCardBackTex.destroy(true);
  }
}

// ---------------------------------------------------------------------------
// Layout geometry (portrait 5:7 decks above floating cards, open tabletop)
// ---------------------------------------------------------------------------

function measureLayout() {
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const spacerRect = els.scrollSpacer ? els.scrollSpacer.getBoundingClientRect() : { top: 96 };
  const originY = Math.round(spacerRect.top + window.scrollY);

  const deckCount = DECKS.length;
  const narrow = viewportW < 640;
  const deckGap = narrow ? 8 : 24;
  const deckW = narrow
    ? Math.max(58, Math.min(90, Math.floor((viewportW - 24 - deckGap * (deckCount - 1)) / deckCount)))
    : 104;
  const deckH = Math.round(deckW * (CARD_H / CARD_W));

  const usableW = Math.min(1260, Math.max(260, viewportW - (narrow ? 24 : 56)));
  const cardGapX = narrow ? 16 : 26;
  const cardGapY = narrow ? 22 : 30;
  const cardScale = viewportW < 340 ? Math.max(0.84, (viewportW - 28) / CARD_W) : 1;
  const effW = CARD_W * cardScale;
  const effH = CARD_H * cardScale;
  const cols = Math.max(1, Math.min(5, Math.floor((usableW + cardGapX) / (effW + cardGapX))));

  state.layout = {
    originY,
    viewportW,
    viewportH,
    deckW,
    deckH,
    deckGap,
    cardScale,
    effW,
    effH,
    cardGapX,
    cardGapY,
    cols,
  };
}

function buildDecks(preserveCounts) {
  if (!state.decksLayer) {
    return;
  }

  const prevCounts = new Map();
  let prevMiniState = null;
  if (preserveCounts) {
    for (const old of state.deckRecords) {
      prevCounts.set(old.deck.key, old.remainingCount);
      if (old.miniBoard) {
        prevMiniState = { mode: old.miniBoard.mode, elapsed: old.miniBoard.elapsed };
      }
    }
  }

  for (const old of state.deckRecords) {
    old.container.destroy({ children: true });
    old.placeholderTex.destroy(true);
    old.topCardTex.destroy(true);
  }
  state.deckRecords = [];
  if (state.deckShadowTex) {
    state.deckShadowTex.destroy(true);
  }
  if (state.deckSliceTex) {
    state.deckSliceTex.destroy(true);
  }

  const p = palette();
  const { viewportW, originY, deckW, deckH, deckGap } = state.layout;
  state.deckShadowTex = buildSoftShadowTexture(deckW, deckH, 11, 16);
  state.deckSliceTex = buildDeckSliceTexture(deckW, deckH, p);

  const totalW = DECKS.length * deckW + (DECKS.length - 1) * deckGap;
  const startX = (viewportW - totalW) / 2;
  const centerY = originY + DECK_STACK_MAX_LIFT + 8 + deckH / 2;

  if (els.a11yDecks) {
    els.a11yDecks.textContent = '';
  }

  const selectedKey = effectiveDeckKey();

  DECKS.forEach((deck, idx) => {
    const totalCount = deckItems(deck.key).length;
    const isSelected = selectedKey === deck.key;
    const remainingCount = prevCounts.has(deck.key) ? prevCounts.get(deck.key) : totalCount;

    const { canvas: placeholderCanvas } = createCanvas(deckW, deckH);
    drawDeckPlaceholderCanvas(placeholderCanvas, deck, totalCount, isSelected, deckW, deckH, p);
    const placeholderTex = canvasToTexture(placeholderCanvas);

    const { canvas: topCardCanvas } = createCanvas(deckW, deckH);
    drawDeckTopCardCanvas(topCardCanvas, deck, isSelected, deckW, deckH, p);
    const topCardTex = canvasToTexture(topCardCanvas);

    const container = new PIXI.Container();
    const homeX = startX + idx * (deckW + deckGap) + deckW / 2;
    const homeY = centerY;
    container.position.set(homeX, homeY);

    // 1. Recessed dashed placeholder mat always sits at deck origin
    const placeholderSprite = new PIXI.Sprite(placeholderTex);
    placeholderSprite.anchor.set(0.5);
    placeholderSprite.width = deckW;
    placeholderSprite.height = deckH;
    container.addChild(placeholderSprite);

    // 2. Dynamic drop shadow underneath physical stack
    const shadowSprite = new PIXI.Sprite(state.deckShadowTex);
    shadowSprite.anchor.set(0.5);
    shadowSprite.position.set(0, 6);
    shadowSprite.alpha = p.shadowAlpha * 0.85;
    container.addChild(shadowSprite);

    // 3. Layered card-edge stack group (thins card-by-card as deck deals out)
    const stackGroup = new PIXI.Container();
    const stackSlices = [];
    for (let s = 0; s < DECK_STACK_SLICES; s += 1) {
      const sl = new PIXI.Sprite(state.deckSliceTex);
      sl.anchor.set(0.5);
      sl.width = deckW;
      sl.height = deckH;
      stackGroup.addChild(sl);
      stackSlices.push(sl);
    }
    container.addChild(stackGroup);

    // 4. Top card-back sprite + live card counter
    const topCardGroup = new PIXI.Container();
    const topCardSprite = new PIXI.Sprite(topCardTex);
    topCardSprite.anchor.set(0.5);
    topCardSprite.width = deckW;
    topCardSprite.height = deckH;
    topCardGroup.addChild(topCardSprite);

    let countText = null;
    if (!deck.isScrabble) {
      countText = new PIXI.Text({
        text: String(remainingCount),
        style: {
          fontFamily: FONT_MONO,
          fontSize: deckW < 96 ? 10 : 11,
          fontWeight: '600',
          fill: isSelected ? (p.name === 'latte' ? '#eff1f5' : '#11111b') : p.subtext,
        },
      });
      countText.anchor.set(0.5);
      countText.position.set(0, Math.round(deckH * 0.15) + 0.5);
      countText.resolution = Math.min(window.devicePixelRatio || 1, 2);
      topCardGroup.addChild(countText);
    }
    container.addChild(topCardGroup);

    let miniBoard = null;
    if (deck.isScrabble) {
      const miniTilesContainer = new PIXI.Container();
      container.addChild(miniTilesContainer);
      miniBoard = {
        container: miniTilesContainer,
        mode: 'shown',
        elapsed: 0,
        tiles: [],
      };
    }

    state.decksLayer.addChild(container);

    const btnLabel = deck.isScrabble
      ? `${deck.label} Scrabble board`
      : `${deck.label} deck (${totalCount} ${totalCount === 1 ? 'card' : 'cards'})`;
    const btn = el('button', 'a11y-deck-btn', btnLabel);
    btn.type = 'button';
    btn.dataset.deck = deck.key;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.setAttribute('aria-label', btnLabel);
    btn.style.left = `${Math.round(homeX - deckW / 2)}px`;
    btn.style.top = `${Math.round(homeY - originY - deckH / 2 - DECK_STACK_MAX_LIFT / 2)}px`;
    btn.style.width = `${Math.round(deckW)}px`;
    btn.style.height = `${Math.round(deckH + DECK_STACK_MAX_LIFT / 2)}px`;

    btn.addEventListener('pointerenter', () => {
      state.hoveredDeckKey = deck.key;
    });
    btn.addEventListener('pointerleave', () => {
      if (state.hoveredDeckKey === deck.key) {
        state.hoveredDeckKey = null;
      }
    });
    btn.addEventListener('focus', () => {
      state.hoveredDeckKey = deck.key;
    });
    btn.addEventListener('blur', () => {
      if (state.hoveredDeckKey === deck.key) {
        state.hoveredDeckKey = null;
      }
    });
    btn.addEventListener('click', () => {
      switchDeck(deck.key);
    });
    if (els.a11yDecks) {
      els.a11yDecks.appendChild(btn);
    }

    const drec = {
      deck,
      totalCount,
      remainingCount,
      lastRenderedCount: String(remainingCount),
      visualLift: 0,
      stackScale: 1,
      placeholderCanvas,
      placeholderTex,
      placeholderSprite,
      topCardCanvas,
      topCardTex,
      topCardGroup,
      topCardSprite,
      countText,
      miniBoard,
      stackGroup,
      stackSlices,
      container,
      shadowSprite,
      btn,
      homeX,
      homeY,
      scale: 1,
      pressBounce: 0,
      recoil: 0,
      catchBump: 0,
      rot: (idx - (DECKS.length - 1) / 2) * 0.018,
    };
    if (drec.miniBoard) {
      const reduced = isReducedMotion();
      if (!preserveCounts || !prevMiniState) {
        rebuildMiniBoardSprites(drec, p, 'shown');
      } else if (reduced) {
        const show = prevMiniState.mode === 'shown' || prevMiniState.mode === 'populating';
        rebuildMiniBoardSprites(drec, p, show ? 'shown' : 'hidden');
      } else if (prevMiniState.mode === 'emptying') {
        rebuildMiniBoardSprites(drec, p, 'shown');
        startMiniBoardEmpty(drec, false);
        drec.miniBoard.elapsed = prevMiniState.elapsed;
        updateMiniBoard(drec, 0, false);
      } else if (prevMiniState.mode === 'populating') {
        rebuildMiniBoardSprites(drec, p, 'hidden');
        configureMiniBoardPopulateTimings(drec.miniBoard);
        drec.miniBoard.elapsed = prevMiniState.elapsed;
        updateMiniBoard(drec, 0, false);
      } else {
        rebuildMiniBoardSprites(drec, p, prevMiniState.mode === 'hidden' ? 'hidden' : 'shown');
      }
    }
    syncDeckVisual(drec, p, 0, true);
    state.deckRecords.push(drec);
  });
}

function projectCardCorners(rotX, rotY) {
  const hw = CARD_W / 2 + CARD_PAD;
  const hh = CARD_H / 2 + CARD_PAD;
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const d = TILT_PERSPECTIVE_D;

  const raw = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  const out = new Array(8);
  for (let i = 0; i < 4; i += 1) {
    const x0 = raw[i][0];
    const y0 = raw[i][1];
    const x1 = x0 * cosY;
    const z1 = -x0 * sinY;
    const y2 = y0 * cosX - z1 * sinX;
    const z2 = y0 * sinX + z1 * cosX;
    const scale = d / (d - z2);
    out[i * 2] = x1 * scale;
    out[i * 2 + 1] = y2 * scale;
  }
  return out;
}

function applyCardPerspective(rec, rotX, rotY) {
  const isFlat = rotX === 0 && rotY === 0;
  const c = isFlat ? FLAT_CARD_CORNERS : projectCardCorners(rotX, rotY);
  rec.cardMesh.setCorners(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]);
  rec.foilMeshA.setCorners(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]);
  rec.foilMeshB.setCorners(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]);
}

function computeCardSlots(count) {
  const { viewportW, originY, deckH, effW, effH, cardGapX, cardGapY, cols } = state.layout;
  const effCols = Math.max(1, Math.min(cols, count));
  const rows = Math.ceil(count / effCols);
  const dockBottomRel = DECK_STACK_MAX_LIFT + 8 + deckH;
  let cardsTopY = originY + dockBottomRel + 30;

  if (state.blogMode === 'list' && els.blogSpaHeader && !els.blogSpaHeader.hidden) {
    const headerTopRel = dockBottomRel + 22;
    els.blogSpaHeader.style.top = `${headerTopRel}px`;
    const headerH = els.blogSpaHeader.offsetHeight || 38;
    cardsTopY = originY + headerTopRel + headerH + 22;
  }

  const slots = [];
  let maxBottom = cardsTopY + 180;

  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / effCols);
    const col = i % effCols;
    const itemsInRow = row === rows - 1 ? count - row * effCols : effCols;
    const rowWidth = itemsInRow * effW + Math.max(0, itemsInRow - 1) * cardGapX;
    const startX = (viewportW - rowWidth) / 2;

    // Gentle playing-card fan arc across each row
    const normCol = itemsInRow > 1 ? (col / (itemsInRow - 1)) * 2 - 1 : 0;
    const arcY = normCol * normCol * 10 + seeded(i + 3) * 4;
    const baseRot = (normCol * 1.35 + seeded(i + 17) * 0.85) * (Math.PI / 180);

    const cx = startX + col * (effW + cardGapX) + effW / 2;
    const cy = cardsTopY + row * (effH + cardGapY) + effH / 2 + arcY;
    slots.push({ x: cx, y: cy, baseRot });

    const bottom = cy + effH / 2;
    if (bottom > maxBottom) {
      maxBottom = bottom;
    }
  }

  let spacerHeight = Math.max(460, Math.ceil(maxBottom - originY + 42));
  if (state.blogMode === 'list' && els.blogSpaPagination && !els.blogSpaPagination.hidden) {
    const pagTopRel = Math.ceil(maxBottom - originY + 26);
    els.blogSpaPagination.style.top = `${pagTopRel}px`;
    const pagH = els.blogSpaPagination.offsetHeight || 42;
    spacerHeight = Math.max(460, pagTopRel + pagH + 40);
  }
  if (els.scrollSpacer) {
    els.scrollSpacer.style.height = `${spacerHeight}px`;
  }
  return slots;
}

function cancelLinkCardOpen(rec) {
  if (rec && rec.openTimer !== null && rec.openTimer !== undefined) {
    window.clearTimeout(rec.openTimer);
    rec.openTimer = null;
  }
}

function destroyCardRecord(rec) {
  if (!rec) {
    return;
  }
  cancelLinkCardOpen(rec);
  if (rec.destroyed) {
    return;
  }
  rec.destroyed = true;
  if (rec.cardMesh && rec.texture) {
    rec.cardMesh.texture = rec.texture;
  }
  rec.container.destroy({ children: true });
  rec.texture.destroy(true);
}

function destroyScrabbleTile(tile) {
  if (!tile || tile.destroyed) {
    return;
  }
  tile.destroyed = true;
  // Shared cached letter textures remain alive in state.scrabbleTexCache.
  tile.container.destroy({ children: true });
}

function flushRecallingCards() {
  for (const rec of state.recallingCards) {
    const homeDeck = findDeckRecord(rec.homeDeckKey || rec.deckKey);
    if (homeDeck) {
      homeDeck.remainingCount = Math.min(homeDeck.totalCount, homeDeck.remainingCount + 1);
    }
    destroyCardRecord(rec);
  }
  state.recallingCards = [];

  const hadRecallingScrabble = state.recallingScrabbleTiles.length > 0;
  for (const tile of state.recallingScrabbleTiles) {
    const aboutDeck = findDeckRecord('about');
    if (aboutDeck) {
      aboutDeck.remainingCount = Math.min(aboutDeck.totalCount, aboutDeck.remainingCount + 1);
    }
    destroyScrabbleTile(tile);
  }
  state.recallingScrabbleTiles = [];
  if (hadRecallingScrabble) {
    const aboutDeck = findDeckRecord('about');
    if (aboutDeck && aboutDeck.miniBoard && aboutDeck.miniBoard.mode === 'populating') {
      snapMiniBoard(aboutDeck, true);
    }
  }
}

function computeScrabbleSlots() {
  const { viewportW, viewportH, originY, deckH, cardScale } = state.layout;
  const narrow = viewportW < 640;
  const sidePad = narrow ? 14 : 44;
  const availW = Math.max(240, viewportW - sidePad * 2);
  const stageTopY = originY + DECK_STACK_MAX_LIFT + 8 + deckH + (narrow ? 20 : 28);
  const footerReserve = 88;

  const bioScale = cardScale || 1;
  const bioH = CARD_H * bioScale;
  const bioCenterY = stageTopY + bioH / 2 + 4;
  const bioBottomY = bioCenterY + bioH / 2;
  const tilesTopMinY = bioBottomY + (narrow ? 24 : 30);
  const availTilesH = Math.max(150, viewportH - tilesTopMinY - footerReserve);

  const lines = viewportW < 680 ? ABOUT_LINES_NARROW : ABOUT_LINES;
  const tileGapFrac = 0.11;
  const wordGapFrac = 1.0;
  const rowGapFrac = 0.52;

  let maxLineUnits = 1;
  for (const line of lines) {
    let chars = 0;
    let spaces = 0;
    let prevNonSpace = false;
    let intraGaps = 0;
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === ' ') {
        spaces += 1;
        prevNonSpace = false;
      } else {
        if (prevNonSpace) {
          intraGaps += 1;
        }
        chars += 1;
        prevNonSpace = true;
      }
    }
    const units = chars + intraGaps * tileGapFrac + spaces * wordGapFrac;
    if (units > maxLineUnits) {
      maxLineUnits = units;
    }
  }

  const totalRowUnits = lines.length + (lines.length - 1) * rowGapFrac;
  const tileSize = Math.max(
    14,
    Math.min(44, Math.floor(Math.min(availW / maxLineUnits, Math.max(110, availTilesH - 12) / totalRowUnits))),
  );
  state.layout.tileSize = tileSize;

  const tileGap = Math.max(1.5, tileSize * tileGapFrac);
  const wordGap = Math.max(12, tileSize * wordGapFrac);
  const rowGap = Math.max(9, tileSize * rowGapFrac);

  const totalBlockH = lines.length * tileSize + (lines.length - 1) * rowGap;
  const blockTopY = tilesTopMinY + Math.max(0, Math.round((availTilesH - totalBlockH) * 0.25));

  const slots = [];
  let tileIdx = 0;

  for (let row = 0; row < lines.length; row += 1) {
    const line = lines[row];
    // Measure exact row width
    let lineW = 0;
    let prevWasTile = false;
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === ' ') {
        lineW += wordGap;
        prevWasTile = false;
      } else {
        if (prevWasTile) {
          lineW += tileGap;
        }
        lineW += tileSize;
        prevWasTile = true;
      }
    }

    let cursorX = (viewportW - lineW) / 2;
    const cy = blockTopY + row * (tileSize + rowGap) + tileSize / 2;
    prevWasTile = false;

    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === ' ') {
        cursorX += wordGap;
        prevWasTile = false;
        continue;
      }
      if (prevWasTile) {
        cursorX += tileGap;
      }
      const cx = cursorX + tileSize / 2;
      const baseRot = seeded(tileIdx * 7 + 19) * 1.45 * (Math.PI / 180);
      slots.push({ x: cx, y: cy, baseRot, ch: line[i], row });
      cursorX += tileSize;
      prevWasTile = true;
      tileIdx += 1;
    }
  }

  const minViewportSpacer = Math.max(420, viewportH - originY - 76);
  const contentSpacer = Math.ceil(blockTopY + totalBlockH - originY + 54);
  if (els.scrollSpacer) {
    els.scrollSpacer.style.height = `${Math.max(minViewportSpacer, contentSpacer)}px`;
  }

  return {
    slots,
    tileSize,
    bioSlot: {
      x: viewportW / 2,
      y: bioCenterY,
      baseRot: 0,
    },
  };
}

function recallScrabbleTiles() {
  const reduced = isReducedMotion();
  const hadTiles = state.scrabbleTiles.length > 0;
  const aboutDeck = findDeckRecord('about');
  state.hoveredTileIdx = -1;
  if (reduced) {
    for (const tile of state.scrabbleTiles) {
      destroyScrabbleTile(tile);
    }
    state.scrabbleTiles = [];
    for (const tile of state.recallingScrabbleTiles) {
      destroyScrabbleTile(tile);
    }
    state.recallingScrabbleTiles = [];
    if (hadTiles && aboutDeck) {
      startMiniBoardPopulate(aboutDeck, true);
    }
    return false;
  }

  const launched = [];
  const tx = aboutDeck ? aboutDeck.homeX : state.layout.viewportW / 2;
  const ty = aboutDeck ? aboutDeck.homeY : state.layout.originY + 90;

  for (const tile of state.scrabbleTiles) {
    if (!tile.launched) {
      destroyScrabbleTile(tile);
      continue;
    }
    launched.push({
      tile,
      dist: Math.hypot(tile.x - tx, tile.y - ty),
    });
  }
  launched.sort((a, b) => a.dist - b.dist || a.tile.index - b.tile.index);

  for (let queued = 0; queued < launched.length; queued += 1) {
    const { tile } = launched[queued];
    const dx = tx - tile.x;
    const leanDir = dx === 0 ? (queued % 2 === 0 ? -1 : 1) : (dx > 0 ? 1 : -1);
    const spinDeg = 18 + Math.abs(seeded(tile.index + 23)) * 18;

    tile.recalling = true;
    tile.recallFromX = tile.x;
    tile.recallFromY = tile.y;
    tile.recallFromRot = tile.rot;
    tile.recallFromScale = tile.scale;
    tile.recallDelay = queued * SCRABBLE_RECALL_STAGGER_SEC;
    tile.recallElapsed = 0;
    tile.recallDur = SCRABBLE_RECALL_FLIGHT_SEC;
    tile.recallSpin = leanDir * spinDeg * (Math.PI / 180);
    tile.recallArcX = leanDir * (12 + Math.abs(seeded(tile.index + 31)) * 18);
    tile.container.zIndex = 140 + (launched.length - queued);
    state.recallingScrabbleTiles.push(tile);
  }

  state.scrabbleTiles = [];
  if (hadTiles && aboutDeck) {
    startMiniBoardPopulate(aboutDeck, false);
  }
  if (launched.length > 0) {
    state.chainDelay = CHAIN_PAUSE_SEC;
  }
  return launched.length > 0;
}

function buildBioHeroItem() {
  const profile = (state.data && state.data.profile) || {};
  return {
    id: 'about-bio',
    name: profile.name || 'Martin Wimpress',
    title: profile.name || 'Martin Wimpress',
    handle: profile.handle || 'flexiondotorg',
    category: 'About',
    accent: 'rosewater',
    cover_url: '/avatar.png',
    isAvatar: true,
    url: profile.github_url || 'https://github.com/flexiondotorg',
  };
}

function dealScrabbleAbout() {
  if (!state.cardsLayer) {
    return;
  }

  for (const old of state.cardRecords) {
    destroyCardRecord(old);
  }
  state.cardRecords = [];
  for (const oldTile of state.scrabbleTiles) {
    destroyScrabbleTile(oldTile);
  }
  state.scrabbleTiles = [];
  state.hoveredCardId = null;
  state.hoveredTileIdx = -1;
  state.focusedCardId = null;

  const p = palette();
  const reduced = isReducedMotion();
  const { slots, tileSize, bioSlot } = computeScrabbleSlots();
  const tileScale = tileSize / SCRABBLE_TEX_BASE;
  const miniScale = Math.max(0.14, (state.layout.deckW * 0.14) / SCRABBLE_TEX_BASE);
  const aboutDeck = findDeckRecord('about');

  for (const drec of state.deckRecords) {
    if (drec.deck.key === 'about') {
      drec.remainingCount = reduced ? 0 : slots.length + 1;
    } else {
      drec.remainingCount = drec.totalCount;
    }
    redrawDeckRecordTextures(drec, p);
    syncDeckVisual(drec, p, 0, true);
  }

  if (aboutDeck) {
    startMiniBoardEmpty(aboutDeck, reduced);
  }

  if (els.a11yCards) {
    els.a11yCards.textContent = '';
    els.a11yCards.setAttribute('aria-label', 'About Martin Wimpress');
    const srNote = el('p', 'sr-only', ABOUT_SR_TEXT);
    els.a11yCards.appendChild(srNote);
  }

  const originX = aboutDeck ? aboutDeck.homeX : state.layout.viewportW / 2;
  const originY = aboutDeck ? aboutDeck.homeY - aboutDeck.visualLift : state.layout.originY + 90;
  const originRot = aboutDeck ? aboutDeck.rot : 0;

  // Deal the single interactive Bio hero card above the Scrabble word tiles
  const bioItem = buildBioHeroItem();
  const bioCardId = 'about-bio';
  const cardScale = state.layout.cardScale || 1;
  const deckScale = Math.max(0.32, (state.layout.deckW / CARD_W) * cardScale);
  const effW = CARD_W * cardScale;
  const effH = CARD_H * cardScale;

  const { canvas: bioCanvas } = createCanvas(CARD_TEX_W, CARD_TEX_H);
  drawCardFaceToCanvas(bioCanvas, 'about', bioItem, p, null);
  const bioTexture = canvasToTexture(bioCanvas);

  const bioContainer = new PIXI.Container();
  bioContainer.zIndex = reduced ? 24 : 130;

  const bioShadow = new PIXI.Sprite(state.shadowTex);
  bioShadow.anchor.set(0.5);
  bioShadow.position.set(0, 10);
  bioShadow.alpha = p.shadowAlpha;
  bioContainer.addChild(bioShadow);

  const hw = CARD_W / 2 + CARD_PAD;
  const hh = CARD_H / 2 + CARD_PAD;

  const bioMesh = new PIXI.PerspectiveMesh({
    texture: bioTexture,
    verticesX: 12,
    verticesY: 16,
    x0: -hw,
    y0: -hh,
    x1: hw,
    y1: -hh,
    x2: hw,
    y2: hh,
    x3: -hw,
    y3: hh,
  });
  bioContainer.addChild(bioMesh);

  const bioFoilA = new PIXI.PerspectiveMesh({
    texture: state.foilTexA,
    verticesX: 8,
    verticesY: 10,
    x0: -hw,
    y0: -hh,
    x1: hw,
    y1: -hh,
    x2: hw,
    y2: hh,
    x3: -hw,
    y3: hh,
  });
  bioFoilA.alpha = 0;
  bioFoilA.blendMode = 'screen';
  bioContainer.addChild(bioFoilA);

  const bioFoilB = new PIXI.PerspectiveMesh({
    texture: state.foilTexB,
    verticesX: 8,
    verticesY: 10,
    x0: -hw,
    y0: -hh,
    x1: hw,
    y1: -hh,
    x2: hw,
    y2: hh,
    x3: -hw,
    y3: hh,
  });
  bioFoilB.alpha = 0;
  bioFoilB.blendMode = 'screen';
  bioContainer.addChild(bioFoilB);

  const bioRec = {
    id: bioCardId,
    deckKey: 'about',
    homeDeckKey: 'about',
    isBioHero: true,
    item: bioItem,
    index: 0,
    accent: p.rosewater || p.peach || p.mauve,
    canvas: bioCanvas,
    texture: bioTexture,
    container: bioContainer,
    shadowSprite: bioShadow,
    cardMesh: bioMesh,
    foilMeshA: bioFoilA,
    foilMeshB: bioFoilB,
    btn: null,
    destroyed: false,

    homeX: bioSlot.x,
    homeY: bioSlot.y,
    baseRot: 0,

    x: reduced ? bioSlot.x : originX,
    y: reduced ? bioSlot.y : originY,
    vx: 0,
    vy: 0,
    rot: reduced ? 0 : originRot,
    vRot: 0,
    scaleX: reduced ? cardScale : deckScale,
    scaleY: reduced ? cardScale : deckScale,
    tiltX: 0,
    tiltY: 0,
    isTilted: false,

    dealOrder: 0,
    dealDelay: 0,
    launched: reduced,
    dealt: reduced,
    sparkled: reduced,
    pickedUp: false,

    phaseX: 0.7,
    phaseY: 1.4,
    phaseRot: 0.9,
    freqX: 0.65,
    freqY: 0.8,
  };

  bioContainer.position.set(bioRec.x, bioRec.y);
  bioContainer.rotation = bioRec.rot;
  bioContainer.scale.set(bioRec.scaleX, bioRec.scaleY);
  bioContainer.visible = reduced;
  state.cardsLayer.addChild(bioContainer);

  const bioLabel = 'Martin Wimpress bio card. Click to read bio and how to explore the site.';
  const bioBtn = el('button', 'a11y-card-btn', bioLabel);
  bioBtn.type = 'button';
  bioBtn.dataset.cardId = bioCardId;
  bioBtn.setAttribute('aria-label', bioLabel);
  bioBtn.style.left = `${Math.round(bioSlot.x - effW / 2)}px`;
  bioBtn.style.top = `${Math.round(bioSlot.y - state.layout.originY - effH / 2)}px`;
  bioBtn.style.width = `${Math.round(effW)}px`;
  bioBtn.style.height = `${Math.round(effH)}px`;

  bioBtn.addEventListener('pointerenter', () => {
    const changed = state.hoveredCardId !== bioCardId;
    state.hoveredCardId = bioCardId;
    if (
      changed
      && bioRec.dealt
      && !bioRec.pickedUp
      && !bioRec.recalling
      && !state.modalOpen
      && state.modalPhase === 'closed'
      && performance.now() >= state.suppressHoverSfxUntil
    ) {
      tabletopSfx.playCardHover(bioRec.homeX);
    }
  });
  bioBtn.addEventListener('pointerleave', (ev) => {
    const wasHovered = state.hoveredCardId === bioCardId;
    if (wasHovered) {
      state.hoveredCardId = null;
    }
    if (
      wasHovered
      && !state.modalOpen
      && state.modalPhase === 'closed'
      && performance.now() >= state.suppressHoverSfxUntil
      && bioRec.dealt
      && !bioRec.pickedUp
      && !bioRec.recalling
      && !bioRec.flipActive
      && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.a11y-card-btn'))
    ) {
      tabletopSfx.scheduleCardUnhover(
        bioRec.x,
        () => !state.modalOpen
          && state.modalPhase === 'closed'
          && !state.hoveredCardId
          && performance.now() >= state.suppressHoverSfxUntil
      );
    }
  });
  bioBtn.addEventListener('focus', () => {
    try {
      if (bioBtn.matches(':focus-visible')) {
        state.focusedCardId = bioCardId;
      }
    } catch (_) {
      state.focusedCardId = bioCardId;
    }
  });
  bioBtn.addEventListener('blur', () => {
    if (state.focusedCardId === bioCardId) {
      state.focusedCardId = null;
    }
  });
  bioBtn.addEventListener('click', (ev) => {
    const byKeyboard = ev.detail === 0;
    triggerCardOpen(bioRec, bioBtn, byKeyboard);
  });

  if (els.a11yCards) {
    els.a11yCards.appendChild(bioBtn);
  }
  bioRec.btn = bioBtn;
  state.cardRecords.push(bioRec);

  resolveCardArtwork('about', bioItem, p).then((art) => {
    if (bioRec.destroyed || state.theme !== p.name) {
      return;
    }
    drawCardFaceToCanvas(bioRec.canvas, 'about', bioItem, p, art);
    bioRec.texture.source.update();
  });

  slots.forEach((slot, idx) => {
    const tex = getScrabbleTileTexture(slot.ch, p);
    const container = new PIXI.Container();
    container.zIndex = reduced ? 20 + idx : 120 + idx;

    const shadowSprite = new PIXI.Sprite(state.tileShadowTex);
    shadowSprite.anchor.set(0.5);
    shadowSprite.position.set(0, 5);
    shadowSprite.alpha = p.shadowAlpha * 0.78;
    container.addChild(shadowSprite);

    const tileSprite = new PIXI.Sprite(tex);
    tileSprite.anchor.set(0.5);
    container.addChild(tileSprite);

    const tile = {
      index: idx,
      ch: slot.ch,
      row: slot.row,
      container,
      shadowSprite,
      tileSprite,
      destroyed: false,

      homeX: slot.x,
      homeY: slot.y,
      baseRot: slot.baseRot,

      x: reduced ? slot.x : originX,
      y: reduced ? slot.y : originY,
      vx: 0,
      vy: 0,
      rot: reduced ? slot.baseRot : originRot,
      vRot: 0,
      scale: reduced ? tileScale : miniScale,

      dealDelay: reduced ? 0 : idx * SCRABBLE_DEAL_STAGGER_SEC,
      launched: reduced,
      dealt: reduced,
      landSfxPlayed: reduced,
      sparkled: reduced,

      phaseY: idx * 0.42 + slot.row * 1.15,
      phaseRot: idx * 0.57 + slot.row * 0.85,
      freqY: 1.35 + (idx % 5) * 0.08,
      freqRot: 1.05 + (idx % 4) * 0.09,
    };

    container.position.set(tile.x, tile.y);
    container.rotation = tile.rot;
    container.scale.set(tile.scale);
    container.visible = reduced;
    state.cardsLayer.addChild(container);
    state.scrabbleTiles.push(tile);
  });
}

function recallCurrentCards() {
  tabletopSfx.cancelPendingCardUnhover();
  const reduced = isReducedMotion();
  if (els.a11yCards) {
    els.a11yCards.textContent = '';
  }

  if (reduced) {
    for (const rec of state.cardRecords) {
      destroyCardRecord(rec);
    }
    state.cardRecords = [];
    recallScrabbleTiles();
    flushRecallingCards();
    for (const drec of state.deckRecords) {
      drec.remainingCount = drec.totalCount;
    }
    state.hoveredCardId = null;
    state.focusedCardId = null;
    return false;
  }

  const recalledTiles = recallScrabbleTiles();

  // Reclaim nearest cards first so front rows clear a clean path for rows behind them.
  const launched = [];
  for (const rec of state.cardRecords) {
    if (!rec.launched) {
      // Never left its home deck; discard immediately and keep it counted in the stack.
      destroyCardRecord(rec);
      continue;
    }
    const homeDeck = findDeckRecord(rec.deckKey);
    const tx = homeDeck ? homeDeck.homeX : state.layout.viewportW / 2;
    const ty = homeDeck ? homeDeck.homeY : state.layout.originY + 90;
    launched.push({
      rec,
      dist: Math.hypot(rec.x - tx, rec.y - ty),
    });
  }
  launched.sort((a, b) => a.dist - b.dist || a.rec.index - b.rec.index);

  for (let queued = 0; queued < launched.length; queued += 1) {
    const { rec } = launched[queued];
    const homeDeck = findDeckRecord(rec.deckKey);
    const targetX = homeDeck ? homeDeck.homeX : state.layout.viewportW / 2;
    const dx = targetX - rec.x;
    const leanDir = dx === 0 ? (queued % 2 === 0 ? -1 : 1) : (dx > 0 ? 1 : -1);
    const bankDeg = 22 + Math.abs(seeded(rec.index + 13)) * 13;

    cancelLinkCardOpen(rec);
    rec.recalling = true;
    rec.homeDeckKey = rec.deckKey;
    rec.recallFromX = rec.x;
    rec.recallFromY = rec.y;
    rec.recallFromRot = rec.rot;
    rec.recallFromScaleX = rec.scaleX;
    rec.recallFromScaleY = rec.scaleY;
    rec.recallDelay = queued * RECALL_STAGGER_SEC;
    rec.recallElapsed = 0;
    rec.recallDur = RECALL_FLIGHT_SEC;
    rec.recallSpin = leanDir * bankDeg * (Math.PI / 180);
    rec.recallArcX = leanDir * (18 + Math.abs(seeded(rec.index + 19)) * 24);
    rec.foilMeshA.alpha = 0;
    rec.foilMeshB.alpha = 0;
    rec.flipActive = false;
    rec.flipElapsed = 0;
    if (rec.showingBack) {
      rec.showingBack = false;
      rec.cardMesh.texture = rec.texture;
    }
    rec.shadowSprite.scale.set(1, 1);
    rec.tiltX = 0;
    rec.tiltY = 0;
    if (rec.isTilted) {
      applyCardPerspective(rec, 0, 0);
      rec.isTilted = false;
    }
    rec.container.zIndex = 140 + (launched.length - queued);
    state.recallingCards.push(rec);
  }

  state.cardRecords = [];
  state.hoveredCardId = null;
  state.focusedCardId = null;
  if (launched.length > 0 || recalledTiles) {
    state.chainDelay = CHAIN_PAUSE_SEC;
  }
  return launched.length > 0 || recalledTiles;
}

function spawnDealSparkles(x, y, accentHex) {
  if (!state.particlesLayer || !state.sparkleTex || isReducedMotion()) {
    return;
  }
  const color = hexToNumber(accentHex);
  const count = 5;
  for (let i = 0; i < count; i += 1) {
    const sp = new PIXI.Sprite(state.sparkleTex);
    sp.anchor.set(0.5);
    sp.tint = color;
    const angle = (Math.PI * 2 * i) / count + seeded(x + i) * 0.6;
    const dist = 54 + Math.abs(seeded(y + i * 3)) * 52;
    sp.position.set(x + Math.cos(angle) * dist * 0.7, y + Math.sin(angle) * dist * 0.9);
    sp.scale.set(0.55 + Math.abs(seeded(i + 7)) * 0.5);
    sp.alpha = 0.95;
    state.particlesLayer.addChild(sp);

    state.particles.push({
      sprite: sp,
      vx: Math.cos(angle) * (48 + Math.abs(seeded(i + 19)) * 42),
      vy: Math.sin(angle) * (48 + Math.abs(seeded(i + 29)) * 42) - 18,
      vRot: (i % 2 === 0 ? 1 : -1) * 3.8,
      life: 0.44,
      maxLife: 0.44,
    });
  }
}

function spawnDeckArrivalSparkles(x, y, accentHex) {
  if (!state.particlesLayer || !state.sparkleTex || isReducedMotion()) {
    return;
  }
  const color = hexToNumber(accentHex);
  const count = 4;
  for (let i = 0; i < count; i += 1) {
    const sp = new PIXI.Sprite(state.sparkleTex);
    sp.anchor.set(0.5);
    sp.tint = color;
    const angle = (Math.PI * 2 * i) / count + seeded(x + y + i * 5) * 0.9;
    const dist = 24 + Math.abs(seeded(y + i * 7)) * 28;
    sp.position.set(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist * 1.15);
    sp.scale.set(0.5 + Math.abs(seeded(i + 11)) * 0.45);
    sp.alpha = 0.95;
    state.particlesLayer.addChild(sp);

    state.particles.push({
      sprite: sp,
      vx: Math.cos(angle) * (55 + Math.abs(seeded(i + 13)) * 45),
      vy: Math.sin(angle) * (55 + Math.abs(seeded(i + 17)) * 45) - 24,
      vRot: (i % 2 === 0 ? 1 : -1) * 4.6,
      life: 0.34,
      maxLife: 0.34,
    });
  }
}

function dealDeck(deckKey) {
  if (!state.cardsLayer) {
    return;
  }

  if (deckKey === 'about') {
    dealScrabbleAbout();
    return;
  }

  for (const old of state.cardRecords) {
    destroyCardRecord(old);
  }
  state.cardRecords = [];
  for (const oldTile of state.scrabbleTiles) {
    destroyScrabbleTile(oldTile);
  }
  state.scrabbleTiles = [];
  state.hoveredCardId = null;
  state.hoveredTileIdx = -1;
  state.focusedCardId = null;

  const items = deckItems(deckKey);
  const p = palette();
  const reduced = isReducedMotion();
  const { originY, cardScale, effW, effH, deckW } = state.layout;
  const slots = computeCardSlots(items.length);
  const homeDeck = findDeckRecord(deckKey);
  const deckScale = Math.max(0.32, (deckW / CARD_W) * cardScale);

  for (const drec of state.deckRecords) {
    if (drec.deck.key === deckKey) {
      drec.remainingCount = reduced ? 0 : items.length;
    } else {
      drec.remainingCount = drec.totalCount;
    }
    redrawDeckRecordTextures(drec, p);
    syncDeckVisual(drec, p, 0, true);
  }

  if (els.a11yCards) {
    els.a11yCards.textContent = '';
    els.a11yCards.setAttribute('aria-label', 'Active deck cards');
  }

  const originDeckX = homeDeck ? homeDeck.homeX : state.layout.viewportW / 2;
  const originDeckY = homeDeck ? homeDeck.homeY - homeDeck.visualLift : originY + 90;
  const originDeckRot = homeDeck ? homeDeck.rot : 0;

  // Deal farthest destinations first so later cards never cross over settled foreground cards.
  const dealOrderByIdx = new Array(items.length);
  items
    .map((_, idx) => ({
      idx,
      dist: Math.hypot(slots[idx].x - originDeckX, slots[idx].y - originDeckY),
    }))
    .sort((a, b) => b.dist - a.dist || b.idx - a.idx)
    .forEach((entry, order) => {
      dealOrderByIdx[entry.idx] = order;
    });

  items.forEach((item, idx) => {
    const slot = slots[idx];
    const dealOrder = dealOrderByIdx[idx];
    const cardId = `${deckKey}:${item.id || idx}`;
    const accent = resolveCardAccent(deckKey, item, p);
    const { canvas } = createCanvas(CARD_TEX_W, CARD_TEX_H);
    drawCardFaceToCanvas(canvas, deckKey, item, p, null);
    const texture = canvasToTexture(canvas);

    const container = new PIXI.Container();
    container.zIndex = reduced ? 20 + idx : 120 + dealOrder;

    const shadowSprite = new PIXI.Sprite(state.shadowTex);
    shadowSprite.anchor.set(0.5);
    shadowSprite.position.set(0, 10);
    shadowSprite.alpha = p.shadowAlpha;
    container.addChild(shadowSprite);

    const hw = CARD_W / 2 + CARD_PAD;
    const hh = CARD_H / 2 + CARD_PAD;

    const cardMesh = new PIXI.PerspectiveMesh({
      texture,
      verticesX: 12,
      verticesY: 16,
      x0: -hw,
      y0: -hh,
      x1: hw,
      y1: -hh,
      x2: hw,
      y2: hh,
      x3: -hw,
      y3: hh,
    });
    container.addChild(cardMesh);

    const foilMeshA = new PIXI.PerspectiveMesh({
      texture: state.foilTexA,
      verticesX: 8,
      verticesY: 10,
      x0: -hw,
      y0: -hh,
      x1: hw,
      y1: -hh,
      x2: hw,
      y2: hh,
      x3: -hw,
      y3: hh,
    });
    foilMeshA.alpha = 0;
    foilMeshA.blendMode = 'screen';
    container.addChild(foilMeshA);

    const foilMeshB = new PIXI.PerspectiveMesh({
      texture: state.foilTexB,
      verticesX: 8,
      verticesY: 10,
      x0: -hw,
      y0: -hh,
      x1: hw,
      y1: -hh,
      x2: hw,
      y2: hh,
      x3: -hw,
      y3: hh,
    });
    foilMeshB.alpha = 0;
    foilMeshB.blendMode = 'screen';
    container.addChild(foilMeshB);

    const rec = {
      id: cardId,
      deckKey,
      item,
      index: idx,
      accent,
      canvas,
      texture,
      container,
      shadowSprite,
      cardMesh,
      foilMeshA,
      foilMeshB,
      btn: null,
      destroyed: false,

      homeX: slot.x,
      homeY: slot.y,
      baseRot: slot.baseRot,

      x: reduced ? slot.x : originDeckX,
      y: reduced ? slot.y : originDeckY,
      vx: 0,
      vy: 0,
      rot: reduced ? slot.baseRot : originDeckRot,
      vRot: 0,
      scaleX: reduced ? cardScale : deckScale,
      scaleY: reduced ? cardScale : deckScale,
      tiltX: 0,
      tiltY: 0,
      isTilted: false,
      flipActive: false,
      flipElapsed: 0,
      showingBack: false,
      openTimer: null,

      dealOrder,
      dealDelay: reduced ? 0 : dealOrder * DEAL_STAGGER_SEC,
      launched: reduced,
      dealt: reduced,
      sparkled: reduced,
      pickedUp: false,

      phaseX: idx * 1.13 + 0.5,
      phaseY: idx * 0.89 + 1.7,
      phaseRot: idx * 1.41,
      freqX: 0.65 + (idx % 5) * 0.08,
      freqY: 0.78 + (idx % 4) * 0.09,
    };

    container.position.set(rec.x, rec.y);
    container.rotation = rec.rot;
    container.scale.set(rec.scaleX, rec.scaleY);
    container.visible = reduced;
    state.cardsLayer.addChild(container);

    // Accessible aligned button or external-link proxy for pointer & keyboard interaction
    const label = buildCardAriaLabel(deckKey, item);
    const isLinkProxy = deckKey === 'links' && isSafeURL(item.url);
    const btn = isLinkProxy
      ? el('a', 'a11y-card-btn')
      : el('button', 'a11y-card-btn', label);
    if (isLinkProxy) {
      btn.href = item.url;
      btn.target = '_blank';
      btn.rel = 'noopener noreferrer';
      btn.appendChild(el('span', 'sr-only', label));
    } else {
      btn.type = 'button';
    }
    btn.dataset.cardId = cardId;
    btn.setAttribute('aria-label', label);
    btn.style.left = `${Math.round(slot.x - effW / 2)}px`;
    btn.style.top = `${Math.round(slot.y - originY - effH / 2)}px`;
    btn.style.width = `${Math.round(effW)}px`;
    btn.style.height = `${Math.round(effH)}px`;

    btn.addEventListener('pointerenter', () => {
      const changed = state.hoveredCardId !== cardId;
      state.hoveredCardId = cardId;
      if (
        changed
        && rec.dealt
        && !rec.pickedUp
        && !rec.recalling
        && !state.modalOpen
        && state.modalPhase === 'closed'
        && performance.now() >= state.suppressHoverSfxUntil
      ) {
        tabletopSfx.playCardHover(rec.homeX);
      }
    });
    btn.addEventListener('pointerleave', (ev) => {
      const wasHovered = state.hoveredCardId === cardId;
      if (wasHovered) {
        state.hoveredCardId = null;
      }
      if (
        wasHovered
        && !state.modalOpen
        && state.modalPhase === 'closed'
        && performance.now() >= state.suppressHoverSfxUntil
        && rec.dealt
        && !rec.pickedUp
        && !rec.recalling
        && !rec.flipActive
        && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.a11y-card-btn'))
      ) {
        tabletopSfx.scheduleCardUnhover(
          rec.x,
          () => !state.modalOpen
            && state.modalPhase === 'closed'
            && !state.hoveredCardId
            && performance.now() >= state.suppressHoverSfxUntil
        );
      }
    });
    btn.addEventListener('focus', () => {
      try {
        if (btn.matches(':focus-visible')) {
          state.focusedCardId = cardId;
        }
      } catch (_) {
        state.focusedCardId = cardId;
      }
    });
    btn.addEventListener('blur', () => {
      if (state.focusedCardId === cardId) {
        state.focusedCardId = null;
      }
    });
    if (isLinkProxy) {
      btn.addEventListener('click', (ev) => {
        if (ev.defaultPrevented) {
          return;
        }
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0 || isReducedMotion()) {
          triggerLinkCardFlip(rec);
          return;
        }
        ev.preventDefault();
        if (rec.destroyed || rec.recalling) {
          return;
        }
        triggerLinkCardFlip(rec);
        cancelLinkCardOpen(rec);
        rec.openTimer = window.setTimeout(() => {
          rec.openTimer = null;
          if (rec.destroyed || rec.recalling) {
            return;
          }
          window.open(item.url, '_blank', 'noopener,noreferrer');
        }, Math.round(LINK_FLIP_SEC * 1000));
      });
      btn.addEventListener('auxclick', (ev) => {
        if (ev.button === 1) {
          triggerLinkCardFlip(rec);
        }
      });
    } else if (deckKey === 'links') {
      btn.addEventListener('click', () => {
        triggerLinkCardFlip(rec);
      });
    } else {
      btn.addEventListener('click', (ev) => {
        const byKeyboard = ev.detail === 0;
        triggerCardOpen(rec, btn, byKeyboard);
      });
    }
    btn.addEventListener('keydown', (ev) => {
      handleCardKeyNav(ev, idx);
    });

    if (els.a11yCards) {
      els.a11yCards.appendChild(btn);
    }
    rec.btn = btn;
    state.cardRecords.push(rec);

    // Async artwork hydration (Blog cards with Path2D already paint synchronously on frame 0)
    const alreadyPaintedBlogIcon = deckKey === 'blog' && Boolean(blogIconPath2D) && !item.cover_url && !item.logo_svg && !item.logo_data_uri;
    if (!alreadyPaintedBlogIcon) {
      resolveCardArtwork(deckKey, item, p).then((art) => {
        if (rec.destroyed || state.theme !== p.name) {
          return;
        }
        drawCardFaceToCanvas(rec.canvas, deckKey, item, p, art);
        rec.texture.source.update();
      });
    }
  });
}

function buildCardAriaLabel(deckKey, item) {
  if (deckKey === 'projects') {
    const hosts = (item.hosts || []).length;
    return `${item.name}, ${item.language || 'project'}, ${item.stars_formatted || item.stars || 0} stars${hosts > 0 ? `, ${hosts} package hosts` : ''}. Open details.`;
  }
  if (deckKey === 'links') {
    const primaryStat = selectPrimaryLinkStat(item);
    const statPart = primaryStat ? ` — ${primaryStat.label.toLowerCase()} ${primaryStat.value}` : '';
    const badgePart = item.badge ? `, ${item.badge}` : '';
    return `${item.title}${statPart}${badgePart} (opens in new tab)`;
  }
  if (deckKey === 'blog') {
    return `${item.title} (${item.category || 'Blog'})${item.badge ? `, ${item.badge}` : ''}. Open details.`;
  }
  const metaBits = [];
  if (item.badge) {
    metaBits.push(item.badge);
  }
  if (item.duration && item.duration !== item.badge) {
    metaBits.push(item.duration);
  }
  const metaPart = metaBits.length > 0 ? `, ${metaBits.join(', ')}` : '';
  return `${item.title} (${item.category || 'Media'})${metaPart}. Open details.`;
}

function handleCardKeyNav(ev, index) {
  const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(ev.key) || !els.a11yCards) {
    return;
  }
  const btns = Array.from(els.a11yCards.querySelectorAll('.a11y-card-btn'));
  if (btns.length === 0) {
    return;
  }
  const cols = state.layout.cols || 1;
  let next = index;
  if (ev.key === 'ArrowRight') {
    next = (index + 1) % btns.length;
  } else if (ev.key === 'ArrowLeft') {
    next = (index - 1 + btns.length) % btns.length;
  } else if (ev.key === 'ArrowDown') {
    next = Math.min(btns.length - 1, index + cols);
  } else if (ev.key === 'ArrowUp') {
    next = Math.max(0, index - cols);
  } else if (ev.key === 'Home') {
    next = 0;
  } else if (ev.key === 'End') {
    next = btns.length - 1;
  }
  if (next !== index && btns[next]) {
    ev.preventDefault();
    btns[next].focus();
  }
}

function syncNavDeckState(deckKey) {
  const navLinks = document.querySelectorAll('.site-nav [data-deck-nav]');
  for (const link of navLinks) {
    if (link.dataset.deckNav === deckKey) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function updateDeckSelectionStyles() {
  const p = palette();
  const selectedKey = effectiveDeckKey();
  syncNavDeckState(selectedKey);
  for (const drec of state.deckRecords) {
    const isSelected = drec.deck.key === selectedKey;
    redrawDeckRecordTextures(drec, p);
    if (drec.btn) {
      drec.btn.setAttribute('aria-pressed', String(isSelected));
    }
  }
}

function normalizeDeckKey(raw) {
  const clean = String(raw || '').toLowerCase().replace(/^#/, '').replace(/\/+$/, '').trim();
  return DECKS.some((d) => d.key === clean) ? clean : '';
}

function resolveInitialDeck(data) {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeDeckKey(params.get('deck'));
    if (fromQuery) {
      return fromQuery;
    }
  } catch (_) {
    // Ignore malformed query string.
  }

  const fromHash = normalizeDeckKey(window.location.hash);
  if (fromHash) {
    return fromHash;
  }

  const host = String(window.location.hostname || '').toLowerCase();
  if (host === 'links.wimpys.world') {
    return 'links';
  }

  return normalizeDeckKey(data && data.default_deck) || 'about';
}

function syncDeckHash(deckKey) {
  try {
    const targetHash = `#${deckKey}`;
    if (window.location.hash !== targetHash && window.history && typeof window.history.replaceState === 'function') {
      const url = new URL(window.location.href);
      url.hash = targetHash;
      url.searchParams.delete('deck');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch (_) {
    // Ignore history API restrictions in opaque origins.
  }
}

function announceDeckSwitch(deckKey) {
  if (deckKey === 'about') {
    announce('Showing About welcome message.');
    return;
  }
  const meta = DECKS.find((d) => d.key === deckKey);
  announce(`Dealt ${meta ? meta.label : deckKey} deck, ${deckItems(deckKey).length} cards.`);
}

// ---------------------------------------------------------------------------
// Persistent SPA Blog shell (same-origin fetch + pushState inside live PixiJS)
// ---------------------------------------------------------------------------

const NON_HTML_BLOG_EXT_RE = /\.(xml|json|rss|atom|txt|pdf|png|jpe?g|webp|gif|svg|ico|zip|gz|tar|mp3|mp4|webm)$/i;
const VALID_BLOG_ACCENTS = new Set(['mauve', 'blue', 'peach', 'green', 'teal', 'pink', 'yellow', 'lavender', 'sapphire']);

function syncBlogHeaderChrome(isBlog) {
  if (els.headerGithubBtn) {
    els.headerGithubBtn.hidden = Boolean(isBlog);
  }
  if (els.headerBlogSearch) {
    els.headerBlogSearch.hidden = !isBlog;
  }
}

function setArticleModeSpacerHeight() {
  if (!els.scrollSpacer) {
    return;
  }
  els.scrollSpacer.classList.add('is-article-mode');
  const dockOnlyHeight = Math.ceil(DECK_STACK_MAX_LIFT + 8 + state.layout.deckH + 18);
  els.scrollSpacer.style.height = `${dockOnlyHeight}px`;
}

function defaultBlogDeckCount() {
  if (state.data && Array.isArray(state.data.blog) && state.data.blog.length > 0) {
    return state.data.blog.length;
  }
  if (state.data && Array.isArray(state.data.media)) {
    return state.data.media.filter((item) => item && item.kind === 'post').length;
  }
  return 0;
}

function exitBlogSPAViews() {
  if (els.blogSpaHeader) {
    els.blogSpaHeader.hidden = true;
    els.blogSpaHeader.textContent = '';
    els.blogSpaHeader.style.top = '';
  }
  if (els.blogSpaPagination) {
    els.blogSpaPagination.hidden = true;
    els.blogSpaPagination.textContent = '';
    els.blogSpaPagination.style.top = '';
  }
  if (els.blogArticleView) {
    els.blogArticleView.hidden = true;
    els.blogArticleView.textContent = '';
  }
  if (els.scrollSpacer) {
    els.scrollSpacer.classList.remove('is-article-mode');
  }
  state.blogMode = 'none';
  state.blogUrl = '';
  state.blogCards = null;
  document.title = state.homeTitle;
  syncBlogHeaderChrome(false);

  const blogDeck = findDeckRecord('blog');
  if (blogDeck) {
    const baseCount = defaultBlogDeckCount();
    if (baseCount > 0) {
      blogDeck.totalCount = baseCount;
      blogDeck.remainingCount = Math.min(baseCount, blogDeck.remainingCount);
    }
  }
}

function waitForRecallComplete() {
  const isRecalling = state.recallingCards.length > 0 || state.recallingScrabbleTiles.length > 0;
  if (!isRecalling || isReducedMotion()) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 900);
    state.recallWaiters.push(done);
  });
}

function resolveRecallWaiters() {
  if (state.recallWaiters.length === 0) {
    return;
  }
  const waiters = state.recallWaiters.splice(0, state.recallWaiters.length);
  for (const fn of waiters) {
    fn();
  }
}

function isBlogSPANavigableURL(rawURL) {
  try {
    const parsed = new URL(String(rawURL || ''), window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return { ok: false, url: parsed, pathWithSearchHash: '' };
    }
    const pathname = parsed.pathname || '/';
    const isBlogPath = pathname === '/blog' || pathname.startsWith('/blog/');
    if (!isBlogPath || NON_HTML_BLOG_EXT_RE.test(pathname)) {
      return { ok: false, url: parsed, pathWithSearchHash: '' };
    }
    return {
      ok: true,
      url: parsed,
      pathWithSearchHash: pathname + parsed.search + parsed.hash,
    };
  } catch (_) {
    return { ok: false, url: null, pathWithSearchHash: '' };
  }
}

function ensureChromaStylesheet() {
  if (state.chromaLoaded || document.querySelector('link[data-spa-chroma="true"], link[href*="/blog/css/chroma.css"]')) {
    state.chromaLoaded = true;
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/blog/css/chroma.css';
  link.dataset.spaChroma = 'true';
  document.head.appendChild(link);
  state.chromaLoaded = true;
}

function resolveRelativeAttrURL(rawVal, baseURL) {
  const trimmed = String(rawVal || '').trim();
  if (!trimmed || trimmed.startsWith('#') || /^(?:https?:|mailto:|tel:|data:|blob:|javascript:)/i.test(trimmed)) {
    return rawVal;
  }
  try {
    const resolved = new URL(trimmed, baseURL);
    if (resolved.origin === window.location.origin) {
      return resolved.pathname + resolved.search + resolved.hash;
    }
    return resolved.href;
  } catch (_) {
    return rawVal;
  }
}

function sanitizeAndResolveTree(root, baseURL) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    return;
  }
  for (const unwanted of Array.from(root.querySelectorAll('script, noscript, style, .deck-dock, #pixi-dock-slot'))) {
    unwanted.remove();
  }
  for (const node of Array.from(root.querySelectorAll('*'))) {
    for (const attr of Array.from(node.attributes)) {
      if (/^on/i.test(attr.name)) {
        node.removeAttribute(attr.name);
      }
    }
    if (node.hasAttribute('href')) {
      node.setAttribute('href', resolveRelativeAttrURL(node.getAttribute('href'), baseURL));
    }
    if (node.hasAttribute('src')) {
      node.setAttribute('src', resolveRelativeAttrURL(node.getAttribute('src'), baseURL));
    }
    if (node.hasAttribute('poster')) {
      node.setAttribute('poster', resolveRelativeAttrURL(node.getAttribute('poster'), baseURL));
    }
    if (node.hasAttribute('srcset')) {
      const resolvedSet = String(node.getAttribute('srcset') || '')
        .split(',')
        .map((entry) => {
          const parts = entry.trim().split(/\s+/);
          if (!parts[0]) {
            return entry;
          }
          parts[0] = resolveRelativeAttrURL(parts[0], baseURL);
          return parts.join(' ');
        })
        .join(', ');
      node.setAttribute('srcset', resolvedSet);
    }
  }
}

function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      resolve();
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(area);
    }
  });
}

function detectCodeLang(codeEl) {
  if (!codeEl) {
    return 'text';
  }
  const dataLang = codeEl.getAttribute('data-lang');
  if (dataLang) {
    return dataLang;
  }
  const match = String(codeEl.className || '').match(/\blanguage-([a-z0-9_+-]+)\b/i);
  return (match && match[1]) ? match[1] : 'text';
}

function wireCodeCopyButton(btn, container, codeEl) {
  if (!btn || btn.dataset.copyWired === '1') {
    return;
  }
  btn.dataset.copyWired = '1';
  let resetTimer = 0;
  btn.addEventListener('click', () => {
    const raw = codeEl ? codeEl.textContent : container.textContent;
    copyTextToClipboard(raw || '')
      .then(() => {
        btn.textContent = 'Copied';
        btn.dataset.copied = 'true';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          btn.textContent = 'Copy';
          delete btn.dataset.copied;
        }, 1800);
      })
      .catch(() => {
        btn.textContent = 'Failed';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1800);
      });
  });
}

function enhanceCodeBlocks(root) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    return;
  }
  for (const block of Array.from(root.querySelectorAll('.prose .highlight'))) {
    const codeEl = block.querySelector('pre code') || block.querySelector('code');
    let btn = block.querySelector('.code-copy-btn');
    if (!btn) {
      const lang = detectCodeLang(codeEl);
      const header = el('div', 'code-header');
      header.appendChild(el('span', 'code-lang', lang));
      btn = el('button', 'code-copy-btn', 'Copy');
      btn.type = 'button';
      btn.setAttribute('aria-label', `Copy ${lang} code to clipboard`);
      header.appendChild(btn);
      block.insertBefore(header, block.firstChild);
    }
    wireCodeCopyButton(btn, block, codeEl);
  }
  for (const btn of Array.from(root.querySelectorAll('.code-copy-btn'))) {
    const parentBlock = btn.closest('.highlight, pre') || btn.parentElement;
    const codeEl = parentBlock ? (parentBlock.querySelector('pre code') || parentBlock.querySelector('code')) : null;
    wireCodeCopyButton(btn, parentBlock || root, codeEl);
  }
}

function syncGiscusTheme(themeName) {
  const giscusTheme = themeName === 'latte' ? 'catppuccin_latte' : 'catppuccin_mocha';
  const iframe = document.querySelector('iframe.giscus-frame');
  if (iframe && iframe.contentWindow) {
    try {
      iframe.contentWindow.postMessage({ giscus: { setConfig: { theme: giscusTheme } } }, 'https://giscus.app');
    } catch (_) {
      // Ignore cross-origin postMessage issues.
    }
  }
}

function mountGiscusInView(root) {
  if (!root) {
    return;
  }
  const container = root.querySelector('#giscus-container');
  if (!container || container.dataset.giscusMounted === '1') {
    return;
  }
  const giscusTheme = state.theme === 'latte' ? 'catppuccin_latte' : 'catppuccin_mocha';
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  const attrs = [
    'data-repo',
    'data-repo-id',
    'data-category',
    'data-category-id',
    'data-mapping',
    'data-term',
    'data-strict',
    'data-reactions-enabled',
    'data-emit-metadata',
    'data-input-position',
    'data-lang',
  ];
  for (const name of attrs) {
    const val = container.getAttribute(name);
    if (val !== null) {
      script.setAttribute(name, val);
    }
  }
  script.setAttribute('data-theme', giscusTheme);
  container.dataset.giscusMounted = '1';
  container.appendChild(script);
}

function loadBlogSearchIndex(indexURL) {
  if (Array.isArray(state.blogSearchIndex)) {
    return Promise.resolve(state.blogSearchIndex);
  }
  if (!state.blogSearchPromise) {
    state.blogSearchPromise = fetch(indexURL || '/blog/index.json', { credentials: 'same-origin' })
      .then((resp) => {
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        return resp.json();
      })
      .then((data) => {
        state.blogSearchIndex = Array.isArray(data) ? data : [];
        return state.blogSearchIndex;
      })
      .catch(() => {
        state.blogSearchPromise = null;
        return null;
      });
  }
  return state.blogSearchPromise;
}

function renderSPASearchCard(item) {
  const accent = VALID_BLOG_ACCENTS.has(String(item.accent || '').toLowerCase()) ? String(item.accent).toLowerCase() : 'mauve';
  const label = item.label || ((Array.isArray(item.categories) && item.categories[0]) || 'Post');
  const href = String(item.permalink || '/blog/');
  const card = el('article', 'post-card');
  card.dataset.accent = accent;

  const head = el('div', 'post-card-head');
  const badgeWrap = el('div', 'post-card-badge');
  badgeWrap.appendChild(el('span', 'card-label-pill', label));
  head.appendChild(badgeWrap);
  if (item.readingTime) {
    head.appendChild(el('span', 'post-card-index', `${item.readingTime} min read`));
  }
  card.appendChild(head);

  const titleEl = el('h2', 'post-card-title');
  const link = el('a', 'post-card-link', item.title || 'Post');
  link.href = href;
  titleEl.appendChild(link);
  card.appendChild(titleEl);

  if (item.summary) {
    card.appendChild(el('p', 'post-card-summary', item.summary));
  }

  const foot = el('div', 'post-card-foot');
  const tagsEl = el('div', 'post-card-tags');
  const tags = Array.isArray(item.tags) ? item.tags.slice(0, 3) : [];
  for (const tag of tags) {
    const slug = encodeURIComponent(String(tag).toLowerCase().replace(/\s+/g, '-'));
    const pill = el('a', 'tag-pill', tag);
    pill.href = `/blog/tags/${slug}/`;
    tagsEl.appendChild(pill);
  }
  foot.appendChild(tagsEl);

  if (item.date) {
    const corner = el('div', 'post-card-corner');
    const time = el('time', 'post-card-date', item.date);
    time.setAttribute('datetime', item.date);
    corner.appendChild(time);
    foot.appendChild(corner);
  }
  card.appendChild(foot);
  return card;
}

function hydrateSPASearch(root, targetURL) {
  if (!root) {
    return;
  }
  const input = root.querySelector('#search-input');
  const resultsEl = root.querySelector('#search-results');
  const statusEl = root.querySelector('#search-status');
  const fallbackEl = root.querySelector('#search-fallback');
  if (!input || !resultsEl || !statusEl) {
    return;
  }

  const indexURL = input.getAttribute('data-index-url') || '/blog/index.json';
  const initialQuery = (targetURL && targetURL.searchParams.get('q')) || '';
  if (initialQuery) {
    input.value = initialQuery;
  }

  let posts = null;
  const runSearch = (rawQuery, syncURL) => {
    const trimmed = String(rawQuery || '').trim();
    if (syncURL && window.history && typeof window.history.replaceState === 'function') {
      const next = trimmed ? `/blog/search/?q=${encodeURIComponent(trimmed)}` : '/blog/search/';
      window.history.replaceState({ spa: 'blog', url: next }, '', next);
      state.blogUrl = next;
    }

    if (!Array.isArray(posts)) {
      statusEl.textContent = 'Loading search index...';
      return;
    }
    if (!trimmed) {
      resultsEl.textContent = '';
      statusEl.textContent = `Type to search across ${posts.length} posts.`;
      if (fallbackEl) {
        fallbackEl.hidden = false;
      }
      return;
    }

    const terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
    const scored = [];
    for (const post of posts) {
      const title = String(post.title || '').toLowerCase();
      const tagsStr = Array.isArray(post.tags) ? post.tags.join(' ').toLowerCase() : '';
      const catsStr = Array.isArray(post.categories) ? post.categories.join(' ').toLowerCase() : '';
      const summary = String(post.summary || '').toLowerCase();
      const contents = String(post.contents || '').toLowerCase();
      const haystack = `${title} ${tagsStr} ${catsStr} ${summary} ${contents}`;
      let score = 0;
      let matchedAll = true;
      for (const term of terms) {
        if (!haystack.includes(term)) {
          matchedAll = false;
          break;
        }
        if (title.includes(term)) {
          score += 6;
        }
        if (tagsStr.includes(term)) {
          score += 4;
        }
        if (catsStr.includes(term)) {
          score += 2;
        }
        if (summary.includes(term)) {
          score += 2;
        }
        if (contents.includes(term)) {
          score += 1;
        }
      }
      if (matchedAll) {
        scored.push({ post, score });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    const hits = scored.slice(0, 36);

    resultsEl.textContent = '';
    if (hits.length === 0) {
      statusEl.textContent = `No posts matched "${trimmed}".`;
      if (fallbackEl) {
        fallbackEl.hidden = false;
      }
      return;
    }
    if (fallbackEl) {
      fallbackEl.hidden = true;
    }
    statusEl.textContent = `${hits.length} ${hits.length === 1 ? 'matching post' : 'matching posts'} for "${trimmed}".`;
    const frag = document.createDocumentFragment();
    for (const entry of hits) {
      frag.appendChild(renderSPASearchCard(entry.post));
    }
    resultsEl.appendChild(frag);
  };

  let debounceTimer = 0;
  input.addEventListener('input', () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      runSearch(input.value, true);
    }, 100);
  });

  loadBlogSearchIndex(indexURL).then((loaded) => {
    if (!input.isConnected) {
      return;
    }
    if (!Array.isArray(loaded)) {
      statusEl.textContent = 'Search index unavailable.';
      return;
    }
    posts = loaded;
    runSearch(input.value, false);
  });
}

function blogJSONToCardModel(raw, idx) {
  const tags = Array.isArray(raw && raw.tags) ? raw.tags.filter(Boolean) : [];
  const tagLinks = Array.isArray(raw && raw.tagLinks)
    ? raw.tagLinks
      .filter((entry) => entry && entry.name && entry.url)
      .map((entry) => ({
        name: String(entry.name),
        url: String(entry.url),
      }))
    : [];
  const readTime = Number(raw && raw.readTime) || 0;
  const accent = String((raw && raw.accent) || 'peach').toLowerCase().trim();
  const description = String((raw && raw.description) || '');
  const excerpt = String((raw && raw.excerpt) || '');
  return {
    id: (raw && raw.id) || `post-${idx}`,
    kind: 'post',
    title: String((raw && raw.title) || 'Blog Post'),
    summary: description,
    excerpt: excerpt || description,
    url: String((raw && raw.url) || '/blog/'),
    date_label: String((raw && (raw.date || raw.dateISO)) || ''),
    read_time_minutes: readTime,
    badge: readTime > 0 ? `${readTime} min read` : 'Blog',
    category: String((raw && raw.label) || 'Blog'),
    accent: accent || 'peach',
    tags,
    tagLinks,
    icon_svg: BLOG_ICON_SVG,
  };
}

function fetchBlogHTML(url) {
  return fetch(url, { credentials: 'same-origin' }).then((resp) => {
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return resp.text();
  });
}

function interceptBlogSPAClick(ev) {
  if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) {
    return;
  }
  const target = ev.target instanceof Element ? ev.target : (ev.target && ev.target.parentElement);
  const anchor = target ? target.closest('a[href]') : null;
  if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) {
    return;
  }
  const rawHref = anchor.getAttribute('href') || '';
  if (!rawHref || rawHref.startsWith('#')) {
    return;
  }

  let parsed;
  try {
    parsed = new URL(anchor.href, window.location.href);
  } catch (_) {
    return;
  }
  if (parsed.origin !== window.location.origin) {
    return;
  }
  if (parsed.pathname === window.location.pathname && parsed.search === window.location.search && parsed.hash) {
    return;
  }

  const blogNav = isBlogSPANavigableURL(parsed.href);
  if (blogNav.ok) {
    ev.preventDefault();
    navigateBlogSPA(blogNav.pathWithSearchHash, { push: true });
    return;
  }

  if (parsed.pathname === '/' || parsed.pathname === '/index.html') {
    ev.preventDefault();
    const deckKey = normalizeDeckKey(parsed.hash) || 'about';
    switchDeck(deckKey);
  }
}

async function navigateBlogSPA(url, opts) {
  const options = opts || {};
  const shouldPush = options.push !== false;
  const navInfo = isBlogSPANavigableURL(url);
  if (!navInfo.ok) {
    window.location.assign(url);
    return;
  }

  const navTarget = navInfo.pathWithSearchHash;
  const seq = ++state.blogNavSeq;

  stopActiveMediaPlayer();
  if (state.modalPhase !== 'closed') {
    cancelCardModal(false);
  }

  const blogDeck = findDeckRecord('blog');
  if (blogDeck && !isReducedMotion()) {
    blogDeck.pressBounce = 1;
  }

  state.pendingDeck = 'blog';
  updateDeckSelectionStyles();
  syncBlogHeaderChrome(true);

  const fetchPromise = options.prefetchedPromise || fetchBlogHTML(navTarget);

  if (state.cardRecords.length > 0 || state.scrabbleTiles.length > 0) {
    recallCurrentCards();
  }

  let htmlText;
  try {
    const results = await Promise.all([fetchPromise, waitForRecallComplete()]);
    htmlText = results[0];
  } catch (_) {
    if (seq !== state.blogNavSeq) {
      return;
    }
    window.location.assign(navTarget);
    return;
  }

  if (seq !== state.blogNavSeq) {
    return;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText, 'text/html');
  resolveDocumentURLsInPlace(doc, navInfo.url);

  const pageTitle = String(doc.title || '').trim() || state.homeTitle;
  document.title = pageTitle;

  const currentLoc = window.location.pathname + window.location.search + window.location.hash;
  try {
    if (shouldPush && currentLoc !== navTarget && window.history && typeof window.history.pushState === 'function') {
      window.history.pushState({ spa: 'blog', url: navTarget }, '', navTarget);
    } else if (options.replace && window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState({ spa: 'blog', url: navTarget }, '', navTarget);
    }
  } catch (_) {
    // Ignore history API restrictions in opaque origins.
  }

  let parsedCards = null;
  const cardsNode = doc.getElementById('blog-cards-data');
  if (cardsNode && cardsNode.textContent) {
    try {
      const candidate = JSON.parse(cardsNode.textContent);
      if (Array.isArray(candidate) && candidate.length > 0) {
        parsedCards = candidate;
      }
    } catch (_) {
      parsedCards = null;
    }
  }

  if (parsedCards) {
    // Case A: List / pagination / taxonomy term page -> deal floating Blog cards inside live PixiJS stage.
    if (els.blogArticleView) {
      els.blogArticleView.hidden = true;
      els.blogArticleView.textContent = '';
    }
    if (els.scrollSpacer) {
      els.scrollSpacer.classList.remove('is-article-mode');
    }

    const sectionHead = doc.querySelector('.section-head, .section-header');
    if (els.blogSpaHeader) {
      els.blogSpaHeader.textContent = '';
      if (sectionHead) {
        const clonedHead = sectionHead.cloneNode(true);
        sanitizeAndResolveTree(clonedHead, navInfo.url);
        els.blogSpaHeader.appendChild(document.importNode(clonedHead, true));
        els.blogSpaHeader.hidden = false;
      } else {
        els.blogSpaHeader.hidden = true;
        els.blogSpaHeader.style.top = '';
      }
    }

    const paginationNode = doc.querySelector('.blog-pagination-bar')
      || doc.querySelector('nav[aria-label="Pagination"]')
      || doc.querySelector('.pagination');
    if (els.blogSpaPagination) {
      els.blogSpaPagination.textContent = '';
      if (paginationNode) {
        const clonedPag = paginationNode.cloneNode(true);
        sanitizeAndResolveTree(clonedPag, navInfo.url);
        els.blogSpaPagination.appendChild(document.importNode(clonedPag, true));
        els.blogSpaPagination.hidden = false;
      } else {
        els.blogSpaPagination.hidden = true;
        els.blogSpaPagination.style.top = '';
      }
    }

    state.blogCards = parsedCards.map(blogJSONToCardModel);
    state.blogMode = 'list';
    state.blogUrl = navTarget;
    state.activeDeck = 'blog';
    state.pendingDeck = null;
    state.chainDelay = 0;

    if (blogDeck) {
      blogDeck.totalCount = state.blogCards.length;
    }
    updateDeckSelectionStyles();
    dealDeck('blog');

    if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
    announce(`${pageTitle}, ${state.blogCards.length} ${state.blogCards.length === 1 ? 'post' : 'posts'}.`);
    return;
  }

  // Case B: Article / taxonomy index / search / non-card page -> mount below live 5-deck dock.
  if (els.blogSpaHeader) {
    els.blogSpaHeader.hidden = true;
    els.blogSpaHeader.textContent = '';
    els.blogSpaHeader.style.top = '';
  }
  if (els.blogSpaPagination) {
    els.blogSpaPagination.hidden = true;
    els.blogSpaPagination.textContent = '';
    els.blogSpaPagination.style.top = '';
  }
  for (const old of state.cardRecords) {
    destroyCardRecord(old);
  }
  state.cardRecords = [];
  for (const oldTile of state.scrabbleTiles) {
    destroyScrabbleTile(oldTile);
  }
  state.scrabbleTiles = [];
  if (els.a11yCards) {
    els.a11yCards.textContent = '';
  }

  ensureChromaStylesheet();

  const sourceMain = doc.querySelector('main') || doc.body;
  const fragment = document.createDocumentFragment();
  if (sourceMain) {
    const wrapper = doc.createElement('div');
    for (const child of Array.from(sourceMain.childNodes)) {
      wrapper.appendChild(child.cloneNode(true));
    }
    sanitizeAndResolveTree(wrapper, navInfo.url);
    for (const child of Array.from(wrapper.childNodes)) {
      fragment.appendChild(document.importNode(child, true));
    }
  }

  state.blogMode = 'article';
  state.blogUrl = navTarget;
  state.blogCards = null;
  state.activeDeck = 'blog';
  state.pendingDeck = null;
  state.chainDelay = 0;

  const p = palette();
  for (const drec of state.deckRecords) {
    drec.remainingCount = drec.deck.key === 'blog' ? 0 : drec.totalCount;
    redrawDeckRecordTextures(drec, p);
    syncDeckVisual(drec, p, 0, true);
  }
  updateDeckSelectionStyles();
  setArticleModeSpacerHeight();

  if (els.blogArticleView) {
    els.blogArticleView.textContent = '';
    els.blogArticleView.appendChild(fragment);
    els.blogArticleView.hidden = false;
    enhanceCodeBlocks(els.blogArticleView);
    mountGiscusInView(els.blogArticleView);
    hydrateSPASearch(els.blogArticleView, navInfo.url);
  }

  if (navInfo.url.hash) {
    const anchorTarget = document.getElementById(navInfo.url.hash.slice(1));
    if (anchorTarget && typeof anchorTarget.scrollIntoView === 'function') {
      anchorTarget.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  } else {
    window.scrollTo(0, 0);
  }
  announce(pageTitle);
}

function resolveDocumentURLsInPlace(doc, baseURL) {
  if (!doc || !doc.body) {
    return;
  }
  for (const elNode of Array.from(doc.querySelectorAll('a[href], img[src], source[src], video[poster]'))) {
    if (elNode.hasAttribute('href')) {
      elNode.setAttribute('href', resolveRelativeAttrURL(elNode.getAttribute('href'), baseURL));
    }
    if (elNode.hasAttribute('src')) {
      elNode.setAttribute('src', resolveRelativeAttrURL(elNode.getAttribute('src'), baseURL));
    }
    if (elNode.hasAttribute('poster')) {
      elNode.setAttribute('poster', resolveRelativeAttrURL(elNode.getAttribute('poster'), baseURL));
    }
  }
}

function switchDeck(deckKey, opts) {
  if (!DECKS.some((d) => d.key === deckKey)) {
    return;
  }
  if (deckKey === 'blog') {
    const isRecalling = state.recallingCards.length > 0 || state.recallingScrabbleTiles.length > 0;
    const alreadyOnBlogHome = state.activeDeck === 'blog'
      && state.blogMode === 'list'
      && (state.blogUrl === '/blog/' || state.blogUrl === '/blog')
      && state.cardRecords.length > 0
      && !isRecalling
      && !state.pendingDeck;
    if (alreadyOnBlogHome) {
      return;
    }
    navigateBlogSPA('/blog/', { push: !opts || opts.syncHash !== false });
    return;
  }

  const leavingBlog = state.activeDeck === 'blog'
    || state.pendingDeck === 'blog'
    || state.blogMode !== 'none'
    || window.location.pathname.startsWith('/blog');

  // Invalidate any in-flight blog SPA fetch before switching decks.
  state.blogNavSeq += 1;

  if (leavingBlog) {
    exitBlogSPAViews();
    if (!opts || opts.syncHash !== false) {
      const targetURL = deckKey === 'about' ? '/' : `/#${deckKey}`;
      try {
        if (window.history && typeof window.history.pushState === 'function') {
          window.history.pushState({ spa: 'deck', deck: deckKey }, '', targetURL);
        }
      } catch (_) {
        // Ignore history API restrictions in opaque origins.
      }
    }
  } else if (!opts || opts.syncHash !== false) {
    syncDeckHash(deckKey);
  }

  if (state.modalPhase !== 'closed') {
    cancelCardModal(false);
  }

  const targetDeck = findDeckRecord(deckKey);
  if (targetDeck && !isReducedMotion()) {
    targetDeck.pressBounce = 1;
  }

  // Clicking the already-active dealt deck while idle is a calm no-op.
  const hasActiveStageItems = state.cardRecords.length > 0 || state.scrabbleTiles.length > 0;
  const isRecalling = state.recallingCards.length > 0 || state.recallingScrabbleTiles.length > 0;
  if (!leavingBlog && deckKey === state.activeDeck && !isRecalling && !state.pendingDeck && hasActiveStageItems) {
    return;
  }

  const wasSame = !leavingBlog && effectiveDeckKey() === deckKey;
  state.pendingDeck = deckKey;
  updateDeckSelectionStyles();

  if (isReducedMotion()) {
    recallCurrentCards();
    state.activeDeck = deckKey;
    state.pendingDeck = null;
    state.chainDelay = 0;
    dealDeck(deckKey);
    if (!wasSame) {
      announceDeckSwitch(deckKey);
    }
    return;
  }

  // If cards or Scrabble tiles are currently on the table, vacuum them back into their home deck first.
  if (state.cardRecords.length > 0 || state.scrabbleTiles.length > 0) {
    recallCurrentCards();
  }

  // If nothing is recalling, deal immediately.
  if (state.recallingCards.length === 0 && state.recallingScrabbleTiles.length === 0) {
    state.activeDeck = deckKey;
    state.pendingDeck = null;
    state.chainDelay = 0;
    dealDeck(deckKey);
  }

  if (!wasSame) {
    announceDeckSwitch(deckKey);
  }
}

function relayoutScene() {
  if (!state.app) {
    return;
  }
  const inFullscreen = Boolean(getFullscreenElement());
  if (!inFullscreen && (state.modalPhase === 'flippingIn' || state.modalPhase === 'flippingOut')) {
    cancelCardModal(false);
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  state.app.renderer.resize(w, h);

  if (state.bgSprite) {
    state.bgSprite.width = w;
    state.bgSprite.height = h;
    if (state.bgFilter) {
      state.bgSprite.filterArea = new PIXI.Rectangle(0, 0, w, h);
      state.bgFilter.resources.balatroUniforms.uniforms.uResolution.set([w, h]);
    }
  }

  // Complete any in-flight recall cleanly on viewport resize so cards and tiles stay aligned.
  if (state.recallingCards.length > 0 || state.recallingScrabbleTiles.length > 0) {
    flushRecallingCards();
  }
  resolveRecallWaiters();
  const queued = state.pendingDeck;
  if (queued !== 'blog') {
    state.pendingDeck = null;
  }
  state.chainDelay = 0;

  measureLayout();
  buildDecks(true);

  if (queued === 'blog') {
    return;
  }

  if (queued) {
    state.activeDeck = queued;
    dealDeck(queued);
    return;
  }

  if (state.blogMode === 'article') {
    setArticleModeSpacerHeight();
    return;
  }

  if (state.activeDeck === 'about') {
    const { slots, tileSize, bioSlot } = computeScrabbleSlots();
    const tileScale = tileSize / SCRABBLE_TEX_BASE;
    const cardScale = state.layout.cardScale || 1;
    const effW = CARD_W * cardScale;
    const effH = CARD_H * cardScale;
    for (const rec of state.cardRecords) {
      if (!rec.isBioHero) {
        continue;
      }
      rec.homeX = bioSlot.x;
      rec.homeY = bioSlot.y;
      rec.baseRot = 0;
      if (rec.launched) {
        rec.x = bioSlot.x;
        rec.y = bioSlot.y;
        rec.scaleX = cardScale;
        rec.scaleY = cardScale;
        rec.container.position.set(rec.x, rec.y);
        rec.container.scale.set(rec.scaleX, rec.scaleY);
      }
      if (rec.btn) {
        rec.btn.style.left = `${Math.round(bioSlot.x - effW / 2)}px`;
        rec.btn.style.top = `${Math.round(bioSlot.y - state.layout.originY - effH / 2)}px`;
        rec.btn.style.width = `${Math.round(effW)}px`;
        rec.btn.style.height = `${Math.round(effH)}px`;
      }
    }
    state.scrabbleTiles.forEach((tile, idx) => {
      const slot = slots[idx];
      if (!slot) {
        return;
      }
      tile.homeX = slot.x;
      tile.homeY = slot.y;
      tile.baseRot = slot.baseRot;
      if (tile.launched) {
        tile.x = slot.x;
        tile.y = slot.y;
        tile.vx = 0;
        tile.vy = 0;
        tile.rot = slot.baseRot;
        tile.vRot = 0;
        tile.scale = tileScale;
        tile.dealt = true;
        tile.landSfxPlayed = true;
        tile.container.position.set(tile.x, tile.y);
        tile.container.rotation = tile.rot;
        tile.container.scale.set(tileScale);
      }
    });
    return;
  }

  const { originY, cardScale, effW, effH } = state.layout;
  const slots = computeCardSlots(state.cardRecords.length);

  state.cardRecords.forEach((rec, idx) => {
    const slot = slots[idx];
    rec.homeX = slot.x;
    rec.homeY = slot.y;
    rec.baseRot = slot.baseRot;
    if (rec.launched) {
      rec.x = slot.x;
      rec.y = slot.y;
      rec.vx = 0;
      rec.vy = 0;
      rec.rot = slot.baseRot;
      rec.vRot = 0;
      rec.scaleX = cardScale;
      rec.scaleY = cardScale;
      rec.dealt = true;
      rec.container.position.set(rec.x, rec.y);
      rec.container.rotation = rec.rot;
      rec.container.scale.set(cardScale);
    }
    if (rec.btn) {
      rec.btn.style.left = `${Math.round(slot.x - effW / 2)}px`;
      rec.btn.style.top = `${Math.round(slot.y - originY - effH / 2)}px`;
      rec.btn.style.width = `${Math.round(effW)}px`;
      rec.btn.style.height = `${Math.round(effH)}px`;
    }
  });

  if (state.modalPhase === 'open') {
    refreshOpenModalGeometry();
  }
}

// ---------------------------------------------------------------------------
// Frame ticker: shader swirl, deck stack physics, recall & sequential deal
// ---------------------------------------------------------------------------

function onTick(ticker) {
  const dt = Math.min(0.05, Math.max(0.001, ticker.deltaMS / 1000));
  const reduced = isReducedMotion();
  const p = palette();

  // Keep PixiJS world 1:1 locked to native page scroll
  if (state.world) {
    state.world.y = -window.scrollY;
  }

  // Sync swirling Balatro background shader to the shared cross-site clock
  if (state.bgFilter && state.bgFilter.resources && state.bgFilter.resources.balatroUniforms) {
    if (reduced) {
      state.bgFilter.resources.balatroUniforms.uniforms.uTime = SWIRL_STATIC_PHASE;
    } else if (!state.modalOpen) {
      state.bgFilter.resources.balatroUniforms.uniforms.uTime = sharedSwirlPhase(false);
    }
  }

  const t = performance.now() / 1000;
  const { cardScale, deckW } = state.layout;
  const deckScale = Math.max(0.32, (deckW / CARD_W) * cardScale);
  const selectedKey = effectiveDeckKey();

  // 1. Animate physical playing-card decks + live stack thickness
  const deckCenterIdx = (state.deckRecords.length - 1) / 2;
  for (let i = 0; i < state.deckRecords.length; i += 1) {
    const drec = state.deckRecords[i];
    const isHovered = state.hoveredDeckKey === drec.deck.key;
    const isSelected = selectedKey === drec.deck.key;

    if (drec.pressBounce > 0) {
      drec.pressBounce = Math.max(0, drec.pressBounce - dt * 5.5);
    }
    if (drec.recoil > 0) {
      drec.recoil = Math.max(0, drec.recoil - dt * 9.5);
    }
    if (drec.catchBump > 0) {
      drec.catchBump = Math.max(0, drec.catchBump - dt * 9.0);
    }

    syncDeckVisual(drec, p, dt, reduced);
    if (drec.miniBoard) {
      updateMiniBoard(drec, dt, reduced);
    }

    const bounceOffset = reduced ? 0 : Math.sin(drec.pressBounce * Math.PI) * 4;
    const hoverLift = drec.remainingCount > 0 ? -4 : -2;
    const targetScale = reduced ? 1 : (isHovered ? 1.045 : (isSelected ? 1.015 : 1)) - drec.pressBounce * 0.035;
    const targetY = drec.homeY + (reduced ? 0 : (isHovered ? hoverLift : 0) + bounceOffset);
    const fanOffset = i - deckCenterIdx;
    const targetRot = reduced ? 0 : (isHovered ? fanOffset * 0.028 : fanOffset * 0.015);

    drec.scale += (targetScale - drec.scale) * Math.min(1, dt * 14);
    drec.container.y += (targetY - drec.container.y) * Math.min(1, dt * 14);
    drec.container.rotation += (targetRot - drec.container.rotation) * Math.min(1, dt * 14);
    drec.container.scale.set(drec.scale);
  }

  // 2. Fast magnetic recall: suck cards back into their home deck
  for (let i = state.recallingCards.length - 1; i >= 0; i -= 1) {
    const rec = state.recallingCards[i];
    if (rec.recallDelay > 0) {
      rec.recallDelay -= dt;
      continue;
    }

    rec.recallElapsed += dt;
    const u = Math.min(1, rec.recallElapsed / rec.recallDur);
    // Accelerating magnetic pull into the home deck
    const e = Math.pow(u, 1.55);

    const homeDeck = findDeckRecord(rec.homeDeckKey || rec.deckKey);
    const targetX = homeDeck ? homeDeck.homeX : state.layout.viewportW / 2;
    const targetY = homeDeck ? homeDeck.homeY - homeDeck.visualLift : state.layout.originY + 90;
    const targetRot = homeDeck ? homeDeck.rot : 0;

    const arc = Math.sin(u * Math.PI) * rec.recallArcX;
    rec.x = rec.recallFromX + (targetX - rec.recallFromX) * e + arc;
    rec.y = rec.recallFromY + (targetY - rec.recallFromY) * e;
    rec.rot = rec.recallFromRot + (targetRot + rec.recallSpin - rec.recallFromRot) * e;
    rec.scaleX = rec.recallFromScaleX + (deckScale - rec.recallFromScaleX) * e;
    rec.scaleY = rec.recallFromScaleY + (deckScale - rec.recallFromScaleY) * e;

    rec.container.position.set(rec.x, rec.y);
    rec.container.rotation = rec.rot;
    rec.container.scale.set(rec.scaleX, rec.scaleY);
    rec.container.alpha = u > 0.88 ? Math.max(0.25, 1 - (u - 0.88) / 0.16) : 1;

    if (u >= 1) {
      if (homeDeck) {
        homeDeck.remainingCount = Math.min(homeDeck.totalCount, homeDeck.remainingCount + 1);
        homeDeck.catchBump = 1;
        spawnDeckArrivalSparkles(homeDeck.homeX, homeDeck.homeY - homeDeck.visualLift, rec.accent);
      }
      tabletopSfx.playCardStack(targetX);
      destroyCardRecord(rec);
      state.recallingCards.splice(i, 1);
    }
  }

  // 2b. Fast magnetic recall: swoop Scrabble tiles back into the About mini Scrabble board
  const miniTileScale = Math.max(0.14, (deckW * 0.14) / SCRABBLE_TEX_BASE);
  for (let i = state.recallingScrabbleTiles.length - 1; i >= 0; i -= 1) {
    const tile = state.recallingScrabbleTiles[i];
    if (tile.recallDelay > 0) {
      tile.recallDelay -= dt;
      continue;
    }

    tile.recallElapsed += dt;
    const u = Math.min(1, tile.recallElapsed / tile.recallDur);
    const e = Math.pow(u, 1.55);

    const aboutDeck = findDeckRecord('about');
    const targetX = aboutDeck ? aboutDeck.homeX : state.layout.viewportW / 2;
    const targetY = aboutDeck ? aboutDeck.homeY - aboutDeck.visualLift : state.layout.originY + 90;
    const targetRot = aboutDeck ? aboutDeck.rot : 0;

    const arc = Math.sin(u * Math.PI) * tile.recallArcX;
    tile.x = tile.recallFromX + (targetX - tile.recallFromX) * e + arc;
    tile.y = tile.recallFromY + (targetY - tile.recallFromY) * e;
    tile.rot = tile.recallFromRot + (targetRot + tile.recallSpin - tile.recallFromRot) * e;
    tile.scale = tile.recallFromScale + (miniTileScale - tile.recallFromScale) * e;

    tile.container.position.set(tile.x, tile.y);
    tile.container.rotation = tile.rot;
    tile.container.scale.set(tile.scale);
    tile.container.alpha = u > 0.86 ? Math.max(0.2, 1 - (u - 0.86) / 0.16) : 1;

    if (u >= 1) {
      if (aboutDeck) {
        aboutDeck.remainingCount = Math.min(aboutDeck.totalCount, aboutDeck.remainingCount + 1);
        aboutDeck.catchBump = 1;
        if (i % 6 === 0) {
          spawnDeckArrivalSparkles(aboutDeck.homeX, aboutDeck.homeY - aboutDeck.visualLift, p.peach);
        }
      }
      tabletopSfx.playTileStack(targetX);
      destroyScrabbleTile(tile);
      state.recallingScrabbleTiles.splice(i, 1);
    }
  }

  // Chain the newly requested deck deal once all recalled cards/tiles land in their home deck
  if (state.recallingCards.length === 0 && state.recallingScrabbleTiles.length === 0) {
    if (state.chainDelay > 0) {
      state.chainDelay -= dt;
    } else {
      resolveRecallWaiters();
      if (state.pendingDeck && state.pendingDeck !== 'blog') {
        const nextDeck = state.pendingDeck;
        state.pendingDeck = null;
        state.activeDeck = nextDeck;
        dealDeck(nextDeck);
      }
    }
  }

  // 3. Update sparkle particles
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.sprite.x += pt.vx * dt;
    pt.sprite.y += pt.vy * dt;
    pt.sprite.rotation += pt.vRot * dt;
    const ratio = Math.max(0, pt.life / pt.maxLife);
    pt.sprite.alpha = ratio;
    pt.sprite.scale.set(ratio * 0.9);
    if (pt.life <= 0) {
      pt.sprite.destroy();
      state.particles.splice(i, 1);
    }
  }

  // 4. Sequential deal-out from home deck & idle float
  for (let i = 0; i < state.cardRecords.length; i += 1) {
    const rec = state.cardRecords[i];
    const isHovered = !state.modalOpen && !rec.pickedUp && rec.dealt && (state.hoveredCardId === rec.id || state.focusedCardId === rec.id);

    if (reduced) {
      rec.flipActive = false;
      rec.flipElapsed = 0;
      if (rec.showingBack) {
        rec.showingBack = false;
        rec.cardMesh.texture = rec.texture;
      }
      rec.shadowSprite.scale.set(1, 1);
      rec.shadowSprite.alpha = p.shadowAlpha;
      rec.x = rec.homeX;
      rec.y = rec.homeY;
      rec.rot = rec.baseRot;
      rec.scaleX = isHovered ? cardScale * 1.03 : cardScale;
      rec.scaleY = rec.scaleX;
      rec.tiltX = 0;
      rec.tiltY = 0;
      if (rec.isTilted) {
        applyCardPerspective(rec, 0, 0);
        rec.isTilted = false;
      }
      rec.container.visible = !rec.pickedUp;
      rec.container.position.set(rec.x, rec.y);
      rec.container.rotation = rec.rot;
      rec.container.scale.set(rec.scaleX, rec.scaleY);
      rec.container.zIndex = isHovered ? 200 : 20 + i;
      rec.foilMeshA.alpha = 0;
      rec.foilMeshB.alpha = 0;
      continue;
    }

    // Sequential deck launch stagger
    if (!rec.launched) {
      if (rec.dealDelay > 0) {
        rec.dealDelay -= dt;
        continue;
      }
      rec.launched = true;
      const homeDeck = findDeckRecord(rec.deckKey);
      const launchX = homeDeck ? homeDeck.homeX : state.layout.viewportW / 2;
      const launchY = homeDeck ? homeDeck.homeY - homeDeck.visualLift : state.layout.originY + 90;
      if (homeDeck) {
        homeDeck.remainingCount = Math.max(0, homeDeck.remainingCount - 1);
        homeDeck.recoil = 1;
      }

      const dx = rec.homeX - launchX;
      const flickDir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : (dx > 0 ? 1 : -1);
      const flickDeg = 28 + Math.abs(seeded(i + 11)) * 14;
      rec.x = launchX;
      rec.y = launchY;
      // Gentle dealer wrist flick angled along the card's travel vector
      rec.vx = dx * 0.55 + flickDir * 60;
      rec.vy = -120;
      rec.rot = flickDir * flickDeg * (Math.PI / 180);
      rec.vRot = 0;
      rec.scaleX = deckScale;
      rec.scaleY = deckScale;
      rec.container.position.set(rec.x, rec.y);
      rec.container.rotation = rec.rot;
      rec.container.scale.set(rec.scaleX, rec.scaleY);
      rec.container.visible = true;
      tabletopSfx.playCardDeal(rec.homeX);
    }

    // In-place 360-degree lift, flip, and return animation for clicked Links cards
    if (rec.flipActive) {
      rec.flipElapsed += dt;
      const u = Math.min(1, rec.flipElapsed / LINK_FLIP_SEC);
      const e = u < 0.5
        ? 4 * u * u * u
        : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const angle = e * Math.PI * 2;
      const lift = Math.sin(u * Math.PI);
      const flipScale = cardScale * (1 + lift * 0.14);
      const flipLiftY = -lift * 16;
      const showingBack = angle > Math.PI * 0.5 && angle < Math.PI * 1.5;

      if (showingBack !== rec.showingBack) {
        rec.showingBack = showingBack;
        rec.cardMesh.texture = showingBack ? getCardBackTexture(p) : rec.texture;
      }

      const flipLerp = Math.min(1, dt * 24);
      rec.x += (rec.homeX - rec.x) * flipLerp;
      rec.y += (rec.homeY + flipLiftY - rec.y) * flipLerp;
      rec.vx = 0;
      rec.vy = 0;
      rec.rot += (rec.baseRot * (1 - lift) - rec.rot) * flipLerp;
      rec.vRot = 0;
      rec.scaleX = flipScale;
      rec.scaleY = flipScale;

      rec.container.position.set(rec.x, rec.y);
      rec.container.rotation = rec.rot;
      rec.container.scale.set(rec.scaleX, rec.scaleY);
      rec.container.zIndex = 260;

      const rawRotY = showingBack
        ? angle - Math.PI
        : (angle >= Math.PI * 1.5 ? angle - Math.PI * 2 : angle);
      const maxHalf = Math.PI * 0.5 - 0.035;
      const effRotY = Math.max(-maxHalf, Math.min(maxHalf, rawRotY));
      const effRotX = lift * (7 * (Math.PI / 180));
      applyCardPerspective(rec, effRotX, effRotY);
      rec.isTilted = true;

      const cosMag = Math.abs(Math.cos(angle));
      rec.shadowSprite.x = 0;
      rec.shadowSprite.y = 10 + lift * 18;
      rec.shadowSprite.scale.set(Math.max(0.16, cosMag), 1);
      rec.shadowSprite.alpha = p.shadowAlpha * (1 - lift * 0.25);

      const sheen = p.foilAlpha * 1.2 * lift * cosMag;
      rec.foilMeshA.alpha = sheen;
      rec.foilMeshB.alpha = sheen * 0.5;

      if (u >= 1) {
        rec.flipActive = false;
        rec.flipElapsed = 0;
        if (rec.showingBack) {
          rec.showingBack = false;
          rec.cardMesh.texture = rec.texture;
        }
        rec.tiltX = 0;
        rec.tiltY = 0;
        applyCardPerspective(rec, 0, 0);
        rec.isTilted = false;
        rec.shadowSprite.scale.set(1, 1);
        rec.shadowSprite.alpha = p.shadowAlpha;
      }
      continue;
    }

    // Periodic enticing jiggle on the About Bio hero card
    let jiggleY = 0;
    let jiggleRot = 0;
    let jiggleScale = 1;
    if (rec.isBioHero && rec.dealt && !isHovered && !rec.pickedUp && !state.modalOpen) {
      const cycle = t % 3.0;
      if (cycle < 0.68) {
        const u = cycle / 0.68;
        const env = Math.sin(u * Math.PI);
        jiggleRot = Math.sin(u * Math.PI * 3) * env * (4.4 * (Math.PI / 180));
        jiggleY = -env * 6.5;
        jiggleScale = 1 + env * 0.035;
      }
    }

    // Target idle harmonic float (±4px bob, ±1.6deg sway)
    const bobX = isHovered ? 0 : Math.sin(t * rec.freqX + rec.phaseX) * 3.5;
    const bobY = isHovered ? -8 : Math.cos(t * rec.freqY + rec.phaseY) * 4.0 + jiggleY;
    const targetX = rec.homeX + bobX;
    const targetY = rec.homeY + bobY;

    // Pointer-normalized offset [-1, 1] for Balatro 3D hover tilt
    let nx = 0;
    let ny = 0;
    if (isHovered && state.pointer.active) {
      const screenX = rec.homeX;
      const screenY = rec.homeY - window.scrollY;
      nx = Math.max(-1, Math.min(1, (state.pointer.x - screenX) / (CARD_W * 0.55)));
      ny = Math.max(-1, Math.min(1, (state.pointer.y - screenY) / (CARD_H * 0.55)));
    }

    const idleRot = rec.baseRot + Math.sin(t * 0.95 + rec.phaseRot) * (1.6 * (Math.PI / 180)) + jiggleRot;
    const targetRot = isHovered ? nx * 0.015 : idleRot;

    // Smooth unhurried spring glide for deal-in & gentle float
    const posK = rec.dealt ? (isHovered ? 150 : 62) : 115;
    const posDamp = rec.dealt ? (isHovered ? 18 : 11) : 13.5;
    const rotK = rec.dealt ? 95 : 105;
    const rotDamp = rec.dealt ? 13 : 13.0;

    rec.vx += ((targetX - rec.x) * posK - rec.vx * posDamp) * dt;
    rec.vy += ((targetY - rec.y) * posK - rec.vy * posDamp) * dt;
    rec.x += rec.vx * dt;
    rec.y += rec.vy * dt;

    rec.vRot += ((targetRot - rec.rot) * rotK - rec.vRot * rotDamp) * dt;
    rec.rot += rec.vRot * dt;

    // Mark dealt + burst subtle sparkles when card arrives at its destination
    if (!rec.dealt && Math.hypot(targetX - rec.x, targetY - rec.y) < 18 && Math.hypot(rec.vx, rec.vy) < 190) {
      rec.dealt = true;
      if (!rec.sparkled) {
        rec.sparkled = true;
        spawnDealSparkles(rec.homeX, rec.homeY, rec.accent);
      }
    }

    // Smooth scale-up from deck size during deal + true 3D perspective hover tilt
    const targetScale = cardScale * (isHovered ? 1.06 : jiggleScale);
    const targetTiltY = isHovered ? nx * TILT_MAX_Y : 0;
    const targetTiltX = isHovered ? -ny * TILT_MAX_X : 0;

    const scaleLerp = Math.min(1, dt * (rec.dealt ? 15 : 8.5));
    const lerp = Math.min(1, dt * 15);
    rec.scaleX += (targetScale - rec.scaleX) * scaleLerp;
    rec.scaleY += (targetScale - rec.scaleY) * scaleLerp;
    rec.tiltX += (targetTiltX - rec.tiltX) * lerp;
    rec.tiltY += (targetTiltY - rec.tiltY) * lerp;

    rec.container.position.set(rec.x, rec.y);
    rec.container.rotation = rec.rot;
    rec.container.scale.set(rec.scaleX, rec.scaleY);
    rec.container.zIndex = isHovered ? 200 : (rec.dealt ? 20 + i : 120 + (rec.dealOrder || i));

    // Dynamic shadow offset
    const targetShadowX = isHovered ? -nx * 10 : 0;
    const targetShadowY = isHovered ? 18 - ny * 6 : 10;
    rec.shadowSprite.x += (targetShadowX - rec.shadowSprite.x) * lerp;
    rec.shadowSprite.y += (targetShadowY - rec.shadowSprite.y) * lerp;

    if (Math.abs(rec.tiltX) > 0.0004 || Math.abs(rec.tiltY) > 0.0004) {
      applyCardPerspective(rec, rec.tiltX, rec.tiltY);
      rec.isTilted = true;
    } else if (rec.isTilted) {
      rec.tiltX = 0;
      rec.tiltY = 0;
      applyCardPerspective(rec, 0, 0);
      rec.isTilted = false;
    }

    // Restrained dual-diagonal satin sheen tracking pointer angle across tilted plane
    const targetFoilA = isHovered
      ? p.foilAlpha * Math.max(0.18, Math.min(1, 0.56 + (nx + ny) * 0.36))
      : 0;
    const targetFoilB = isHovered
      ? p.foilAlpha * Math.max(0.18, Math.min(1, 0.56 + (-nx + ny) * 0.36))
      : 0;
    rec.foilMeshA.alpha += (targetFoilA - rec.foilMeshA.alpha) * lerp;
    rec.foilMeshB.alpha += (targetFoilB - rec.foilMeshB.alpha) * lerp;
  }

  // 5. Scrabble About tiles: sequential deal-out, gentle bob/sway, and playful hover lift
  if (state.scrabbleTiles.length > 0) {
    const tileSize = state.layout.tileSize || 44;
    const baseTileScale = tileSize / SCRABBLE_TEX_BASE;
    const hitHalf = tileSize * 0.56;
    const pointerX = state.pointer.x;
    const pointerY = state.pointer.y + window.scrollY;
    const pointerOnStage = state.pointer.active && !state.modalOpen && !state.hoveredDeckKey;
    let nextHoveredTileIdx = -1;

    for (let i = 0; i < state.scrabbleTiles.length; i += 1) {
      const tile = state.scrabbleTiles[i];
      if (reduced) {
        tile.x = tile.homeX;
        tile.y = tile.homeY;
        tile.rot = tile.baseRot;
        tile.scale = baseTileScale;
        tile.container.visible = true;
        tile.container.position.set(tile.x, tile.y);
        tile.container.rotation = tile.rot;
        tile.container.scale.set(tile.scale);
        tile.container.zIndex = 20 + i;
        continue;
      }

      if (!tile.launched) {
        if (tile.dealDelay > 0) {
          tile.dealDelay -= dt;
          continue;
        }
        tile.launched = true;
        const aboutDeck = findDeckRecord('about');
        const launchX = aboutDeck ? aboutDeck.homeX : state.layout.viewportW / 2;
        const launchY = aboutDeck ? aboutDeck.homeY - aboutDeck.visualLift : state.layout.originY + 90;
        if (aboutDeck) {
          aboutDeck.remainingCount = Math.max(0, aboutDeck.remainingCount - 1);
          aboutDeck.recoil = 0.65;
        }

        const dx = tile.homeX - launchX;
        const flickDir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : (dx > 0 ? 1 : -1);
        const flickDeg = 20 + Math.abs(seeded(i + 29)) * 16;
        tile.x = launchX;
        tile.y = launchY;
        tile.vx = dx * 0.72 + flickDir * 48;
        tile.vy = -95;
        tile.rot = flickDir * flickDeg * (Math.PI / 180);
        tile.vRot = 0;
        tile.scale = miniTileScale;
        tile.container.position.set(tile.x, tile.y);
        tile.container.rotation = tile.rot;
        tile.container.scale.set(tile.scale);
        tile.container.visible = true;
      }

      const isHovered = pointerOnStage
        && tile.dealt
        && Math.abs(pointerX - tile.homeX) <= hitHalf
        && Math.abs(pointerY - tile.homeY) <= hitHalf;
      if (isHovered && nextHoveredTileIdx === -1) {
        nextHoveredTileIdx = i;
      }

      const hoverNx = isHovered
        ? Math.max(-1, Math.min(1, (pointerX - tile.homeX) / hitHalf))
        : 0;

      const bobY = isHovered ? -7 : Math.sin(t * tile.freqY + tile.phaseY) * 2.0;
      const targetX = tile.homeX;
      const targetY = tile.homeY + bobY;
      const swayRot = Math.sin(t * tile.freqRot + tile.phaseRot) * (1.5 * (Math.PI / 180));
      const targetRot = isHovered
        ? hoverNx * (8.5 * (Math.PI / 180)) + (i % 2 === 0 ? 0.04 : -0.04)
        : tile.baseRot + swayRot;

      const posK = tile.dealt ? (isHovered ? 180 : 75) : 135;
      const posDamp = tile.dealt ? (isHovered ? 18 : 12) : 15;
      const rotK = tile.dealt ? 110 : 120;
      const rotDamp = tile.dealt ? 14 : 14;

      tile.vx += ((targetX - tile.x) * posK - tile.vx * posDamp) * dt;
      tile.vy += ((targetY - tile.y) * posK - tile.vy * posDamp) * dt;
      tile.x += tile.vx * dt;
      tile.y += tile.vy * dt;

      if (!tile.landSfxPlayed && Math.hypot(targetX - tile.x, targetY - tile.y) < 32) {
        tile.landSfxPlayed = true;
        tabletopSfx.playTileDeal(tile.homeX);
      }

      tile.vRot += ((targetRot - tile.rot) * rotK - tile.vRot * rotDamp) * dt;
      tile.rot += tile.vRot * dt;

      if (!tile.dealt && Math.hypot(targetX - tile.x, targetY - tile.y) < 14 && Math.hypot(tile.vx, tile.vy) < 180) {
        tile.dealt = true;
        if (!tile.sparkled) {
          tile.sparkled = true;
          if (i % 7 === 0) {
            spawnDeckArrivalSparkles(tile.homeX, tile.homeY, p.peach);
          }
        }
      }

      const targetScale = baseTileScale * (isHovered ? 1.16 : 1);
      const scaleLerp = Math.min(1, dt * (tile.dealt ? 16 : 10));
      tile.scale += (targetScale - tile.scale) * scaleLerp;

      tile.container.position.set(tile.x, tile.y);
      tile.container.rotation = tile.rot;
      tile.container.scale.set(tile.scale);
      tile.container.zIndex = isHovered ? 220 : (tile.dealt ? 20 + i : 120 + i);

      const shadowLerp = Math.min(1, dt * 15);
      const targetShX = isHovered ? -hoverNx * 5 : 0;
      const targetShY = isHovered ? 11 : 5;
      tile.shadowSprite.x += (targetShX - tile.shadowSprite.x) * shadowLerp;
      tile.shadowSprite.y += (targetShY - tile.shadowSprite.y) * shadowLerp;
    }

    if (nextHoveredTileIdx !== state.hoveredTileIdx) {
      state.hoveredTileIdx = nextHoveredTileIdx;
      if (
        nextHoveredTileIdx >= 0
        && !state.modalOpen
        && state.modalPhase === 'closed'
        && performance.now() >= state.suppressHoverSfxUntil
      ) {
        tabletopSfx.playTileHover(state.scrabbleTiles[nextHoveredTileIdx].homeX);
      }
    }
  } else {
    state.hoveredTileIdx = -1;
  }
}

// ---------------------------------------------------------------------------
// Detail Modal (minimal HTML layer with full project/link/media details)
// ---------------------------------------------------------------------------

function extractSVGThemeFills(rawSVG) {
  const result = { light: '', dark: '' };
  if (!rawSVG || typeof rawSVG !== 'string') {
    return result;
  }
  const styleMatch = rawSVG.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  if (!styleMatch) {
    return result;
  }
  const css = styleMatch[1];
  const darkMatch = css.match(/prefers-color-scheme\s*:\s*dark[\s\S]*?fill\s*:\s*(#[0-9a-f]{3,8})/i);
  const withoutDark = css.replace(/@media[^{]*\{[\s\S]*?\}\s*\}/gi, '');
  const lightMatch = withoutDark.match(/fill\s*:\s*(#[0-9a-f]{3,8})/i);
  if (lightMatch) {
    result.light = lightMatch[1];
  }
  if (darkMatch) {
    result.dark = darkMatch[1];
  } else if (result.light) {
    result.dark = result.light;
  }
  return result;
}

function mountSVG(container, rawSVG, opts) {
  if (!container || !rawSVG || typeof rawSVG !== 'string') {
    return false;
  }
  try {
    svgMountSeq += 1;
    const suffix = `-m${svgMountSeq}`;
    let uniqueSVG = rawSVG
      .replace(/id="(vlogo-[^"]+)"/g, `id="$1${suffix}"`)
      .replace(/url\(#(vlogo-[^)]+)\)/g, `url(#$1${suffix})`)
      .replace(/href="#(vlogo-[^"]+)"/g, `href="#$1${suffix}"`);
    if (/^<svg\b(?![^>]*\bxmlns=)/i.test(uniqueSVG.trim())) {
      uniqueSVG = uniqueSVG.replace(/^(\s*<svg\b)/i, '$1 xmlns="http://www.w3.org/2000/svg"');
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(uniqueSVG, 'image/svg+xml');
    const svgRoot = doc.documentElement;
    if (!svgRoot || svgRoot.nodeName.toLowerCase() !== 'svg' || svgRoot.querySelector('parsererror')) {
      return false;
    }
    const imported = document.importNode(svgRoot, true);
    if (opts && opts.stripStyle) {
      for (const st of Array.from(imported.querySelectorAll('style'))) {
        st.remove();
      }
    }
    imported.setAttribute('aria-hidden', 'true');
    imported.setAttribute('focusable', 'false');
    container.appendChild(imported);
    return true;
  } catch (_) {
    return false;
  }
}

function mountArtworkDOM(container, item) {
  if (item.cover_url && isSafeImageURI(item.cover_url)) {
    container.classList.add('is-cover');
    if (item.isAvatar) {
      container.classList.add('is-avatar');
    }
    const coverImg = document.createElement('img');
    coverImg.src = item.cover_url;
    coverImg.alt = '';
    coverImg.loading = 'lazy';
    coverImg.decoding = 'async';
    coverImg.addEventListener('error', () => {
      container.textContent = '';
      container.classList.remove('is-cover');
      if (item.icon_svg) {
        container.classList.add('is-brand-icon');
        mountSVG(container, item.icon_svg);
      }
    });
    container.appendChild(coverImg);
    return;
  }
  if (item.logo_svg && mountSVG(container, item.logo_svg)) {
    return;
  }
  if (item.logo_data_uri && isSafeImageURI(item.logo_data_uri)) {
    const img = document.createElement('img');
    img.src = item.logo_data_uri;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    container.appendChild(img);
    return;
  }
  if (item.icon_svg) {
    container.classList.add('is-brand-icon');
    mountSVG(container, item.icon_svg);
  }
}

function stopActiveMediaPlayer() {
  state.podcastAudioPlaying = false;
  if (typeof state.mediaCleanup === 'function') {
    const fn = state.mediaCleanup;
    state.mediaCleanup = null;
    try {
      fn();
    } catch (_) {
      // Ignore cleanup errors on already-released media handles.
    }
  }
}

function getSavedVolume() {
  try {
    const raw = window.localStorage.getItem('wimpys-world-volume');
    if (raw !== null) {
      const parsed = parseFloat(raw);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        return parsed;
      }
    }
  } catch (_) {
    // Ignore storage access errors.
  }
  return 0.85;
}

function saveVolume(val) {
  try {
    window.localStorage.setItem('wimpys-world-volume', String(Math.max(0, Math.min(1, val))));
  } catch (_) {
    // Ignore storage access errors.
  }
}

function formatAudioTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) {
    return '00:00';
  }
  const total = Math.floor(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const rem = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
}

function makePlayerIconSVG(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const add = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.appendChild(node);
  };

  if (kind === 'play') {
    add('path', { d: 'M8 5.2v13.6L19 12 8 5.2Z', fill: 'currentColor' });
  } else if (kind === 'pause') {
    add('rect', { x: '6.5', y: '5', width: '4', height: '14', rx: '1.2', fill: 'currentColor' });
    add('rect', { x: '13.5', y: '5', width: '4', height: '14', rx: '1.2', fill: 'currentColor' });
  } else if (kind === 'reset') {
    add('path', {
      d: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9M4.5 4.5V9H9',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
  } else if (kind === 'muted') {
    add('path', { d: 'M11 5 6 9H2v6h4l5 4V5Z', fill: 'currentColor' });
    add('path', {
      d: 'm15.5 9.5 5 5m0-5-5 5',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
    });
  } else {
    add('path', { d: 'M11 5 6 9H2v6h4l5 4V5Z', fill: 'currentColor' });
    add('path', {
      d: 'M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.9',
      'stroke-linecap': 'round',
    });
  }
  return svg;
}

function setRangeProgress(input, ratio) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  input.style.setProperty('--range-pct', `${(clamped * 100).toFixed(2)}%`);
}

function buildPodcastAudioPlayer(audioURL, eyebrowText, durationHint) {
  const wrap = el('div', 'media-player');
  wrap.dataset.playerKind = 'podcast-audio';
  wrap.addEventListener('click', (ev) => {
    ev.stopPropagation();
  });

  const top = el('div', 'player-top');
  top.appendChild(el('span', 'player-eyebrow', eyebrowText));
  wrap.appendChild(top);

  const center = el('div', 'player-center-controls');
  const playBtn = el('button', 'player-play-btn');
  playBtn.type = 'button';
  playBtn.setAttribute('aria-label', 'Play episode');
  playBtn.setAttribute('aria-pressed', 'false');
  playBtn.appendChild(makePlayerIconSVG('play'));
  center.appendChild(playBtn);
  wrap.appendChild(center);

  const progWrap = el('div', 'player-progress-wrap');
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.className = 'player-range player-seek';
  seek.min = '0';
  seek.max = '1000';
  seek.step = '1';
  seek.value = '0';
  seek.setAttribute('aria-label', 'Episode playback position');
  setRangeProgress(seek, 0);

  const times = el('div', 'player-times');
  const elapsedEl = el('span', '', '00:00');
  let durationLabel = durationHint || '--:--';
  const totalEl = el('span', '', durationLabel);
  times.appendChild(elapsedEl);
  times.appendChild(totalEl);
  progWrap.appendChild(seek);
  progWrap.appendChild(times);
  wrap.appendChild(progWrap);

  const volRow = el('div', 'player-volume-row');
  const muteBtn = el('button', 'player-mute-btn');
  muteBtn.type = 'button';
  muteBtn.setAttribute('aria-label', 'Mute audio');

  const volInput = document.createElement('input');
  volInput.type = 'range';
  volInput.className = 'player-range player-vol';
  volInput.min = '0';
  volInput.max = '1';
  volInput.step = '0.05';
  const initVol = getSavedVolume();
  volInput.value = String(initVol);
  volInput.setAttribute('aria-label', 'Audio volume');
  setRangeProgress(volInput, initVol);

  const volLabel = el('span', 'player-vol-label', `${Math.round(initVol * 100)}%`);
  volRow.appendChild(muteBtn);
  volRow.appendChild(volInput);
  volRow.appendChild(volLabel);
  wrap.appendChild(volRow);

  const statusEl = el('p', 'player-status sr-only');
  statusEl.setAttribute('aria-live', 'polite');
  statusEl.setAttribute('aria-atomic', 'true');
  wrap.appendChild(statusEl);

  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = initVol;

  let isDragging = false;
  let lastNonZeroVol = initVol > 0 ? initVol : 0.85;
  let disposed = false;
  let hasAttemptedPlay = false;
  let statusMessage = '';

  const setStatus = (msg) => {
    statusMessage = msg ? String(msg) : '';
    statusEl.textContent = statusMessage;
    totalEl.textContent = statusMessage || durationLabel;
  };

  const syncPlayButton = (playing) => {
    playBtn.textContent = '';
    playBtn.appendChild(makePlayerIconSVG(playing ? 'pause' : 'play'));
    playBtn.setAttribute('aria-label', playing ? 'Pause episode' : 'Play episode');
    playBtn.setAttribute('aria-pressed', String(playing));
  };

  const syncVolumeUI = () => {
    const effective = audio.muted ? 0 : audio.volume;
    muteBtn.textContent = '';
    muteBtn.appendChild(makePlayerIconSVG(effective <= 0.001 ? 'muted' : 'volume'));
    muteBtn.setAttribute('aria-label', effective <= 0.001 ? 'Unmute audio' : 'Mute audio');
    volInput.value = String(effective);
    setRangeProgress(volInput, effective);
    volLabel.textContent = `${Math.round(effective * 100)}%`;
  };
  syncVolumeUI();

  playBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (disposed) {
      return;
    }
    if (audio.paused) {
      hasAttemptedPlay = true;
      if (!audio.src) {
        audio.src = audioURL;
      }
      setStatus('Loading audio...');
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!disposed) {
              setStatus('');
              syncPlayButton(true);
            }
          })
          .catch(() => {
            if (!disposed) {
              syncPlayButton(false);
              setStatus('Unable to start audio playback.');
            }
          });
      }
    } else {
      audio.pause();
      syncPlayButton(false);
      setStatus('');
    }
  });

  seek.addEventListener('pointerdown', () => {
    isDragging = true;
  });
  seek.addEventListener('input', () => {
    const frac = Number(seek.value) / 1000;
    setRangeProgress(seek, frac);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      elapsedEl.textContent = formatAudioTime(frac * audio.duration);
    }
  });
  const commitSeek = () => {
    isDragging = false;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      const frac = Number(seek.value) / 1000;
      audio.currentTime = Math.max(0, Math.min(audio.duration, frac * audio.duration));
    }
  };
  seek.addEventListener('change', commitSeek);
  seek.addEventListener('pointerup', commitSeek);

  volInput.addEventListener('input', () => {
    const v = Math.max(0, Math.min(1, parseFloat(volInput.value) || 0));
    audio.muted = v <= 0.001;
    audio.volume = v;
    if (v > 0.001) {
      lastNonZeroVol = v;
      saveVolume(v);
    }
    syncVolumeUI();
  });

  muteBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (audio.muted || audio.volume <= 0.001) {
      audio.muted = false;
      audio.volume = lastNonZeroVol;
      saveVolume(lastNonZeroVol);
    } else {
      lastNonZeroVol = audio.volume;
      audio.muted = true;
    }
    syncVolumeUI();
  });

  audio.addEventListener('loadedmetadata', () => {
    if (disposed) {
      return;
    }
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      durationLabel = formatAudioTime(audio.duration);
      if (!statusMessage) {
        totalEl.textContent = durationLabel;
      }
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (disposed || isDragging || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }
    const frac = Math.max(0, Math.min(1, audio.currentTime / audio.duration));
    seek.value = String(Math.round(frac * 1000));
    setRangeProgress(seek, frac);
    elapsedEl.textContent = formatAudioTime(audio.currentTime);
  });

  audio.addEventListener('playing', () => {
    if (!disposed) {
      state.podcastAudioPlaying = true;
      setStatus('');
      syncPlayButton(true);
    }
  });

  audio.addEventListener('waiting', () => {
    if (!disposed && !audio.paused) {
      setStatus('Buffering...');
    }
  });

  audio.addEventListener('pause', () => {
    if (!disposed) {
      state.podcastAudioPlaying = false;
      syncPlayButton(false);
    }
  });

  audio.addEventListener('ended', () => {
    if (!disposed) {
      state.podcastAudioPlaying = false;
      syncPlayButton(false);
      seek.value = '0';
      setRangeProgress(seek, 0);
      elapsedEl.textContent = '00:00';
      setStatus('');
    }
  });

  audio.addEventListener('error', () => {
    if (!disposed && hasAttemptedPlay) {
      state.podcastAudioPlaying = false;
      syncPlayButton(false);
      setStatus('Audio stream unavailable.');
    }
  });

  state.mediaCleanup = () => {
    disposed = true;
    state.podcastAudioPlaying = false;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };

  return wrap;
}

function splitSpeechChunks(rawText, maxLen) {
  const cleaned = String(rawText || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return [];
  }
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks = [];

  for (const sentence of sentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }
    const words = sentence.split(/\s+/);
    let buf = '';
    for (const word of words) {
      const candidate = buf ? `${buf} ${word}` : word;
      if (candidate.length <= maxLen || !buf) {
        buf = candidate;
      } else {
        chunks.push(buf);
        buf = word;
      }
    }
    if (buf) {
      chunks.push(buf);
    }
  }
  return chunks;
}

function pickSpeechVoice(synth) {
  if (!synth || typeof synth.getVoices !== 'function') {
    return null;
  }
  const voices = synth.getVoices() || [];
  if (voices.length === 0) {
    return null;
  }
  return (
    voices.find((v) => /^en-GB/i.test(v.lang) && /natural|neural|google|serena|daniel|martha/i.test(v.name))
    || voices.find((v) => /^en-GB/i.test(v.lang))
    || voices.find((v) => /^en/i.test(v.lang))
    || voices[0]
  );
}

function extractArticleSpeechText(html, fallbackTitle) {
  if (!html || typeof window.DOMParser !== 'function') {
    return '';
  }
  const doc = new window.DOMParser().parseFromString(html, 'text/html');
  const prose = doc.querySelector('.post-sheet .prose') || doc.querySelector('.prose');
  if (!prose) {
    return '';
  }
  const clone = prose.cloneNode(true);
  const skip = clone.querySelectorAll('pre, .highlight, script, style, noscript, iframe, svg, button, .code-header');
  for (let i = 0; i < skip.length; i += 1) {
    if (skip[i].parentNode) {
      skip[i].parentNode.removeChild(skip[i]);
    }
  }
  const blocks = clone.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote');
  const pieces = [];
  for (let b = 0; b < blocks.length; b += 1) {
    const node = blocks[b];
    if ((node.tagName === 'BLOCKQUOTE' || node.tagName === 'LI') && node.querySelector('p')) {
      continue;
    }
    let txt = String(node.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt) {
      continue;
    }
    if (!/[.!?:;]$/.test(txt)) {
      txt += '.';
    }
    pieces.push(txt);
  }
  const combined = pieces.length > 0
    ? pieces.join(' ')
    : String(clone.textContent || '').replace(/\s+/g, ' ').trim();
  if (!combined) {
    return '';
  }
  let titlePrefix = String(fallbackTitle || '').trim();
  if (titlePrefix && combined.toLowerCase().indexOf(titlePrefix.toLowerCase()) !== 0) {
    if (!/[.!?]$/.test(titlePrefix)) {
      titlePrefix += '.';
    }
    return `${titlePrefix} ${combined}`;
  }
  return combined;
}

function buildBlogSpeechPlayer(speechText, postUrl, postTitle) {
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
    return null;
  }
  let chunks = splitSpeechChunks(speechText, 210);
  if (chunks.length === 0) {
    return null;
  }

  const synth = window.speechSynthesis;
  const wrap = el('div', 'media-player');
  wrap.dataset.playerKind = 'blog-tts';
  wrap.dataset.ttsParts = String(chunks.length);
  wrap.dataset.ttsFullLoaded = 'false';
  wrap.addEventListener('click', (ev) => {
    ev.stopPropagation();
  });

  const rates = [1, 1.25, 1.5];
  let rateIdx = 0;

  const top = el('div', 'player-top');
  top.appendChild(el('span', 'player-eyebrow', 'Listen · Text-to-Speech'));
  const rateBtn = el('button', 'player-rate-btn', '1x');
  rateBtn.type = 'button';
  rateBtn.setAttribute('aria-label', 'Reading speed');
  top.appendChild(rateBtn);
  wrap.appendChild(top);

  const center = el('div', 'player-center-controls');
  const playBtn = el('button', 'player-play-btn');
  playBtn.type = 'button';
  playBtn.setAttribute('aria-label', 'Read post aloud');
  playBtn.setAttribute('aria-pressed', 'false');
  playBtn.appendChild(makePlayerIconSVG('play'));

  const resetBtn = el('button', 'player-reset-btn');
  resetBtn.type = 'button';
  resetBtn.hidden = true;
  resetBtn.setAttribute('aria-label', 'Restart reading from beginning');
  resetBtn.appendChild(makePlayerIconSVG('reset'));

  center.appendChild(playBtn);
  center.appendChild(resetBtn);
  wrap.appendChild(center);

  const progWrap = el('div', 'player-progress-wrap');
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.className = 'player-range player-seek';
  seek.min = '0';
  seek.max = String(Math.max(0, chunks.length - 1));
  seek.step = '1';
  seek.value = '0';
  seek.setAttribute('aria-label', 'Reading progress');
  setRangeProgress(seek, 0);

  const times = el('div', 'player-times');
  const elapsedEl = el('span', '', `Part 1 / ${chunks.length}`);
  const totalEl = el('span', '', `${chunks.length} ${chunks.length === 1 ? 'part' : 'parts'}`);
  times.appendChild(elapsedEl);
  times.appendChild(totalEl);
  progWrap.appendChild(seek);
  progWrap.appendChild(times);
  wrap.appendChild(progWrap);

  const volRow = el('div', 'player-volume-row');
  const muteBtn = el('button', 'player-mute-btn');
  muteBtn.type = 'button';
  muteBtn.setAttribute('aria-label', 'Mute speech');

  const volInput = document.createElement('input');
  volInput.type = 'range';
  volInput.className = 'player-range player-vol';
  volInput.min = '0';
  volInput.max = '1';
  volInput.step = '0.05';
  let volume = getSavedVolume();
  let muted = volume <= 0.001;
  let lastNonZeroVol = volume > 0 ? volume : 0.85;
  volInput.value = String(volume);
  volInput.setAttribute('aria-label', 'Speech volume');
  setRangeProgress(volInput, volume);

  const volLabel = el('span', 'player-vol-label', `${Math.round(volume * 100)}%`);
  volRow.appendChild(muteBtn);
  volRow.appendChild(volInput);
  volRow.appendChild(volLabel);
  wrap.appendChild(volRow);

  const statusEl = el('p', 'player-status sr-only');
  statusEl.setAttribute('aria-live', 'polite');
  statusEl.setAttribute('aria-atomic', 'true');
  wrap.appendChild(statusEl);

  let currentIdx = 0;
  let isPlaying = false;
  let runToken = 0;
  let disposed = false;
  let fullLoaded = false;
  let loadingFull = false;
  let fetchToken = 0;
  let statusMessage = '';
  let resolvedPostUrl = '';
  if (postUrl && isSafeURL(postUrl)) {
    try {
      resolvedPostUrl = new URL(postUrl, window.location.href).href;
    } catch (_) {
      resolvedPostUrl = '';
    }
  }

  const isSameOriginUrl = (url) => {
    if (!url) {
      return false;
    }
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch (_) {
      return false;
    }
  };

  const formatPartCount = () => `${chunks.length} ${chunks.length === 1 ? 'part' : 'parts'}`;

  const setStatus = (msg) => {
    statusMessage = msg ? String(msg) : '';
    statusEl.textContent = statusMessage;
    totalEl.textContent = statusMessage || formatPartCount();
  };

  const syncPlayUI = () => {
    playBtn.textContent = '';
    playBtn.appendChild(makePlayerIconSVG(isPlaying ? 'pause' : 'play'));
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause reading' : 'Read post aloud');
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    resetBtn.hidden = !isPlaying && currentIdx === 0;
  };

  const syncProgressUI = () => {
    const denom = Math.max(1, chunks.length - 1);
    const ratio = chunks.length <= 1 ? (isPlaying ? 1 : 0) : currentIdx / denom;
    seek.max = String(Math.max(0, chunks.length - 1));
    seek.value = String(currentIdx);
    setRangeProgress(seek, ratio);
    elapsedEl.textContent = `Part ${currentIdx + 1} / ${chunks.length}`;
    totalEl.textContent = statusMessage || formatPartCount();
    wrap.dataset.ttsParts = String(chunks.length);
  };

  const syncVolumeUI = () => {
    const eff = muted ? 0 : volume;
    muteBtn.textContent = '';
    muteBtn.appendChild(makePlayerIconSVG(eff <= 0.001 ? 'muted' : 'volume'));
    muteBtn.setAttribute('aria-label', eff <= 0.001 ? 'Unmute speech' : 'Mute speech');
    volInput.value = String(eff);
    setRangeProgress(volInput, eff);
    volLabel.textContent = `${Math.round(eff * 100)}%`;
  };
  syncVolumeUI();
  syncProgressUI();

  const speakFrom = (index) => {
    if (disposed) {
      return;
    }
    const token = ++runToken;
    synth.cancel();

    if (index >= chunks.length) {
      isPlaying = false;
      currentIdx = 0;
      syncPlayUI();
      syncProgressUI();
      setStatus('');
      return;
    }

    currentIdx = index;
    isPlaying = true;
    syncPlayUI();
    syncProgressUI();
    setStatus('');

    const utter = new window.SpeechSynthesisUtterance(chunks[index]);
    const voice = pickSpeechVoice(synth);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = 'en-GB';
    }
    utter.rate = rates[rateIdx];
    utter.volume = muted ? 0 : volume;

    utter.onend = () => {
      if (disposed || token !== runToken) {
        return;
      }
      speakFrom(index + 1);
    };

    utter.onerror = (ev) => {
      if (disposed || token !== runToken) {
        return;
      }
      if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) {
        return;
      }
      isPlaying = false;
      syncPlayUI();
      setStatus('No browser speech voice available.');
    };

    synth.speak(utter);
  };

  const loadFullArticleAndSpeak = () => {
    loadingFull = true;
    const myFetchToken = ++fetchToken;
    setStatus('Loading full post…');

    window.fetch(resolvedPostUrl, { credentials: 'same-origin' })
      .then((resp) => {
        if (!resp || !resp.ok) {
          throw new Error(`HTTP ${resp ? resp.status : 'error'}`);
        }
        return resp.text();
      })
      .then((html) => {
        if (disposed || myFetchToken !== fetchToken) {
          return;
        }
        const fullText = extractArticleSpeechText(html, postTitle);
        const fullChunks = fullText ? splitSpeechChunks(fullText, 210) : [];
        if (fullChunks.length > 0) {
          chunks = fullChunks;
          currentIdx = Math.min(currentIdx, chunks.length - 1);
          wrap.dataset.ttsFullLoaded = 'true';
        }
        fullLoaded = true;
        loadingFull = false;
        syncProgressUI();
        speakFrom(currentIdx);
      })
      .catch(() => {
        if (disposed || myFetchToken !== fetchToken) {
          return;
        }
        fullLoaded = true;
        loadingFull = false;
        speakFrom(currentIdx);
      });
  };

  playBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (disposed) {
      return;
    }
    if (loadingFull) {
      fetchToken += 1;
      loadingFull = false;
      setStatus('');
      return;
    }
    if (isPlaying) {
      runToken += 1;
      synth.cancel();
      isPlaying = false;
      syncPlayUI();
      setStatus('');
    } else if (!fullLoaded && typeof window.fetch === 'function' && isSameOriginUrl(resolvedPostUrl)) {
      loadFullArticleAndSpeak();
    } else {
      speakFrom(currentIdx);
    }
  });

  resetBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (disposed) {
      return;
    }
    fetchToken += 1;
    loadingFull = false;
    runToken += 1;
    synth.cancel();
    currentIdx = 0;
    isPlaying = false;
    syncPlayUI();
    syncProgressUI();
    setStatus('');
  });

  rateBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    rateIdx = (rateIdx + 1) % rates.length;
    rateBtn.textContent = `${rates[rateIdx]}x`;
    if (isPlaying) {
      speakFrom(currentIdx);
    }
  });

  seek.addEventListener('input', () => {
    currentIdx = Math.max(0, Math.min(chunks.length - 1, parseInt(seek.value, 10) || 0));
    syncProgressUI();
  });

  seek.addEventListener('change', () => {
    currentIdx = Math.max(0, Math.min(chunks.length - 1, parseInt(seek.value, 10) || 0));
    syncProgressUI();
    if (isPlaying) {
      speakFrom(currentIdx);
    }
  });

  volInput.addEventListener('input', () => {
    const v = Math.max(0, Math.min(1, parseFloat(volInput.value) || 0));
    volume = v;
    muted = v <= 0.001;
    if (v > 0.001) {
      lastNonZeroVol = v;
      saveVolume(v);
    }
    syncVolumeUI();
    if (isPlaying) {
      speakFrom(currentIdx);
    }
  });

  muteBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (muted || volume <= 0.001) {
      muted = false;
      volume = lastNonZeroVol;
      saveVolume(lastNonZeroVol);
    } else {
      lastNonZeroVol = volume;
      muted = true;
    }
    syncVolumeUI();
    if (isPlaying) {
      speakFrom(currentIdx);
    }
  });

  state.mediaCleanup = () => {
    disposed = true;
    fetchToken += 1;
    loadingFull = false;
    runToken += 1;
    isPlaying = false;
    synth.cancel();
  };

  return wrap;
}

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

function isValidYouTubeVideoID(raw) {
  return typeof raw === 'string' && YOUTUBE_VIDEO_ID_RE.test(raw);
}

function buildYouTubeVideoPlayer(videoID, title) {
  if (!isValidYouTubeVideoID(videoID)) {
    return null;
  }

  const wrap = el('div', 'video-embed');
  wrap.dataset.playerKind = 'youtube-embed';
  wrap.addEventListener('click', (ev) => {
    ev.stopPropagation();
  });

  const iframe = document.createElement('iframe');
  iframe.className = 'video-embed-frame';
  iframe.src = `https://www.youtube-nocookie.com/embed/${videoID}`;
  iframe.title = title ? `${title} - YouTube video player` : 'YouTube video player';
  iframe.loading = 'lazy';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  iframe.allowFullscreen = true;

  wrap.appendChild(iframe);

  state.mediaCleanup = () => {
    iframe.src = 'about:blank';
    iframe.remove();
    wrap.textContent = '';
  };

  return wrap;
}

function makeActionIconSVG(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const add = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.appendChild(node);
  };

  if (kind === 'github') {
    add('path', {
      d: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
      fill: 'currentColor',
    });
  } else if (kind === 'globe') {
    add('circle', { cx: '12', cy: '12', r: '9.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.9' });
    add('ellipse', { cx: '12', cy: '12', rx: '4.2', ry: '9.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8' });
    add('line', { x1: '2.8', y1: '12', x2: '21.2', y2: '12', stroke: 'currentColor', 'stroke-width': '1.8' });
  } else if (kind === 'package') {
    add('path', {
      d: 'M12 2.5 20.5 7.2v9.6L12 21.5 3.5 16.8V7.2L12 2.5Z',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.9',
      'stroke-linejoin': 'round',
    });
    add('path', {
      d: 'M3.8 7.4 12 12l8.2-4.6M12 12v9.3M7.8 4.9 16.2 9.6',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
  }
  return svg;
}

function actionLinkWithIcon(href, className, iconKind, label) {
  const a = linkEl(href, className);
  const iconWrap = el('span', 'action-btn-icon');
  iconWrap.appendChild(makeActionIconSVG(iconKind));
  a.appendChild(iconWrap);
  a.appendChild(document.createTextNode(label));
  return a;
}

function buildSubscribeGrid(links) {
  const grid = el('div', 'subscribe-tile-grid');
  for (const sub of links) {
    const tile = linkEl(sub.url, 'subscribe-tile');
    const accentKey = String(sub.accent || '').toLowerCase().trim();
    if (accentKey) {
      tile.dataset.subscribeAccent = accentKey;
    }
    if (sub.icon) {
      tile.dataset.subscribeIcon = String(sub.icon).toLowerCase().trim();
    }
    if (sub.icon_svg) {
      const iconSpan = el('span', 'subscribe-tile-icon');
      mountSVG(iconSpan, sub.icon_svg);
      tile.appendChild(iconSpan);
    }
    tile.appendChild(el('span', 'subscribe-tile-label', sub.label));
    grid.appendChild(tile);
  }
  return grid;
}

function resolveHostKey(hostRef) {
  const key = String((hostRef && hostRef.name) || '').toLowerCase().trim();
  if (HOST_META[key]) {
    return key;
  }
  const sub = String((hostRef && hostRef.host) || '').split('.')[0].toLowerCase().trim();
  if (HOST_META[sub]) {
    return sub;
  }
  return key || sub;
}

function resolveHostMeta(hostRef) {
  const key = resolveHostKey(hostRef);
  if (HOST_META[key]) {
    return HOST_META[key];
  }
  return {
    label: (hostRef.name || hostRef.host || 'PKG').toUpperCase(),
    subtitle: hostRef.host || 'Package repository',
  };
}

function resolveBlogTagLinks(item) {
  if (Array.isArray(item && item.tagLinks) && item.tagLinks.length > 0) {
    return item.tagLinks.filter((entry) => entry && entry.name && entry.url);
  }
  const tags = Array.isArray(item && item.tags) ? item.tags.filter(Boolean) : [];
  return tags.map((name) => {
    const slug = String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return {
      name: String(name),
      url: `/blog/tags/${encodeURIComponent(slug || String(name))}/`,
    };
  });
}

function buildModalHeader(deckKey, item, primaryURL) {
  const header = el('div', 'modal-header');
  const titleGroup = el('div', 'modal-title-group');

  const art = el('div', 'modal-art');
  mountArtworkDOM(art, item);
  if (primaryURL && isSafeURL(primaryURL)) {
    const artLink = linkEl(primaryURL, 'modal-art-link');
    artLink.setAttribute('aria-label', `Open ${item.name || item.title || 'item'}`);
    artLink.appendChild(art);
    titleGroup.appendChild(artLink);
  } else {
    titleGroup.appendChild(art);
  }

  const titleCol = el('div', 'modal-title-col');
  const titleText = item.name || item.title || 'Details';
  const h2 = el('h2', 'modal-title');
  h2.id = 'modal-title';
  if (primaryURL && isSafeURL(primaryURL)) {
    if (deckKey === 'blog') {
      const titleLink = linkEl(primaryURL, 'modal-title-link');
      titleLink.appendChild(document.createTextNode(`${titleText} `));
      const arrow = el('span', 'modal-title-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');
      titleLink.appendChild(arrow);
      h2.appendChild(titleLink);
    } else if (deckKey === 'projects') {
      const titleLink = linkEl(primaryURL, 'modal-title-link');
      titleLink.appendChild(document.createTextNode(`${titleText} `));
      const arrow = el('span', 'modal-title-arrow modal-title-arrow--ext', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      titleLink.appendChild(arrow);
      h2.appendChild(titleLink);
    } else {
      h2.appendChild(linkEl(primaryURL, 'modal-title-link', titleText));
    }
  } else {
    h2.textContent = titleText;
  }
  titleCol.appendChild(h2);

  if (deckKey === 'projects') {
    if (item.full_name) {
      if (item.repo_url && isSafeURL(item.repo_url)) {
        const repoLink = linkEl(item.repo_url, 'modal-eyebrow-link');
        repoLink.appendChild(document.createTextNode(`${item.full_name} `));
        const repoArrow = el('span', 'modal-eyebrow-arrow', '↗');
        repoArrow.setAttribute('aria-hidden', 'true');
        repoLink.appendChild(repoArrow);
        titleCol.appendChild(repoLink);
      } else {
        titleCol.appendChild(el('p', 'modal-eyebrow', item.full_name));
      }
    }
  } else if (deckKey === 'links') {
    const row = el('div', 'modal-eyebrow-row');
    row.appendChild(el('span', 'modal-category-badge', item.category || 'Link'));
    if (item.host_label) {
      row.appendChild(el('span', 'modal-eyebrow', item.host_label));
    }
    titleCol.appendChild(row);
  } else if (deckKey === 'media' || deckKey === 'blog') {
    const eyebrow = el('p', 'modal-eyebrow');
    const appendPart = (part) => {
      if (eyebrow.childNodes.length > 0) {
        eyebrow.appendChild(document.createTextNode(' · '));
      }
      if (typeof part === 'string') {
        eyebrow.appendChild(document.createTextNode(part));
      } else if (part) {
        eyebrow.appendChild(part);
      }
    };
    appendPart(item.category || (deckKey === 'blog' ? 'Blog' : 'Media'));
    if (item.episode) {
      const epText = `Episode #${item.episode}`;
      if (deckKey === 'media' && item.url && isSafeURL(item.url)) {
        appendPart(linkEl(item.url, 'modal-eyebrow-link', `${epText} ↗`));
      } else {
        appendPart(epText);
      }
    } else if (item.kind === 'video' && item.media_kind) {
      appendPart(item.media_kind);
    }
    if (deckKey === 'media' && item.duration) {
      const hasAudioPlayer = Boolean(item.audio_url && isSafeURL(item.audio_url));
      if (item.kind === 'video' || (item.kind === 'episode' && !hasAudioPlayer)) {
        appendPart(item.duration);
      }
    }
    if (item.date_label) {
      appendPart(item.date_label);
    }
    if (deckKey === 'blog') {
      const readTime = Number(item.read_time_minutes || item.readTime) || 0;
      if (readTime > 0) {
        appendPart(`${readTime} min read`);
      }
    }
    titleCol.appendChild(eyebrow);
  }

  titleGroup.appendChild(titleCol);
  header.appendChild(titleGroup);
  return header;
}

function formatProjectStatInt(n) {
  return Number(n).toLocaleString('en-US');
}

function buildProjectTrumpsTable(item) {
  const wrap = el('div', 'project-trumps-wrap');
  const table = el('table', 'project-trumps-table');
  const tbody = document.createElement('tbody');
  const rs = item && item.repo_stats ? item.repo_stats : null;

  const appendRow = (label, buildValue, extraClass) => {
    const tr = document.createElement('tr');
    const th = el('th', 'project-trumps-label', label);
    th.scope = 'row';
    const td = el('td', `project-trumps-value${extraClass ? ` ${extraClass}` : ''}`);
    if (typeof buildValue === 'function') {
      buildValue(td);
    } else {
      td.textContent = String(buildValue);
    }
    tr.appendChild(th);
    tr.appendChild(td);
    tbody.appendChild(tr);
  };

  // 1. Language
  if (item.language) {
    appendRow('Language', (td) => {
      const span = el('span', 'project-trumps-lang');
      const dot = el('span', 'lang-dot');
      dot.style.backgroundColor = item.language_color || 'var(--mauve)';
      dot.setAttribute('aria-hidden', 'true');
      span.appendChild(dot);
      span.appendChild(document.createTextNode(item.language));
      td.appendChild(span);
    });
  } else {
    appendRow('Language', '—', 'is-muted');
  }

  // 2. Version
  if (item.latest_tag) {
    if (item.release_url && isSafeURL(item.release_url)) {
      appendRow('Version', (td) => {
        td.appendChild(linkEl(item.release_url, 'project-trumps-link', item.latest_tag));
      });
    } else {
      appendRow('Version', item.latest_tag);
    }
  } else {
    appendRow('Version', '—', 'is-muted');
  }

  // 3. Last release
  if (item.release_age) {
    appendRow('Last release', item.release_age, item.fresh ? 'is-fresh' : '');
  } else {
    appendRow('Last release', '—', 'is-muted');
  }

  // 4. Last commit
  if (rs && rs.last_commit_age) {
    appendRow('Last commit', rs.last_commit_age);
  } else {
    appendRow('Last commit', '—', 'is-muted');
  }

  // 5. Commits
  if (rs && typeof rs.commits === 'number') {
    appendRow('Commits', formatProjectStatInt(rs.commits));
  } else {
    appendRow('Commits', '—', 'is-muted');
  }

  // 6. Issues
  if (!rs) {
    appendRow('Issues', '—', 'is-muted');
  } else if (rs.has_issues === false) {
    appendRow('Issues', 'Disabled', 'is-muted');
  } else if (typeof rs.closed_issues === 'number') {
    appendRow('Issues', `${formatProjectStatInt(rs.open_issues)} open · ${formatProjectStatInt(rs.closed_issues)} closed`);
  } else if (typeof rs.open_issues === 'number') {
    appendRow('Issues', `${formatProjectStatInt(rs.open_issues)} open`);
  } else {
    appendRow('Issues', '—', 'is-muted');
  }

  // 7. Pull requests
  if (rs && typeof rs.open_prs === 'number' && typeof rs.closed_prs === 'number') {
    appendRow('Pull requests', `${formatProjectStatInt(rs.open_prs)} open · ${formatProjectStatInt(rs.closed_prs)} closed`);
  } else {
    appendRow('Pull requests', '—', 'is-muted');
  }

  // 8. Contributors
  if (rs && typeof rs.contributors === 'number') {
    appendRow('Contributors', formatProjectStatInt(rs.contributors));
  } else {
    appendRow('Contributors', '—', 'is-muted');
  }

  // 9. Stars
  const starsText = item.stars_formatted || formatProjectStatInt(item.stars || 0);
  appendRow('Stars', (td) => {
    const star = el('span', 'project-trumps-star', '★');
    star.setAttribute('aria-hidden', 'true');
    td.appendChild(star);
    td.appendChild(document.createTextNode(starsText));
  });

  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function buildModalContent(deckKey, item) {
  const scroll = el('div', 'flip-back-scroll');

  let primaryURL = '';
  if (deckKey === 'about') {
    primaryURL = '';
  } else if (deckKey === 'projects') {
    primaryURL = (item.homepage && isSafeURL(item.homepage))
      ? item.homepage
      : ((item.repo_url && isSafeURL(item.repo_url)) ? item.repo_url : '');
  } else if (deckKey === 'links') {
    primaryURL = item.url && isSafeURL(item.url) ? item.url : '';
  } else if (deckKey === 'media' || deckKey === 'blog') {
    if (item.kind === 'podcast-hub' || item.kind === 'blog-hub') {
      primaryURL = (item.site_url && isSafeURL(item.site_url)) ? item.site_url : item.url;
    } else {
      primaryURL = item.url;
    }
  }

  scroll.appendChild(buildModalHeader(deckKey, item, primaryURL));

  if (deckKey === 'about') {
    const profile = (state.data && state.data.profile) || {};
    const bioWrap = el('div', 'bio-copy');
    const paragraphs = Array.isArray(profile.bio) ? profile.bio : [];
    if (paragraphs.length > 0) {
      for (const para of paragraphs) {
        const pEl = document.createElement('p');
        const segs = Array.isArray(para.segments) ? para.segments : [];
        for (const seg of segs) {
          if (seg.url && isSafeURL(seg.url)) {
            pEl.appendChild(linkEl(seg.url, '', seg.text || seg.url));
          } else if (seg.text) {
            pEl.appendChild(document.createTextNode(seg.text));
          }
        }
        if (pEl.childNodes.length > 0) {
          bioWrap.appendChild(pEl);
        }
      }
    } else if (profile.bio_plain_text) {
      bioWrap.appendChild(el('p', '', profile.bio_plain_text));
    }
    if (bioWrap.childElementCount > 0) {
      scroll.appendChild(bioWrap);
    }

    const explainer = el('div', 'bio-explainer');
    explainer.appendChild(el('h3', 'bio-explainer-title', 'How to explore this site'));
    explainer.appendChild(
      el(
        'p',
        '',
        'Pick any of the five decks at the top to deal its cards across the table. Click any card to flip it over for details, install links, and media embeds, or choose Blog to browse and read posts.',
      ),
    );
    scroll.appendChild(explainer);
  } else if (deckKey === 'projects') {
    scroll.classList.add('flip-back-scroll--projects');
    if (item.description) {
      scroll.appendChild(el('p', 'modal-desc', item.description));
    }

    scroll.appendChild(buildProjectTrumpsTable(item));

    const releasesURL = (item.release_url && isSafeURL(item.release_url))
      ? item.release_url
      : (item.repo_url && isSafeURL(item.repo_url) ? `${item.repo_url.replace(/\/$/, '')}/releases` : '');

    const hasHosts = Boolean(item.hosts && item.hosts.length > 0);
    if (hasHosts || releasesURL) {
      const installSec = el('div', 'detail-section');
      installSec.appendChild(el('h3', 'detail-section-title', 'Install'));
      const grid = el('div', 'host-tile-grid');
      const logos = (state.data && state.data.host_logos) || {};

      if (hasHosts) {
        for (const h of item.hosts) {
          const hostKey = resolveHostKey(h);
          const meta = resolveHostMeta(h);
          const tile = linkEl(h.url, 'host-tile');
          if (hostKey) {
            tile.dataset.host = hostKey;
          }
          const logoBox = el('span', 'host-tile-logo');
          if (logos[h.host]) {
            if (!HOST_META[hostKey]) {
              const extracted = extractSVGThemeFills(logos[h.host]);
              if (extracted.dark) {
                tile.style.setProperty('--host-color-dark', extracted.dark);
              }
              if (extracted.light) {
                tile.style.setProperty('--host-color-light', extracted.light);
              }
            }
            mountSVG(logoBox, logos[h.host], { stripStyle: true });
          }
          const copy = el('span', 'host-tile-copy');
          copy.appendChild(el('span', 'host-tile-name', meta.label));
          copy.appendChild(el('span', 'host-tile-sub', meta.subtitle));
          tile.appendChild(logoBox);
          tile.appendChild(copy);
          grid.appendChild(tile);
        }
      }

      if (releasesURL) {
        const relTile = linkEl(releasesURL, 'host-tile');
        relTile.dataset.host = 'releases';
        const relLogo = el('span', 'host-tile-logo');
        relLogo.appendChild(makeActionIconSVG('package'));
        const relCopy = el('span', 'host-tile-copy');
        relCopy.appendChild(el('span', 'host-tile-name', 'Releases'));
        relCopy.appendChild(el('span', 'host-tile-sub', item.latest_tag ? `${item.latest_tag} · Archives` : 'Direct downloads'));
        relTile.appendChild(relLogo);
        relTile.appendChild(relCopy);
        grid.appendChild(relTile);
      }

      installSec.appendChild(grid);
      scroll.appendChild(installSec);
    }
  } else if (deckKey === 'links') {
    if (item.description) {
      scroll.appendChild(el('p', 'modal-desc', item.description));
    }

    if (item.meta && item.meta.length > 0) {
      const linkStats = el('div', 'detail-stats');
      for (const m of item.meta) {
        const lower = String(m).toLowerCase();
        const isFresh = lower.includes('online') || lower.includes('active');
        linkStats.appendChild(el('span', `detail-stat${isFresh ? ' is-fresh' : ''}`, m));
      }
      scroll.appendChild(linkStats);
    }

    const linkActions = el('div', 'detail-actions');
    linkActions.appendChild(linkEl(item.url, 'action-btn is-primary', `Visit ${item.title} ↗`));
    const isGitHubCard = String(item.icon || '').toLowerCase() === 'github' || item.id === 'github';
    const sponsorsURL = state.data && state.data.profile && state.data.profile.sponsors_url;
    if (isGitHubCard && sponsorsURL && isSafeURL(sponsorsURL)) {
      linkActions.appendChild(linkEl(sponsorsURL, 'action-btn', 'Sponsor on GitHub ♥'));
    }
    scroll.appendChild(linkActions);

    if (item.sponsors && item.sponsors.length > 0) {
      const spSec = el('div', 'detail-section');
      spSec.appendChild(el('h3', 'detail-section-title', 'Active Sponsors'));
      const list = el('div', 'sponsor-chip-list');
      for (const sp of item.sponsors) {
        const href = (sp.url && isSafeURL(sp.url)) ? sp.url : `https://github.com/${encodeURIComponent(sp.login)}`;
        list.appendChild(linkEl(href, 'sponsor-chip', `@${sp.login}`));
      }
      spSec.appendChild(list);
      scroll.appendChild(spSec);
    }

    if (item.past_sponsors && item.past_sponsors.length > 0) {
      const pastSec = el('div', 'detail-section');
      pastSec.appendChild(el('h3', 'detail-section-title', 'Past Sponsors'));
      const list = el('div', 'sponsor-chip-list');
      for (const sp of item.past_sponsors) {
        const href = (sp.url && isSafeURL(sp.url)) ? sp.url : `https://github.com/${encodeURIComponent(sp.login)}`;
        list.appendChild(linkEl(href, 'sponsor-chip is-past', `@${sp.login}`));
      }
      pastSec.appendChild(list);
      scroll.appendChild(pastSec);
    }
  } else if (deckKey === 'media' && (item.kind === 'episode' || item.kind === 'video')) {
    scroll.classList.add('flip-back-scroll--media');
    const bodyText = item.notes || item.summary || '';

    if (item.kind === 'episode') {
      if (item.audio_url && isSafeURL(item.audio_url)) {
        scroll.appendChild(buildPodcastAudioPlayer(item.audio_url, 'Play Episode', item.duration || ''));
      }
      if (bodyText) {
        const descWrap = el('div', 'modal-desc-wrap');
        descWrap.appendChild(el('p', 'modal-desc modal-desc-text', bodyText));
        scroll.appendChild(descWrap);
      }
      if (item.subscribe_links && item.subscribe_links.length > 0) {
        scroll.appendChild(buildSubscribeGrid(item.subscribe_links));
      }
    } else {
      let hasVideoEmbed = false;
      if (isValidYouTubeVideoID(item.video_id)) {
        const videoEmbed = buildYouTubeVideoPlayer(item.video_id, item.title);
        if (videoEmbed) {
          scroll.appendChild(videoEmbed);
          hasVideoEmbed = true;
        }
      }
      if (bodyText) {
        const descWrap = el('div', 'modal-desc-wrap');
        descWrap.appendChild(el('p', 'modal-desc modal-desc-text', bodyText));
        scroll.appendChild(descWrap);
      }
      if (!hasVideoEmbed && item.url && isSafeURL(item.url)) {
        const mediaActions = el('div', 'detail-actions');
        mediaActions.appendChild(linkEl(item.url, 'action-btn is-primary', 'Watch on YouTube ↗'));
        scroll.appendChild(mediaActions);
      }
    }
  } else if (deckKey === 'blog') {
    scroll.classList.add('flip-back-scroll--blog');
    const bodyText = item.excerpt || item.summary || '';
    const ttsSource = item.excerpt || item.speech_text || item.summary || item.title || '';

    if (ttsSource) {
      const ttsPlayer = buildBlogSpeechPlayer(ttsSource, primaryURL, item.title || 'Blog Post');
      if (ttsPlayer) {
        scroll.appendChild(ttsPlayer);
      }
    }

    if (bodyText) {
      const descWrap = el('div', 'modal-desc-wrap');
      descWrap.appendChild(el('p', 'modal-desc modal-desc-text', bodyText));
      scroll.appendChild(descWrap);
    }

    const tagLinks = resolveBlogTagLinks(item);
    if (tagLinks.length > 0) {
      const tagsRow = el('div', 'blog-modal-tags');
      tagsRow.setAttribute('aria-label', 'Post tags');
      for (const tag of tagLinks) {
        tagsRow.appendChild(linkEl(tag.url, 'blog-modal-tag', tag.name));
      }
      scroll.appendChild(tagsRow);
    }
  } else if (deckKey === 'media') {
    if (item.summary) {
      scroll.appendChild(el('p', 'modal-desc', item.summary));
    }

    if (item.kind === 'podcast-hub' && item.audio_url && isSafeURL(item.audio_url)) {
      const playerLabel = item.episode ? `Play Latest · Episode #${item.episode}` : 'Play Episode';
      scroll.appendChild(buildPodcastAudioPlayer(item.audio_url, playerLabel, item.duration || ''));
    }

    const mediaActions = el('div', 'detail-actions');
    let primaryLabel = 'Open ↗';
    let primaryHref = item.url;
    if (item.kind === 'podcast-hub') {
      primaryLabel = 'Visit Linux Matters ↗';
      primaryHref = (item.site_url && isSafeURL(item.site_url)) ? item.site_url : item.url;
    } else if (item.kind === 'blog-hub') {
      primaryLabel = 'Visit Blog ↗';
      primaryHref = (item.site_url && isSafeURL(item.site_url)) ? item.site_url : item.url;
    }
    mediaActions.appendChild(linkEl(primaryHref, 'action-btn is-primary', primaryLabel));
    if (item.site_url && item.site_url !== primaryHref && isSafeURL(item.site_url)) {
      const archiveLabel = `All ${item.category || 'Entries'} ↗`;
      mediaActions.appendChild(linkEl(item.site_url, 'action-btn', archiveLabel));
    }
    if (mediaActions.childElementCount > 0) {
      scroll.appendChild(mediaActions);
    }

    if (item.subscribe_links && item.subscribe_links.length > 0) {
      scroll.appendChild(buildSubscribeGrid(item.subscribe_links));
    }

    if (item.entries && item.entries.length > 0) {
      const entrySec = el('div', 'detail-section');
      entrySec.appendChild(el('h3', 'detail-section-title', item.kind === 'podcast-hub' ? 'Recent Episodes' : 'Recent Posts'));
      const ul = el('ul', 'media-entry-list');
      for (const entry of item.entries) {
        const li = el('li', 'media-entry-item');
        const a = linkEl(entry.url, 'media-entry-link');
        const head = el('div', 'media-entry-head');
        const prefix = entry.episode ? `#${entry.episode} ` : '';
        head.appendChild(el('span', 'media-entry-title', prefix + entry.title));

        const metaBits = [];
        if (entry.duration) {
          metaBits.push(entry.duration);
        } else if (entry.read_time_minutes > 0) {
          metaBits.push(`${entry.read_time_minutes} min read`);
        }
        if (entry.date_label) {
          metaBits.push(entry.date_label);
        }
        if (metaBits.length > 0) {
          head.appendChild(el('span', 'media-entry-meta', metaBits.join(' · ')));
        }
        a.appendChild(head);

        const summaryText = entry.subtitle || entry.summary;
        if (summaryText) {
          a.appendChild(el('p', 'media-entry-summary', summaryText));
        }
        li.appendChild(a);
        ul.appendChild(li);
      }
      entrySec.appendChild(ul);
      scroll.appendChild(entrySec);
    }
  }

  return scroll;
}

function fallbackModalDimensions() {
  const h = Math.min(MODAL_MAX_H, window.innerHeight * 0.9, (window.innerWidth * 0.9 * CARD_H) / CARD_W);
  const w = Math.min(MODAL_MAX_W, (h * CARD_W) / CARD_H);
  return { w, h };
}

function captureCardFrontDataURL(rec, targetH) {
  if (!rec) {
    return '';
  }
  const desiredH = Number(targetH) > 0 ? Number(targetH) : fallbackModalDimensions().h;
  const scale = Math.min(4, Math.max(TEX_SCALE, Math.ceil((desiredH / CARD_H) * (window.devicePixelRatio || 1))));

  if (rec.deckKey && rec.item && typeof drawCardFaceToCanvas === 'function') {
    try {
      const p = palette();
      const cacheKey = cardArtworkCacheKey(rec.deckKey, rec.item, p);
      const artwork = state.artworkCache.has(cacheKey) ? state.artworkCache.get(cacheKey) : null;
      const hiRes = document.createElement('canvas');
      hiRes.width = Math.round(CARD_W * scale);
      hiRes.height = Math.round(CARD_H * scale);
      drawCardFaceToCanvas(hiRes, rec.deckKey, rec.item, p, artwork, scale, 0);
      return hiRes.toDataURL('image/png');
    } catch (_) {
      // Fall back to cropping the tabletop texture canvas below.
    }
  }

  if (!rec.canvas) {
    return '';
  }
  try {
    const crop = document.createElement('canvas');
    crop.width = Math.round(CARD_W * TEX_SCALE);
    crop.height = Math.round(CARD_H * TEX_SCALE);
    const padPx = Math.round(CARD_PAD * TEX_SCALE);
    const ctx = crop.getContext('2d');
    ctx.clearRect(0, 0, crop.width, crop.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rec.canvas, padPx, padPx, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return crop.toDataURL('image/png');
  } catch (_) {
    return '';
  }
}

function mountFrontFaceSnapshot(rec, targetH) {
  if (!els.flipFront) {
    return;
  }
  els.flipFront.textContent = '';
  const dataURL = captureCardFrontDataURL(rec, targetH);
  if (dataURL) {
    const img = document.createElement('img');
    img.className = 'flip-front-img';
    img.src = dataURL;
    img.alt = '';
    img.draggable = false;
    els.flipFront.appendChild(img);
  }
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function formatFlightTransform(dx, dy, rz, sx, sy, rx, ry) {
  return (
    `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) `
    + `rotateZ(${rz.toFixed(4)}rad) `
    + `scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) `
    + `rotateX(${rx.toFixed(2)}deg) `
    + `rotateY(${ry.toFixed(2)}deg)`
  );
}

function finishModalClose(restoreFocus) {
  tabletopSfx.cancelPendingCardUnhover();
  stopActiveMediaPlayer();
  if (state.modalAnimRaf) {
    window.cancelAnimationFrame(state.modalAnimRaf);
    state.modalAnimRaf = 0;
  }

  const rec = state.activeCard;
  if (rec && !rec.destroyed) {
    rec.container.visible = true;
    rec.pickedUp = false;
  }

  state.suppressHoverSfxUntil = performance.now() + 250;
  state.activeCard = null;
  state.modalOpen = false;
  state.modalPhase = 'closed';
  state.hoveredCardId = null;
  state.focusedCardId = null;

  if (els.flipFloatWrap) {
    els.flipFloatWrap.classList.remove('is-floating');
  }
  if (els.flipCard) {
    els.flipCard.classList.remove('is-settled');
    els.flipCard.style.transform = '';
  }
  if (els.flipBack) {
    els.flipBack.textContent = '';
    delete els.flipBack.dataset.cardAccent;
    delete els.flipBack.dataset.cardBrand;
  }
  if (els.modal) {
    els.modal.style.setProperty('--backdrop-progress', '0');
    els.modal.hidden = true;
  }
  document.body.classList.remove('modal-open');

  const returnTarget = state.lastFocusedEl;
  const shouldRestoreFocus = Boolean(restoreFocus && state.openedByKeyboard);
  state.lastFocusedEl = null;
  state.openedByKeyboard = false;
  if (shouldRestoreFocus && returnTarget && typeof returnTarget.focus === 'function') {
    returnTarget.focus();
  } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
}

function cancelCardModal(restoreFocus) {
  if (state.modalPhase === 'closed' && !state.modalOpen) {
    return;
  }
  finishModalClose(Boolean(restoreFocus));
}

function clampMediaModalDescription() {
  if (!els.flipBack) {
    return;
  }
  const tagsRow = els.flipBack.querySelector('.blog-modal-tags');
  if (tagsRow) {
    const chips = tagsRow.querySelectorAll('.blog-modal-tag');
    for (let c = 0; c < chips.length; c += 1) {
      chips[c].hidden = false;
    }
    const maxRows = els.flipBack.clientHeight < 520 ? 1 : 2;
    const rowTops = [];
    for (let k = 0; k < chips.length; k += 1) {
      const top = chips[k].offsetTop;
      let matched = false;
      for (let r = 0; r < rowTops.length; r += 1) {
        if (Math.abs(rowTops[r] - top) <= 4) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        rowTops.push(top);
      }
      if (rowTops.length > maxRows) {
        chips[k].hidden = true;
      }
    }
  }
  const descWrap = els.flipBack.querySelector('.modal-desc-wrap');
  const descText = descWrap && descWrap.querySelector('.modal-desc-text');
  if (!descWrap || !descText) {
    return;
  }
  const availH = descWrap.clientHeight;
  const computed = window.getComputedStyle(descText);
  const parsedLH = parseFloat(computed.lineHeight);
  const fontSize = parseFloat(computed.fontSize) || 14.72;
  const lineHeight = Number.isFinite(parsedLH) && parsedLH > 0 ? parsedLH : fontSize * 1.55;
  if (availH <= 0 || lineHeight <= 0) {
    return;
  }
  const lines = Math.max(1, Math.floor((availH - 0.5) / lineHeight));
  descText.style.webkitLineClamp = String(lines);
  descText.style.lineClamp = String(lines);
}

function refreshOpenModalGeometry() {
  if (state.modalPhase !== 'open' || !els.modal || !els.flipFloatWrap || !els.flipCard) {
    return;
  }
  const inFullscreen = Boolean(getFullscreenElement());
  els.modal.style.setProperty('--backdrop-progress', '1');
  els.flipCard.style.transform = 'rotateY(180deg)';
  els.flipCard.classList.add('is-settled');
  els.flipFloatWrap.style.width = '';
  els.flipFloatWrap.style.height = '';
  els.flipFloatWrap.classList.toggle('is-floating', !isReducedMotion() && !inFullscreen);
  clampMediaModalDescription();
}

function applyBackFaceBranding(deckKey, item) {
  if (!els.flipBack) {
    return;
  }
  delete els.flipBack.dataset.cardAccent;
  delete els.flipBack.dataset.cardBrand;

  if (isLinuxMattersItem(deckKey, item)) {
    els.flipBack.dataset.cardBrand = 'linux-matters';
    return;
  }
  if (deckKey === 'links' || ((deckKey === 'media' || deckKey === 'blog') && item && item.accent)) {
    const acc = String((item && item.accent) || '').toLowerCase().trim();
    if (acc) {
      els.flipBack.dataset.cardAccent = acc;
    }
  }
}

function triggerLinkCardFlip(rec) {
  if (!rec || rec.destroyed || rec.recalling) {
    return;
  }
  tabletopSfx.playCardSpin(rec.x);
  if (isReducedMotion()) {
    return;
  }
  rec.flipActive = true;
  rec.flipElapsed = 0;
}

function triggerCardOpen(rec, triggerEl, byKeyboard) {
  if (!rec || rec.deckKey === 'links') {
    return;
  }
  if (state.modalPhase !== 'closed' || !els.modal || !els.flipFloatWrap || !els.flipCard || !els.flipBack) {
    return;
  }
  tabletopSfx.cancelPendingCardUnhover();
  tabletopSfx.playCardFlipOpen(rec.x);

  state.lastFocusedEl = triggerEl || document.activeElement;
  state.openedByKeyboard = Boolean(byKeyboard);
  state.activeCard = rec;
  state.modalOpen = true;
  state.hoveredCardId = null;
  state.focusedCardId = null;

  const startX = rec.x;
  const startY = rec.y - window.scrollY;
  const startRot = rec.rot;
  const cardScale = state.layout.cardScale || 1;
  const startW = CARD_W * (rec.scaleX || cardScale);
  const startH = CARD_H * (rec.scaleY || cardScale);

  stopActiveMediaPlayer();
  applyBackFaceBranding(rec.deckKey, rec.item);
  els.flipBack.textContent = '';
  els.flipBack.appendChild(buildModalContent(rec.deckKey, rec.item));
  els.flipFloatWrap.classList.remove('is-floating');
  els.flipCard.classList.remove('is-settled');
  els.flipCard.style.transform = '';

  els.modal.hidden = false;
  document.body.classList.add('modal-open');
  clampMediaModalDescription();

  const fallback = fallbackModalDimensions();
  const rect = els.flipFloatWrap.getBoundingClientRect();
  const targetW = rect.width || fallback.w;
  const targetH = rect.height || fallback.h;
  mountFrontFaceSnapshot(rec, targetH);

  if (isReducedMotion() || !state.app) {
    if (rec && !rec.destroyed) {
      rec.container.visible = false;
      rec.pickedUp = true;
    }
    els.modal.style.setProperty('--backdrop-progress', '1');
    els.flipCard.style.transform = 'rotateY(180deg)';
    els.flipCard.classList.add('is-settled');
    state.modalPhase = 'open';
    els.flipBack.focus();
    return;
  }

  const targetCx = rect.left + targetW / 2;
  const targetCy = rect.top + targetH / 2;

  const startDx = startX - targetCx;
  const startDy = startY - targetCy;
  const startSx = startW / targetW;
  const startSy = startH / targetH;

  // Place flying card on the exact tabletop slot and hide the PixiJS sprite on the same frame.
  els.modal.style.setProperty('--backdrop-progress', '0');
  els.flipCard.style.transform = formatFlightTransform(startDx, startDy, startRot, startSx, startSy, 0, 0);
  if (rec && !rec.destroyed) {
    rec.container.visible = false;
    rec.pickedUp = true;
  }

  state.modalPhase = 'flippingIn';
  const startTime = performance.now();

  const stepIn = (now) => {
    if (state.modalPhase !== 'flippingIn') {
      return;
    }
    const rawT = Math.min(1, Math.max(0, (now - startTime) / FLIP_IN_MS));
    const e = easeOutCubic(rawT);

    const dx = startDx * (1 - e);
    const dy = startDy * (1 - e);
    const sx = startSx + (1 - startSx) * e;
    const sy = startSy + (1 - startSy) * e;
    const rz = startRot * (1 - e);
    const ry = 180 * e;
    const rx = Math.sin(rawT * Math.PI) * 10;

    els.flipCard.style.transform = formatFlightTransform(dx, dy, rz, sx, sy, rx, ry);
    els.modal.style.setProperty('--backdrop-progress', e.toFixed(3));

    if (rawT < 1) {
      state.modalAnimRaf = window.requestAnimationFrame(stepIn);
      return;
    }

    state.modalAnimRaf = 0;
    state.modalPhase = 'open';
    els.flipCard.style.transform = 'rotateY(180deg)';
    els.flipCard.classList.add('is-settled');
    els.modal.style.setProperty('--backdrop-progress', '1');
    els.flipFloatWrap.classList.add('is-floating');
    clampMediaModalDescription();
    els.flipBack.focus();
  };

  state.modalAnimRaf = window.requestAnimationFrame(stepIn);
}

function closeDetailModal() {
  if (state.modalPhase !== 'open' || !els.modal || !els.flipFloatWrap || !els.flipCard) {
    return;
  }
  stopActiveMediaPlayer();

  const rec = state.activeCard;
  tabletopSfx.playCardFlipClose(rec ? rec.x : state.layout.viewportW / 2);
  if (isReducedMotion() || !state.app || !rec || rec.destroyed) {
    finishModalClose(true);
    return;
  }

  state.modalPhase = 'flippingOut';
  els.flipFloatWrap.classList.remove('is-floating');
  els.flipCard.classList.remove('is-settled');

  const fallback = fallbackModalDimensions();
  const rect = els.flipFloatWrap.getBoundingClientRect();
  const fromW = rect.width || fallback.w;
  const fromH = rect.height || fallback.h;
  const fromCx = rect.left + fromW / 2;
  const fromCy = rect.top + fromH / 2;
  const startTime = performance.now();

  const stepOut = (now) => {
    if (state.modalPhase !== 'flippingOut') {
      return;
    }
    if (!rec || rec.destroyed) {
      finishModalClose(true);
      return;
    }

    const rawT = Math.min(1, Math.max(0, (now - startTime) / FLIP_OUT_MS));
    const e = easeOutCubic(rawT);

    const cardScale = state.layout.cardScale || 1;
    const endX = rec.x;
    const endY = rec.y - window.scrollY;
    const endRot = rec.rot;
    const endSx = (CARD_W * (rec.scaleX || cardScale)) / fromW;
    const endSy = (CARD_H * (rec.scaleY || cardScale)) / fromH;

    const dx = (endX - fromCx) * e;
    const dy = (endY - fromCy) * e;
    const sx = 1 + (endSx - 1) * e;
    const sy = 1 + (endSy - 1) * e;
    const rz = endRot * e;
    const ry = 180 * (1 - e);
    const rx = Math.sin(rawT * Math.PI) * 8;

    els.flipCard.style.transform = formatFlightTransform(dx, dy, rz, sx, sy, rx, ry);
    els.modal.style.setProperty('--backdrop-progress', (1 - e).toFixed(3));

    if (rawT < 1) {
      state.modalAnimRaf = window.requestAnimationFrame(stepOut);
      return;
    }

    state.modalAnimRaf = 0;
    finishModalClose(true);
  };

  state.modalAnimRaf = window.requestAnimationFrame(stepOut);
}

function trapModalFocus(ev) {
  if (!state.modalOpen || ev.key !== 'Tab' || !els.flipBack) {
    return;
  }
  const focusable = els.flipBack.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'
  );
  if (focusable.length === 0) {
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (ev.shiftKey && document.activeElement === first) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && document.activeElement === last) {
    ev.preventDefault();
    first.focus();
  }
}

// ---------------------------------------------------------------------------
// Events & Bootstrap
// ---------------------------------------------------------------------------

function bindEvents() {
  for (const btn of els.themeButtons) {
    btn.addEventListener('click', () => {
      applyThemeMode(btn.dataset.themeMode || 'system', true);
    });
  }

  if (els.sfxToggle) {
    els.sfxToggle.addEventListener('click', () => {
      tabletopSfx.toggle();
    });
  }
  tabletopSfx.bindUnlockGestures();

  if (colorSchemeMQ && typeof colorSchemeMQ.addEventListener === 'function') {
    colorSchemeMQ.addEventListener('change', () => {
      if (state.themeMode === 'system') {
        applyThemeMode('system', false);
      }
    });
  }

  if (reducedMotionMQ && typeof reducedMotionMQ.addEventListener === 'function') {
    reducedMotionMQ.addEventListener('change', () => {
      relayoutScene();
    });
  }

  window.addEventListener('pointermove', (ev) => {
    state.pointer.x = ev.clientX;
    state.pointer.y = ev.clientY;
    state.pointer.active = true;
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    state.pointer.active = false;
  });

  window.addEventListener('scroll', () => {
    if (state.world) {
      state.world.y = -window.scrollY;
    }
  }, { passive: true });

  let wasFullscreen = Boolean(getFullscreenElement());
  const onFullscreenChange = () => {
    const active = Boolean(getFullscreenElement());
    if (wasFullscreen && !active) {
      state.lastFullscreenExitAt = performance.now();
    }
    wasFullscreen = active;
    if (state.modalPhase === 'open') {
      refreshOpenModalGeometry();
    }
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  window.addEventListener('resize', () => {
    if (state.modalPhase === 'open' || state.modalPhase === 'flippingIn') {
      clampMediaModalDescription();
    }
    window.clearTimeout(state.resizeTimer);
    state.resizeTimer = window.setTimeout(() => {
      relayoutScene();
      clampMediaModalDescription();
    }, 100);
  });

  if (els.modal) {
    els.modal.addEventListener('click', (ev) => {
      if (getFullscreenElement() || isInteractiveModalTarget(ev.target)) {
        return;
      }
      if (ev.target === els.modal) {
        closeDetailModal();
      }
    });
  }

  if (els.flipBack) {
    els.flipBack.addEventListener('click', (ev) => {
      if (state.modalPhase !== 'open' || getFullscreenElement()) {
        return;
      }
      const sel = window.getSelection && window.getSelection();
      if (sel && String(sel).trim().length > 0) {
        return;
      }
      if (isInteractiveModalTarget(ev.target)) {
        return;
      }
      closeDetailModal();
    });
  }

  window.addEventListener('beforeunload', stopActiveMediaPlayer);

  window.addEventListener('pageshow', (ev) => {
    if (!ev.persisted || !state.app || state.blogMode === 'article') {
      return;
    }
    const stageEmpty = state.cardRecords.length === 0 && state.scrabbleTiles.length === 0;
    const isRecalling = state.recallingCards.length > 0 || state.recallingScrabbleTiles.length > 0;
    if (stageEmpty && !isRecalling) {
      const restoreDeck = state.activeDeck || (normalizeDeckKey(state.data && state.data.default_deck) || 'about');
      state.pendingDeck = null;
      state.chainDelay = 0;
      state.hoveredDeckKey = null;
      state.activeDeck = restoreDeck;
      updateDeckSelectionStyles();
      dealDeck(restoreDeck);
    }
  });

  window.addEventListener('popstate', () => {
    if (window.location.pathname.startsWith('/blog')) {
      const target = window.location.pathname + window.location.search + window.location.hash;
      navigateBlogSPA(target, { push: false });
      return;
    }
    const target = normalizeDeckKey(window.location.hash)
      || normalizeDeckKey(state.data && state.data.default_deck)
      || 'about';
    if (target === 'blog') {
      navigateBlogSPA('/blog/', { push: false, replace: true });
      return;
    }
    switchDeck(target, { syncHash: false });
  });

  window.addEventListener('hashchange', () => {
    if (window.location.pathname.startsWith('/blog')) {
      return;
    }
    const rawHash = String(window.location.hash || '').replace(/^#/, '').trim();
    const target = rawHash
      ? normalizeDeckKey(rawHash)
      : (normalizeDeckKey(state.data && state.data.default_deck) || 'about');
    if (target === 'blog') {
      navigateBlogSPA('/blog/', { push: false, replace: true });
      return;
    }
    if (target && target !== effectiveDeckKey()) {
      switchDeck(target, { syncHash: false });
    }
  });

  if (els.headerBlogSearch) {
    els.headerBlogSearch.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = els.headerBlogSearch.querySelector('input[name="q"]');
      const q = input ? String(input.value || '').trim() : '';
      const target = q ? `/blog/search/?q=${encodeURIComponent(q)}` : '/blog/search/';
      navigateBlogSPA(target, { push: true });
    });
  }

  for (const spaHost of [els.blogSpaHeader, els.blogSpaPagination, els.blogArticleView]) {
    if (spaHost) {
      spaHost.addEventListener('click', interceptBlogSPAClick);
    }
  }

  const brandLink = document.querySelector('.site-header .brand-block');
  if (brandLink) {
    brandLink.addEventListener('click', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) {
        return;
      }
      ev.preventDefault();
      switchDeck('about');
    });
  }

  for (const link of document.querySelectorAll('.site-nav [data-deck-nav]')) {
    link.addEventListener('click', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) {
        return;
      }
      const key = normalizeDeckKey(link.dataset.deckNav);
      if (!key) {
        return;
      }
      ev.preventDefault();
      switchDeck(key);
    });
  }

  document.addEventListener('keydown', (ev) => {
    if (state.modalOpen && ev.key === 'Escape') {
      if (shouldSuppressModalEscape()) {
        return;
      }
      ev.preventDefault();
      if (state.modalPhase === 'flippingIn') {
        cancelCardModal(true);
      } else {
        closeDetailModal();
      }
      return;
    }
    trapModalFocus(ev);
  });
}

async function bootstrap(data) {
  state.data = data;
  state.homeTitle = document.title || 'Martin Wimpress';

  // Pin relative favicon URLs to root-relative paths before pushState changes document URL.
  for (const iconLink of document.querySelectorAll('link[rel~="icon"][href]')) {
    try {
      const resolved = new URL(iconLink.getAttribute('href'), window.location.href);
      if (resolved.origin === window.location.origin) {
        iconLink.setAttribute('href', resolved.pathname + resolved.search);
      }
    } catch (_) {
      // Ignore malformed icon URLs.
    }
  }

  const onBlogPath = window.location.pathname.startsWith('/blog');
  const initialDeck = onBlogPath ? 'blog' : resolveInitialDeck(data);
  const bootBlogURL = onBlogPath
    ? (window.location.pathname + window.location.search + window.location.hash)
    : '/blog/';

  let prefetchedBlogPromise = null;
  if (initialDeck === 'blog') {
    prefetchedBlogPromise = fetchBlogHTML(bootBlogURL);
    // Avoid unhandled rejection if PixiJS fails before navigateBlogSPA awaits it.
    prefetchedBlogPromise.catch(() => {});
  }

  state.activeDeck = initialDeck;

  syncNavDeckState(state.activeDeck);
  syncBlogHeaderChrome(state.activeDeck === 'blog');
  syncThemeControls();
  tabletopSfx.syncToggleUI();
  bindEvents();

  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 450)),
    ]);
  }

  const ok = await initPixi();
  if (!ok) {
    if (initialDeck === 'blog' && !onBlogPath) {
      window.location.assign('/blog/');
    }
    return;
  }

  measureLayout();
  buildDecks();
  if (initialDeck === 'blog') {
    navigateBlogSPA(bootBlogURL, {
      push: false,
      replace: !onBlogPath,
      prefetchedPromise: prefetchedBlogPromise,
    });
  } else {
    dealDeck(state.activeDeck);
  }

  // Re-bake textures and re-sync spacer origin if web fonts finish loading after initial paint
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!state.app) {
        return;
      }
      const nextOriginY = els.scrollSpacer
        ? Math.round(els.scrollSpacer.getBoundingClientRect().top + window.scrollY)
        : state.layout.originY;
      if (Math.abs(nextOriginY - state.layout.originY) > 1) {
        relayoutScene();
      }
      refreshPixiForTheme();
    });
  }
}

function loadData() {
  const inlineNode = document.getElementById('site-data');
  if (inlineNode && inlineNode.textContent && inlineNode.textContent.trim().length > 0) {
    try {
      bootstrap(JSON.parse(inlineNode.textContent));
      return;
    } catch (_) {
      // Fall back to fetching data.json below.
    }
  }

  fetch('./data.json')
    .then((resp) => {
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      return resp.json();
    })
    .then(bootstrap)
    .catch(() => {
      if (els.scrollSpacer) {
        els.scrollSpacer.textContent = 'Unable to load portfolio data.';
      }
    });
}

loadData();
