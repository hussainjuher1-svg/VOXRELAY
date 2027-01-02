-- Server-enforced assignment start readiness and immutable readiness overrides.
-- Applies after 014. This migration intentionally requires an approved deployment.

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
  v_ready boolean := false;
  v_reason text;
  v_role text;
BEGIN
  IF p_id IS NULL OR p_owner_id IS NULL OR p_expected_updated_at IS NULL
     OR p_event_type IS NULL OR jsonb_typeof(p_patch) IS DISTINCT FROM 'object'
     OR p_patch - ARRAY['status','offer_state','started_at','ended_at','start_at',
       'duration_minutes','exception_category','checklist','personal_note',
       'briefing_acknowledged_at','updated_at'] <> '{}'::jsonb
     OR NOT (p_patch ? 'updated_at') OR p_event_type NOT IN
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
    SELECT role INTO v_role FROM voxrelay.memberships
    WHERE org_id = v_cur.org_id AND user_id = p_owner_id AND status = 'active';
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

  IF p_event_type = 'session_started' THEN
    SELECT
      (
        NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(COALESCE(v_cur.checklist, '[]'::jsonb)) AS item
          WHERE COALESCE(item->>'done', 'false') <> 'true'
        )
        AND EXISTS (
          SELECT 1 FROM voxrelay.device_checks dc
          WHERE dc.user_id = v_cur.owner_id
            AND dc.result = 'pass'
            AND (
              dc.assignment_id = v_cur.id
              OR (
                v_cur.start_at IS NOT NULL
                AND dc.created_at <= v_cur.start_at
                AND dc.created_at >= v_cur.start_at - interval '24 hours'
              )
            )
        )
      ) INTO v_ready;

    IF NOT v_ready THEN
      v_reason := NULLIF(trim(COALESCE(p_metadata->>'readiness_override_reason', '')), '');
      IF v_reason IS NULL OR char_length(v_reason) < 10 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'readiness_required');
      END IF;
      IF v_cur.org_id IS NULL THEN
        IF p_owner_id <> v_cur.owner_id THEN
          RETURN jsonb_build_object('ok', false, 'code', 'override_forbidden');
        END IF;
      ELSE
        IF v_role NOT IN ('owner', 'admin', 'coordinator') THEN
          RETURN jsonb_build_object('ok', false, 'code', 'override_forbidden');
        END IF;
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

  IF p_event_type = 'session_started' AND NOT v_ready THEN
    INSERT INTO voxrelay.audit_events
      (actor_id, org_id, area, type, object_ref, result, policy_version, metadata)
    VALUES
      (p_owner_id, v_cur.org_id, 'assignments', 'readiness_override', v_cur.ref, 'ok', 1,
       jsonb_build_object('reason', v_reason, 'readiness', 'not_ready'));
  END IF;

  RETURN jsonb_build_object('ok', true, 'assignment', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.apply_assignment_transition(uuid, uuid, timestamptz, jsonb, text, jsonb) TO service_role;
