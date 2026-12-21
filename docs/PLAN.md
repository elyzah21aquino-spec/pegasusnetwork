# Plan and implementation notes

The site is built by a small Node script (`_scratch/build/build.js` in the working workspace, not shipped)
from: the previous site (`website-old/pegasusnetwork-main/`), hand-written fragments (`fragments/`), new page
scripts (`pages/`), theme files (`theme.css`, `theme-extra.css`, `theme.js`) and authored artwork. The built
output is what you see in the repository root (`pegasusnetwork.net`).

## 1. What was kept

- GitHub Pages + `.github/workflows/static.yml` (push, 10-minute schedule, manual dispatch) and the LiteBans
  export step (`scripts/export-punishments.js`, read-only, unchanged).
- Existing feature pages that already worked: login/account, staff, staff applications, support hub,
  appeal form, player report form, ticket detail, player profile, admin dashboard, Discord rules, FAQ.
- Legacy scripts that still provide those features (`account.js`, `staff.js`, `support.js`, `ticket-detail.js`,
  `intake-forms.js`, `rules-ui.js`, `discord-rules-ui.js`, `public-stats-ui.js`, `pegasus-ui.js`, `site-core.js`,
  `pegasus-auth-bridge.js`, `supabase-client.js`, `punishments-static.js`).
- `js/store-config.js` data (prices for Gold/bundles/subscriptions/tag, existing product ids), with a
  build-time patch appended (`store-patch.js`) for the pet rules.
- Legacy CSS bundle as `css/legacy.css` so old pages keep their styling.

## 2. What was replaced

- **Layout**: every page is now rendered through one layout (`layout.js`) with one header, footer, cookie
  banner, seasonal layer and script order. New pages are fragments; legacy pages reuse only their `<main>`.
- **Navigation**: HOME `/home` · STORE ▾ (6 categories) · SERVER ▾ (Gamemodes, Rules, Staff, Leaderboards) ·
  PUNISHMENTS `/punishments` · SUPPORT ▾ (Support Center, Punishment Appeal, Player Report, Staff Applications,
  FAQ, Player Profiles, Discord Rules) · PEGASUS GUARD `/guard` · PEGASUS CLIENT `/client` with a
  "Coming soon" tag. Forums are gone from nav, footer, drawer, login and rules.
- **Store**: one `/store` with `/store/{gold,subscriptions,pets,bundles,tags,mystery-boxes}`; cards, detail
  dialogs, a localStorage cart and honest "checkout not configured" states. No fake discounts; promotions
  only render if a real, active, dated promotion is configured in `js/site-config.js`.
- **Pets**: only Hyper (Speed VI, 10 s), Cage (cage trap, 60 s) and Griffin (Strength IV, 5 s); shared
  5-minute per-player cooldown. Griffin keeps its existing $15.00. Hyper and Cage are active but
  **price pending** — no price is invented, and their add-to-cart controls are disabled.
- **Pegasus Guard**: renamed from "Pegasus Client" product, product id `pegasus-client-premium` kept, $150
  kept, free download link `/downloads/PegasusGuard-1.0.0-Setup.msi` (83 MB). **Pegasus Client** is a
  separate "Coming soon" page with no download and no price.

## 3. Clean URLs and redirects

Routes are emitted as `<route>.html` files (e.g. `store/gold.html`, `server/gamemodes.html`,
`leaderboards/staff.html`); GitHub Pages serves `x.html` for `/x`. Every old `.html` URL exists as a redirect
stub (meta refresh + `location.replace`, query string preserved). Dynamic paths that only a server could
route (`/punishments/player/<name>`, `/store/<cat>/<product>`, `/support/tickets/<id>`) are handled by the
inline script in `404.html`. Full table: `REDIRECTS.md`.

## 4. Build-time patches to legacy scripts (no behaviour rewrites)

| File | Patch |
| --- | --- |
| `js/account.js` | `safeReturnTarget()` whitelist rewritten for clean routes; default fallback `/home`; forum-list guard when the forum section is absent |
| `js/staff-apply.js` | post-login redirect `/login?redirect=/staff-applications&apply=` |
| `js/site-core.js` | search fallback `/home` instead of `index.html` |
| `js/admin.js` | 6 hard-coded `.html` links rewritten to clean routes |
| `js/staff.js` | null guards for staff-management elements absent on the public page |
| `js/punishments.js` (new copy) | appeal links on active/permanent bans and mutes; `?player=` prefill |
| `js/leaderboards.js` (new copy) | absolute `/data/punishments.json`, title + `replaceState` per board |
| `js/store-config.js` | `store-patch.js` appended (retire 14 pets, add Hyper/Cage as price-pending, keep Griffin $15) |

`js/store.js` (old store modal) and `js/forums.js`, `js/forum-supabase-adapter.js` are no longer copied to the
output. `js/punishments-static.js` is byte-identical to the previous release.

## 5. Hero heading normalisation

Legacy pages used `<h2>` in `header.pg-hero` and `support.html` had two `<h1>`s. The build promotes the hero
heading to `<h1>` and demotes any extra `<h1>` to `<h2>`, and mirrors the existing CSS selectors
(`.pg-hero h1`, `.pg-heading h2`) so styling is unchanged.

## 6. Server-integration deliverables

- `supabase/005_store_delivery_pets.sql` + `_down.sql`: additive tables for payment events, delivery jobs,
  promotions, pet ownership/cooldowns/activation log, mystery box inventory/openings, audit log, site config.
  RLS on everywhere; browser grants only for live promotions, own ownership rows and public config keys.
- `minecraft/pegasus-pets/`: Paper plugin source implementing the three pet rewards and the shared cooldown.
  **Source only — not compiled, not tested.**
- No website-to-server bridge exists: checkout is not connected and nothing writes delivery jobs or ownership
  yet. See `BRIDGE.md`.
