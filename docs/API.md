# APIs and data endpoints

The website is static on GitHub Pages. The only live behaviour comes from static JSON, Supabase (when
configured) and the existing PHP files (not served by GitHub Pages; kept for compatibility).

## 1. Public punishment data — `data/punishments.json` (generated)

- Producer: `scripts/export-punishments.js`, run inside the deploy workflow every 10 minutes and on each push
  (`continue-on-error: true`). Read-only SELECT from LiteBans using env vars `LITEBANS_DB_HOST`,
  `LITEBANS_DB_PORT`, `LITEBANS_DB_NAME`, `LITEBANS_DB_USER`, `LITEBANS_DB_PASS` (optional
  `LITEBANS_TABLE_PREFIX`, `LITEBANS_EXPORT_LIMIT`, `LITEBANS_CONSOLE_NAME`). **Not modified.**
- Consumers: `js/punishments-static.js` (fetches relative `data/punishments.json` — correct at `/punishments`)
  and `js/leaderboards.js` (fetches absolute `/data/punishments.json`, needed because it lives on nested
  routes `/leaderboards/*`).
- Shape (from `scripts/export-punishments.js`): `{ ok, generated_at, counts, stats, records: { bans: [...],
  mutes: [...], warnings: [...], kicks: [...] } }`. `data/punishments.json` is produced at deploy time and
  is not committed to the repository.
- Status derivation (in `punishments-static.js`, unchanged): rows are mapped to exactly
  `active | permanent | expired | removed | recorded`; a row whose `expires_at` has passed is reclassified
  expired on read. IP addresses are never included in the export.

## 2. Legacy PHP API (kept byte-identical, not executed by GitHub Pages)

- `api/punishments.php` (and root `punishments.php` shim): read-only LiteBans query with prepared statements.
  `GET ?type=bans|mutes|warnings|kicks&q=…&status=all|active|expired`,
  `?action=stats`, `?action=history&q=…`. Never returns IP addresses, credentials or SQL errors.
- `api/ping.php`: diagnostics. Reports PHP version, `pdo_mysql`, config presence; `?db=1` checks DB login and
  LiteBans tables by name, reporting the failing stage only.
- `api/config.example.php`: template for the PHP config (not a secret).

## 3. Server status card

`js/public-stats-ui.js` (unchanged) renders `#serverStatusCard` on `/home` from public Minecraft server
status services (e.g. `mcsrvstat.us` for `play.pegasuspvp.net`) and refreshes every 60 s. During local
testing the probe could not reach the external status API, so the card showed its honest "Offline" state.

## 4. Supabase (existing client wrappers, unconfigured)

`js/supabase-config.js` ships `url: ""` and `anonKey: ""`. With empty config everything that needs Supabase
shows an honest not-connected state. RPCs available in `supabase/001`–`004` (live only if applied to your
project):

- Staff: `get_my_staff_permissions`, `grant_staff_permission`, `revoke_staff_permission`,
  `get_staff_accounts`, `manage_staff_member`, `remove_staff_member`, `review_staff_application`,
  `add_staff_application_note`, `get_staff_application_history`, `get_my_staff_application_notifications`,
  `mark_staff_application_notification_read`.
- Announcements/notifications: `get_my_staff_notifications`, `mark_staff_notification_read`,
  `mark_all_staff_notifications_read`, `create_staff_announcement`.
- Support: `get_my_support_permissions`, `list_support_queue`, `update_support_ticket`,
  `get_my_support_notifications`, `mark_support_notification_read`, `mark_all_support_notifications_read`.
- Forums (existing SQL; forum UI is no longer shipped by this site): functions remain in `002` untouched.

## 5. New in 005 (not used by the site yet)

`005_store_delivery_pets.sql` adds tables only — no public RPC functions. It is meant for a server-side
bridge (`docs/BRIDGE.md`), not for the browser.
