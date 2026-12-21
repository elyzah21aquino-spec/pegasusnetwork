# Security

## Rules followed in this release

1. **No secret ever reaches the browser or the repo.** Secrets are referenced by name only
   (`LITEBANS_DB_HOST/PORT/NAME/USER/PASS` in the workflow; Supabase keys via `js/supabase-config.js`).
   `supabase/` and `docs/` are excluded from deployment; the anon key is the only key allowed in client code
   and the shipped `js/supabase-config.js` is empty (`url: ""`, `anonKey: ""`).
2. **Never trust the client.** Prices, products, discounts and availability are presentation only. Real
   money/ownership/cooldown enforcement is designed to live server-side (005 tables + future bridge); none of
   it is claimed to be active.
3. **Two-key rule** for money, ownership, cooldowns, credentials, personal data — see `DATABASE.md` §"Why
   server only" and `BRIDGE.md`.
4. **RLS never disabled.** 005 enables RLS on every new table and revokes all browser grants first.
5. **No destructive operations.** No existing table/row/secret was deleted or reset; LiteBans integration
   untouched.

## Client-side validation added

- `js/appeal-prefill.js`: `?player=` must match `^[A-Za-z0-9_]{1,16}$` before filling `#appealUsername`;
  `?type=` is mapped through a fixed lookup to existing `<option>`s. Invalid values are ignored (probe test
  confirms `<script>` is rejected).
- `js/punishments.js`: `?player=` validated with the same regex; appeal links built with
  `encodeURIComponent` and only for `bans`/`mutes` + `active|permanent`.
- `404.html` inline redirect: username segment `[A-Za-z0-9_]{1,16}`, ticket id `[A-Za-z0-9-]{4,64}`, product
  segment `[A-Za-z0-9_-]{1,64}` lower-cased and `encodeURIComponent`-encoded before building the target URL.
- `js/store.js` custom tag builder sanitises input to `[A-Za-z0-9_]` and uses `textContent` for preview.
- All dynamic text in new scripts is rendered through `textContent`/DOM nodes, not `innerHTML` with data.
- `js/account.js` `safeReturnTarget()` now whitelists clean routes only (open-redirect hardening).

## Checks that were run

- `_scratch/test/scan.js` — scans every built file that the workflow deploys (116 files) for `service_role`,
  `sb_secret_`, LiteBans env names, private key blocks, JWT-like tokens, AWS/GitHub tokens and private IPv4
  addresses; asserts `js/supabase-config.js` ships empty and no `*.supabase.co` URL appears anywhere else.
  Result: **0 findings**.
- `_scratch/test/linkcheck.js` — 45 HTML files, clean links only, no forums files shipped.
- `_scratch/test/probe.js` — no local console errors, exceptions, failed local requests or HTTP ≥ 400 on any
  of the 30 routes × 2 viewports.

## Known limitations (honest)

- Everything in `js/` is public and editable by anyone in DevTools; client-side checks are UX, not security.
- Supabase security depends on the policies in 001–005 and correct project configuration; 005 is not applied
  or tested against Postgres here.
- The experimental feature "Site features" in the old code (if any) were not audited beyond the files listed
  in `AUDIT.md`.
- `data/punishments.json` is public by design (public punishment records without IP addresses).
- No penetration test or dependency audit of third-party libraries (the site ships none beyond its own JS).
