# PEGASUSPVP — Local Test & Audit Report

**Audit date:** 2026-12-14  
**Scope:** Current project source, including the continued frontend refinement.  
**Environment:** Node.js 22.16.0, Python HTML/CSS parsers, and headless Chromium. Chromium stalled during startup/zygote communication, so visual browser validation could not be completed.

## Local checks

| Check | Result | Evidence / boundary |
|---|---|---|
| Standalone JavaScript syntax | PASS | `node --check` passed for all 17 files in `js/`. |
| Inline JavaScript syntax | PASS | All inline scripts from the 16 HTML pages were extracted and checked with Node. |
| HTML document structure | PASS | All 16 pages have exactly one leading HTML5 doctype, one `<main>`, a title, and unique IDs. |
| Local resources | PASS | Local scripts, stylesheets, images, and favicons resolve within the project. |
| Navigation and fragments | PASS | All local page links and in-page anchors resolve, including `rules.html#privacy`. |
| CSS syntax | PASS | All 4 CSS files parsed with tinycss2 without syntax errors. |
| Homepage compatibility copy | PASS | `index.html` and `pegasuspvp-notifications-center.html` are byte-identical. |
| Cookie preference behavior | PASS (mocked locally) | Old preference keys migrate to `pegasus.cookie-choice.v1`; reset clears current/legacy keys; accept/reject store the unified values. |
| Public statistics UI | PASS (mocked locally) | Leaderboard rendering, first-place treatment, text-only content insertion, and rejection of a `javascript:` avatar URL were exercised. |
| Support adapter mock flow | PASS (previous local check) | Mocked create/list/permission/queue/update/notification calls worked; unauthenticated ticket submission was rejected before insert. |
| ZIP integrity | Pending final archive build | The final archive is created after this report is written. |
| Browser rendering | NOT VERIFIED | Chromium headless was attempted on Rules, profile, leaderboard, and intake pages but stalled during startup. No visual browser pass is claimed. |

## Source-level security review

- Migration 001 creates staff-related tables with RLS enabled. Private applications, reviewer notes, decision history, and permissions are not public-readable.
- Migration 002 creates forum tables with RLS enabled. Thread edits/deletes and moderation operations are routed through permission-checked RPCs; public browsing remains read-only.
- Migration 003 creates recipient-scoped staff announcements with RLS. Browser reads and read-state changes are scoped to the authenticated recipient through RPCs.
- Migration 004 creates support tickets, private reviewer decisions, and recipient-scoped notification tables with RLS. Direct browser updates/deletes to protected ticket/reviewer records are revoked; reviewer writes use a permission-checked RPC.
- No Supabase service-role key or private project credential is included in browser source.
- The frontend refresh did not alter SQL migrations, database schemas, RLS policies, existing data queries, or authentication architecture.

This is source inspection, not database execution. It does not prove the deployed project's policies or live data behavior.

## External deployment requirements

1. The existing Supabase bootstrap must initialize the current client and expose it as `window.PEGASUS_SUPABASE_CLIENT` before adapters run. The actual bootstrap and project credentials were not included in the source files available here.
2. Compare migrations 001–004 with the live schema before applying them. They have not been executed against the production project.
3. Confirm the existing Auth provider behavior. The account page uses Supabase email/password methods; a Discord/OAuth-only deployment needs its existing flow connected instead.
4. The existing `window.PEGASUS_SOCIAL` implementation is not included. Friends, direct messages, and social notifications still depend on that contract.
5. Punishment lookup requires the official LiteBans endpoint or a compatible `window.PEGASUS_PUNISHMENTS.lookup()` adapter.
6. Store release requires real product data, prices, and a checkout/payment provider.
7. The Rules page remains baseline draft guidance until PegasusPvP supplies approved official policy and penalty text. The Discord Rules page similarly awaits approved official text.
8. Owner and Developer staff rows must be linked to their actual Auth UUIDs before staff-only actions can be exercised. UUIDs are not guessed or embedded in the package.
9. Player profiles and leaderboards require the optional, read-only `window.PEGASUS_PUBLIC_STATS` provider described in `PUBLIC_STATS_ADAPTER.md`.

## Interpretation

The supplied frontend features are implemented as far as the available source and contracts allow. Static checks and mocked adapters do **not** prove that production authentication, database persistence, RLS behavior, payment processing, punishment lookups, public player statistics, or browser rendering work. Treat this as a deployment-ready source bundle with external integration prerequisites, not as a live-tested production deployment.
