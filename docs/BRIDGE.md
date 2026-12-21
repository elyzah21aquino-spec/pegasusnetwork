# Website ↔ server bridge (NOT BUILT)

Nothing in this document exists as running code. It records the design constraints for when the owner
connects checkout and a Minecraft server, so no part of the site pretends it works today.

## Current state

- Website checkout: **not connected**. `js/store-config.js` has `checkoutUrl: ""`, `catalogueUrl: ""`,
  `paymentHosts: []`. The cart dialog shows "CHECKOUT NOT CONFIGURED" and a disabled button.
- Store delivery: nothing is delivered automatically. Buying is not possible.
- Pet ownership on the server: `minecraft/pegasus-pets` reads a local YAML file
  (`plugins/PegasusPets/ownership.yml`). Admins grant pets in game with `/pets grant <player> <pet>`.
- Database: `005_store_delivery_pets.sql` defines the tables a bridge would use but is not applied and
  nothing writes to them.

## Intended flow (when built)

1. **Order** — buyer logs in (Supabase Auth) and supplies their Minecraft username; the order references the
   product ids from `js/store-config.js` and a server-side price snapshot (never a price sent by the browser).
2. **Payment** — provider webhook/event is received by a server function (Supabase Edge Function or similar)
   and stored in `payment_events` with `signature_verified = true` only after signature verification. The
   unique `(provider, provider_event_id)` index makes replays idempotent. GCash manual approval would mean
   an admin marks the event verified — still server-side.
3. **Delivery jobs** — a verified event creates `delivery_jobs` rows (`order_ref`, `product_id`,
   `minecraft_username`). Nothing is delivered before this step succeeds.
4. **In-game claim** — the plugin (or a bridge process on the server) authenticates to Supabase with a
   **service-role key kept on the server only** (never in the website JS), claims a pending job, applies the
   reward, marks it delivered with `delivered_by`/`delivered_at` and writes `audit_log`.
5. **Pets** — delivery inserts a `pet_ownership` row (`source = 'purchase'`, `order_ref`); the plugin checks
   ownership (by Minecraft UUID/username mapping), enforces the 5-minute per-player cooldown using BOTH its
   own store and `pet_cooldowns` (two-key rule), and logs attempts to `pet_activation_log`.
6. **Cooldowns must be enforced server-side** so a modified client cannot bypass them; the website never
   displays or trusts cooldown state.

## Why it is not built now

- No payment provider is configured. No Supabase project URL/anon key is set for the site, and no service
  role is available to the development environment.
- Server plugin has no HTTP/Supabase client dependency and has not been compiled or staged.
- Building a fake "checkout success" path would violate the "never fake data / never trust the client" rule.

## Minimum owner inputs before building

- Payment provider choice and credentials (kept as secrets).
- Supabase project (applying 001–005) and a server-side function runtime.
- Server platform details (Paper version, whether a bridge process may run beside the server).
- Username → UUID verification policy (how to prove the buyer owns the Minecraft account).
- Decision on retired-pet ownership migration and Mystery Box odds/regulatory requirements.
