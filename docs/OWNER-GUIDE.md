# Owner's guide (plain language)

This is what changed on the website, what works today, and the short list of things only you can do next.

## What is live after the push

- A new look (warm obsidian, antique gold, crimson) matching the official brand palette. The **Christmas
  theme** is now **off by default** (no snow, lights or banner) to keep the site calm and premium; the whole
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
- **Pegasus Guard** page (the old "Pegasus Client"): the free download button still points at your
  `PegasusGuard-1.0.0-Setup.msi`, and the $150 Premium licence is listed with a clear "checkout not
  connected yet" note. The old link `/pegasus-client.html` forwards there automatically.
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

## What you need to do before selling anything new

1. **Set Hyper and Cage prices.** Open `js/store-config.js`, find `pet-hyper` and `pet-cage`, remove
   `pricePending: true` and add `priceMinor: <price in cents>` (for example `2500` = $25.00). Then rebuild,
   commit and push.
2. **Connect payments** before taking money online. Nothing is connected: the store cart is display-only.
   Pick a provider (for example GCash manual approval, PayMongo or Stripe) and follow `BRIDGE.md`. Keep
   secret keys on a server — never in `js/` files.
3. **Connect Supabase** (login, tickets, staff applications) by putting your project's **URL and anon key**
   into `js/supabase-config.js` (those two values are public; never put the service-role key there), and
   apply the SQL files in `supabase/` in order (001–005) in the Supabase SQL editor. `MIGRATIONS.md`
   explains it.
4. **Fill in the legal drafts** and have them reviewed. Look for `[brackets]` on `/terms`, `/privacy`,
   `/refunds`.
5. **Minecraft pets plugin** (`minecraft/pegasus-pets/`): this is source code only — it has **not** been
   compiled or tested. Ask a developer to run `gradle build`, check it on a test server, then drop the jar
   into your server's `plugins/` folder. See `PLUGIN.md`.
6. **Confirm your domain and HTTPS** are switched on in GitHub → repository Settings → Pages (custom domain
   `pegasusnetwork.net`). The website code cannot check this for you.

## Things to confirm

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
| Text of a page | `_scratch/build/` fragments/pages in the working workspace, then rebuild |
| Legal text | `fragments/terms.html`, `privacy.html`, `refunds.html`, `credits.html` in the build folder |
| Plugin settings | `minecraft/pegasus-pets/src/main/resources/config.yml` |

Every routine change, including how to roll back, is in `OPS.md`.
