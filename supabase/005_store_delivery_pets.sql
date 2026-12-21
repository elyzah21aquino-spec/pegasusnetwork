-- PEGASUSPVP store delivery, pets and audit layer (005).
-- Additive only: no existing table, row, policy or function is modified or deleted.
-- Requires 001_staff_system.sql (staff role checks). Run in the Supabase SQL Editor as a database owner.
-- Rollback: supabase/005_store_delivery_pets_down.sql
--
-- Nothing here is live yet: the website checkout is not connected, no payment provider is configured,
-- the Minecraft plugin has no server-to-database bridge, and this migration seeds no rows.
-- Tables holding money, ownership, cooldowns or personal data have RLS enabled and NO browser grants;
-- only the service-role server bridge (future) or the database owner can read or write them.

DO $$
BEGIN
  IF to_regclass('public.staff_members') IS NULL
     OR to_regprocedure('pegasus_staff_private.has_staff_permission(text)') IS NULL THEN
    RAISE EXCEPTION 'Run supabase/001_staff_system.sql before installing the store delivery migration.';
  END IF;
  IF to_regclass('public.payment_events') IS NOT NULL
     OR to_regclass('public.delivery_jobs') IS NOT NULL
     OR to_regclass('public.store_promotions') IS NOT NULL
     OR to_regclass('public.pet_ownership') IS NOT NULL
     OR to_regclass('public.audit_log') IS NOT NULL
     OR to_regclass('public.site_config') IS NOT NULL THEN
    RAISE EXCEPTION 'A 005 store delivery table already exists. Compare its schema before applying this migration; no existing table was changed.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS pegasus_store_private;
REVOKE ALL ON SCHEMA pegasus_store_private FROM PUBLIC;
GRANT USAGE ON SCHEMA pegasus_store_private TO authenticated;

CREATE OR REPLACE FUNCTION pegasus_store_private.is_store_manager()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    pegasus_staff_private.has_staff_permission('staff.manage')
    OR EXISTS (
      SELECT 1 FROM public.staff_members sm
      WHERE sm.auth_user_id = auth.uid() AND sm.is_active
        AND sm.role IN ('owner','developer','manager','administrator')
    )
  );
$$;
REVOKE ALL ON FUNCTION pegasus_store_private.is_store_manager() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pegasus_store_private.is_store_manager() TO authenticated;

CREATE OR REPLACE FUNCTION pegasus_store_private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_store_private.touch_updated_at() FROM PUBLIC;

/* ---------- 1. Money: payment events and delivery queue (server-side only) ---------- */

CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('gcash_manual','paymongo','stripe','other')),
  provider_event_id text CHECK (char_length(provider_event_id) <= 200),
  event_type text NOT NULL CHECK (char_length(event_type) BETWEEN 2 AND 80),
  order_ref text CHECK (char_length(order_ref) <= 120),
  amount_minor integer CHECK (amount_minor IS NULL OR amount_minor >= 0),
  currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  signature_verified boolean NOT NULL DEFAULT false,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payment_events_provider_event_idx
  ON public.payment_events(provider, provider_event_id) WHERE provider_event_id IS NOT NULL;
CREATE INDEX payment_events_order_idx ON public.payment_events(order_ref) WHERE order_ref IS NOT NULL;

CREATE TABLE public.delivery_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref text NOT NULL CHECK (char_length(order_ref) BETWEEN 3 AND 120),
  payment_event_id uuid REFERENCES public.payment_events(id) ON DELETE SET NULL,
  product_id text NOT NULL CHECK (char_length(product_id) BETWEEN 2 AND 80),
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','delivered','failed','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 1000),
  delivered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_jobs_status_idx ON public.delivery_jobs(status, created_at);
CREATE INDEX delivery_jobs_order_idx ON public.delivery_jobs(order_ref);
CREATE UNIQUE INDEX delivery_jobs_order_product_idx ON public.delivery_jobs(order_ref, product_id, minecraft_username);
CREATE TRIGGER delivery_jobs_touch_updated_at BEFORE UPDATE ON public.delivery_jobs
  FOR EACH ROW EXECUTE FUNCTION pegasus_store_private.touch_updated_at();

/* ---------- 2. Promotions: real, dated discounts only (no seeded rows) ---------- */

CREATE TABLE public.store_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  kind text NOT NULL CHECK (kind IN ('percent','fixed')),
  value integer NOT NULL CHECK (value > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK ((kind = 'percent' AND value BETWEEN 1 AND 90) OR kind = 'fixed')
);
CREATE TRIGGER store_promotions_touch_updated_at BEFORE UPDATE ON public.store_promotions
  FOR EACH ROW EXECUTE FUNCTION pegasus_store_private.touch_updated_at();

CREATE TABLE public.store_promotion_products (
  promotion_id uuid NOT NULL REFERENCES public.store_promotions(id) ON DELETE CASCADE,
  product_id text NOT NULL CHECK (char_length(product_id) BETWEEN 2 AND 80),
  PRIMARY KEY (promotion_id, product_id)
);

/* ---------- 3. Pets: ownership, shared cooldown and activation log (server-side only) ---------- */

CREATE TABLE public.pet_ownership (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  pet_key text NOT NULL CHECK (pet_key IN ('hyper','cage','griffin')),
  source text NOT NULL DEFAULT 'purchase' CHECK (source IN ('purchase','admin_grant','migration')),
  order_ref text CHECK (order_ref IS NULL OR char_length(order_ref) <= 120),
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revoke_reason text CHECK (revoke_reason IS NULL OR char_length(revoke_reason) <= 300)
);
-- One active ownership row per player and pet; revoked rows are kept as history.
CREATE UNIQUE INDEX pet_ownership_active_idx
  ON public.pet_ownership(lower(minecraft_username), pet_key) WHERE revoked_at IS NULL;
CREATE INDEX pet_ownership_user_idx ON public.pet_ownership(user_id) WHERE user_id IS NOT NULL;

-- Shared per-player cooldown across pets (5 minutes = 300 seconds). Tick unit is kept as timestamptz,
-- so a plugin clock-skew policy is decided by the server bridge, not by this table.
CREATE TABLE public.pet_cooldowns (
  minecraft_username text PRIMARY KEY CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  last_activated_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  last_pet text CHECK (last_pet IN ('hyper','cage','griffin')),
  server_name text CHECK (server_name IS NULL OR char_length(server_name) <= 80),
  CHECK (expires_at >= last_activated_at)
);

CREATE TABLE public.pet_activation_log (
  id bigserial PRIMARY KEY,
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  pet_key text NOT NULL CHECK (pet_key IN ('hyper','cage','griffin')),
  outcome text NOT NULL CHECK (outcome IN ('activated','on_cooldown','not_owned','no_target','effect_missing')),
  source text NOT NULL DEFAULT 'plugin' CHECK (source IN ('plugin')),
  activated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pet_activation_log_player_idx ON public.pet_activation_log(lower(minecraft_username), activated_at DESC);

/* ---------- 4. Mystery boxes: inventory and openings (not on sale; no seeded rows) ---------- */

CREATE TABLE public.mystery_box_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  box_key text NOT NULL CHECK (box_key ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (minecraft_username, box_key)
);
CREATE TRIGGER mystery_box_inventory_touch_updated_at BEFORE UPDATE ON public.mystery_box_inventory
  FOR EACH ROW EXECUTE FUNCTION pegasus_store_private.touch_updated_at();

CREATE TABLE public.mystery_box_openings (
  id bigserial PRIMARY KEY,
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  box_key text NOT NULL CHECK (box_key ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  reward text NOT NULL CHECK (char_length(reward) BETWEEN 2 AND 120),
  reward_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  opened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mystery_box_openings_player_idx ON public.mystery_box_openings(lower(minecraft_username), opened_at DESC);

/* ---------- 5. Audit log and site config (server-side only) ---------- */

CREATE TABLE public.audit_log (
  id bigserial PRIMARY KEY,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_label text CHECK (actor_label IS NULL OR char_length(actor_label) <= 80),
  action text NOT NULL CHECK (char_length(action) BETWEEN 2 AND 80),
  entity text CHECK (entity IS NULL OR char_length(entity) <= 80),
  entity_id text CHECK (entity_id IS NULL OR char_length(entity_id) <= 120),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON public.audit_log(created_at DESC);

CREATE TABLE public.site_config (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9][a-z0-9._-]{1,60}$'),
  value jsonb NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER site_config_touch_updated_at BEFORE UPDATE ON public.site_config
  FOR EACH ROW EXECUTE FUNCTION pegasus_store_private.touch_updated_at();

/* ---------- 6. Row level security ---------- */

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_promotion_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_ownership ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_cooldowns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_activation_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mystery_box_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mystery_box_openings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;

-- Deny everything to browser roles first; only the narrow grants below reopen anything.
REVOKE ALL ON public.payment_events, public.delivery_jobs, public.store_promotions, public.store_promotion_products,
  public.pet_ownership, public.pet_cooldowns, public.pet_activation_log, public.mystery_box_inventory,
  public.mystery_box_openings, public.audit_log, public.site_config FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.pet_activation_log_id_seq, public.mystery_box_openings_id_seq, public.audit_log_id_seq FROM PUBLIC, anon, authenticated;

-- Public catalogue data: only promotions that are active and inside their real date window are readable.
GRANT SELECT ON public.store_promotions, public.store_promotion_products TO anon, authenticated;
CREATE POLICY store_promotions_read_live
  ON public.store_promotions FOR SELECT TO anon, authenticated
  USING (active = true AND now() >= starts_at AND now() < ends_at);
CREATE POLICY store_promotion_products_read_live
  ON public.store_promotion_products FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.store_promotions sp
    WHERE sp.id = store_promotion_products.promotion_id AND sp.active = true AND now() >= sp.starts_at AND now() < sp.ends_at
  ));

-- Signed-in players may read their own linked pet ownership rows and public site config keys.
GRANT SELECT ON public.pet_ownership TO authenticated;
CREATE POLICY pet_ownership_read_own
  ON public.pet_ownership FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR pegasus_store_private.is_store_manager());

GRANT SELECT ON public.site_config TO anon, authenticated;
CREATE POLICY site_config_read_public
  ON public.site_config FOR SELECT TO anon, authenticated
  USING (is_public = true);
CREATE POLICY site_config_read_manager
  ON public.site_config FOR SELECT TO authenticated
  USING (pegasus_store_private.is_store_manager());

-- payment_events, delivery_jobs, pet_cooldowns, pet_activation_log, mystery_box_inventory,
-- mystery_box_openings and audit_log intentionally have RLS enabled with no policies and no grants:
-- only the service-role server bridge (not yet built) or the database owner can touch them.

COMMENT ON TABLE public.payment_events IS 'Raw payment-provider events for idempotent reconciliation. Server-side only (RLS, no browser grants).';
COMMENT ON TABLE public.delivery_jobs IS 'Queue of rewards owed to players after a verified payment. Server-side only.';
COMMENT ON TABLE public.store_promotions IS 'Real, dated promotions. Empty until an owner creates one; the storefront only shows promotions from its own config.';
COMMENT ON TABLE public.pet_ownership IS 'Active and historical pet ownership for hyper/cage/griffin. Retired pets are not stored here.';
COMMENT ON TABLE public.pet_cooldowns IS 'Shared 5-minute per-player cooldown across pets. Server-side only.';
COMMENT ON TABLE public.pet_activation_log IS 'Append-only pet activation attempts. Server-side only.';
COMMENT ON TABLE public.mystery_box_inventory IS 'Mystery box counts per player. No boxes are on sale; table stays empty until configured.';
COMMENT ON TABLE public.mystery_box_openings IS 'Append-only mystery box opening history. Server-side only.';
COMMENT ON TABLE public.audit_log IS 'Append-only staff action log for store, ownership and delivery changes. Server-side only.';
COMMENT ON TABLE public.site_config IS 'Optional server-owned key/value config. No rows are seeded; public rows only are readable.';
