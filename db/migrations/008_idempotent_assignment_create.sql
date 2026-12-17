-- Service-only per-actor key ledger. A single transaction reserves the key,
-- creates assignment+event, and stores the original response. Row conflicts
-- serialize concurrent requests; retries return the original creation record.
CREATE TABLE IF NOT EXISTS voxrelay.assignment_create_keys (
  actor_id uuid NOT NULL,
  key_hash text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  assignment_id uuid,
  original_json jsonb,
  PRIMARY KEY (actor_id, key_hash)
);
REVOKE ALL ON TABLE voxrelay.assignment_create_keys FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION voxrelay.forget_deleted_assignment_create_snapshot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = voxrelay, pg_catalog AS $$
BEGIN
  UPDATE voxrelay.assignment_create_keys SET original_json = NULL, assignment_id = NULL WHERE assignment_id = OLD.id;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION voxrelay.forget_deleted_assignment_create_snapshot() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS assignment_create_key_forget_on_delete ON voxrelay.assignments;
CREATE TRIGGER assignment_create_key_forget_on_delete AFTER DELETE ON voxrelay.assignments
  FOR EACH ROW EXECUTE FUNCTION voxrelay.forget_deleted_assignment_create_snapshot();

CREATE OR REPLACE FUNCTION voxrelay.create_assignment_idempotent(p_actor uuid, p_record jsonb, p_key_hash text, p_payload_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = voxrelay, pg_catalog AS $$
DECLARE
  v_entry voxrelay.assignment_create_keys%ROWTYPE;
  v_result jsonb;
  v_org uuid := NULLIF(p_record->>'org_id', '')::uuid;
  v_owner uuid := (p_record->>'owner_id')::uuid;
  v_inserted integer;
BEGIN
  IF p_actor IS NULL OR v_owner IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$' OR p_payload_hash !~ '^[0-9a-f]{64}$'
     OR p_key_hash IS NULL OR p_payload_hash IS NULL THEN RAISE EXCEPTION 'Invalid idempotency key'; END IF;
  -- Recheck authorization on replay as well as creation, holding membership
  -- locks until commit, so removed staff cannot retrieve the stored snapshot.
  IF v_org IS NULL THEN
    IF v_owner <> p_actor THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
  ELSE
    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = p_actor
      AND status = 'active' AND role IN ('owner','admin','coordinator') FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = v_owner AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
  END IF;
  INSERT INTO voxrelay.assignment_create_keys(actor_id, key_hash, payload_hash)
    VALUES (p_actor, p_key_hash, p_payload_hash) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  SELECT * INTO v_entry FROM voxrelay.assignment_create_keys WHERE actor_id = p_actor AND key_hash = p_key_hash FOR UPDATE;
  IF v_entry.payload_hash <> p_payload_hash THEN RETURN jsonb_build_object('ok', false, 'code', 'conflict'); END IF;
  IF v_inserted = 0 THEN
    IF v_entry.original_json IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'deleted'); END IF;
    RETURN jsonb_build_object('ok', true, 'assignment', v_entry.original_json);
  END IF;
  v_result := voxrelay.create_assignment_with_event(p_actor, p_record);
  IF NOT COALESCE((v_result->>'ok')::boolean, false) THEN
    DELETE FROM voxrelay.assignment_create_keys WHERE actor_id = p_actor AND key_hash = p_key_hash;
    RETURN v_result;
  END IF;
  UPDATE voxrelay.assignment_create_keys SET assignment_id = (v_result->'assignment'->>'id')::uuid,
    original_json = v_result->'assignment' WHERE actor_id = p_actor AND key_hash = p_key_hash;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION voxrelay.create_assignment_idempotent(uuid,jsonb,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_assignment_idempotent(uuid,jsonb,text,text) TO service_role;
