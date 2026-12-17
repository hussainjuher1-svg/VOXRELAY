# Current implementation report

## Completed in this pass

- Consolidated README into one code-grounded guide, preserving the historical `WorkspaceGate`/`AssignmentsPage` distinction, migrations 005–007 and later migrations, required mutation versions, and idempotency caveats.
- Hardened assignment timestamps to require complete ISO calendar date-times with seconds and an explicit `Z` or `±HH:MM` offset; invalid dates, timezone-less inputs and rollover times are rejected. Unit tests cover leap years, offsets and invalid forms.
- Fixed local signup redemption of an already-approved organization-linked interpreter invite to create an active interpreter membership. Existing disposable SQLite handler tests cover an offer → accept → ready → session → close-out and cross-org GET/POST/PATCH/DELETE denials; memberships are seeded for that lifecycle test.
- Added in-memory idempotency keys to the interpreter iframe, React creation form and React ICS import. Retries with unchanged payload use the same key; conflicts are surfaced. Keys do not survive a page reload. JSDOM tests cover iframe/React manual form retries and conflicts; the ICS import retry path is not independently tested.
- Routed `/app/assignments` and `/app/assignments/:id` to API-backed React `AssignmentsPage`, with checklist, offer actions and visible loading failures. Session-focus routes already use React. JSDOM route tests mock authentication and APIs; they are not real browser end-to-end tests.

## Verification

After each behavior slice, `npx tsc -b`, `npm run lint`, `npm test`, and `npm run build` were run. Latest full test run: **54 files / 322 tests passed**. The first route-slice lint run failed on memoization dependencies; after fixing it, lint, typecheck, build and focused route tests passed. Build retains a large-chunk warning. Hosted tests use mocks, UI tests use JSDOM, and migration tests use PGlite, not real PostgreSQL.

## Remaining gaps

- Local organization parity is **not complete**: member invitation issuance, membership administration, and broader local organization resources still need implementation and authorization tests. The interpreter invite test uses a pre-seeded approved access request, not a real invite issuance workflow.
- Other `/app/*` routes still use iframe workspaces; the React assignment page does not yet offer rescheduling or organization-wide assignment management. A real signed-in browser test of the new route and session flow is still needed.
- Assignment creation keys are kept only in page memory, so reload/crash recovery remains unresolved. ICS import retry behavior needs a dedicated test. External unkeyed callers remain non-idempotent.
- The requested broader persistence review and real PostgreSQL/hosted integration and load testing remain outstanding. No live production data, deployment, or merge was touched.

## Safety

Before any real PostgreSQL/staging migration, the owner must verify the historical service-role credential exposure documented in `HANDOFF.md` and rotate the key if necessary. Do not share credentials in chat.
