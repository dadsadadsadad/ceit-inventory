-- newer tables were still readable by supabase's api roles, plus a fixed search_path on the
-- pc trigger functions and indexes for the remaining foreign keys

DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
DECLARE
  target_role TEXT;
BEGIN
  FOREACH target_role IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = target_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', target_role);
      -- and for tables added later
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', target_role);
    END IF;
  END LOOP;
END $$;

ALTER FUNCTION "check_computer_item_semantics"() SET search_path = public;
ALTER FUNCTION "check_inventory_item_computer_semantics"() SET search_path = public;

-- CreateIndex
CREATE INDEX "CustomField_categoryId_idx" ON "CustomField"("categoryId");

-- CreateIndex
CREATE INDEX "MaintenancePlan_categoryId_idx" ON "MaintenancePlan"("categoryId");

-- CreateIndex
CREATE INDEX "MaintenancePlan_locationId_idx" ON "MaintenancePlan"("locationId");
