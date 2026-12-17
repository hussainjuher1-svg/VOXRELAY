# Implementation report

## Completed in this hardening pass
- Assignment PATCH requires `expected_updated_at`; local and hosted DELETE require the same version token. The React callers send versions and surface conflicts, and the interpreter iframe already sends a version for PATCH. Missing versions are rejected and stale versions return 409.
- Hosted deletion uses migration 007: owner and version are checked under a row lock, then deletion and an independent deletion audit record are committed together. The assignment's child events are cascade-deleted, consistent with the existing hosted schema. Migration 007 has **not** been applied to any live database.
- Terminology language inputs are trimmed and Unicode-normalized. Long English language names recognized by the runtime's CLDR data are stored as standard codes; unknown over-limit names are rejected rather than truncated. All current iframe language names fit the existing limit. No iframe layout was changed.
- Local organization offer fields are explicitly rejected until local membership authorization is implemented, instead of being silently ignored.

## Verification
- `npx tsc -b`: passed.
- `npm run lint`: passed.
- `npm test`: passed, 53 files / 314 tests. The first full run exposed an outdated validation test; it was updated to require the version token and the suite was rerun successfully.
- `npm run build`: passed with the existing large-chunk warning.
- Hosted deletion migration was exercised in PGlite, including permissions, stale versions and audit failure rollback; hosted API behavior was tested with mocked Supabase. Neither is a live hosted or real PostgreSQL integration test.

## Still not completed
- Idempotent assignment creation is not implemented in either local or hosted mode; callers must not assume retries are safe.
- Report queries still have a 10,000-row per-dataset safety cap and do not have snapshot consistency. They fail closed when the cap or detectable concurrent changes occur; this is not the requested scalable snapshot solution.
- Local organizations/memberships and the two-account offer-to-close-out and cross-organization denial tests are not implemented. The local guard returns 501 for organization assignment creation.
- Full browser, real hosted integration and real PostgreSQL migration tests remain unverified. Existing interpreter device checks, support, billing, rates and availability also remain partially implemented as documented in earlier progress entries.

## Owner action and constraints
- Verify the historical service-role credential exposure documented in HANDOFF.md and rotate the credential if necessary; do not share credentials in chat.
- No production data, live migrations, deployment, or merge was performed. A disposable real PostgreSQL environment is needed to supplement PGlite migration tests.
