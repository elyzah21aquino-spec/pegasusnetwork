# Environment & configuration

Names only. No secret values are recorded anywhere in this repository or its documentation.

## Hosting

- **GitHub Pages** via Actions (`actions/configure-pages@v5`, `upload-pages-artifact@v3`,
  `deploy-pages@v4`) from `.github/workflows/static.yml`. Triggers: push to `main`, cron `*/10 * * * *`,
  `workflow_dispatch`. Custom domain `https://pegasusnetwork.net` is managed in GitHub Pages settings
  (the repo has no `CNAME` file; this matches the previous deployment). DNS/SSL state is verified in GitHub
  settings, not claimed here.
- Workflow order: `npm install` → `scripts/export-punishments.js` (continue-on-error) → rsync to `_site/`
  with excludes → upload → deploy.

## rsync excludes (deployed artifact)

`.git`, `.github`, `node_modules`, `scripts`, `_site`, `supabase`, `original-source`, `docs`, `minecraft`,
`*.md`, `*.sql`, `api`, `*.php`, `package.json`, `package-lock.json`, `*.original.html`, `*.original.txt`.

So `docs/`, `minecraft/`, `api/` and the PHP entry points never reach the public site. `js/supabase-config.js`
**is** deployed and must stay empty of secrets (anon key only when configured).

## GitHub Actions secrets (names only)

| Secret | Used by | Notes |
| --- | --- | --- |
| `LITEBANS_DB_HOST` | export-punishments.js | LiteBans MySQL host |
| `LITEBANS_DB_PORT` | export-punishments.js | MySQL port |
| `LITEBANS_DB_NAME` | export-punishments.js | Database name |
| `LITEBANS_DB_USER` | export-punishments.js | Read-only user |
| `LITEBANS_DB_PASS` | export-punishments.js | Password |

Optional environment names the script also reads: `LITEBANS_TABLE_PREFIX`, `LITEBANS_EXPORT_LIMIT`,
`LITEBANS_CONSOLE_NAME`. These are unchanged from the previous release.

## Optional PHP config (`api/config.php`, not committed)

`api/config.example.php` lists the keys the PHP files read: `host`, `database`, `username`, `password`, `port`,
`table_prefix` (falls back to the `LITEBANS_DB_*` env vars). Only relevant if the PHP API is hosted somewhere
that runs PHP; GitHub Pages does not execute PHP, and `api/` + `*.php` are excluded from the Pages artifact
(they stay in the repository).

## Client configuration files

- `js/supabase-config.js` — `url` and `anonKey` (public anon key only). Shipped empty.
- `js/site-config.js` — `activeSeason`, season window and features, `promotions` (ship empty). No secrets.
- `js/store-config.js` — catalogue products, `catalogueUrl`, `checkoutUrl`, `paymentHosts` (all empty except
  products). No secrets; everything here is public.
- `downloads/PegasusGuard-Update.json` — public release manifest read by the desktop app's *Check for
  updates*: `version`, `downloadUrl` (must be `https`), `notes`. No secrets.

## PEGASUS GUARD (not stored in this repository)

- Server-side secrets for the licensing backend (`GUARD_SIGNING_PRIVATE_JWK`, `GUARD_SIGNING_KEY_ID`,
  `GUARD_KEY_ENCRYPTION_KEY`, `GUARD_CRON_SECRET`, `GUARD_CUSTOMER_PEPPER`, `GUARD_IP_PEPPER`,
  `GUARD_EMAIL_*`, `GUARD_INSTALLER_*`) live **only in Supabase secrets** — see
  `PegasusGuard/supabase/README.md` in the PegasusGuard project folder.
- The desktop app's non-secret `guard.client.json` (`PegasusGuard/src/PegasusGuard.App/`) carries only
  `apiBaseUrl`, the **public** anon key, `updateManifestUrl` and public links; it ships with the API values
  empty until the backend is deployed.
- The installer MSI is a build output in the PegasusGuard project (`artifacts/installer/`, git-ignored) and
  is uploaded to a **private** Supabase Storage bucket, never committed to this repository.

## Never in client code or git

`SUPABASE_SERVICE_ROLE_KEY`-style service keys, LiteBans credentials, payment provider secret keys, private
keys, `.env` files. The secret scan fails the build if any of these patterns appear in deployed files.

## Local test environment

Node.js 24 on Windows 10 (Git Bash), headless Google Chrome at
`C:\Program Files\Google\Chrome\Application\chrome.exe`, static test server on `127.0.0.1:8765`.
