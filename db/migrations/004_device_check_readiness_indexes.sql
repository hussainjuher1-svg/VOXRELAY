-- Support bounded readiness evidence lookups for linked and time-window checks.
CREATE INDEX IF NOT EXISTS idx_device_checks_readiness_assignment
  ON voxrelay.device_checks (user_id, result, assignment_id);
CREATE INDEX IF NOT EXISTS idx_device_checks_readiness_time
  ON voxrelay.device_checks (user_id, result, created_at);
