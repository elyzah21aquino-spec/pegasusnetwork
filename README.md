# PEGASUSPVP — Complete Website Overhaul

This is an additive rebuild of the supplied PegasusPvP website source. It preserves the original homepage shell, visual identity, navigation structure, mascot/logo assets, news/journal section, community inbox, server address, and the two confirmed staff profiles. It adds the missing route pages and a real forum implementation designed to use the existing Supabase project rather than creating a second project or authentication system.

## Included website pages

| File | Purpose | Implementation status |
|---|---|---|
| `index.html` | Homepage and network journal | Updated supplied homepage; includes latest forum activity and merged forum notifications |
| `forums.html` | Community forum | New database-backed forum UI: categories, search, sorting, thread/reply detail, reactions, editing, deletion, moderator controls, paging |
| `gamemodes.html` | Game directory | Shows only the PegasusPvP mode described in the supplied site, marked in development; no invented extra modes or versions |
| `punishment.html` | Punishment lookup | Existing lookup UI retained; requires a real LiteBans-compatible endpoint/adapter |
| `staff.html` | Staff and recruitment | Carries forward the staff/recruitment work from the previous package |
| `rules.html` | Rules and privacy | New baseline guidance page; explicitly identifies the rules as a draft until the network publishes its approved policy |
| `support.html` | Private support requests | Request submission, private ticket history, and permission-gated staff review queue; awaiting migration 004 and existing client configuration |
| `store.html` | Store | Premium storefront with verified catalogue loading, category/search filters, featured items, persistent cart, quantity controls, subtotal calculation, and a secure checkout hand-off. Empty until official products and a trusted checkout API are configured. |
| `login.html` | Account access | New login/register/reset page that calls the existing Supabase Auth client if it is exposed by the existing site bootstrap |

`pegasuspvp-notifications-center.html` is included as a compatibility copy of `index.html` for deployments that use the originally supplied filename. Deploy either it or `index.html` as the homepage, not both as separate page versions.

## Project structure

```text
index.html
forums.html
gamemodes.html
punishment.html
staff.html
rules.html
support.html
store.html
login.html
pegasuspvp-notifications-center.html
css/
  site-overhaul.css
  staff-overhaul.css
  store.css
js/
  account.js
  store-config.js
  store.js
  forum-supabase-adapter.js
  forums.js
  pegasus-auth-bridge.js
  site-core.js
  staff-apply.js
  staff-supabase-adapter.js
  staff.js
  support.js
  support-supabase-adapter.js
supabase/
  001_staff_system.sql
  002_forums_system.sql
  003_staff_announcements.sql
  004_support_tickets.sql
env.example
TEST_REPORT.md
DEPLOYMENT.md
original-source/
  index.original.html
  gamemodes.original.html
  punishment.original.html
  staff.original.html
  staff-brief.original.txt
BRIEF.md
CHANGES.md
TEST_REPORT.md
STORE-INTEGRATION.md
```

## What was not supplied

The uploaded source set contained four HTML pages (homepage export, Games, Punishment, and Staff) plus the earlier staff-system brief. The following files or services were referenced by the brief but were not included:

- Existing JavaScript/CSS modules such as `js/net.js`, `js/config.js`, `js/app.js`, `js/forms-core.js`, `js/staff.js`, `js/staff-apply.js`, and `css/mono.css` (the last three are included here as new files from the staff package, not as original sources).
- The existing Supabase client bootstrap and project URL/anon key.
- A schema export of the live Supabase project.
- A configured social adapter implementation for `window.PEGASUS_SOCIAL`.
- A live LiteBans/punishment API endpoint and its response contract.
- Approved rules/policy content.
- Store products, prices, payment provider, and checkout integration.
- The original `login.html`, `support.html`, `store.html`, or `rules.html` pages.

The original uploads are preserved under `original-source/`. No service key, private credential, player count, opening date, unverified server version, extra game mode, punishment record, product price, or fake forum post has been added.

## Before deploying

1. **Back up the current website and database.** Compare the generated pages with any newer production files before replacing them.
2. **Inspect the production Supabase schema.** These migrations are additive and include preflight checks, but they cannot know whether similarly named tables or policies already exist in the live project.
3. **Expose the existing Supabase client.** After the site's current Supabase client is initialized, expose that exact object as:

   ```js
   window.PEGASUS_SUPABASE_CLIENT = existingSupabaseClient;
   ```

   Do not call `createClient()` again. Load the existing client bootstrap before `js/forum-supabase-adapter.js`, `js/staff-supabase-adapter.js`, `js/support-supabase-adapter.js`, `js/account.js`, and `js/pegasus-auth-bridge.js`. The `env.example` file is a deployment-variable checklist only; static HTML does not read `.env` files directly.
4. **Apply migrations only after schema review.** Apply `supabase/001_staff_system.sql` first, provision the known staff accounts using the existing Auth UUIDs, then apply `supabase/002_forums_system.sql`, `supabase/003_staff_announcements.sql`, and `supabase/004_support_tickets.sql`. Migrations 002, 003, and 004 depend on the staff tables and permission helpers from migration 001. Migration 004 creates the private support-ticket schema and reviewer functions; it does not change existing notifications or account tables.
5. **Provision the owner.** The staff migration seeds only `Makemenicer` (Owner) and `Raizukennn` (Developer). Link their pre-existing Auth user UUIDs; these UUIDs are not in the package and must not be guessed. Example for the owner:

   ```sql
   UPDATE public.staff_members
   SET auth_user_id = '<OWNER_AUTH_USER_UUID>'::uuid
   WHERE minecraft_username = 'Makemenicer';
   ```

   Link the Developer account only after verifying its actual Auth UUID. The Owner link is required before assigning other privileged permissions.
6. **Test RLS with separate test accounts.** Check anonymous read-only browsing, normal account posting/editing, own notifications, reviewer visibility, moderator actions, and owner-only staff management. Do this in staging before production.
7. **Deploy the HTML, `css/`, `js/`, and `supabase/` files together.** Keep paths/casing intact.

## Supabase integration points

### Shared client and session

The supplied homepage documents `window.PEGASUS_AUTH` and `window.PEGASUS_SOCIAL` as site-level contracts but does not include a working client bootstrap. `js/pegasus-auth-bridge.js` listens to the already-initialized Supabase Auth client and publishes the verified session as `window.PEGASUS_AUTH`. It does not create a client or act as a permission boundary.

The client must be exposed to the page as `window.PEGASUS_SUPABASE_CLIENT` by the existing bootstrap. No URL/key is embedded in these deliverables.

### Forum

`js/forum-supabase-adapter.js` exposes `window.PEGASUS_FORUM` and uses the existing client. `js/forums.js` implements the UI. Public visitors can read published discussions. Authenticated users with a forum profile can create threads/replies and react. Owners can edit/delete their own content. Staff moderators are authorized server-side for moderation actions. Official announcement status is restricted to administrators/leadership.

`supabase/002_forums_system.sql` creates the 14 requested categories and forum tables, RLS policies, notification triggers, username protection for staff names, count triggers, and permission-checked functions. Ordinary users receive column-level insert rights only; they cannot set pinned/locked/official flags or forge forum counters/timestamps directly.

The homepage, Forums page, and signed-in Account page merge private notifications from the existing `PEGASUS_SOCIAL` contract, the forum notification table, the staff notification service, and the support notification service. Forum reply/mention notifications, application-decision notifications, staff announcements, and support ticket updates are generated by database triggers or permission-checked RPCs. Migrations 003 and 004 add recipient-scoped reads and mark-read operations without replacing the existing social notification model. Existing friend/message and other social notification handling remains with the site's pre-existing `PEGASUS_SOCIAL` implementation; that adapter was not among the supplied source files.

### Staff and applications

`js/staff-supabase-adapter.js`, `js/staff.js`, and `js/staff-apply.js` use the staff migration. The first migration adds staff, applications, private reviewer notes, decisions, RLS, and application decision notifications. It deliberately creates a separate `staff_application_notifications` table rather than modifying an unknown existing notifications table.

The known staff profiles remain only `Makemenicer` and `Raizukennn`. The Co-Owner role is not included. Link actual Auth UUIDs before privileged functions can be used.

### Login and registration

`js/account.js` calls the **existing** Supabase Auth client's `signInWithPassword`, `signUp`, `resetPasswordForEmail`, `getSession`, and `signOut` methods. No second client is initialized. This implementation assumes the existing project supports email/password authentication; because the original `login.html` and Auth bootstrap were not supplied, verify that this matches the current provider before replacing a production login page. For OAuth/Discord-only deployments, wire the existing provider flow instead of enabling password login.

### Punishment lookup

`punishment.html` will call `window.PEGASUS_PUNISHMENTS.lookup(username)` or the explicitly configured `window.PEGASUS_CONFIG.punishmentEndpoint`. Without one, the page reports that lookup is unavailable and does not claim a search occurred. The original page's LiteBans route was referenced as `api/punishments.php`, but the PHP endpoint and its real response schema were not supplied; it is not assumed to exist in production.

### Support

`js/support-supabase-adapter.js` uses the existing `window.PEGASUS_SUPABASE_CLIENT`; it never creates a new client. `js/support.js` implements signed-in ticket submission, the user's private request history, a support-agent review queue, status/response updates, and loading/empty/error states. `supabase/004_support_tickets.sql` adds private ticket tables, RLS, support-agent permission checks, reviewer history, and recipient-only status notifications. These features are implemented in source but remain unavailable until migration 004 is applied to a schema-reviewed project and the existing Auth client is exposed. Direct browser updates to support tickets are revoked; reviewer writes go through the permission-checked RPC.

### Store and rules

The store includes the storefront, catalogue adapter, category/search filters, persistent browser cart, quantity limits, subtotal calculation, Minecraft username checkout form, and secure hosted-payment redirect validation. The supplied project still contains no official product catalogue, verified prices, terms, provider credentials, order API, or Minecraft delivery integration. Therefore the product list starts empty and checkout remains disabled until those services are configured. See `STORE-INTEGRATION.md` for the exact public catalogue format and server-side checkout contract. The rules page is marked as baseline draft guidance, not an assertion of the network's approved official rulebook. Replace it with the final approved policy text before launch.

## Security notes

- Do not place a Supabase service-role key in browser code.
- Do not authorize moderation, staff changes, application review, or private data access based on a JavaScript role flag; database RLS/functions are authoritative.
- Migrations are proposals, not deployed database changes. Do not run them until the production schema is reviewed.
- The forum migrations reserve the official staff Minecraft usernames so ordinary accounts cannot impersonate the two named staff profiles once migration 001 and account links are correctly provisioned.
- Public forum content and profile display names are public. Private forum, staff, and support notifications are recipient-only. Staff application notes, application decisions, and support reviewer history are reviewer-only.

## Known completion boundary

This bundle is a complete source package for the pages and features that can be implemented from the supplied HTML and the documented Supabase interfaces. It is **not a production deployment**. Without the existing project bootstrap, Auth provider details, live schema, production database, punishment endpoint, commerce provider, social adapter, or approved rules, those integrations cannot be truthfully marked connected or tested. See `DEPLOYMENT.md` and `TEST_REPORT.md` for these remaining prerequisites and the exact audit boundary.

## Frontend visual refresh (December 2026)

The visual refresh adds the shared dark charcoal / restrained crimson / muted gold design layer while retaining the existing markup, mascot, Supabase client boundary, and adapter contracts. The added styles load after the existing site styles so the original components remain available.

### Additional routes

| File | Purpose | Data boundary |
|---|---|---|
| `discord-rules.html` | Dedicated Discord policy page with category navigation, search, and expandable sections | Official Discord rule text and penalty values were not supplied; sections are explicitly marked pending approval. |
| `punishment-appeal.html` | Structured private punishment appeal form | Reuses `window.PEGASUS_SUPPORT.createTicket()` and submits as the existing `Other` issue type. |
| `player-report.html` | Structured private player-report form with evidence URL and incident timestamp | Reuses the existing support service and `Other` issue type; evidence is a link, not a file upload. |
| `ticket.html` | Private view of one support request and its current staff response | Loads the signed-in user's own tickets and matches the requested ID client-side; the current schema exposes a single staff response rather than a threaded conversation. |
| `leaderboards.html` | Public leaderboard layout with search and pagination | Uses the optional `window.PEGASUS_PUBLIC_STATS.getLeaderboard({ query, page, pageSize })` hook. No player rankings or scores are fabricated when no provider exists. |
| `player.html` | Public player profile layout | Uses the optional `window.PEGASUS_PUBLIC_STATS.getPlayerProfile(username)` hook. No biography, role, join date, or statistics are fabricated when no provider exists. |

### New frontend assets

- `css/pegasus-base.css` — shared base styles extracted from the supplied Rules page to style the new route pages without introducing a framework.
- `css/pegasus-design-system.css` — shared responsive design layer and components for the refreshed routes and existing pages.
- `js/pegasus-ui.js` — active navigation and lightweight presentation helpers.
- `js/rules-ui.js` and `js/discord-rules-ui.js` — client-side rule search/filtering.
- `js/intake-forms.js` — appeal/report form validation and submission through the existing support API.
- `js/support-ui.js` — maps the eight support entry cards to request types already accepted by the current form.
- `js/ticket-detail.js` — private read-only request detail view.
- `js/public-stats-ui.js` — optional public stats/profile adapter renderer.

The cookie notice's `rules.html#privacy` target is present, and the preference-reset control reopens the existing consent notice. The homepage and secondary pages share `pegasus.cookie-choice.v1`; the frontend migrates prior preference keys so returning visitors keep their saved choice. This frontend does not add analytics or advertising scripts.

### Data and policy notes

The supplied materials do not contain a full approved KitPvP penalty schedule, official Discord rulebook, or legal privacy policy. The Rules page therefore retains baseline community guidance and clearly identifies missing approved values rather than inventing ban lengths, mute durations, or legal commitments. The Discord Rules page is structured but marked as awaiting the official text. The Privacy section describes the cookie-consent behaviour in this source; it is not represented as a complete legal notice.

The current support schema supports text fields and one staff response. It does not provide file storage, multi-message ticket conversations, ticket attachments, or a live ticket-priority/assignment workflow. The new intake forms accordingly accept evidence links rather than file uploads, and the ticket detail page reflects only fields the existing adapter returns. No SQL migration, Supabase table, RLS policy, auth flow, or existing data query was changed as part of this visual refresh.

`window.PEGASUS_PUBLIC_STATS` is a new optional frontend integration point for verified public statistics. It is not a live service included in this source package. Supply an implementation of the methods above only when a trusted server-side stats source is available.

## Public player data

The public profile and leaderboard pages support an optional, read-only `window.PEGASUS_PUBLIC_STATS` provider. See [PUBLIC_STATS_ADAPTER.md](PUBLIC_STATS_ADAPTER.md). No sample ranking data is bundled.
