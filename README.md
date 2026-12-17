# VOXRELAY

### Infrastructure for the humans between languages

VOXRELAY is a work-in-progress operational workspace for interpreters and organizations. Its intended purpose is to support the work **around** human interpretation: preparing assignments, checking devices, managing terminology, recording operational events, reviewing billing information, and requesting human support.

This README is a practical map of the repository, not a certification or proof that a deployment is production-ready. It describes the **current working tree**, including changes that may not yet be committed, pushed, migrated, or deployed. Check `git status`, the deployed revision, and the actual database migration history before relying on any feature described here.

> **Important correction:** Earlier project updates described the new preparation checklist as available in the normal assignments workspace. The checklist component exists and has a component test, but `/app/assignments` currently routes through `WorkspaceGate` to an embedded workspace instead of rendering `AssignmentsPage` from `src/pages/AppWorkspace.tsx`. The embedded workspaces are only partially integrated and are not equivalent to the API-backed React pages. Connecting the real workflows to the primary workspace is a **highest-priority production task**.

## Contents

1. [Product vision and boundaries](#1-product-vision-and-boundaries)
2. [What is real, what is sample, and what needs verification](#2-what-is-real-what-is-sample-and-what-needs-verification)
3. [Architecture and trust boundaries](#3-architecture-and-trust-boundaries)
4. [Repository map](#4-repository-map)
5. [Technology stack](#5-technology-stack)
6. [Get started locally](#6-get-started-locally)
7. [Configuration and secrets](#7-configuration-and-secrets)
8. [Core system: identities, roles, and sessions](#8-core-system-identities-roles-and-sessions)
9. [Core system: assignment lifecycle](#9-core-system-assignment-lifecycle)
10. [Core system: readiness and diagnostics](#10-core-system-readiness-and-diagnostics)
11. [Core system: terminology, sessions, and support](#11-core-system-terminology-sessions-and-support)
12. [Core system: reporting, quality, and billing](#12-core-system-reporting-quality-and-billing)
13. [Assistant and human-only policy](#13-assistant-and-human-only-policy)
14. [API map](#14-api-map)
15. [Database model and migrations](#15-database-model-and-migrations)
16. [Security and privacy](#16-security-and-privacy)
17. [Tests and continuous integration](#17-tests-and-continuous-integration)
18. [Deployment and migration checklist](#18-deployment-and-migration-checklist)
19. [Known gaps and production priorities](#19-known-gaps-and-production-priorities)
20. [Troubleshooting](#20-troubleshooting)
21. [Developer change checklist](#21-developer-change-checklist)
22. [Related documentation](#22-related-documentation)

---

## 1. Product vision and boundaries

### What VOXRELAY is intended to help with

- **Before an assignment:** scheduling, preparation, terminology, and device checks.
- **During the operational workflow:** a focused workspace and selected non-conversation session events.
- **After an assignment:** close-out, operational reporting, billing records, and support requests.
- **For organizations:** an intended organization-aware model for memberships, offers, policies, and operational views.
- **For users who need help:** a deterministic, reference-based assistant and a human-support request path.

### What it should not be presented as

- A replacement for a qualified human interpreter.
- A live machine-interpretation or medical/legal decision system.
- A payment processor: billing records do not by themselves collect payments.
- A complete case-management or patient-record system.
- A compliance-certified service merely because this repository has security controls or tests.

### Important privacy qualification

The intended product boundary is to avoid collecting clinical dialogue and patient identifiers. That is **not an enforceable guarantee**: users can enter sensitive information into free-text fields, and some sample workspace features accept notes. Do not enter patient or other sensitive information into demos, fixtures, support requests, notes, terminology, screenshots, logs, or tests.

The embedded interpreter preview includes browser-local typed notes. Notes may be visible to other people using the same browser; speech dictation is unavailable in this screen. Do not use the preview for sensitive information.

---

## 2. What is real, what is sample, and what needs verification

This distinction is essential when planning the next development phase.

| Area | Current repository behavior | What must not be assumed |
|---|---|---|
| Public website | React public pages and shared layout in `src/pages/Public.tsx` and `src/components/` | A public page does not prove the underlying feature is production-ready. |
| Authentication | Local session and hosted Supabase authentication paths exist in `api/auth.js` and the frontend auth context | A successful local sign-in is not proof that hosted signup, email, cookies, membership, or deployment configuration works. |
| Main interpreter workspace | `/app` and several `/app/*` routes use `WorkspaceGate` and an iframe loading `public/interpreter-workspace.html` and `.js` | The embedded interface loads and creates account assignments and uses account terminology APIs; rates, notes and other tools still include preview or browser-local behavior. It is not yet a fully live workspace. |
| Main organization workspace | `WorkspaceGate` can load `public/organization-workspace.html` and `.js` | It contains hard-coded example organization, interpreters, sessions, and interface interactions. Do not treat these as persisted organization records or actual invites. |
| API-backed React pages | `src/pages/AppWorkspace.tsx` includes real API callers for several workflows | Not every exported page is currently mounted at its expected route. In particular, `AssignmentsPage` is not what `/app/assignments` renders. |
| Checklist UI | A checklist component and API action exist in `AppWorkspace.tsx` and `api/assignments.js` | The component test does not prove a signed-in user can reach it through the primary iframe workspace. |
| Assignments API | Local and hosted create/read/update paths, validation, readiness logic, and tests exist | Hosted deployment requires the matching database migrations; hosted delete is not implemented. |
| Hosted organization data | The schema and selected API operations support organization ownership and membership | Schema tables and UI mockups alone do not establish complete team management, invitations, or a fully integrated organization workflow. |
| Reporting | Personal and organization API paths exist; React quality/report pages are mounted routes | Metric definitions, source data completeness, scaling, and staging correctness still require review. |
| Assistant | Reference-based deterministic logic exists | “Research” does not mean live web research, a model-backed provider, or independently verified clinical advice. |

**Route and data integration is the first core-system gap to close.** A visual button or a unit-tested API is not an end-to-end feature until the actual signed-in route calls the correct API, persists changes, handles errors, respects permissions, and is tested against realistic storage.

---

## 3. Architecture and trust boundaries

```text
Browser: untrusted
  React router, public pages, authentication UI
  Embedded interpreter / organization workspaces
  Device APIs, browser-local state, frontend validation
             |
             | same-origin /api/* requests
             v
Server handlers: privileged application boundary
  Resolve authenticated actor and membership
  Check ownership / capabilities where implemented
  Validate request bodies and state transitions
  Write application data, events, and selected audit records
             |
             +-------------------------------+
             |                               |
             v                               v
Local development                       Hosted runtime
Node SQLite + local sessions            Supabase Auth + PostgreSQL
.data/voxrelay.sqlite                   voxrelay schema + service role
```

### Why these boundaries matter

1. **The browser is not an authority.** A visible or hidden button cannot establish a permission.
2. **The server is highly trusted.** The hosted server uses a service-role client, which can bypass row-level security. Server authorization must therefore be correct for every operation.
3. **The database adds protections.** `db/lockdown.sql`, role grants, RLS settings, and narrowly granted RPCs are part of the intended design. They must be applied and verified in the real deployment.
4. **The two runtimes differ.** Local SQLite is useful for development and testing but is not evidence of hosted parity.
5. **The iframe bridge is a separate integration boundary.** `InterpreterWorkspace.tsx` and `OrgWorkspace.tsx` exchange messages with same-origin frames. Changes to origin, message source checks, routing, authentication, and frame navigation need security and browser testing.
6. **A transaction boundary is not the same as an end-to-end guarantee.** Some assignment mutations are transactional; many other workflows still require review for partial writes and uncertain retries.

### Public and application routes

- **Public:** `/`, `/how-it-works`, `/interpreters`, `/organizations`, `/privacy`, `/faq`, `/contact`, `/status`, `/login`, `/reset-password`, and design/reference routes.
- **Guarded routes:** `/app`, `/app/assignments`, `/app/availability`, `/app/terminology`, `/app/device-check`, `/app/session/:id`, `/app/billing`, `/app/support`, `/app/settings`, `/app/reports`, `/app/quality`, `/app/admin`, and others in `src/App.tsx`.
- Several guarded paths lead through `WorkspaceGate` to an iframe; others render React pages directly. Check `src/App.tsx` and the gate before assuming which component a URL displays.
- Route protection is not a substitute for authorization in `api/*`.

---

## 4. Repository map

| Path | Responsibility / why to inspect it |
|---|---|
| `src/App.tsx` | Route table, lazy-loaded pages, and protected-route structure. Start here when tracing a URL. |
| `src/pages/WorkspaceGate.tsx` | Chooses interpreter or organization iframe workspace based on resolved role. |
| `src/pages/InterpreterWorkspace.tsx` | Interpreter iframe wrapper, route-to-hash mapping, user/sign-out message bridge. |
| `src/pages/OrgWorkspace.tsx` | Organization iframe wrapper and message bridge. |
| `public/interpreter-workspace.html`, `.js` | Embedded interpreter workspace, including sample data and browser-local features. |
| `public/organization-workspace.html`, `.js` | Embedded organization workspace and hard-coded sample data. |
| `public/welcome-login.html`, `.js` | Sign-in/sign-up interface used by the login flow. |
| `src/pages/AppWorkspace.tsx` | API-backed React workspace components, including assignment, diagnostics, reporting, quality, and other views. Verify which exports are actually routed. |
| `src/context/` | Authentication, locale, and theme contexts. |
| `src/lib/` | Browser-side helpers for diagnostics, role routing, streaming, i18n, CSV/ICS, and related concerns. |
| `src/components/` | Shared public/workspace UI, assistant panel, loading states, and primitives. |
| `api/auth.js` | Local and hosted authentication, signup, sign-in, sign-out, session revocation, and workspace selection. |
| `api/assignments.js` | Assignment creation, state transitions, ownership checks, readiness, and concurrency handling. |
| `api/ops.js` | Operational resources such as device checks, diagnostics, quality, billing, reports, profile, availability, and export. |
| `api/terms.js`, `api/support.js`, `api/contact.js`, `api/admin.js` | Terminology, support, access requests, and administrative review. |
| `api/_lib/auth-session.js`, `authz.js`, `supabase.js` | Actor resolution, trusted membership/role handling, authorization helpers, and Supabase clients. |
| `api/_lib/validate.js` | Zod schemas and validation constraints. |
| `api/_lib/readiness.js`, `ops-metrics.js`, `reporting-queries.js` | Readiness calculation, metric calculation, and bounded hosted report reads. |
| `api/_lib/local-db.js` | SQLite schema initialization, local security helpers, audit writes, and local outbox. |
| `api/_lib/policy.js`, `assistant*.js`, `kb.js` | Policy boundaries, deterministic assistant behavior, and reference material. |
| `db/schema.sql`, `db/lockdown.sql` | Hosted schema baseline and database restrictions. |
| `db/migrations/` | Ordered SQL migrations, including transactional assignment RPCs. |
| `tests/` | Unit, API, UI, security, and migration tests; see individual files for exact coverage. |
| `scripts/readiness/` | Disposable-stack readiness audit scripts; read safety assumptions before running. |
| `.github/workflows/` | CI and disposable real-service readiness workflows. |
| `docs/core-architecture-roadmap.md` | Current architecture priorities and explicit limitations. |
| `HANDOFF.md` | Historical work log. It is chronological; older entries may be superseded. |
| `ARCHITECTURE.md`, `AUDIT.md`, `DECISIONS.md`, `QA.md` | Additional context; confirm older claims against the current code. |

---

## 5. Technology stack

- **Frontend:** React 19, TypeScript, React Router, Vite, Tailwind integration, Radix UI primitives, Lucide icons, and selected motion/graphics libraries.
- **API:** Node.js server-side JavaScript handlers under `api/`; the Vite development plugin can serve those handlers locally.
- **Local storage:** Node's built-in `node:sqlite` API and a file-backed development database.
- **Hosted storage and identity:** Supabase Auth and PostgreSQL, accessed by server-side service-role clients for application operations.
- **Validation:** Zod schemas in `api/_lib/validate.js` and route-specific validation.
- **Tests:** Vitest, Testing Library, JSDOM, PGlite, and optional explicitly disposable local PostgreSQL.
- **Hosting configuration:** Vercel rewrites and headers in `vercel.json`; the application must still be configured and deployed correctly.

Dependencies and exact scripts are defined in [`package.json`](package.json). Do not infer supported versions or production SLAs from this list.

---

## 6. Get started locally

### Prerequisites

1. Use a current supported **Node.js 22 LTS** release that satisfies Vite and supports `node:sqlite`. The CI configuration uses Node 22.
2. Install npm and Git.
3. Use a disposable development environment. Do not load real patient data or production database exports into development.
4. Hosted-mode testing additionally needs an approved **staging** Supabase project or disposable local stack; it is not required for a basic SQLite run.

### Install and run

```bash
git clone https://github.com/hussainjuher1-svg/VOXRELAY.git
cd VOXRELAY
cp .env.example .env
npm ci
npm run dev
```

- The dev script normally serves the site and supported local API handlers at `http://localhost:5173`.
- Local data is normally stored in `.data/voxrelay.sqlite`, which is ignored by Git. Local accounts are not hosted Supabase accounts.
- The Vite development API plugin loads handlers using Node imports. When changing backend code or shared backend dependencies, **restart the dev server** before treating a manual result as definitive; module caching can otherwise obscure changes.
- Microphone/camera APIs require browser permission and an appropriate secure context; browser and proxy behavior can differ.
- For a remote preview, bind the development server appropriately and use same-origin relative API paths. Never configure browser-facing calls to another service as `localhost` unless that service runs on the user's own machine.

### Common commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run Vite and the local dev API integration. |
| `npm run lint` | Run ESLint on the configured project files. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run build` | Run `tsc -b` and build the frontend with Vite. |
| `npm run preview` | Preview the built frontend; do not assume this reproduces the serverless API topology. |
| `E2E_BASE=http://localhost:5173 npm run e2e:api` | Run the limited API smoke script against a running server. It checks status and unauthenticated assignment access, not the full signed-in workflow. |

There is currently no `npm run typecheck` script in `package.json`; use `npm run build` for the configured TypeScript build check. TypeScript build checks do not fully type-check the server-side JavaScript API.

---

## 7. Configuration and secrets

Start with [`.env.example`](.env.example). Files such as `.env` and `.env.local` are ignored by Git; never commit real credentials or paste them into issues, screenshots, logs, or chat.

| Variable | Scope | Purpose and caution |
|---|---|---|
| `VITE_SUPABASE_URL` | Public browser configuration | Supabase project URL used by the browser auth client. |
| `VITE_SUPABASE_ANON_KEY` | Public browser configuration | Non-privileged browser key. Public does not mean database access should be unrestricted. |
| `SUPABASE_URL` | Server | Supabase URL; server helper can fall back to the public URL. |
| `SUPABASE_ANON_KEY` | Server, non-privileged | Used for hosted public-client operations/probes; helper can fall back to the Vite anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server secret** | Privileged service client. Never use a `VITE_` prefix or ship it to a browser. |
| `SESSION_SECRET` | **Server secret** | Used by local token-hashing helpers. Set a strong independent value; do not rely on the development fallback for a real deployment. |
| `APP_ORIGIN` | Server configuration | Canonical origin for generated invitation URLs. Validate it against the intended deployment. |
| `VOXRELAY_LOCAL_DB` | Local/test configuration | Optional path overriding the default SQLite database file. Keep test and development data separate. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Listed in the example configuration | Do not assume these imply an operational hosted email delivery pipeline. Verify actual code paths and provider configuration. |
| `E2E_BASE` | Test-only | Base URL used by `tests/e2e/acceptance.mjs`; point it only at an authorized test environment. |
| `VOXRELAY_TEST_DATABASE_URL`, `VOXRELAY_ALLOW_DISPOSABLE_DB` | Test-only | Opt in to a specifically named, loopback-only disposable PostgreSQL test database; see `tests/helpers/disposable-database.js`. |

**Email behavior is not uniform:** local workflows can enqueue messages in a local outbox, hosted signup uses Supabase Auth confirmation behavior, and hosted contact currently reports that an access request was recorded rather than claiming email dispatch. A queued email is not proof of delivery. Verify the exact workflow, SMTP/provider, delivery status, retry policy, and human support ownership before launch.

---

## 8. Core system: identities, roles, and sessions

### Local mode

- Local users and sessions are stored in SQLite. Local sessions use an opaque cookie whose server-side representation is hashed.
- The local database initialization and safe schema additions are in `api/_lib/local-db.js`.
- Local development storage is not a production substitute and is not automatically synchronized with hosted users.
- Local sign-in has failure/lockout behavior; consult `api/auth.js` and current tests before changing it.

### Hosted mode

- Hosted authentication uses Supabase Auth. Server requests resolve and verify an authenticated user and, where applicable, an active organization membership.
- The service-role client is configured server-side in `api/_lib/supabase.js` and uses the `voxrelay` database schema.
- A Supabase transport role such as `authenticated` is not automatically an application role. Workspace routing is resolved separately in `src/lib/appRole.ts`; the backend still decides authorization.
- Organization roles in the capability matrix include `owner`, `admin`, `coordinator`, and `interpreter`. A platform administrator is a distinct concept. See `api/_lib/authz.js` and `tests/authz.test.js` for the current matrix.
- Server-side membership and resource ownership must be checked on every sensitive operation. Cross-organization reads should not reveal another organization's records.
- The hosted browser auth flow and cookies have different properties from the local opaque HttpOnly session. Review the actual session and cookie code for the deployed mode; do not describe all authentication cookies as HttpOnly.
- Sign-out is designed to be idempotent for stale sessions. Provider outages and uncertain session revocation still need realistic hosted verification.

### Access request and invitation lifecycle

1. A visitor can submit an access request through the contact flow, subject to validation and rate limits.
2. Authorized administrative code can review requests and manage applicable invitations.
3. Hosted migration 002 implements reservation, finalization, and release RPCs for a two-phase invite flow.
4. A correct rollout must test duplicate requests, expired invites, account creation failures, email confirmation, cleanup, retries, and membership boundaries.
5. The organization iframe's sample invite forms should **not** be confused with a verified, persisted invitation workflow.

---

## 9. Core system: assignment lifecycle

The authoritative transition definitions live in `api/assignments.js`; request schemas are in `api/_lib/validate.js`. The following is the current API-level model, not a promise that every action is reachable in the primary embedded UI.

| Action | Allowed starting state(s) | Result / purpose |
|---|---|---|
| `accept` | `offered` | Move to `scheduled`; mark offer accepted. |
| `decline` | `offered` | Move to `cancelled`; mark offer declined. |
| `start_preparation` | `scheduled`, `rescheduled` | Move to `preparation_required`. |
| `update_preparation` | `scheduled`, `rescheduled`, `preparation_required`, `ready` | Update checklist/personal note; a previously ready assignment can revert to preparation if it is no longer ready. |
| `mark_ready` | `scheduled`, `rescheduled`, `preparation_required` | Calculate readiness; move to `ready` only if the current check passes, otherwise `preparation_required`. |
| `reschedule` | `scheduled`, `preparation_required`, `ready`, `rescheduled` | Requires a new start or duration and moves to `rescheduled`. |
| `start_session` | `scheduled`, `preparation_required`, `ready`, `rescheduled` | Move to `in_progress`; record a start timestamp. Currently **not hard-gated** by readiness. |
| `close_out` | `in_progress` | Requires an exception category; move to `completed` and record an end timestamp. |
| `cancel` | `scheduled`, `preparation_required`, `ready`, `rescheduled` | Move to `cancelled`. |

### Concurrency and partial writes

- A client can include `expected_updated_at` with a PATCH. If the version is stale, the API returns a conflict rather than applying that stale change.
- The server also uses a conditional write based on the version it read, protecting against overlapping writes between read and update. Clients that omit `expected_updated_at` do **not** get protection against an already-stale view.
- Hosted PATCH uses the service-role-only `apply_assignment_transition` RPC from migration 005 to update an assignment and insert its event together.
- Hosted creation uses `create_assignment_with_event` from migration 006. It rechecks active organization memberships within the transaction and inserts the assignment and creation event together.
- Local assignment creation, transition, and deletion pair the mutation and local audit write in SQLite transactions.
- These controls do **not** make every workflow atomic. Hosted assignment deletion is not implemented, and support or other multi-record flows need separate transaction review.
- Assignment creation does not currently use an idempotency key. If the server commits but the response is lost, a client retry can create a duplicate.
- Writers outside these paths that do not update `updated_at` can undermine version-based conflict detection.

### Input caveat

`isoDateTimeSchema` currently uses `Date.parse` to validate a date-time string; despite its name and error message, it is not a complete strict ISO-8601 parser. Treat exact accepted formats and timezone policy as an item for further hardening rather than a solved standard-compliance guarantee.

---

## 10. Core system: readiness and diagnostics

### Current readiness rule

`api/_lib/readiness.js` calculates readiness as:

```text
completed checklist items + one qualifying device check
-------------------------------------------------------
             total checklist items + one
```

- Every checklist entry must have `done: true`.
- A **passing** device check qualifies if it is linked to the assignment, **or** if its timestamp falls within the 24 hours before the assignment start.
- Under the current policy, a passing check in that time window can qualify even if it is linked to a different assignment. Whether that is the desired business rule requires a product and security decision.
- `mark_ready` is gated by this calculation; `start_session` currently is not.
- The recent code reads qualifying evidence directly instead of considering only the latest five checks.
- Local diagnostics writes a diagnostics run and a corresponding device-check row. Hosted diagnostics stores its operational data in the hosted device-check path. Optional assignment links are ownership-checked in the implemented paths.
- A diagnostics verdict of `warn` is currently mirrored as a passing device-check result; confirm whether that interpretation meets product requirements.
- Passing a software readiness check is not proof that a real medical, interpreting, accessibility, or network environment is safe.

### Device and media considerations

- Browser microphone/camera permission and device checks are implemented in different frontend surfaces. Trace the actual route before concluding which implementation is active.
- Network probing is an operational measurement, not a guaranteed assessment of call quality.
- Embedded sample typed notes have their own browser-storage privacy considerations. Dictation is disabled on the Private notes screen; device checks still use browser media permissions.
- Test with denied permissions, no hardware, interrupted streams, tab changes, poor connections, browser refresh, and mobile devices.

---

## 11. Core system: terminology, sessions, and support

### Terminology

- `api/terms.js` supports personal terminology operations using authenticated ownership checks.
- Import/export helpers include CSV handling in `src/lib/text.ts`; the assignment UI also contains timing-only calendar import logic.
- Local and hosted code paths differ. In particular, inspect batch error and transaction behavior before assuming a multi-item import is all-or-nothing.
- The embedded interpreter terminology screen loads, adds, and removes account terms through `/api/terms`. Other sample preparation helpers may still use built-in example terms; hosted and full-browser verification remain outstanding.
- Terminology and notes are free text. They must not be treated as automatically free of sensitive information.

### Session events and documentation

- `api/ops.js?resource=session_event` has local and hosted paths for operational session events, with assignment ownership checks in the implemented flows.
- Local mode permits a `preview` placeholder; hosted mode rejects preview writes. Do not assume full local/hosted parity.
- Hosted documentation has an API path and role/review checks. SQLite does not implement equivalent documentation and follow-up storage.
- Review whether the actual routed workspace invokes each API. A database table or exported React component does not make an end-to-end feature complete.

### Support

- `api/support.js` handles support request and message paths; migration 003 adds the hosted subject column.
- The local and hosted workflows are not identical. The hosted request and message inserts are separate operations, and some secondary write/read errors are not handled atomically. This is a production-hardening priority.
- The existence of a ticket record does not establish staffing, response times, escalation coverage, or a support SLA.
- Do not put clinical dialogue, credentials, or sensitive personal details in a support ticket.

---

## 12. Core system: reporting, quality, and billing

### Reporting and quality

- `api/_lib/ops-metrics.js` derives operational indicators and summaries from assignment-related records.
- Quality includes device-check coverage, on-time starts, technical exceptions, documentation, close-out, and follow-up completion indicators.
- Hosted quality distinguishes personal and authorized organization views. Organization quality is capability-gated; an interpreter can receive a personal view. Device checks are matched to the assignment owner rather than crediting another user's check.
- Local mode marks documentation and follow-up indicators unavailable because equivalent local storage is not implemented.
- Hosted reporting reads counted pages and batches filters; a dataset above 10,000 rows or an incomplete/inconsistent counted read fails rather than knowingly returning a partial result.
- These reads are **not a consistent database snapshot** across all pages and tables. Changes that preserve a count can still affect a calculation. Use transactional server-side aggregation for stronger consistency and larger scale.
- Define the intended business meaning before using metrics for compliance, payroll, performance reviews, or contracts. For example, the current follow-up schema does not record a definitive completion timestamp, so a “completed” count is not proof that work was completed before its due date.
- Audit/event coverage, clock differences, missing records, invalid timestamps, historical data, and permission scoping all need ongoing verification.

### Billing

- Billing records and rounding helpers exist in `api/ops.js` and `api/_lib/ops-metrics.js`.
- The helper calculates billable minutes with configured minimums and increments, then derives an amount in cents from a rate.
- Billing records are not card payments, tax advice, a complete invoice system, or proof of payment.
- Do not automatically generate invoices or payments from a close-out without an explicit, tested product and financial-control design.

### Privacy export

- `resource=gdpr_export` provides a data-export endpoint in local and hosted modes.
- It is an implementation feature, **not a complete GDPR compliance claim**. Audit records are limited, hosted result sets may be subject to service limits, and not every related table or failure is necessarily covered. Review completeness, pagination, relationships, deletion, identity verification, and legal obligations before relying on it for a formal subject-access request.

---

## 13. Assistant and human-only policy

- The repository contains deterministic assistant logic, curated knowledge/reference material, UI components, and request validation. See `api/assistant.js`, `api/_lib/assistant.js`, `assistant-engine.js`, `kb.js`, and `src/lib/assistantStream.ts`.
- Current assistant behavior should not be represented as live internet research, a general medical/legal adviser, a human interpreter, or a guarantee that generated content is correct.
- `api/_lib/policy.js` defines a policy engine. Its T3 policy is sealed as human-only; T0–T2 are undefined by default until appropriately configured. This policy model is not proof that every UI or API path has identical enforcement.
- Personal notes, session content, audio, and client identity are prohibited inputs in the policy model. Redaction and input rules are not comprehensive data-loss prevention.
- Confirm that the requested operation is authorized **at the API**, even when an assistant suggests or navigates to it.
- The status endpoint reports an `aiProviderEnabled` flag based on an environment variable. That flag by itself does not prove an actual provider-backed assistant path is active or safe.

---

## 14. API map

Use the source handlers and tests as the source of truth for exact methods, authorization, validation, status codes, and runtime parity. This table is a navigation aid, not a stable public API contract.

| Endpoint | Main purpose | Important caveat |
|---|---|---|
| `/api/auth` | Signup, sign-in, session state, sign-out, session revocation, workspace selection | Local and hosted implementations differ. |
| `/api/assignments` | Assignment listing, creation, details, and transitions | Hosted creation/PATCH depend on migrations 005/006. Hosted DELETE is not implemented. |
| `/api/terms` | Personal glossary operations | Batch atomicity and local/hosted behavior differ. |
| `/api/support` | Support requests and messages | Multi-record support writes need stronger transactional/error handling. |
| `/api/contact` | Public access request/contact submission | Hosted request recording does not prove confirmation email delivery. |
| `/api/admin` | Privileged access review and administration | Platform and organization authority are not interchangeable. |
| `/api/assistant` | Assistant-facing responses/feedback path | Deterministic reference-based behavior; verify limits and route-specific authentication. |
| `/api/ops?resource=...` | Operational resources listed below | Not every resource and method has the same local/hosted implementation. |
| `/api/health`, `/api/ready`, `/api/status` | Basic availability/configuration signals | A 200 status is not a security audit, full readiness certification, or guarantee every dependency works. |

`/api/ops` resources include `billing`, `device_check`, `diagnostics`, `session_event`, `availability`, `profile`, `reports`, `quality`, `audit`, `gdpr_export`, `assistant`, `network_probe`, and hosted `documentation`. Inspect `api/ops.js` for the method and mode of each.

### Error-handling expectations

- Malformed requests should receive a controlled validation error where validation is implemented.
- A missing authentication context typically results in `401`; insufficient capability can result in `403`; inaccessible records may intentionally return `404`.
- An invalid state transition or stale assignment version can return `409`.
- A dependency failure should not be silently presented as a successful business operation. Existing routes still need a complete audit for ignored secondary errors and partial writes.
- The exact response is route-specific; do not build an external integration solely from this summary.

---

## 15. Database model and migrations

### Hosted tables by domain

Defined in `db/schema.sql` under the `voxrelay` schema:

- **Identity and organization:** `profiles`, `organizations`, `memberships`, `invitations`, `access_requests`.
- **Scheduling and work:** `assignments`, `assignment_events`, `assignment_links`, `availability_overrides`, `session_events`, `session_docs`, `followups`.
- **Readiness:** `device_checks`.
- **Knowledge and resources:** `terms`, `term_versions`, `resources`, `saved_resources`.
- **Support and policy:** `support_requests`, `support_messages`, `assistance_policies`, `consents`.
- **Operational controls:** `audit_events`, `rate_events`.
- **Billing:** `billing_settings`, `billing_records`.

Local SQLite has a different, smaller schema, including `local_users`, `local_sessions`, `diagnostics_runs`, `support_tickets`, and `email_outbox`. Never assume a table or column name is identical across runtimes.

### Migration inventory

| Order | File | Purpose |
|---|---|---|
| 001 | `001_access_requests_and_terms_notes.sql` | Access-request and terminology-related schema additions. |
| 002 | `002_atomic_invites_and_rate_limits.sql` | Invite reservation/finalization/release, access review, and rate-limit RPCs. |
| 003 | `003_support_request_subject.sql` | Adds the hosted support request subject. |
| 004 | `004_device_check_readiness_indexes.sql` | Indexes readiness lookup paths. |
| 005 | `005_atomic_assignment_transition.sql` | Service-role-only assignment transition and event transaction. |
| 006 | `006_atomic_assignment_create.sql` | Service-role-only assignment creation and event transaction, including membership rechecks. |

### Safe deployment order

For an **empty disposable test database**, repository tests and readiness scripts apply the baseline schema, ordered migrations, and lockdown, with the required database roles available. The exact sequence and prerequisites are documented in test/setup scripts. An existing installation needs an individually reviewed upgrade, not a blind replay of bootstrap instructions.

**Important:** the working-tree hosted API calls RPCs introduced in migrations 005 and 006. Deploying that API to a database without those functions causes hosted assignment transitions or creation to fail. Apply and verify the compatible migrations **before** deploying the corresponding API revision.

Before touching a real environment:

1. Identify the exact Supabase project, schema version, API revision, and migration history.
2. Review SQL, role privileges, PostgREST exposed-schema configuration, index build impact, and compatibility.
3. Take and verify a suitable backup; write a recovery/rollback plan and have an owner approve the change.
4. Apply to staging first; verify data access, role denial, RPC permissions, auth, and real end-to-end flows.
5. Obtain explicit approval for a production operation. No README instruction should be interpreted as permission to modify production.
6. Deploy application code only after its database dependencies exist. Confirm post-deployment behavior and monitor errors.

Do not run disposable tests against production or an existing application database. `tests/helpers/disposable-database.js` deliberately rejects ordinary `DATABASE_URL` use and requires an explicitly opted-in loopback test database named `voxrelay_test`.

---

## 16. Security and privacy

### Existing design elements to preserve and verify

- Server-side authentication, ownership checks, membership checks, and capability checks.
- Role/capability definitions in `api/_lib/authz.js` and corresponding tests.
- Service-role credentials kept exclusively server-side.
- Database lockdown: RLS enabled, direct client-role privileges revoked on listed tables, and restricted schema usage in `db/lockdown.sql`.
- Service-only grants for sensitive SQL RPCs in the migration files.
- Request validation and bounded body parsing in shared server helpers.
- Rate limiting for selected public/authentication routes, with failure handling tested in several paths.
- Content security and browser headers configured in `vercel.json`; production configuration must actually serve those headers.
- Origin/source checking on iframe message bridges.
- Privacy-aware logging: avoid credentials, cookies, token-bearing links, sensitive free text, and personal data in logs.

### What these controls do not prove

- Service-role code can still contain authorization bugs, even if direct browser table access is restricted.
- A test suite cannot prove the absence of security flaws or establish HIPAA, GDPR, SOC 2, or ISO certification.
- An API export does not by itself prove legally complete export or deletion.
- No dedicated patient table does not prevent users entering patient data into a free-text field.
- The current repository does not establish a BAA/DPA, hosting region, retention schedule, 24/7 support, breach-response SLA, independent penetration test, backup recovery objective, or uptime commitment.
- Browser-local storage, browser device permissions, third-party hosting, auth/email providers, monitoring, and backup vendors require deployment-specific data-flow review.

### Security review checklist

1. Enumerate every API method, authentication mode, resource owner, organization scope, and role.
2. Test anonymous, owner, same-organization staff, cross-organization, removed-member, and platform-admin cases.
3. Verify service-role-only RPC permissions and exposed-schema settings in the deployed project—not just in a local SQL test.
4. Review every multi-write operation for atomicity, retry safety, and ignored errors.
5. Verify request origin/CSRF protections, cookie behavior, token expiration, sign-out, and browser frame messaging.
6. Test rate limits and behavior when their storage is unavailable.
7. Review personal data in notes, exports, assistant prompts, logs, emails, backups, and support records.
8. Maintain secret rotation, private vulnerability reporting, incident ownership, dependency updates, and disaster-recovery procedures.

---

## 17. Tests and continuous integration

### Test layers

| Layer | Representative files | What it checks / limit |
|---|---|---|
| Pure logic | `readiness.test.js`, `ops-metrics.test.js`, `policy.test.js`, `validate.test.js` | Rules in isolation; does not prove a routed workflow. |
| Local API | `assignment-lifecycle.test.js`, `api-security.test.js` | SQLite-backed validation, isolation, lifecycle, and failure cases. |
| Mocked hosted API | `supabase-production-flows.test.js` | Hosted handler behavior against a simulated client; not a real Supabase deployment. |
| SQL/migrations | `assignment-atomic-migration.test.js`, `postgres-migration.test.js`, `migration-upgrade-isolation.test.js` | PGlite or explicitly disposable PostgreSQL, depending on the test and configuration. |
| React/browser-like UI | `preparation-checklist-ui.test.tsx`, authentication, accessibility, and public-page tests | Component behavior in test environments; not necessarily the actual iframe route. |
| API smoke | `tests/e2e/acceptance.mjs` | Status and unauthenticated assignment access only; not comprehensive end-to-end coverage. |
| Disposable real-service workflow | `.github/workflows/readiness-audit.yml`, `scripts/readiness/` | Intended disposable stack, browser, database, and recovery checks; consult workflow results for the exact run. |

The last full local verification recorded in this working tree was **51 test files / 303 tests passing**, plus lint and build. That is a historical result for the then-current code, not a promise about future edits, a live deployment, or production readiness. Run the checks again after changes.

### CI details

- `.github/workflows/ci.yml` runs installation, lint, tests, and build on its configured `main` push/pull-request triggers, using a disposable PostgreSQL service for relevant tests.
- `.github/workflows/readiness-audit.yml` defines a separate disposable real-service readiness workflow. Its existence does not prove that a particular run succeeded.
- Branch-protection rules, mandatory checks, secret settings, and deployed artifact provenance are repository/hosting configuration and must be verified separately.
- Recommended next addition: authenticated browser-level tests that follow the **actual routed workspace**, create real synthetic records, verify persistence, handle denial/failure paths, and test both local and staging-hosted modes.

---

## 18. Deployment and migration checklist

### Before release

- [ ] Confirm the exact commit and whether local uncommitted work is intended for release.
- [ ] Inventory changes to API contracts, frontend routing, database migrations, secrets, and providers.
- [ ] Confirm migrations 003–006 and all prior dependencies are applied to the correct staging project before deploying code that needs them.
- [ ] Verify `voxrelay` schema grants, RPC permissions, exposed-schema settings, and service-role secrecy.
- [ ] Confirm authentication, confirmation email, invitation origin, cookie/session behavior, and role routing using synthetic staging accounts.
- [ ] Exercise actual user routes—not only exported components or mocks—for assignment creation, preparation, readiness, session flow, support, and reporting.
- [ ] Confirm sample data is clearly separated from real account data or remove the sample workspace from the production route.
- [ ] Run lint, tests, build, disposable database tests, and applicable real-service/browser acceptance tests.
- [ ] Verify backup/restore, migration recovery, monitoring, rate limits, and human incident ownership.
- [ ] Obtain the appropriate approval before changing production.

### After an approved release

- [ ] Verify a healthy deployment and expected security headers.
- [ ] Run a synthetic sign-in and authorization-denial smoke test.
- [ ] Verify API/database compatibility and observe errors without logging private data.
- [ ] Test one authorized critical workflow end to end and confirm data is persisted in the intended environment.
- [ ] Have a documented rollback and communication plan if validation fails.

---

## 19. Known gaps and production priorities

These are focused, practical priorities—not a claim that every other part of the system has been audited.

### P0 — connect and protect the real core

1. **Replace or integrate the sample iframe workflows.** Trace `/app`, `/app/assignments`, `/app/device-check`, `/app/terminology`, and organization routes. Either connect the embedded interfaces to authenticated APIs or route to real React pages. Remove or prominently isolate sample records. Make the checklist genuinely reachable.
2. **Establish real staging.** Review and apply migrations 003–006 to an approved staging database, verify grants, and run real Supabase Auth/PostgREST/browser flows. Do not infer this from PGlite or mocks.
3. **Complete lifecycle behavior.** Decide the retention and authorization policy for hosted assignment deletion; implement safe behavior or remove misleading delete controls. Test create, offer, accept, readiness, session start, close-out, retry, conflict, and failure recovery from the actual route.
4. **Add idempotency and uncertain-outcome handling.** Creation can duplicate if a response is lost after commit. Define request keys, retry semantics, and reconciliation behavior for critical writes.
5. **Fix remaining multi-write transactions.** Support request/message writes, batch terminology writes, and other multi-step operations need a deliberate transaction and rollback/error strategy. Verify audit writes rather than assuming they always succeed.
6. **Review privacy export completeness.** Include required related records, pagination, profile/error handling, audit behavior, deletion/retention policy, and legal review. Do not label a partial result complete.

### P1 — make data trustworthy

7. **Harden reporting at scale.** Replace multi-request calculations with snapshot-consistent server-side aggregation and explicit dataset/date scopes; load-test and review query plans. Current counted reads cap datasets at 10,000 records and are not a snapshot.
8. **Define metric semantics.** Agree on check eligibility, `warn` verdict behavior, close-out timing, missing values, late follow-ups, and org/personal scope. Avoid using weakly defined metrics as performance or compliance judgments.
9. **Validate date/time correctly.** Replace permissive date parsing with a deliberately specified timestamp format, timezone policy, and tests for invalid or ambiguous dates.
10. **Separate demo, development, staging, and production.** Use different credentials and databases; prevent sample records and browser-local notes from looking like live account data.
11. **Unify local/hosted contracts.** Document differences and add shared contract tests for ownership, status codes, data shapes, preview behavior, events, and errors.

### P2 — make the service operable

12. **Security and privacy review.** Perform a complete threat model, access-matrix review, dependency review, secret scanning, private vulnerability reporting process, and independent testing where appropriate.
13. **Observability and support.** Add privacy-safe structured logs, actionable error/latency alerts, service ownership, human support procedures, and incident response.
14. **Backups and recovery.** Define retention, encryption, off-site storage, restore drills, and realistic recovery objectives. A backup that has never been restored is not verified recovery.
15. **Accessibility, localization, and mobile.** Test keyboard/screen-reader behavior, English/Bengali/Arabic coverage, RTL, permission prompts, and both iframe and React routes on real browsers.
16. **Performance and deployment discipline.** Measure real traffic and query costs; address large frontend bundles, pagination, database indexing, connection limits, CI branch coverage, and release rollback only with evidence.

For implementation notes and trade-offs, see [`docs/core-architecture-roadmap.md`](docs/core-architecture-roadmap.md).

---

## 20. Troubleshooting

| Symptom | What to check |
|---|---|
| App shows sample sessions or a sample clinic | Confirm the current route. Interpreter assignment lists now load through the API, but other interpreter screens and the organization workspace still contain sample behavior. |
| Checklist component test passes but no checklist appears in the normal assignment screen | `/app/assignments` routes through the iframe gate, not the exported `AssignmentsPage`. Complete route/UI integration before claiming the feature works end to end. |
| Hosted assignment creation or update returns an error after deployment | Check server logs without exposing secrets, service-role setup, project/schema configuration, and whether migrations 005/006 were applied before the API revision. |
| A stale edit returns `409` | Refresh the assignment, review the latest state, and retry with the latest `updated_at`; do not blindly overwrite another user's change. |
| Quality/report endpoint fails for a large organization | Hosted counted reads intentionally fail above 10,000 rows per dataset and on certain incomplete reads. The long-term fix is scalable server-side aggregation. |
| Local unsupported quality cards show unavailable | SQLite lacks equivalent documentation/follow-up storage. Do not interpret unavailable data as a failure rate. |
| Hosted sign-in works differently from local sign-in | Local SQLite users and hosted Supabase Auth users are separate; check environment configuration, email confirmation, cookies, and active membership. |
| Support subject is missing in hosted mode | Check migration 003 and the deployed handler version. Do not assume ticket and message creation is atomic. |
| Backend edits do not seem to take effect in dev | Restart the Vite dev server to eliminate Node module-cache uncertainty. |
| Microphone/camera check does not work | Check browser permission, HTTPS/secure-context requirements, available devices, iframe permissions, and the actually routed workspace. |
| Tests refuse a database URL | Read `tests/helpers/disposable-database.js`; tests deliberately reject application or non-disposable database targets. Never bypass that guard to use production. |
| Status page says the API is configured | Treat that as a basic signal only; independently test database, authentication, migrations, permissions, and actual workflows. |

---

## 21. Developer change checklist

For every core change:

1. Trace the actual route and component that users see, including iframe boundaries.
2. Identify data ownership, organization scope, and who is authorized.
3. Specify request validation, response shapes, state transitions, and error behavior.
4. Decide transaction boundaries and what happens if the response is lost after commit.
5. Check both SQLite and hosted behavior; document intentional differences.
6. Add positive, negative, cross-user/cross-organization, concurrency, and failure tests appropriate to the change.
7. Add migration and permission tests if database objects change.
8. Check privacy effects: free text, logs, data exports, browser storage, email, and external providers.
9. Test the real routed UI with keyboard/accessibility and browser-level coverage when relevant.
10. Run `npm run lint`, `npm test`, and `npm run build`; document any limits or failures honestly.
11. Update this README and the architecture roadmap if behavior, deployment requirements, or known gaps change.
12. Separate code that is written, tested, committed, pushed, migrated, deployed, and verified. Those are different states.

---

## 22. Related documentation

- [Core architecture roadmap](docs/core-architecture-roadmap.md) — current engineering priorities and boundaries.
- [Architecture](ARCHITECTURE.md) — supporting architectural context; verify older claims against the current code.
- [Decisions](DECISIONS.md) — product and engineering decisions.
- [Audit notes](AUDIT.md) — historical debt and review material.
- [QA notes](QA.md) — quality context and test guidance.
- [Enterprise specification](docs/ENTERPRISE-SPEC.md) — broader product specification; a specification is not proof of implementation.
- [Handoff log](HANDOFF.md) — chronological work history; newer entries can supersede older ones.
- [Database schema](db/schema.sql), [lockdown](db/lockdown.sql), and [migrations](db/migrations/) — inspect the SQL actually deployed.

**Security:** report vulnerabilities privately to the maintainers; confirm a dedicated reporting channel and response policy before external launch.

**License:** no open-source license is granted by this README. Consult a separate license if one is published; source visibility alone does not grant reuse or redistribution rights.

### Assignment creation retries

`POST /api/assignments` accepts an `Idempotency-Key` header (1–128 ASCII letters, digits, `.`, `_`, `:`, or `-`). Generate a unique key for each intended creation and retain it with the same payload when retrying an uncertain response. Keys are scoped to the authenticated actor; a matching retry returns the original creation response and a different validated payload returns 409. If the assignment was deleted, its stored response is erased and a retry returns 410; choose a new key for a new assignment. Requests without a key remain supported for compatibility but **are not retry-safe**. Hosted keyed creation requires migration 008; apply migrations only after the owner verifies/rotates the historically exposed service-role credential and approves a safe environment.
