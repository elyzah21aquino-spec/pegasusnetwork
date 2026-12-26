# PegasusNetwork website

Static website for **pegasusnetwork.net** (PegasusPvP), deployed to GitHub Pages by
`.github/workflows/static.yml`. Pages are plain HTML/CSS/JS; no build step is required to serve the
repository root.

- Live site: `https://pegasusnetwork.net/home`
- Store: `/store` (Gold, Subscriptions, Pets, Bundles, Custom Tags, Mystery Boxes)
- Hall of Fame: `/leaderboards`
- Punishment Center: `/punishments` (public LiteBans export, refreshed by the workflow every 10 minutes)
- Pegasus Guard: `/guard` (product, $10 USD One PC License), `/guard/purchase` (create an order), `/guard/license` (order status, server countdown, device reset request), `/guard/download` (server-issued protected installer link for verified orders). Staff dashboard: `/admin/guard` (noindex; requires Supabase Auth `app_metadata.guard_admin = true`). Guard pages call the Supabase Edge Functions in the `PegasusGuard` repository — set the public URL and anon key in `js/supabase-config.js`; the installer is delivered by the licensing server, not linked publicly.
- Support: `/support`, `/support/appeal`, `/support/report`, `/faq`

## Folders

| Path | What it is | Deployed? |
| --- | --- | --- |
| `*.html`, `store/`, `support/`, `server/`, `leaderboards/` | Pages (clean URLs: `/store/gold` → `store/gold.html`) | yes |
| `css/`, `js/`, `assets/` | Styles, scripts, artwork | yes |
| `downloads/` | `PegasusGuard-Update.json` release manifest read by "Check for updates" in the app; also the legacy public `PegasusGuard-1.0.0-Setup.msi` (kept until the owner confirms removal) | yes |
| `data/` | Punishment export produced by the workflow (`punishments.json`) | yes |
| `api/`, `punishments.php` | Optional legacy PHP API for hosts that run PHP | no (Pages cannot run PHP) |
| `scripts/` | Node scripts run by GitHub Actions (`export-punishments.js`) | excluded |
| `supabase/` | SQL migrations 001–005 (`005` is new and unapplied) | excluded |
| `minecraft/pegasus-pets/` | Minecraft Paper plugin source (not compiled) | excluded |
| `docs/` | Project documentation (see below) | excluded |

## Documentation

Start with [`docs/README.md`](docs/README.md). Highlights:

- [`docs/OWNER-GUIDE.md`](docs/OWNER-GUIDE.md) — what changed, what you must do next, in plain language
- [`docs/OPS.md`](docs/OPS.md) — routine edits, deploying, rollback
- [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) · [`docs/ARTWORK.md`](docs/ARTWORK.md)
- [`docs/API.md`](docs/API.md) · [`docs/DATABASE.md`](docs/DATABASE.md) · [`docs/MIGRATIONS.md`](docs/MIGRATIONS.md)
- [`docs/BRIDGE.md`](docs/BRIDGE.md) — not built: how checkout and in-game delivery are meant to connect
- [`docs/PLUGIN.md`](docs/PLUGIN.md) — `pegasus-pets` plugin source notes
- [`docs/LITEBANS-INTEGRATION.md`](docs/LITEBANS-INTEGRATION.md) — read-only integration, untouched
- [`docs/SECURITY.md`](docs/SECURITY.md) · [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md)
- [`docs/TESTING.md`](docs/TESTING.md) · [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md) · [`docs/REDIRECTS.md`](docs/REDIRECTS.md)
- [`docs/PROGRESS.md`](docs/PROGRESS.md) · [`docs/CHANGELOG.md`](docs/CHANGELOG.md)

## Secrets

None are stored in this repository. The workflow reads `LITEBANS_DB_HOST`, `LITEBANS_DB_PORT`,
`LITEBANS_DB_NAME`, `LITEBANS_DB_USER`, `LITEBANS_DB_PASS` from GitHub Actions secrets. Client config files
(`js/supabase-config.js`, `js/site-config.js`, `js/store-config.js`) ship without credentials.

## Legal pages

`/terms`, `/privacy`, `/refunds` and `/credits` are **drafts** marked as drafts on the page and require
owner and professional review before being relied on.
