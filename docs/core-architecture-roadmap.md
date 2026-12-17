# Core architecture: reliability roadmap

## Implemented foundation

Assignment transitions validate the current state, owner and required client-provided
`expected_updated_at`. Updates use a conditional write against the version read by
the server; if another request wins, the API returns HTTP 409 rather than applying
an update based on stale state. The workspace sends its displayed version and
refreshes after a conflict. API consumers should keep `updated_at` from a response
and include it as `expected_updated_at` with their next PATCH or DELETE.

Readiness queries only qualifying passing checks, either linked to the assignment
or within the existing 24-hour pre-start window. Both database paths bound results
and hosted storage errors fail the request rather than reporting a false negative.
Migration 004 adds the indexes for hosted lookups; SQLite adds its indexes on startup. Migration 005 installs a service-role-only transactional RPC for hosted PATCH transitions. Migration 006 atomically creates hosted assignments and events, and rechecks organization membership inside the transaction. SQLite wraps assignment creation, transition and deletion with their audit writes in transactions.
The existing readiness policy still allows an unlinked or differently linked passing
check in the time window, and start_session is intentionally not gated by readiness.

## Next priorities

1. **Complete lifecycle coverage.** Hosted creation, PATCH transitions and deletion use atomic RPCs. Review retention and authorization, then verify the RPCs in an approved staging environment.
2. **Preparation flow.** Checklist add, toggle and remove controls are available;
   perform accessibility and localization reviews and real-browser testing.
3. **Reliable metrics at scale.** Personal and organization quality data are now
   scoped separately; unsupported local metrics are marked unavailable. Hosted
   quality and reports use a single-statement database snapshot. Report inputs are materialized in memory; move numerical aggregation into the database and load-test larger datasets.
   Define close-out and follow-up timing before treating metrics as authoritative.
4. **Deployment and operations.** Review migrations 003 through 009 and, following credential verification and explicit approval, apply them through the
   project's normal migration process, verify them in staging, then run hosted
   smoke tests with real credentials. Add observability and failure alerts without
   logging personal or session content. Establish backup/restore exercises.
5. **Continuous verification.** Add CI jobs for lint, TypeScript build, unit tests,
   database migrations and authenticated hosted-style end-to-end tests. Add load
   tests and query-plan checks before assuming indexes solve production scale.

## Boundaries

Version checking cannot protect against writers that fail to update `updated_at`. Keyed assignment creation is idempotent, but unkeyed callers can duplicate after a lost response. Hosted behavior has been tested with mocks and PGlite, not a live Supabase project. Never include interpretation content or secrets in diagnostic logs.
