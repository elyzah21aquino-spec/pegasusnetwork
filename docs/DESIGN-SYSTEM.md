# Design system

Dark MMORPG-inspired "Pegasus" theme (warm obsidian, antique gold, crimson) layered over the legacy stylesheet
bundle. Tokens live at the top of `css/theme.css`; seasonal and page-layer rules are appended to the same file
under "REDESIGN LAYER (v3)". `css/legacy.css` is loaded first for older `pg-*` components and its palette is
overridden through the `--pg-*` / `--gold*` variables in `:root`.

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

- No constantly animated backgrounds, drifting orbs, twinkling star layers or floating decorative particles.
  The `.px-bg` washes and `.px-stars` specks are static and low-contrast.
- Animation is limited to short UI transitions (hover/active buttons, page fade, status dot pulse, skeleton
  shimmer, reveal-on-scroll) and the opt-in seasonal layer.
- `prefers-reduced-motion: reduce` neutralises every animation and transition (see "Reduced motion" block in
  `css/theme.css`).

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
