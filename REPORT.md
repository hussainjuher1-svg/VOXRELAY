# Backend hardening report

## Completed

1. **Keyed assignment creation.** Local SQLite and hosted migration 008 accept `Idempotency-Key` on assignment POST. For the same actor and validated payload, a retry returns the original creation record; a different payload with the same key returns 409. Reservation, creation and audit/event insertion are atomic. When an assignment is deleted, its stored creation response is erased and a matching retry returns 410. Keys are optional for backward compatibility: existing clients do not yet send them, and unkeyed requests remain vulnerable to duplicate creation on uncertain retries. See README for the contract.
2. **Reporting snapshot.** Hosted migration 009 collects scoped, minimized report inputs in one SQL statement snapshot; the previous 10,000-row limit and multi-request reads are removed. Local quality data is read in one SQLite transaction. Existing API calculations are retained. The RPC materializes data in database and API memory, and numerical aggregation remains in the API; load testing and query-plan review are still needed for large datasets.
3. Earlier work requires assignment mutation versions, provides atomic hosted deletion in migration 007, and normalizes supported long terminology language names. Iframe layouts were not changed.

## Verification

- `npx tsc -b`: passed.
- `npm run lint`: passed.
- `npm test`: passed, 53 files / 315 tests.
- `npm run build`: passed, with the existing large-chunk warning.
- Focused tests cover keyed replay, mismatched payload, deleted-record privacy, rollback, hosted grants and scoping, and 10,005 report records. Hosted API tests use mocks; migration tests use PGlite. Concurrent real-PostgreSQL behavior and hosted integration are not verified.

## Not completed

- **Local organizations/memberships and the two-account offer-to-close-out and cross-org denial tests remain unimplemented.** Local organization assignment creation still fails closed with 501; this is not hosted parity.
- Existing creation clients do not automatically provide idempotency keys. Numerical report aggregation is not fully database-side and can consume considerable memory on very large data sets.
- Real PostgreSQL migration tests, hosted/browser integration and load testing remain outstanding. No live migration, deployment, production data, or merge was performed.

## Before any real PostgreSQL or staging migration

The owner must verify the historical service-role credential exposure documented in `HANDOFF.md` and rotate the credential if necessary. Do not share credentials in chat. Obtain explicit approval and use a safe, disposable or approved environment before applying migrations 007–009; none was applied here.
