# Changelog

## 2026-12-28 — Supabase CLI 3.8.0 flag check; deploy script corrected for CLI v3

### Changed

- **`docs/TESTING.md`** — §14 follow-up records the Supabase CLI 3.8.0 check: the first version of
  `deploy-guard.ps1` used CLI v2 syntax (plain `db push` would target a local stack in v3; `secrets set` /
  `functions deploy` now document `--remote=<ref>`). The script in the PegasusGuard workspace was corrected
  to `db push --remote`, `secrets set --env-file <tmp> --remote=<ref>` and `functions deploy
  --remote=<ref> --use-api` (no Docker needed), with the results of the unauthenticated real-CLI runs and
  the re-run shim scenarios.
- **`docs/OWNER-GUIDE.md`** — step 1 notes where the Supabase CLI 3.8.0 is on this PC, how to put it on
  `PATH` for the session, and that CLI v3 asks to confirm each remote change (run it in a normal PowerShell
  window).
- **`docs/PROGRESS.md`** — GUARD-07 evidence updated; new DC-08 row.

### Notes

- Still nothing ran against a logged-in CLI or a live Supabase project (GUARD-03 remains an owner action).
- Documentation only in this repository; the script changes are in the PegasusGuard workspace.

## 2026-12-28 — Scripted PEGASUS GUARD backend deployment and live smoke test

### Changed

- **`docs/OWNER-GUIDE.md`** — step 1 of the PEGASUS GUARD go-live checklist now leads with
  `supabase\scripts\deploy-guard.ps1` (one command for link, migration, secrets and function deploy) and
  the follow-up `supabase\scripts\verify-guard-live.ps1` smoke test; the manual commands stay as the
  alternative.
- **`docs/TESTING.md`** — new §14 records what was executed for both scripts (PowerShell 5.1 parser check,
  fake-CLI shim run of the deploy driver, mock-gateway run of the smoke test in pass and fault modes,
  signing-key pair check, PGlite run of the cron SQL example) and what was not (no real Supabase project).
- **`docs/PROGRESS.md`** — rows GUARD-07 and GUARD-08.

### Notes

- Documentation only in this repository — the scripts themselves live in the PegasusGuard workspace
  (`supabase/scripts/`), with the commands documented in `PegasusGuard/supabase/README.md`.
  `scripts/verify-site.js` still reports 49 HTML pages, 96 text files, 0 failures.
- The licensing backend is still **not deployed** (GUARD-03 remains an owner action).

## 2026-12-27 — PEGASUS GUARD notes in the docs index, environment and operations guides

### Changed

- **`docs/README.md`** — the "Honest status" paragraph now covers PEGASUS GUARD: website flow and update
  manifest live, installer built and tested (unsigned), licensing backend not deployed yet.
- **`docs/ENVIRONMENT.md`** — `downloads/PegasusGuard-Update.json` listed under client configuration; new
  section for where PEGASUS GUARD configuration lives (Supabase secrets only, the app's non-secret
  `guard.client.json`, the MSI in a private Storage bucket — none of it in this repository).
- **`docs/OPS.md`** — routine rows for announcing a new PEGASUS GUARD version and for admin actions on
  `/admin/guard`; rollback note for the release manifest; post-deploy check 6 for the manifest URL.

### Notes

- Documentation only — no page, stylesheet or script changed; `scripts/verify-site.js` still reports 49 HTML
  pages, 96 text files, 0 failures.

## 2026-12-27 — Owner's guide refreshed for the PEGASUS GUARD release

### Changed

- **`docs/OWNER-GUIDE.md`** — rewritten to the final state (it still described the old $150 "Pegasus Guard"
  page with a free MSI link). It now lists the live PEGASUS GUARD flow (`/guard`, `/guard/purchase` with
  manual-approval payment, `/admin/guard` staff dashboard, `/guard/license`, `/guard/download`,
  `downloads/PegasusGuard-Update.json`), an explicit "what is not switched on yet" section (backend not
  deployed, `js/supabase-config.js` empty), and an ordered go-live checklist: deploy the backend (GUARD-03),
  put the public URL + anon key in `js/supabase-config.js`, set the `GUARD_EMAIL_*` secrets, host the MSI in
  a private Storage bucket (`GUARD_INSTALLER_BUCKET` / `GUARD_INSTALLER_PATH`), add `apiBaseUrl` +
  `supabaseAnonKey` to the app's `guard.client.json` and rebuild the installer, decide on the old public
  `downloads/PegasusGuard-1.0.0-Setup.msi`, buy/apply a code-signing certificate (the installer and exe are
  **unsigned** today), then run one complete test sale. Store / Supabase / legal / plugin steps kept.
- **`docs/PROGRESS.md`** — new row DOC-02 (owner guide refresh), open owner decisions 11–12 cross-referenced.

### Notes

- The matching backend deployment notes (private Storage installer steps and the `updateManifestUrl` field
  in the `guard.client.json` example) are in the PegasusGuard project folder: `supabase/README.md`.
- No page, stylesheet or script changed; `scripts/verify-site.js` still reports 49 HTML pages, 96 text files,
  0 failures.

## 2026-12-27 — PEGASUS GUARD release manifest for in-app update checks (Phase 10)

### Added

- **`downloads/PegasusGuard-Update.json`** — the public release manifest read over HTTPS by PEGASUS GUARD's
  **Settings > Application updates > Check for updates**: `{ "version": "1.0.0", "downloadUrl":
  "https://pegasusnetwork.net/guard/download", "notes": "PEGASUS GUARD 1.0.0 for Windows 10 and 11
  (64-bit). One-PC licence, $10 USD." }`. `version` and an `https` `downloadUrl` are required; the app
  compares `version` numerically with its own version and, when a newer one is published, offers a button
  that opens `downloadUrl` (the protected download page) in the default browser. No secrets, no installer
  binary.

### Changed

- **`README.md`** — the `downloads/` row now describes the release manifest as well as the legacy public
  `PegasusGuard-1.0.0-Setup.msi` (kept until the owner confirms removal; untouched).
- **`docs/TESTING.md`** — new §13: Phase 10 verification (manifest live check, site checks, installer test
  summary from the PegasusGuard repository).
- **`docs/PROGRESS.md`** — new rows GUARD-06 (release manifest), REL-01 (PegasusGuard Phase 10 release
  testing) and DC-06 (commit, push, live verification); open owner decision 12 (code-signing certificate).

### Notes

- **Release manifest only — no page, stylesheet or script changed.** `scripts/verify-site.js` still reports
  49 HTML pages, 96 text files, 0 failures.
- The installer itself (WiX MSI `PegasusGuard-1.0.0-Setup.msi`, 54,622,053 bytes, SHA-256
  `DB999B9A794B27610E4EABFDA05DF74A8B86721C83934839AD89CF3886B783EB`) lives in the PegasusGuard repository
  build output (`artifacts/installer/`, git-ignored, **not digitally signed**) and is not committed here.
  Uploading it to private Supabase Storage is still GUARD-03 (owner action).
- Live: commit `33b6949` pushed to `main` 2026-12-27, Actions run `52054209372` ("Deploy website") green;
  `https://pegasusnetwork.net/downloads/PegasusGuard-Update.json` returns HTTP 200 (178 bytes,
  `application/json`); the installed PEGASUS GUARD 1.0.0 app reported "You are running the latest version
  (1.0.0)." against it.
- To announce a new version later: build and publish the new MSI through the protected flow, then update
  `version` (and `notes`, `downloadUrl` if it changes) in `downloads/PegasusGuard-Update.json`.

## 2026-12-26 — PEGASUS GUARD manual-approval wording (Phase 9)

### Changed

- **`guard.html`** — how-it-works step 2 and the payment notice now describe the payment method chosen by
  the owner (directive PART 20: manual approval only): payments are verified on the server; pay $10 USD by
  GCash, Maya or bank transfer, then contact Support with the Order ID and payment reference (the receipt
  number) so an administrator can verify it against the payment record. A browser redirect or success
  message is never trusted.
- **`guard/purchase.html`** — the server-side-verification note and the notice now say payments are verified
  manually: the page creates the order only (no payment is taken here); pay $10 USD by GCash, Maya or bank
  transfer, then send Support the Order ID and payment reference (the receipt number). Support never asks
  for the licence key.
- **`js/guard-purchase.js`** — after `create-guard-order` succeeds, the result panel and status message now
  tell the buyer the order is waiting for an administrator to verify the payment, with the same GCash / Maya
  / bank-transfer and payment-reference instructions.
- **`faq.html`** — the "How do I activate PEGASUS GUARD after buying?" answer now describes manual
  approval (pay $10 USD by GCash, Maya or bank transfer, then send Support the Order ID and payment
  reference / receipt number).

### Notes

- **Payment method decided:** the owner selected **manual approval only** for PEGASUS GUARD; no payment
  gateway adapter exists and live payment processing stays disabled. `verify-guard-payment` remains the
  provider-agnostic HMAC webhook core for a later provider. Backend (PegasusGuard repository): licence
  e-mail delivery, automatic retry pass (15 min → 2 h backoff, 6 attempts), `admin-approve-payment`
  `409 duplicate_reference` / `400 invalid_provider`, `admin-resend-license` marks the order `delivered`;
  56 Deno tests pass.
- Verification: `scripts/verify-site.js` OK (49 HTML pages, 0 failures); headless Chrome harness against
  stubbed Edge Function responses **296/296** (manual-approval copy on `/guard`, `/guard/purchase` static
  and created-order panel, `/faq`) — see `TESTING.md` §12. Live backend not tested.
- Live on pegasusnetwork.net: commit `1b3616b`, Actions run `51960500503` green; `verify-p8-live.js`
  **121/121** (new manual-approval markers on `/guard`, `/guard/purchase`, `/faq` and `/js/guard-purchase.js`
  + headless Chrome at 1440×900 and 390×844, empty-config states included).
- Not changed: the Store FAQ "Online checkout is not connected yet" answer (unrelated store checkout), the
  Guard admin dashboard and its approve dialog (already sends `reference` + `provider`).

## 2026-12-26 — PEGASUS GUARD website (Phase 8)

### Added

- **`guard/purchase.html`, `guard/license.html`, `guard/download.html`, `admin/guard.html`** — customer pages
  and the staff dashboard for PEGASUS GUARD, built on the shared header/drawer/footer shell with the Guard
  sub-navigation (Overview / Buy licence / Order status & reset / Download). `/admin/guard` is `noindex`.
- **`css/guard.css`** — Guard layer (`.gd-*`): sub-navigation, product feature cards, forms, notices, result
  panels, the server-controlled countdown, admin stats/cards/lists and the wide admin dialog. Colours, fonts
  and buttons come from `css/theme.css` tokens.
- **`js/guard-api.js`** — client for the Supabase Edge Functions: public calls use the public anon key,
  admin calls use the signed-in administrator's Supabase Auth access token; shared labels, countdown
  formatting, toasts and copy helper.
- **`js/guard-purchase.js`** — creates a server-side order from the customer's Gmail address
  (`create-guard-order`) and shows the honest "payment is verified manually" state; no client-side payment
  success is ever assumed.
- **`js/guard-license.js`** — order status (`get-guard-order-status`) with the server-anchored waiting-period
  countdown that re-checks the server at zero and every 30 s, plus the device-reset request form
  (`request-guard-reset`).
- **`js/guard-download.js`** — asks `get-guard-download` for a time-limited link for verified orders; the
  installer is never linked directly and non-https links are refused.
- **`js/guard-admin.js`** — staff dashboard: overview counts and pending reset requests, orders (search +
  status filters, approve payment), licences (search, reveal key with reason, resend e-mail, reset device,
  revoke), detail view (order, licence, activations, resets, e-mail deliveries, payment events, reset
  requests, audit) and the audit log with action filter. Every action asks for a reason and re-checks the
  server; the plaintext key only ever appears in the audited reveal dialog.

### Changed

- **`guard.html` rewritten** as the PEGASUS GUARD product page: tagline "PROTECT YOUR PC. UNLEASH YOUR
  PERFORMANCE.", the six features (FPS Booster, PC Booster, Internet Booster, Genuine antivirus integration,
  Gaming launcher, Smart PC diagnostics), price **$10 USD — One PC License**, how it works (order → server
  payment verification → 30-minute waiting period → licence e-mail + protected download), licence terms and
  purchase buttons. The earlier Free download / $150 Premium page and its dialog are retired; the
  now-unreferenced `js/guard.js` was deleted. `downloads/PegasusGuard-1.0.0-Setup.msi` is still in the
  repository until the owner moves it to private storage.
- **`faq.html`** (PEGASUS GUARD & Licensing answers) and **`client.html`** now describe the $10 one-PC
  licence, server-verified payment, the 30-minute waiting period, the licence e-mail and the protected
  download.
- **`sitemap.xml`**: added `/guard/purchase`, `/guard/license`, `/guard/download`. **`README.md`**: Guard
  routes and the Supabase config note.

### Notes

- Online payment provider is **not connected** (owner has not selected one — directive PART 20). Orders stay
  "pending payment verification" until an administrator approves them from `/admin/guard`.
- The Guard pages need the Supabase project URL + public anon key in `js/supabase-config.js`; with the
  shipped empty file they show "licensing server not connected" instead of failing silently.
- Verification: `scripts/verify-site.js` OK (49 HTML pages, 0 failures); headless Chrome harness against
  stubbed Edge Function responses 290/290 — see `TESTING.md` §11. Live backend not tested.
- Live on pegasusnetwork.net: commit `104bb7c`, Actions run `51940920091` green; `verify-p8-live.js`
  111/111 (HTTP markers + headless Chrome at 1440×900 and 390×844, empty-config states included).

## 2026-12-24 — Store pages redesign: anime-inspired marketplace

### Changed

- **Store pages rebuilt** — `store.html` and the six category routes `store/gold.html`,
  `store/subscriptions.html`, `store/pets.html`, `store/bundles.html`, `store/tags.html`,
  `store/mystery-boxes.html` — in the homepage's anime-inspired identity, with clean URLs and canonical URLs
  unchanged. Each page replaces the legacy `px-store-*` markup (and the page's old inline styles) with: the shared
  header/drawer (`Store` group current, the page's own category marked `aria-current="page"`), a cinematic hero
  (`.st-hero`, eyebrow, two-line Bebas title, lead, `Browse the catalogue` + `Cart` buttons with count chip,
  login-linked balance pill, decorative card deck built from existing store artwork, category JP rail and ghost
  watermark), a **sticky category rail** (`nav.px-catbar.st-catbar`) directly above the catalogue, numbered
  sections (`.px-kicker` counter `01…06`), and the "How buying works" panel reusing the original honest copy.
  The two dialogs (`#storeProductDialog`, `#storeCartDialog`), `#storeSections` skeleton and toast are carried
  over with the same ids so `js/store.js` renders everything as before.
- **Per-page heroes** (title line 1 / line 2): Store `The Pegasus / Marketplace.`; Gold `Pegasus / Gold.`;
  Monthly Subscriptions `Every month, / More rewards.`; Pets `Legendary / Companions.`; Bundles `Curated /
  Rewards.`; Custom Tags `Stand out / In chat.`; Mystery Boxes `Open one / And see.` The original meta
  descriptions and canonical URLs are kept; titles follow `<Label> — Store — PEGASUSPVP | Minecraft KitPvP`.
  Mystery Boxes keeps its honest "Not on sale yet" hero card and placeholder art (no artwork is invented).
- **New `css/store.css`** — store layer scoped to `.st-*` and `body[data-page^="store"]`, loaded after
  `home.css` on the seven pages. It restyles the shared `.px-prod-*`, `.px-badge`, `.px-empty`, `.px-dialog*`,
  `.px-tag-builder`, `.px-cart-*`, `.px-mini-btn` and `.px-catbar*` classes without touching `css/theme.css`.
  See `DESIGN-SYSTEM.md` "Store pages layer".
- **`js/store.js` (DOM contract unchanged)** — nav label `Monthly Subscriptions`; `document.title` suffix
  `PEGASUSPVP | Minecraft KitPvP` matching the static titles; mobile rail centring now sets horizontal
  `scrollLeft` instead of `scrollIntoView` (the latter scrolled the whole page on load); detail description and
  missing-art colours moved to the warm palette (`#C9BEC0`, `var(--px-muted)`).

### Reused assets

- Existing `assets/store/*.svg` product illustrations (hero decks per category: gold packages, subscription
  tiers, cage/hyper/griffin pets, starter/champion/overlord bundles, custom tag; store deck
  `bundle-adventurer`, `pet-griffin`, `gold-65000`), `assets/emblem.svg` crest, and the `css/home.css`
  primitives (`.hm-body` tokens, `.hm-hero-brand`, `.hm-btn`, `hmRise`). No new artwork was added.

### Not changed

- Catalogue data and honest states: 19 products across 6 categories; retired pets and the Mystery Box still have
  no product card; Hyper Pet and Cage Pet remain "Price pending — not on sale yet"; Mystery Box stays
  "Not on sale"; cart still ends at "Checkout not configured" (no payment path added). `css/theme.css`,
  `css/legacy.css`, `css/home.css`, `js/theme.js`, `js/site-config.js`, `js/home.js`, `index.html` and every
  other page's navigation/footer are untouched; the cart storage key `pegasus.store.cart.v1` and `?product=`
  deep links are unchanged.

### Verification (2026-12-24)

Local CDP at 390 / 768 / 1440: 0 horizontal overflow, 0 console errors, single `h1`, reveals fire, sticky rail
and header states correct, deep link → dialog → add to cart → cart dialog, tag builder sanitising, price-pending
dialog and mobile drawer all verified; manual replication of the `verify-site.js` rules passes (45 HTML, 87 text
files, 0 failures). Details in `TESTING.md` §10. Node `verify-site.js`, physical devices and Lighthouse/axe not
run locally.

## 2026-12-24 — Gamemodes page redesign: anime-inspired game directory

### Changed

- **Gamemodes page (`server/gamemodes.html`) rebuilt** in the homepage's anime-inspired identity. The legacy
  `pg-*` glass directory and its inline `<style>` block are replaced by: a cinematic hero (`Enter the arena. /
  Prove your skill.`) with the preloaded `kitpvp-duel` figure, ribbon, gold IP button, live status pill and
  Discord link; **01 Current Game** – `One mode. All in.` with an active-mode seal, the featured `KitPvP` panel
  (`Available gamemode / 01`, crest plate `決闘`, chips, copy + rules buttons) and a three-item facts row
  (Gameplay / One active gamemode / Server address with inline copy); **02 Inside KitPvP** – four pillars on the
  same honest roadmap wording (Custom Kits `In development`; Classic PvP, Quests & Progression, Unique Armor
  Abilities `Planned`); **03 Future Modes** – `world-landscape` band + three locked `Coming soon` slots
  (New Adventures, More Challenges, More to Explore) each marked `Not playable yet`, plus the honesty note;
  **04 Connect** – `Ready when you are.` panel with address, copy button, Discord link and quick links. All
  original copy (hero line, featured-mode description, upcoming cards, facts, note) is preserved.
- **Shared anime layer**: `css/home.css` is now loaded by both `home.html` and `server/gamemodes.html`; the page
  reuses the `.hm-*` primitives (buttons, eyebrow, h2, lead, chips, live pill, scroll cue) and the `.hm-footer`,
  and loads the new **`css/gamemodes.css`** for everything `.gm-*` / `body[data-page="gamemodes"]` (hero,
  featured panel, seal, pillars, future band/slots, connect panel, responsive + reduced-motion rules).
- **Scripts**: the page now loads the same set as the homepage (`site-config`, `theme`, Supabase UMD +
  `supabase-config`, `supabase-client`, `pegasus-auth-bridge`, `home.js`). The legacy `site-core.js` and
  `pegasus-ui.js` are no longer loaded here; `js/home.js` gained only a comment update and runs unchanged
  (hero embers/spotlight/parallax + live mcstatus.io status use the same element ids; absent blocks are skipped).
- **Header & footer**: the server group stays current and `Gamemodes` keeps `aria-current="page"` in the desktop
  nav and the mobile drawer (Server group open). The `.px-footer` and festive controls on this page are replaced
  by the shared `.hm-footer` (Play / Store / Community columns, server IP copy, legal links, disclaimer).
- **SEO/meta**: title `Gamemodes — PEGASUSPVP | Minecraft KitPvP`, brand `PEGASUSPVP` in OG/Twitter/JSON-LD, and
  a `CollectionPage` node added to the JSON-LD graph. Canonical URL is unchanged
  (`https://pegasusnetwork.net/server/gamemodes`).

### Reused assets

- `/assets/home/kitpvp-duel(.jpg|-560.jpg)` as the hero figure (preloaded) and
  `/assets/home/world-landscape(.jpg|-860.jpg)` as the future-modes band background; `emblem.svg` for the crest
  plate. No new artwork was added.

### Not changed

- `css/theme.css`, `css/legacy.css`, `js/theme.js`, `js/site-config.js`, `index.html`, the root redirect stubs,
  navigation markup on other pages, sitemap, and every other route.

### Verification (2026-12-24)

Local headless Chrome via CDP (real network): 390×844 (DPR 2), 768×1024 and 1440×900 — 0 px horizontal
overflow, 0 console errors / exceptions, single `<h1>`, 17/17 `[data-reveal]` blocks revealed after scroll, no
broken or pending images, live status `online` ("1 / 2026 players online · Paper 26.2"), `data-server-ip` synced
(3 places), 5 copy buttons labelled, header `.is-scrolled` on scroll, copy click sets `.is-copied` + toast,
mobile drawer opens/closes with Server group + Gamemodes current. `scripts/verify-site.js` rules were replicated
manually (Node unavailable on host): structure/links OK (112 refs, 98 local, 0 broken), 0 IP typos, 0 secret
matches. Details in `TESTING.md` §9.

**Live deployment:** commit `d959410` pushed to `main`; GitHub Actions run `51431777336` completed successfully.
`https://pegasusnetwork.net/server/gamemodes` serves the new build (HTTP 200, title `Gamemodes — PEGASUSPVP |
Minecraft KitPvP`; `css/gamemodes.css`, `css/home.css`, `js/home.js` and the homepage illustrations all HTTP
200). Live CDP checks at 1440×900 (page height 4525 px) and 390×844 DPR 2 (6345 px): 0 px horizontal overflow,
0 console errors / exceptions, 17/17 reveals, live status `online` ("1 / 2026 players online · Paper 26.2"),
header `.is-scrolled`, copy IP `.is-copied` + toast, cookie accept, mobile drawer with Server group open and
Gamemodes current. Details in `TESTING.md` §9.

## 2026-12-24 — Homepage redesign: anime-inspired PEGASUSPVP identity

### Changed

- **Homepage (`home.html`) rebuilt** around a cinematic hero (`GRIND. DOMINATE.`), original key art, server IP
  box with Copy IP, gold Join Server CTA, live status pill, server dossier, KitPvP showcase with honest
  `In development` / `Planned` roadmap, 12-column bento features grid, three-step How to Join, Discord
  community band and a refreshed footer (Mojang non-affiliation disclaimer kept). Shared shell (header,
  drawer, auth bridge, toast, cookie banner) and the `index.html` redirect stub are unchanged.
- **New scoped stylesheet `css/home.css`** (`.hm-*`, `body[data-page="home"]`) built on the official tokens
  plus Bebas Neue / Shippori Mincho display accents, with full responsive breakpoints and a reduced-motion
  block. `css/theme.css`, `css/legacy.css` and `js/theme.js` were not modified.
- **`js/home.js` rewritten**: real live status from mcstatus.io (60 s poll, 9 s timeout, tab-return refresh,
  `loading/online/offline/error` states, never invents numbers), intro veil cleanup, hero embers canvas,
  pointer spotlight + subtle parallax and feature-card glow (reduced-motion / fine-pointer gated).

### Added

- **Original homepage illustrations** under `assets/home/` — hero key art, KitPvP duel, floating-fortress
  landscape and pegasus community scene — each with a smaller `srcset` variant. Documented in
  `docs/ARTWORK.md`; the homepage layer is documented in `docs/DESIGN-SYSTEM.md`.

### Verification (2026-12-24)

Local (headless Chrome via CDP device emulation, real network): 390×844 (DPR 2), 768×1024 and 1440×900 —
0 px horizontal overflow, 0 console errors / exceptions, single `<h1>`, all 25 `[data-reveal]` blocks
revealed after scroll, no broken images, webfonts loaded, `[data-server-ip]` synced, Copy IP toggles
`.is-copied` + toast, live status `online` ("1 / 2026 players online · Paper 26.2"). `scripts/verify-site.js`
rules were replicated manually (Node unavailable on host) and pass.

**Live deployment:** commit `7553dcb` pushed to `main`; `https://pegasusnetwork.net/home` serves the new
build (`css/home.css`, `js/home.js` with plain-digit player counts, `assets/home/*` all HTTP 200). Live CDP
checks against `https://pegasusnetwork.net/home` at 1440×900 and 390×844 (DPR 2): 0 px horizontal overflow
(page height 6116 / 7999 px), 0 console errors / exceptions, live status `online` ("1 / 2026 players online ·
Paper 26.2"), all 25 reveals on mobile scroll, fonts loaded; cookie banner accepts and hides, Copy IP
toggles `.is-copied` + toast. Details in `TESTING.md` §8.

## 2026-12-24 — Phase 2: Brand & Design Foundation

### Changed

- **Official brand palette** applied to `css/theme.css`: page background `#0A0809`, secondary `#110D0F`,
  elevated panels `#191316`, muted borders `#33262B`, text `#F4F0EC` / `#A69DA0`, crimson `#741E2C`
  (deep `#3B101A`), antique gold `#C9A24B` (light `#F0D78C`). 405 colour literals remapped; legacy `--pg-*`
  tokens alias the same values. `css/legacy.css` is unchanged (loaded first, overridden by tokens).
- **Theme colour** `#0A0809` in all 33 HTML pages (`<meta name="theme-color">`) and `site.webmanifest`.
- **Seasonal layer now off by default** (`js/site-config.js` → `activeSeason: 'none'`); snow, lights, banner,
  festive audio and the date window remain available as an opt-in or `?season=christmas` preview.
- **Static backdrop**: removed infinite drift/twinkle animations from `.px-orb-a/b/c` and `.px-stars`
  (`pxDrift` keyframes deleted); stars opacity lowered to `.32`; orb washes retuned to crimson and antique
  gold. UI micro-transitions and `prefers-reduced-motion` handling unchanged.

### Fixed

- **Server address typo** `play.peasuspvp.net` → `play.pegasuspvp.net` in 33 pages; the address now comes
  from one place: `PEGASUS_SITE_CONFIG.serverIp` (`js/site-config.js`), consumed by `js/theme.js`,
  `js/home.js` and `js/site-core.js` (copy-IP buttons, live status card, page footers).

### Added

- `scripts/verify-site.js` — repository verification (local links/assets, server-IP consistency, palette and
  theme-color, seasonal default, secret patterns). Wired as `npm run verify`; not executed locally because
  Node is unavailable on the build host.
- `docs/DESIGN-SYSTEM.md` rewritten for the official palette, motion policy, single-source IP and Phase 2
  viewport results (360 / 768 / 1280 / 1920).

## 2026-12-21 — Christmas Edition redesign, Store overhaul, server integration groundwork

### Added — site

- **Design system & Christmas season**: dark navy / gold / crimson theme (`theme.css`, `theme-extra.css`);
  configurable season (`js/site-config.js` → `activeSeason`: `christmas` | `none` | `auto`, date window
  2026-12-01 → 2027-01-06); falling snow canvas, festive lights, optional seasonal banner, seasonal pill in
  the nav; `?season=christmas|none` preview override.
- **Festive audio** (`js/festive-audio.js`): Web Audio synthesised jingle bells, **muted by default**, toggle
  + volume slider persisted as `pegasus.sound.v1` / `pegasus.sound.volume.v1`, module only loaded after the
  visitor opts in.
- **Cookie consent**: optional storage (snow/sound prefs) only written after "Accept"; rejecting keeps every
  feature working. Choice stored as `pegasus.cookie-choice.v1`.
- **New navigation**: Home, Store dropdown (6 categories + all products), Server dropdown (Gamemodes, Rules,
  Staff, Leaderboards), Punishments, Support dropdown (Support Center, Appeal, Report, Staff Applications,
  FAQ), Pegasus Guard, Pegasus Client (Coming Soon). Mobile drawer with grouped links. Forums removed from
  every page, sitemap and footer.
- **Homepage rewrite**: new hero, server IP pill with copy button, live status card, gamemodes, quick links,
  "how to join" steps, closing CTA.
- **Unified Store** at `/store` with category routes `/store/gold`, `/store/subscriptions`, `/store/pets`,
  `/store/bundles`, `/store/tags`, `/store/mystery-boxes`; product cards, detail dialogs, cart drawer with
  honest "Checkout not configured" state, product deep links (`?product=`), Custom Tag live builder.
- **Store catalogue rules**: 7 Gold packs, 4 Bundles, 3 Subscriptions, Custom Tag $5, **Pets limited to
  Hyper, Cage, Griffin** (14 old pets retired, data untouched); `pet-griffin` $15.00 active; Hyper and Cage
  `pricePending: true` (no fabricated price); Mystery Boxes marked not on sale; no fake discounts or
  strike-through prices; `promotions` ships empty.
- **Pegasus Guard page** (`/guard`): free download of `PegasusGuard-1.0.0-Setup.msi`, Free vs Premium
  ($150.00) comparison, honest "online checkout is not connected yet" dialog. Product id
  `pegasus-client-premium` kept.
- **Pegasus Client page** (`/client`): "Coming soon" — no download, no price.
- **Server pages**: `/server/gamemodes`, `/rules`, `/staff`, `/staff-applications`.
- **Hall of Fame**: `/leaderboards`, `/leaderboards/punished`, `/leaderboards/staff` (tab switching updates
  URL + title via `replaceState`).
- **Punishment Center**: stats cards, records from the LiteBans export, "Appeal" links for active/permanent
  bans and mutes (`/support/appeal?player=…&type=ban|mute`), `?player=` prefill, deep-link restore
  `/punishments/player/<name>`.
- **Support**: `/support`, `/support/appeal`, `/support/report`, `/faq`; appeal prefill module; report and
  login wording no longer mentions forums (form field `id`/`name` kept for compatibility).
- **Legal pages**: `/terms`, `/privacy`, `/refunds`, `/credits` — Draft 1, visibly marked "Draft — requires
  owner review", with `[bracket]` placeholders.
- **Error pages**: branded `404.html` (restores `/punishments/player/<name>`, `/support/tickets/<id>`,
  `/store/<category>/<product>` deep links) and `500.html`.
- **Branding**: hand-authored SVG emblem, wordmark, Guard/Client marks, favicon SVG + PNG family (16/32/48,
  apple-touch, 192/512, maskable), `site.webmanifest`, 1200×630 Open Graph image.
- **Artwork**: 18 hand-authored SVG product illustrations in `assets/store/`.
- **SEO**: unique titles and meta descriptions per page, canonicals, Open Graph/Twitter tags, JSON-LD
  (`Organization`, `WebSite`, page-specific), `robots.txt` (disallows `/admin`, `/ticket`, `/login`),
  `sitemap.xml` (28 indexable URLs), `noindex` on login/ticket/admin/error/stub pages.
- **Clean URLs**: all `.html` links replaced with clean routes (`/store/gold`, `/support/appeal`, …);
  12 static redirect stubs for old addresses; 404 handler for dynamic deep links.
- **Docs**: 22 files in `docs/` (this changelog, audit, plan, design system, artwork, API, database,
  migrations, bridge design, plugin, integration notes, security, compliance, testing, environment, ops,
  redirects, owner guide, progress, credits) and a root `README.md`.
- **Backend groundwork (not active)**:
  - `supabase/005_store_delivery_pets.sql` — additive migration (tables for payment events, delivery jobs,
    store promotions, pet ownership/cooldowns/activation log, mystery box inventory/openings, audit log,
    site config; RLS enabled on every table; public read only for live promotions and public config flags).
  - `supabase/005_store_delivery_pets_down.sql` — rollback for 005 only.
  - `minecraft/pegasus-pets/` — Paper plugin source (PetType, PetRules, PetSettings, OwnershipStore,
    CooldownStore, CageService, PetService, PetCommand, PegasusPetsPlugin, `config.yml`, `plugin.yml`,
    JUnit `PetRulesTest`). **Source only — not compiled, not tested.**
- **Workflow**: rsync now also excludes `docs`, `minecraft`, `api` and `*.php` from the deployed artifact
  (the PHP entry points stay in the repository for PHP hosting and are no longer published as raw source on
  Pages). LiteBans export step and its secrets are unchanged.

### Changed

- `js/store.js` replaced by the unified store implementation; old `store.html` content replaced by `/store`.
- Legacy hero `<h2>` headings normalised so every page has exactly one `<h1>` (build step; CSS selector
  mirroring added for `.pg-hero` / `.pg-heading`).
- `js/account.js` return-target whitelist restricted to clean routes.
- Staff page / forums references removed from navigation, footer and copy.

### Removed

- Forums pages from the published site (`forums.html`, `community.html`, forum scripts) — database tables
  and SQL (`supabase/002_forums_system.sql`) untouched.
- Old sale listings for the 14 retired pets (data kept as `retired: true, active: false`).

### Not changed

- `scripts/export-punishments.js`, LiteBans schema/queries/credentials, `js/punishments-static.js` data
  source, `supabase/001`–`004` SQL, Guard MSI download payload, workflow trigger/schedule and secrets.

### Verification

See `TESTING.md` and the final delivery report. Local: build OK (127 files); unit 33/33; linkcheck 45 HTML
files / 28 sitemap URLs; secret scan 0 findings; headless Chrome probe failures = 0 (60/60 route×viewport
checks + 11 functional blocks).

**Live deployment (2026-12-21):** commits `1ac8dc5` and `574732a` pushed to `main`; GitHub Actions run
`50764350940` on `574732a` completed successfully (install, LiteBans export, build, upload, deploy).
Live checks against `https://pegasusnetwork.net`: **111/111 ok** — 31 clean-URL pages return 200 with the
expected titles; `/js/store-config.js` evaluates to 17 pets (14 retired, active Hyper/Cage/Griffin; Hyper and
Cage price-pending, Griffin `priceMinor: 1500`); rendered `/store/pets` shows "Price pending" for Hyper/Cage
and $15.00 + one "Add to cart" for Griffin; `/home` renders with the Christmas banner/lights; appeal prefill
(`TestPlayerAlpha`/Ban), invalid-player rejection, `/punishment-appeal.html?player=Steve&type=mute`
redirect+prefill, `/store/pets/pet-griffin` and `/punishments/player/TestPlayerAlpha` deep-link restores all
work live; 13 redirect stubs serve meta refresh + JS; `/forums`, `/community`, unknown URLs return HTTP 404
with the branded page; `data/punishments.json` fresh (`2026-12-21T08:54:16Z`, bans 6, kicks 5); MSI 200,
83,177,472 bytes, OLE header `d0cf11e0`; `docs/`, `minecraft/`, `supabase/`, `scripts/`, `README.md`,
`package.json`, `api/`, `*.php` all 404; HTTPS 200 via `GitHub.com`. No console errors or exceptions on the
live pages checked (only the informational Supabase-not-configured warning). Not verified via API: the HTTPS
enforcement checkbox in GitHub Pages settings (confirm in repository settings).
