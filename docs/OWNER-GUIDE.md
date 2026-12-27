# Owner's guide (plain language)

This is what is live on the website, what works today, and the short list of things only you can do next.
Last updated 2026-12-28 (after the Supabase CLI 3.8.0 flag check).

## What is live after the push

- A new look (warm obsidian, antique gold, crimson) matching the official brand palette. The **Christmas
  theme** is **off by default** (no snow, lights or banner) to keep the site calm and premium; the whole
  seasonal layer is still available. Want it on? Change `activeSeason` in `js/site-config.js` to
  `'christmas'` or `'auto'`. Want to peek without changing anything? Add `?season=christmas` or
  `?season=none` to any page address.
- A new top menu: Home, Store (6 categories), Server, Punishments, Support, Pegasus Guard and
  Pegasus Client (marked "Coming soon"). Forums are gone from every page.
- One store at `/store` with Gold, Subscriptions, Pets, Bundles, Custom Tags and Mystery Boxes. Prices are
  the ones from your catalogue; nothing was invented. Online checkout is **not connected yet**, so the cart
  says "Checkout not configured" instead of pretending to take payment.
- **Pets**: only Hyper, Cage and Griffin are for sale. Hyper and Cage show "Price pending" until you give a
  price. Griffin is $15.00. The 14 old pets are hidden from sale but their data was not deleted.
- **Pegasus Guard** is now a complete sales flow for the desktop app **PEGASUS GUARD** ($10 USD — One PC
  License, Windows 10/11 64-bit, developed by Rai):
  - `/guard` — the product page (features, price, how it works, FAQ).
  - `/guard/purchase` — creates an order for the buyer's Gmail address. **No payment is taken on the
    site.** Payments are verified by **manual approval** (you chose this): the buyer pays $10 USD by GCash,
    Maya or bank transfer, then contacts Support with the Order ID and payment reference (receipt number).
  - `/admin/guard` — your staff dashboard (not indexed by search engines): sign in with a Supabase Auth
    account flagged `app_metadata.guard_admin = true`, review orders, approve payments with the receipt
    reference, revoke a licence, reset a device, resend the licence e-mail. A browser success message is
    never trusted — only your approval on the server moves an order forward.
  - `/guard/license` — the buyer's order status page (payment status, server-controlled waiting period
    countdown, device reset request).
  - `/guard/download` — the protected download page: the buyer enters the purchase reference and Gmail
    address to unlock the installer, and only after the payment is verified.
  - `downloads/PegasusGuard-Update.json` — the release manifest the desktop app reads when the user clicks
    **Settings > Application updates > Check for updates**. It currently announces version 1.0.0. To announce
    a new version later: build and publish the new installer, then change `version` (and `notes`,
    `downloadUrl` if needed) in that file.
  - The old `/pegasus-client.html` address forwards to `/guard`.
- **Pegasus Client** page says "Coming soon" with no download and no price.
- **Punishment Center** keeps using your LiteBans data exactly as before, now with "Appeal" buttons that
  pre-fill the appeal form, and player links like `/punishments/player/Name` that forward to the right
  filtered list.
- **Hall of Fame** leaderboards moved to `/leaderboards`, `/leaderboards/punished` and
  `/leaderboards/staff`.
- **Legal pages** at `/terms`, `/privacy`, `/refunds` and `/credits`. They are **drafts** with a visible
  "Draft" banner because they contain `[brackets]` you must fill in and should be checked by a lawyer.
- Old page addresses (like `/gold-store.html`, `/punishment-appeal.html`) automatically forward to the new
  ones. Unknown addresses show a friendly 404 page.

### What is NOT switched on yet

The PEGASUS GUARD pages and dashboard are live, but the **licensing backend is not deployed** and
`js/supabase-config.js` is empty. So today: creating an order, signing in to `/admin/guard`, the licence
e-mail, unlocking the download and activating the app all show an honest "not connected yet" message — they
do not pretend to work. The desktop app itself (1.0.0) is built and tested: installer, shortcuts,
uninstaller and the in-app update check against `downloads/PegasusGuard-Update.json` work; only the
licensing server pieces wait for step 1 below.

## What you need to do to start selling PEGASUS GUARD

Full commands and the Edge Function contracts are in `PegasusGuard/supabase/README.md` (in the PegasusGuard
project folder). In order:

1. **Deploy the Guard backend (GUARD-03).** The Supabase CLI 3.8.0 is already downloaded on this PC at
   `%USERPROFILE%\.qoder\tmp\pg-tools\supabase\supabase.exe`. In a normal PowerShell window (not a
   redirection — the CLI asks you to confirm each remote change) run:

   ```powershell
   $env:Path = "$env:USERPROFILE\.qoder\tmp\pg-tools\supabase;$env:Path"
   supabase login
   cd <PegasusGuard project folder>
   powershell -ExecutionPolicy Bypass -File supabase\scripts\deploy-guard.ps1 -ProjectRef <your-project-ref>
   ```

   It links the project (the CLI asks for your database password), runs `supabase db push --remote`
   (creates only the `guard_*` tables/functions), sets the function secrets and deploys all 13 functions
   (server-side bundling, no Docker needed). It generates `GUARD_KEY_ENCRYPTION_KEY`, `GUARD_CRON_SECRET`,
   `GUARD_CUSTOMER_PEPPER` and `GUARD_IP_PEPPER` once and keeps them outside both repositories; the signing key
   is read from its separate file (`GUARD_SIGNING_PRIVATE_JWK`, key id `pg-2026-01`) and never printed. Then
   create your administrator by flagging your Supabase Auth user with `app_metadata.guard_admin = true` (SQL
   in the README) and paste the generated `scheduling.local.sql` into the SQL editor so
   `process-guard-delivery` runs every few minutes. The equivalent manual commands (`supabase link` →
   `supabase db push --remote` → `supabase secrets set ... --remote=<ref>` → `supabase functions deploy
   --remote=<ref> --use-api`) are in `PegasusGuard/supabase/README.md`. Afterwards, in the same PowerShell
   window, `supabase\scripts\verify-guard-live.ps1 -ProjectRef <ref> -AnonKey "<anon key>"` runs 15 harmless checks
   against the live backend (no order is created, no licence changed). **Never put the signing private key,
   the encryption key or the service-role key into any repository, `js/` file or the desktop app.**
2. **Connect the website to the backend.** Put your project's **URL and public anon key** into
   `js/supabase-config.js` (those two values are public; the service-role key never goes there), commit,
   push. The Guard pages and `/admin/guard` then start calling the real functions.
3. **Set up the licence e-mail.** In Supabase secrets set `GUARD_EMAIL_API_URL` (for example
   `https://api.resend.com/emails`), `GUARD_EMAIL_API_KEY` and `GUARD_EMAIL_FROM` (a verified sender on your
   domain). Without them licences are still issued after payment approval, but the e-mail stays queued until
   you resend it from the dashboard or set the secrets (the retry pass sends it later). E-mail credentials
   live only in Supabase secrets.
4. **Host the installer privately.** Follow "Publish the installer to private Storage" in
   `PegasusGuard/supabase/README.md`: create a **private** Storage bucket, upload
   `artifacts\installer\PegasusGuard-1.0.0-Setup.msi` from the PegasusGuard build output, and set
   `GUARD_INSTALLER_BUCKET` + `GUARD_INSTALLER_PATH`. `get-guard-download` then hands out a 10-minute signed
   link only to buyers whose payment is verified.
5. **Point the desktop app at the backend.** Edit `src/PegasusGuard.App/guard.client.json` in the
   PegasusGuard project: `apiBaseUrl` = `https://<project-ref>.supabase.co`, `supabaseAnonKey` = the public
   anon key (keep `updateManifestUrl` as it is), then rebuild the app and the installer with
   `installer\build-installer.ps1` and upload that MSI to the bucket. With `apiBaseUrl` empty the app
   honestly says "licensing server is not configured".
6. **Remove the old public installer (your decision).** `downloads/PegasusGuard-1.0.0-Setup.msi` in this
   repository is the **old** file, not the new installer. Once step 4 is done, tell me (or delete it
   yourself) so the only way to get the installer is the verified download flow.
7. **Code signing (recommended, needs a purchase).** The installer and `PegasusGuard.exe` are **not
   digitally signed** — Windows SmartScreen will show "Windows protected your PC". Buy an Authenticode
   code-signing certificate issued to `Rai` and follow "Code signing" in
   `PegasusGuard/installer/README.md` (sign the exe before building the MSI, then sign the MSI). Keep the
   certificate and its private key in the Windows certificate store / hardware token — never in a repository.
8. **Test one complete sale** before announcing it: create an order on `/guard/purchase` → pay by
   GCash/Maya/bank transfer → approve it on `/admin/guard` with the receipt reference → wait out the
   30-minute server waiting period (or let the scheduled job run) → receive the licence e-mail → unlock the
   installer on `/guard/download` → install → activate the licence in the app.

## What you need to do for the rest of the site

1. **Set Hyper and Cage prices.** Open `js/store-config.js`, find `pet-hyper` and `pet-cage`, remove
   `pricePending: true` and add `priceMinor: <price in cents>` (for example `2500` = $25.00). Then rebuild,
   commit and push.
2. **Connect store payments** before taking money online. Nothing is connected: the store cart is
   display-only. Pick a provider (for example GCash manual approval, PayMongo or Stripe) and follow
   `BRIDGE.md`. Keep secret keys on a server — never in `js/` files.
3. **Connect Supabase for login, tickets and staff applications** by putting your project's **URL and anon
   key** into `js/supabase-config.js` (the same two public values as step 2 above), and apply the SQL files
   in `supabase/` in order (001–005) in the Supabase SQL editor. `MIGRATIONS.md` explains it.
4. **Fill in the legal drafts** and have them reviewed. Look for `[brackets]` on `/terms`, `/privacy`,
   `/refunds`. The PEGASUS GUARD End-User Licence Agreement shown in the installer
   (`PegasusGuard/installer/License.rtf`) is also a plain-language draft — have it reviewed too.
5. **Minecraft pets plugin** (`minecraft/pegasus-pets/`): this is source code only — it has **not** been
   compiled or tested. Ask a developer to run `gradle build`, check it on a test server, then drop the jar
   into your server's `plugins/` folder. See `PLUGIN.md`.
6. **Confirm your domain and HTTPS** are switched on in GitHub → repository Settings → Pages (custom domain
   `pegasusnetwork.net`). The website code cannot check this for you.

## Things to confirm

- **Old public installer**: confirm `downloads/PegasusGuard-1.0.0-Setup.msi` can be removed once the new MSI
  is in private Storage (see step 6 above).
- **Code-signing certificate**: do you want to buy one for `Rai` (installer and exe are unsigned today)?
- **PEGASUS GUARD EULA**: `PegasusGuard/installer/License.rtf` is a draft for the $10 USD one-PC perpetual
  licence; review it before relying on it.
- **Pets cooldown**: the rules say 5 minutes. The plugin applies one 5-minute cooldown per player shared
  across all three pets. Tell your developer if you want it per pet instead.
- **Cage trap**: the plugin defaults (8-block radius, glass cage, 60 seconds) are placeholders chosen from
  the brief. Adjust in the plugin's `config.yml`.
- **Mystery Boxes** are shown as "not on sale". If you ever sell them, check the rules for your country
  about paid random items and publish the odds first.
- **Old retired pets**: players who owned the old pets are not touched; the new plugin does not know about
  them. Decide whether you want to honour them (manually grant with `/pets grant <player> <pet>`).

## Where things live

| I want to change… | File |
| --- | --- |
| Christmas on/off, dates, snow, lights, banner, promotions | `js/site-config.js` |
| Products, prices, which pets are on sale | `js/store-config.js` |
| PEGASUS GUARD pages (`/guard`, `/guard/purchase`, `/guard/license`, `/guard/download`, `/admin/guard`) | `guard.html`, `guard/*.html`, `admin/guard.html`, `css/guard.css`, `js/guard-*.js` |
| Backend URL + public anon key for the Guard pages and dashboard | `js/supabase-config.js` |
| Which PEGASUS GUARD version the app announces | `downloads/PegasusGuard-Update.json` |
| PEGASUS GUARD desktop app, installer source, EULA, build script | PegasusGuard project folder: `src/`, `installer/` (see `installer/README.md`) |
| PEGASUS GUARD licensing backend, secrets and deploy steps | PegasusGuard project folder: `supabase/` (see `supabase/README.md`) |
| Desktop app backend URL + public anon key | PegasusGuard project folder: `src/PegasusGuard.App/guard.client.json` |
| Text of a page | `_scratch/build/` fragments/pages in the working workspace, then rebuild |
| Legal text | `fragments/terms.html`, `privacy.html`, `refunds.html`, `credits.html` in the build folder |
| Plugin settings | `minecraft/pegasus-pets/src/main/resources/config.yml` |

Every routine change, including how to roll back, is in `OPS.md`.
