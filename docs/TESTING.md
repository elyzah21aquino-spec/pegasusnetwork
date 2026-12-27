# Testing

All test tooling lives in `_scratch/test/` in the working workspace and is **never deployed or committed**.
Each script exits non-zero on failure. The workspace is not part of the repository.

## 1. Build

```
node _scratch/build/build.js
```

Result: `Built 127 files … Pages: 33 … Redirects: 12 … JS files: 31 | CSS: legacy.css, theme.css`.

## 2. Unit checks — `node unit.js`

Result: **UNIT OK — 33 checks passed**. Covers:

- Store catalogue (reads built `js/store-config.js` in a VM): unique ids; only `pet-hyper`, `pet-cage`,
  `pet-griffin` not retired; all 14 other pets `retired: true, active: false`; `pet-griffin` $15.00 active and
  not pending; copy states Hyper "Speed VI / 10 seconds / 5-minute cooldown", Cage "60 seconds / 5-minute
  cooldown", Griffin "Strength IV / 5 seconds / 5-minute cooldown"; Hyper and Cage `priceMinor: null`,
  `pricePending: true`, `active: true`; every active product is priced or explicitly price-pending; no
  non-positive prices; no `compareAtPrice`/`originalPrice`/`discountPercent`; mystery boxes not on sale; ≥7
  gold packs active and priced; `guard.js` keeps product id `pegasus-client-premium`, name "Pegasus Guard
  Premium Licence" and `priceMinor: 15000`.
- Site config: `activeSeason` is christmas/none/auto (shipped value `none` since Phase 2, 2026-12-24);
  `promotions` is empty.
- Punishment status derivation (legacy `js/punishments-static.js` in a VM against a 22-row mock): statuses
  limited to `active|permanent|expired|removed|recorded`; active filter; expired filter; name lookup; stats
  total 22.
- Plugin `config.yml` constants: Hyper amplifier 5 / 200 ticks; Griffin amplifier 3 / 100 ticks; Cage 60 s /
  1200 ticks; cooldown 300 s.

## 3. Link, SEO and redirect checker — `node linkcheck.js`

Result: **LINKCHECK OK — checked 45 HTML files, 28 sitemap URLs**. Fails on: broken internal links, any
non-clean internal link (`.html` or `/`), redirect stub without meta refresh/JS, stub pointing to another
stub, non-stub with meta refresh, missing/duplicate title or description, missing/mismatched canonical,
canonical on 404/500, unexpected/missing `noindex`, missing OG tags / JSON-LD / manifest link, sitemap entry
pointing to a stub or noindex page, missing manifest icon, shipped forums files.

## 4. Secret / private-host scan — `node scan.js`

Result: **SECRET SCAN OK — 127 built files scanned (116 deployed by the workflow), 0 findings**. Server-only
files (`scripts/`, `api/`, `supabase/`, `punishments.php`, `package*.json`) are excluded from the scan because
the workflow does not deploy them; documentation lines that mention `service_role` as a warning are
allow-listed by exact text.

## 5. Headless-Chrome probe — `node server.js` then `node probe.js`

`server.js` emulates GitHub Pages on `http://127.0.0.1:8765`: clean URLs (`x.html`), nested routes
(`dir/x.html`, `dir/index.html`), `404.html` with status 404 and URL preserved, and `/data/punishments.json`
served from `mock-punishments.json` (test data only).

Result of the full run: **failures = 0**.

- **Matrix** — 30 routes × 2 viewports (desktop 1440×900, mobile 390×844) = 60 checks. For each: no local
  console errors/exceptions/failed requests/HTTP ≥ 400; expected `<title>`; `<h1>` in `<main>`; correct
  `data-page`/active nav (`aria-current="page"`); no closed drawer visible; no horizontal overflow; burger
  shown on mobile and hidden nav; cookie banner hidden for a consented visitor.
- **Functional blocks (11)**:
  1. HTTP statuses from Node: key routes 200, `/downloads/PegasusGuard-1.0.0-Setup.msi` 200 (~83 MB),
     `/forums`, `/community`, `/does-not-exist-xyz` 404 with the branded page.
  2. Home: hero copy/IP, copy-IP toast, Store dropdown (6 categories + All Products), footer links (30),
     no "forum" in nav/footer/drawer, Client "Coming soon" marker.
  3. Season: `?season=none` hides lights/banner/seasonal pill/snow/festive controls and never loads the audio
     module; `?season=christmas` shows them; sound muted by default (`aria-pressed=false`, slider disabled,
     module not loaded); enabling loads `festive-audio.js`, persists `pegasus.sound.v1=on`, enables the
     slider; volume 40 → `pegasus.sound.volume.v1='0.4'`; reload restores toggle/slider without autoloading
     the module; toggle off persists; snow toggle persists; banner dismiss works.
  4. Store: `/store` cards ≥15 with no retired pet, no `<del>`/discount markup, guest balance message;
     `/store/pets` exactly 3 cards, Hyper/Cage show "Price pending" with disabled buttons and no add
     control, Griffin $15.00 + add-to-cart; detail dialog content and `?product=pet-griffin`; cart dialog
     with item, total and disabled "Checkout unavailable" + "CHECKOUT NOT CONFIGURED"; `?product=` deep link
     opens pending Hyper dialog; Custom Tag builder preview `[Ember] Player123`, colour applied, sanitizer
     turns `Em!ber<script>` into `Emberscript`; mystery boxes page has no add button and says not on sale;
     gold page 7 priced packs with add buttons.
  5. Guard + Client: Guard download link is the MSI, premium product $150 with id, premium dialog says
     "Online checkout is not connected yet"; Client page says Coming soon, not available, no download,
     no price.
  6. Punishments (mock data): 6 stat cards filled, cards rendered, appeal links only on active/permanent
     bans/mutes with `/support/appeal?player=…&type=ban|mute`, warnings tab has none, `?player=` prefill,
     `/punishments/player/TestPlayerAlpha` deep link restores to `/punishments?player=…`.
  7. Leaderboards: `/leaderboards/staff` loads staff board with rows + 3 podium places and data-source note;
     clicking Punished updates title and URL to `/leaderboards/punished`.
  8. Support forms: appeal prefill (`TestPlayerAlpha`/`Ban`), invalid `?player=<script>` rejected,
     `type=vpn` → VPN Blockage; report label "Related evidence link (optional)" with `data-label` updated and
     `id`/`name` kept, no "forum" word; rules page has Discord link and no forum mention; login has no forum
     activity section, no forums link, updated notifications copy.
  9. Redirects: 15/15 old URLs (incl. query preservation and deep links) land on the clean route; appeal
     redirect keeps prefill; `/store/pets/pet-griffin` opens the Griffin dialog.
  10. Error pages: 404 title/h1/links/noindex/no canonical; 500 h1/noindex.
  11. Mobile drawer: opens (aria-expanded, width), has Store/Server/Support groups and links, closes.

Screenshots are saved to `_scratch/test/shots/` and the last run's data to `_scratch/test/results.json`.

## 6. NOT TESTED (cannot be executed in this environment)

- **Lighthouse / axe** automated audits — no runnable Lighthouse or axe-core in the offline harness.
- **Live Supabase flows** (login, tickets, staff applications) — `js/supabase-config.js` ships empty.
- **Real `data/punishments.json`** — the probe uses a mock; the real file is produced only by the workflow.
- **External network calls** from the test origin (server-status API) — blocked/unreachable in the sandbox;
  the status card showed its honest offline state. Pages with external requests (e.g. `/staff`) logged
  external network failures but zero local errors.
- **`minecraft/pegasus-pets`** — not compiled (`gradle build` not run); JUnit `PetRulesTest` not run.
- **`supabase/005_store_delivery_pets.sql`** — not applied to Postgres.
- **Real devices / browsers** — only headless Chrome (Desktop + mobile emulation) was used.
- **Payment / checkout** — not connected by design.
- **Live deployment** — verified separately after push (see `CHANGELOG.md` / final report).

## 7. Live verification — `node live.js` (after deploy, 2026-12-21)

Runs against `https://pegasusnetwork.net` (not the local mock server). Result: **111/111 ok, failures=0**.
Covers: 31 clean-URL pages (status 200, final URL, title, marker); `js/store-config.js` evaluated in a VM
(17 pets, 14 retired, active Hyper/Cage/Griffin, Hyper/Cage pending with no price, Griffin 1500, mystery box
inactive, no discount fields) and `js/site-config.js` (`activeSeason: "christmas"`); headless-Chrome DOM
renders of `/store/pets` (Price pending ×2, $15.00, one Add to cart, checkout note, no retired pets),
`/home` (hero, IP, Christmas banner/lights), `/punishments` (records + 3 appeal links from real data),
`/guard` (MSI link, $150 Premium); CDP checks of `/support/appeal` prefill (`TestPlayerAlpha`/Ban), invalid
`?player=<script>` rejected, `/punishment-appeal.html?player=Steve&type=mute` redirect+prefill,
`/store/pets/pet-griffin` → `?product=pet-griffin` with dialog text, `/punishments/player/TestPlayerAlpha` →
`?player=TestPlayerAlpha`; 13 redirect stubs (meta refresh + JS); `/forums`, `/community`, unknown → 404
branded page; 3 deep-link 404 handlers; `/data/punishments.json` fresh export; robots/sitemap(28)/manifest/
favicons/OG image (1200×630)/CSS 200; MSI 200 with `Content-Length: 83177472` and OLE header `d0cf11e0`;
excluded paths (`/docs/…`, `/minecraft/…`, `/supabase/…`, `/scripts/…`, `/README.md`, `/package.json`,
`/punishments.php`, `/api/*`) all 404; HTTPS 200 via `GitHub.com`. `inspect.js` (CDP) on `/home`,
`/store/pets`, `/punishments`, `/guard`, `/support/appeal`: no console errors, no exceptions, 0 overflow;
the only console message is the informational Supabase-not-configured warning.

Still NOT verified: HTTPS enforcement checkbox and custom-domain state inside GitHub Pages settings (no
repo-admin API access here — check repository Settings → Pages); live Supabase flows; real payment flow;
Lighthouse/axe.

## 8. Homepage redesign verification (2026-12-24)

Local CDP runs (headless Chrome, real network, `home.html` via static server):

| Viewport | scrollWidth × height | Overflow X | Console errors / exceptions | Reveals |
| --- | --- | --- | --- | --- |
| 390 × 844 (mobile emulation, DPR 2) | 390 × 7999 | 0 | 0 / 0 | 25/25 |
| 768 × 1024 | 768 × 6784 | 0 | 0 / 0 | 25/25 |
| 1440 × 900 | 1440 × 6054 | 0 | 0 / 0 | 25/25 |

Each run: `h1Count: 1`, `#hm-intro` dismissed (`.is-done`), no broken/pending images, webfonts
(Bebas Neue / Shippori Mincho / Cinzel) loaded, `[data-server-ip]` → `play.pegasuspvp.net`, copy-button
`aria-label`s updated, `#serverStatusCard` `data-state="online"` ("1 / 2026 players online · Paper 26.2").
Copy IP click → `.is-copied`, label swap, `#toast` "Server IP: play.pegasuspvp.net" (clipboard write is
denied in headless, exercising the shared fallback branch). Reduced-motion layout captured via
`--force-prefers-reduced-motion`; normal-motion hero captured after entrance animations settled.

Live (after push, `https://pegasusnetwork.net/home`): same CDP diagnostics at 1440×900 and 390×844
(DPR 2, full-page scroll) — 0 px overflow, 0 console errors / exceptions, live status `online`
("1 / 2026 players online · Paper 26.2"), 25/25 reveals on mobile scroll, fonts loaded; cookie banner
accepts and hides; Copy IP toggles `.is-copied` + toast; `#px-year` = 2026. `css/home.css` 42,735 B and
`assets/home/hero-keyart.jpg` 343,760 B return HTTP 200.

Not covered: physical devices; Lighthouse/axe (`TST-02` still pending); `node scripts/verify-site.js` could
not be executed here (Node unavailable) — its rules were replicated manually and pass.

## 9. Gamemodes page redesign verification (2026-12-24)

Local CDP runs (headless Chrome, real network, `server/gamemodes.html` served via the same static preview server
with clean URLs, cookie consent accepted before capture):

| Viewport | scrollWidth × height | Overflow X | Console errors / exceptions | Reveals |
| --- | --- | --- | --- | --- |
| 390 × 844 (mobile emulation, DPR 2) | 390 × 6345 | 0 | 0 / 0 | 17/17 |
| 768 × 1024 | 768 × 5642 | 0 | 0 / 0 | 17/17 |
| 1440 × 900 | 1440 × 4525 | 0 | 0 / 0 | 17/17 |

Each run: `h1Count: 1` (`Enter the arena. / Prove your skill.`), no broken/pending images after full scroll,
`[data-server-ip]` synced to `play.pegasuspvp.net` in 3 places (facts row, connect panel, footer),
5 `[data-copy-ip]` buttons all carrying `aria-label="Copy server IP play.pegasuspvp.net"`, Bebas Neue / Cinzel
loaded, and `#serverStatusCard` → `data-state="online"` ("1 / 2026 players online · Paper 26.2", meta
"Paper 26.2") from mcstatus.io. The only flagged bounding box is the decorative `div.gm-hero-ghost` watermark
inside the overflow-hidden hero stage (not scrollable overflow).

Functional checks (CDP evaluation):

- Copy IP: clicking the hero copy button adds `.is-copied`, shows `#toast` ("Server IP: play.pegasuspvp.net" —
  headless denies `navigator.clipboard`, so the shared `theme.js` fallback branch runs and the label shows the
  IP; on HTTPS the same code shows "Copied!"), label reverts after 1.8 s. The facts-row copy button does the
  same and wraps to a second line at 390 px (row 312×74 inside the 358 px card, no overflow).
- Header: `position: fixed`; scrolling to 700 px adds `.is-scrolled` to `#px-header`.
- Mobile drawer (390): burger sets `aria-expanded="true"`, drawer opens at 351 px wide (left 39 px), the
  Server group is open and `Gamemodes` is the only `aria-current="page"` item; close button hides it and resets
  `aria-expanded="false"`.
- Cookie banner: accepting hides it (`hidden: true`, `pegasus.cookie-choice.v1 = 'accepted'`).

Manual replication of `scripts/verify-site.js` rules (Node unavailable on host):

- `server/gamemodes.html`: `lang="en"`, title, ≥10-char description, `theme-color` `#0A0809`, exactly one
  `<h1>`, canonical `https://pegasusnetwork.net/server/gamemodes`; all references checked — 112 total, 98 local,
  0 broken, 0 `.html` internal links, no duplicate ids.
- Typo scan across the repo: `play.peasuspvp.net` → 0 real matches (only the detector regex in
  `scripts/verify-site.js`). Secret patterns on the changed files → 0 matches.
- `css/theme.css`, `css/legacy.css`, `js/theme.js`, `js/site-config.js`, `index.html` untouched (`git diff`).

Screenshots were inspected at 1440 (hero, current, systems, future, connect + footer), 768 (hero, current,
future) and 390 (five full-page segments). Findings fixed during QA: future-mode card footers were not aligned
when copy length differed → `.gm-slot-state` now uses `margin-top: auto`.

Live (after push, 2026-12-24, `https://pegasusnetwork.net/server/gamemodes`): commit `d959410`, Actions run
`51431777336` completed successfully (checkout, install, LiteBans export, build, deploy). HTTP 200 for the page
(35,746 B, title `Gamemodes — PEGASUSPVP | Minecraft KitPvP`, `data-page="gamemodes"`, hero copy, `gm-connect`,
`New Adventures`), `css/gamemodes.css` (27,941 B), `css/home.css` (42,735 B), `js/home.js` (12,032 B),
`assets/home/kitpvp-duel.jpg` / `kitpvp-duel-560.jpg`, `assets/home/world-landscape.jpg` /
`world-landscape-860.jpg`, and `/data/punishments.json` (7,886 B, unaffected). Live CDP runs with real network:
1440×900 → 1440×4525 and 390×844 (mobile emulation, DPR 2) → 390×6345, 0 px overflow, 0 console errors /
exceptions, 17/17 reveals, single `<h1>` (`Enter the arena. / Prove your skill.`), 5 copy-button `aria-label`s,
`[data-server-ip]` → `play.pegasuspvp.net`, Bebas Neue / Cinzel loaded, `#serverStatusCard` `online`
("1 / 2026 players online · Paper 26.2") from mcstatus.io. Functional checks on the live page: header gains
`.is-scrolled` at 700 px; clicking the hero copy button adds `.is-copied`, swaps the label (headless Chrome
denies the clipboard write even on HTTPS, so the shared `theme.js` fallback branch shows the IP and `#toast`
"Server IP: play.pegasuspvp.net"); cookie banner accept hides it and stores `pegasus.cookie-choice.v1 =
'accepted'`; `#px-year` = 2026; mobile drawer opens (`aria-expanded="true"`, 351 px wide) with only the Server
group open and `Gamemodes` the only `aria-current="page"` item, and closes back to `aria-expanded="false"`.

Implemented but NOT executed locally: `node scripts/verify-site.js` (Node unavailable — rules replicated
manually above); physical devices; Lighthouse/axe (`TST-02` still pending).

## 10. Store pages redesign verification (2026-12-24)

Local CDP runs (headless Chrome, real network, the seven clean URLs served by the static preview server, cookie
consent accepted before capture):

| Page | Viewport | scrollWidth × height | Overflow X | Console errors / exceptions | Rendered |
| --- | --- | --- | --- | --- | --- |
| `/store` | 1440 × 900 | 1440 × 6760 | 0 | 0 / 0 | 6 sections, 19 cards, 2 price-pending |
| `/store` | 768 × 1024 | 768 × 10120 | 0 | 0 / 0 | 2-column card grid, deck 420 px, copy-IP works |
| `/store` | 390 × 844 (DPR 2) | 390 × 14020 | 0 | 0 / 0 | 6 sections, 19 cards, rail 763/356 px scrollable |
| `/store/gold` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 7 cards |
| `/store/subscriptions` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 3 cards |
| `/store/pets` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 3 cards, 2 price-pending |
| `/store/bundles` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 4 cards |
| `/store/tags` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 1 card |
| `/store/mystery-boxes` | 1440 × 900 | — | 0 | 0 / 0 | 1 section, 1 card (not on sale) |

Each run: `h1Count: 1`, `[data-server-ip]` → `play.pegasuspvp.net`, `#px-year` = 2026, cookie banner accept hides
it, no broken images after full scroll, `data-reveal` block (the how panel) revealed. Category titles after
`js/store.js` sync equal the static titles (`Gold Packages — Store — PEGASUSPVP | Minecraft KitPvP`, …,
`Monthly Subscriptions — Store — …`); header nav, drawer sublink and sticky rail `.is-current` all point at the
page's own category; `window.scrollY` stays 0 on load at every viewport. The only flagged bounding boxes are the
decorative `.st-hero-ghost` watermark inside the overflow-hidden hero and links scrolled inside the horizontally
scrollable rail (not page overflow). No `<del>`/strike-through/discount markup in `#storeSections`; retired pets
are not rendered; Gold bonuses, bundle prices, subscription tiers, Griffin $15.00 and the Custom Tag $5.00 come
from the unchanged catalogue.

Note: the 390 px full-page capture at DPR 2 came out blank below ~6,500 px (14,020 CSS px × 2 exceeds the
headless texture limit). Re-captured as a DPR 1 full page plus DPR 2 viewport/segment shots — all sections,
cards, the how panel and the footer were present and inspected.

Functional checks (CDP evaluation):

- **Deep link + product dialog**: `/store/pets?product=pet-griffin` opens `#storeProductDialog` (title
  "Griffin Pet", kicker "Pets", 5 `.px-prod-facts` rows, `#storeDetailAdd` "Add to cart"). Clicking Add shows
  the toast "Added to cart: Griffin Pet (saved in this browser)"; closing and opening `#storeCartBtn` shows one
  row (Griffin Pet · Quantity 1 · Pets · $15.00), count chip `1`, "Estimated total $15.00", the
  "CHECKOUT NOT CONFIGURED" box ("Online checkout is not connected yet, so no payment can be taken…") and
  buttons CHECKOUT UNAVAILABLE / OPEN SUPPORT CENTER / CLEAR CART.
- **Price-pending dialog** (`/store/pets?product=pet-hyper`, 390 px DPR 2): "Price pending" note, buy-row button
  "Price pending — not on sale yet" disabled, no `#storeDetailAdd`.
- **Tag builder** (`/store/tags?product=custom-tag`): typing `<b>Ember**</b>!` is sanitised to `bEmberb`,
  preview line `[bEmberb] Player123` recoloured to Crimson (`rgb(228, 92, 101)`), `#storeDetailAdd` present.
- **Mystery Box**: "Artwork unavailable" placeholder, `Not on sale` disabled button, section note present;
  hero deck shows the dashed locked card ("Not on sale yet").
- **Sticky rail**: at 1440 scrollY 1500 the header has `.is-scrolled` (bottom 69 px) and `#storeCatbar` sits at
  top 78 px, left 100 px, width 1240 px over the cards. Selecting `Browse the catalogue` scrolls the page to
  the catalogue with the first kicker at 246 px, below the rail bottom (188 px).
- **Mobile rail / page load**: `js/store.js` no longer calls `scrollIntoView` — before the fix page load jumped
  to `scrollY = 218`; after it `scrollY = 0` on `/store` and `/store/pets`, and on `/store/pets` the rail is
  scrolled 211 px so `Pets` is centred.
- **Mobile drawer** (390, `/store/pets`): burger sets `aria-expanded="true"`, drawer 351 px wide, only the Store
  group open (`Store:true, Server:false, Support:false`), `Pets` the only current sublink.
- **Copy IP**: footer `[data-copy-ip]` adds `.is-copied`, headless denies the clipboard so the shared fallback
  shows the IP as the label and `#toast` "Server IP: play.pegasuspvp.net".

Findings fixed during QA: (1) the sticky rail was wrapped in its own `div.hm-wrap`, limiting its sticky range —
the nav is now a direct child of `.st-rail` centred with auto margins; (2) `syncCatbar`'s `scrollIntoView`
scrolled the whole page down on mobile — replaced with horizontal `scrollLeft` centring; (3) `#storeSections`
got `scroll-margin-top` so the hero anchor clears header + rail; (4) the balance pill's "Log in" link restyled
gold; (5) `js/store.js` title suffix updated to `PEGASUSPVP | Minecraft KitPvP`, subscriptions label
`Monthly Subscriptions`, detail description and missing-art colors moved to the warm palette.

Manual replication of `scripts/verify-site.js` rules (Node unavailable on host — Perl port of the same checks):
45 HTML pages, 87 text files, 0 failures (lang, title, description, `theme-color` `#0A0809`, single `<h1>`, all
local references resolve; IP single-source, 0 `peasuspvp` typos; palette tokens; static backdrop; manifest;
0 secret matches). JSON-LD on all seven pages parses as `Organization` + `WebSite` + `CollectionPage` with
`url` equal to the page canonical; HTML tag balance check passes; `PEGASUSNETWORK` no longer appears in any
store page. `css/theme.css`, `css/legacy.css`, `css/home.css`, `js/theme.js`, `js/site-config.js`, `js/home.js`,
`index.html` untouched (`git diff`).

Not executed locally: `node scripts/verify-site.js`, physical devices, Lighthouse/axe (`TST-02`), CDP
`prefers-reduced-motion` emulation (the reduced-motion rule is present in `css/store.css` and was not toggled).

## Reproducing

```bash
cd _scratch/build && node build.js && cd ../test
node unit.js && node linkcheck.js && node scan.js
node server.js &            # port 8765
node probe.js               # ONLY=matrix | ONLY=fn to run one part
```

Note: `_scratch/*` is NOT present in this repository snapshot (see `AUDIT.md`). Commands above describe the
original working workspace. `docs/OWNER-GUIDE.md` builds and tests refer to it; treat those results as
historical until the build/test sources are restored.

## Phase 2 verification — 2026-12-24 (this repository snapshot)

Host tooling: Windows 10, Git Bash, Perl 5, Chrome 142 headless. **No Node/npm/PHP/Python on PATH**, so
Node-based checks could not be executed here.

Executed and passed:

- Server IP: global scan `play.peasuspvp.net` → 0 matches; `play.pegasuspvp.net` → 47 matches across HTML/MD;
  `theme.js`, `home.js`, `site-core.js` read `PEGASUS_SITE_CONFIG.serverIp`.
- Palette: 405 colour literals remapped in `css/theme.css`; 0 leftover cool literals from the scan list;
  `theme-color` `#0A0809` in 33 HTML files and `site.webmanifest`; 0 HTML files still using `#08090D`.
- Motion: `.px-orb-a/b/c` and `.px-stars` have `animation: none` (computed); `pxDrift` keyframes removed.
- Static server (`_phase2/serve.pl`, Perl) + Chrome DevTools Protocol (`_phase2/cdp-shot.pl`, Perl) against
  `http://127.0.0.1:8765/home.html` at 360×900, 768×1024, 1280×900, 1920×1080 (all live, real network):
  - `scrollWidth == innerWidth` (1280×900 reports 1270 due to scrollbar) — no horizontal overflow;
  - zero console errors, exceptions, failed local requests or HTTP ≥ 400;
  - `data-season="none"`, zero visible seasonal elements;
  - live status card `data-state="online"` (mcstatus.io returned 1/2026 players, Paper 26.2);
  - IP text `play.pegasuspvp.net` in hero, status rows and config.
- Screenshots inspected visually at 360, 768, 1280, 1920 (saved outside the repo in `_phase2/shots/`).

Implemented, NOT executed locally:

- `scripts/verify-site.js` (Node 20, stdlib only) — link/asset/SEO/IP/palette/secret checks, wired as
  `npm run verify` / `node scripts/verify-site.js`. Node is unavailable on this host; run it in CI or on a
  machine with Node ≥ 18 before relying on it.

Not covered by Phase 2:

- Non-home routes were not re-screenshotted this phase; only `home.html` was viewport-probed.
- No real-device / physical mobile browser test; Chrome emulation only.
- Seasonal `?season=christmas` preview was not re-run after the palette change (JS gating unchanged).
- Lighthouse/axe not run.

## 11. PEGASUS GUARD website — Phase 8 verification (2026-12-26)

Scope: the PEGASUS GUARD pages and staff dashboard in this repository — `guard.html` (rewritten),
`guard/purchase.html`, `guard/license.html`, `guard/download.html`, `admin/guard.html`, `css/guard.css`,
`js/guard-api.js`, `js/guard-purchase.js`, `js/guard-license.js`, `js/guard-download.js`, `js/guard-admin.js`;
FAQ / Client wording; `sitemap.xml`; `README.md`; removal of the old `js/guard.js`.

Host tooling: Windows 10, Git Bash, Deno 2.9.10 (used as a Node substitute), Chrome (headless, CDP over
WebSocket). No Node/npm on PATH. The harness lives outside the repository
(`.qoder/tmp/pg-capture/guardbuild/verify-p8-web.js`).

Executed and passed:

- `scripts/verify-site.js` (run with Deno): `verify-site: OK — 49 HTML pages, 96 text files, 0 failures` —
  links/assets resolve (including `/guard/purchase`, `/guard/license`, `/guard/download`, `/admin/guard`),
  single `<h1>`, titles/descriptions, palette, motion, secrets 0.
- Headless-Chrome harness: **290 checks passed, 0 failed.**
  - **Layout** at 1440×900, 768×1024 and 390×844 on `/guard`, `/guard/purchase`, `/guard/license`,
    `/guard/download`, `/admin/guard`, `/faq`, `/client` (21 page loads; real repository config, empty):
    exactly one `<h1>`, title + description, correct `data-page`, **no horizontal overflow**, no page errors
    or uncaught exceptions. The five Guard pages load `/css/guard.css` and do not load the removed
    `/js/guard.js`. `/admin/guard` carries `robots noindex`, has no `aria-current`, and with
    `js/supabase-config.js` empty its gate says the Guard admin is not connected yet.
  - **`/guard` product page**: tagline "PROTECT YOUR PC. UNLEASH YOUR PERFORMANCE.", `$10 USD — One PC
    License`, 6 feature cards (FPS Booster, PC Booster, Internet Booster, Genuine antivirus integration,
    Gaming launcher, Smart PC diagnostics), 4 how-it-works steps, purchase links; no `$150` / "Download Free"
    / "Premium licence" wording left.
  - **`/faq` and `/client`**: new $10 / 30-minute-waiting-period wording present, old wording gone.
  - **Functional checks ran against stubbed Edge Function responses** (`window.fetch` replaced inside the
    page via `Page.addScriptToEvaluateOnNewDocument`; `PEGASUS_SUPABASE_CONFIG` and
    `PEGASUS_SUPABASE_CLIENT` stubbed). **No live Supabase project was contacted.**
    - Purchase: invalid e-mail and unchecked terms are blocked locally with no request; a 201
      `create-guard-order` response renders the order card (Order ID, payment/delivery pills, manual-payment
      notice, `/guard/license?order=…` and `/support` links, ok message); the request is a POST with the
      anon key in `apikey` and `Authorization` and body `{email}`; a 400 server error and a network failure
      each show the message and keep the result hidden.
    - Order status: `?order=pg-abcd-efgh` prefills uppercase; a verified/waiting response
      (`secondsUntilEligible: 2`) shows the countdown panel (`mm:ss`, server-clock note), "Licence ready: Not
      yet" and a ghost download link; when the countdown reaches zero the page re-queries
      `get-guard-order-status` by itself, then shows the issued notice, the gold download link and "Licence
      ready: Yes — download unlocked" (exactly 2 calls). Pending state shows the waiting notice, no countdown
      and no gold download link. A 404 `order_not_found` shows the server message and hides the result.
      Reset form sends `{email, licenseKey, reason}` to `request-guard-reset`, shows the server's generic
      message and clears the form.
    - Download: `available:true` renders the link (https, `rel="noopener"`,
      `referrerpolicy="no-referrer"`, expiry copy, pills) and "Get a fresh link" re-requests;
      `available:false` + `installer_not_configured` shows the storage-not-connected message and no link;
      403 `payment_not_verified` shows the error message and guidance card with no link; a non-https
      (`javascript:`) URL is refused without rendering the anchor.
    - Admin: signed out → sign-in gate with `/login?redirect=/admin/guard` and no API call; signed in but
      403 `admin_required` → refused gate, request carried the user's access token as `Authorization: Bearer`
      and the anon key as `apikey`; 401 → expired-session sign-in gate; admin → overview with 9 stat cards
      and warn classes, pending reset request → detail view (8 cards, masked key `PG-••••-••••-••••-••••`,
      hashed fingerprint, reset summary, payment events, e-mail deliveries, audit; plaintext key absent) →
      back → Orders tab (pills, price) → "Approve payment…" dialog (reason required locally — no request
      without it; body `{orderId, reason, reference, provider:"manual"}`; toast; list reload) → Licences tab
      (masked key, Resets 0/2 pill, action buttons) → "Reveal key…" dialog (plaintext shown only there,
      `audited: yes`, body `{action:"reveal_key", licenseId, reason}`, dialog content cleared on close) →
      "Reset device…" (toast `Device binding reset — 1 of 2 resets used in 365 days (1 remaining).`),
      "Resend e-mail…" (toast `Licence e-mail status: queued.`), "Revoke…" (toast `Licence revoked.`) each
      with the expected request body → Audit tab (entry heading, raw action pill, order code, reason,
      metadata JSON, action filter sends `actionFilter`).

### Live verification — 2026-12-26 (pegasusnetwork.net)

- Commit `104bb7c` ("Rebuild the PEGASUS GUARD pages, order flow and admin dashboard") pushed to `main`;
  Actions run **51940920091** ("Deploy website") completed with `success`.
- `verify-p8-live.js` (outside the repo, same harness folder): **111 checks passed, 0 failed** against
  `https://pegasusnetwork.net`:
  - **HTTP**: `/guard`, `/guard/purchase`, `/guard/license`, `/guard/download`, `/admin/guard`, `/faq`,
    `/client` → 200 HTML with the expected titles/markers (`$10 USD`, "One PC License", tagline, feature
    names, `noindex` on `/admin/guard`); `/css/guard.css` and the five `js/guard-*.js` → 200;
    `/js/guard.js` → 404; `/sitemap.xml` lists `/guard`, `/guard/purchase`, `/guard/license`,
    `/guard/download` and not `/admin/guard`; `/robots.txt` disallows `/admin`. No old `$150` /
    "Download Free" / "Premium licence" wording on `/guard`, `/faq`, `/client`.
  - **Headless Chrome** at 1440×900 and 390×844 on the seven pages (14 loads, real network, the deployed
    empty `js/supabase-config.js`): title + single `<h1>`, no horizontal overflow, zero console errors or
    exceptions, `css/guard.css` applied on the Guard pages, tagline rendered on `/guard`, and the
    empty-config states (purchase offline notice with hidden form; admin "not connected yet" gate with the
    app hidden).
- Not live-tested (config still empty): any request to the Edge Functions, admin sign-in, order creation.

NOT executed / not covered:

- **Live backend**: the Edge Functions in the `PegasusGuard` repository were not deployed and no Supabase
  credentials were configured, so every functional check above used stubbed responses. The real flow (real
  order row → admin approval against the real database → cron issuing the licence → real licence e-mail →
  signed Storage URL) is **untested from the website**. The backend logic itself is covered by the
  `PegasusGuard` test suite (37 passed).
- `js/supabase-config.js` still ships empty. On the deployed site `/guard/purchase` will show the
  "licensing server is not connected to this website yet" notice and `/admin/guard` the not-connected gate
  until the project URL and public anon key are added.
- Real clipboard writes (Copy buttons), real file download of the installer, and other browsers were not
  exercised.
- Lighthouse / axe not run.

## 12. PEGASUS GUARD manual-approval wording — Phase 9 verification (2026-12-26)

Scope: copy changes in this repository after the owner chose **manual approval only** as the PEGASUS
GUARD payment method (directive PART 20) — `guard.html` (how-it-works step 2 + payment notice),
`guard/purchase.html` (server-side-verification note + notice), `js/guard-purchase.js` (created-order
notice, payment step, ok message) and `faq.html` (activation answer). No script logic changed.

Host tooling: Windows 10, Git Bash, Deno 2.9.10 (used as a Node substitute), Chrome (headless, CDP over
WebSocket). No Node/npm on PATH. The harness lives outside the repository
(`.qoder/tmp/pg-capture/guardbuild/verify-p8-web.js`).

Executed and passed:

- `scripts/verify-site.js` (run with Deno): `verify-site: OK — 49 HTML pages, 96 text files, 0 failures`.
- Headless-Chrome harness: **296 checks passed, 0 failed** (up from 290: new manual-approval copy checks
  and the three created-order wording checks). New/updated assertions:
  - `/guard` (1440×900, 768×1024, 390×844): body contains "Payments are verified by manual approval" and
    "GCash, Maya or bank transfer"; the old `$150` / "Download Free" / "Premium licence" wording is still
    absent.
  - `/guard/purchase` (same three viewports, empty config): body contains "Payments are verified manually",
    "GCash, Maya or bank transfer" and "payment reference (the receipt number)".
  - Purchase happy path (stubbed 201 `create-guard-order`): the result panel shows "Payment is verified
    manually", "GCash, Maya or bank transfer", "payment reference (the receipt number)" and "order is
    waiting for an administrator to verify your payment"; pills `Pending payment verification` / `Delivery
    not started`, `/guard/license?order=PG-ABCD-EFGH` and `/support` links, ok message "Order PG-ABCD-EFGH
    created" unchanged.
  - Unchanged and still passing: layout/no-overflow/no-page-errors on the seven pages at three viewports,
    order status, download, admin dashboard (stubbed), server-error and network-failure paths.
- The harness dialog-close check (E6) now waits for the empty dialog instead of a fixed 150 ms delay (the
  fixed delay flaked once under load; the app behaviour was unchanged).

NOT executed / not covered:

- **Live backend**: the Edge Functions in the `PegasusGuard` repository are still not deployed and
  `js/supabase-config.js` ships empty, so every functional check used stubbed responses. Backend Phase 9
  changes (licence e-mail template/sending, retry pass, `admin-approve-payment` duplicate-reference
  guard) are covered by the `PegasusGuard` Deno suite (56 passed) only.
- A real manual-approval cycle on a deployed backend (order → admin approves with receipt reference →
  30-minute wait → licence e-mail → download) has not been exercised from the live site.

### Live verification — 2026-12-26 (pegasusnetwork.net)

- Commit `1b3616b` ("Describe manual-approval payment flow on PEGASUS GUARD pages") pushed to `main`;
  Actions run **51960500503** ("Deploy website") completed with `success`.
- `verify-p8-live.js` (outside the repo, same harness folder): **121 checks passed, 0 failed** against
  `https://pegasusnetwork.net`:
  - **HTTP** — new markers: `/guard` contains "Payments are verified by manual approval" and "GCash, Maya
    or bank transfer"; `/guard/purchase` contains "Payments are verified manually", "GCash, Maya or bank
    transfer", "payment reference (the receipt number)" and "no payment is taken here"; `/faq` contains
    "Payments are verified by manual approval", "GCash, Maya or bank transfer" and "payment reference (the
    receipt number)"; `/js/guard-purchase.js` contains "Payment is verified manually" and "receipt
    number" and no longer contains "Payment is not connected online yet". Existing markers unchanged
    (`$10 USD`, "One PC License", tagline, feature names, noindex on `/admin/guard`, `js/guard.js` 404,
    sitemap and robots).
  - **Headless Chrome** at 1440×900 and 390×844 on the seven pages (14 loads, real network, deployed empty
    `js/supabase-config.js`): title + single `<h1>`, no horizontal overflow, zero console errors or
    exceptions, empty-config states unchanged.
- Not live-tested (config still empty): any request to the Edge Functions, admin sign-in, order creation.

## 13. PEGASUS GUARD Phase 10 — release manifest and installer verification (2026-12-27)

Scope (this repository): `downloads/PegasusGuard-Update.json` (new; commit `33b6949`) and the README
folder table. No HTML page, stylesheet or script changed. The installer build and its tests live in the
`PegasusGuard` repository and are documented in `PegasusGuard/installer/README.md`; the summary is repeated
here for the release record.

Host tooling: Windows 10 22H2 (build 19045), Git Bash, Deno 2.9.10 (as a Node substitute), PowerShell 5.1,
.NET SDK 8.0.428, WiX Toolset 5.0.2 (CLI + `WixToolset.UI.wixext` 5.0.2), Chrome (headless, CDP over
WebSocket).

Executed and passed (this repository):

- `scripts/verify-site.js` (run with Deno): `verify-site: OK — 49 HTML pages, 96 text files, 0 failures`.
- Live manifest: `GET https://pegasusnetwork.net/downloads/PegasusGuard-Update.json` → HTTP 200 (178 bytes,
  `application/json`), body `{ "version": "1.0.0", "downloadUrl":
  "https://pegasusnetwork.net/guard/download", "notes": "PEGASUS GUARD 1.0.0 for Windows 10 and 11
  (64-bit). One-PC licence, $10 USD." }`.
- Actions run `52054209372` ("Deploy website") on commit `33b6949`: `success`.
- End to end: the installed PEGASUS GUARD 1.0.0 (installed from the MSI below) → Settings > Application
  updates > **Check for updates** → live HTTPS GET of the manifest → "You are running the latest version
  (1.0.0)." (observed during the installer verification run, `verify-p10-installer.ps1`).

Executed and passed (PegasusGuard repository, Release build 2026-12-27):

- `dotnet build PegasusGuard.sln -c Release`: 0 warnings, 0 errors. Core tests: **636 passed, 0 failed**
  (incl. 45 new `UpdateCheckerTests` cases). Deno: `deno check functions/*/index.ts` clean (13 functions),
  `deno test -A tests/`: **56 passed, 0 failed**.
- Installer artefact: `artifacts/installer/PegasusGuard-1.0.0-Setup.msi` — 54,622,053 bytes (52.1 MiB),
  SHA-256 `DB999B9A794B27610E4EABFDA05DF74A8B86721C83934839AD89CF3886B783EB`; publish output 247 files,
  ~95 MB, 0 `.pdb`. `Get-AuthenticodeSignature`: **NotSigned** for the MSI and for `PegasusGuard.exe` (no
  code-signing certificate exists on the build PC — the release is unsigned and documented as such).
- Silent installer script (`verify-p10-installer.ps1`): **95 passed, 0 failed** — MSI tables, silent
  install/uninstall, file-for-file comparison, shortcuts, Settings > Apps entry, per-user registration,
  app launch + update check + single-instance, custom-folder install, user data kept on uninstall.
- Interactive wizard (`verify-p10-wizard.ps1`, real dialogs): **31 passed, 0 failed** — Welcome → Licence
  (Next gated on acceptance) → Destination Folder (custom page: default path, Browse…, desktop-shortcut
  checkbox) → Ready → Install → Finish; desktop shortcut omitted when the box is unticked.
- Repair `msiexec /f {ProductCode} /qn`: exit 0; uninstall `/x`: exit 0; machine left clean.
- Performance (installed Release build, 4 cold starts): 3,746–5,073 ms to the main window; working set
  151.2–159.8 MB; private bytes 94.0–98.2 MB; idle CPU 0–1 % of the machine over a 3 s sample.
- Secret scan: the private signing key's `d` value → 0 matches in the workspace and in this repository;
  no `.pfx`/`.p12`/`.key` in the workspace; published `guard.client.json` has empty `apiBaseUrl` /
  `supabaseAnonKey`.

NOT executed / not covered:

- **Update-available path live**: the manifest publishes 1.0.0, the same version as the built app, so only
  the "up to date" result was seen against the live site; the newer-version message and Download button are
  covered by unit tests (`UpdateCheckerTests`), not by a live newer manifest.
- **Windows 11, a clean VM, non-English Windows, upgrade from an older installed version** (only 1.0.0
  exists); the interactive maintenance dialogs (Repair/Remove through the wizard) — silent `/f` and `/x` were
  used instead.
- **Installer distribution**: the MSI is not uploaded to private Supabase Storage and `get-guard-download`
  stays `installer_not_configured` until GUARD-03 is done; the legacy public
  `downloads/PegasusGuard-1.0.0-Setup.msi` in this repository is untouched pending the owner's decision.
- **Live backend / e-mail**: unchanged from §11–§12 (nothing deployed).

## 14. PEGASUS GUARD deployment and live-verification scripts (2026-12-28)

Scope: two owner-run PowerShell scripts in the PegasusGuard workspace (`supabase/scripts/`, not this
repository) so the remaining go-live step (GUARD-03) is one command plus a smoke test:

- **`deploy-guard.ps1`** — validates `-ProjectRef` (20 lowercase letters/digits) and the signing key (EC
  P-256 private JWK whose `kid` equals `-SigningKeyId`, default `pg-2026-01`); generates on first run, then
  reuses, `GUARD_KEY_ENCRYPTION_KEY`, `GUARD_CRON_SECRET`, `GUARD_CUSTOMER_PEPPER` and `GUARD_IP_PEPPER` in
  `%USERPROFILE%\.qoder\tmp\pg-capture\guard-secrets.env` (outside both repositories); writes
  `scheduling.local.sql` (the cron SQL with project ref and cron secret filled in); then runs
  `supabase link --project-ref`, `supabase db push --remote`, `supabase secrets set --env-file <temp file,
  deleted right after> --remote=<ref>` and `supabase functions deploy --remote=<ref> --use-api` (CLI v3
  syntax — see the follow-up below). Optional `-EmailApiKey` (+ `-EmailApiUrl`,
  `-EmailFrom`, `-EmailProvider`), `-InstallerBucket` + `-InstallerPath`, `-Skip link|db|secrets|functions`.
- **`verify-guard-live.ps1`** — 15 non-destructive probes with the public anon key only: T1 gateway 401
  without `apikey`; T2 CORS preflight for `https://pegasusnetwork.net`; T3/T3b `get-guard-download` 400
  `invalid_request` and CORS header on the error; T4 + T7 unknown order → 404 `order_not_found`
  (`get-guard-download`, `get-guard-order-status`); T5 GET → 405 `method_not_allowed`; T6
  `create-guard-order` 400 `invalid_email`; T8–T10 `activate-guard-license`, `verify-guard-license`,
  `request-guard-reset` → 400 `invalid_request`; T11 `process-guard-delivery` → 401 `cron_auth_required`;
  T12 `verify-guard-payment` → 503 `payment_webhook_not_configured` or 401 `invalid_signature`; T13/T14
  `admin-guard-dashboard`, `admin-approve-payment` reject the anon caller. Exit 0 only when all pass. It
  never creates an order or changes a licence; the only writes are the two not-found lookups'
  `guard_activation_attempts` rows.
- Docs: `PegasusGuard/supabase/README.md` gains "Option A — scripted", "Verify the live backend" and the
  layout entries; `docs/OWNER-GUIDE.md` step 1 points at the scripts (this repository).

Executed (Windows PowerShell 5.1 on the build PC):

- Parser check (`System.Management.Automation.Language.Parser`): both scripts parse clean.
- `deploy-guard.ps1` against a fake `supabase` CLI shim (no network, dummy JWK): invalid ref → exit 1;
  unknown `-Skip` → exit 1; `-SecretsFile` inside the workspace refused and no file created; missing
  signing key → exit 1; kid mismatch → exit 1; happy path → exit 0 with calls `link --project-ref
  abcdefghijklmnopqrst`, `db push --remote`, `secrets set --env-file <tmp> --remote=abcdefghijklmnopqrst`,
  `functions deploy --remote=abcdefghijklmnopqrst --use-api` (the first run used the v2-style calls listed
  in the follow-up below); the env file existed at the secrets call with
  exactly `GUARD_SIGNING_KEY_ID`, `GUARD_SIGNING_PRIVATE_JWK`, `GUARD_KEY_ENCRYPTION_KEY`,
  `GUARD_CRON_SECRET`, `GUARD_CUSTOMER_PEPPER`, `GUARD_IP_PEPPER` and was deleted afterwards. Second run
  with `-Skip db,functions -EmailApiKey … -InstallerBucket … -InstallerPath …`: local secrets file
  unchanged (same checksum), only `link` + `secrets set` called, 11 keys sent (the 6 above plus
  `GUARD_EMAIL_API_URL`, `GUARD_EMAIL_API_KEY`, `GUARD_EMAIL_FROM`, `GUARD_INSTALLER_BUCKET`,
  `GUARD_INSTALLER_PATH`), email/installer values not written to the local secrets file, no secret value
  printed to stdout. `scheduling.local.sql`: no `<your` placeholder left, project URL present, cron
  secret equal to the local secrets file's.
- `verify-guard-live.ps1` against a local Deno mock gateway (127.0.0.1:8787, responses mirroring the
  function source): **15/15 pass, exit 0** with a publishable-style anon key; **15/15, exit 0** with a
  JWT-style anon key (the mock required `Authorization: Bearer <key>`); fault mode (500 `server_error` on
  `get-guard-download`, 500 `server_misconfigured` on `activate-guard-license`): **13/15, exit 1**, with
  the "server secret … is not configured" hint printed.
- Signing key pair (Deno/WebCrypto): the private JWK stored outside the repositories (kid `pg-2026-01`)
  derives the public key embedded in `LicensePublicKeys.cs` (`x`, `y`, `kid` equal) and an ES256 signature
  made with the private key verifies with the embedded public key.
- `scheduling.example.sql` executed in PGlite with stubbed `cron`/`net` schemas (the two
  `create extension` lines are Supabase-only): job registered as `pegasus-guard-process-delivery` on
  `*/2 * * * *`, body contains the function URL and `x-guard-cron-secret`, and `net.http_post` bound with
  all four named arguments.
- `scripts/verify-site.js`: `verify-site: OK — 49 HTML pages, 96 text files, 0 failures`.

### Follow-up (same day) — Supabase CLI 3.8.0 flag check and deploy-script fix

The Supabase CLI was downloaded to `%USERPROFILE%\.qoder\tmp\pg-tools\supabase\supabase.exe`
(`supabase --version` → `3.8.0`). Its `--help` output showed that `deploy-guard.ps1` as first written
matched CLI v2, not v3: plain `db push` is now **local by default** ("TARGET: Local by default. Pass
`--remote` for the linked project"), and `secrets set` / `functions deploy` document `--remote[=<ref>]`
instead of `--project-ref` (`--project-ref` still works in 3.8.0 but prints "deprecated and will be removed
in v4"). The script was corrected to:

- `supabase link --project-ref <ref>` (unchanged);
- `supabase db push --remote` (the linked project — the old plain `db push` would have tried the local
  stack at `127.0.0.1:54322` and failed with "Make sure Docker is running");
- `supabase secrets set --env-file <tmp> --remote=<ref>`;
- `supabase functions deploy --remote=<ref> --use-api` (`--use-api` bundles server-side, so Docker is not
  needed; the owner PC has no Docker);
- plus a printed `supabase --version` line at start.

Executed against the real `supabase.exe` 3.8.0 (no login, nothing changed):

- `deploy-guard.ps1` with the real CLI on `PATH` (dummy JWK and scratch secrets file): prints
  `Supabase CLI: 3.8.0`; `supabase link` fails with "Access token not provided. Supply an access token by
  running `supabase login`…"; the script prints `ERROR: 'supabase link' failed (exit code 1). If you are
  not logged in, run 'supabase login' first.` and exits 1; no `.temp` or other file left in `supabase/`.
- With a format-valid but fake `SUPABASE_ACCESS_TOKEN` (stops before any real API call): `secrets set
  --env-file <file> --remote=abcdefghijklmnopqrst` → `Target: project abcdefghijklmnopqrst` and CLI v3's
  confirmation prompt ("Set 1 secret … Re-run with --yes to confirm", nothing changed); `functions deploy
  --remote=abcdefghijklmnopqrst --use-api` → `Target: project abcdefghijklmnopqrst` and "Deploy 13
  Functions" (confirmation prompt, nothing changed); `db push --remote` with no link → "Cannot find project
  ref. Have you run supabase link?"; old `--project-ref` → deprecation warning; old plain `db push` →
  `Target: local stack (127.0.0.1:54322)` + connection refused. This confirms the flags parse, the target
  project is selected and the CLI sees all 13 functions in `supabase/functions`.
- Fake-CLI shim scenarios re-run after the edit: 7/7 as before, with the new call sequence logged.
- PowerShell 5.1 parser check: clean.

Still NOT executed: anything against a logged-in CLI / live project (link password prompt, real migration
apply, the interactive confirmations, real secret writes, real bundling/upload of the 13 functions, real
gateway responses and the complete purchase → activation flow). CLI v3 asks for confirmation on remote
changes and refuses to proceed when it cannot prompt — run the script in a normal PowerShell window.

NOT executed (from the first pass):

- **Nothing ran against a real Supabase project.** No project credentials exist on the build PC. Still
  untested until GUARD-03 is done: the real CLI's acceptance of `secrets set --env-file`, the
  database-password prompt of `supabase link`, `functions deploy` bundling, the real gateway responses (the
  mock followed the Edge Function source), attempt-row inserts, and the complete purchase → approval →
  waiting period → licence e-mail → download → activation flow.
