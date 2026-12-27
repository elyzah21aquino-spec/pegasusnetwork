# Operations

## Routine changes

| Task | Where to edit | Then |
| --- | --- | --- |
| Turn the Christmas theme on/off or change its window | `js/site-config.js` → `activeSeason`, `seasons.christmas.startDate/endDate`, `snow/lights/audio/banner` | build + commit + push |
| Preview a season without changing config | add `?season=christmas` or `?season=none` to any page URL | — (does not persist) |
| Add a real promotion | `js/site-config.js` → `promotions: [{ id, title, badge, discountPercent, startAt, endAt, active: true, products: [...] }]` | Only real, dated promotions; with `[]` no discount is shown anywhere |
| Change a price | `js/store-config.js` (`priceMinor` in minor units, e.g. 1500 = $15.00) | Unit test forbids any product being both pending and priced |
| Set Hyper/Cage price | `js/store-config.js` (remove `pricePending`, set `priceMinor`) | Update `/store/pets` copy/FAQ if wording mentions pending |
| Add a Gold pack / bundle / subscription | `js/store-config.js` + art in `assets/store/` if new illustration | Re-run linkcheck/unit/probe |
| Update legal text | Source fragments (`terms`, `privacy`, `refunds`, `credits`) | Remove "Draft" banner only after review |
| Staff roster | Existing Supabase/admin dashboard once Supabase is configured | — |
| Announce a new PEGASUS GUARD version | `downloads/PegasusGuard-Update.json` → `version`, `notes` (and `downloadUrl` if it moves) | Build and upload the new MSI first (PegasusGuard project: `installer/README.md`, `supabase/README.md`), then commit + push; the app's *Check for updates* reads the manifest over HTTPS |
| Approve a PEGASUS GUARD payment, resend a licence e-mail, revoke a licence, reset a device | `/admin/guard` (needs the deployed backend and an admin account with `app_metadata.guard_admin = true`) | Payment verified → licence issued after the server-controlled 30-minute waiting period → e-mail sent by the scheduled delivery job |

## Deploying

Push to `main` (or run the workflow manually). GitHub Actions exports LiteBans data (read-only, non-blocking)
and publishes the rsync'd site. Cron refreshes the exported `data/punishments.json` every 10 minutes.

## Lightspeed rollback

- Site: `git revert <commit>` and push (or re-run the previous successful workflow's commit).
- PEGASUS GUARD release manifest: `git revert <commit>` and push (the app's *Check for updates* then sees
  the previous announced version). Backend, installer hosting and secrets live in the PegasusGuard project
  (`supabase/README.md`, `installer/README.md`).
- SQL 005: `supabase/005_store_delivery_pets_down.sql` (deletes only 005 tables).
- Plugin: remove the jar from `plugins/` (its YAML stores stay in `plugins/PegasusPets/`).

## Monitoring / verification after deploy

1. Actions run is green; "Export punishments from LiteBans" step log shows counts or is skipped cleanly.
2. `https://pegasusnetwork.net/home`, `/store`, `/store/gold`, `/punishments`, `/leaderboards/staff`,
   `/guard`, `/terms` return 200.
3. `https://pegasusnetwork.net/data/punishments.json` returns fresh `generated_at`.
4. Unknown URL (`/forums`) shows the branded Page Not Found page with HTTP 404.
5. Old URLs (`/pegasus-client.html`, `/gold-store.html`) land on the new routes.
6. `https://pegasusnetwork.net/downloads/PegasusGuard-Update.json` returns 200 `application/json` with the
   `version` you meant to announce.

## Known operational notes

- GitHub Pages cannot do server-side redirects; stubs + 404 handler cover old URLs.
- The site cannot verify DNS/SSL in code; confirm custom domain + HTTPS enforcement in GitHub Pages settings.
- LiteBans export failing (`continue-on-error`) leaves the last published data file in place; it does not
  block deployment.
