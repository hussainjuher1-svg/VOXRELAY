-- Migration 014: Hardening pass for multi-tenant Organization Workspace.
-- Applies cleanly after 013_org_workspace_multitenant.sql (idempotent, forward-only).
-- Addresses findings from the internal defensive audit + Gemini Neon review:
--   - Enables RLS on voxrelay.assignment_create_keys + FK index on assignment_id
--   - Drops duplicate indexes on voxrelay.access_requests
--   - Adds partial unique pending/reserved email index + two-phase lease columns on invitations
--   - Adds memberships.contact_email cache to eliminate GoTrue Admin N+1 fan-out
--   - Adds BEFORE TRUNCATE trigger on immutable audit_events
--   - Fixes cross-tenant device_checks leak in reporting_snapshot
--   - Fixes NULL p_email bypass in reserve_access_invite
--   - Upgrades consume_rate_limit advisory lock to 64-bit hashtextextended
--   - Hardens prevent_assignment_org_reassign() (safe org delete + owner_id private-field reset)
--   - Adds BEFORE DELETE trigger on organizations to clear assignments.roster_id before cascade
--   - Hardens create_org_assignment, update_org_member_role, save_org_governance_rules, apply_assignment_transition
--   - Adds atomic service_role-only RPCs for org invitations, briefing updates, availability slots, and roster updates
--   - Tightens latent org_tenant_* RLS policies on roster/availability/memberships/audit_events

-- 1. Enable RLS on voxrelay.assignment_create_keys (closes critical advisor finding).
ALTER TABLE voxrelay.assignment_create_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE voxrelay.assignment_create_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE voxrelay.assignment_create_keys TO service_role;

CREATE INDEX IF NOT EXISTS idx_voxrelay_assignment_create_keys_assignment
  ON voxrelay.assignment_create_keys (assignment_id)
  WHERE assignment_id IS NOT NULL;

ALTER TABLE voxrelay.assignment_create_keys
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- 2. Drop redundant indexes superseded by 010_production_hardening.sql.
DROP INDEX IF EXISTS voxrelay.idx_voxrelay_access_requests_invite;
DROP INDEX IF EXISTS voxrelay.idx_voxrelay_access_requests_status;

-- 3. Cache staff contact email on memberships (avoids auth.admin.getUserById N+1).
ALTER TABLE voxrelay.memberships
  ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT '';

-- 4. Two-phase redemption & TOCTOU uniqueness on voxrelay.invitations.
ALTER TABLE voxrelay.invitations
  ALTER COLUMN token_hash DROP NOT NULL;

ALTER TABLE voxrelay.invitations
  ADD COLUMN IF NOT EXISTS claim_token uuid,
  ADD COLUMN IF NOT EXISTS claim_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS accepted_by uuid,
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS roster_id uuid;

ALTER TABLE voxrelay.invitations
  DROP CONSTRAINT IF EXISTS invitations_status_check;

ALTER TABLE voxrelay.invitations
  ADD CONSTRAINT invitations_status_check
  CHECK (status IN ('pending', 'reserved', 'accepted', 'expired', 'revoked'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'invitations_org_roster_fk'
      AND conrelid = 'voxrelay.invitations'::regclass
  ) THEN
    ALTER TABLE voxrelay.invitations
      ADD CONSTRAINT invitations_org_roster_fk
      FOREIGN KEY (org_id, roster_id)
      REFERENCES voxrelay.org_roster_members (org_id, id)
      ON DELETE SET NULL (roster_id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_voxrelay_invitations_org_email_pending
  ON voxrelay.invitations (org_id, lower(trim(email)))
  WHERE status IN ('pending', 'reserved');

CREATE INDEX IF NOT EXISTS idx_voxrelay_invitations_claim
  ON voxrelay.invitations (id, claim_token)
  WHERE claim_token IS NOT NULL;

-- Normalize roster email uniqueness index to trim whitespace.
DROP INDEX IF EXISTS voxrelay.idx_voxrelay_org_roster_org_email;
CREATE UNIQUE INDEX IF NOT EXISTS idx_voxrelay_org_roster_org_email
  ON voxrelay.org_roster_members (org_id, lower(trim(email)))
  WHERE email <> '' AND status <> 'archived';

-- 5. Ensure append-only audit_events function + UPDATE/DELETE/TRUNCATE triggers exist (010a skipped this on live DB).
CREATE OR REPLACE FUNCTION voxrelay.prevent_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'voxrelay.audit_events is append-only; % is not permitted.', TG_OP;
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.prevent_audit_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_voxrelay_audit_events_immutable ON voxrelay.audit_events;
CREATE TRIGGER trg_voxrelay_audit_events_immutable
  BEFORE UPDATE OR DELETE ON voxrelay.audit_events
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.prevent_audit_mutation();

DROP TRIGGER IF EXISTS trg_voxrelay_audit_events_no_truncate ON voxrelay.audit_events;
CREATE TRIGGER trg_voxrelay_audit_events_no_truncate
  BEFORE TRUNCATE ON voxrelay.audit_events
  FOR EACH STATEMENT
  EXECUTE FUNCTION voxrelay.prevent_audit_mutation();

-- 6. Upgrade consume_rate_limit to 64-bit advisory lock + NULL/bounds checks.
CREATE OR REPLACE FUNCTION voxrelay.consume_rate_limit(
  p_key_hash text,
  p_max_requests integer,
  p_window_ms bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_count integer;
  v_since timestamptz;
BEGIN
  IF p_key_hash IS NULL OR length(trim(p_key_hash)) = 0
     OR p_max_requests IS NULL OR p_max_requests <= 0
     OR p_window_ms IS NULL OR p_window_ms <= 0 THEN
    RETURN false;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_key_hash, 0));
  v_since := now() - ((p_window_ms::double precision / 1000.0) * interval '1 second');

  DELETE FROM voxrelay.rate_events
  WHERE key_hash = p_key_hash AND created_at < v_since;

  SELECT COUNT(*)::integer INTO v_count
  FROM voxrelay.rate_events
  WHERE key_hash = p_key_hash AND created_at >= v_since;

  IF v_count >= p_max_requests THEN
    RETURN false;
  END IF;

  INSERT INTO voxrelay.rate_events (key_hash, created_at)
  VALUES (p_key_hash, now());

  RETURN true;
END;
$$;

-- 7. Fix NULL p_email bypass and cap lease in reserve_access_invite.
CREATE OR REPLACE FUNCTION voxrelay.reserve_access_invite(
  p_token_hash text,
  p_email text,
  p_lease_seconds integer DEFAULT 120
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_existing voxrelay.access_requests%ROWTYPE;
  v_claim uuid;
  v_claim_exp timestamptz;
BEGIN
  IF p_token_hash IS NULL OR length(trim(p_token_hash)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid');
  END IF;
  IF p_email IS NULL OR length(trim(p_email)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_mismatch');
  END IF;

  SELECT * INTO v_existing
  FROM voxrelay.access_requests
  WHERE invite_token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_or_used');
  END IF;

  IF v_existing.status = 'redeemed' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'already_redeemed');
  END IF;

  IF v_existing.status = 'rejected' OR v_existing.status = 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_approved');
  END IF;

  IF v_existing.invite_expires_at IS NOT NULL AND v_existing.invite_expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'expired');
  END IF;

  IF lower(trim(v_existing.email)) IS DISTINCT FROM lower(trim(p_email)) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_mismatch');
  END IF;

  IF v_existing.status = 'reserved' AND (v_existing.claim_expires_at IS NULL OR v_existing.claim_expires_at > now()) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'in_progress');
  END IF;

  v_claim := gen_random_uuid();
  v_claim_exp := now() + (LEAST(3600, GREATEST(10, COALESCE(p_lease_seconds, 120))) * interval '1 second');

  UPDATE voxrelay.access_requests
  SET status = 'reserved', claim_token = v_claim, claim_expires_at = v_claim_exp
  WHERE id = v_existing.id
    AND invite_token_hash = p_token_hash
    AND (
      status = 'approved'
      OR (status = 'reserved' AND claim_expires_at IS NOT NULL AND claim_expires_at <= now())
    );

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'in_progress');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_existing.id,
    'claim_token', v_claim,
    'claim_expires_at', v_claim_exp,
    'email', v_existing.email,
    'audience', v_existing.audience,
    'org_id', v_existing.org_id,
    'approved_role', v_existing.approved_role
  );
END;
$$;

-- 8. Fix cross-tenant device_checks leak in reporting_snapshot.
CREATE OR REPLACE FUNCTION voxrelay.reporting_snapshot(p_actor uuid, p_org uuid, p_kind text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = voxrelay, pg_catalog AS $$
WITH allowed AS MATERIALIZED (
  SELECT 1 WHERE p_actor IS NOT NULL AND p_kind IN ('quality', 'reports') AND (
    p_org IS NULL OR EXISTS (
      SELECT 1 FROM voxrelay.memberships m
      WHERE m.org_id = p_org AND m.user_id = p_actor AND m.status = 'active'
        AND (m.role IN ('owner', 'admin') OR (p_kind = 'reports' AND m.role = 'coordinator'))
    )
  )
), scoped AS MATERIALIZED (
  SELECT a.id, a.ref, a.owner_id, a.status, a.start_at, a.started_at, a.ended_at,
    a.exception_category, a.duration_minutes, a.language_pair, a.modality
  FROM voxrelay.assignments a
  WHERE EXISTS (SELECT 1 FROM allowed)
    AND CASE WHEN p_org IS NULL THEN a.owner_id = p_actor AND a.org_id IS NULL ELSE a.org_id = p_org END
), completed AS MATERIALIZED (SELECT * FROM scoped WHERE status = 'completed')
SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM allowed) THEN NULL ELSE jsonb_build_object(
  'assignments', COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM completed a), '[]'::jsonb),
  'events', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'assignment_id', e.assignment_id, 'type', e.type, 'created_at', e.created_at) ORDER BY e.id)
    FROM voxrelay.assignment_events e JOIN completed a ON a.id = e.assignment_id WHERE e.type = 'closed_out'), '[]'::jsonb) ELSE '[]'::jsonb END,
  'checks', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'user_id', d.user_id, 'assignment_id', d.assignment_id, 'result', d.result, 'created_at', d.created_at) ORDER BY d.id)
    FROM voxrelay.device_checks d
    JOIN completed a ON a.id = d.assignment_id
    WHERE d.result = 'pass'), '[]'::jsonb) ELSE '[]'::jsonb END,
  'docs', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'assignment_id', d.assignment_id, 'status', d.status) ORDER BY d.id)
    FROM voxrelay.session_docs d JOIN completed a ON a.id = d.assignment_id), '[]'::jsonb) ELSE '[]'::jsonb END,
  'followups', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'id', f.id, 'due_date', f.due_date, 'status', f.status) ORDER BY f.id)
    FROM voxrelay.followups f
    WHERE CASE WHEN p_org IS NULL THEN (f.proposer_id = p_actor OR f.assignee_id = p_actor) AND f.org_id IS NULL ELSE f.org_id = p_org END), '[]'::jsonb) ELSE '[]'::jsonb END
) END;
$$;

-- 9. Safe organization deletion & hardened assignment org/owner immutability trigger.
CREATE OR REPLACE FUNCTION voxrelay.clear_assignment_roster_on_org_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  UPDATE voxrelay.assignments
  SET roster_id = NULL
  WHERE org_id = OLD.id AND roster_id IS NOT NULL;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.clear_assignment_roster_on_org_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_voxrelay_org_delete_clear_roster ON voxrelay.organizations;
CREATE TRIGGER trg_voxrelay_org_delete_clear_roster
  BEFORE DELETE ON voxrelay.organizations
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.clear_assignment_roster_on_org_delete();

CREATE OR REPLACE FUNCTION voxrelay.prevent_assignment_org_reassign()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  IF OLD.org_id IS DISTINCT FROM NEW.org_id THEN
    IF OLD.org_id IS NOT NULL AND NEW.org_id IS NULL AND NOT EXISTS (
      SELECT 1 FROM voxrelay.organizations WHERE id = OLD.org_id
    ) THEN
      NEW.roster_id := NULL;
    ELSE
      RAISE EXCEPTION 'Cannot reassign assignment to a different organization.';
    END IF;
  END IF;

  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    IF NEW.org_id IS NULL THEN
      RAISE EXCEPTION 'Cannot transfer ownership of a personal assignment.';
    END IF;
    NEW.personal_note := '';
    NEW.checklist := '[]'::jsonb;
    NEW.briefing_acknowledged_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_voxrelay_assignments_org_immutable ON voxrelay.assignments;
CREATE TRIGGER trg_voxrelay_assignments_org_immutable
  BEFORE UPDATE OF org_id, owner_id ON voxrelay.assignments
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.prevent_assignment_org_reassign();

-- 10. Unlink roster user_id when membership is removed.
CREATE OR REPLACE FUNCTION voxrelay.unlink_roster_on_membership_removed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  IF NEW.status = 'removed' AND OLD.status = 'active' THEN
    UPDATE voxrelay.org_roster_members
    SET user_id = NULL, updated_at = now()
    WHERE org_id = NEW.org_id AND user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.unlink_roster_on_membership_removed() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_voxrelay_membership_removed_unlink_roster ON voxrelay.memberships;
CREATE TRIGGER trg_voxrelay_membership_removed_unlink_roster
  AFTER UPDATE OF status ON voxrelay.memberships
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.unlink_roster_on_membership_removed();

-- 11. Tighten latent org_tenant_* RLS policies (ex-member/archived + remove client write on memberships/audit).
DROP POLICY IF EXISTS org_tenant_roster_select ON voxrelay.org_roster_members;
CREATE POLICY org_tenant_roster_select ON voxrelay.org_roster_members
  FOR SELECT TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND status <> 'archived' AND (SELECT voxrelay.auth_is_org_member(org_id)))
    OR (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_select ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_select ON voxrelay.org_availability_slots
  FOR SELECT TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR (
      (SELECT voxrelay.auth_is_org_member(org_id))
      AND EXISTS (
        SELECT 1 FROM voxrelay.org_roster_members r
        WHERE r.id = org_availability_slots.roster_id
          AND r.org_id = org_availability_slots.org_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status <> 'archived'
      )
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_insert ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_insert ON voxrelay.org_availability_slots
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR (
      (SELECT voxrelay.auth_is_org_member(org_id))
      AND EXISTS (
        SELECT 1 FROM voxrelay.org_roster_members r
        WHERE r.id = org_availability_slots.roster_id
          AND r.org_id = org_availability_slots.org_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status <> 'archived'
      )
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_update ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_update ON voxrelay.org_availability_slots
  FOR UPDATE TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR (
      (SELECT voxrelay.auth_is_org_member(org_id))
      AND EXISTS (
        SELECT 1 FROM voxrelay.org_roster_members r
        WHERE r.id = org_availability_slots.roster_id
          AND r.org_id = org_availability_slots.org_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status <> 'archived'
      )
    )
  )
  WITH CHECK (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR (
      (SELECT voxrelay.auth_is_org_member(org_id))
      AND EXISTS (
        SELECT 1 FROM voxrelay.org_roster_members r
        WHERE r.id = org_availability_slots.roster_id
          AND r.org_id = org_availability_slots.org_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status <> 'archived'
      )
    )
  );

DROP POLICY IF EXISTS org_tenant_availability_slots_delete ON voxrelay.org_availability_slots;
CREATE POLICY org_tenant_availability_slots_delete ON voxrelay.org_availability_slots
  FOR DELETE TO authenticated
  USING (
    (SELECT voxrelay.auth_has_org_role(org_id, ARRAY['owner', 'admin', 'coordinator']))
    OR (
      (SELECT voxrelay.auth_is_org_member(org_id))
      AND EXISTS (
        SELECT 1 FROM voxrelay.org_roster_members r
        WHERE r.id = org_availability_slots.roster_id
          AND r.org_id = org_availability_slots.org_id
          AND r.user_id = (SELECT auth.uid())
          AND r.status <> 'archived'
      )
    )
  );

-- Memberships mutations & audit_events inserts stay strictly server/RPC-only.
DROP POLICY IF EXISTS org_tenant_memberships_insert ON voxrelay.memberships;
DROP POLICY IF EXISTS org_tenant_memberships_update ON voxrelay.memberships;
DROP POLICY IF EXISTS org_tenant_memberships_delete ON voxrelay.memberships;
DROP POLICY IF EXISTS org_tenant_audit_events_insert ON voxrelay.audit_events;

-- 12. Harden existing org RPCs (canonical lock order, verified_only, strict JSON types, NULL guards).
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
  v_key text;
  v_allowed text[] := ARRAY['ai_note_taker', 'recording_allowed', 'require_briefing_ack', 'identifier_check', 'verified_only'];
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR jsonb_typeof(p_rules) IS DISTINCT FROM 'object'
     OR p_rules = '{}'::jsonb
     OR p_rules - v_allowed <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid governance rules payload';
  END IF;

  FOREACH v_key IN ARRAY v_allowed LOOP
    IF p_rules ? v_key AND jsonb_typeof(p_rules->v_key) IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'Governance rule % must be a boolean', v_key;
    END IF;
  END LOOP;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
  END IF;

  INSERT INTO voxrelay.org_governance_rules (
    org_id, version, ai_note_taker, recording_allowed,
    require_briefing_ack, identifier_check, verified_only, updated_by, updated_at
  )
  VALUES (
    p_org_id, 1,
    COALESCE((p_rules->>'ai_note_taker')::boolean, false),
    COALESCE((p_rules->>'recording_allowed')::boolean, false),
    COALESCE((p_rules->>'require_briefing_ack')::boolean, true),
    COALESCE((p_rules->>'identifier_check')::boolean, true),
    COALESCE((p_rules->>'verified_only')::boolean, true),
    p_actor, now()
  )
  ON CONFLICT (org_id) DO UPDATE SET
    version = voxrelay.org_governance_rules.version + 1,
    ai_note_taker = CASE WHEN p_rules ? 'ai_note_taker' THEN (p_rules->>'ai_note_taker')::boolean ELSE voxrelay.org_governance_rules.ai_note_taker END,
    recording_allowed = CASE WHEN p_rules ? 'recording_allowed' THEN (p_rules->>'recording_allowed')::boolean ELSE voxrelay.org_governance_rules.recording_allowed END,
    require_briefing_ack = CASE WHEN p_rules ? 'require_briefing_ack' THEN (p_rules->>'require_briefing_ack')::boolean ELSE voxrelay.org_governance_rules.require_briefing_ack END,
    identifier_check = CASE WHEN p_rules ? 'identifier_check' THEN (p_rules->>'identifier_check')::boolean ELSE voxrelay.org_governance_rules.identifier_check END,
    verified_only = CASE WHEN p_rules ? 'verified_only' THEN (p_rules->>'verified_only')::boolean ELSE voxrelay.org_governance_rules.verified_only END,
    updated_by = p_actor,
    updated_at = now()
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, policy_version, metadata)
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
  v_prev_role text;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR p_membership_id IS NULL
     OR p_role IS NULL OR p_role NOT IN ('admin', 'coordinator', 'interpreter') THEN
    RAISE EXCEPTION 'Invalid member role update';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('voxrelay_org_role:' || p_org_id::text, 0));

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

  IF v_target.role = p_role THEN
    RETURN jsonb_build_object('ok', true, 'membership', to_jsonb(v_target));
  END IF;

  IF v_target.role = 'admin' AND p_role <> 'admin' THEN
    IF (SELECT COUNT(*) FROM voxrelay.memberships WHERE org_id = p_org_id AND status = 'active' AND role IN ('owner', 'admin')) <= 1 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'last_admin');
    END IF;
  END IF;

  v_prev_role := v_target.role;

  UPDATE voxrelay.memberships
  SET role = p_role
  WHERE id = p_membership_id AND org_id = p_org_id
  RETURNING * INTO v_target;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (
    p_actor, p_org_id, 'team', 'member_role_updated', v_target.id::text, 'ok',
    jsonb_build_object('role', p_role, 'previous_role', v_prev_role, 'target_user_id', v_target.user_id::text)
  );

  RETURN jsonb_build_object('ok', true, 'membership', to_jsonb(v_target));
END;
$$;

-- Canonical lock order: org_governance_rules -> org_roster_members -> memberships.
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

  IF char_length(v_briefing) > 2000 THEN
    RAISE EXCEPTION 'Briefing exceeds maximum length';
  END IF;

  SELECT verified_only INTO v_verified_only
  FROM voxrelay.org_governance_rules
  WHERE org_id = p_org_id
  FOR SHARE;
  v_verified_only := COALESCE(v_verified_only, true);

  IF v_roster_id IS NOT NULL THEN
    SELECT * INTO v_roster
    FROM voxrelay.org_roster_members
    WHERE id = v_roster_id AND org_id = p_org_id AND status = 'active'
    FOR SHARE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'code', 'roster_not_found');
    END IF;
    IF v_verified_only AND v_roster.credentials_status <> 'verified' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter');
    END IF;
    IF v_owner IS NOT NULL AND v_roster.user_id IS NOT NULL AND v_owner <> v_roster.user_id THEN
      RETURN jsonb_build_object('ok', false, 'code', 'owner_roster_mismatch');
    END IF;
    IF v_owner IS NULL AND v_roster.user_id IS NOT NULL THEN
      v_owner := v_roster.user_id;
    END IF;
  END IF;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active'
    AND role IN ('owner', 'admin', 'coordinator')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden');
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
    -- Prevent bypassing verified_only by passing owner_id without roster_id.
    IF v_verified_only AND v_roster_id IS NULL THEN
      PERFORM 1 FROM voxrelay.org_roster_members
      WHERE org_id = p_org_id AND user_id = v_owner AND status = 'active' AND credentials_status = 'verified'
      FOR SHARE;
      IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter');
      END IF;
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
    jsonb_build_object('modality', v_row.modality, 'status', v_row.status, 'roster_id', COALESCE(v_roster_id::text, ''))
  );

  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

-- Enforce verified_only + audit on org-scoped create_assignment_with_event.
CREATE OR REPLACE FUNCTION voxrelay.create_assignment_with_event(p_actor uuid, p_record jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = voxrelay, pg_catalog AS $$
DECLARE
  v_row voxrelay.assignments%ROWTYPE;
  v_org uuid := NULLIF(p_record->>'org_id', '')::uuid;
  v_owner uuid := (p_record->>'owner_id')::uuid;
  v_verified_only boolean := true;
  v_offered boolean;
BEGIN
  IF p_actor IS NULL OR v_owner IS NULL OR jsonb_typeof(p_record) IS DISTINCT FROM 'object' OR
    p_record - ARRAY['ref','owner_id','org_id','start_at','duration_minutes','time_zone',
      'language_pair','modality','category','checklist','personal_note'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid assignment record';
  END IF;
  IF v_org IS NULL THEN
    IF v_owner <> p_actor THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
  ELSE
    SELECT verified_only INTO v_verified_only
    FROM voxrelay.org_governance_rules WHERE org_id = v_org FOR SHARE;
    v_verified_only := COALESCE(v_verified_only, true);

    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = p_actor
      AND status = 'active' AND role IN ('owner', 'admin', 'coordinator') FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = v_owner
      AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

    IF v_verified_only AND v_owner <> p_actor THEN
      PERFORM 1 FROM voxrelay.org_roster_members
      WHERE org_id = v_org AND user_id = v_owner AND status = 'active' AND credentials_status = 'verified' FOR SHARE;
      IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter'); END IF;
    END IF;
  END IF;
  v_offered := v_owner <> p_actor;
  INSERT INTO voxrelay.assignments(ref, owner_id, org_id, start_at, duration_minutes,
    time_zone, language_pair, modality, category, status, offer_state, checklist, personal_note)
  VALUES (p_record->>'ref', v_owner, v_org, (p_record->>'start_at')::timestamptz,
    (p_record->>'duration_minutes')::integer, p_record->>'time_zone', p_record->>'language_pair',
    p_record->>'modality', p_record->>'category', CASE WHEN v_offered THEN 'offered' ELSE 'scheduled' END,
    CASE WHEN v_offered THEN 'pending' ELSE NULL END, p_record->'checklist', p_record->>'personal_note')
  RETURNING * INTO v_row;
  INSERT INTO voxrelay.assignment_events(assignment_id, actor_id, type, metadata)
  VALUES (v_row.id, p_actor, CASE WHEN v_offered THEN 'offer_created' ELSE 'created' END,
    jsonb_build_object('ref', v_row.ref));
  IF v_org IS NOT NULL THEN
    INSERT INTO voxrelay.audit_events(actor_id, org_id, area, type, object_ref, result, metadata)
    VALUES (p_actor, v_org, 'assignments', CASE WHEN v_offered THEN 'offer_created' ELSE 'assignment_created' END, v_row.ref, 'ok',
      jsonb_build_object('modality', v_row.modality, 'status', v_row.status));
  END IF;
  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

-- Upgrade apply_assignment_transition: block departed org members, enforce require_briefing_ack, support acknowledge_briefing, millisecond-safe CAS.
CREATE OR REPLACE FUNCTION voxrelay.apply_assignment_transition(
  p_id uuid, p_owner_id uuid, p_expected_updated_at timestamptz,
  p_patch jsonb, p_event_type text, p_metadata jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_cur voxrelay.assignments%ROWTYPE;
  v_row voxrelay.assignments%ROWTYPE;
  v_require_ack boolean := false;
BEGIN
  IF p_id IS NULL OR p_owner_id IS NULL OR p_expected_updated_at IS NULL
     OR p_event_type IS NULL OR jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR
     p_patch - ARRAY['status','offer_state','started_at','ended_at','start_at',
       'duration_minutes','exception_category','checklist','personal_note',
       'briefing_acknowledged_at','updated_at'] <> '{}'::jsonb OR
     NOT (p_patch ? 'updated_at') OR p_event_type NOT IN
       ('offer_accepted','offer_declined','preparation_started','marked_ready',
        'rescheduled','session_started','closed_out','cancelled','preparation_updated',
        'briefing_acknowledged') THEN
    RAISE EXCEPTION 'Invalid assignment transition';
  END IF;

  IF p_patch ? 'checklist' AND jsonb_typeof(p_patch->'checklist') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Checklist must be a JSON array';
  END IF;

  SELECT * INTO v_cur FROM voxrelay.assignments
  WHERE id = p_id AND owner_id = p_owner_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

  IF v_cur.org_id IS NOT NULL THEN
    PERFORM 1 FROM voxrelay.memberships
    WHERE org_id = v_cur.org_id AND user_id = p_owner_id AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

    IF p_event_type = 'session_started' AND char_length(trim(COALESCE(v_cur.briefing, ''))) > 0 THEN
      SELECT require_briefing_ack INTO v_require_ack
      FROM voxrelay.org_governance_rules WHERE org_id = v_cur.org_id FOR SHARE;
      IF COALESCE(v_require_ack, true) AND v_cur.briefing_acknowledged_at IS NULL
         AND NOT (p_patch ? 'briefing_acknowledged_at') THEN
        RETURN jsonb_build_object('ok', false, 'code', 'briefing_ack_required');
      END IF;
    END IF;
  END IF;

  IF date_trunc('milliseconds', v_cur.updated_at) IS DISTINCT FROM date_trunc('milliseconds', p_expected_updated_at) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'conflict');
  END IF;

  UPDATE voxrelay.assignments SET
    status = CASE WHEN p_patch ? 'status' THEN p_patch->>'status' ELSE status END,
    offer_state = CASE WHEN p_patch ? 'offer_state' THEN p_patch->>'offer_state' ELSE offer_state END,
    started_at = CASE WHEN p_patch ? 'started_at' THEN (p_patch->>'started_at')::timestamptz ELSE started_at END,
    ended_at = CASE WHEN p_patch ? 'ended_at' THEN (p_patch->>'ended_at')::timestamptz ELSE ended_at END,
    start_at = CASE WHEN p_patch ? 'start_at' THEN (p_patch->>'start_at')::timestamptz ELSE start_at END,
    duration_minutes = CASE WHEN p_patch ? 'duration_minutes' THEN (p_patch->>'duration_minutes')::integer ELSE duration_minutes END,
    exception_category = CASE WHEN p_patch ? 'exception_category' THEN p_patch->>'exception_category' ELSE exception_category END,
    checklist = CASE WHEN p_patch ? 'checklist' THEN p_patch->'checklist' ELSE checklist END,
    personal_note = CASE WHEN p_patch ? 'personal_note' THEN p_patch->>'personal_note' ELSE personal_note END,
    briefing_acknowledged_at = CASE WHEN p_patch ? 'briefing_acknowledged_at' THEN (p_patch->>'briefing_acknowledged_at')::timestamptz ELSE briefing_acknowledged_at END,
    updated_at = GREATEST(clock_timestamp(), v_cur.updated_at + interval '1 millisecond')
  WHERE id = p_id AND owner_id = p_owner_id
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.assignment_events(assignment_id, actor_id, type, metadata)
    VALUES (p_id, p_owner_id, p_event_type, COALESCE(p_metadata, '{}'::jsonb));
  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

-- 13. New atomic RPCs for Organization Workspace & two-phase org invitations.
CREATE OR REPLACE FUNCTION voxrelay.create_org_invitation(
  p_actor uuid,
  p_org_id uuid,
  p_email text,
  p_role text,
  p_token_hash text,
  p_expires_at timestamptz,
  p_roster jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_norm_email text := lower(trim(COALESCE(p_email, '')));
  v_roster_id uuid := NULL;
  v_roster_row voxrelay.org_roster_members%ROWTYPE;
  v_inv_row voxrelay.invitations%ROWTYPE;
  v_creds text;
  v_pairs text[] := '{}';
  v_display text;
  v_initials text;
  v_avail text;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL THEN
    RAISE EXCEPTION 'Invalid invitation parameters';
  END IF;
  IF v_norm_email <> '' AND (p_role IS NULL OR p_role NOT IN ('admin', 'coordinator', 'interpreter')) THEN
    RAISE EXCEPTION 'Invalid invitation role';
  END IF;
  IF v_norm_email <> '' AND (p_token_hash IS NULL OR length(trim(p_token_hash)) = 0 OR p_expires_at IS NULL OR p_expires_at <= now()) THEN
    RAISE EXCEPTION 'Valid token hash and future expiry required';
  END IF;

  IF v_norm_email <> '' THEN
    PERFORM 1 FROM voxrelay.memberships
    WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin')
    FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'forbidden'); END IF;

    -- Reject if already an active member with this contact email.
    PERFORM 1 FROM voxrelay.memberships
    WHERE org_id = p_org_id AND status = 'active' AND lower(trim(contact_email)) = v_norm_email;
    IF FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'already_member'); END IF;

    -- Expire stale pending/expired-lease rows before unique check.
    UPDATE voxrelay.invitations
    SET status = 'expired', claim_token = NULL, claim_expires_at = NULL
    WHERE org_id = p_org_id AND lower(trim(email)) = v_norm_email
      AND status IN ('pending', 'reserved')
      AND (expires_at <= now() OR (status = 'reserved' AND claim_expires_at IS NOT NULL AND claim_expires_at <= now()));

    PERFORM 1 FROM voxrelay.invitations
    WHERE org_id = p_org_id AND lower(trim(email)) = v_norm_email
      AND status IN ('pending', 'reserved');
    IF FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'duplicate_invite'); END IF;
  ELSE
    PERFORM 1 FROM voxrelay.memberships
    WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin', 'coordinator')
    FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'forbidden'); END IF;
  END IF;

  IF p_roster IS NOT NULL AND jsonb_typeof(p_roster) = 'object' THEN
    v_display := trim(COALESCE(p_roster->>'display_name', ''));
    IF char_length(v_display) = 0 THEN RAISE EXCEPTION 'Roster display name required'; END IF;
    v_initials := left(COALESCE(NULLIF(p_roster->>'initials', ''), upper(left(v_display, 2))), 4);
    v_creds := COALESCE(NULLIF(p_roster->>'credentials_status', ''), 'pending');
    IF v_creds NOT IN ('verified', 'pending', 'unverified') THEN RAISE EXCEPTION 'Invalid credentials_status'; END IF;
    v_avail := COALESCE(NULLIF(p_roster->>'availability_status', ''), 'available');
    IF v_avail NOT IN ('available', 'on_assignment', 'off_today') THEN RAISE EXCEPTION 'Invalid availability_status'; END IF;
    IF jsonb_typeof(p_roster->'language_pairs') = 'array' THEN
      SELECT COALESCE(array_agg(elem), '{}') INTO v_pairs
      FROM (SELECT trim(value) AS elem FROM jsonb_array_elements_text(p_roster->'language_pairs') WHERE trim(value) <> '' LIMIT 12) s;
    END IF;

    IF v_norm_email <> '' THEN
      PERFORM 1 FROM voxrelay.org_roster_members
      WHERE org_id = p_org_id AND lower(trim(email)) = v_norm_email AND status <> 'archived';
      IF FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'duplicate_roster'); END IF;
    END IF;

    INSERT INTO voxrelay.org_roster_members (
      org_id, display_name, initials, email, language_pairs,
      availability_status, credentials_status, status, created_by
    )
    VALUES (
      p_org_id, v_display, v_initials, v_norm_email, v_pairs,
      v_avail, v_creds, CASE WHEN v_norm_email <> '' THEN 'invited' ELSE 'active' END, p_actor
    )
    RETURNING * INTO v_roster_row;
    v_roster_id := v_roster_row.id;
  END IF;

  IF v_norm_email <> '' THEN
    INSERT INTO voxrelay.invitations (org_id, email, role, token_hash, status, expires_at, roster_id)
    VALUES (p_org_id, v_norm_email, p_role, p_token_hash, 'pending', p_expires_at, v_roster_id)
    RETURNING * INTO v_inv_row;

    INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
    VALUES (
      p_actor, p_org_id,
      CASE WHEN v_roster_id IS NOT NULL THEN 'roster' ELSE 'team' END,
      CASE WHEN v_roster_id IS NOT NULL THEN 'interpreter_invited' ELSE 'member_invited' END,
      COALESCE(v_roster_id::text, v_inv_row.id::text),
      'ok',
      jsonb_build_object('role', p_role)
    );
  ELSE
    INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
    VALUES (p_actor, p_org_id, 'roster', 'interpreter_added', v_roster_id::text, 'ok',
      jsonb_build_object('credentials_status', v_roster_row.credentials_status));
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'roster', CASE WHEN v_roster_id IS NOT NULL THEN to_jsonb(v_roster_row) ELSE NULL END,
    'invitation', CASE WHEN v_norm_email <> '' THEN jsonb_build_object(
      'id', v_inv_row.id, 'email', v_inv_row.email, 'role', v_inv_row.role,
      'status', v_inv_row.status, 'expires_at', v_inv_row.expires_at, 'created_at', v_inv_row.created_at
    ) ELSE NULL END
  );
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.reserve_org_invite(
  p_token_hash text,
  p_email text,
  p_lease_seconds integer DEFAULT 120
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_inv voxrelay.invitations%ROWTYPE;
  v_claim uuid;
  v_claim_exp timestamptz;
BEGIN
  IF p_token_hash IS NULL OR length(trim(p_token_hash)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid');
  END IF;
  IF p_email IS NULL OR length(trim(p_email)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_mismatch');
  END IF;

  SELECT * INTO v_inv FROM voxrelay.invitations
  WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'invalid_or_used'); END IF;

  IF v_inv.status = 'accepted' THEN RETURN jsonb_build_object('ok', false, 'code', 'already_redeemed'); END IF;
  IF v_inv.status IN ('revoked', 'expired') THEN RETURN jsonb_build_object('ok', false, 'code', 'revoked'); END IF;
  IF v_inv.expires_at <= now() THEN
    UPDATE voxrelay.invitations SET status = 'expired' WHERE id = v_inv.id;
    RETURN jsonb_build_object('ok', false, 'code', 'expired');
  END IF;
  IF lower(trim(v_inv.email)) IS DISTINCT FROM lower(trim(p_email)) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'email_mismatch');
  END IF;
  IF v_inv.status = 'reserved' AND (v_inv.claim_expires_at IS NULL OR v_inv.claim_expires_at > now()) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'in_progress');
  END IF;

  v_claim := gen_random_uuid();
  v_claim_exp := now() + (LEAST(3600, GREATEST(10, COALESCE(p_lease_seconds, 120))) * interval '1 second');

  UPDATE voxrelay.invitations
  SET status = 'reserved', claim_token = v_claim, claim_expires_at = v_claim_exp
  WHERE id = v_inv.id;

  RETURN jsonb_build_object(
    'ok', true, 'id', v_inv.id, 'org_id', v_inv.org_id, 'email', v_inv.email,
    'role', v_inv.role, 'roster_id', v_inv.roster_id,
    'claim_token', v_claim, 'claim_expires_at', v_claim_exp
  );
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.release_org_invite(
  p_invitation_id uuid,
  p_claim_token uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  IF p_invitation_id IS NULL OR p_claim_token IS NULL THEN RETURN false; END IF;
  UPDATE voxrelay.invitations
  SET status = 'pending', claim_token = NULL, claim_expires_at = NULL
  WHERE id = p_invitation_id AND status = 'reserved' AND claim_token = p_claim_token;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.finalize_org_invite(
  p_invitation_id uuid,
  p_claim_token uuid,
  p_user_id uuid,
  p_contact_email text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_inv voxrelay.invitations%ROWTYPE;
  v_existing_org uuid;
  v_email text;
BEGIN
  IF p_invitation_id IS NULL OR p_user_id IS NULL OR p_claim_token IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('voxrelay_membership:' || p_user_id::text, 0));

  SELECT * INTO v_inv FROM voxrelay.invitations WHERE id = p_invitation_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

  IF v_inv.status = 'accepted' THEN
    IF v_inv.accepted_by = p_user_id THEN
      RETURN jsonb_build_object('ok', true, 'already_finalized', true, 'org_id', v_inv.org_id, 'role', v_inv.role);
    END IF;
    RETURN jsonb_build_object('ok', false, 'code', 'already_redeemed_other_user');
  END IF;

  IF v_inv.status <> 'reserved' OR v_inv.claim_token IS DISTINCT FROM p_claim_token THEN
    RETURN jsonb_build_object('ok', false, 'code', 'lease_lost');
  END IF;

  IF v_inv.role NOT IN ('admin', 'coordinator', 'interpreter') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_role');
  END IF;

  SELECT org_id INTO v_existing_org FROM voxrelay.memberships
  WHERE user_id = p_user_id AND status = 'active' LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'already_in_other_org');
  END IF;

  v_email := lower(trim(COALESCE(NULLIF(p_contact_email, ''), v_inv.email)));

  INSERT INTO voxrelay.memberships (org_id, user_id, role, status, contact_email)
  VALUES (v_inv.org_id, p_user_id, v_inv.role, 'active', v_email)
  ON CONFLICT (org_id, user_id) DO UPDATE SET
    role = EXCLUDED.role, status = 'active', contact_email = EXCLUDED.contact_email;

  IF v_inv.roster_id IS NOT NULL THEN
    UPDATE voxrelay.org_roster_members
    SET user_id = p_user_id, status = 'active', updated_at = now()
    WHERE id = v_inv.roster_id AND org_id = v_inv.org_id AND status <> 'archived';
  ELSE
    UPDATE voxrelay.org_roster_members
    SET user_id = p_user_id, status = 'active', updated_at = now()
    WHERE org_id = v_inv.org_id AND lower(trim(email)) = lower(trim(v_inv.email))
      AND status <> 'archived' AND user_id IS NULL;
  END IF;

  UPDATE voxrelay.invitations
  SET status = 'accepted', token_hash = NULL, claim_token = NULL, claim_expires_at = NULL,
      accepted_by = p_user_id, accepted_at = now()
  WHERE id = v_inv.id;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (p_user_id, v_inv.org_id, 'team', 'org_invite_accepted', v_inv.id::text, 'ok',
    jsonb_build_object('role', v_inv.role));

  RETURN jsonb_build_object('ok', true, 'already_finalized', false, 'org_id', v_inv.org_id, 'role', v_inv.role);
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.accept_org_invite_for_user(
  p_token_hash text,
  p_user_id uuid,
  p_email text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := voxrelay.reserve_org_invite(p_token_hash, p_email, 60);
  IF NOT COALESCE((v_res->>'ok')::boolean, false) THEN RETURN v_res; END IF;
  RETURN voxrelay.finalize_org_invite(
    (v_res->>'id')::uuid,
    (v_res->>'claim_token')::uuid,
    p_user_id,
    p_email
  );
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.update_org_assignment_briefing(
  p_actor uuid,
  p_org_id uuid,
  p_id uuid,
  p_expected_updated_at timestamptz,
  p_briefing text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_cur voxrelay.assignments%ROWTYPE;
  v_row voxrelay.assignments%ROWTYPE;
  v_clean text := trim(COALESCE(p_briefing, ''));
  v_verified_only boolean := true;
  v_next_status text;
  v_next_offer text;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR p_id IS NULL OR p_expected_updated_at IS NULL THEN
    RAISE EXCEPTION 'Invalid briefing update parameters';
  END IF;
  IF char_length(v_clean) > 2000 THEN
    RAISE EXCEPTION 'Briefing exceeds maximum length';
  END IF;

  SELECT verified_only INTO v_verified_only
  FROM voxrelay.org_governance_rules WHERE org_id = p_org_id FOR SHARE;
  v_verified_only := COALESCE(v_verified_only, true);

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active'
    AND role IN ('owner', 'admin', 'coordinator') FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'forbidden'); END IF;

  SELECT * INTO v_cur FROM voxrelay.assignments
  WHERE id = p_id AND org_id = p_org_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

  IF v_cur.status IN ('in_progress', 'completed', 'cancelled') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'immutable_status');
  END IF;

  IF date_trunc('milliseconds', v_cur.updated_at) IS DISTINCT FROM date_trunc('milliseconds', p_expected_updated_at) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'conflict');
  END IF;

  v_next_status := v_cur.status;
  v_next_offer := v_cur.offer_state;
  IF v_cur.status = 'preparation_required' AND v_clean <> '' THEN
    IF v_verified_only AND v_cur.roster_id IS NOT NULL THEN
      PERFORM 1 FROM voxrelay.org_roster_members
      WHERE id = v_cur.roster_id AND org_id = p_org_id AND status = 'active' AND credentials_status = 'verified' FOR SHARE;
      IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter'); END IF;
    ELSIF v_verified_only AND v_cur.owner_id <> p_actor THEN
      PERFORM 1 FROM voxrelay.org_roster_members
      WHERE org_id = p_org_id AND user_id = v_cur.owner_id AND status = 'active' AND credentials_status = 'verified' FOR SHARE;
      IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'unverified_interpreter'); END IF;
    END IF;
    v_next_status := CASE WHEN v_cur.owner_id <> p_actor THEN 'offered' ELSE 'scheduled' END;
    IF v_next_status = 'offered' AND v_next_offer IS NULL THEN v_next_offer := 'pending'; END IF;
  END IF;

  UPDATE voxrelay.assignments
  SET briefing = v_clean,
      briefing_acknowledged_at = CASE WHEN v_clean IS DISTINCT FROM v_cur.briefing THEN NULL ELSE briefing_acknowledged_at END,
      status = v_next_status,
      offer_state = v_next_offer,
      updated_at = GREATEST(clock_timestamp(), v_cur.updated_at + interval '1 millisecond')
  WHERE id = p_id AND org_id = p_org_id
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (p_actor, p_org_id, 'assignments', 'briefing_updated', v_row.ref, 'ok',
    jsonb_build_object('status', v_row.status));

  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.upsert_org_availability_slot(
  p_actor uuid,
  p_org_id uuid,
  p_roster_id uuid,
  p_day_of_week smallint,
  p_status text,
  p_window_label text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_row voxrelay.org_availability_slots%ROWTYPE;
  v_label text := CASE WHEN p_status = 'available' THEN left(trim(COALESCE(p_window_label, '')), 40) ELSE '' END;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR p_roster_id IS NULL
     OR p_day_of_week IS NULL OR p_day_of_week NOT BETWEEN 1 AND 7
     OR p_status IS NULL OR p_status NOT IN ('available', 'off', 'gap') THEN
    RAISE EXCEPTION 'Invalid availability slot parameters';
  END IF;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active'
    AND role IN ('owner', 'admin', 'coordinator') FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'forbidden'); END IF;

  PERFORM 1 FROM voxrelay.org_roster_members
  WHERE id = p_roster_id AND org_id = p_org_id AND status <> 'archived' FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

  INSERT INTO voxrelay.org_availability_slots (org_id, roster_id, day_of_week, status, window_label, updated_by, updated_at)
  VALUES (p_org_id, p_roster_id, p_day_of_week, p_status, v_label, p_actor, now())
  ON CONFLICT (org_id, roster_id, day_of_week) DO UPDATE SET
    status = excluded.status,
    window_label = excluded.window_label,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
  RETURNING * INTO v_row;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result, metadata)
  VALUES (p_actor, p_org_id, 'availability', 'availability_updated', p_roster_id::text, 'ok',
    jsonb_build_object('day_of_week', p_day_of_week, 'status', p_status));

  RETURN jsonb_build_object('ok', true, 'slot', to_jsonb(v_row));
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.revoke_org_invitation(
  p_actor uuid,
  p_org_id uuid,
  p_invitation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_inv voxrelay.invitations%ROWTYPE;
BEGIN
  IF p_actor IS NULL OR p_org_id IS NULL OR p_invitation_id IS NULL THEN
    RAISE EXCEPTION 'Invalid revoke parameters';
  END IF;

  PERFORM 1 FROM voxrelay.memberships
  WHERE org_id = p_org_id AND user_id = p_actor AND status = 'active' AND role IN ('owner', 'admin') FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'forbidden'); END IF;

  UPDATE voxrelay.invitations
  SET status = 'revoked', token_hash = NULL, claim_token = NULL, claim_expires_at = NULL
  WHERE id = p_invitation_id AND org_id = p_org_id AND status IN ('pending', 'reserved')
  RETURNING * INTO v_inv;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;

  INSERT INTO voxrelay.audit_events (actor_id, org_id, area, type, object_ref, result)
  VALUES (p_actor, p_org_id, 'team', 'invitation_revoked', p_invitation_id::text, 'ok');

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Lock down all new/updated functions strictly to service_role.
REVOKE ALL ON FUNCTION voxrelay.create_org_invitation(uuid, uuid, text, text, text, timestamptz, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_org_invitation(uuid, uuid, text, text, text, timestamptz, jsonb) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.reserve_org_invite(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.reserve_org_invite(text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.release_org_invite(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.release_org_invite(uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.finalize_org_invite(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.finalize_org_invite(uuid, uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.accept_org_invite_for_user(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.accept_org_invite_for_user(text, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.update_org_assignment_briefing(uuid, uuid, uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.update_org_assignment_briefing(uuid, uuid, uuid, timestamptz, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.upsert_org_availability_slot(uuid, uuid, uuid, smallint, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.upsert_org_availability_slot(uuid, uuid, uuid, smallint, text, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.revoke_org_invitation(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.revoke_org_invitation(uuid, uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.consume_rate_limit(text, integer, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.consume_rate_limit(text, integer, bigint) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.reserve_access_invite(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.reserve_access_invite(text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.reporting_snapshot(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.reporting_snapshot(uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.save_org_governance_rules(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.save_org_governance_rules(uuid, uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.update_org_member_role(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.update_org_member_role(uuid, uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.create_org_assignment(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_org_assignment(uuid, uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.create_assignment_with_event(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_assignment_with_event(uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) TO service_role;
