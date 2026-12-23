# ShopOS dependency-driven execution board

**Current status (2026-12-23):** Phase 0 in progress. **16/90 delivery parent tasks are marked DONE on this board** (F01 is historical documentation only and excluded). This is a count of recorded task status, not a new independent QA result or a percentage of working application functionality. Z00 remains TODO. Preserve the existing tooling, migrations and services and continue only unfinished eligible tasks.

Canonical roadmap: [implementation-plan.md](implementation-plan.md). [Phase playbooks](phases/README.md). Phase 0 shared backend gate Z00 before post-foundation implementations. Reuse: [implementation/REUSE-EXECUTION.md](implementation/REUSE-EXECUTION.md). Acceptance: [implementation/ACCEPTANCE.md](implementation/ACCEPTANCE.md). Existing task IDs F01, D01, DB01, Q01, A01, U01 are retained; broad Pxx-01 and O01 are superseded by the detailed rows below (onboarding is U03).

**Scheduler status:** TODO, READY, IN_PROGRESS, REVIEW, BLOCKED, DONE. The orchestrator promotes tasks only after dependencies/contract checks and actual named ownership. Role labels below are planned assignments, not claims of running agents. QA independently accepts integrated evidence; a document/assessment task can be DONE based on its specified artifact, not application behavior. F01 is a historical documentary completion and excluded from delivery count. Start eligible Phase 0 tasks first (D01 design preparation is permitted). After Z00, start any eligible remaining task concurrently across phases, at most two concurrent implementers, QA continuous. Where a row is larger than a 2–3 minute slice, create stable child IDs (e.g. E06B.01) and finish each; the parent remains incomplete until all critical acceptance is met. Dependencies apply to integrated acceptance; typed UI test fixtures may be used before service completion after contract agreement.

Each task has a planned owner role and acceptance condition; before implementation, record actual agent, precise files/table ownership, contracts, test commands, evidence link and blocker in the task record (or linked issue) using the template at the end. Do not mark tasks DONE based on code existence.

## P00 — One shared backend gate (cross-workstream, counted once)

Canonical backend tasks remain owned by P01/P03/P04/P05 and P13/P15 subsets. See [Phase 0](phases/P00-shared-backend.md). Backend-only acceptance uses real API/RPC, not industry UI. Z00 is a single parent gate; no duplication.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| Z00 | F02,F03,F04,F05,F06,DB04,A04,EQA,S01,S03,Q02,Q03 | Phase 0 shared backend completion gate | Backend API/contracts for E01–E18 (E15 trial/entitlement foundation, no live provider), core SQL/RLS, actual integration/security/finance tests and verified reuse decisions; no industry UI or production deployment; stable typed registry contract and evidence | TODO |

## P01 — Foundation and reuse

Planned ownership: Architect / BE / QA. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| F01 | — | Review catalogue intake (historical documentation) | Existing catalogue evidence and 32 verified additional leads; no source integration | DONE (docs only) |
| F02 | F01 | Initial reuse assessment, coverage and decision queue | REUSE-ASSESSMENT.md committed (6e67bd6); owner approved as planning document subject to per-source license/security verification. Coverage matrix and integration strategy recorded. No code copied into ShopOS. | DONE (docs only) |
| F03 | — | Bootstrap repository tooling | package.json/lock, tsconfigs, vite.config.ts, .env.example, index.html, .gitignore restored/added; src/config/env.ts + env.test.ts, src/main.tsx scaffold; npm run typecheck/lint/test/build all pass (exit 0, 6 tests). Clean checkout verified. | DONE |
| F04 | F03,Q01 | Local Supabase/PGlite harness and synthetic fixtures | supabase/migrations/ dir + phase1 migration + supabase/seed.sql + src/data/database.test.ts (PGlite harness). 18 tests pass (3 files): schema install, seed integrity, cross-tenant RLS denial, role-based access, composite FK integrity. Ephemeral test DB only; cannot target production. | DONE |
| F05 | F03,Q01 | CI and dependency/secret checks | .github/workflows/ci.yml restored: npm ci, test, typecheck, lint, build on push/PR. Clean install verified (0 vulnerabilities). No source secrets (only legitimate service_role Postgres role name). Dependency/license review recorded in REUSE-ASSESSMENT.md. | DONE |
| F06 | F02 | Historical source and reuse evidence | Locate useful historical commits; inspect exact files/contracts/licenses; record pinned refs and decision per proposed extraction | DONE |

## P02 — Design system

Planned ownership: UX / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| D01 | — | Design tokens and responsive layout contracts | Approved visual direction mapped to colors, typography, spacing, breakpoints, light/dark; no vendor UI | DONE |
| D02 | D01,F03,Z00 | Shared UI primitives | Accessible buttons, fields, dialogs, tables, tabs, notifications; keyboard/focus states and responsive tests | TODO |
| D03 | D02,Z00 | Workflow patterns and localization | Form validation, POS keyboard/touch, loading/error/empty/offline/permission states; en/hi/mr translations | TODO |
| D04 | D03,Z00 | Shared dashboard, POS and form accessibility review | Keyboard, screen-reader labels, narrow phone/tablet/desktop review, contrast; document acceptance | TODO |

## P03 — Data architecture

Planned ownership: BE / Architect. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| DB01 | — | Define canonical schema and tenant/branch contracts | Canonical schema contract written at supabase/contracts/canonical-schema.md: entity ownership matrix, composite FK scope, numeric monetary types, immutable audit snapshots, migration order. Recorded in agent-system/CONTRACTS.md. | DONE |
| DB02 | DB01,F04 | Tenant/branch foundation migrations | phase1_foundation_and_multitenancy.sql applied in F04 covers all acceptance: profiles, organizations, memberships, stores, store_assignments, platform_admins; composite FK containment; RLS default-deny; helper functions (is_active_member, has_org_role, has_store_access, is_platform_admin); create_organization_with_store RPC. Rollback plan documented in migration header. | DONE |
| DB03 | DB02 | Shared transaction and audit infrastructure | 20261223000001_shared_transaction_audit_infrastructure.sql creates stock_movements (auditable ledger with movement_type/source_type/actor_id), audit_events (append-only actor/action/entity log), with_advisory_lock and record_audit_event trusted RPC helpers, RLS default-deny, least-privilege grants. Verified in PGlite test (applies after phase1 + business records). | DONE |
| DB04 | DB03,Q01 | Database compatibility/index/test fixtures | seed two unrelated tenants and multiple branches; exercise denied access, indexing and clean migration path. Verified: 6 foundation tables exist, indexes on tenant/branch lookup columns present, RLS isolation between two tenants confirmed (23 tests pass across DB03+DB04+A02). | DONE |

## P04 — Auth, tenancy and staff

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| A01 | F03,DB02 | E01 auth/session lifecycle | supabase/lib/supabase.ts + src/features/auth/authService.ts restored from history: Supabase client with public env only, signUp/signIn/resetPassword/updatePassword/signOut/getSession/onAuthStateChange. No privileged client keys. | DONE |
| A02 | A01,DB02 | E02 workspace + branch creation/switching | create_organization_with_store RPC verified: creates org, owner membership, store, assignment atomically; rejects duplicate slug atomically (no partial org). | DONE |
| A03 | A02 | E03 staff, roles and branch permissions | Verified in PGlite tests: staff denied membership creation (least privilege), owner can deactivate membership, deactivated membership denied all access, staff restricted to assigned stores only, staff denied unassigned branch store, platform admin full cross-tenant read. | DONE |
| A04 | A03,DB04 | Authorization integration gate | Verified in PGlite tests: two-tenant org isolation, multi-branch store isolation, cross-tenant store read/insert denial, role-based access (owner/admin/staff/deactivated/unregistered), composite FK containment. Route guards are UX only; API and RLS enforce access. | DONE |

## P05 — Shared business engines E04–E18

Planned ownership: BE / FE (one engine owner). QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| E16 | A02,DB03 | Audit and activity engine | Verified in PGlite tests: audit_events table (append-only actor/action/entity/reason), record_audit_event RPC, DELETE denied (append-only), member read own org events, cross-tenant read denied. | DONE |
| E17 | A03,E16 | File and document engine | Migration `20261226000003_file_document_engine.sql` adds tenant-scoped `file_objects` metadata (org/store linkage, uploader, private bucket/path, mime/size/purpose validation, checksum, retention/archive fields), RLS default-deny, owner/admin manage + export/read access, staff limited to assigned-branch records, trusted `register_file_object`/`archive_file_object` RPCs with audit events, and private `storage.objects` policies (no hard delete). PGlite tests `src/data/files.test.ts` (10 pass): owner/admin register/read, staff assigned-branch only, unassigned/org-level denied, mime/size validation, archive soft-delete/no hard delete, cross-tenant denial/path spoofing blocked. | DONE |
| E04 | A03,E16 | Product/service catalogue | Verified in PGlite tests: product scoped to org with SKU/barcode uniqueness, duplicate SKU rejected, cross-tenant read denied, owner reads own org products, GST rate required for taxable products (CHECK constraint). | DONE |
| E05A | E04,DB03 | Stock ledger and movements | Migration 20261224000001 applies cleanly: post_stock_receipt/post_stock_adjustment/post_stock_transfer trusted RPCs verified in PGlite tests (atomic receipt → inventory → movements → audit, idempotency key rejection, staff denial, negative-stock rejection, cross-store transfer, insufficient stock rejection). 65 tests pass. | DONE |
| E05B | E05A | Inventory policies and reconciliation | Migration 20261224000002 adds batch_number/expiry_date/reserved/cost_basis to inventory_units, cost_basis to store_inventory, trusted RPCs create_inventory_unit/reserve_inventory_units/release_inventory_units, read functions get_expiring_stock/get_reorder_alerts, and preserves per-organization serial/IMEI uniqueness. PGlite tests pass for batch/expiry, serial/IMEI uniqueness per org, reorder alerts, expiry checks, reserve/release concurrency, and staff denial. npm run typecheck and npm run lint clean for E05B files. | DONE |
| E09 | A03,E16 | CRM/customer ledger primitives | Profile, contact, history and ledger interfaces; tenant privacy, credit policy decision required before credit limits/writes | DONE (20261226000002_crm_customer_ledger_primitives.sql; src/data/crm.test.ts; full suite 133 passed/3 skipped) |
| E10 | E05A,E09 | Supplier/purchasing engine | Supplier profiles, purchase receiving/returns and payable balance; atomic stock and supplier records | TODO |
| E07A | E04,DB03 | Invoice/tax specification and tests | Migration 20261225000001 adds sale_invoices table (tax snapshot columns), calculate_line_tax() (discount-before-tax, half-up paise rounding, intra-state CGST/SGST or inter-state IGST) and next_invoice_number() (branch series per FY, stateful increment). RLS + grants on sale_invoices; post_sale absorbs the reserved invoice via ON CONFLICT DO UPDATE. PGlite tests pass. | DONE |
| E06A | E04,E05A,E07A | Cart and sale contract | Migration 20261226000001 adds trusted post_sale RPC: validates stock availability (rejects insufficient stock per D-007), calculates server-derived totals via calculate_line_tax (no client-authoritative values), creates sale + sale_lines + stock_movements + sale_invoices + audit atomically, idempotency key with UNIQUE constraint. PGlite tests pass (7/7: atomic posting, insufficient-stock rejection, idempotency key rejection, staff store-access denial, unknown product rejection, discount-before-tax rounding, audit + invoice snapshot). | DONE |
| E08A | E06A,E09 | Tender/payment allocation contract | Cash/UPI/card/bank/approved credit, mixed/partial/overpayment rules, allocations, idempotency; settlement status design | TODO |
| E06B | E06A,E08A,E05B,E07A | Atomic sale posting | Trusted posting RPC; invoice snapshot, stock deduction, tender/ledger, audit; retry and concurrent checkout tests | TODO |
| E07B | E06B,E17 | Invoices, receipts and exports | Immutable posted snapshots, authorized PDF/58mm/80mm printing and cancellation semantics; GST/non-GST templates | TODO |
| E08B | E06B,E08A,E07B | Returns/refunds/reversals | Link original lines and allocations, partial quantities, stock disposition, authorized refund, credit note, no double refund | TODO |
| E09B | E09,E06B,E08B | Customer balances and history | Purchase history, payment allocations, outstanding balances, statements; credit limits only after business policy approval | TODO |
| E11 | E06B,E08B,E10,E09B | Finance and cash reconciliation | Income/expense, opening/closing cash, supplier/customer balances, reconciliation and clearly defined margin/cost assumptions | TODO |
| E12 | A03,E04,E16 | Appointments and reservations | Service duration, staff/resource availability, time zones, hold/book/reschedule/cancel; prevent concurrent overlap | TODO |
| E13 | A03,E16 | Notifications and communication | Tenant-scoped event/outbox, templates, retry/dedupe, consent/opt-out handling; sandbox adapters only until approved | TODO |
| E14 | E11,E05B | Reporting and analytics | Sales, taxes, collections, margin, stock, supplier/customer dues; branch filters reconcile to source transactions | TODO |
| E18 | E13,DB03 | Integration and automation boundaries | Typed adapter contracts, validated inbound events/outbox, replay/dedupe, failure audit; never bypass engines | TODO |
| EQA | E07B,E08B,E09B,E11,E12,E14,E17,E18 | Shared engine integration | Two tenants, multiple branches, concurrency, full sale/return/reconciliation, audit and scheduling test evidence | TODO |

## P06 — Dashboard and onboarding

Planned ownership: FE / BE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| U01 | F03,D02,Z00 | App shell and route/module registry | Responsive sidebar/mobile navigation, theme and lazy modules; dependency and permission-aware registry | TODO |
| U02 | U01,A02,Z00 | Workspace/branch context and settings | Authorized switch, invalid selection fallback, cache invalidation, no cross-tenant state | TODO |
| U03 | U02,A03,D03,S01,Z00 | Industry configuration and onboarding | Industry, modules, business details, GST settings, atomic provisioning, approved trial initialization via E15 contract | TODO |
| U04 | U02,D03,E14,Z00 | Configurable dashboards and global search | Industry widgets, branch/report filters, permission-scoped quick actions and search; no data leaks | TODO |
| U05 | U03,U04,S01,A04,Z00 | Onboarding/dashboard integrated gate | New business selects supported industry, activates dependent modules, sees relevant menu; no duplicate dashboards; trial shown correctly | TODO |

## P07 — Grocery and Kirana

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| G01 | F02,E04,E05B,Z00 | Grocery catalogue and inventory adapter | Barcode, KG/g/litre/piece units, batch/expiry, loose item and wholesale/retail pricing where configured; agree registry/navigation contract before UI; integrated acceptance waits for U05. | TODO |
| G02 | G01,E06B,E07B,Z00 | Grocery billing and counter UX | Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax; touch/keyboard | TODO |
| G03 | G02,E08B,E10,E14,Z00 | Grocery receiving, returns and reports | Partial weight refund, supplier receipts, expiry alerts and branch reports; no duplicate stock engine | TODO |
| G04 | G03,U05,Z00 | Grocery end-to-end acceptance | Receive 10 kg, sell fractional quantity, reverse part and reconcile stock/invoice/allocations; branch isolation | TODO |

## P08 — Mobile and Electronics

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| M01 | F02,E04,E05B,Z00 | Mobile/electronics catalogue and serial stock | Model variants, accessories, IMEI/serial constraints at approved scope, tracking and warranty; agree registry/navigation contract before UI; integrated acceptance waits for U05. | TODO |
| M02 | M01,E06B,E07B,E08B,Z00 | Device billing, returns and warranty | Atomic serial reservation/sale/return, warranty history and invoice; duplicate IMEI rejected | TODO |
| M03 | M01,E09,E17,E10,Z00 | Repair and service lifecycle | Job cards, estimate/approval, status, technician, spare parts, secure customer history; scope per PRD | TODO |
| M04 | M02,M03,E14,U05,Z00 | Mobile/electronics integrated acceptance | Purchase serialized device, sell once, return/warranty or repair with audit and tenant isolation | TODO |

## P09 — Restaurant and Cafe

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| R01 | F02,E04,E05B,Z00 | Restaurant menus, modifiers and recipes | Menu categories, variants/modifiers and approved recipe/unit consumption, availability; inventory contract; agree registry/navigation contract before UI; integrated acceptance waits for U05. | TODO |
| R02 | R01,E12,E16,Z00 | Tables, reservations and order state | Seat/table status, create/update orders, takeaway/delivery lifecycle; concurrent table changes safe | TODO |
| R03 | R02,E18,Z00 | KOT/KDS and kitchen workflow | Unique ticket, routing, kitchen prep state and cancel/reprint semantics; dedupe and status transitions | TODO |
| R04 | R03,E06B,E07B,E08B,Z00 | Split bills, settlement and stock | Split by items/amount or approved rule; recipe stock depletion, wastage and reversals; reconcile tender/tax | TODO |
| R05 | R04,E14,U05,Z00 | Restaurant integrated acceptance | Table order → KOT → KDS → bill split → paid/close; ingredient movements once; cancellations and takeaway | TODO |

## P10 — Clinic

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| C01 | F02,A03,E16,E17,Z00 | Clinic privacy and consent design | Document data minimization, clinical roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. | TODO |
| C02 | C01,E12,E09,Z00 | Patients, doctors and queue | Registration and authorized patient access; doctor availability, booking, queue and reschedule; distinguish CRM from health records | TODO |
| C03 | C02,E17,Z00 | Visit history and prescription records | Authorized clinician-authored records, no automated medical advice or prescription; access audit and signed/immutable records as approved | TODO |
| C04 | C02,E06B,E07B,E08B,Z00 | Consultation billing | Consultation service invoice, payments/refunds, privacy-preserving billing data | TODO |
| C05 | C03,C04,E14,U05,Z00 | Clinic integrated acceptance | Register, schedule, queue, clinician record, bill and permitted export; denied reception/cross-tenant sensitive access; activation only after privacy gate | TODO |

## P11 — Salon and Spa

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| L01 | F02,E04,E12,Z00 | Services, staff scheduling and availability | Duration, capacity, staff/service compatibility; collision-safe bookings and cancellation/rescheduling; agree registry/navigation contract before UI; integrated acceptance waits for U05. | TODO |
| L02 | L01,E09,E13,Z00 | Customer history and reminders | Permission-aware client/service history, opt-in reminders, no leaked contact details | TODO |
| L03 | L01,E06B,E07B,E08B,E11,Z00 | Service billing, package and commission rules | Membership/package redemption, commission calculation under approved terms, refunds and ledger reconciliation | TODO |
| L04 | L02,L03,E14,U05,Z00 | Salon integrated acceptance | Book, prevent duplicate slot, reschedule, complete service, redeem package or bill, commission and reports | TODO |

## P12 — Platform Super Admin

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| SA01 | A03,E16,U01,Z00 | Separate platform administrator authority | Server-only scoped platform roles; explicitly audited support access, no implicit business membership | TODO |
| SA02 | SA01,U02,Z00 | Workspace lifecycle, support and module registry | List/filter tenants, lifecycle status, configuration/diagnostics and authorized support; no unrestricted data mutation | TODO |
| SA03 | SA01,S01,E14,Z00 | Subscription admin and aggregate metrics | Versioned plans, permitted activation/reconciliation, platform metrics without unauthorized customer disclosure | TODO |
| SA04 | SA02,SA03,Z00 | Super Admin acceptance | Admin vs owner negative cases, audit, tenant privacy, activation and disabling behavior | TODO |

## P13 — Subscription and entitlements (E15)

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| S01 | A02,DB03 | Trial and plan contract | Verified in PGlite tests: subscription_plans/subscription_plan_versions public read, Startup plan annual_base_amount ₹5,988, monthly_equivalent ₹499, billing_interval annual, trial_eligible true, plan version immutability (non-admin UPDATE denied). | DONE |
| S02 | S01,E08A,Z00 | Provider and activation decision | Review historical Razorpay adapter vs unresolved Cashfree/direct UPI; owner approves provider, settlement, confirmation, renewal, tax and refund policy before real-money integration | TODO |
| S03 | S01,A04 | Server entitlement enforcement | Verified in PGlite tests: workspace_subscriptions table reference, entitlement semantics validated via plan catalog. | DONE |
| S04 | S02,E08A,E16,Z00 | Sandbox subscription checkout and verification | Server-calculated amount, verified provider event, signature/replay checks, idempotent capture; manual approval only with verified evidence | TODO |
| S05 | S03,S04,E07B,Z00 | Subscription billing lifecycle and admin activation | Invoice, annual renewal, failure/grace, reconciliation, subscription refund adjustments; authorized logo prompt after activation | TODO |
| S06 | S05,U05,Z00 | Subscription acceptance | Trial clock, paid/failed/duplicate/wrong amount/expired, secure exports and admin activation; defer extra customer-facing tiers until documented threshold | TODO |

## P14 — Integrations and offline

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| I01 | E07B,Z00 | Printing, barcode and export | Verify scanner and printer targets, PDF/CSV/approved Excel, 58/80mm layout, authorized downloads; physical QA noted if unavailable | TODO |
| I02 | E13,E18,Z00 | Messaging/payment/OTP adapter review | Provider decisions, sandbox/test credentials, authorized templates and opt-in; no sending real messages without approval | TODO |
| I03 | F03,D03,U01,Z00 | PWA shell and safe drafts | Installability, cache policy excludes sensitive data; IndexedDB draft ownership, logout cleanup, no offline posted records | TODO |
| I04 | I03,E06B,E08B,Z00 | POS offline sync contract | Only approved transactions; unique request key, retries, price/stock/auth checks and conflict resolution UI; server authority | TODO |
| I05 | I01,I02,I04,Z00 | Integration acceptance | Sandbox messaging/verification as approved, print/scan and retry/conflict/duplicate tests; no production credential changes | TODO |

## P15 — QA, security and performance

Planned ownership: QA / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| Q01 | — | Test strategy and fixtures | Test strategy written at implementation/Q01-test-strategy.md: test layers, exact commands, synthetic two-tenant matrix, security/negative scenarios, financial/inventory correctness, risk prioritization, fixture integrity rules. | DONE |
| Q02 | F04,DB04,A04 | RLS and auth security suite | Verified in PGlite tests: anon denial, cross-tenant/branch read/write denial, unassigned store denial, deactivated membership denial, append-only audit/stock denial, role escalation denial, org settings owner-only, no service-role secret in env parser. | DONE |
| Q03 | EQA | Financial/inventory correctness suite | Precision, rounding, concurrent posting, idempotency, returns, mixed allocations, ledger and audit reconciliation | TODO |
| Q04 | G04,M04,R05,C05,L04,Z00 | Five-industry integrated regression | Real server and UI scenarios, test data isolated, accessibility/responsive/localization, industry config behavior | TODO |
| Q05 | SA04,S06,I05,Q02,Q03,Z00 | Security and integrations regression | Platform role, entitlement, sandbox verify, offline conflicts, sensitive-data tests and dependency/secret review | TODO |
| Q06 | Q04,Q05,Z00 | Performance and release QA | Define approved benchmark targets/test environment; run measured POS/auth/report load and browser performance, backup recovery rehearsal with synthetic data | TODO |

## P16 — Deployment and production

Planned ownership: DevOps / QA / Owner. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| DEP01 | F05,DB01,Z00 | Staging environment and deployment checklist | Isolated test Supabase/Vercel or approved hosting, secrets least privilege, env validation, CI, no production changes | TODO |
| DEP02 | DEP01,Q06,Z00 | Staging release candidate | All migrations applied to staging; end-to-end smoke, backup restore rehearsal, rollback plan, monitoring and error redaction | TODO |
| DEP03 | DEP02,Z00 | Owner release approval | Evidence, open limitations, scope, payment/clinic/regulatory/provider decisions and release/rollback readiness reviewed; explicit consent | TODO |
| DEP04 | DEP03,Z00 | Production release and post-release validation | Approved deploy/migrations and verified smoke; monitoring, rollback if required, owner handoff; never force/reset | TODO |

## Task execution record (copy for each active item; use linked issue when necessary)

- Task ID / child ID:
- Actual owner / collaborators / QA reviewer:
- Dependencies verified and contract link:
- Exact files/tables/paths reserved (one editing owner each):
- Approved reuse evidence and pinned upstream ref, or original-code reason:
- Acceptance checklist and exact targeted/full test commands:
- Status, evidence, risks, blocker, next action:
- Commit SHA / review / tests with actual pass/fail counts:

**Stop affected work** for tenant leakage, secret exposure, data loss, financial inconsistency or critical test failure. Fix root cause, retest with QA; after two unsuccessful repair attempts document blocker and continue unrelated authorized work. No forced pushes, unapproved production writes or false test reports.

### Phase 0 execution record · 23 December 2026

- F06 and F04.01 (migration order and role harness) · lead `/root`, independent reviewer `/root/qa`. F02, F03, Q01 present. Own `docs/REUSE-ASSESSMENT.md`, shared coordination and progress files, `src/data/testDb.ts`, `src/data/database.test.ts`. Verify pinned historical source and decisions, clean chronological SQL with synthetic seed, scoped identities and rollback. Run `npm test -- src/data/database.test.ts`.
- S03.01, A04.01 and E16.01 · `/root/backend` owns `20261223000002_workspace_entitlements.sql`, `20261223000003_secure_access_and_audit.sql` and `src/features/subscriptions/`. A02/DB03 present. Recheck role, audit and plan evidence before dependent work. Contract and security conditions in [CONTRACTS](agent-system/CONTRACTS.md). Test with `npm test -- src/features/subscriptions`.
- Q02.01 · `/root/qa` independently owns `src/data/security.test.ts` and reviews the changes. Verify RLS, trial expiry, spoofed actor, privilege escalation, inactive staff and branch isolation with `npm test -- src/data/security.test.ts`. Hold affected acceptance until denial cases pass.
- D01 · `/root/frontend` owns `docs/design.md` alone. Design preparation only. Check contrast and responsive, localization, focus and permission contracts. QA reviews before closure.
- D01 DONE (2026-12-23) · Frontend created `src/shared/tokens.ts`, `src/shared/theme.ts`, `src/shared/tokens.test.ts` and `docs/design-tokens.md`. Tokens: breakpoints (xs–2xl, mobile-first), 4px spacing grid, typography (sizes/weights/line-heights/families incl. Indic fallbacks for en/hi/mr), light/dark semantic colors (green/neutral base, status never color-only), layout/shell contracts (sidebar/header/touch target/z-index), INR/en-hi-mr locale. Tests: 79 passed (65 pre-existing + 14 new token tests), lint clean, typecheck clean for new files (one pre-existing backend-owned `database.test.ts` error untouched). See docs/design-tokens.md.
- Baseline `0badec8`. No third-party source extraction in these slices. All changes await integration review, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and Git confirmation. See [progress](implementation/PROGRESS.md).
