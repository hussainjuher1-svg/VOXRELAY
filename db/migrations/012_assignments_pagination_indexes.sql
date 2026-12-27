-- Composite keyset pagination indexes matching GET /api/assignments ordering
-- (equality filter column first, then ORDER BY start_at ASC, id ASC).
CREATE INDEX IF NOT EXISTS idx_voxrelay_assignments_owner_start_id
  ON voxrelay.assignments (owner_id, start_at ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_voxrelay_assignments_org_start_id
  ON voxrelay.assignments (org_id, start_at ASC, id ASC)
  WHERE org_id IS NOT NULL;
