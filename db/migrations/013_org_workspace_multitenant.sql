-- Migration 013: Multi-tenant Organization Workspace tables, strict org_id RLS, and atomic RPCs.
-- Covers: assignments (org briefings + roster link), org_roster_members (rosters),
-- org_availability_slots + availability_overrides.org_id (availability),
-- org_governance_rules + assistance_policies (governance rules), audit_events,
-- organizations, memberships, invitations, and assignment_events.
--
-- Security model:
--   - Every tenant table has ENABLE ROW LEVEL SECURITY and strict org_id-scoped policies
--     named org_tenant_* targeting TO authenticated (never auth.role(), never user_metadata).
--   - Direct PUBLIC/anon/authenticated table, sequence, schema, and function grants stay
--     revoked in voxrelay (server-only Trust Boundary via /api/* + service_role RPCs),
--     preserving phase-03 lockdown while guaranteeing database-enforced tenant isolation.
--   - Composite (org_id, roster_id) foreign keys prevent cross-tenant linking at the schema layer.

-- 1. Helper predicates in non-exposed voxrelay schema (avoids RLS recursion on memberships).
CREATE OR REPLACE FUNCTION voxrelay.auth_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
  SELECT p_org_id IS NOT NULL
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM voxrelay.memberships m
      WHERE m.org_id = p_org_id
        AND m.user_id = (SELECT auth.uid())
        AND m.status = 'active'
    );
$$;

CREATE OR REPLACE FUNCTION voxrelay.auth_has_org_role(p_org_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
  SELECT p_org_id IS NOT NULL
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM voxrelay.memberships m
      WHERE m.org_id = p_org_id
        AND m.user_id = (SELECT auth.uid())
        AND m.status = 'active'
        AND m.role = ANY(p_roles)
    );
$$;

REVOKE ALL ON FUNCTION voxrelay.auth_is_org_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION voxrelay.auth_has_org_role(uuid, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.auth_is_org_member(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION voxrelay.auth_has_org_role(uuid, text[]) TO service_role;

-- 2. Interpreter Roster (multi-tenant, org_id scoped).
CREATE TABLE IF NOT EXISTS voxrelay.org_roster_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES voxrelay.organizations(id) ON DELETE CASCADE,
  user_id uuid,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 120),
  initials text NOT NULL DEFAULT '' CHECK (char_length(initials) <= 4),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  language_pairs text[] NOT NULL DEFAULT '{}',
  availability_status text NOT NULL DEFAULT 'available'
    CHECK (availability_status IN ('available', 'on_assignment', 'off_today')),
  credentials_status text NOT NULL DEFAULT 'pending'
    CHECK (credentials_status IN ('verified', 'pending', 'unverified')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'invited', 'archived')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_roster_members_org_id_id_key UNIQUE (org_id, id)
);

CREATE INDEX IF NOT EXISTS idx_voxrelay_org_roster_org_status
  ON voxrelay.org_roster_members (org_id, status, created_at);

CREATE INDEX IF NOT EXISTS idx_voxrelay_org_roster_user
  ON voxrelay.org_roster_members (user_id)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_voxrelay_org_roster_org_email
  ON voxrelay.org_roster_members (org_id, lower(email))
  WHERE email <> '' AND status <> 'archived';

CREATE UNIQUE INDEX IF NOT EXISTS idx_voxrelay_org_roster_org_user
  ON voxrelay.org_roster_members (org_id, user_id)
  WHERE user_id IS NOT NULL AND status <> 'archived';

-- 3. Weekly Organization Availability Slots (composite tenant FK to roster).
CREATE TABLE IF NOT EXISTS voxrelay.org_availability_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES voxrelay.organizations(id) ON DELETE CASCADE,
  roster_id uuid NOT NULL,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'off', 'gap')),
  window_label text NOT NULL DEFAULT '' CHECK (char_length(window_label) <= 40),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_availability_slots_unique_day UNIQUE (org_id, roster_id, day_of_week),
  CONSTRAINT org_availability_slots_tenant_roster_fkey
    FOREIGN KEY (org_id, roster_id)
    REFERENCES voxrelay.org_roster_members (org_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_voxrelay_org_availability_org_day
  ON voxrelay.org_availability_slots (org_id, day_of_week);

CREATE INDEX IF NOT EXISTS idx_voxrelay_org_availability_roster
  ON voxrelay.org_availability_slots (roster_id);

-- 4. Organization Governance Rules (one active versioned row per org_id).
CREATE TABLE IF NOT EXISTS voxrelay.org_governance_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL UNIQUE REFERENCES voxrelay.organizations(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ai_note_taker boolean NOT NULL DEFAULT false,
  recording_allowed boolean NOT NULL DEFAULT false,
  require_briefing_ack boolean NOT NULL DEFAULT true,
  identifier_check boolean NOT NULL DEFAULT true,
  verified_only boolean NOT NULL DEFAULT true,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Evolve existing tables cleanly for multi-tenant Org desk.
ALTER TABLE voxrelay.assignments
  ADD COLUMN IF NOT EXISTS briefing text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS roster_id uuid,
  ADD COLUMN IF NOT EXISTS briefing_acknowledged_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assignments_briefing_length_check'
      AND conrelid = 'voxrelay.assignments'::regclass
  ) THEN
    ALTER TABLE voxrelay.assignments
      ADD CONSTRAINT assignments_briefing_length_check
      CHECK (char_length(briefing) <= 2000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assignments_roster_requires_org_check'
      AND conrelid = 'voxrelay.assignments'::regclass
  ) THEN
    ALTER TABLE voxrelay.assignments
      ADD CONSTRAINT assignments_roster_requires_org_check
      CHECK (roster_id IS NULL OR org_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assignments_tenant_roster_fkey'
      AND conrelid = 'voxrelay.assignments'::regclass
  ) THEN
    ALTER TABLE voxrelay.assignments
      ADD CONSTRAINT assignments_tenant_roster_fkey
      FOREIGN KEY (org_id, roster_id)
      REFERENCES voxrelay.org_roster_members (org_id, id)
      ON DELETE SET NULL (roster_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION voxrelay.prevent_assignment_org_reassign()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  IF OLD.org_id IS NOT NULL AND NEW.org_id IS DISTINCT FROM OLD.org_id THEN
    IF EXISTS (SELECT 1 FROM voxrelay.organizations WHERE id = OLD.org_id) THEN
      RAISE EXCEPTION 'Cannot reassign assignment to a different organization.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.prevent_assignment_org_reassign() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_voxrelay_assignments_org_immutable ON voxrelay.assignments;
CREATE TRIGGER trg_voxrelay_assignments_org_immutable
  BEFORE UPDATE OF org_id ON voxrelay.assignments
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.prevent_assignment_org_reassign();

CREATE INDEX IF NOT EXISTS idx_voxrelay_assignments_roster
  ON voxrelay.assignments (org_id, roster_id)
  WHERE roster_id IS NOT NULL;

ALTER TABLE voxrelay.availability_overrides
  ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES voxrelay.organizations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_voxrelay_availability_overrides_org
  ON voxrelay.availability_overrides (org_id)
  WHERE org_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_voxrelay_audit_org_id_desc
  ON voxrelay.audit_events (org_id, id DESC)
  WHERE org_id IS NOT NULL;

-- 6. Strict org_id Row-Level Security on every multi-tenant table.
--    Note: Keep PUBLIC, anon, and authenticated grants revoked for server-only API boundary.
ALTER TABLE voxrelay.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.org_roster_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.org_availability_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.availability_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.org_governance_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.assistance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.assignment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE voxrelay.audit_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  voxrelay.org_roster_members,
  voxrelay.org_availability_slots,
  voxrelay.org_governance_rules
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE
  voxrelay.org_roster_members,
  voxrelay.org_availability_slots,
  voxrelay.org_governance_rules
TO service_role;

-- organizations
DROP POLICY IF EXISTS org_tenant_organizations_select ON voxrelay.organizations;
CREATE POLICY org_tenant_organizations_select ON voxrelay.organizations
  FOR SELECT TO authenticated
  USING ((SELECT voxrelay.auth_is_org_member(id)));

DROP POLICY IF EXISTS org_tenant_organizations_update ON voxrelay.organizations;
CREATE POLICY org_tenant_organizations_update ON voxrelay.organizations
  FOR UPDATE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(id, ARRAY['owner'])))
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(id, ARRAY['owner'])));

-- memberships
DROP POLICY IF EXISTS org_tenant_memberships_select ON voxrelay.memberships;
CREATE POLICY org_tenant_memberships_select ON voxrelay.memberships
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
  );

DROP POLICY IF EXISTS org_tenant_memberships_insert ON voxrelay.memberships;
CREATE POLICY org_tenant_memberships_insert ON voxrelay.memberships
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_memberships_update ON voxrelay.memberships;
CREATE POLICY org_tenant_memberships_update ON voxrelay.memberships
  FOR UPDATE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])))
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_memberships_delete ON voxrelay.memberships;
CREATE POLICY org_tenant_memberships_delete ON voxrelay.memberships
  FOR DELETE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

-- invitations
DROP POLICY IF EXISTS org_tenant_invitations_select ON voxrelay.invitations;
CREATE POLICY org_tenant_invitations_select ON voxrelay.invitations
  FOR SELECT TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_invitations_insert ON voxrelay.invitations;
CREATE POLICY org_tenant_invitations_insert ON voxrelay.invitations
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_invitations_update ON voxrelay.invitations;
CREATE POLICY org_tenant_invitations_update ON voxrelay.invitations
  FOR UPDATE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])))
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_invitations_delete ON voxrelay.invitations;
CREATE POLICY org_tenant_invitations_delete ON voxrelay.invitations
  FOR DELETE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

-- org_roster_members
DROP POLICY IF EXISTS org_tenant_roster_select ON voxrelay.org_roster_members;
CREATE POLICY org_tenant_roster_select ON voxrelay.org_roster_members
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
  );

DROP POLICY IF EXISTS org_tenant_roster_insert ON voxrelay.org_roster_members;
CREATE POLICY org_tenant_roster_insert ON voxrelay.org_roster_members
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])));

DROP POLICY IF EXISTS org_tenant_roster_update ON voxrelay.org_roster_members;
CREATE POLICY org_tenant_roster_update ON voxrelay.org_roster_members
  FOR UPDATE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])))
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])));

DROP POLICY IF EXISTS org_tenant_roster_delete ON voxrelay.org_roster_members;
CREATE POLICY org_tenant_roster_delete ON voxrelay.org_roster_members
  FOR DELETE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

-- org_availability_slots
DROP POLICY IF EXISTS org_tenant_availability_slots_select ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_select ON voxrelay.org_availability_slots
  FOR SELECT TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR EXISTS (
      SELECT 1 FROM voxrelay.org_roster_members r
      WHERE r.id = org_availability_slots.roster_id
        AND r.org_id = org_availability_slots.org_id
        AND r.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_insert ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_insert ON voxrelay.org_availability_slots
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR EXISTS (
      SELECT 1 FROM voxrelay.org_roster_members r
      WHERE r.id = org_availability_slots.roster_id
        AND r.org_id = org_availability_slots.org_id
        AND r.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_update ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_update ON voxrelay.org_availability_slots
  FOR UPDATE TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR EXISTS (
      SELECT 1 FROM voxrelay.org_roster_members r
      WHERE r.id = org_availability_slots.roster_id
        AND r.org_id = org_availability_slots.org_id
        AND r.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR EXISTS (
      SELECT 1 FROM voxrelay.org_roster_members r
      WHERE r.id = org_availability_slots.roster_id
        AND r.org_id = org_availability_slots.org_id
        AND r.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_delete ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_delete ON voxrelay.org_availability_slots
  FOR DELETE TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR EXISTS (
      SELECT 1 FROM voxrelay.org_roster_members r
      WHERE r.id = org_availability_slots.roster_id
        AND r.org_id = org_availability_slots.org_id
        AND r.user_id = (SELECT auth.uid())
    )
  );

-- availability_overrides
DROP POLICY IF EXISTS org_tenant_availability_overrides_select ON voxrelay.availability_overrides;
CREATE POLICY org_tenant_availability_overrides_select ON voxrelay.availability_overrides
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])))
  );

DROP POLICY IF EXISTS org_tenant_availability_overrides_insert ON voxrelay.availability_overrides;
CREATE POLICY org_tenant_availability_overrides_insert ON voxrelay.availability_overrides
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (org_id IS NULL OR (SELECT voxrelay.auth_is_org_member(org_id)))
  );

DROP POLICY IF EXISTS org_tenant_availability_overrides_update ON voxrelay.availability_overrides;
CREATE POLICY org_tenant_availability_overrides_update ON voxrelay.availability_overrides
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (org_id IS NULL OR (SELECT voxrelay.auth_is_org_member(org_id)))
  );

DROP POLICY IF EXISTS org_tenant_availability_overrides_delete ON voxrelay.availability_overrides;
CREATE POLICY org_tenant_availability_overrides_delete ON voxrelay.availability_overrides
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- org_governance_rules
DROP POLICY IF EXISTS org_tenant_governance_rules_select ON voxrelay.org_governance_rules;
CREATE POLICY org_tenant_governance_rules_select ON voxrelay.org_governance_rules
  FOR SELECT TO authenticated
  USING ((SELECT voxrelay.auth_is_org_member(org_id)));

DROP POLICY IF EXISTS org_tenant_governance_rules_insert ON voxrelay.org_governance_rules;
CREATE POLICY org_tenant_governance_rules_insert ON voxrelay.org_governance_rules
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_governance_rules_update ON voxrelay.org_governance_rules;
CREATE POLICY org_tenant_governance_rules_update ON voxrelay.org_governance_rules
  FOR UPDATE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])))
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

DROP POLICY IF EXISTS org_tenant_governance_rules_delete ON voxrelay.org_governance_rules;
CREATE POLICY org_tenant_governance_rules_delete ON voxrelay.org_governance_rules
  FOR DELETE TO authenticated
  USING ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner'])));

-- assistance_policies (append-only versioned T0-T3 policy engine)
DROP POLICY IF EXISTS org_tenant_assistance_policies_select ON voxrelay.assistance_policies;
CREATE POLICY org_tenant_assistance_policies_select ON voxrelay.assistance_policies
  FOR SELECT TO authenticated
  USING ((SELECT voxrelay.auth_is_org_member(org_id)));

DROP POLICY IF EXISTS org_tenant_assistance_policies_insert ON voxrelay.assistance_policies;
CREATE POLICY org_tenant_assistance_policies_insert ON voxrelay.assistance_policies
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])));

-- assignments
DROP POLICY IF EXISTS org_tenant_assignments_select ON voxrelay.assignments;
CREATE POLICY org_tenant_assignments_select ON voxrelay.assignments
  FOR SELECT TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])))
  );

DROP POLICY IF EXISTS org_tenant_assignments_insert ON voxrelay.assignments;
CREATE POLICY org_tenant_assignments_insert ON voxrelay.assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    (org_id IS NULL AND owner_id = (SELECT auth.uid()))
    OR (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])))
  );

DROP POLICY IF EXISTS org_tenant_assignments_update ON voxrelay.assignments;
CREATE POLICY org_tenant_assignments_update ON voxrelay.assignments
  FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator'])))
  )
  WITH CHECK (
    (org_id IS NULL AND owner_id = (SELECT auth.uid()))
    OR (org_id IS NOT NULL AND (
      (owner_id = (SELECT auth.uid()) AND (SELECT voxrelay.auth_is_org_member(org_id)))
      OR (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    ))
  );

DROP POLICY IF EXISTS org_tenant_assignments_delete ON voxrelay.assignments;
CREATE POLICY org_tenant_assignments_delete ON voxrelay.assignments
  FOR DELETE TO authenticated
  USING (
    (org_id IS NULL AND owner_id = (SELECT auth.uid()))
    OR (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])))
  );

-- assignment_events
DROP POLICY IF EXISTS org_tenant_assignment_events_select ON voxrelay.assignment_events;
CREATE POLICY org_tenant_assignment_events_select ON voxrelay.assignment_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM voxrelay.assignments a
      WHERE a.id = assignment_events.assignment_id
        AND (
          a.owner_id = (SELECT auth.uid())
          OR (a.org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(a.org_id, ARRAY['owner', 'admin', 'coordinator'])))
        )
    )
  );

DROP POLICY IF EXISTS org_tenant_assignment_events_insert ON voxrelay.assignment_events;
CREATE POLICY org_tenant_assignment_events_insert ON voxrelay.assignment_events
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM voxrelay.assignments a
      WHERE a.id = assignment_events.assignment_id
        AND (
          a.owner_id = (SELECT auth.uid())
          OR (a.org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(a.org_id, ARRAY['owner', 'admin', 'coordinator'])))
        )
    )
  );

-- audit_events (append-only via trg_voxrelay_audit_events_immutable; no UPDATE/DELETE policies)
DROP POLICY IF EXISTS org_tenant_audit_events_select ON voxrelay.audit_events;
CREATE POLICY org_tenant_audit_events_select ON voxrelay.audit_events
  FOR SELECT TO authenticated
  USING (
    (org_id IS NOT NULL AND (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin'])))
    OR (org_id IS NULL AND actor_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS org_tenant_audit_events_insert ON voxrelay.audit_events;
CREATE POLICY org_tenant_audit_events_insert ON voxrelay.audit_events
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = (SELECT auth.uid())
    AND (org_id IS NULL OR (SELECT voxrelay.auth_is_org_member(org_id)))
  );

-- 7. Atomic service-only RPCs for Organization Workspace mutations.
CREATE OR REPLACE FUNCTION voxrelay.save_org_governance_rules(
  p_actor uuid,
  p_org_id uuid,
  p_rules jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_row voxrelay.org_governance_rules%ROWTYPE;
  v_ai boolean;
  v_rec boolean;
  v_ack boolean;
  v_idc boolean;
  v_ver boolean;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR jsonb_typeof(p_rules) IS DISTINCT FROM 'object' OR
     p_rules - ARRAY['ai_note_taker', 'recording_allowed', 'require_briefing_ack', 'identifier_check', 'verified_only'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid governance rules payload';
  END IF;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
  END IF;

  v_ai := COALESCE((p_rules->>'ai_note_taker')::boolean, false);
  v_rec := COALESCE((p_rules->>'recording_allowed')::boolean, false);
  v_ack := COALESCE((p_rules->>'require_briefing_ack')::boolean, true);
  v_idc := COALESCE((p_rules->>'identifier_check')::boolean, true);
  v_ver := COALESCE((p_rules->>'verified_only')::boolean, true);

  INSERT INTO voxrelay.org_governance_rules (
    org_id, version, ai_note_taker, recording_allowed,
    require_briefing_ack, identifier_check, verified_only, updated_by, updated_at
  )
  VALUES (
    p_org_id, 1, v_ai, v_rec, v_ack, v_idc, v_ver, p_actor, now()
  )
  ON CONFLICT (org_id) DO UPDATE SET
    version = voxrelay.org_governance_rules.version + 1,
    ai_note_taker = CASE WHEN p_rules ? 'ai_note_taker' THEN v_ai ELSE voxrelay.org_governance_rules.ai_note_taker END,
    recording_allowed = CASE WHEN p_rules ? 'recording_allowed' THEN v_rec ELSE voxrelay.org_governance_rules.recording_allowed END,
    require_briefing_ack = CASE WHEN p_rules ? 'require_briefing_ack' THEN v_ack ELSE voxrelay.org_governance_rules.require_briefing_ack END,
    identifier_check = CASE WHEN p_rules ? 'identifier_check' THEN v_idc ELSE voxrelay.org_governance_rules.identifier_check END,
    verified_only = CASE WHEN p_rules ? 'verified_only' THEN v_ver ELSE voxrelay.org_governance_rules.verified_only END,
    updated_by = p_actor,
    updated_at = now()
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.audit_events (
    actor_id, org_id, area, type, object_ref, result, policy_version, metadata
  )
  VALUES (
    p_actor, p_org_id, 'governance', 'rules_updated', p_org_id::text, 'ok', v_row.version,
    jsonb_build_object(
      'ai_note_taker', v_row.ai_note_taker,
      'recording_allowed', v_row.recording_allowed,
      'require_briefing_ack', v_row.require_briefing_ack,
      'identifier_check', v_row.identifier_check,
      'verified_only', v_row.verified_only
    )
  );

  RETURN jsonb_build_object('ok', true, 'rules', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.update_org_member_role(
  p_actor uuid,
  p_org_id uuid,
  p_membership_id uuid,
  p_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_actor_role text;
  v_target voxrelay.memberships%ROWTYPE;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR p_membership_id IS NULL OR
     p_role NOT IN ('admin', 'coordinator', 'interpreter') THEN
    RAISE EXCEPTION 'Invalid member role update';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('voxrelay_org_role:' || p_org_id::text));

  SELECT role INTO v_actor_role
  FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
  END IF;

  SELECT * INTO v_target
  FROM voxrelay.memberships
  WHERE id = p_membership_id AND org_id = p_org_id AND status = 'active'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found');
  END IF;

  IF v_target.role = 'owner' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'owner_locked');
  END IF;

  IF v_target.role = 'admin' AND p_role <> 'admin' THEN
    IF (SELECT COUNT(*) FROM voxrelay.memberships WHERE org_id = p_org_id AND status = 'active' AND role IN ('owner', 'admin')) <= 1 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'last_admin');
    END IF;
  END IF;

  UPDATE voxrelay.memberships
  SET role = p_role
  WHERE id = p_membership_id AND org_id = p_org_id
  RETURNING * INTO v_target;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (
    p_actor, p_org_id, 'team', 'member_role_updated', v_target.id::text, 'ok',
    jsonb_build_object('role', p_role)
  );

  RETURN jsonb_build_object('ok', true, 'membership', to_jsonb(v_target));
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.create_org_assignment(
  p_actor uuid,
  p_org_id uuid,
  p_record jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_row voxrelay.assignments%ROWTYPE;
  v_roster voxrelay.org_roster_members%ROWTYPE;
  v_roster_id uuid := NULLIF(p_record->>'roster_id', '')::uuid;
  v_owner uuid := NULLIF(p_record->>'owner_id', '')::uuid;
  v_verified_only boolean := true;
  v_briefing text := COALESCE(p_record->>'briefing', '');
  v_status text;
  v_offer_state text := NULL;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR jsonb_typeof(p_record) IS DISTINCT FROM 'object' OR
     p_record - ARRAY['ref', 'roster_id', 'owner_id', 'start_at', 'duration_minutes', 'time_zone',
       'language_pair', 'modality', 'category', 'briefing'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid organization assignment record';
  END IF;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active'
    AND role IN ('owner', 'admin', 'coordinator')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
  END IF;

  SELECT verified_only INTO v_verified_only
  FROM voxrelay.org_governance_rules
  WHERE org_id = p_org_id
  FOR SHARE;
  v_verified_only := COALESCE(v_verified_only, true);

  IF v_roster_id IS NOT NULL THEN
    SELECT * INTO v_roster
    FROM voxrelay.org_roster_members
    WHERE id = v_roster_id AND org_id = p_org_id AND status <> 'archived'
    FOR SHARE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'code', 'roster_not_found');
    END IF;
    IF v_verified_only AND v_roster.credentials_status <> 'verified' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter');
    END IF;
    IF v_owner IS NULL AND v_roster.user_id IS NOT NULL THEN
      v_owner := v_roster.user_id;
    END IF;
  END IF;

  IF v_owner IS NULL THEN
    v_owner := p_actor;
  ELSIF v_owner <> p_actor THEN
    PERFORM 1 FROM voxrelay.memberships
    WHERE org_id = p_org_id AND user_id = v_owner AND status = 'active'
    FOR SHARE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'code', 'member_not_found');
    END IF;
  END IF;

  IF char_length(trim(v_briefing)) = 0 THEN
    v_status := 'preparation_required';
  ELSIF v_owner <> p_actor THEN
    v_status := 'offered';
    v_offer_state := 'pending';
  ELSE
    v_status := 'scheduled';
  END IF;

  INSERT INTO voxrelay.assignments (
    ref, owner_id, org_id, roster_id, start_at, duration_minutes,
    time_zone, language_pair, modality, category, status, offer_state,
    briefing, checklist, personal_note
  )
  VALUES (
    p_record->>'ref', v_owner, p_org_id, v_roster_id,
    (p_record->>'start_at')::timestamptz,
    (p_record->>'duration_minutes')::integer,
    COALESCE(NULLIF(p_record->>'time_zone', ''), 'UTC'),
    p_record->>'language_pair',
    p_record->>'modality',
    COALESCE(p_record->>'category', ''),
    v_status, v_offer_state,
    v_briefing, '[]'::jsonb, ''
  )
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.assignment_events (assignment_id, actor_id, type, metadata)
  VALUES (
    v_row.id, p_actor,
    CASE WHEN v_offer_state = 'pending' THEN 'offer_created' ELSE 'created' END,
    jsonb_build_object('ref', v_row.ref)
  );

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (
    p_actor, p_org_id, 'assignments', 'assignment_created', v_row.ref, 'ok',
    jsonb_build_object('modality', v_row.modality, 'status', v_row.status)
  );

  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.save_org_governance_rules(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.save_org_governance_rules(uuid, uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.update_org_member_role(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.update_org_member_role(uuid, uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.create_org_assignment(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_org_assignment(uuid, uuid, jsonb) TO service_role;
