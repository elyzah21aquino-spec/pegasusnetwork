# Design system

Dark MMORPG-inspired "Pegasus" theme (warm obsidian, antique gold, crimson) layered over the legacy stylesheet
bundle. Tokens live at the top of `css/theme.css`; seasonal and page-layer rules are appended to the same file
under "REDESIGN LAYER (v3)". `css/legacy.css` is loaded first for older `pg-*` components and its palette is
overridden through the `--pg-*` / `--gold*` variables in `:root`. The anime layer lives in `css/home.css`
(`.hm-*` primitives, homepage sections, shared footer) and is loaded by both `home.html` and
`server/gamemodes.html`; the gamemodes page adds its own layer in `css/gamemodes.css` (see "Homepage layer" and
"Gamemodes page layer" below).

## Palette (CSS custom properties)

Official brand palette (Phase 2, 2026-12-24):

| Token | Value | Use |
| --- | --- | --- |
| `--px-bg` | `#0A0809` | Page background |
| `--px-bg-2` | `#110D0F` | Secondary / sunken surfaces |
| `--px-panel-solid` | `#191316` | Elevated panels |
| `--px-panel` / `--px-glass` | `rgba(25, 19, 22, .76)` + sheen | Cards, hero panels (blurred) |
| `--px-line` | `rgba(166, 157, 160, .14)` (muted border `#33262B`) | Hairline borders |
| `--px-line-strong` | `rgba(166, 157, 160, .28)` | Emphasised borders |
| `--px-ink` | `#F4F0EC` | Primary headings / ink |
| `--px-text` | `#ECE4DF` | Body text (warm off-white) |
| `--px-muted` | `#A69DA0` | Secondary text |
| `--px-dim` | `#857A7D` | Tertiary / captions |
| `--px-crimson` | `#741E2C` | Primary CTA, brand red, active nav |
| `--px-crimson-hi` | `#9E2E3D` | Crimson hover / highlight |
| `--px-crimson-deep` | `#3B101A` | Crimson gradient floor |
| `--px-gold` | `#C9A24B` | Antique gold accents, "gold" buttons |
| `--px-gold-hi` | `#F0D78C` | Light gold highlight |
| `--px-gold-deep` | `#7A5C25` | Gold gradient floor |

Display type is a high-contrast serif for hero titles (`PEGASUSPVP`, `The Pegasus Marketplace`,
`Punishment Center`); UI text is Inter with system fallbacks. Gold gradient text uses
`background-clip: text` with a fallback colour.

### Motion policy

- No constantly animated backgrounds, drifting orbs, twinkling star layers or floating decorative particles on
  the shared backdrop. The `.px-bg` washes and `.px-stars` specks are static and low-contrast.
- Animation is limited to short UI transitions (hover/active buttons, page fade, status dot pulse, skeleton
  shimmer, reveal-on-scroll) and the opt-in seasonal layer. The homepage layer adds its own scoped motion (intro
  veil, hero embers canvas, pointer spotlight/parallax, card glow) — see "Homepage layer".
- `prefers-reduced-motion: reduce` neutralises every animation and transition (see "Reduced motion" block in
  `css/theme.css`, plus the matching block at the end of `css/home.css`).

## Core components

- **Header** (`#px-header`): seasonal banner slot (`#px-holiday`), lights strip (`.px-lights`), logo
  (`.px-brand` with `/assets/branding/emblem-small.svg` + wordmark), `#px-nav`, header actions
  (`Log in`, `Register`), burger `#px-burger`.
- **Dropdowns**: `.px-nav-group[data-group]` with `.px-nav-toggle[data-toggle]`, `.px-menu`, `.px-menu-link`
  carrying `data-nav` keys. Open state `is-open`, `aria-expanded`.
- **Mobile drawer** `#px-drawer`: overlay drawer with `<details>` groups (Store / Server / Support), direct
  links, Log in / Register, close button `#px-drawer-close`.
- **Footer** (`#px-footer`): link columns, festive controls (`.px-festive-controls`: `#px-snow-toggle`,
  `#px-sound-toggle`, `#px-sound-vol`), legal links, Discord link.
- **Store cards**: `.px-prod-card[data-product]` with `.px-prod-media` (SVG art), badges
  (`.px-prod-badge` — "Price pending", "Not on sale"), actions (`Details`, `Add to cart` via
  `[data-add-cart]`), `.px-prod-price`. No `<del>` / `.px-prod-off` unless a real promotion is active.
- **Store dialogs**: `#storeProductDialog` (`#storeProductTitle`, `#storeProductBody`, `#storeDetailAdd`,
  `#storeProductClose`) and `#storeCartDialog` (`#storeCartBody`).
- **Buttons**: `.px-btn` (gold), `.px-btn-crimson`, `.px-btn-ghost`, legacy `pg-btn` reused on legacy pages.
- **Pills/badges**: `.px-pill`, `.px-pill-gold`, `.px-soon-tag` ("Coming soon").
- **Toast**: `#toast` (copy server IP feedback).
- **Legal/error pages**: `.px-legal`, `.px-error-page`.

## Server address

`js/site-config.js` → `window.PEGASUS_SITE_CONFIG.serverIp` (`play.pegasuspvp.net`) is the single source for
copy-IP buttons, live status checks, footer addresses and page copy. Do not hardcode the address in pages.

## Homepage layer (`css/home.css`, `js/home.js`)

Loaded by `home.html` and `server/gamemodes.html` (the gamemodes page uses the shared `.hm-*` primitives and the
`.hm-footer`, plus its own `css/gamemodes.css`). Rules are scoped to `.hm-*` and `body[data-page="home"]`; the
redesign keeps the shared shell (header, drawer, auth bridge, toast, cookie banner) and the seasonal layer
untouched. `js/home.js` runs unchanged on both pages — every block (intro veil, live status, embers, pointer
spotlight/parallax, feature-card glow) is skipped when its elements are absent.

- **Type**: Bebas Neue (`.hm-hero-title`, `.hm-h2`, `--hm-display`), Shippori Mincho for Japanese accents
  (`--hm-jp`), Cinzel / Inter from the shared system. Local accents: `--hm-red #C8303F`, `--hm-red-hi #E0454F`,
  `--hm-header-h 68px`.
- **Palette**: reuses the official tokens above plus near-black hero veils (`rgba(7,5,6,…)`) over the artwork.
- **Intro veil** `#hm-intro`: brand crest + wordmark; CSS `hmIntroOut` forwards and JS adds `.is-done` on
  `animationend` (1700 ms fallback). Hidden entirely under reduced motion.
- **Hero** `#hero`: `.hm-hero-stage` holds the illustration (`.hm-hero-art`), veil/bloom layers, embers canvas
  `#hmEmbers`, pointer spotlight `#hmSpot` and the vertical JP rail. Copy: brand + crest, single `<h1>`
  ("GRIND. / DOMINATE."), lead, gold `Join Server` button, `.hm-ipbox` (server address + copy button),
  live status pill `#serverStatusCard` and Discord link.
- **Live status** `#serverStatusCard[data-state="loading|online|offline|error"]`: filled by `js/home.js` from the
  public mcstatus.io API for `PEGASUS_SITE_CONFIG.serverIp` (poll 60 s, 9 s timeout, refresh on tab return).
  It never invents numbers — offline/error states are shown plainly.
- **Sections**: `#intro` (`.hm-frame` + overlapping `.hm-dossier`), `#kitpvp` (`.hm-kit-grid`, `.hm-roadmap`
  with honest `In development` / `Planned` chips), `#features` (12-column bento `.hm-feat-grid` with
  `.hm-feat-wide/half/horizon` and cursor glow), `#join` (`.hm-steps`, `.hm-join-bar`), `#community`
  (`.hm-community-band` with mirrored illustration) and the homepage footer `.hm-footer` (resets the bare
  `footer` rule from `legacy.css`).
- **Motion** (all in `js/home.js`, skipped for `prefers-reduced-motion: reduce` and, where relevant, touch
  pointers):
  - hero entrance `hmRise` stagger + `hmHeroStage` settle;
  - embers canvas — 14/24/36 particles by viewport width, DPR capped at 1.5, pauses off-screen/backgrounded,
    sheds particles under frame drops;
  - pointer spotlight (`--mx`/`--my` on `.hm-hero-spot`) and subtle hero parallax (`--pa-x`/`--pa-y`), rAF
    throttled, fine pointers only;
  - feature-card cursor glow (`--mx`/`--my` on `.hm-feat`);
  - reveal-on-scroll via the shared `[data-reveal]` observer (homepage adds `left`/`right` variants).

## Gamemodes page layer (`css/gamemodes.css`)

Loaded only by `server/gamemodes.html`, after `css/home.css`. Every rule is scoped to `.gm-*` classes or
`body[data-page="gamemodes"]`; `home.css` supplies the shared `.hm-*` primitives (buttons, eyebrow, h2, lead,
chips, live pill, footer, scroll cue, `hmRise` keyframes). The page keeps `data-page="gamemodes"`, the shared
header/drawer (Server group current, Gamemodes `aria-current="page"`), the shared scripts and the `.hm-footer`.

- **Header**: `body[data-page="gamemodes"] .px-header` mirrors the homepage's transparent-over-hero header and
  gains the solid `.is-scrolled` state (blurred `rgba(10, 8, 9, .88)` bar) after 10 px of scroll (`theme.js`).
- **Hero** `#hero.gm-hero`: `gm-hero-stage` (crimson/gold radial washes, dotted grid, outlined `MODES` ghost
  word, the shared `#hmEmbers` canvas, `#hmSpot` spotlight and vertical JP rail `ゲームディレクトリ`).
  `.gm-hero-grid` is two columns (copy / figure) on desktop: single `<h1>` `Enter the arena.` (white, crimson
  skew bar after the period) / `Prove your skill.` (gold gradient), lead, gold `Copy Server IP` button
  (`[data-copy-ip]`), ghost `Explore the mode ↓` anchor to `#current`, the shared `.hm-live` status pill
  (`#serverStatusCard` → mcstatus.io via `js/home.js`) + Discord link, honesty note, and the `kitpvp-duel`
  figure (4:5, offset gold frame `::before`, ribbon `01 Mode · Available`, caption `キットPvP / KitPvP`, subtle
  parallax via `--pa-x/--pa-y`). Copy children rise with `hmRise`; the figure uses `gmArtIn`.
- **01 Current game** `#current.gm-current`: heading + rotated `gm-seal` (`1 Active mode`), the featured
  `article.gm-mode#kitpvp` panel (body: `Available gamemode / 01`, `KitPvP` display title, description, chips
  `Custom PvP` / `Competitive` / `Available`, `Copy play.pegasuspvp.net` + `Read the rules`; plate: grid
  background, ring, `emblem.svg` crest, outlined `01`, `決闘`, `Available` tag) and the `gm-facts` `<dl>`
  (Gameplay / One active gamemode / Server address with `[data-server-ip]` `code`, inline `[data-copy-ip]`
  button and caption).
- **02 Inside KitPvP** `#systems.gm-systems`: four `gm-pillar` cards (Custom Kits — In development; Classic PvP,
  Quests & Progression, Unique Armor Abilities — Planned) using `.hm-feat-ico` / `.hm-feat-idx`, a `hm-chip`
  status and a low-opacity kanji watermark (`装備 剣 試練 鎧`).
- **03 Future modes** `#upcoming.gm-future`: `gm-future-band` with the `world-landscape` illustration under a
  dark-left veil, eyebrow/heading/lead, then `gm-slots` (three dashed `gm-slot` cards numbered 02–04 with lock
  icon, `Coming soon` chip, title, copy and bottom-aligned `Not playable yet` state) overlapping the band's
  bottom edge, followed by the honesty `gm-note`.
- **04 Connect** `#connect.gm-connect-sec`: `gm-connect` panel with `参戦` watermark, `Ready when you are.`,
  the server-address block, `Copy Server IP` + `Opening announcement ↗` and the `hm-link-arrow` links
  (Server rules, Hall of Fame, Support center).
- **Status chip** `.gm-chip-open`: green-tinted `Available` marker with a glowing dot (hero ribbon, featured
  mode tags). `prefers-reduced-motion: reduce` disables hero entrances, parallax on the figure, hover lifts and
  transitions.
- **Responsive**: ≤1080 pillars 2×2; ≤980 hero stacks (figure centred, max 430 px), featured panel stacks with
  the plate as a centred horizontal strip, facts 1-col, slots 1-col max 640 px, connect stacks; ≤680 full-width
  hero buttons, figure becomes 16:11, seal shrinks, headings step down, slots overlap −28 px; ≤400 the address
  row wraps when the copy label shows the IP.

## Store pages layer (`css/store.css`)

Loaded only by the seven store pages (`store.html` + `store/{gold,subscriptions,pets,bundles,tags,mystery-boxes}.html`),
after `css/home.css`. Every rule is scoped to `.st-*` / `.px-catbar` classes or `body[data-page^="store"]`.
`css/theme.css`, `css/legacy.css` and `js/store.js`'s render contract (ids, classes, `data-*` hooks, catalogue
filtering, honest states, cart storage, deep links) are unchanged — the layer restyles the markup `js/store.js`
already emits.

- **Page shell**: `px-body hm-body`, `data-page="store[-<category>]"`, `data-store-category="all|<key>"`, the
  shared header/drawer (Store group current, the page's own link `aria-current="page"`, Store drawer group open),
  the shared `.hm-footer` (Store column lists all seven routes) and the original script set (`store-config`,
  `store-art`, `store`, auth bridge). No `home.js`; no holiday banner, lights or festive controls.
- **Header**: `body[data-page^="store"] .px-header` mirrors the homepage's transparent-over-hero header and gains
  the solid `.is-scrolled` state after 10 px of scroll (`js/theme.js`).
- **Hero** `#hero.st-hero`: `st-hero-stage` (crimson/gold radial washes, dotted grid, outlined ghost word per
  category, vertical JP rail), brand row (crest, wordmark, `ペガサスPvP`), two-line `<h1>` `st-hero-title`
  (line 1 white, line 2 gold→crimson gradient) — per page: The Pegasus / Marketplace., Pegasus / Gold.,
  Every month, / More rewards., Legendary / Companions., Curated / Rewards., Stand out / In chat., Open one /
  And see. — lead, gold `Browse the catalogue` anchor (→ `#storeSections`), ghost `Cart · N` button
  (`#storeCartBtn`/`#storeCartCount`, unchanged hook), and the `#storeBalance` pill (`#storeBalanceValue`).
- **Hero deck** `.st-hero-deck` (decorative, `aria-hidden`): three rotated product-art cards (`st-deck-a/b/c`,
  centre card largest) drawn from `assets/store/` — gold: 1300/16000/65000; subscriptions: tiers 1/3/2; pets:
  cage/hyper/griffin; bundles: starter/overlord/champion; store: adventurer/pet-griffin/gold-65000; tags: a single
  `custom-tag` card; Mystery Boxes: a dashed locked card with padlock + `Not on sale yet` (no invented art).
- **Category rail** `#storeCatbar.st-catbar`: a direct child of `.st-rail` (`position: sticky`, top
  `calc(var(--hm-header-h) + 10px)`), centred with `width: min(1240px, calc(100% - 40px))`; current link gets
  `.is-current` from `js/store.js` (diamond marker, crimson tint). `js/store.js` centres the active link by
  scrolling the rail horizontally (`scrollLeft`) instead of `scrollIntoView`, so page load never scrolls the
  page down on mobile. `#storeSections { scroll-margin-top: calc(var(--hm-header-h) + 82px) }` keeps the anchor
  clear of the sticky rail.
- **Sections**: `.st-body` carries `counter-reset: st-sec`; each rendered `.px-store-section` increments it and
  `px-store-sec-head .px-kicker::before` prints the outlined Bebas number (`01`–`06`) so the section order
  matches the homepage/gamemodes numbering. Headings are Bebas `clamp(40px, 5.2vw, 68px)`, the `px-store-count`
  chip sits bottom-right.
- **Product cards** (JS-rendered): chamfered radius `6px 24px 6px 24px`, gradient panel, gold hairline, hover
  lift + glow; art panel gets a per-category tint via `#cat-gold` … `#cat-tags` and a dotted radial pattern;
  badges squared; names Bebas uppercase; prices Bebas 30 px; `Price pending` renders as a gold chip on dashed
  `.is-pending` cards. Card actions (`.px-btn` inside `.hm-main` only — header/drawer keep the base look) become
  chamfered 9 px buttons: gold, crimson and ghost variants, disabled states flat. The Mystery Box card keeps its
  "Artwork unavailable" placeholder and `Not on sale` disabled button.
- **How panel** `section.st-how#how[data-reveal]`: original "How buying works" copy (online checkout not
  connected, cart saved in this browser only, announcement on Discord) with eyebrow `ご利用案内 / Good to know`,
  `How buying works.` title, honesty chips (`Real catalogue prices`, `Cart saved in this browser`,
  `Checkout not connected yet`) and `hm-link-arrow` links (Store FAQ, Refund policy, Discord), plus a `商店`
  watermark.
- **Dialogs**: `#storeProductDialog` and `#storeCartDialog` keep their markup/ids. `dialog.px-dialog` gets a
  `6px 28px` radius, warm gradient, gold hairline and blurred backdrop; head `h2` is Bebas; `.px-prod-facts`
  rows use a gold left border; `.px-checkout-box`, `.px-tag-builder`, `.px-tag-preview-line`, `.px-cart-row`,
  `.px-cart-total` and `.px-mini-btn` are restyled to the same tokens. Tag builder logic is untouched.
- **Reduced motion**: hero entrances (`hmRise`, `stDeckIn`), hover lifts and transitions are disabled; static
  deck rotations are kept so the composition doesn't collapse.
- **Responsive**: ≤1080 JP rail hidden, deck 400 px; ≤980 hero stacks (copy → deck), deck centred, how panel
  stacks; ≤680 full-width hero buttons, title `clamp(42px, 12.4vw, 70px)`, deck 330 px, rail padding/radius
  reduced, section numbers 32 px; ≤400 rail links tighten.

## Seasonal layer

Controlled by `js/site-config.js` → `window.PEGASUS_SITE_CONFIG`:

- `activeSeason`: `'christmas' | 'none' | 'auto'`. `auto` enables the season inside `startDate..endDate`.
  Shipped value: `'none'` — the official brand direction excludes decorative particles and constantly
  animated backgrounds, so the Christmas layer is opt-in. The window (`2026-12-01` → `2027-01-06`) and all
  assets stay available: set `activeSeason: 'christmas'` or `'auto'` (or preview with `?season=christmas`).
- Preview override (for testing, does not persist): `?season=christmas` or `?season=none`. `theme.js` writes
  `html[data-season]` accordingly.
- **Snow**: `#px-snow` canvas; only created when the season is on and the visitor has not chosen snow off.
- **Lights**: `.px-lights` decorative bulbs under the header.
- **Banner**: `#px-holiday` with tag, text, link `/store`, close `#px-holiday-close`
  (`sessionStorage['pegasus.holiday-dismissed'] = '1'`).
- **Festive audio** (`js/festive-audio.js`, lazy-loaded only on opt-in): synthesised bell tones via Web Audio
  API — no audio files. Muted by default; `#px-sound-toggle` (aria-pressed) and `#px-sound-vol` (disabled
  until on). Keys: `pegasus.sound.v1` = `'on' | 'off'`, `pegasus.sound.volume.v1` = string `'0'..'1'`.
  Nothing autoplays before a user gesture; after reload the preference is restored but the module waits for
  a gesture.
- **Snow preference**: `pegasus.snow.v1` = `'on' | 'off'`.
- **Promotions**: `promotions: []` — with no active, dated promotion the store shows no old price and no
  discount badge. Never add placeholder promotions.

The browser chrome colour is `#0A0809` (`<meta name="theme-color">` on every page and `site.webmanifest`).

## Cookie consent

`#cookieBanner` (`#acceptCookies`, `#rejectCookies`) stores `pegasus.cookie-choice.v1` = `'accepted'` or
`'rejected-optional'`. Optional preferences (season preview, sound) are only written after acceptance.

## Accessibility rules applied

- One `<h1>` per page (legacy hero `<h2>` promoted at build time).
- Skip link `.px-skip`, landmark ids `#main`, `#px-nav`, `#px-footer`, `aria-current="page"` on the active nav
  item, `aria-expanded` on dropdown/drawer toggles, focus-visible outlines, `prefers-reduced-motion` respected
  by the snow/lights animation layer.
- All artwork has `alt` text or `aria-hidden` when decorative.

## Responsive

Single breakpoint around 960px: desktop nav collapses to burger + drawer; grids fall back to 1–2 columns.

Phase 2 verification (2026-12-24, headless Chrome 142 via CDP against `home.html`, real network):

| Viewport | scrollWidth | Horizontal overflow | Console errors / exceptions | Off-line offenders |
| --- | --- | --- | --- | --- |
| 360 × 900 | 360 | none | none | none |
| 768 × 1024 | 768 | none | none | none |
| 1280 × 900 | 1270 (scrollbar) | none | none | none |
| 1920 × 1080 | 1920 | none | none | none |

Each run also confirmed `html[data-season="none"]`, zero visible seasonal elements, `theme-color` `#0A0809`,
`--px-bg` computed `rgb(10, 8, 9)`, gold button gradient `#F6E5BC → #C9A24B → #8C6C2E`, static orbs/stars
(`animation-name: none`), the live status card resolving `online` with `play.pegasuspvp.net`, and the hero IP
text matching `play.pegasuspvp.net`. Screenshots are stored outside the repo (working folder `_phase2/shots/`).

Homepage redesign verification (2026-12-24, headless Chrome via CDP with device emulation, real network):

| Viewport | scrollWidth | Horizontal overflow | Console errors / exceptions |
| --- | --- | --- | --- |
| 390 × 844 (mobile, DPR 2) | 390 | none | none |
| 768 × 1024 | 768 | none | none |
| 1440 × 900 | 1440 | none | none |

Each run also confirmed a single `<h1>`, `#hm-intro` dismissed (`.is-done`), all 25 `[data-reveal]` blocks
revealed after scrolling, no broken or pending images, webfonts loaded, `[data-server-ip]` synced to
`play.pegasuspvp.net`, copy-button `aria-label`s updated, the Copy IP button toggling `.is-copied` with toast
feedback, and the live status pill resolving `online` ("1 / 2026 players online · Paper 26.2") from mcstatus.io.

Gamemodes redesign verification (2026-12-24, headless Chrome via CDP with device emulation, real network):

| Viewport | scrollWidth | Horizontal overflow | Console errors / exceptions | Reveals |
| --- | --- | --- | --- | --- |
| 390 × 844 (mobile, DPR 2) | 390 (height 6345) | none | none | 17/17 |
| 768 × 1024 | 768 (height 5642) | none | none | 17/17 |
| 1440 × 900 | 1440 (height 4525) | none | none | 17/17 |

Each run also confirmed a single `<h1>` ("Enter the arena. / Prove your skill."), no broken or pending images,
`[data-server-ip]` synced to `play.pegasuspvp.net` in 3 places (hero copy uses `[data-copy-ip]` only), copy
`aria-label`s upgraded to "Copy server IP play.pegasuspvp.net" on all 5 buttons, and the live status pill
resolving `online` ("1 / 2026 players online · Paper 26.2") from mcstatus.io. The hero figure and the
future-modes band reuse the homepage illustrations (`kitpvp-duel`, `world-landscape`).
