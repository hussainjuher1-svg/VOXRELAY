-- VOXRELAY database lockdown
-- Run in the Supabase SQL Editor after db/schema.sql and migrations.
-- Dynamically locks down every table, sequence, and function in the voxrelay schema,
-- blocking direct client-side PostgREST access via PUBLIC, anon, or authenticated roles
-- while ensuring the server-side service_role retains full access.

GRANT USAGE ON SCHEMA voxrelay TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA voxrelay TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA voxrelay TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA voxrelay TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay GRANT EXECUTE ON FUNCTIONS TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA voxrelay REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  rec RECORD;
  pol RECORD;
BEGIN
  FOR rec IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'voxrelay'
  LOOP
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'voxrelay'
        AND tablename = rec.tablename
        AND policyname NOT LIKE 'org_tenant_%'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON voxrelay.%I', pol.policyname, rec.tablename);
    END LOOP;

    EXECUTE format('ALTER TABLE voxrelay.%I ENABLE ROW LEVEL SECURITY', rec.tablename);
    EXECUTE format('REVOKE ALL ON TABLE voxrelay.%I FROM PUBLIC, anon, authenticated', rec.tablename);
  END LOOP;
END $$;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA voxrelay FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA voxrelay FROM PUBLIC, anon, authenticated;
REVOKE USAGE, CREATE ON SCHEMA voxrelay FROM PUBLIC, anon, authenticated;
