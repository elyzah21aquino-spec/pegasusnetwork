# Migrations

Existing: `001_staff_system.sql`, `002_forums_system.sql`, `003_staff_announcements.sql`,
`004_support_tickets.sql` — **do not modify or re-run these on a live database**; this release leaves them
byte-identical. `supabase/` is excluded from the deployed site (workflow rsync excludes).

## New migration: 005

- Up: `supabase/005_store_delivery_pets.sql`
- Down: `supabase/005_store_delivery_pets_down.sql`
- Status: **written and reviewed only; NOT applied to any database.**
- Prerequisite: 001 applied (checked by the preflight block).
- No seeded rows. No existing table touched.

### Applying (when the owner is ready)

1. Back up the Supabase project (Database → Backups / `pg_dump`).
2. Open Supabase → SQL Editor, select the project, paste `005_store_delivery_pets.sql`, run once.
3. Confirm success: 11 new tables in `public`, schema `pegasus_store_private`, and RLS enabled on all 11
   (`select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in (...)`).
4. Spot-check grants: `select * from information_schema.role_table_grants where grantee in ('anon','authenticated') and table_name in ('payment_events','delivery_jobs','pet_cooldowns','audit_log');`
   should return no rows.
5. Verify the site is unaffected: `js/supabase-config.js` still empty until configured; nothing reads 005.

### Rolling back

Run `005_store_delivery_pets_down.sql`. It drops only the 11 tables, the 3 sequences, the 2 private
functions and the `pegasus_store_private` schema created by 005. **All rows in those tables are deleted** —
export first if anything was written. 001–004 objects are not referenced by the down script.

### Safety properties

- Additive: only `CREATE TABLE`, `CREATE INDEX`, `CREATE TRIGGER`, `CREATE FUNCTION`, `CREATE SCHEMA`,
  `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `GRANT`, `REVOKE`, `CREATE POLICY`, `COMMENT`.
- Reversible: every created object is dropped by the down script.
- Idempotence: the preflight raises if any 005 table exists, so a second run stops instead of half-applying.
- Tested: **NOT TESTED** against Postgres here (no database access in the build environment). Review the
  SQL in a Supabase branch/staging project before production.
