-- Migration 003: Production database hardening
-- - Partial unique & hot-path composite indexes
-- - Financial and duration CHECK constraints
-- - Append-only audit_events immutability trigger
-- - Bounded rate_events growth via in-lock pruning and prune_rate_events() RPC
-- Idempotent and safe to re-run.

-- 1. Unique & hot-path lookup indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_voxrelay_access_requests_invite_hash
  ON voxrelay.access_requests(invite_token_hash)
  WHERE invite_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_voxrelay_access_requests_email
  ON voxrelay.access_requests(lower(email));

CREATE INDEX IF NOT EXISTS idx_voxrelay_access_requests_status_created
  ON voxrelay.access_requests(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_voxrelay_access_requests_claim_exp
  ON voxrelay.access_requests(claim_expires_at)
  WHERE status = 'reserved';

CREATE INDEX IF NOT EXISTS idx_voxrelay_terms_owner_org
  ON voxrelay.terms(owner_id, org_id);

CREATE INDEX IF NOT EXISTS idx_voxrelay_term_versions_term
  ON voxrelay.term_versions(term_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_voxrelay_resources_owner_org
  ON voxrelay.resources(owner_id, org_id);

CREATE INDEX IF NOT EXISTS idx_voxrelay_support_requests_req_org
  ON voxrelay.support_requests(requester_id, org_id, status);

CREATE INDEX IF NOT EXISTS idx_voxrelay_support_messages_req
  ON voxrelay.support_messages(request_id, created_at);

CREATE INDEX IF NOT EXISTS idx_voxrelay_audit_actor_created
  ON voxrelay.audit_events(actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_voxrelay_consents_user
  ON voxrelay.consents(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_voxrelay_assignment_links_assignment
  ON voxrelay.assignment_links(assignment_id);

CREATE INDEX IF NOT EXISTS idx_voxrelay_session_docs_author_org
  ON voxrelay.session_docs(author_id, org_id);

CREATE INDEX IF NOT EXISTS idx_voxrelay_followups_assignment_assignee
  ON voxrelay.followups(assignment_id, assignee_id);

CREATE INDEX IF NOT EXISTS idx_voxrelay_invitations_email
  ON voxrelay.invitations(lower(email), status);

CREATE INDEX IF NOT EXISTS idx_voxrelay_rate_events_created
  ON voxrelay.rate_events(created_at);

-- 2. Domain & financial integrity CHECK constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'billing_records_non_negative_check'
      AND conrelid = 'voxrelay.billing_records'::regclass
  ) THEN
    ALTER TABLE voxrelay.billing_records
      ADD CONSTRAINT billing_records_non_negative_check
      CHECK (minutes >= 0 AND rate_cents >= 0 AND amount_cents >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'billing_settings_rate_non_negative_check'
      AND conrelid = 'voxrelay.billing_settings'::regclass
  ) THEN
    ALTER TABLE voxrelay.billing_settings
      ADD CONSTRAINT billing_settings_rate_non_negative_check
      CHECK (rate_cents >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'assignments_duration_positive_check'
      AND conrelid = 'voxrelay.assignments'::regclass
  ) THEN
    ALTER TABLE voxrelay.assignments
      ADD CONSTRAINT assignments_duration_positive_check
      CHECK (duration_minutes IS NULL OR duration_minutes > 0);
  END IF;
END $$;

-- 3. Append-only audit_events immutability
CREATE OR REPLACE FUNCTION voxrelay.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'voxrelay.audit_events is append-only; % is not permitted.', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_voxrelay_audit_events_immutable ON voxrelay.audit_events;
CREATE TRIGGER trg_voxrelay_audit_events_immutable
  BEFORE UPDATE OR DELETE ON voxrelay.audit_events
  FOR EACH ROW
  EXECUTE FUNCTION voxrelay.prevent_audit_mutation();

REVOKE ALL ON FUNCTION voxrelay.prevent_audit_mutation() FROM PUBLIC, anon, authenticated;

-- 4. Bounded rate_events growth: scheduled prune RPC + per-bucket pruning in consume_rate_limit
CREATE OR REPLACE FUNCTION voxrelay.prune_rate_events(
  p_older_than INTERVAL DEFAULT INTERVAL '24 hours'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM voxrelay.rate_events
  WHERE created_at < now() - COALESCE(p_older_than, INTERVAL '24 hours');
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

CREATE OR REPLACE FUNCTION voxrelay.consume_rate_limit(
  p_key_hash TEXT,
  p_max_requests INTEGER,
  p_window_ms BIGINT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE
  v_count INTEGER;
  v_since TIMESTAMPTZ;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_key_hash));
  v_since := now() - ((p_window_ms::DOUBLE PRECISION / 1000.0) * INTERVAL '1 second');

  DELETE FROM voxrelay.rate_events
  WHERE key_hash = p_key_hash
    AND created_at < v_since;

  SELECT COUNT(*)::INTEGER INTO v_count
  FROM voxrelay.rate_events
  WHERE key_hash = p_key_hash
    AND created_at >= v_since;

  IF v_count >= p_max_requests THEN
    RETURN false;
  END IF;

  INSERT INTO voxrelay.rate_events (key_hash, created_at)
  VALUES (p_key_hash, now());

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.prune_rate_events(INTERVAL) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.prune_rate_events(INTERVAL) TO service_role;

REVOKE ALL ON FUNCTION voxrelay.consume_rate_limit(TEXT, INTEGER, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.consume_rate_limit(TEXT, INTEGER, BIGINT) TO service_role;
