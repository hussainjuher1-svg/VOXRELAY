# VoxRelay implementation progress

Branch: `arena/ba862dbf-voxrelay`. Work remains on the existing Arena branch; no branch switch, production migration, deployment, or merge.

## Initial inspection and baseline

- `PROGRESS.md` did not previously exist. `README.md` and the latest `HANDOFF.md` were reviewed against the current working tree.
- The previous session's migrations 004–006, version checks, assignment transactions, readiness changes, checklist component, reporting hardening and tests **are present as pre-existing uncommitted work**, although they were not in pushed commit `0108bc1`. They are not proven deployed. The checklist component is not routed from the primary iframe workspace.
- `npx tsc -b`: passed. `npm run lint`: passed. `npm test`: 51 files / 303 tests passed. `npm run build`: passed with large-chunk warning. Baseline used the existing working tree and PGlite, not live Supabase; no live database was touched.
- The interpreter and organization iframe scripts contain sample data. The privacy notes screen uses browser speech recognition and browser-local typed notes. Organization local mode is not yet equivalent to hosted.
- A reported historic credential exposure requires owner verification/rotation; no credential was copied or used during this work.

## Task tracking

- Phase 1 — disable speech dictation: **done**. The Private notes screen keeps its layout, shows dictation unavailable, and retains typed notes. `npx vitest run tests/interpreter-workspace-preview.test.ts`: 5 passed; verifies disabled control, no speech-recognition references, typed line and browser-local note persistence. This is JSDOM coverage, not a real-browser run.
- Phase 2 — assignment transactions, conflict detection, readiness queries and error handling: **partially implemented and covered by existing tests**, but not fully complete: hosted creation/PATCH use migrations 005/006; local create/PATCH/delete are transactional. Hosted deletion is unsupported, other write paths and errors require review. Checklist UI exists in an unrouted React component and is not an end-to-end feature.
- Phase 3 — interpreter workspace: **in progress**. Terminology now loads, adds and removes account terms through `/api/terms`; overview and sessions now list account assignments and can create them; transitions, checklist, device/support/billing and weekly availability/rates remain incomplete.
- Phase 4 — local organization memberships and two-account organization workflow: **not started**.
- Phase 5 — full browser flows, denial tests and disposable real-PostgreSQL migrations: **not complete**. Existing migration tests use PGlite unless explicit disposable Postgres is configured; component and API tests do not prove full flows.

## Safety

No production data, live migrations, deployments, or merges. Only synthetic test data in local disposable storage. Report incomplete work and required follow-up in `REPORT.md`.

## Hosted session-event isolation and read errors

- Fixed a cross-organization access flaw in hosted session events: staff access now requires the assignment's organization to match the active membership for both query and body assignment IDs. A lookup failure returns an error rather than a false 404.
- Assignment detail and offer-target database read errors now surface as errors rather than being treated as missing records.
- `npx vitest run tests/supabase-production-flows.test.js`: 19 passed, including same-org allow, cross-org GET/POST denial (including body mismatch), and injected read failures. Mocked hosted client only; real staging remains unverified.

## Interpreter terminology integration

- Kept the supplied iframe layout but connected terminology list/create/delete to `/api/terms`, with safe DOM text rendering, loading/error feedback and same-origin credentials. The language picker includes an all-terms view and recognizes common language codes; unrecognized or too-long names still require product-level normalization. Other preview screens and notes helpers still contain samples.
- `npx vitest run tests/interpreter-terminology-api.test.ts tests/interpreter-workspace-preview.test.ts tests/api-security.test.js`: 13 passed. The UI test uses JSDOM and a synthetic API; existing SQLite test covers cross-user deletion isolation. Hosted integration and real-browser reload/denial tests remain outstanding.
- Corrected the Private notes help copy to say dictation is unavailable.

## Interpreter assignment list and creation

- Replaced the interpreter overview/session fictional assignment array with authenticated `/api/assignments` list data, added loading/error/empty states and a timing-only assignment creation form, while preserving the existing iframe layout. User-provided strings render escaped. Rates and other preview screens remain unfinished.
- `npx vitest run tests/interpreter-assignments-api.test.ts tests/interpreter-workspace-preview.test.ts tests/interpreter-terminology-api.test.ts`: 9 passed. UI uses a mocked API in JSDOM; server ownership is separately covered by local API security tests. Real-browser, hosted, transitions and checklist end-to-end verification remain outstanding.

### Interpreter session actions and checklist (partial phases 2–3)
- Connected the iframe session details to versioned assignment PATCH actions: offer acceptance/decline, readiness, rescheduling, session start, cancellation and close-out. Added checklist add/tick/remove controls using text-safe rendering, feedback and conflict reloads. This uses the existing server readiness policy; starting remains advisory rather than readiness-gated.
- Verification: `npx vitest run tests/interpreter-assignments-api.test.ts tests/interpreter-workspace-preview.test.ts tests/assignment-lifecycle.test.js --reporter=dot` passed (3 files, 20 tests). The new iframe coverage mocks the API; it is not an end-to-end browser or hosted integration test. API version tokens are still optional for other callers, and real device-check persistence is not yet connected.

### Verification and current handoff
- Re-ran `npx tsc -b`, `npm run lint`, `npm test` (53 files / 309 tests), and `npm run build`: all passed. Build warns about large chunks.
- Added `REPORT.md` with completed work, test limitations, remaining phases, and owner actions. This is a partial implementation, not completion of the requested end-to-end plan; no live migrations, deployment, production data, or merge were performed.

### Required assignment versions (backend hardening)
- PATCH now requires `expected_updated_at`; local DELETE also requires it and compares atomically. Updated React assignment and device-check callers, including conflict feedback. The existing iframe already supplied PATCH versions; its layout is unchanged.
- Focused tests passed: assignment lifecycle, mocked hosted flows and checklist UI (33 tests). Hosted DELETE is not yet implemented; do not interpret this as completed hosted deletion.

### Hosted versioned deletion
- Added service-only migration 007 and hosted owner-only DELETE. Version checking, deletion, and a durable independent audit entry occur atomically. Existing assignment events are cascade-deleted, as in the hosted schema. No migration was applied live.
- Focused mocked hosted and PGlite migration tests passed (2 files, 23 tests), including denied access, stale version, and audit-failure rollback. This does not establish real hosted execution.

### Terminology language input and local offer fail-closed
- Normalize terminology language inputs to NFC and trim whitespace; recognized long English CLDR names are saved as standard language codes, while unknown over-limit names are rejected rather than truncated. A test checks every current iframe language choice fits the 24-code-point API limit; the iframe layout was not changed.
- Until local memberships and offer authorization exist, reject local organization/assignee creation explicitly rather than silently creating a personal assignment. This is a safety guard, not the requested local organization implementation.
- Focused terminology/security tests passed (9 tests), and local assignment lifecycle tests passed (14 tests).

### Hardening verification and remaining scope
- `npx tsc -b`, `npm run lint`, `npm test` (53 files, 314 tests), and `npm run build` passed. The first full test run caught an outdated schema test; updated it and reran successfully. Build retains the large-chunk warning.
- Hosted idempotent creation, snapshot-consistent uncapped reporting, and local organization/membership workflows remain unimplemented; see `REPORT.md`. Local organization offer requests fail closed instead of silently becoming personal assignments. No live migration, production access, deployment or merge.

### Idempotent assignment creation
- Added opt-in `Idempotency-Key` handling for local SQLite and service-only hosted RPC migration 008. Keys are scoped per actor; validated/defaulted payload hashes distinguish mismatches; matching retries return the immutable original response without creating another event. SQLite uses `BEGIN IMMEDIATE`, and hosted keys serialize via a unique row lock in the same transaction as creation and event insertion.
- Deleting an assignment clears the stored response while retaining a tombstone; subsequent matching retries return 410, preventing deleted sensitive content from being replayed. Requests without a key remain non-idempotent for backward compatibility; see README for the explicit contract. No iframe layout was changed.
- Focused SQLite, mocked hosted and PGlite migration tests passed (3 files, 40 tests); no real Postgres, staging, or production migration was run. HANDOFF credential verification/rotation remains mandatory before any real-environment migration.

### Snapshot-consistent report inputs
- Replaced hosted multi-request pagination and its 10,000-row ceiling with service-only migration 009. One SQL statement authorizes scope and JSON-aggregates the minimum report fields within one MVCC statement snapshot; PostgREST row pagination no longer truncates report inputs. The API computes the existing indicators from those inputs. SQLite quality reads are grouped in one explicit read transaction; the local summary already uses one SELECT.
- Focused tests passed (3 files, 37 tests), including a PGlite dataset of 10,005 completed assignments, scoped access, service-only privileges and mocked hosted failures. This still materializes report inputs in database/API memory; it is not a constant-memory or server-side numerical aggregation solution and has not been load-tested. Migration 009 has not been applied in any real environment.

### Final verification for keyed creation and reporting
- `npx tsc -b`, `npm run lint`, `npm test` (53 files / 315 tests) and `npm run build` passed; build retains the existing large-chunk warning. Improved missed-reference calculation to avoid repeated linear membership scans, and updated current README/roadmap claims.
- Local organizations/memberships and two-account offer lifecycle/cross-org denial tests were not started; local organization assignment creation remains fail-closed. Existing clients still need to supply stable idempotency keys. Report input materialization requires load testing.
- `HANDOFF.md` service-role credential exposure must be checked and the key rotated if appropriate **before** running migrations against real PostgreSQL/staging. Only SQLite, mocked services and disposable PGlite were used; no production, real staging, deployment, or merge.

### Local organization assignment slice (partial parity)
- Added local membership schema with active-membership uniqueness, session membership resolution, backfill for existing local org-admin accounts, and membership creation during organization-admin invite signup. Added org/offer fields and assignment events to SQLite.
- Local assignment create/list/detail and mutation now enforce active organization membership, staff permissions and owner-only mutation, including private checklist/note redaction for staff. Creation and transition events are transactionally recorded with the assignment. A disposable SQLite test seeds two organizations and three local accounts and exercises offer → accept → ready → start → close-out, plus cross-org GET/POST/PATCH/DELETE denial and same-org staff privacy.
- Full checks passed after this slice: `npx tsc -b`, `npm run lint`, `npm test` (53 files / 316 tests), `npm run build` (large-chunk warning). These are handler tests with synthetic SQLite fixtures, not real browser or hosted integration. Membership administration/invitation flows and broader hosted isolation parity are not yet implemented; the tests seed members directly.

### Current scope and handoff
- Updated `REPORT.md` to distinguish the tested local assignment slice from incomplete membership administration, retry-safe clients, React route unification, broader persistence work and README cleanup. No real browser, hosted integration or real PostgreSQL verification was performed.

### README consolidation
- Replaced the interleaved long README with one current repository guide: route/iframe versus `AssignmentsPage` distinction, setup, security boundary, local organization limitations, mandatory assignment versions, keyed-retry caveats and migrations 005–009. Documentation checked against current routes and handlers; no runtime behavior changed.

### Strict assignment timestamp validation
- Assignment create/reschedule now require a complete Gregorian ISO date-time with seconds and explicit `Z` or `±HH:MM`, optional fractional seconds, and valid calendar/time/offset ranges. Rejects rollover dates, leap seconds, timezone-less and locale formats. README describes the supported profile.
- Focused validation/local lifecycle tests passed (20 tests); full `npx tsc -b`, `npm run lint`, `npm test` (53 files / 317 tests), and `npm run build` passed; build retains the large-chunk warning. Tests are unit/synthetic SQLite, not hosted/browser verification.

### Local organization-linked interpreter signup (partial parity)
- Local signup now creates an active interpreter membership when redeeming an already-approved organization-linked interpreter access request, rather than discarding its organization. A synthetic SQLite test covers signup and subsequent session membership resolution. The previously added three-account lifecycle test covers offer through close-out and cross-org GET/POST/PATCH/DELETE denials with seeded memberships.
- Local member invitation issuance and administration, and broader organization resource parity, are not implemented; an approved linked invitation was seeded directly for this test. Full `npx tsc -b`, `npm run lint`, `npm test` (53 files / 318 tests), and `npm run build` passed; build retains its large-chunk warning.

### Assignment creation client keys
- React creation, React ICS import and the interpreter iframe now send per-attempt idempotency keys. A retry with the same details reuses the in-memory key; success clears it. Partial/failed ICS imports retain unsaved slots. Conflict responses surface errors rather than silently issuing a new key. Keys are lost on reload; uncertain outcomes after reload still need reconciliation.
- React and iframe JSDOM tests cover network failure, same-key retry and visible 409; ICS import key behavior has not been independently tested. `npx tsc -b`, `npm run lint`, `npm test` (53 files / 320 tests), and `npm run build` passed; build retains a large-chunk warning. No real browser or hosted test was performed.

### React assignment route integration
- `/app/assignments` and `/app/assignments/:id` now render `AssignmentsPage` directly; the latter filters to the requested account assignment. Added accept/decline and cancel buttons, a visible read-error/retry state and a missing-assignment state. Existing session-focus routes remain React; other workspace routes still use iframes. The React assignment page does not yet expose iframe rescheduling or organization-wide assignment management.
- A JSDOM route test with mocked authentication/API verifies the routed checklist and read-error state; this is not a real browser test. Full `npx tsc -b`, `npm test` (54 files / 322 tests) and `npm run build` passed. The initial lint run caught a memoization dependency issue; fixed it, then lint, typecheck, build and focused route tests passed. Build retains the large-chunk warning.

## Saved state — 2026-12-25 end of session (everything committed, merged, deployed)

- Branch `arena/e25f5a78-voxrelay` HEAD `e2f46f9` was pushed and merged to `main` via PR #22 (merge commit `6a96c3b34860f3a7919f08eb9f86651c47daa5e6`, merged 2026-12-25T01:49:08Z): https://github.com/hussainjuher1-svg/VOXRELAY/pull/22
- Commits shipped in PR #22: `a639590` Boundaries lucid glass; `3430e9c` Desk Index micro-typography; `e2f46f9` split-sanctuary "Handles every prep detail" showcase (`src/components/HeidiCapabilityDrum.tsx`, `src/components/heidi-drum.css`, 5 photos in `src/assets/desk-workflows/sanctuary-*.jpg`, screenshots in `screenshots/sanctuary-*.png`).
- Final gates on ship code: typecheck 0, lint 0, vitest 62 files / 399 tests passed, production build 0; browser verification 31/31. PR checks: `verify`, `Vercel`, `Vercel Preview Comments` pass; `Supabase Preview` skipping; `audit` fails on Phase-3 browser acceptance — identical pre-existing failure on PRs #18–#21 (Phases 1–2, lint, tests, build pass), tracked as a separate environment fix, not a regression from this work.
- Vercel production deployment `dpl_CMzqfMRgyxPUjyRf9iakKsKfFXUs` (project `voxrelay` `prj_TOykpJnzGxOz7UAB78yDY5GDESzp`, team `team_9wgJVkyNt2rwC97YAjnRToSQ`) is READY + PROMOTED for merge commit `6a96c3b`. Live links: https://voxrelay-ten.vercel.app · https://voxrelay-hussainjuher1-5327.vercel.app · https://voxrelay-ey56jzu54-hussainjuher1-5327.vercel.app
- Standing design constraints preserved: `#purpose` NO-row arcs with no visible guide line and larger type; Boundaries strict spec (forest `#1E523F` icons-only, no italics/traffic-lights/eyebrow badges, `#C2593A` + `#E0D2BE` rule, dark X `#E28566`, Oxford comma, "Export and erasure"); Desk Index micro-typography only; sanctuary section zero italics, zero monospace badges/hints/counters, single photo in frosted bezel, passive section-scoped golden-scroll, reduced-motion respected.
- Working tree verified clean at save time: local HEAD == `origin/arena/e25f5a78-voxrelay`, and `origin/main` contains the merge. This snapshot section is the only post-merge commit on the branch.
