-- Migration 011: Persist assistant feedback safely in voxrelay schema (service_role only).
CREATE TABLE IF NOT EXISTS voxrelay.assistant_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode TEXT NOT NULL CHECK (mode IN ('ask', 'research')),
  rating TEXT NOT NULL,
  question_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE voxrelay.assistant_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE voxrelay.assistant_feedback FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE voxrelay.assistant_feedback TO service_role;
