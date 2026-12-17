# Core system report

## Completed in this pass

- Added local SQLite organizations' membership records with one active membership per user, session membership resolution, and organization-admin membership creation for local invite signup. Existing local org admins with a known organization are backfilled without reactivating removed memberships.
- Added local organization assignment offers and authorization: staff can offer to active members and view their organization's assignments, while only the assigned interpreter can mutate or delete them. Cross-organization access is denied, and private checklist and note fields are redacted from organization staff responses. Assignment creation/transition events and audits are written in the same SQLite transaction.
- Added a disposable SQLite handler test with seeded membership fixtures: organization offer → accept → device check evidence → ready → start → close-out, cross-org GET/POST/PATCH/DELETE denials, and same-org staff restrictions and redaction. This is not a browser, real invite-to-membership, or hosted end-to-end test.

## Verification

After this slice, `npx tsc -b`, `npm run lint`, `npm test` (53 files / 316 tests), and `npm run build` all passed. Build retains the large-chunk warning. Hosted API tests use mocks, iframe tests use JSDOM, and PostgreSQL migrations are tested with PGlite rather than a running PostgreSQL server; none proves real hosted or browser integration.

## Still outstanding

- Organization and membership parity is incomplete: local member administration and interpreter invitation/acceptance have not been implemented, and the lifecycle test seeds membership records directly. Other local organization resources and policies have not been audited for hosted parity.
- Existing assignment-creation clients still do not supply/reuse idempotency keys; unkeyed POST retries can duplicate. All mutation clients' conflict recovery has not been fully audited.
- `/app/*` remains a mixture of iframe workspaces and API-backed React routes. The requested routing unification and sample-data removal have not been done.
- Transactional persistence and error handling for device checks, availability, rates, billing, support, and invites still require the requested review and work. README has not undergone the requested full duplicate-section cleanup.
- Reporting snapshot RPC materializes its inputs in memory and requires load testing. Existing hosted migrations are not validated against a real PostgreSQL server or hosted service.

## Safety and owner action

No live production data, real staging, deployment, or merge was touched. Before any real PostgreSQL/staging migration, the owner must verify the historical service-role credential exposure documented in `HANDOFF.md` and rotate the key if necessary; do not share credentials in chat.
