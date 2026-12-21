# Database (Supabase / Postgres)

No migration has been applied by this release. Everything below describes SQL that exists in `supabase/` and
how the site relates to it. **Never put a service-role key in the browser.**

## Existing migrations (untouched)

| File | Purpose | Status |
| --- | --- | --- |
| `001_staff_system.sql` | Staff roster, permissions, applications, decisions, notifications (schema `pegasus_staff_private`) | Existing; not modified |
| `002_forums_system.sql` | Forums tables/RPCs | Existing; data untouched; UI no longer shipped by the website |
| `003_staff_announcements.sql` | Staff notifications/announcements | Existing; not modified |
| `004_support_tickets.sql` | Support tickets, decisions, notifications (schema `pegasus_support_private`) | Existing; not modified |

## New: `005_store_delivery_pets.sql` (+ `_down.sql`)

Additive only. Preflight requires `public.staff_members` and `pegasus_staff_private.has_staff_permission(text)`
(from 001) and refuses to run if any 005 table already exists. No existing row, policy, function or table is
altered. Seeded rows: **none**.

| Table | Holds | RLS / grants |
| --- | --- | --- |
| `payment_events` | Raw provider events for idempotent reconciliation (`provider`, `provider_event_id` unique, `signature_verified`, `amount_minor`, `currency`, `payload`) | RLS on, **no grants** (server only) |
| `delivery_jobs` | Queue of rewards owed after verified payment (`order_ref`, `product_id`, `minecraft_username`, `quantity`, `status`, `attempts`) | RLS on, **no grants** (server only) |
| `store_promotions` | Real dated promotions (`kind` percent/fixed, `value`, `starts_at`, `ends_at`, `active`) | `SELECT` to anon/authenticated **only while active and inside the date window** |
| `store_promotion_products` | Which products a promotion applies to | `SELECT` only for live promotions |
| `pet_ownership` | Active + historical ownership of `hyper`, `cage`, `griffin` per Minecraft username (`source` purchase/admin_grant/migration, `revoked_at`) — partial unique index `(lower(username), pet_key) WHERE revoked_at IS NULL` | `SELECT` to authenticated only for `user_id = auth.uid()` or store manager |
| `pet_cooldowns` | Shared per-player cooldown (`last_activated_at`, `expires_at`, `last_pet`, `server_name`) keyed by username | RLS on, **no grants** |
| `pet_activation_log` | Append-only activation attempts (`outcome` activated/on_cooldown/not_owned/no_target/effect_missing) | RLS on, **no grants** |
| `mystery_box_inventory` | Box counts per player (`box_key`, `quantity >= 0`) | RLS on, **no grants** |
| `mystery_box_openings` | Append-only opening history | RLS on, **no grants** |
| `audit_log` | Append-only staff/store audit trail (`actor_user_id`, `action`, `entity`, `entity_id`, `detail`) | RLS on, **no grants** |
| `site_config` | Optional server-owned key/value config (`key`, `value jsonb`, `is_public`) | `SELECT` public rows to everyone; all rows to store manager |

Helper schema `pegasus_store_private`: `is_store_manager()` (SECURITY DEFINER; staff role or
`staff.manage` permission) and `touch_updated_at()`. Both revoked from PUBLIC.

### Why "server only" tables have RLS with no policies

Row Level Security with zero policies denies every row to `anon` and `authenticated`. Combined with
`REVOKE ALL ... FROM PUBLIC, anon, authenticated`, neither the public anon key nor a logged-in user can read
or write money, delivery, cooldown, inventory or audit data. Only the service role (server) or the database
owner can. This is the two-key rule:

1. **Key 1 — payment**: a delivery job is only created after a verified payment event (signature checked
   server-side).
2. **Key 2 — ownership/delivery**: only the server bridge (service role) can insert ownership/cooldowns or
   mark jobs delivered; the browser never can.

### Retired pets

The 14 retired pets (`pet-pegasus`, `pet-phoenix`, … listed in `PROGRESS.md`/store config) have no rows in
005 and are not referenced by the plugin. Any pre-existing ownership data elsewhere was not modified or
deleted.

### Not present anywhere

No Gold-balance table, no orders/transactions table, no user profile table beyond what 001–004 already
define. The website never displays a Gold balance (it says "Log in to view your balance" and stops there
until a backend exists). Do not invent one client-side.
