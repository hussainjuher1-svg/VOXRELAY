# VOXRELAY

VOXRELAY is a work-in-progress workspace for the operational work around human interpretation: assignments, preparation, terminology, device checks, support and reporting. It is not a replacement for a qualified interpreter, a payment processor, or a compliance certification. Do not enter patient information, interpretation dialogue, secrets, or other sensitive data into demos, tests, notes, terminology or support requests.

## Current status and routes

The actual route table is in `src/App.tsx`. **`/app/assignments` previously rendered `WorkspaceGate` rather than the API-backed `AssignmentsPage`.** The assignments list and detail routes now render that React page directly. `WorkspaceGate` still selects an interpreter or organization iframe for several other routes; a mocked route test is not proof of a real browser workflow.

- The interpreter iframe loads and creates assignments, supports selected assignment transitions and checklist edits, and manages account terminology through APIs when the iframe is reached. Other tools still include sample or browser-local behavior. Typed private notes are browser-local and speech dictation is disabled; they are not account-isolated.
- The organization iframe contains sample data and is not a persistent team workspace.
- `/app/session/:id`, `/app/reports`, `/app/quality`, `/app/settings` and several other routes use React pages directly. Check `src/App.tsx` before assuming a particular URL is API-backed.
- Local SQLite supports organization assignment offers and membership-scoped assignment access. Local membership administration and interpreter invitations are incomplete. The organization lifecycle test seeds memberships directly; it is not a complete invitation workflow.

No local, mock or component test establishes production readiness. See `PROGRESS.md` and `REPORT.md` for current results and limitations.

## Local development

Use Node.js 22 or newer with `node:sqlite`, npm and a disposable development database. Do not use production data.

```bash
npm ci
cp .env.example .env
npm run dev
```

The Vite development server serves the frontend and local API handlers. By default, local data is stored in `.data/voxrelay.sqlite`; `VOXRELAY_LOCAL_DB` can select another SQLite file. Local users and hosted Supabase users are separate.

```bash
npx tsc -b       # TypeScript
npm run lint     # ESLint
npm test         # Vitest suite
npm run build    # typecheck and production bundle
```

The build currently warns about large JavaScript chunks. `npm run e2e:api` is a separate API acceptance script; inspect its configuration and target before running it.

## Configuration and security

See `.env.example` for public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, server-only `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, email settings and `APP_ORIGIN`. Never put service-role keys in browser variables, source files, logs or chat. Use separate credentials and data for development, staging and production.

Server handlers are the authorization boundary; the hosted service-role client can bypass database row-level security. The API checks ownership and roles where implemented, and `db/lockdown.sql` and service-only database functions provide additional controls. Neither visible UI controls nor local tests prove hosted isolation. `HANDOFF.md` records a historical service-role credential exposure: the owner must verify it and rotate the credential if necessary before any real PostgreSQL or staging migration.

## Assignment contract

`api/assignments.js` defines the state machine. An organization staff member can create an offer for an active member; the assignee can accept or decline it. Scheduled assignments can be prepared, marked ready, rescheduled, started, cancelled and closed out subject to the transition rules. `start_session` is currently **not** hard-gated by readiness. Readiness requires all checklist items and a passing device check linked to the assignment or in the preceding 24-hour window.

- Assignment PATCH and DELETE require `expected_updated_at` from the last read. Stale updates return 409; refresh and review rather than blindly overwriting newer data.
- Local creation, transition and deletion use SQLite transactions with audit/event writes. Hosted creation and transitions use transactional RPCs. Other multi-record workflows require separate review.
- `POST /api/assignments` accepts an `Idempotency-Key` header containing 1–128 ASCII letters, digits, `.`, `_`, `:` or `-`. Use a unique key per intended creation and reuse it with the same validated payload after an uncertain response. Keys are scoped to the authenticated actor: matching retries return the original record, mismatches return 409, and retries after deletion return 410 after the stored response is erased. **Unkeyed requests are not retry-safe.** The interpreter form, React form and ICS import send keys and reuse them for retries during the current page lifetime; attempts are not preserved across a reload.
- Assignment start timestamps require a complete Gregorian `YYYY-MM-DDTHH:mm:ss` date-time with an explicit `Z` or `±HH:MM` offset; fractional seconds are optional. Rollover dates and timezone-less inputs are rejected.

## Data, migrations and reports

Local development uses SQLite; hosted mode uses Supabase Auth and the `voxrelay` PostgreSQL schema. Read `db/schema.sql`, `db/lockdown.sql`, ordered migrations and the API code before changing either path. Local and hosted data models are not fully equivalent.

| Migration | Purpose |
| --- | --- |
| 001–003 | Access requests, terminology, invitations, rate limits and support subject changes. |
| 004 | Device-check readiness indexes. |
| 005 | Service-only atomic assignment transition and event. |
| 006 | Service-only atomic assignment creation and membership recheck. |
| 007 | Versioned atomic assignment deletion and durable audit. |
| 008 | Per-actor keyed assignment creation and deletion tombstones. |
| 009 | Scoped, single-statement hosted reporting snapshot. |

The hosted API depends on its matching migrations. None should be applied to an existing database without an individually reviewed plan, explicit authorization and credential verification. PGlite tests do not prove real PostgreSQL or Supabase behavior.

Hosted reporting gathers minimized inputs in one database statement snapshot, without the former 10,000-row ceiling. Numerical calculations remain in the API and inputs are materialized in memory; large datasets need load and query-plan testing. Local quality reads use a SQLite read transaction. Quality indicators are operational measurements, not proof of compliance or suitability for performance reviews.

## Repository map

- `src/App.tsx`, `src/pages/WorkspaceGate.tsx`: routing and iframe selection.
- `src/pages/AppWorkspace.tsx`: API-backed React workspace pages, including the routed assignment page.
- `public/interpreter-workspace.*`, `public/organization-workspace.*`: embedded workspaces and preview behavior.
- `api/auth.js`, `api/assignments.js`, `api/ops.js`, `api/terms.js`, `api/support.js`, `api/admin.js`: HTTP handlers.
- `api/_lib/`: authentication, authorization, local SQLite, validation, readiness and reporting helpers.
- `db/schema.sql`, `db/lockdown.sql`, `db/migrations/`: hosted schema and migrations.
- `tests/`: unit, handler, mocked-hosted, JSDOM and PGlite tests; inspect individual tests for their boundaries.
- `PROGRESS.md`, `REPORT.md`, `HANDOFF.md`, `docs/core-architecture-roadmap.md`: progress, limitations, historical handoff and architecture notes. Historical statements can be superseded by the current code.

## Verification and remaining work

The test suite includes synthetic SQLite handler tests, mocked Supabase API tests, JSDOM component tests and PGlite migration tests. These are useful but do not replace real browser flows, disposable real-PostgreSQL migration tests, hosted integration, permission review or load testing. Outstanding work includes membership/invite parity, reload-safe creation recovery, completing unification of the remaining iframe and React routes, and reviewing transactional persistence across device checks, availability, rates, billing and support.
