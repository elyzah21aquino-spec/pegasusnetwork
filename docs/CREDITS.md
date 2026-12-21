# Credits & attribution

The public-facing page is `/credits` (`credits.html`), marked as a draft for owner review. This file is the
internal companion.

## Original artwork (this project)

All PegasusPvP / PEGASUSNETWORK visual assets — the Pegasus emblem and shield, wordmark, PEGASUS GUARD mark,
Pegasus Client mark, favicons/app icons, OG share image, and all 18 store product illustrations — were
hand-authored as SVG for this website. No third-party illustrations, icon fonts or stock images are used.

## Typefaces

Heritage serif display styling and Inter are referenced through CSS font stacks with system fallbacks
(`ui-serif`, `Georgia`, `Inter`, `ui-sans-serif`, `Arial`). No web font files are self-hosted or fetched.

## Code

- Site JavaScript and CSS are original or carried over from the previous PegasusNetwork site.
- Microsoft .NET / WiX toolset (upstream) is used by PEGASUS GUARD, which is distributed from this site as a
  prebuilt MSI (`downloads/PegasusGuard-1.0.0-Setup.msi`). Its own licence and third-party notices live with
  the application.

## External services referenced by links only

- Discord invite `https://discord.gg/eZhw6eMF7N`
- Server status APIs used by the live status card (e.g. mcsrvstat.us)
- GitHub Pages hosting, LiteBans (server plugin, out of scope)

## Data

- Punishment records: public LiteBans export (`data/punishments.json`), refreshed by the deployment workflow.
  No rows are edited or invented by the website.

## Review checklist for the owner

- [ ] Confirm every name/role on `/staff` and the Discord invite link are current.
- [ ] Replace `[bracket]` placeholders in the legal pages and have them reviewed.
- [ ] Confirm the credits wording matches your business name and jurisdiction.
