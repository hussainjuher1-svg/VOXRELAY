# VOXRELAY Core Workflow Upgrade Plan

**Status:** Phase 4 in progress; the approved P0 dependency and CI fix is implemented and verified by the full GitHub Actions CI workflow.
**Scope:** Improve the interpreter/organization assignment-to-session workflow and its release safety. No branch, application code, database, credential, deployment, or Git history changes are part of this phase.

## Current state

VOXRELAY is a React 19/TypeScript frontend with Vite, API handlers in `api/`, local SQLite support, and hosted Supabase Auth/Postgres. Zod validates API inputs; Vitest covers handler, UI, authorization, SQLite, mocked Supabase, and migration behavior.

The primary operational flow is **offer or create assignment → accept → prepare → mark ready → start session → close out**:

1. Authenticated workspace routes are guarded in `src/App.tsx:125-146`. Assignment list/detail routes render the API-backed React `AssignmentsPage`; several other workspace routes still pass through `WorkspaceGate` (`src/App.tsx:128-146`, `src/pages/WorkspaceGate.tsx`).
2. The assignment page reads and mutates `/api/assignments`, including create, state transitions, checklist changes, deletion, and pagination (`src/pages/AppWorkspace.tsx:367-563, 600-857`).
3. `api/assignments.js:13-21` defines allowed state transitions. The handler validates payloads, authenticates the actor, checks ownership and organization role, applies stale-write checks, and supports idempotent creates (`api/assignments.js:145-377, 378-600`).
4. Local writes use SQLite transactions and audit/event records. Hosted creates and transitions use service-only PostgreSQL RPCs; the relevant migrations include `db/migrations/005_atomic_assignment_transition.sql`, `006_atomic_assignment_create.sql`, `007_atomic_assignment_delete.sql`, and `008_idempotent_assignment_create.sql`.
5. Readiness is computed from completed checklist items and a passing, appropriately timed device check (`api/_lib/readiness.js`). `mark_ready` enforces it, but `start_session` is intentionally not hard-gated. Hosted assignment authorization also depends on server-side checks because the service-role client can bypass RLS (`api/_lib/authz.js`, `README.md`).

The foundation is stronger than a prototype in the core assignment API: bounded pagination, optimistic concurrency, opt-in idempotency, rate limits, atomic assignment/event writes, restrictive database RPC grants, and privacy-aware serializers are present. The larger workspace remains split between API-backed React pages and iframe/sample/browser-local flows. The README specifically identifies incomplete local membership/invitation parity, reload-unsafe create recovery, and unfinished workspace unification.

## Baseline and audit

### Approved gaps to verify

The following gaps are part of the approved plan and must be treated as measured evidence, not assumptions:

- **Permission and lifecycle coverage:** baseline branch/line coverage is reported locally as `api/org.js 42/25%`, `api/ops.js 34/26%`, `api/auth.js 66/61%`, `AppWorkspace.tsx 20/14%`, and `public/*-workspace.js 0%`. These figures must be reproduced with a coverage command before item completion.
- **Measured coverage baseline (2027-01-02, Vitest V8):** `api/auth.js` 66.01% lines / 61.45% branches; `api/ops.js` 34.05% lines / 26.38% branches; `api/org.js` 41.79% lines / 24.58% branches; `AppWorkspace.tsx` 20.11% lines / 13.54% branches; the two public workspace scripts 0% lines / 0% branches. The all-files statement and function baseline was 15.52% / 9.36%.
- **Plain JavaScript API surface:** `api/` is plain JavaScript and is not covered by `tsc -b`; it needs a file-by-file JavaScript check strategy.
- **Plain public scripts:** `public/*.js` has no lint or type-check coverage.
- **Large files:** `src/pages/AppWorkspace.tsx` is 3,954 lines; `api/auth.js` is 1,174 lines, `api/ops.js` is 1,148 lines, and `api/org.js` is 1,103 lines.
- **Bundle:** the baseline build reports a 912.78 kB main JavaScript chunk (277.39 kB gzip) and 599.67 kB CSS (120.24 kB gzip).
- **Missing CI acceptance:** CI currently has no `npm run e2e:api` step.

## Short specs

### 1. Safety net: permissions and local API acceptance *(complete)*

- **Problem:** Organization, auth and operations authorization is not covered as a complete allowed/denied/cross-organization matrix, and the API smoke script is not run in CI.
- **Design:** Add matrix tests for every permission-bearing `org`, `auth`, and `ops` resource/method, including anonymous, unlinked, wrong-organization, interpreter/coordinator/admin/owner, and platform-admin cases. Run `e2e:api` in CI against a disposable local Vite/API server on loopback. Keep production credentials and real databases out of the acceptance run.
- **One alternative:** Add only route-specific regression tests without a reusable matrix.
- **Done criteria:** Allowed and denied outcomes are explicit for each tested resource/action; cross-organization reads and writes return 404 or 403 according to the existing privacy contract; the local E2E status and unauthenticated assignment checks run in CI; failures stop the job; the baseline coverage gap is reproduced and recorded.

- **Implementation update:** `tests/safety-net-permission-matrix.test.js` adds local organization role, cross-organization, auth signup-role, and operations isolation cases. CI now starts the real local Vite/API server and runs `e2e:api`; the acceptance script checks `/api/status`, `/api/health`, and unauthenticated `/api/assignments`. The live local server smoke passed with SQLite storage.
- **Verification update:** typecheck, lint, audit, full build, and the permission matrix passed; the complete suite passed 68 files / 452 tests. A V8 coverage run after the new matrix passed and reported 31.76% statements, 30.98% branches, 25.99% functions, and 41.89% lines across the configured API/UI/public coverage scope. GitHub Actions run `53270781434` passed `verify` (including PostgreSQL, 452 tests, local API acceptance and build) and `security-scan` (Gitleaks and Semgrep). PR: `hussainjuher1-svg/VOXRELAY#104`.

### 2. Readiness and reload-safe assignment creation

- **Problem:** `start_session` is not server-gated by readiness, and assignment creation keys are only retained for the current page lifetime.
- **Design:** Require server-computed readiness for `start_session` in local and hosted modes. Add an authorized override with a required reason and immutable audit event. Add actor-scoped operation lookup/recovery for idempotent assignment creation without storing payloads or assignment notes in browser storage.
- **One alternative:** Display a warning and allow all start actions.
- **Done criteria:** Passing readiness and authorized override transitions work and are audited; incomplete non-overridden starts fail in both storage modes; invalid override actors/reasons fail; retry collisions/deletion/reload recovery behave predictably; UI states cover success, conflict, failure and reload.

### 3. Persistent organizations, members and invitations

- **Problem:** Many workspace routes remain iframe/sample/browser-local paths, and local/hosted membership/invitation behavior is incomplete.
- **Design:** Replace iframe workspaces one route at a time with React/API-backed routes, starting with organization member and invitation administration, then availability and assignment views. Keep local and hosted authorization semantics aligned and retain explicit unavailable states.
- **One alternative:** Retain the iframes and synchronize only selected data through postMessage/API calls.
- **Done criteria:** A route has no iframe dependency for the item in scope, uses persistent APIs in local and hosted modes, passes role/cross-org tests, and has desktop/mobile, EN/AR/BN, keyboard and loading/empty/error coverage where user-visible.

### 4. Type-check API JavaScript file by file

- **Problem:** Plain JavaScript API files receive no TypeScript build checking.
- **Design:** Add focused `checkJs`/JSDoc or migration boundaries file by file, starting with the smallest stable helper modules and moving through handlers.
- **One alternative:** Type-check only a future rewritten TypeScript API entrypoint and leave existing handlers unchecked.
- **Done criteria:** The approved files compile under the JavaScript type checker with no blanket `@ts-nocheck`; known external/handler shapes are declared; CI runs the check; remaining untyped files are explicitly listed.

### 5. Split large files after the safety net

- **Problem:** Monolithic UI/API modules raise review and regression risk.
- **Design:** Extract cohesive route/resource handlers and UI sections behind existing contracts, with tests moved or expanded first.
- **One alternative:** Document boundaries without refactoring.
- **Done criteria:** Target files are reduced, imports remain acyclic, behavior snapshots pass, and no API/UI contract changes occur outside the item’s spec.

### 6. Shrink the bundle with measured before/after output

- **Problem:** The main JS and CSS bundles are large.
- **Design:** Measure baseline, replace or defer heavy imports, split route/vendor chunks, and preserve localization, RTL and device/media behavior.
- **One alternative:** Increase the chunk-size threshold and do not reduce payload.
- **Done criteria:** Before/after raw and gzip sizes are recorded for JS and CSS, the warning is resolved or individually justified, route tests pass, and UI is checked on mobile/desktop where changed.

### 7. Measure reporting at realistic scale

- **Problem:** Reporting aggregation is in memory and unbenchmarked.
- **Design:** Establish synthetic privacy-safe volume profiles, capture baseline latency, memory and query plans, then move only proven bottlenecks.
- **One alternative:** Start SQL aggregation immediately based on design review alone.
- **Done criteria:** Reproducible baseline and post-change metrics use synthetic records, output parity is verified, query plans/limits are documented, and no sensitive fields enter logs or fixtures.

Recorded before any application changes:

| Check | Result |
|---|---|
| `npm run build` | Passed; TypeScript build and Vite production bundle completed. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `npm test` | Passed: 67 files, 448 tests. JSDOM emitted repeated unimplemented `scrollTo()` notices; they did not fail tests. |
| `npm audit --omit=dev --audit-level=high` | Passed: no production dependency advisories. |
| `npm audit --audit-level=high` | Failed: one high-severity advisory for transitive dev dependency `js-yaml@4.3.2`, reached through `eslint → @eslint/eslintrc`; npm reports a patched version is available. |
| `npm run e2e:api` | Not run: `tests/e2e/acceptance.mjs` requires an explicitly supplied `E2E_BASE` and makes requests to that target. No target was authorized for this baseline. |

The latest checked GitHub Actions run `53246350641` fails at `Run npm audit --audit-level=high`; tests and build are skipped after that failure. Its `security-scan` job passed both Gitleaks and Semgrep. The separate real-service readiness workflow passed on the contemporaneous PR run, exercising a disposable stack; this does not certify the hosted production Supabase project. Local validation used Node `v26.13.1`; CI config uses Node 22. The checkout is shallow (only the current merge commit is in the local Git history), so recent commit history and remote branches were checked through GitHub rather than treating local history as complete.

**P0 implementation and verification:** `npm audit fix` updates the lockfile's transitive `js-yaml` resolution from 4.3.2 to 4.4.1 without changing direct dependencies; the high-severity audit remains enabled. The `typecheck` script now runs `tsc -b` so the configured TypeScript projects are checked. After `npm ci`, local audit, typecheck, lint, all 448 tests, and the production build passed. GitHub Actions run `53258422386` also passed both `verify` (including the PostgreSQL service, audit, tests, and build) and `security-scan` (Gitleaks and Semgrep). The runner emitted a Node.js 20 deprecation annotation for `actions/checkout@v4`; it did not fail CI.

GitHub currently has no open issues and has two open pull requests (shown in the session). The open preparation-workspace PR reports a signup HTTP 403 in its browser acceptance notes, with cause and later browser steps unresolved; the separate green disposable-service workflow does not establish that the reported external/hosted signup path is fixed.

Security and operational boundaries observed:

- `.github/workflows/ci.yml` grants `contents: read`; current Gitleaks and Semgrep jobs passed. The full dependency audit is the immediate CI gate failure.
- `.env.example` contains blank credential fields and a development-only secret placeholder. No secret values are included in this plan.
- `HANDOFF.md` records that a service-role credential was previously returned in connector output and requires owner-directed rotation assessment. The repository says to verify/rotate it before real staging or PostgreSQL migration work. This session did not access credentials or rotate anything.
- Hosted APIs use a privileged service-role client; API authorization and migration function grants are therefore critical. Local mocks/PGlite and the disposable readiness stack do not replace review against the actual hosted project and its applied migrations.
- Reporting inputs are materialized in memory, and the repository itself calls for load/query-plan checks before assuming production-scale performance (`README.md`, `docs/core-architecture-roadmap.md`).

## Target design

Make the assignment lifecycle the first fully persistent, tested workspace journey in both local and hosted modes. Keep business rules and response contracts consistent, enforce authorization and lifecycle rules server-side, record auditable state changes transactionally, and make retry behavior recoverable after a reload. Replace iframe/sample behavior along that journey with React routes backed by the same APIs. Keep privacy boundaries explicit: no patient identity, interpretation dialogue, recordings, or secret values in telemetry, logs, examples, or tests.

Release readiness should be evidenced by a patched dependency tree, complete CI checks, repeatable migration/API/browser tests against disposable services, and owner-approved staging verification. Staging work must remain blocked until the previously exposed credential has been assessed and the owner explicitly authorizes any required rotation or migration.

## Prioritized work

### P0 — Unblock CI and keep the dependency gate meaningful *(complete)*

- **Problem:** Every current CI verification run halts before tests/build because the audit threshold catches a high advisory.
- **Evidence:** `.github/workflows/ci.yml` runs `npm audit --audit-level=high` before tests; run `53246350641` fails there. Local `npm audit` traces `js-yaml@4.3.2` through `eslint` and `@eslint/eslintrc`; npm reports a fix is available. Production-only audit is clean.
- **Proposed design:** Run `npm audit fix` to update the compatible transitive dependency resolution in `package-lock.json`; retain the high-severity audit gate. Change `typecheck` to `tsc -b` so CI checks configured TypeScript projects rather than the empty root `files` configuration. Do not suppress advisories or lower the threshold.
- **Alternative:** Add a narrow npm override for `js-yaml` while leaving parent packages untouched.
- **Risks:** An ESLint dependency update may change lint behavior; an override can create an unsupported dependency combination. Tool pinning can add maintenance burden when scanners need security updates.
- **Effort:** Small.
- **Verification:** Confirm `npm audit --audit-level=high` is clean; run typecheck, lint, test, build and the complete CI workflow. Check the patched package tree and verify both security-scan steps still run.

### P1 — Finish the persistent interpreter/organization workflow

- **Problem:** The assignment page is persistent and API-backed, but several adjacent workspace routes still select iframe workspaces. The README reports sample/browser-local organization behavior and incomplete local membership administration/invitations, leaving a fragmented path from team setup through assignment.
- **Evidence:** `src/App.tsx:128-146` routes assignments directly but sends availability, terminology, device check, notes, billing, support, and organization through `WorkspaceGate`; `src/pages/WorkspaceGate.tsx` chooses interpreter or organization workspaces. `README.md` documents sample organization data and incomplete local membership/invite workflows.
- **Proposed design:** Deliver the workflow in vertical slices: persistent organization/member/invitation administration with identical local/hosted authorization semantics; then React-backed availability and organization assignment views using existing APIs; then persist device checks and support actions consistently. Keep iframe routes only as explicit previews until each replacement is complete, and show unavailable/error states rather than fabricated sample state in operational pages.
- **Alternative:** Keep iframes as the long-term workspace shell and incrementally wire every iframe route to the APIs.
- **Risks:** Broad route migration can regress localization, accessibility, and existing workflows; local SQLite and hosted PostgreSQL are not fully equivalent. Membership/invitation changes need a careful authorization and migration review.
- **Effort:** Large; several independently reviewable slices.
- **Verification:** Add lifecycle tests for invitation creation/claim/revocation, membership role changes, assignment visibility, and org/interpreter authorization in both local SQLite and hosted-style paths. Add browser coverage for the full team-to-assignment journey, reloads, empty/error states, keyboard use, and EN/AR/BN where supported.

### P1 — Make assignment readiness and retries explicit lifecycle guarantees

- **Problem:** Readiness can be displayed as incomplete while `start_session` remains allowed by design. Create idempotency works when callers retain the same key, but the README says attempts are not recoverable across reloads. These are meaningful reliability/product boundaries rather than frontend-only details.
- **Evidence:** `api/assignments.js:13-21` permits `start_session` from scheduled/preparation-required/rescheduled states; `api/_lib/readiness.js` computes readiness; README documents no hard start gate and page-lifetime-only retry keys.
- **Proposed design:** First settle and document the product rule for starting when not ready. Recommended default: require server-computed readiness to start; if an operational exception is necessary, make it an explicit authorized override with a reason and immutable audit event. For creation recovery, add an actor-scoped operation-status lookup by idempotency key so the UI can recover a committed create after reload without persisting assignment notes or other sensitive payloads in browser storage. Keep assignment update compare-and-swap and transactional event writes as invariants.
- **Alternative:** Continue allowing starts but require an explicit acknowledgement of incomplete readiness; for retries, require users to recreate the form and manually reuse the key.
- **Risks:** A hard readiness gate can interrupt real workflows if a check cannot be completed; an override requires clear policy and permissions. Recovery endpoint responses must not disclose another actor's operation.
- **Effort:** Medium.
- **Verification:** Add tests for every status/action pair, concurrency conflicts, readiness pass/fail, policy override and audit semantics, key collision/mismatch/deleted assignment, and create recovery after simulated lost response/reload in both storage modes. Validate that hosted authorization is enforced inside the atomic RPC, not only in the UI.

### P1 — Close the production-verification and credential-incident gap

- **Problem:** The service-role client bypasses RLS, and actual hosted migrations/auth permissions are not proven by a passing local or disposable stack. The repo records a historical service-role exposure. One open PR additionally reports an unexplained signup 403.
- **Evidence:** `README.md` and `HANDOFF.md` describe the service-role boundary and owner-required credential assessment; migrations `001–014` define hosted behavior; the open preparation-workspace PR reports the signup 403 without a root cause. The readiness workflow passed on its disposable services but is not production certification.
- **Proposed design:** Make production readiness a gated checklist: owner confirms exposure assessment and rotates only if needed; verify the exact migration ledger and grants on an approved staging project; test signup/session revocation, invitations, assignment CRUD/transitions, RLS/service-only RPC boundaries, and browser flows with synthetic accounts; run backup/restore and document rollback. Diagnose the reported 403 against the intended environment without inspecting or printing secrets. No production credential change or migration happens without explicit user authorization.
- **Alternative:** Continue relying on disposable Supabase/PostgreSQL tests and postpone live staging verification.
- **Risks:** Staging tests can affect real accounts/data if isolation is weak; migrations may expose drift; rotation can interrupt service if performed without owner coordination.
- **Effort:** Medium to large; partly dependent on owner access and approvals.
- **Verification:** Store credential-free evidence of the staging commit, migration versions, test outcomes, permission checks, backup/restore result, and rollback readiness. Confirm no secrets or personal/session content enter logs or artifacts.

### P2 — Measure reporting and operational behavior at realistic scale

- **Problem:** Report inputs are fetched in a scoped snapshot but numerical computation/materialization remains in memory. Load behavior and query plans are not established; alerts and backup/restore practice remain operational gaps.
- **Evidence:** `README.md` and `docs/core-architecture-roadmap.md` explicitly call for load/query-plan testing, observability, and backup/restore exercises. Existing pagination/index migrations improve assignment access but do not validate report-scale limits.
- **Proposed design:** Establish synthetic, privacy-safe volume profiles; capture query plans and API latency/memory; move aggregation into SQL only where measurements demonstrate a bottleneck. Add structured, content-free operational metrics and actionable failure alerts, plus documented backup retention/RPO/RTO and restore rehearsal.
- **Alternative:** Keep current in-memory aggregation and add only basic timing/error counters until production volumes justify database aggregation.
- **Risks:** Premature SQL aggregation can reduce portability and correctness; telemetry can accidentally collect sensitive data if schemas are not constrained.
- **Effort:** Medium.
- **Verification:** Compare output against existing report fixtures, run repeatable load tests at agreed data sizes, inspect query plans, enforce a no-content telemetry schema, and record a successful restore rehearsal.

## Approval gate

The approved work order is: (1) safety net, (2) readiness and reload-safe creation, (3) persistent organizations/routes, (4) file-by-file API checking, (5) large-file splitting, (6) bundle reduction, and (7) reporting scale measurement. Readiness requires server-computed readiness for `start_session`, with an authorized reasoned override and immutable audit event in local and hosted modes.
