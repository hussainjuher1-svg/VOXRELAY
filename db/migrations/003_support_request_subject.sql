-- Migration 003: Persist the human support ticket subject on the request row.
-- Migration 002-era hosted tickets stored the subject only inside the first
-- support_messages body, so the Support queue listed every ticket with an
-- undefined subject. Additive only; safe to re-run.

ALTER TABLE voxrelay.support_requests
  ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT '';
