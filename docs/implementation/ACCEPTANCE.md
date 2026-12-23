# ShopOS acceptance, QA and release test plan

**Status:** test requirements and planned evidence only. No tests were run for this documentation update. Canonical tasks: [../tasks.md](../tasks.md). Test commands and fixtures become executable in F03/F04; QA may design cases now.

## 1. Required test layers

| Layer | Where / method | Evidence |
|---|---|---|
| Unit | Vitest, pure domain functions, validation, mappings, state transitions | Test names, exact command/output, edge cases incl negative inputs |
| Database integration | PGlite for compatible SQL; isolated real PostgreSQL/Supabase for auth/RLS/RPC/storage/Edge semantics | Clean migration apply, two tenant fixtures, roles and negative tests, concurrency/retry |
| Contract | Schema adapter and generated types, error/idempotency semantics | Frontend/backend agreement and compatibility across consumers |
| UI component/integration | Actual components with typed fixtures allowed during development | Accessible state transitions, locale, mobile/desktop keyboard and validation |
| End-to-end | Agreed browser runner (evaluate Playwright); actual server, synthetic accounts | Test login, actions, DB and visible results, no mocked-only final acceptance |
| Security | Independent auth/RLS/secret/dependency validation and negative tests | Cross-tenant/branch, ID spoof, role escalation, service-key absence, provider verification |
| Release | Isolated staging real services and CI, manually validate supported hardware if automated tests unavailable | Build, smoke, recovery, monitoring, explicit limitation and owner release decision |

F03 establishes actual project scripts for typecheck, lint, test, build; F04 establishes database test procedure, Q01 records additional integration/E2E commands. Run targeted tests on each slice; run full checks on integration and release. Report exact commands, environment/commit, pass/fail/skipped counts and known limitations. Never count a test that wasn't run or waive a critical failure.

## 2. Shared engine acceptance matrix

| Feature / risk | Required scenarios | Linked tasks |
|---|---|---|
| Tenancy/auth | Two unrelated orgs, two branches each, owner, branch staff, different role, platform admin and inactive member; read/write/export/storage/RPC guessed ids denied; authorized allowed; switch/logout cache cleaned | A01–A04, DB04, Q02 |
| Catalogue/inventory | Tenant-scoped SKU and serial uniqueness, valid product/service, exact units, fractional conversion, receiving/transfer, expiry, negative-stock policy, concurrent sales and audit reason | E04, E05A/B, E10, Q03 |
| Sales/invoices | Draft totals vs trusted posting, decimal rounding, discount, taxable/non-taxable and approved intra/inter-state snapshots, invoice uniqueness; insufficient stock/unauthorized request fails atomically | E06A/B, E07A/B, Q03 |
| Tender/returns | Mixed/partial tender, failed/pending/captured status, wrong id/amount, retry duplicate, partial item return, previous returned quantity and refund balance, correct stock disposition, immutable historical invoice | E08A/B, E06B, Q03 |
| Finance/reports | Cash opening/closing, revenue vs tax/refund/cost, supplier/customer balances, branch aggregate matches source, filter/export authorization, empty period | E09B/E10/E11/E14, Q03 |
| Scheduling | Overlapping bookings, concurrent check/insert, timezone/day boundary, reschedule/cancel, resource/service assignment, unauthorized edits | E12, C02/L01/R02 |
| Notification/integration | Sandbox only, malformed payload, retry/dedupe, consent/opt-out, provider unavailable and audit redaction | E13/E18/I02 |
| Files/audit | Tenant file access, type/size validation, signed access expiry, unauthorized export, immutable audit, no secrets/clinical data in logs | E16/E17,Q02 |

Use approved exact tax/credit/refund rules and synthetic amounts; do not guess regulatory behavior. For core posting tests, verify database state and UI both: stock before/after, invoice totals, payment ledger, source references and audit records. Replay same request; prove no duplicate movement/capture. Simulate parallel requests and forced mid-transaction failure; prove rollback.

## 3. Industry end-to-end scenarios (launch five plus pharmacy extension candidate)

| Workspace | Happy path | Edge / negative path | Exit task |
|---|---|---|---|
| Grocery & Kirana | Receive 10 kg of product, sell 1.25 kg, collect approved mixed tenders, return 0.25 kg, view updated stock/receipt/report | Duplicate barcode, expiry, unavailable stock, unauthorized branch/refund; expected 9 kg if returned stock is sellable and no other changes | G04 |
| Mobile & Electronics | Receive serial/IMEI device plus accessory, sell once, view warranty and return or approved repair journey with job card/parts | Duplicate serial, concurrent sale, unauthorized warranty/repair details, incorrect return reference | M04 |
| Restaurant & Cafe | Create table order with modifiers, KOT to KDS, mark prepared/served, split final bill and settle, verify recipe usage and close table | Replayed ticket, cancel after kitchen, conflicting table edit, split rounding, ingredient movement once, takeaway | R05 |
| Clinic | Register synthetic patient, select doctor slot, queue, clinician-authored visit/prescription record if approved, consultation invoice/payment | Receptionist denied restricted clinical data, duplicate slot, tenant isolation, access audit and export authorization; no automated medical advice | C05 |
| Salon & Spa | Select service/staff/slot, reschedule, finish service, redeem approved package or pay, calculate approved commission and report | Booking collision, cancellation/refund policy, client details limited, no double package redemption | L04 |
| Pharmacy (extension candidate, synthetic data only) | Register synthetic patient, capture prescription, receive medicine batch, dispense against prescription, view invoice/report | Denied sale of restricted medicine without prescription, duplicate dispensing beyond prescribed quantity, cross-tenant prescription access, receptionist access to restricted medicine records | PH06 |

Industry task completion requires real shared engine writes, configured navigation, secure backend, UI success/failure states, and no duplicate engine, not a disconnected prototype.

## 4. SaaS platform acceptance

- Onboard two businesses under authorized accounts; separate branches/modules/nav/widgets; switch only assigned contexts. Validate module dependency errors and preserving data when disabled. U05/A04.
- Platform admin cannot be obtained through tenant membership or client role injection. Admin operations scoped and audited; tenant owners cannot read other tenants or platform-only records. SA04/Q05.
- Trial starts/ends using approved calendar semantics; annual Startup version and invoice match configured tax. User cannot mark payment captured; wrong amount or signature, duplicate callback, out-of-order, timeout and retry handled. Activate only based on verified evidence and approved confirmation. Expiry/renewal preserves required export and data access boundaries. S06/Q05.
- Offline: drafts marked pending, retries share stable unique ID, revoked auth and stock/price changes trigger safe failure/conflict; never mark unverified payment posted. Logout clears appropriate cache. PWA works only for allowed flows; avoid storing clinical data. I05/Q05.
- Responsive mobile/tablet/desktop, keyboard/touch POS, visible focus, text labels, validation and network/empty/denied/loading/success states, English/Hindi/Marathi translation review; no vendor UI/branding. D04/Q04.
- Printer/scanner: test 58mm/80mm, PDF, CSV/approved Excel export and barcode hardware where available; explicit limitation if physical tests are missing. I05.

## 5. Quality gates and evidence template

- **Phase 0 Z00 (before post-foundation builds):** complete backend prerequisites and stable E01–E18 contracts, real tenant/RLS, transaction/financial/stock/scheduling/audit tests and server trial/entitlement foundation; provider checkout and live integrations remain later tasks. No industry UI required; use true backend RPC/API and synthetic data. Verify [P00 exit criteria](../phases/P00-shared-backend.md). Once passed, remaining phases can build concurrently on agreed contracts.

- **Slice closure:** agreed contract/ownership, eligible reuse evidence or original implementation, targeted tests, independent QA, no critical open issues, docs and commit.
- **Integration gate:** real backend/frontend, database checks, full typecheck/lint/test/build plus relevant end-to-end, security review and migration/backward compatibility.
- **Staging release:** all five launch workspace exit tasks, EQA, U05, SA04, S06, I05 and Q02–Q06 satisfied; review privacy/provider decisions and unresolved approved omissions. Explicit scope exceptions need owner approval; do not call a blocked workflow complete.
- **Production gate:** owner approval DEP03, approved environment and secrets, no destructive migration, backup/restore rehearsal, migration plan, monitoring/alerting, documented rollback/recovery and post-release smoke. No deployment or real-money operation in this plan update.

Performance targets are not invented: Q06 records representative devices/data sizes, target metrics agreed with owner (POS interactions, posting latency, report queries, page load, accessibility, memory) and measured results with environment/commit. Investigate slow queries/indexes and leakage. QA blocks release for data loss, tenant/security leakage, exposed secrets, financial inconsistency, failed migration/recovery or unverified material workflow.

Evidence record:
- Task / scenario ID, commit and environment.
- Preconditions, synthetic fixture ids, actor and tenant/branch.
- Exact command or reproducible UI steps; expected and actual.
- Pass / fail / skipped, known limitation, evidence link and reviewer.
- Database/inventory/finance reconciliation where applicable.
- Release blocker, fix commit and retest outcome.
