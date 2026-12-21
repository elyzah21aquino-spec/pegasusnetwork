# LiteBans integration (protected, read-only)

The LiteBans integration is **read-only and unchanged** in this release.

## What exists

- `scripts/export-punishments.js` — byte-identical to the previous release. Connects to the LiteBans MySQL
  database with credentials from the workflow secrets (`LITEBANS_DB_HOST`, `LITEBANS_DB_PORT`,
  `LITEBANS_DB_NAME`, `LITEBANS_DB_USER`, `LITEBANS_DB_PASS`; optional `LITEBANS_TABLE_PREFIX`,
  `LITEBANS_EXPORT_LIMIT`, `LITEBANS_CONSOLE_NAME`), runs SELECT queries, and writes `data/punishments.json`
  (git-ignored output produced at deploy time, not committed).
- `.github/workflows/static.yml` — the "Export punishments from LiteBans (read-only)" step and its env block
  are unchanged; the run remains `continue-on-error: true`. Only the rsync exclude list was extended
  (`docs`, `minecraft`).
- `api/punishments.php`, root `punishments.php`, `api/ping.php`, `api/config.example.php` — unchanged copies.

## What the website does with the data

- `js/punishments-static.js` — **unchanged**. Maps rows to `active | permanent | expired | removed |
  recorded`, re-checking expiry against `expires_at` on every read. Fetches `data/punishments.json` relative
  to the page — the Punishment Center lives at `/punishments` (top level), so the relative path resolves to
  `/data/punishments.json`.
- `js/punishments.js` (rebuilt page script, same DOM ids) adds:
  - an "Appeal this ban/mute →" link **only** on cards whose raw status is `active` or `permanent` and type is
    `bans` or `mutes`: `/support/appeal?player=<name>&type=ban|mute`;
  - `?player=<name>` prefill for the search box (validated `^[A-Za-z0-9_]{1,16}$`);
  - no schema, query or record is changed.
- `js/leaderboards.js` (rebuilt page script) — same boards (`punished`, `staff`) and data source, now
  fetching absolute `/data/punishments.json` so nested routes (`/leaderboards/staff`) work, updating the title
  and URL per board.
- `/punishments/player/<name>` (old deep links such as `punishment.html?player=` or `punishments.html?player=`)
  is restored by the 404 handler to `/punishments?player=<name>`.

## What was NOT done (by rule)

- No LiteBans table was read or written by any new SQL. `005` has no LiteBans references.
- No query, schema, record, credential, secret or export logic was changed.
- The site never publishes IP addresses; any text on the Punishment Center stating that comes from the
  existing export shape.

## Testing

- `_scratch/test/unit.js` loads `js/punishments-static.js` in a VM against `mock-punishments.json` (22 rows):
  status set limited to the five allowed values, active/expired filters, name lookup, stats totals.
- `_scratch/test/probe.js` runs the real `/punishments` page in headless Chrome against the mocked
  `data/punishments.json` (test server only): 6 stat cards fill, cards render, appeal links appear only on
  active/permanent bans, warnings tab has no appeal links, `?player=` prefill and the `/punishments/player/<name>`
  deep-link redirect work.

The mock file exists only under `_scratch/test/` and is never deployed.
