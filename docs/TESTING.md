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
