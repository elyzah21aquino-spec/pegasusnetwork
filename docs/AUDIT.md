# Audit of the site before the December 2026 redesign

Scope: the live repo at commit `cad3150` (branch `main`, `https://pegasusnetwork.net`), inspected file by file
before any change. Nothing was deleted from the old pages until its replacement was built and link-checked.

## 1. Structure

- Static multi-page site, 30+ top-level `.html` files, each a full standalone document (~20–60 KB), with no
  shared layout: header, footer, scripts and nav were duplicated on every page.
- CSS split across `css/pegasus-base.css`, `pegasus-design-system.css`, `site-overhaul.css`, `store.css`,
  `staff-overhaul.css` plus page-level `<style>` blocks. Several overlapping "themes" (banners, hero variants).
- Navigation mixed Forums, Store, Gold Store, Subscriptions and Pegasus Client pages. Old URLs were `.html`
  paths (`gold-store.html`, `pegasus-client.html`, `punishment.html`, `gamemode.html`, …).
- `community.html`, `forums.html` and forum scripts (`js/forums.js`, `js/forum-supabase-adapter.js`) were
  still shipped even though the brief retires the forum from the public site.

## 2. Store problems found

- Two separate store surfaces: `store.html` (in-game items) and `gold-store.html` (Gold), plus
  `subscriptions.html` and `pegasus-client.html`.
- The pets catalogue listed 17 pets. Only three are approved: Hyper, Cage and Griffin. The other 14 had to be
  retired from sale without deleting ownership data.
- `js/store-config.js` shipped `catalogueUrl: ''`, `checkoutUrl: ''`, `paymentHosts: []` — no checkout is
  wired. `js/guard.js` pushes the `pegasus-client-premium` product ($150) at runtime.
- No real promotion existed in `site-config`. Any crossed-out price or discount badge would have been invented.
- Mystery box product existed but was not configured for sale.
- Hyper and Cage had no approved price.

## 3. Data integrations found

- **LiteBans**: `scripts/export-punishments.js` (run by the workflow every 10 minutes) writes
  `data/punishments.json`; `js/punishments-static.js` maps rows to statuses
  `active | permanent | expired | removed | recorded`. Left untouched. Uses env vars
  `LITEBANS_DB_HOST/PORT/NAME/USER/PASS`.
- **Supabase**: `js/supabase-config.js` ships empty. `js/supabase-client.js`, `pegasus-auth-bridge.js`,
  `account.js`, `staff-supabase-adapter.js`, `support-supabase-adapter.js` read it. SQL migrations 001–004 exist
  (staff, forums, announcements, support tickets). No Gold balance, delivery, payment or pet tables existed.
- **PHP**: `api/ping.php`, `api/punishments.php`, `punishments.php`, `api/config.example.php` — legacy/support
  files kept as-is.
- **Server status**: `js/public-stats-ui.js` renders the live status card from public APIs (e.g. mcsrvstat).
  It showed OFFLINE during local testing because the probe cannot reach external APIs from its test origin;
  this is data, not a site defect.

## 4. Security / trust observations

- All business rules were client-side: prices, product visibility and "checkout" lived in JS. Nothing on the
  client can be trusted for money, ownership or cooldowns — noted as a design rule for this release (see
  `SECURITY.md`).
- No service-role key or LiteBans credential appears in the deployed files (verified by `_scratch/test/scan.js`,
  0 findings). `docs/` and `supabase/` are excluded from deployment.
- `account.js` `safeReturnTarget()` allowed any `.html` path; after clean URLs it needed a whitelist.
- `admin.js`, `staff-apply.js`, `site-core.js` contained hard-coded `.html` links that would break under clean
  URLs; patched at build time (see `PLAN.md` §4).

## 5. Accessibility / SEO observations

- Several pages had no `<h1>` (rules, login, player, discord-rules used hero `<h2>`), and `support.html` had
  two. Fixed at build time.
- Duplicate titles/descriptions across old pages, no canonical tags, no Open Graph image, no JSON-LD,
  no sitemap, no webmanifest.
- No branded 404/500 page (GitHub Pages served its default 404).
