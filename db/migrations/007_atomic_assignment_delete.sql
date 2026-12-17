-- Deletion and its durable audit record must commit together. Assignment events
-- are cascade-deleted, so the independent audit record is the deletion trail.
CREATE OR REPLACE FUNCTION voxrelay.delete_assignment_with_audit(p_id uuid, p_actor uuid, p_expected_updated_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = voxrelay, pg_catalog AS $$
DECLARE v_row voxrelay.assignments%ROWTYPE;
BEGIN
  IF p_id IS NULL OR p_actor IS NULL OR p_expected_updated_at IS NULL THEN
    RAISE EXCEPTION 'Invalid assignment deletion';
  END IF;
  SELECT * INTO v_row FROM voxrelay.assignments WHERE id = p_id AND owner_id = p_actor FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
  IF v_row.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'conflict');
  END IF;
  DELETE FROM voxrelay.assignments WHERE id = p_id;
  INSERT INTO voxrelay.audit_events(actor_id, org_id, area, type, object_ref, result)
    VALUES (p_actor, v_row.org_id, 'assignments', 'deleted', v_row.ref, 'ok');
  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE ALL ON FUNCTION voxrelay.delete_assignment_with_audit(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.delete_assignment_with_audit(uuid, uuid, timestamptz) TO service_role;
