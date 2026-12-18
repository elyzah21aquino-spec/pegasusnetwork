# Changes made

## Site-wide

- Preserved the supplied PegasusPvP homepage shell, mascot/logo assets, primary layout, network branding, server IP, journal/news area, footer, cookie controls, and community inbox structure.
- Added a consistent crimson/charcoal/silver visual layer in `css/site-overhaul.css` while preserving the original page-specific styling.
- Updated the main navigation to point to real pages: Home, Games, Punishment, Forums, Rules & Policies, Support, Store, and Staff.
- Added shared search/copy-IP/cookie interactions for secondary pages.
- Replaced leftover cookie preference links pointing to unrelated sites with the local PegasusPvP privacy section.
- Added a forum activity widget to the homepage and integrated forum notifications with the existing notification feed. Existing social notifications continue to use the existing social adapter.

## Forums

- Added `forums.html` with category navigation for all 14 requested sections, search, newest/oldest/most-active sorting, paging, thread detail, replies, likes, owner edit/delete, moderator pin/lock, and administrator-only official marking.
- Added `js/forums.js` for the forum interface and `js/forum-supabase-adapter.js` to use the existing Supabase client.
- Added `supabase/002_forums_system.sql` with an additive data model, category seed data, RLS, server-side authorization functions, reply/mention notification triggers, reaction/reply counts, moderation audit records, and protected staff usernames.
- Restricted direct inserts to user-editable columns so an ordinary account cannot set moderation flags, counters, or timestamps.

## Existing pages and account flows

- Updated `gamemodes.html` to identify only PegasusPvP as the confirmed mode and keep its in-development state visible. No unverified player count, server version, additional mode, maps, kits, or launch date are claimed.
- Updated `punishment.html` to require a real adapter or explicitly configured endpoint; it does not claim success when no backend is configured.
- Carried forward the staff/recruitment page and staff migration from the earlier staff-system work. Confirmed profiles remain Owner `Makemenicer` and Developer `Raizukennn`; no Co-Owner is present.
- Added `rules.html`, `support.html`, `store.html`, and `login.html` because those files were not included in the supplied source set. The rules are labelled a draft, support uses a new adapter over the existing client and migration 004, the store does not fabricate a catalogue or checkout, and account access uses the existing client only.
- Added `js/pegasus-auth-bridge.js` to publish the current Supabase Auth session without initializing a replacement client.

## Preservation and evidence

- Added `original-source/` with copies of the originally supplied homepage, Games, Punishment, Staff, and staff brief for comparison/rollback.
- Did not claim live database connectivity, real-time server status, player counts, successful punishment lookups, store purchases, or sent support tickets where no corresponding backend configuration was supplied.

## Final integration pass

- Added `supabase/003_staff_announcements.sql`: private per-recipient staff announcements, unified staff notification reads, mark-one/mark-all RPCs, and a server-authorized publisher.
- Added staff announcement publishing to the restricted staff management panel; only accounts with server-confirmed `staff.manage` permission see it, and the database RPC enforces the same permission.
- Updated the homepage notification feed to use the unified staff feed while retaining backward compatibility with the application-only RPC.
- Added a private notification feed and read/mark-all controls to the signed-in Account page. It merges the existing social contract, forum notifications, and staff notifications without creating a second notification data model.
- Added auth-change handling to refresh the Account page when the existing authentication session changes.

## Support and notification completion

- Added `js/support-supabase-adapter.js`, reusing the current Supabase client only; it does not initialize a second client or include privileged keys.
- Added `supabase/004_support_tickets.sql` with private support requests, server-side reviewer permissions, private reviewer history, and per-recipient update notifications.
- Updated `support.html` and `js/support.js` with ticket submission, a signed-in user's own request list, a reviewer queue, status filters, private responses, and clear error/empty/loading states.
- Added support notifications to the existing homepage, Forums, and Account feeds with individual and bulk read actions.
- The migration is additive and has not been executed against the live project; production schema review and Auth client configuration remain prerequisites.

- Added a private notification feed directly to `forums.html`, merging current-user forum, staff, support, and existing social alerts with per-item and bulk mark-as-read controls. The feed uses the same notification services/RPCs as the homepage and Account page.

## Visual refresh and new public pages

- Added `css/pegasus-design-system.css` and `css/pegasus-base.css` to unify the visual language across existing and new pages: charcoal surfaces, restrained crimson accents, muted gold details, refined typography, consistent forms, responsive layouts, and reduced-motion support.
- Updated existing routes to load the shared presentation layer and use consistent active navigation. Added a Leaderboards route to the shared navigation.
- Rebuilt the Rules page layout with category navigation, client-side search, expandable rule explanations, and working report/appeal/Discord Rules routes. Restored the `#privacy` section referenced by the existing cookie notice and added a control to reopen the current preference prompt.
- Added `discord-rules.html` with search, category anchors, and expandable sections. It clearly states that the official Discord policy and penalty schedule have not been supplied.
- Added `punishment-appeal.html` and `player-report.html` forms based on the supplied screenshots. Both reuse the existing support API and the schema's existing `Other` request type; evidence is submitted as a URL, not a file upload.
- Added `ticket.html` to display a signed-in user's own request and its single stored staff response using the existing support adapter.
- Added `leaderboards.html` and `player.html` with explicit unavailable states and an optional `window.PEGASUS_PUBLIC_STATS` rendering hook. No fake player records, positions, scores, join dates, or biographies are shown.
- Added `js/pegasus-ui.js`, `js/rules-ui.js`, `js/discord-rules-ui.js`, `js/intake-forms.js`, `js/ticket-detail.js`, and `js/public-stats-ui.js`.
- Preserved Supabase initialization, authentication, existing queries, API contracts, database schemas, and RLS policies. No SQL migration was changed or applied for this frontend refresh.


## Continued frontend completion

- Normalized all HTML pages to a single leading HTML5 doctype, removing repeated declarations introduced during iterative updates.
- Unified cookie-consent state across the homepage and secondary pages using `pegasus.cookie-choice.v1`; previous keys are migrated so returning visitors keep their saved choice. The Rules privacy section's reset button clears current and legacy choices before reopening the banner.
- Hardened the optional public statistics UI against stale overlapping requests, malformed pagination, invalid dates, invalid usernames, and non-HTTPS avatar URLs.
- Added distinct first/second/third ranking treatments and avatar fallbacks without introducing sample leaderboard rows.
- Documented the exact `window.PEGASUS_PUBLIC_STATS` frontend contract and privacy requirements in `PUBLIC_STATS_ADAPTER.md`.

## Login/register fix, clean URLs, Search removed, visual upgrade
- **Supabase client:** new `js/supabase-config.js` (paste Project URL + public anon key) and `js/supabase-client.js`, which create the single client and expose `window.PEGASUS_SUPABASE_CLIENT`. Loaded in `<head>` before the adapters on every page except the punishment/LiteBans pages.
- Search removed from the navigation (homepage inline script and shared `site-core.js` handler left safe). The punishment lookup form is untouched.
- Clean URLs: `gamemodes.html` is now `gamemode.html` and links drop `.html` (`/gamemode`, `/forums`, `/login`...). `gamemodes.html` remains as a redirect so old links keep working. GitHub Pages serves `/name` for `name.html` automatically.
- `css/pegasus-design-system.css`: new glass nav, glow panels, animated hero/buttons (respects reduced-motion).
- Not touched: `punishment.html`, `punishment-appeal.html`, `js/punishments-static.js`, `scripts/export-punishments.js`, `.github/workflows/static.yml`.

## Storefront completion pass

- Rebuilt `store.html` as a responsive premium store with a verified-catalogue state, featured products, category filters, search, product feature/terms display, and accessible cart/checkout dialogs.
- Added `js/store-config.js` and `js/store.js` for public catalogue loading, product validation, persistent cart storage, quantity limits, subtotal calculations, Minecraft username validation, and hosted checkout hand-off.
- Added `css/store.css` for the responsive storefront and modal experience.
- Added `STORE-INTEGRATION.md` documenting the catalogue payload, checkout request/response, trusted payment-host allowlist, webhook verification, idempotent delivery, and GitHub Pages constraints.
- Kept the catalogue empty and checkout disabled because the supplied bundle has no verified products/prices/provider/order API. No fake products, payment confirmation, order records, or delivery commands were added.
- Did not change the existing Supabase client/migrations, database schema/data, `.github/workflows/static.yml`, or any protected `/services` paths.


## MMORPG redesign implementation pass (2026-12-19)

- Replaced the primary navigation's Forums entry with a single Rules entry while retaining the existing forum route and database implementation for compatibility.
- Renamed the homepage Network Journal heading to NEWS FEED and updated its introduction.
- Replaced the homepage's community platform shortcut grid with the official Discord invitation only; no other social platform links are added.
- Updated the game directory to feature KitPvP as the only current gamemode and added clearly labelled Coming Soon presentation cards for future modes.
- Populated the central store configuration with the Gold packages, bundles, subscriptions, custom tag, and pet products and prices specified in the supplied redesign brief. Product original prices, discounts, and stock counters are not fabricated; the existing checkout remains unavailable until a verified provider and backend are configured. Mystery Box remains inactive until secure server-side reward selection exists.
- Changed the existing read-only punishment page polling interval from 30 seconds to 5 seconds. Live operation still depends on the configured LiteBans-compatible endpoint.
- Adjusted navigation grid columns to match the revised eight-item primary navigation.
