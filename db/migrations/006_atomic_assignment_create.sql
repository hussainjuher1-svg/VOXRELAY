-- Service-only creation: re-check active organization membership and commit the
-- assignment and event together. Inputs originate from the validated API.
CREATE OR REPLACE FUNCTION voxrelay.create_assignment_with_event(p_actor uuid, p_record jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = voxrelay, pg_catalog AS $$
DECLARE
  v_row voxrelay.assignments%ROWTYPE;
  v_org uuid := NULLIF(p_record->>'org_id', '')::uuid;
  v_owner uuid := (p_record->>'owner_id')::uuid;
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
    -- Lock both membership rows so removal cannot race the creation decision.
    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = p_actor
      AND status = 'active' AND role IN ('owner', 'admin', 'coordinator') FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
    PERFORM 1 FROM voxrelay.memberships WHERE org_id = v_org AND user_id = v_owner
      AND status = 'active' FOR SHARE;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'not_found'); END IF;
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
  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;
REVOKE ALL ON FUNCTION voxrelay.create_assignment_with_event(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.create_assignment_with_event(uuid, jsonb) TO service_role;
