# Compliance notes

Nothing here is legal advice. The four legal pages are **drafts marked as drafts** on the page itself and
must be reviewed by the owner and a qualified professional before being relied on.

## Legal pages shipped

| Route | Source | Status |
| --- | --- | --- |
| `/terms` | `fragments/terms.html` | Draft 1 — placeholders in `[brackets]` for owner/legal review |
| `/privacy` | `fragments/privacy.html` | Draft 1 — describes what the site actually does today |
| `/refunds` | `fragments/refunds.html` | Draft 1 — states checkout is not connected and rules are intended approach |
| `/credits` | `fragments/credits.html` | Draft 1 — artwork/typefaces/services attribution |

Each page carries a visible "Draft — requires owner review" banner and "Last updated: 21 December 2026 ·
Version: draft 1". All four are linked from the footer on every page and included in the sitemap.

## What the drafts say (summary)

- **Terms**: who operates pegasusnetwork.net, acceptance, accounts, store (checkout not connected), Pegasus
  Guard licence, acceptable use, liability, changes, contact.
- **Privacy**: data controller placeholder, what is collected (account details when Supabase is connected;
  Minecraft username; support/ticket content; public punishment records without IPs), what is stored in the
  browser (cookie choice, snow/sound prefs, cart, season preview — all local, no tracking), third parties
  (GitHub Pages hosting, Supabase, Discord, status API), retention, rights, contact.
- **Refunds**: current state (no online checkout), virtual items policy intent, Pegasus Guard Premium,
  how to ask, chargebacks, statutory rights.
- **Credits**: original artwork, typefaces, services, data sources.

## Data-protection posture implemented

- No analytics, no trackers, no advertising pixels, no third-party embeds that load automatically (no
  Google Fonts request, no embedded Discord widget).
- Optional storage (snow/sound preferences) is only written after the visitor accepts the cookie banner;
  rejecting keeps the site fully functional without optional storage.
- Festival audio uses Web Audio synthesis — no audio downloads and muted by default.
- Punishment records published are public moderation records without IP addresses (existing LiteBans export).

## Open compliance items for the owner

1. Fill every `[bracketed]` placeholder (business name, address, contact e-mail, jurisdiction,
   governing law, consumer-rights references).
2. Have the drafts reviewed by a qualified professional in the owner's jurisdiction (including mandatory
   consumer rights for digital purchases).
3. Decide the final refund/chargeback approach before enabling checkout.
4. If Mystery Boxes are ever sold: verify local rules on paid randomized items and publish odds/config
   before enabling; the site currently sells none.
5. Confirm the Discord server's rules/privacy statements match `/discord-rules` and `/privacy`.
6. Business registration / tax disclosures for Pegasus Guard Premium sales (not handled by the website).
