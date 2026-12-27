# Progress — Work breakdown

Status key: **DONE** = implemented and verified locally · **DONE (NOT TESTED)** = implemented but cannot be
executed here · **PENDING** = not started / blocked on owner.

| ID | Work item | Status | Evidence |
| --- | --- | --- | --- |
| PM-01 | Brief intake, constraints and assumption register | DONE | This docs set |
| PM-02 | Existing-project inspection and file inventory | DONE | `AUDIT.md` |
| AU-01 | Site structure, links and data-source audit | DONE | `AUDIT.md` |
| AU-02 | Secret and trust-boundary audit | DONE | `SECURITY.md`, secret scan 0 findings |
| DS-01 | Design tokens and theme layers (`theme.css`) | DONE | Phase 2 official palette + static backdrop; CDP probe 4 viewports, 0 overflow / 0 console errors |
| DS-02 | Season system (`activeSeason` christmas/none/auto, `?season=` preview, snow, lights, banner) | DONE | Ships `none` since Phase 2; opt-in/preview preserved; probe `season` block |
| DS-03 | Festive audio: WebAudio synth, muted by default, toggle + volume persisted | DONE | Probe `season` block; lazy module load verified |
| DS-04 | Cookie consent gates optional storage | DONE | Probe: banner hidden for consented visitor; optional storage waits |
| ART-01 | Branding artwork: emblem, wordmark, guard/client marks, favicon family, OG image | DONE | `ARTWORK.md` |
| ART-02 | 18 hand-authored store product SVGs | DONE | `assets/store/` |
| NAV-01 | Unified nav with dropdowns, mobile drawer, active states, Coming Soon tag | DONE | Probe matrix active-nav check (60 routes) |
| HOME-01 | Homepage rewrite (hero, status card, modes, quick cards, steps, CTA) | DONE | Probe `home` block |
| STORE-01 | Unified `/store` + 6 category routes | DONE | Probe matrix + `store` block |
| STORE-02 | Catalogue rules: 3 pets only, 14 retired, no invented prices/discounts | DONE | `unit.js` (33 checks) |
| STORE-03 | Cart, detail dialogs, deep links, tag builder, honest checkout state | DONE | Probe `store` block |
| PET-01 | Pet copy/constants in store catalogue and FAQ | DONE | `unit.js` |
| PET-02 | `minecraft/pegasus-pets` plugin source + unit test source | DONE (NOT TESTED) | Not compiled; `PLUGIN.md` |
| GUARD-01 | Guard page: free MSI download, Free vs Premium ($150), honest dialog | SUPERSEDED | Replaced by GUARD-02 on 2026-12-26; old `js/guard.js` removed |
| GUARD-02 | Phase 8 website: `/guard` product page ($10 USD — One PC License), `/guard/purchase`, `/guard/license`, `/guard/download`, `/admin/guard`, `css/guard.css`, `js/guard-*.js` | DONE | Commit `104bb7c`; `verify-site.js` OK (49 HTML, 0 failures) + headless Chrome with stubbed Edge Function responses 290/290 + live on pegasusnetwork.net 111/111 (Actions run `51940920091` green) — `TESTING.md` §11; **live backend not tested** (functions not deployed, `js/supabase-config.js` empty) |
| DC-04 | Guard website commit, push and live verification | DONE | `104bb7c` pushed to `main` 2026-12-26; Actions run `51940920091`: green; live HTTP + CDP 111/111 at 1440×900 and 390×844 — `TESTING.md` §11 |
| GUARD-03 | Supabase project for Guard: migrations applied, 13 Edge Functions deployed, `GUARD_*` secrets set, `guard_admin` account (`app_metadata.guard_admin = true`), anon key in `js/supabase-config.js`, installer moved to private Storage | PENDING | Owner action — steps in the Phase 8 report / `PegasusGuard/README.md` |
| GUARD-04 | Online payment provider for PEGASUS GUARD (directive PART 20) | DECIDED — manual approval only | Owner chose manual approval only on 2026-12-26: no gateway adapter, live payment stays disabled; buyers pay by GCash / Maya / bank transfer and an admin approves on `/admin/guard` (`verify-guard-payment` webhook core retained for a later provider) |
| GUARD-05 | Phase 9 manual-approval wording on `/guard`, `/guard/purchase` (+ created-order panel), `/faq` | DONE | Commit `1b3616b`; `verify-site.js` OK (49 HTML, 0 failures) + headless Chrome with stubbed Edge Function responses 296/296 + live on pegasusnetwork.net 121/121 (Actions run `51960500503` green) — `TESTING.md` §12; **live backend not tested** (functions not deployed, `js/supabase-config.js` empty) |
| DC-05 | Guard manual-approval wording commit, push and live verification | DONE | `1b3616b` pushed to `main` 2026-12-26; Actions run `51960500503`: green; live HTTP + CDP 121/121 at 1440×900 and 390×844 — `TESTING.md` §12 |
| GUARD-06 | Phase 10: public release manifest `downloads/PegasusGuard-Update.json` read over HTTPS by the app's *Check for updates* | DONE | Commit `33b6949`; live HTTP 200 on pegasusnetwork.net; installed app 1.0.0 reported "You are running the latest version (1.0.0)."; `verify-site.js` OK (49 HTML, 0 failures) — `TESTING.md` §13 |
| DC-06 | Release manifest + Phase 10 docs commit, push and live verification | DONE | Commit `33b6949` (manifest) pushed to `main` 2026-12-27, Actions run `52054209372`: green; docs commit pushed after; live manifest HTTP 200 — `TESTING.md` §13 |
| REL-01 | PEGASUS GUARD Phase 10 (PegasusGuard repo): Release build 0 warnings, 636 Core + 56 Deno tests, performance measurements, WiX MSI `PegasusGuard-1.0.0-Setup.msi` (52.1 MiB, SHA-256 `DB999B9A…83EB`, **unsigned**), installer checks 95/95 silent + 31/31 interactive wizard, repair/uninstall exit 0 | DONE | `PegasusGuard/README.md` ("What Phase 10 delivers"), `PegasusGuard/installer/README.md`; update-available path not seen live (manifest is 1.0.0) |
| GUARD-07 | Owner-run deploy driver `PegasusGuard/supabase/scripts/deploy-guard.ps1` (link, `db push --remote`, secrets via temp env-file `--remote=<ref>`, `functions deploy --remote=<ref> --use-api`; local secrets generated/reused outside both repos; `scheduling.local.sql`) | DONE (NOT TESTED against a live Supabase project) | PowerShell 5.1 parse OK; fake-CLI shim run: 7/7 scenarios incl. happy path + `-Skip`/email/installer rerun; real CLI 3.8.0 without login exits 1 at `link` with hint, and fake-token run shows flags parse (`Target: project …`, "Deploy 13 Functions", confirmation prompt); corrected from CLI v2 flags after checking 3.8.0 help; `PegasusGuard/supabase/README.md` Option A — `TESTING.md` §14 |
| GUARD-08 | Live smoke test `PegasusGuard/supabase/scripts/verify-guard-live.ps1` (15 non-destructive probes, public anon key only) | DONE (NOT TESTED against a live Supabase project) | Local mock gateway: 15/15 exit 0 (publishable-style and JWT-style key), fault mode 13/15 exit 1 with hints — `TESTING.md` §14 |
| DC-07 | GUARD-07/08 docs (OWNER-GUIDE step 1, TESTING §14, PROGRESS rows) committed, pushed and live-verified | DONE | Commit `b8d761f` pushed to `main` 2026-12-28; Actions run `52159356810`: success; docs-only (the scripts live in the PegasusGuard workspace) — `TESTING.md` §14 |
| DC-08 | Supabase CLI 3.8.0 flag check + deploy-script fix docs (OWNER-GUIDE step 1 CLI hint, TESTING §14 follow-up, CHANGELOG, PROGRESS) committed, pushed and live-verified | DONE | Commit `8f1a77a` pushed to `main` 2026-12-28; Actions run `52168960797`: success (this-row commit `a7470a8`, Actions run `52169086750`: success); docs-only (the script lives in the PegasusGuard workspace); live manifest 200, `/guard` 200 — `TESTING.md` §14 |
| CLIENT-01 | Pegasus Client coming-soon page (no download, no price) | DONE | Probe `guard-client` |
| SRV-01 | Gamemodes / Rules / Staff / Staff Applications on clean URLs | DONE | Probe matrix |
| LB-01 | Hall of Fame leaderboards + `/leaderboards/{punished,staff}` + tab switching | DONE | Probe `leaderboards` block |
| PUN-01 | Punishment Center appeal links, `?player=` prefill, `/punishments/player/<name>` | DONE | Probe `punishments` block |
| SUP-01 | Support hub, appeal/report pages, prefill, forum wording removed | DONE | Probe `support-forms` |
| LEG-01 | Terms, Privacy, Refunds, Credits pages marked as drafts | DONE | Probe matrix; `COMPLIANCE.md` |
| ERR-01 | Branded 404/500 + deep-link restoration (product, player, ticket) | DONE | Probe `errors` + redirects |
| SEO-01 | Titles, descriptions, canonicals, OG, JSON-LD, sitemap, robots, manifest, clean URLs | DONE | `linkcheck.js`: 45 HTML, 28 sitemap URLs |
| SEC-01 | Build-time script patches; secret scan | DONE | `scan.js`: 0 findings |
| DB-01 | `005_store_delivery_pets.sql` + `_down.sql` (additive, RLS) | DONE (NOT TESTED) | Not applied to any database |
| DB-02 | Supabase project configured for live site | PENDING | Owner must supply project URL + anon key and run migrations |
| BR-01 | Website ↔ server delivery bridge (checkout → delivery_jobs → plugin) | PENDING | Not built; `BRIDGE.md` |
| WF-01 | Workflow: exclude `docs` and `minecraft` from rsync | DONE | `.github/workflows/static.yml` |
| DOC-01 | `docs/` set (22 files) + root `README.md` | DONE | This folder |
| DOC-02 | Owner's guide refreshed for the PEGASUS GUARD final state (live flow, "not switched on yet", 8-step go-live checklist incl. GUARD-03, anon key, e-mail secrets, private Storage installer, app rebuild, legacy MSI decision, code signing) | DONE | `docs/OWNER-GUIDE.md`; `scripts/verify-site.js` OK (49 HTML, 0 failures) — `TESTING.md` §13 |
| TST-01 | Unit, link check, secret scan, headless-Chrome probe | DONE | `TESTING.md` (original `_scratch` scripts not in this snapshot) |
| PH2-01 | Single-source server IP (`PEGASUS_SITE_CONFIG.serverIp`) + typo fix across 33 pages | DONE | `TESTING.md` Phase 2; scan 0 typos / 47 correct |
| PH2-02 | Official brand palette in `css/theme.css` + `theme-color` `#0A0809` in 33 pages/manifest | DONE | 405 literals remapped; CDP computed-style check |
| PH2-03 | Static backdrop (no infinite orb/star animation), seasonal layer off by default | DONE | CDP `orbAnimation: none`, `season: none` |
| PH2-04 | Responsive homepage verification 360 / 768 / 1280 / 1920 + link check | DONE | CDP probe + Perl linkcheck 3430 refs, 0 broken |
| PH2-05 | `scripts/verify-site.js` + `npm run verify` | DONE (NOT TESTED) | Node unavailable on host; equivalent Perl/grep checks passed |
| HOME-01 | Anime-inspired homepage redesign (`home.html`, `css/home.css`, `js/home.js`, `assets/home/`) | DONE | Commit `7553dcb`; local + live CDP clean at 390 / 768 / 1440 — details in `TESTING.md` §8 |
| GAME-01 | Gamemodes page redesign (`server/gamemodes.html`, `css/gamemodes.css`, shared `css/home.css` + `js/home.js`) | DONE | Commit `d959410`; local CDP clean at 390 / 768 / 1440; verify rules replicated manually; live on pegasusnetwork.net — details in `TESTING.md` §9 |
| TST-02 | Lighthouse / axe automated audit | PENDING (NOT TESTED) | No local Chrome extension/Lighthouse accessible in harness |
| DC-01 | Commit and push to `main` | DONE | `1ac8dc5` (site, docs, plugin, 005) + `574732a` (exclude `api/`, `*.php` from Pages artifact), pushed 2026-12-21 |
| DC-02 | Live verification on pegasusnetwork.net | DONE | Actions run `50764350940` on `574732a`: green (LiteBans export, build, deploy). `live.js`: 111/111 checks ok — details in `TESTING.md` §7 |
| DC-03 | Gamemodes redesign commit, push and live verification | DONE | `d959410`; Actions run `51431777336`: green; live CDP clean at 1440 / 390 — details in `TESTING.md` §9 |
| STORE-04 | Store pages redesign (`store.html` + 6 category routes, `css/store.css`, `js/store.js` micro-edits) | DONE | Local CDP clean at 390 / 768 / 1440; dialogs, cart, tag builder, deep links; verify rules replicated manually — details in `TESTING.md` §10 (not yet committed / live) |

## Open owner decisions

1. Final prices for **Hyper** and **Cage** pets (currently `pricePending: true`, no price shown).
2. Whether the 5-minute pet cooldown is per player across all pets (implemented) or per pet.
3. Cage trap behaviour details for the plugin: radius, cage block, whether protection plugins are in use.
4. Whether old retired pet ownership should be honoured in the new plugin (currently: untouched, not handled).
5. Mystery Boxes: drop the product or configure price + odds disclosure before enabling.
6. Legal text placeholders in `[brackets]` on `/terms`, `/privacy`, `/refunds`; professional review.
7. Supabase project URL + anon key for login/tickets/staff; running migrations 001–005.
8. Payment provider for checkout (GCash manual approval, PayMongo, Stripe — none configured).
9. "Plan" integration details (no access/documentation was provided).
10. DNS/SSL for `pegasusnetwork.net` is managed by GitHub Pages — verify in GitHub settings, not here.
11. PEGASUS GUARD payment method — resolved 2026-12-26: owner chose manual approval only (GCash / Maya /
    bank transfer; admin approves on `/admin/guard`). Still open: confirm the old public
    `downloads/PegasusGuard-1.0.0-Setup.msi` should be removed from the repository/site once the installer
    is in private Supabase Storage.
12. Authenticode code-signing certificate for PEGASUS GUARD releases (publisher `Rai`) — the installer and
    `PegasusGuard.exe` are currently **unsigned** (`NotSigned`); Windows SmartScreen warns until a
    certificate is bought and applied. Steps: `PegasusGuard/installer/README.md` § Code signing.
