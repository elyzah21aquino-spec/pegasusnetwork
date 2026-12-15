# Punishment dashboard — setup & verification

## Why it was broken
1. `.github/workflows/static.yml` deployed the site to **GitHub Pages**, which cannot run PHP, so `api/punishments.php` never executed.
2. The FTP/PHP workflow (`deploy.yml`) sat in the repo root, where GitHub ignores it. It now lives in `.github/workflows/`.
3. The API had no stats, no UUID/ID search, and no distinct error messages.

## What the API now does (read-only)
- `api/punishments.php?type=bans|mutes|warnings|kicks&q=<name|UUID|#ID>&status=all|active|expired`
- `api/punishments.php?action=stats` — totals, active bans/mutes, warnings, kicks, expired, recent players, latest activity
- `api/punishments.php?action=history&q=<name|UUID>` — all types for one player
- Sessions are forced `READ ONLY`; IP addresses are never returned; errors are categorized (auth_failed, connection_failed, missing_tables, permission_denied, ...) with no secrets.
- Dashboard polls every 30 s; the server caches stats for 15 s.

## Deploy
1. **Rotate the DB password** and create a **SELECT-only** MySQL user for the website (the panel `-admin` user must not be used).
2. Repo → Settings → Secrets → Actions: `LITEBANS_DB_HOST`, `LITEBANS_DB_PORT`, `LITEBANS_DB_NAME`, `LITEBANS_DB_USER`, `LITEBANS_DB_PASS`, `FTP_HOST`, `FTP_USER`, `FTP_PASS` (+ `FTP_DIR`).
3. Point the domain at a **PHP host** (with `pdo_mysql`), push to `main`.
4. Verify: `/api/ping.php` then `/api/ping.php?db=1` (shows which step fails), then `/api/punishments.php?action=stats`.
5. Remote MySQL access must be allowed for that web host's IP in the Shockbyte panel. LiteBans `config.yml` `sql.table_prefix` must match `table_prefix`.
6. Live sync test: run `/warn TestUser test` in-game; it appears on the page within ~30 s. Remove with `/unwarn`.
