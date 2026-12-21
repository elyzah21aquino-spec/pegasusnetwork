-- Rollback for supabase/005_store_delivery_pets.sql.
-- Removes ONLY the objects created by 005. Existing tables (staff, forums, announcements, support tickets) are untouched.
-- WARNING: this deletes all rows in the 005 tables (payment_events, delivery_jobs, promotions, pet ownership,
-- cooldowns, activation log, mystery box inventory/openings, audit_log, site_config). Export them first if needed.

BEGIN;

DROP TABLE IF EXISTS public.mystery_box_openings;
DROP TABLE IF EXISTS public.mystery_box_inventory;
DROP TABLE IF EXISTS public.pet_activation_log;
DROP TABLE IF EXISTS public.pet_cooldowns;
DROP TABLE IF EXISTS public.pet_ownership;
DROP TABLE IF EXISTS public.store_promotion_products;
DROP TABLE IF EXISTS public.store_promotions;
DROP TABLE IF EXISTS public.delivery_jobs;
DROP TABLE IF EXISTS public.payment_events;
DROP TABLE IF EXISTS public.audit_log;
DROP TABLE IF EXISTS public.site_config;

DROP FUNCTION IF EXISTS pegasus_store_private.touch_updated_at();
DROP FUNCTION IF EXISTS pegasus_store_private.is_store_manager();
DROP SCHEMA IF EXISTS pegasus_store_private;

COMMIT;
