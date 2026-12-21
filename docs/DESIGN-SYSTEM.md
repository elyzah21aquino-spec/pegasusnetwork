# Design system

Dark / gold / crimson "Pegasus" theme layered over the legacy stylesheet bundle. Tokens live at the top of
`css/theme.css`; seasonal and page-layer rules are appended from `theme-extra.css`.

## Palette (CSS custom properties)

| Token | Value | Use |
| --- | --- | --- |
| `--px-bg` | `#08090D` | Page background |
| `--px-panel` / `--px-glass` | translucent panels | Cards, hero panels (blurred) |
| `--px-ink` | near-white | Primary text |
| `--px-muted` | cool grey | Secondary text |
| `--px-gold` | warm gold | Accents, headings highlight, "gold" buttons |
| `--px-crimson` | `#C8202F`-family red | Primary CTA, brand red, active nav |
| `--px-line` | hairline border | Panel borders |

Display type is a high-contrast serif for hero titles (`PEGASUSPVP`, `The Pegasus Marketplace`,
`Punishment Center`); UI text is Inter with system fallbacks. Gold gradient text uses
`background-clip: text` with a fallback colour.

## Core components

- **Header** (`#px-header`): seasonal banner slot (`#px-holiday`), lights strip (`.px-lights`), logo
  (`.px-brand` with `/assets/branding/emblem-small.svg` + wordmark), `#px-nav`, header actions
  (`Log in`, `Register`), burger `#px-burger`.
- **Dropdowns**: `.px-nav-group[data-group]` with `.px-nav-toggle[data-toggle]`, `.px-menu`, `.px-menu-link`
  carrying `data-nav` keys. Open state `is-open`, `aria-expanded`.
- **Mobile drawer** `#px-drawer`: overlay drawer with `<details>` groups (Store / Server / Support), direct
  links, Log in / Register, close button `#px-drawer-close`.
- **Footer** `#px-footer`: link columns, festive controls (`.px-festive-controls`: `#px-snow-toggle`,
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

## Seasonal layer

Controlled by `js/site-config.js` → `window.PEGASUS_SITE_CONFIG`:

- `activeSeason`: `'christmas' | 'none' | 'auto'`. `auto` enables the season inside `startDate..endDate`.
  Shipped value: `'christmas'`, window `2026-12-01` → `2027-01-06`.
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
Probe checked widths 1440×900 and 390×844 with zero horizontal overflow on all 30 routes.
