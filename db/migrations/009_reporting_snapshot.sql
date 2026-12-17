-- One SQL statement means one MVCC statement snapshot for all report inputs.
-- JSON aggregation bypasses PostgREST's per-request row limit. Only fields
-- required for reporting are returned, never notes or document content.
CREATE OR REPLACE FUNCTION voxrelay.reporting_snapshot(p_actor uuid, p_org uuid, p_kind text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = voxrelay, pg_catalog AS $$
WITH allowed AS MATERIALIZED (
  SELECT 1 WHERE p_actor IS NOT NULL AND p_kind IN ('quality', 'reports') AND (
    p_org IS NULL OR EXISTS (
      SELECT 1 FROM voxrelay.memberships m WHERE m.org_id = p_org AND m.user_id = p_actor AND m.status = 'active'
      AND (m.role IN ('owner','admin') OR (p_kind = 'reports' AND m.role = 'coordinator'))
    )
  )
), scoped AS MATERIALIZED (
  SELECT a.id, a.ref, a.owner_id, a.status, a.start_at, a.started_at, a.ended_at,
    a.exception_category, a.duration_minutes, a.language_pair, a.modality
  FROM voxrelay.assignments a WHERE EXISTS (SELECT 1 FROM allowed)
    AND CASE WHEN p_org IS NULL THEN a.owner_id = p_actor ELSE a.org_id = p_org END
), completed AS MATERIALIZED (SELECT * FROM scoped WHERE status = 'completed')
SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM allowed) THEN NULL ELSE jsonb_build_object(
  'assignments', COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM completed a), '[]'::jsonb),
  'events', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'assignment_id', e.assignment_id, 'type', e.type, 'created_at', e.created_at) ORDER BY e.id)
    FROM voxrelay.assignment_events e JOIN completed a ON a.id = e.assignment_id WHERE e.type = 'closed_out'), '[]'::jsonb) ELSE '[]'::jsonb END,
  'checks', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'user_id', d.user_id, 'assignment_id', d.assignment_id, 'result', d.result, 'created_at', d.created_at) ORDER BY d.id)
    FROM voxrelay.device_checks d WHERE d.result = 'pass' AND EXISTS (SELECT 1 FROM completed a WHERE a.owner_id = d.user_id)), '[]'::jsonb) ELSE '[]'::jsonb END,
  'docs', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'assignment_id', d.assignment_id, 'status', d.status) ORDER BY d.id)
    FROM voxrelay.session_docs d JOIN completed a ON a.id = d.assignment_id), '[]'::jsonb) ELSE '[]'::jsonb END,
  'followups', CASE WHEN p_kind = 'quality' THEN COALESCE((SELECT jsonb_agg(jsonb_build_object(
     'id', f.id, 'due_date', f.due_date, 'status', f.status) ORDER BY f.id)
    FROM voxrelay.followups f WHERE CASE WHEN p_org IS NULL THEN f.proposer_id = p_actor OR f.assignee_id = p_actor ELSE f.org_id = p_org END), '[]'::jsonb) ELSE '[]'::jsonb END
) END;
$$;
REVOKE ALL ON FUNCTION voxrelay.reporting_snapshot(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION voxrelay.reporting_snapshot(uuid,uuid,text) TO service_role;
