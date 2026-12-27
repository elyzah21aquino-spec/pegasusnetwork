# PEGASUSPVP Punishment Center

This package adds a server-backed Punishment Center to the existing PEGASUSPVP static homepage. It includes:

- Read-only LiteBans/MySQL access, including runtime discovery of the configured punishment tables and columns.
- Public punishment overview, player search, history filters, pagination, and punishment details.
- Plan Player Analytics leaderboards for playtime, PvP kills, deaths, mob kills, and sessions, with all-time / 30-day / 7-day filters.
- Supabase Auth login/register routes for player accounts.
- Player reports, private report history, punishment appeals, a Supabase-backed threaded Support ticket portal, and staff review tools.
- Supabase SQL migration with Row Level Security policies.
- A schema inspection script that prints table/column metadata only (never punishment rows or credentials).

The existing `index.html`, `rules.html`, and artwork are included under `public/`. The homepage's existing `/punishments` and `/leaderboard` navigation paths are served by `public/punishments.html` and `public/leaderboard.html`. The Punishment Center includes a separate recent-records view, schema-aware overview counts, and staff filters for report category and status.

## Unified PEGASUSPVP design system

All included public pages now load the shared `/assets/pegasus-unified.css` theme and `/assets/pegasus-unified.js` behavior. The shared layer standardizes the cinematic landscape header, antique-gold navigation, dark glass content surfaces, metallic buttons, readable dark-mode tables and forms, responsive mobile navigation, footer treatment, and subtle ambient particles. Page-specific HTML, IDs, inline page scripts, API calls, and existing integrations remain in place. The Login and Register pages now use the same site shell while retaining their Supabase Auth forms.

The archive contains these page files: Home, Store, Punishments, Support, Leaderboard, Guard, Client, Rules, Login, Register, and the 404 page. Profile, Staff, and Admin pages are not included in this archive; existing links to missing routes have not been replaced with non-functional mock pages. The **Legendary Armory** is also available at `/armory` (also `/legendary-armory`). It presents the exact 50-set collection across five ten-set progression tiers: Common Legendary, Advanced, Elite, Mythical, and Divine. Search includes set names and ability text; filters cover tier and passive/active ability type; sorting supports collection number and rarity. Each details panel shows the full ability list and the supplied cooldown/duration information where listed. Fifty individual Minecraft-style SVG placeholder illustrations are included under `public/assets/armor/`; replace them with final in-game renders when available.

## Important integration status

The application code is implemented, but a live database connection cannot be verified from this package alone. The rotated MySQL password and Supabase project keys were not supplied to the build environment, and this repository intentionally contains no credentials. The package therefore ships with `.env.example` only. Do not treat the integration as live until the connection inspection succeeds on your host.

LiteBans commonly stores punishments in `bans`, `mutes`, `warnings`, and `kicks` tables and player-name-to-UUID history in `history`. The adapter checks the configured prefix and discovers the actual columns through `INFORMATION_SCHEMA`; it does not return placeholder counts. Time fields in documented LiteBans schemas are Unix milliseconds. Current status is computed using `until` and revocation fields rather than trusting the batch-maintained `active` flag alone.


## Plan Player Analytics integration

The Plan configuration supplied for this server already uses the same MySQL host/database as the LiteBans website integration, with `Database.Type: MySQL`, `Server.ServerName: Plan`, and the normal Plan table prefix `plan_`. No extra Minecraft plugin or browser-side database connection is needed. The website reads Plan's analytics tables directly through the same server-side MySQL pool, inside read-only transactions.

The Plan adapter discovers the installed schema through `INFORMATION_SCHEMA` at runtime. It supports the common Plan table family (`plan_users`, `plan_servers`, `plan_sessions`, and `plan_kills`) and detects older ID-based relations, newer `plan_sessions.uuid` player relations, and UUID-based server relations. It does not assume every Plan version has exactly the same columns. Available rankings are Playtime, PvP Kills, Deaths, Mob Kills, and Sessions. Playtime is calculated from `session_end - session_start - afk_time` where AFK data exists. PvP kills are counted from Plan's kill-event table. Metrics missing from the actual schema are disabled instead of filled with fake values.

The `ServerName` in the supplied config is `Plan`, so the website defaults to `PLAN_SERVER_NAME=Plan`. Change this environment variable only if the name in Plan's config is changed. The Plan webserver on port 8804 remains available for the official Plan web panel/docs, but the PEGASUSPVP leaderboard does not need to expose that port publicly because it reads the MySQL data on the backend.

Run the Plan schema check after configuring the website environment:

```bash
npm run inspect:plan
```

A successful result confirms the MySQL connection, compatible Plan tables, configured server name, and supported metrics. If the server is not found, compare `PLAN_SERVER_NAME` with `Server.ServerName` in `plugins/Plan/config.yml`. If tables are not found, check that Plan and the website use the same database and that `PLAN_TABLE_PREFIX` matches the table prefix in MySQL.

For best security, rotate any database password that has been pasted into messages or screenshots. Create a separate MySQL user for the website with `SELECT` privileges only on the database tables it needs, then put that new account's credentials in the website host's private `.env` file. Do not put MySQL credentials in the Minecraft config copied into public repos, browser JavaScript, or HTML.

The Plan leaderboard page is available at `/leaderboard` (also `/leaderboards`) and refreshes every 30 seconds. Its API routes are `GET /api/leaderboards/summary` and `GET /api/leaderboards?metric=playtime&period=all`. The website server returns sanitized errors and does not return database credentials or raw SQL details.

## 1. Install on the website host

Use Node.js 20.11 or newer. Upload the package to your host, then run:

```bash
npm install
cp .env.example .env
```

Edit `.env` on the server. Never commit or upload the filled `.env` to a public repository.

## 2. Configure LiteBans MySQL (server-side only)

The `.env.example` contains placeholder variable names only. Fill in `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and the newly rotated `MYSQL_PASSWORD` privately in the host environment or local server `.env` file. None of those connection values are embedded in this archive.

For the safest setup, ask the database host to create a dedicated account with `SELECT` permission only on the LiteBans database. The application also wraps LiteBans reads in read-only MySQL transactions and contains no `INSERT`, `UPDATE`, or `DELETE` query against LiteBans. A MySQL account with admin/write privileges is not recommended for a public website.

Set `LITEBANS_TABLE_PREFIX` to the actual LiteBans prefix from the plugin configuration. The default is `litebans_`. If your installation uses no prefix, set it to an empty value.

After configuring the rotated password, run:

```bash
npm run inspect:litebans
```

This checks the database connection, discovers tables and columns, and reports whether player-name history is available. It prints schema names only, not punishment records.

## 3. Configure Supabase Auth, reports, appeals, and support tickets

In your Supabase project, open the SQL Editor and run `sql/supabase-migration.sql`.

Then set these values in the server `.env` (the website cannot use account-bound reports, appeals, tickets, or staff tools until this is done):

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

The publishable key is returned to the browser for Supabase Auth and is protected by RLS. The secret key stays on the server and is used only for staff verification and staff-only queue actions. A legacy `SUPABASE_SERVICE_ROLE_KEY` is accepted as a fallback, but the current Supabase guidance recommends the newer secret key for server-side work. Never expose either secret key in HTML or browser JavaScript.

The SQL migration creates `player_reports`, `punishment_appeals`, staff-only notes, `support_tickets`, `support_ticket_messages`, and `staff_members`. Row Level Security limits players to their own report, appeal, ticket, and message history. Ticket creation and player replies use owner-checked Supabase RPC functions. Ticket statuses and priorities can only be changed through the trusted staff API; staff replies are stored as separate thread messages. The Supabase secret key stays server-side.


### Support ticket workflow

- Players sign in, create a case with a category, subject, and first message, then continue the conversation from `/support`.
- Ticket messages are private to the ticket owner and authorized PEGASUSPVP staff. Players cannot select staff roles, set priorities, or change ticket workflow states.
- Staff access uses the existing `staff_members` roster. The Support Operations Desk appears only for verified staff accounts and supports queue filtering, staff replies, and workflow/priority updates.
- Ticket statuses are `Open`, `In Progress`, `Waiting on Player`, `Resolved`, and `Closed`; priorities are `Low`, `Normal`, `High`, and `Urgent`.
- A player reply reopens a `Resolved` or `Waiting on Player` ticket. A `Closed` ticket is locked to further player replies; create a new case for a follow-up.
- Player reports and punishment appeals remain in the Punishment Center at `/punishments#report` and `/punishments#appeal`. The Support portal links directly to both forms.
- For a fresh Supabase project, run `sql/supabase-migration.sql`. If the original reports/appeals migration is already installed, run only `sql/support-tickets-migration.sql` in the Supabase SQL Editor to add the ticket tables, RLS policies, triggers, and RPC functions without reapplying the existing case setup. Both scripts are idempotent for their respective objects.

### Add the first owner/staff member

1. Register an account through `/register` and confirm the email if Supabase requires it.
2. In Supabase Dashboard → Authentication → Users, copy that account's user UUID.
3. Run this in the SQL Editor, replacing the UUID:

```sql
insert into public.staff_members (user_id, role)
values ('YOUR-AUTH-USER-UUID', 'owner');
```

Only people explicitly inserted into `staff_members` can use the staff review desk. Do not give staff privileges through user-editable metadata.

## 4. Start and test

```bash
npm run check
npm test
npm start
```

The server serves the homepage at `/`, Rules at `/rules.html`, Punishment Center at `/punishments`, private player Support at `/support`, Plan analytics at `/leaderboard`, PEGASUS GUARD at `/guard`, PEGASUS CLIENT at `/client`, and Supabase Auth pages at `/login` and `/register`.

Check:

- `GET /api/health` — reports whether the MySQL connection, LiteBans schema, and Plan analytics schema/server are reachable, without revealing secrets.
- `GET /api/leaderboards/summary` — returns real Plan tracked-player/session counts.
- `GET /api/leaderboards?metric=playtime&period=all` — returns actual Plan rankings. Supported metrics are `playtime`, `kills`, `deaths`, `mob_kills`, `sessions`; periods are `all`, `30d`, and `7d`.
- `GET /api/punishments/stats` — returns actual counts from discovered tables.
- `GET /api/punishments` — paginated punishment history.
- `GET /api/punishments?q=PlayerName` — searches player history by username or UUID.
- `POST /api/tickets`, `GET /api/tickets/mine`, `GET /api/tickets/:id`, and `POST /api/tickets/:id/messages` — authenticated player ticket workflow.
- `GET /api/staff/tickets`, `GET /api/staff/tickets/:id`, `PATCH /api/staff/tickets/:id`, and `POST /api/staff/tickets/:id/messages` — staff-only ticket queue and replies.

The Punishment Center refreshes overview statistics, the recent-record panel, and visible history every five seconds. The Plan leaderboard refreshes every 30 seconds using a separate Plan analytics cache. The category and status filters are available to the staff report queue, and staff can open a reported player's live LiteBans history from each report. Server-side caching, request de-duplication, and a bounded cache reduce repeated MySQL work and prevent unbounded cache growth. Database errors return generic messages; raw connection details are not sent to visitors.

## 5. Deployment notes

Run the Node process behind HTTPS (Nginx, Caddy, or your hosting provider's reverse proxy). Set `TRUST_PROXY=1` only when the app is actually behind a trusted reverse proxy. Add appropriate outbound database firewall rules at the hosting provider if the MySQL host restricts remote access.

The Node process must be kept running with a process manager (for example, systemd or PM2). Do not publish MySQL credentials in frontend config, client bundles, logs, screenshots, or support tickets.

## Data behavior and limitations

- The public LiteBans adapter only reads the configured MySQL database. No web report or appeal can issue, revoke, or alter a Minecraft punishment.
- A positive `until` timestamp in the past is classified as Expired even if the LiteBans active flag has not refreshed. `until <= 0` is treated as non-expiring/permanent unless revocation data indicates otherwise. If a schema has no expiry column, records are marked Unknown instead of guessing they are permanent.
- Player name lookup uses LiteBans history when it contains `uuid` and `name`; date/id columns are used to order history when available. If history is absent, UUID lookup still works and username search returns no match instead of guessing. Dashed and compact UUID values are normalized for lookup.
- Kicks are marked `Recorded`, not as active restrictions.
- Appeals validate that the punishment ID exists and the name matches the latest LiteBans name, but there is no verified Minecraft-account linking system in the supplied static site. They are therefore marked for staff ownership verification. Do not treat a submitted Minecraft username as proof of account ownership.
- All evidence URLs must use HTTPS. Evidence is not downloaded or executed by the server.
- Supabase case submissions are rate-limited and duplicate pending submissions are rejected.


## Guard and Client coming-soon pages

The homepage navigation routes `/guard` and `/client` now open dedicated responsive pages using the same PEGASUSPVP masthead, crest-and-wordmark lockup, raised gold navigation, border treatment, typography, and red/gold visual system. Both pages prominently state **COMING SOON** and explain the planned player-facing purpose without suggesting that either product is already released. Guard is described as a planned fair-play and server-protection tool with staff review. Client is described as a planned Minecraft Java 1.8.9 PvP client focused on performance, PvP play, and schematic support for raiding/base planning. Neither page offers a download while the product is unreleased.


## Guard page — PEGASUS BOOSTER

The `/guard` page introduces PEGASUS BOOSTER, an upcoming Windows PC optimization and antivirus utility developed by Rai. It describes planned performance tuning, gaming responsiveness checks, Wi-Fi/Ethernet diagnostics, on-demand threat scanning, PC health checks, safe cleanup, rollback controls, and gaming profiles. The up-to-5x figure is presented only as a development goal and is explicitly not a guaranteed FPS increase. The page clearly states that the product is not released and does not replace Microsoft Defender or another trusted security product.


## Shared landscape header and refreshed visual system

The uploaded `image.webp` artwork is stored as `public/assets/pegasus-landscape-header.webp`. All ten HTML pages use a single shared header renderer from `public/assets/pegasus-unified.js`. The masthead follows a classic MMORPG portal layout: the landscape fills a cinematic banner, a custom antique-gold Pegasus shield crest and PEGASUSPVP wordmark sit on the left, and a framed PLAY NOW button with the server address sits on the right. A separate raised, segmented gold navigation bar sits immediately below. The crest is the vector asset `public/assets/pegasus-crest.svg`. The responsive crop, account links, wordmark, play-to-copy-IP behavior, and navigation styling are maintained centrally. Mobile layout, reduced-motion support, the sunset/crimson/purple palette, and dark-glass page surfaces are retained.

The shared header is mounted by JavaScript, so the existing `pegasus-unified.js` file must remain available on every page. The content-specific page markup, page scripts, server APIs, Supabase forms, LiteBans and Plan adapters are retained.



### Gold Store — armor set catalog

The `/store` route serves `public/store.html` and uses the same shared landscape header, PEGASUSPVP crest, and raised gold navigation as the rest of the website. The catalog contains all 50 requested names, grouped and filterable by rarity. Each set displays its Gold price:

| Rarity | Gold per set | Set count |
|---|---:|---:|
| Common | 150 | 5 |
| Uncommon | 300 | 6 |
| Rare | 500 | 7 |
| Epic | 750 | 8 |
| Legendary | 1,000 | 8 |
| Mythic | 1,500 | 8 |
| Divine | 2,000 | 8 |

`public/assets/pegasus-armor-set.webp` is the uploaded turquoise armor artwork used in the Store hero. Search, rarity filters, and set-detail dialogs are client-side catalog interactions. The supplied repository does not contain a verified Gold balance ledger, payment/order tables, or server-side Minecraft fulfillment connection. Do not enable a purchase or deduct Gold based only on this catalog; implement and test a trusted backend transaction and delivery integration first.

## GitHub Actions and deployment

This archive is an Express application with server-side API routes and private database integrations. **It is not eligible for GitHub Pages deployment** without removing or replacing the server-side features. Use a Node.js web-service host instead. The supplied workflows target a Render Web Service:

- `.github/workflows/ci.yml` runs on pushes and pull requests to `main` or `master`. It installs dependencies, checks JavaScript syntax, runs the test suite, and validates the deployable package.
- `.github/workflows/deploy.yml` waits for a successful CI run from a push to `main` or `master`, then requests a Render deploy for that exact commit. A successful workflow step means Render accepted the deploy request; check Render's dashboard for the final deployment result.
- `.nvmrc` selects Node.js 22. The app's package engine requirement remains Node.js 20.11 or newer.

The original archive did not contain a package lockfile. Consequently, CI currently uses `npm install` rather than `npm ci`, and npm dependency caching is not enabled. After running `npm install` in an environment that can reach the npm registry, review and commit the generated `package-lock.json`; then the CI install step can be changed to `npm ci` and npm caching enabled. This execution environment could not resolve `registry.npmjs.org`, so no fabricated or incomplete lockfile was added.

### Render setup

1. Create a **Web Service** in Render and connect this GitHub repository. Set the root directory to the repository root.
2. Set the runtime to Node. Use build command `npm install --no-audit --no-fund` and start command `npm start`.
3. Set the health-check path to `/api/health`. The Express app binds to `0.0.0.0` and reads Render's assigned `PORT` environment variable.
4. Add the private environment variables used by the existing application: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `LITEBANS_TABLE_PREFIX`, `PLAN_TABLE_PREFIX`, `PLAN_SERVER_NAME`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY`. Set `NODE_ENV=production` and `TRUST_PROXY=1` for the Render web service. Never put `MYSQL_PASSWORD` or `SUPABASE_SECRET_KEY` in GitHub source, client-side JavaScript, or HTML.
5. Confirm the Render host can reach the configured MySQL database. The MySQL provider may require remote access or firewall allow-list configuration. The live database and Supabase connections cannot be verified from this archive because credentials and provider-side network access are not supplied.
6. In Render, open the service's **Settings → Deploy Hook** section and copy its URL. In GitHub, open **Settings → Secrets and variables → Actions**, then add a repository secret named `RENDER_DEPLOY_HOOK_URL` with that URL as its value.
7. Use one deployment mechanism. The workflow pins the requested commit using Render's deploy-hook `ref` parameter; Render documents that deploying a specific commit this way disables its normal auto-deploy behavior. The GitHub workflow therefore becomes the deploy trigger. Check Render's deployment history after each accepted request.
8. The workflow currently watches `main` and `master`. Update both workflow branch filters if the repository uses a different production branch.

Do not configure GitHub Pages for this project. GitHub Pages only hosts static output; this Express site requires a running Node.js process for `/api/*`, Supabase Auth/case actions, and the MySQL-backed LiteBans/Plan routes.

### Current package scope

The archive includes the Store at `/store` with 50 armor-set listings, search, rarity filters, and the supplied turquoise armor artwork. Catalog prices are Common 150 Gold, Uncommon 300 Gold, Rare 500 Gold, Epic 750 Gold, Legendary 1,000 Gold, Mythic 1,500 Gold, and Divine 2,000 Gold per set. These are catalog prices only: this codebase does not yet contain a Gold wallet, order/payment workflow, or automatic Minecraft item delivery, so purchasing is not represented as active. The private Support portal at `/support` includes ticket creation, account-owned ticket history, threaded replies, staff queue, status/priority controls, and responsive chat-style conversations. Profile, Staff Application, and Admin pages remain outside this supplied package.


### Legendary Armory

Open `/armory` from the shared navigation or the Store hero link. The collection contains exactly 50 sets, in the exact supplied order, split into five tiers of ten. Set details preserve the supplied ability names, percentages, heart values, effects, durations, ranges, limits, and cooldown text. Passive/Active labels are presentation classifications; no new combat mechanics are added. The individual artwork is supplied as editable SVG armor placeholders, each with a distinct palette and set label. Search, tier tabs, Passive/Active filter, collection-number sort, rarity sort, and the details dialog run locally in the browser; no extra database migration or environment variable is required for this showcase.

## Store — Legendary Armor Collection

The `/store` page now contains the complete 50-set Legendary Armor Collection. The Store combines the five progression tiers with the seven Gold price rarities. Search checks set names, lore, and ability text; progression, price-rarity, and passive/active filters can be combined. Each Details panel shows the set artwork, description, ability tags, cooldown/duration metadata when provided, the full supplied ability list, and its Gold price. The legacy `/armory` and `/legendary-armory` routes now redirect to the Store collection.

Gold price bands: Common 150, Uncommon 300, Rare 500, Epic 750, Legendary 1,000, Mythic 1,500, Divine 2,000 Gold per set. Checkout and automatic in-game delivery remain unconnected and are not represented as live purchases.
