# Artwork

Every image on the site is hand-authored vector SVG (or a raster export of our own SVG). Nothing is hotlinked,
downloaded from a third party, or generated from copyrighted game assets.

## Branding — `assets/branding/`

| File | Description | Used by |
| --- | --- | --- |
| `emblem.svg` | Pegasus-shield emblem (crimson shield, gold border and wing) | OG image source, error/legal accents, `credits.html` |
| `emblem-small.svg` | Simplified emblem for small sizes | Header brand, footer |
| `wordmark.svg` | `PEGASUS PVP` wordmark | Header / hero reference, OG image |
| `guard-mark.svg` | PEGASUS GUARD shield (gold wing on crimson) | `/guard` hero |
| `client-mark.svg` | Pegasus Client mark | `/client` |
| `favicon.svg` | Emblem-only favicon | `assets/favicon.svg`, manifest |

## Favicons & app icons — `assets/icons/`, root

- `favicon.ico` (root, multi-size) and `assets/favicon.svg`
- `assets/icons/favicon-16.png`, `favicon-32.png`, `favicon-48.png`
- `assets/icons/apple-touch-icon.png`
- `assets/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (referenced by `site.webmanifest`)

## Social share image

- `assets/og-image.png` — 1200×630, emblem + wordmark on the dark/gold theme; referenced as `og:image` and
  `twitter:image` on every indexable page.

## Store product illustrations — `assets/store/` (18 SVGs)

| Group | Files |
| --- | --- |
| Gold | `gold-1300.svg`, `gold-3000.svg`, `gold-7500.svg`, `gold-16000.svg`, `gold-35000.svg`, `gold-65000.svg`, `gold-100000.svg` |
| Bundles | `bundle-starter.svg`, `bundle-adventurer.svg`, `bundle-champion.svg`, `bundle-overlord.svg` |
| Subscriptions | `subscription-tier-1.svg`, `subscription-tier-2.svg`, `subscription-tier-3.svg` |
| Custom Tag | `custom-tag.svg` |
| Pets (on sale) | `pet-hyper.svg`, `pet-cage.svg`, `pet-griffin.svg` |

Retired pets and the Mystery Box have **no** artwork and no card on the storefront (Mystery Box page shows an
honest "not on sale" state without a product illustration).

## Authoring rules followed

- `viewBox` + `role="img"`/`aria-hidden` set per context; no external references, fonts or scripts.
- Each product SVG uses the shared palette so cards look consistent in light/dark borders and on mobile.
- Raster icons and the OG image were rendered from the SVG sources with headless Chrome.

## Where the sources are

The build workspace (`_scratch/build/art/`) holds the helper scripts used to rasterise the SVG icons/OG image.
Only the resulting SVG/PNG/ICO files are committed in the repository.
