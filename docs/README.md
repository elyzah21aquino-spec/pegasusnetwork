# PEGASUSNETWORK website documentation

This folder documents the December 2026 redesign, store overhaul and server-integration work for
[pegasusnetwork.net](https://pegasusnetwork.net). The site is plain static HTML/CSS/JS deployed to GitHub Pages
by `.github/workflows/static.yml`; `docs/` and `minecraft/` are excluded from the deployed output.

## Read in this order

| Document | What it answers |
| --- | --- |
| [AUDIT.md](AUDIT.md) | What existed before the redesign and what was wrong or risky |
| [PLAN.md](PLAN.md) | What was built and how the work was split |
| [PROGRESS.md](PROGRESS.md) | Work-breakdown status (done / not tested / pending) |
| [OWNER-GUIDE.md](OWNER-GUIDE.md) | Plain-language guide for the site owner: what to change, what is still needed before selling |
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | Colours, type, spacing, components, seasons |
| [ARTWORK.md](ARTWORK.md) | Every hand-authored image and where it is used |
| [CREDITS.md](CREDITS.md) | Sources, fonts, libraries and attributions |
| [REDIRECTS.md](REDIRECTS.md) | Old URLs → new clean URLs, and how GitHub Pages 404s are handled |
| [API.md](API.md) | Existing PHP/Supabase touchpoints the site still uses |
| [DATABASE.md](DATABASE.md) | Supabase tables (001–005), RLS posture, what is unused |
| [MIGRATIONS.md](MIGRATIONS.md) | How to apply/roll back `005_store_delivery_pets.sql` |
| [BRIDGE.md](BRIDGE.md) | Website ↔ server delivery bridge: design notes, **not built** |
| [PLUGIN.md](PLUGIN.md) | `minecraft/pegasus-pets` source status (not compiled, not tested) |
| [PLAN-INTEGRATION.md](PLAN-INTEGRATION.md) | Owner-plan ("Plan") integration research: **not accessible** |
| [LITEBANS-INTEGRATION.md](LITEBANS-INTEGRATION.md) | How punishments data flows, what was protected, what was not touched |
| [SECURITY.md](SECURITY.md) | Secrets handling, client/server trust boundary, checks run |
| [COMPLIANCE.md](COMPLIANCE.md) | Legal drafts, data-protection notes, open compliance questions |
| [TESTING.md](TESTING.md) | The test harness, what was executed, what was not |
| [ENVIRONMENT.md](ENVIRONMENT.md) | Environment variables (names only) and hosting setup |
| [OPS.md](OPS.md) | Routine operations: deploy, refresh, rollback, incident notes |
| [CHANGELOG.md](CHANGELOG.md) | What changed in this release |

## Honest status in one paragraph

The website redesign, unified store, seasonal system, legal drafts, migration SQL, plugin source and test
harness are complete in the repository and verified locally with a static server and headless Chrome.
Checkout is **not** connected to any payment provider, Supabase is **not** configured for the live site
(`js/supabase-config.js` ships empty), the `pegasus-pets` plugin has **not** been compiled or run on a
server, migration `005` has **not** been applied to any database, and the "Plan" integration could not be
inspected because no access or documentation was provided. **PEGASUS GUARD** (the $10 USD one-PC desktop
app) has its website flow live — `/guard`, `/guard/purchase`, `/guard/license`, `/guard/download`, the staff
dashboard `/admin/guard` and the public update manifest `downloads/PegasusGuard-Update.json` — and its
Windows installer is built and tested (unsigned); its licensing backend is **not deployed yet**
(`js/supabase-config.js` ships empty), so order creation, admin sign-in, licence e-mail and installer
unlock stay in their honest "not configured" states until the owner completes the steps in
`OWNER-GUIDE.md`. Details are in each document.
