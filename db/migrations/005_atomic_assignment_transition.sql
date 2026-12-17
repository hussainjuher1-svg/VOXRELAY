-- Service-only compare-and-swap update with event insertion in one transaction.
-- The API validates the action, patch and authenticated owner before calling.
CREATE OR REPLACE FUNCTION voxrelay.apply_assignment_transition(
  p_id uuid, p_owner_id uuid, p_expected_updated_at timestamptz,
  p_patch jsonb, p_event_type text, p_metadata jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = voxrelay, pg_catalog
AS $$
DECLARE v_row voxrelay.assignments%ROWTYPE;
BEGIN
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR
     p_patch - ARRAY['status','offer_state','started_at','ended_at','start_at',
       'duration_minutes','exception_category','checklist','personal_note','updated_at'] <> '{}'::jsonb OR
     NOT (p_patch ? 'updated_at') OR p_event_type NOT IN
       ('offer_accepted','offer_declined','preparation_started','marked_ready',
        'rescheduled','session_started','closed_out','cancelled','preparation_updated') THEN
    RAISE EXCEPTION 'Invalid assignment transition';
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
    updated_at = (p_patch->>'updated_at')::timestamptz
  WHERE id = p_id AND owner_id = p_owner_id AND updated_at = p_expected_updated_at
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'conflict'); END IF;
  INSERT INTO voxrelay.assignment_events(assignment_id, actor_id, type, metadata)
    VALUES (p_id, p_owner_id, p_event_type, COALESCE(p_metadata, '{}'::jsonb));
  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;
REVOKE ALL ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) TO service_role;
