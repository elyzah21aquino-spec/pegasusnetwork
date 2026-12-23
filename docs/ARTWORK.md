# Artwork

Every image on the site is hand-authored vector SVG (or a raster export of our own SVG), with one exception: the
original anime-fantasy illustrations in `assets/home/` were created specifically for the PEGASUSPVP anime-inspired
redesign (homepage and `/server/gamemodes`). Nothing is hotlinked, downloaded from a third party, or generated from
copyrighted game assets.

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

## Anime-layer illustrations — `assets/home/`

Original anime-fantasy illustrations made for the PEGASUSPVP redesign (own artwork for this project; illustrative
only — no player numbers, stats or feature claims are painted into the art). Each ships as a full-size JPEG plus
a smaller width used by `srcset`:

| File | Dimensions | Used by |
| --- | --- | --- |
| `hero-keyart.jpg` / `hero-keyart-960.jpg` | 1792×1024 (960w variant) | Homepage hero background in `#hero` (preloaded with `imagesrcset`/`imagesizes`) |
| `kitpvp-duel.jpg` / `kitpvp-duel-560.jpg` | 900×1125 (560w) | Homepage KitPvP showcase (`#kitpvp`); `/server/gamemodes` hero figure (preloaded, gold-frame clip with parallax) |
| `world-landscape.jpg` / `world-landscape-860.jpg` | 1280×853 (860w) | Homepage server introduction frame (`#intro`); `/server/gamemodes` future-modes band background (`#upcoming`) |
| `community-pegasus.jpg` / `community-pegasus-960.jpg` | 1600×914 (960w) | Homepage community band background (`#community`), mirrored with CSS `scaleX(-1)` |

Load behaviour: the homepage hero art and the `/server/gamemodes` hero figure are preloaded with
`fetchpriority="high"`; every other use is lazy-loaded with explicit `width`/`height` (no layout shift).
Raw full-resolution masters stay outside the repository.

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

The redesigned store heroes reuse these SVGs decoratively in a card deck (gold packages, subscription tiers,
pets, bundles and the custom tag on their own pages; the store home mixes `bundle-adventurer`, `pet-griffin`
and `gold-65000`). The Mystery Box hero shows a dashed locked placeholder card instead of artwork. No new
artwork was added for the store redesign; the SVGs are lazy-loaded with explicit dimensions in the deck.

## Authoring rules followed

- `viewBox` + `role="img"`/`aria-hidden` set per context; no external references, fonts or scripts.
- Each product SVG uses the shared palette so cards look consistent in light/dark borders and on mobile.
- Raster icons and the OG image were rendered from the SVG sources with headless Chrome.

## Where the sources are

The build workspace (`_scratch/build/art/`) holds the helper scripts used to rasterise the SVG icons/OG image.
Only the resulting SVG/PNG/ICO files are committed in the repository.
