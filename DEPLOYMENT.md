# PEGASUSPVP deployment checklist

This source bundle is prepared for deployment, but must be connected to the existing live project before private features can operate.

## 1. Back up and compare

- Back up the current website files and Supabase database.
- Compare this bundle with the latest production copy; the originally supplied files may be older than the deployed site.
- Review `original-source/` to compare against the uploaded HTML.
- Review `TEST_REPORT.md` before publishing.

## 2. Configure the existing Supabase client

- Use the current PegasusPvP Supabase project and Auth provider.
- Initialize the client's existing bootstrap before the adapter scripts.
- Expose the already-created client as `window.PEGASUS_SUPABASE_CLIENT`.
- Do not create a second client for these pages.
- The browser may use the project's public anon/publishable key with RLS enabled. Never expose a service-role or secret key.
- `env.example` is a checklist for hosting/server-side configuration. Static HTML does not read `.env` files by itself.

## 3. Review and apply database migrations

Apply only after comparing object names and definitions with the live schema. Run in this order:

1. `supabase/001_staff_system.sql`
2. `supabase/002_forums_system.sql`
3. `supabase/003_staff_announcements.sql`
4. `supabase/004_support_tickets.sql`

Migrations 002–004 depend on staff helpers/tables from 001. Do not drop or replace existing project tables to force these migrations through. If a preflight guard reports an existing object, stop and reconcile the schemas manually.

## 4. Link known staff accounts

The seed contains only `Makemenicer` (Owner) and `Raizukennn` (Developer). Retrieve their actual UUIDs from the existing Supabase Auth user list, verify each mapping, and link them to `staff_members.auth_user_id`. Do not use email addresses, usernames, or guessed UUIDs as the Auth ID. Do not grant Owner or `staff.manage` to any other account unless the network owner explicitly authorizes it.

## 5. Publish static source

Deploy all root HTML pages plus `css/`, `js/`, and `supabase/` with the same relative paths and filename casing. Keep the existing homepage alias behavior: use `index.html` as the primary homepage; `pegasuspvp-notifications-center.html` is a byte-identical compatibility copy.

## 6. Configure external integrations

- Preserve and load the real `window.PEGASUS_SOCIAL` adapter for friends, messages, and existing social alerts.
- Configure a real LiteBans-compatible punishment endpoint or `window.PEGASUS_PUNISHMENTS.lookup()` adapter.
- Configure the public store catalogue and server-side checkout API as documented in `STORE-INTEGRATION.md`. Add only the approved payment hostnames to `js/store-config.js`; keep provider secrets on the server. The browser store is intentionally empty and checkout-disabled until the verified products, price validation, payment webhook, and delivery service are in place.
- Replace the draft rules guidance with the network-approved rules and privacy policy.
- Confirm whether the production Auth provider supports email/password. If it is OAuth/Discord-only, retain that provider flow instead of enabling a second login model.

## 7. Test in staging before production

Use separate anonymous, ordinary-player, moderator, application-reviewer, and owner accounts. Verify:

- Anonymous users can only browse public forum content and active staff profiles.
- Players can create content only when authenticated; users can modify only their own allowed content.
- Players cannot see another user's applications, support tickets, or notifications.
- Moderators can perform only their granted forum actions.
- Reviewers can read/review applications and support requests only with the database permissions they hold.
- Staff/Owner-only roster and announcement actions are rejected by the database for unauthorized sessions.
- Mark-one and mark-all operations affect only the current recipient's notifications.
- Password recovery works with the configured Auth email redirect URL.

Check browser console/network output, mobile and desktop layout, server-side logs, and the staging Supabase audit log. Only then promote the same reviewed files/migrations to production.

## Frontend refresh notes

The December 2026 visual refresh adds the routes `discord-rules.html`, `punishment-appeal.html`, `player-report.html`, `ticket.html`, `leaderboards.html`, and `player.html`, plus the shared CSS and JavaScript files under `css/` and `js/`. Publish these files preserving their relative paths and filename casing.

This visual pass did **not** modify database schemas, migrations, RLS policies, authentication, or existing data queries. Do not apply or re-run database migrations solely because of the visual refresh. The prior migration files remain in the repository for the separate backend integration work documented above; reconcile them against the live schema before any database operation.

The new profile and leaderboard pages are designed frontend states. They require a trusted implementation of `window.PEGASUS_PUBLIC_STATS.getLeaderboard({ query, page, pageSize })` and `window.PEGASUS_PUBLIC_STATS.getPlayerProfile(username)` to show real data. Until that provider is installed, they show explicit unavailable states.

The appeal and report pages reuse the existing support API and submit a text request classified as the existing `Other` issue type. They do not upload files. The ticket detail route uses the current support table's stored details and single staff response; it is not a multi-message ticket conversation until the backend exposes that capability.

Before publishing the Rules or Discord Rules pages as enforceable policy, replace the marked pending notices with the management-approved full policy text, penalty values, and privacy statement. The supplied project does not contain those authoritative materials.
