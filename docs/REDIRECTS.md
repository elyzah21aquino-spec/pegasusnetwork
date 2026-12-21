# Redirects and clean URLs

GitHub Pages serves `x.html` for `/x`, `dir/x.html` for `/dir/x`, and serves `404.html` (with status 404 and
the URL preserved) for anything else. No server-side 301s are possible.

## Canonical routes (33 pages)

`/home` · `/store` · `/store/gold` · `/store/subscriptions` · `/store/pets` · `/store/bundles` ·
`/store/tags` · `/store/mystery-boxes` · `/punishments` · `/leaderboards` · `/leaderboards/punished` ·
`/leaderboards/staff` · `/guard` · `/client` · `/server/gamemodes` · `/rules` · `/staff` ·
`/staff-applications` · `/support` · `/support/appeal` · `/support/report` · `/faq` · `/login` · `/player` ·
`/ticket` · `/admin` · `/discord-rules` · `/terms` · `/privacy` · `/refunds` · `/credits` · `/404` (page
`404.html`, served for unknown URLs) · `/500` (`500.html`).

Sitemap (`sitemap.xml`) lists 28 indexable URLs: all of the above except `/login`, `/ticket`, `/admin`
(`noindex`) and the two error pages. `robots.txt` disallows `/admin`, `/ticket`, `/login` and points to the
sitemap.

## Static redirect stubs (meta refresh + `location.replace`)

| Old URL | Lands on | Query/hash |
| --- | --- | --- |
| `/`, `/index.html` | `/home` | preserved |
| `/pegasus-client.html` | `/guard` | preserved |
| `/gold-store.html` | `/store/gold` | preserved |
| `/subscriptions.html` | `/store/subscriptions` | preserved |
| `/gamemode.html`, `/gamemodes.html` | `/server/gamemodes` | preserved |
| `/punishment.html` | `/punishments` | preserved (`?player=` works) |
| `/punishment-appeal.html` | `/support/appeal` | preserved (prefill works) |
| `/player-report.html` | `/support/report` | preserved |
| `/staff-apply.html` | `/staff-applications` | preserved |
| `/register.html` | `/login?register=1` | — |
| `/support/tickets.html` | `/support` | preserved |

Each stub has `<meta name="robots" content="noindex">` and a canonical pointing at the target route. They are
not in the sitemap.

## Deep links restored by `404.html`

| Any URL matching | Restores to |
| --- | --- |
| `/punishments/player/<name>` (`[A-Za-z0-9_]{1,16}`) | `/punishments?player=<name>` |
| `/support/tickets/<id>` (`[A-Za-z0-9-]{4,64}`) | `/ticket?id=<id>` |
| `/store/<gold|subscriptions|pets|bundles|tags|mystery-boxes>/<product>` | `/store/<cat>?product=<lowercased product>` (opens that product's dialog) |

Anything else gets the branded 404 page ("This page wandered off.") with links back to Home, Store, Support
and the Punishment Center. Forums were removed: `/forums` and `/community` are deliberately 404.

## Script-side route updates

- Leaderboard tabs call `history.replaceState` to `/leaderboards/punished` or `/leaderboards/staff` and update
  `document.title`.
- Product detail dialogs add `?product=<id>` with `replaceState` and remove it on close.
- The new store lives at top-level `/store…` only; old `store.html` content was replaced by `/store`.

## Verified locally

`linkcheck.js` (stubs, canonicals, sitemap) and `probe.js` "redirects" block (15 URLs → expected path +
query; appeal redirect keeps prefilled username/type; product deep link opens the dialog) all pass.
Live redirect behaviour is verified after deployment (see final report).
