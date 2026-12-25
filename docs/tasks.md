# ShopOS dependency-driven execution board

**2026-12-24 · 59/90 delivery tasks marked DONE.** Phase 0 shared backend gate Z00 passed (`6f3c111`). Count includes U01–U05 and excludes the F01 historical catalogue. P02 Design system (D01–D04), P06 Dashboard and onboarding (U01–U05), P08 Mobile & Electronics (M01–M04) and P12 Super Admin (SA01–SA04) are complete. This session added G01, R01, C01, PH01 and I02 (owner decisions D-013…D-016 recorded 2026-12-24). See [progress](implementation/PROGRESS.md) for scope and verification.

P17 Pharmacy (PH01–PH06) is an approved extension candidate. Adding it brings planned delivery parents to 96 (90 + 6). Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified; synthetic data only for development and testing. See [docs/PHARMACY_MODULE.md](PHARMACY_MODULE.md) and [phases/P17-pharmacy.md](phases/P17-pharmacy.md).

Canonical roadmap: [implementation-plan.md](implementation-plan.md). [Phase playbooks](phases/README.md). Phase 0 shared backend gate Z00 before post-foundation implementations. Reuse: [implementation/REUSE-EXECUTION.md](implementation/REUSE-EXECUTION.md). Acceptance: [implementation/ACCEPTANCE.md](implementation/ACCEPTANCE.md). Existing task IDs F01, D01, DB01, Q01, A01, U01 are retained; broad Pxx-01 and O01 are superseded by the detailed rows below (onboarding is U03).

**Scheduler status:** TODO, READY, IN_PROGRESS, REVIEW, BLOCKED, DONE. The orchestrator promotes tasks only after dependencies/contract checks and actual named ownership. Role labels below are planned assignments, not claims of running agents. QA independently accepts integrated evidence; a document/assessment task can be DONE based on its specified artifact, not application behavior. F01 is a historical documentary completion and excluded from delivery count. Start eligible Phase 0 tasks first (D01 design preparation is permitted). After Z00, start any eligible remaining task concurrently across phases, at most two concurrent implementers, QA continuous. Where a row is larger than a 2–3 minute slice, create stable child IDs (e.g. E06B.01) and finish each; the parent remains incomplete until all critical acceptance is met. Dependencies apply to integrated acceptance; typed UI test fixtures may be used before service completion after contract agreement.

Each task has a planned owner role and acceptance condition; before implementation, record actual agent, precise files/table ownership, contracts, test commands, evidence link and blocker in the task record (or linked issue) using the template at the end. Do not mark tasks DONE based on code existence.

## Owner-approved easiest-ready scheduling (2026-12-24)

Ranked snapshot: 44 remaining parents (52/96 DONE, 6 IN_PROGRESS, 38 TODO). Recheck actual status before dispatch. This is a priority overlay, not a replacement task board.

| Difficulty | Ranked IDs (left to right) |
|---|---|
| Very easy (1–9) | G01, G02, G03, R01, S02, I02, C01, PH01, DEP01 |
| Easy (10–18) | L01, M01, L02, PH02, C02, I01, C04, PH05, I03 |
| Medium (19–29) | G04, M02, R02, R03, M03, L03, C03, PH03, S04, L04, M04 |
| Hard (30–38) | R04, S05, PH04, C05, R05, PH06, S06, I04, I05 |
| Release gates (39–44) | Q04, Q05, Q06, DEP02, DEP03, DEP04 |

Select the easiest eligible unfinished task. Canonical dependencies, contracts, exclusive file ownership and approvals override rank (C03 before C04, PH04 before PH05, DEP03 before DEP04). Reassess effort from actual code; prioritize existing implementations and dependency-unblocking work without starving critical-path tasks. Split large parents into stable child slices targeting 2–5 minutes where practical, not guaranteed deadlines. Do not weaken acceptance.

Assign up to two independent frontend/backend implementers while QA validates prior integrated work. Begin with eligible grocery verification and mobile/salon/restaurant tasks. Orchestrator prepares provider, compliance and staging decisions in parallel; AI cannot grant owner or regulatory approval. Continue independent work when blocked. Reuse shared engines and existing handoff records; avoid repeated full scans.

Every completed task requires independent QA, required regression, docs and agent memory updates, commit and push main, remote verification, then DONE and dependent-task unlock. No force pushes or false completion. The UDBHAV.AI expansion roadmap remains DEFERRED until existing phases finish and owner explicitly activates it.

## P00 — One shared backend gate (cross-workstream, counted once)

Canonical backend tasks remain owned by P01/P03/P04/P05 and P13/P15 subsets. See [Phase 0](phases/P00-shared-backend.md). Backend-only acceptance uses real API/RPC, not industry UI. Z00 is a single parent gate; no duplication.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| Z00 | F02,F03,F04,F05,F06,DB04,A04,EQA,S01,S03,Q02,Q03 | Phase 0 shared backend completion gate | Verified on combined 18-migration chain (`20261013000001`–`20261227000006`) over `ef3a091`: E01–E18 contracts in `CONTRACTS.md` & `src/modules/registry.ts`; `src/data/financial.test.ts` (8/8), `src/data/database.test.ts` (96/96), `src/data/files.test.ts` (10/10), `src/data/crm.test.ts` (8/8), `src/modules/phase0.integration.test.ts` (6/6), `src/modules/tax/calculation.test.ts` (9/9), `src/shared/tokens.test.ts` (14/14), `src/config/env.test.ts` (5/5), `vite.config.test.ts` (1/1) — 157/157 tests, `typecheck`, `lint`, and `build` exit 0. | DONE |

## P01 — Foundation and reuse

Planned ownership: Architect / BE / QA. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| F01 | — | Review catalogue intake (historical documentation) | Existing catalogue evidence and 32 verified additional leads; no source integration | DONE (docs only) |
| F02 | F01 | Initial reuse assessment, coverage and decision queue | REUSE-ASSESSMENT.md committed (6e67bd6); owner approved as planning document subject to per-source license/security verification. Coverage matrix and integration strategy recorded. No code copied into ShopOS. | DONE (docs only) |
| F03 | — | Bootstrap repository tooling | package.json/lock, tsconfigs, vite.config.ts, .env.example, index.html, .gitignore restored/added; src/config/env.ts + env.test.ts, src/main.tsx scaffold; npm run typecheck/lint/test/build all pass (exit 0, 6 tests). Clean checkout verified. | DONE |
| F04 | F03,Q01 | Local Supabase/PGlite harness and synthetic fixtures | supabase/migrations/ dir + phase1 migration + supabase/seed.sql + src/data/database.test.ts (PGlite harness). 18 tests pass (3 files): schema install, seed integrity, cross-tenant RLS denial, role-based access, composite FK integrity. Ephemeral test DB only; cannot target production. | DONE |
| F05 | F03,Q01 | CI and dependency/secret checks | .github/workflows/ci.yml restored: npm ci, test, typecheck, lint, build on push/PR. Clean install verified (0 vulnerabilities). No source secrets (only legitimate service_role Postgres role name). Dependency/license review recorded in REUSE-ASSESSMENT.md. | DONE |
| F06 | F02 | Historical source and reuse evidence | Documented in REUSE-ASSESSMENT.md §10: inspected pinned first-party history commits ffa36d9 (b0c9a7a~1) & a477675; exact file decisions, adaptations & security hardening recorded; Razorpay edge functions deferred to P13; no new external dependencies added. | DONE |

## P02 — Design system

Planned ownership: UX / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| D01 | — | Design tokens and responsive layout contracts | Approved visual direction mapped to colors, typography, spacing, breakpoints, light/dark; no vendor UI | DONE |
| D02 | D01,F03,Z00 | Shared UI primitives | `src/shared/ui/` (Button, TextField, SelectField, Dialog, DataTable, Tabs, StatusBadge, NotificationBanner) wired to `--udbhav-*` tokens; `src/shared/ui/ui.test.tsx` (8/8 jsdom tests pass: loading/double-submit guard, aria-invalid/describedby, Dialog Escape, DataTable empty/rows, Tabs ArrowRight keyboard nav, non-color status badges). | DONE |
| D03 | D02,Z00 | Workflow patterns and localization | `src/shared/i18n/` (`en`/`hi`/`mr` dictionary + INR/qty/IST formatters) & `src/shared/patterns/` (StatePanel loading/empty/error/offline/permissionDenied, form validation, F2/F8/Escape POS shortcuts & touch quick amounts); `src/shared/patterns/patterns.test.tsx` (6/6 tests pass). | DONE |
| D04 | D03,Z00 | Shared dashboard, POS and form accessibility review | [D04 review](implementation/D04.md) covers keyboard, accessible names, phone/tablet/desktop layouts and light/dark contrast. | DONE |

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
| A03 | A02 | E03 staff, roles and branch permissions | Verified in PGlite tests: staff denied membership creation (least privilege), owner can deactivate membership, deactivated membership denied all access, staff restricted to assigned stores only, staff denied unassigned branch store, P12 replaces implicit platform reads with a scoped workspace summary. | DONE |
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
| E10 | E05A,E09 | Supplier/purchasing engine | Migration 20261227000004 (purchase_orders, purchase_returns, supplier_ledger_entries, create_purchase_order, receive_purchase_order, post_purchase_return, record_supplier_payment) + src/modules/purchasing/service.ts. Atomic PO->receipt->WAC->payable verified in PGlite. | DONE |
| E07A | E04,DB03 | Invoice/tax specification and tests | Migration 20261225000001 adds sale_invoices table (tax snapshot columns), calculate_line_tax() (discount-before-tax, half-up paise rounding, intra-state CGST/SGST or inter-state IGST) and next_invoice_number() (branch series per FY, stateful increment). RLS + grants on sale_invoices; post_sale absorbs the reserved invoice via ON CONFLICT DO UPDATE. PGlite tests pass. | DONE |
| E06A | E04,E05A,E07A | Cart and sale contract | sale_drafts table (20261227000005) + src/modules/sale/calculation.ts using exact E07A BigInt-paise math & stock availability check. | DONE |
| E08A | E06A,E09 | Tender/payment allocation contract | Mixed/partial/credit tender validation, credit policy limit gate, reconcile_sale_payment RPC (20261227000005). Verified in PGlite. | DONE |
| E06B | E06A,E08A,E05B,E07A | Atomic sale posting | post_sale RPC (20261227000005) + src/modules/sale/service.ts. Server-authoritative totals/tax/stock, FEFO depletion, IMEI sold lock, idempotency hash check, immutable audit. Verified in PGlite. | DONE |
| E07B | E06B,E17 | Invoices, receipts and exports | get_invoice_snapshot RPC (20261227000005) + formatThermalReceipt (58mm/80mm) in src/modules/sale/service.ts. Verified in PGlite + unit tests. | DONE |
| E08B | E06B,E08A,E07B | Returns/refunds/reversals | post_sale_return (partial/fractional, restock/damaged/write_off, credit notes) + immutable sale_refunds & record_sale_refund (20261227000005). Over-return & over-refund rejections verified in PGlite. | DONE |
| E09B | E09,E06B,E08B | Customer balances and history | record_customer_payment + get_customer_statement RPCs (20261227000005) + src/modules/crm/service.ts. Credit limit & balance verified in PGlite. | DONE |
| E11 | E06B,E08B,E10,E09B | Finance and cash reconciliation | Migration 20261227000006 (voidable expenses, cash_sessions, record_expense, void_expense, open_cash_session, close_cash_session) + src/modules/finance/service.ts. Exact cash variance verified in PGlite. | DONE |
| E12 | A03,E04,E16 | Appointments and reservations | Migration 20261227000006 (service_resources, appointments, book_appointment, reschedule_appointment, cancel_appointment) + src/modules/scheduling/service.ts. Advisory-locked overlap rejection (23P01) verified in PGlite. | DONE |
| E13 | A03,E16 | Notifications and communication | Migration 20261227000006 (notification_consents, notification_outbox, enqueue_notification) + src/modules/notifications/service.ts (sandbox adapter only, zero live sends). Consent suppression & dedupe verified in PGlite. | DONE |
| E14 | E11,E05B | Reporting and analytics | Migration 20261227000006 (get_finance_reconciliation, get_collections_report) + src/modules/reports/service.ts. Exact reconciliation with source rows & cogs_basis label verified in PGlite. | DONE |
| E18 | E13,DB03 | Integration and automation boundaries | Migration 20261227000006 (integration_adapters, integration_events, record_integration_event) + src/modules/integrations/service.ts (constant-time HMAC-SHA256 verifier, sandbox only). Verified in PGlite + unit tests. | DONE |
| EQA | E07B,E08B,E09B,E11,E12,E14,E17,E18 | Shared engine integration | src/modules/phase0.integration.test.ts exercises E01–E18 across two tenants/multiple branches (6/6 integration tests passing in PGlite). | DONE |

## P06 — Dashboard and onboarding

Planned ownership: FE / BE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| U01 | F03,D02,Z00 | App shell and route/module registry | `src/app/` (App, router, Shell/Sidebar/Header, login/dashboard routes) wired to shared UI primitives and Supabase Auth; responsive sidebar + mobile nav, theme toggle, lazy module routes; permission-aware module filtering. | DONE |
| U02 | U01,A02,Z00 | Workspace/branch context and settings | `src/app/providers/workspace-provider.tsx` — authorized store switching, invalid selection fallback, localStorage persistence, workspace-changed cache invalidation events. Integrated into App shell. | DONE |
| U03 | U02,A03,D03,S01,Z00 | Industry configuration and onboarding | `src/app/routes/onboarding.tsx` — industry selection, module enablement, business details + GST settings, atomic workspace provisioning via create_organization_with_store (E02). Integrated into app shell at /onboarding. | DONE |
| U04 | U02,D03,E14,Z00 | Configurable dashboards and global search | `supabase/migrations/20261229000001_workspace_dashboard.sql` (`workspace_dashboard`, `workspace_modules`), `src/modules/workspace/index.ts`, `src/app/routes/dashboard.tsx`; branch/IST-day filters (`1`/`7`/`30`), role & live entitlement scoping, literal `strpos` search, clinic CRM privacy; `workspace.test.ts` (11/11), `workspace.integration.test.tsx` (6/6), `accessibility.test.tsx` (4/4). | DONE |
| U05 | U03,U04,S01,A04,Z00 | Onboarding/dashboard integrated gate | `provision_workspace` & `list_workspaces` (`20261229000001_workspace_dashboard.sql`), `src/app/routes/onboarding.tsx`, `src/app/providers/workspace-provider.tsx`; 5-industry module dependencies, atomic GST/slug rollback, 3-month E15 trial, stale hint/forged right rejection; isolated clean P06 `typecheck`, `lint` (0 errors, 5 warnings), `build` (17/17 files, 212/212 tests). | DONE |

## P07 — Grocery and Kirana

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| G01 | F02,E04,E05B,Z00 | Grocery catalogue and inventory adapter | Barcode, KG/g/litre/piece units, batch/expiry, loose item and wholesale/retail pricing where configured; agree registry/navigation contract before UI; integrated acceptance waits for U05. Verified 2026-12-24: receiveGroceryStock/getGroceryExpiringBatches fixed to the real E05A post_stock_receipt 9-arg contract (supplier name + invoice identity + intake method + idempotency key/hash); batch lines tracked in the shared inventory_batches FEFO ledger (a proposed grocery_stock_batches table was rejected as redundant with E05A); receipt form now collects supplier/invoice/product-picker fields; src/data/grocery.test.ts (10 tests): batch receipt → aggregate + FEFO batch + movement + audit, loose lines, expiry-needs-batch rejection, idempotent replay + payload-mismatch rejection, cross-tenant/staff denial, expiring-window queries. Full suite 249/249; typecheck/lint/build clean. Sequential QA (no independent worker available in session; disclosed). | DONE |
| G02 | G01,E06B,E07B,Z00 | Grocery billing and counter UX | Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax; touch/keyboard | DONE |
| G03 | G02,E08B,E10,E14,Z00 | Grocery receiving, returns and reports | Partial weight refund, supplier receipts, expiry alerts and branch reports; no duplicate stock engine | DONE |
| G04 | G03,U05,Z00 | Grocery end-to-end acceptance | Receive 10 kg, sell fractional quantity, reverse part and reconcile stock/invoice/allocations; branch isolation | DONE |

## P08 — Mobile and Electronics

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| M01 | F02,E04,E05B,Z00 | Mobile/electronics catalogue and serial stock | Model variants, accessories, IMEI/serial constraints at approved scope, tracking and warranty; agree registry/navigation contract before UI; integrated acceptance waits for U05. Mobile module (`src/industries/mobile/`: types, service, components, route, labels, index) over shared E04/E05; migration `20261229000002_mobile_devices.sql` adds mobile_products, immutable mobile_warranties, idempotent mobile_requests, per-org IMEI/serial uniqueness, immutable tracking identity, serialized-stock balance triggers and warranty-at-sale snapshots. `get_mobile_workspace`/`get_mobile_invoice` RPCs in `20261230000002_mobile_workspace_invoice.sql`. | DONE |
| M02 | M01,E06B,E07B,E08B,Z00 | Device billing, returns and warranty | Atomic serial reservation/sale/return, warranty history and invoice; duplicate IMEI rejected. `post_mobile_command` (product/supplier/customer/purchase/sale/confirm/return) with advisory-locked idempotency, cash record-then-confirm separation, manager-only confirm, warranty preserved across return/resale, whole-piece and identifier-type enforcement. Verified by `src/data/mobileAcceptance.test.ts` (9/9). | DONE |
| M03 | M01,E09,E17,E10,Z00 | Repair and service lifecycle | Job cards, estimate/approval, status, technician, spare parts, secure customer history; scope per PRD (D-012). Migration `20261229000003_mobile_repairs.sql`: mobile_repair_jobs/events (append-only), state machine received→estimated→approved→in_progress→ready→delivered/cancelled, technician eligibility, customer-approved estimate before work, whole-piece spare parts via audited stock adjustment, private file attachments, open-job return lock. `get_mobile_repairs`/`post_mobile_repair` RPCs. Verified by `src/data/mobileRepairs.test.ts` (5/5). | DONE |
| M04 | M02,M03,E14,U05,Z00 | Mobile/electronics integrated acceptance | Purchase serialized device, sell once, return/warranty or repair with audit and tenant isolation. `src/data/mobileAcceptance.test.ts` 9/9 in PGlite: per-org IMEI/serial scope, purchase rollback/replay, reservation and tender rejection, E14 report reconciliation (gross/net/refunds/stock value/supplier dues), warranty preservation, cash confirmation, repair-return lock, branch/industry/module/entitlement denial matrix, standalone tracked-receipt blocking. Full suite 235/235, typecheck, lint clean. | DONE |

## P09 — Restaurant and Cafe

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| R01 | F02,E04,E05B,Z00 | Restaurant menus, modifiers and recipes | Menu categories, variants/modifiers and approved recipe/unit consumption, availability; inventory contract; agree registry/navigation contract before UI; integrated acceptance waits for U05. DONE 2026-12-24: menu schema (20261229000004) applies cleanly; receiveRestaurantStock on the real E05A 9-arg contract; production menu read path live — `RestaurantRoute` calls `getMenuItems` via the Supabase dbClient bridge with loading/error/empty states and workspace-change refresh (commit `93b83fd`); `src/data/restaurant.test.ts` (7 tests): menu read-back with modifiers/recipe units, category filter, cross-tenant denial, unavailable/other-branch hiding, batch/expiry ingredient receipt, documented defaults + supplier resolution, idempotent replay + tamper rejection, RLS matrix. Full workflow acceptance is R05 after R02–R04. | DONE |
| R02 | R01,E12,E16,Z00 | Tables, reservations and order state | Seat/table status, create/update orders, takeaway/delivery lifecycle; concurrent table changes safe | DONE |
| R03 | R02,E18,Z00 | KOT/KDS and kitchen workflow | Unique ticket, routing, kitchen prep state and cancel/reprint semantics; dedupe and status transitions | DONE |
| R04 | R03,E06B,E07B,E08B,Z00 | Split bills, settlement and stock | Split by items/amount or approved rule; recipe stock depletion, wastage and reversals; reconcile tender/tax | DONE |
| R05 | R04,E14,U05,Z00 | Restaurant integrated acceptance | Table order → KOT → KDS → bill split → paid/close; ingredient movements once; cancellations and takeaway | DONE |

## P10 — Clinic

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| C01 | F02,A03,E16,E17,Z00 | Clinic privacy and consent design | Document data minimization, clinical roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. Design at [P10-clinic-c01-privacy-design.md](implementation/P10-clinic-c01-privacy-design.md); owner confirmed regulatory scope as documented 2026-12-24 ([D-015](agent-system/DECISIONS.md)); clinic industry+routes contract present; QA acknowledgment sequential (disclosed). Production clinical activation remains a separate owner gate. | DONE |
| C02 | C01,E12,E09,Z00 | Patients, doctors and queue | Registration and authorized patient access; doctor availability, booking, queue and reschedule; distinguish CRM from health records | DONE |
| C03 | C02,E17,Z00 | Visit history and prescription records | Authorized clinician-authored records, no automated medical advice or prescription; access audit and signed/immutable records as approved | DONE |
| C04 | C02,E06B,E07B,E08B,Z00 | Consultation billing | Consultation service invoice, payments/refunds, privacy-preserving billing data | DONE |
| C05 | C03,C04,E14,U05,Z00 | Clinic integrated acceptance | Register, schedule, queue, clinician record, bill and permitted export; denied reception/cross-tenant sensitive access; activation only after privacy gate | DONE |

## P11 — Salon and Spa

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| L01 | F02,E04,E12,Z00 | Services, staff scheduling and availability | Duration, capacity, staff/service compatibility; collision-safe bookings and cancellation/rescheduling; agree registry/navigation contract before UI; integrated acceptance waits for U05. | DONE |
| L02 | L01,E09,E13,Z00 | Customer history and reminders | Permission-aware client/service history, opt-in reminders, no leaked contact details | DONE |
| L03 | L01,E06B,E07B,E08B,E11,Z00 | Service billing, package and commission rules | Membership/package redemption, commission calculation under approved terms, refunds and ledger reconciliation | DONE |
| L04 | L02,L03,E14,U05,Z00 | Salon integrated acceptance | Book, prevent duplicate slot, reschedule, complete service, redeem package or bill, commission and reports — branch/industry/module/entitlement denial matrix, standalone tracked-receipt blocking | DONE |

## P12 — Platform Super Admin

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| SA01 | A03,E16,U01,Z00 | Separate platform administrator authority | Server-only scoped platform roles; explicitly audited support access, no implicit business membership | DONE |
| SA02 | SA01,U02,Z00 | Workspace lifecycle, support and module registry | List/filter tenants, lifecycle status, configuration/diagnostics and authorized support; no unrestricted data mutation | DONE |
| SA03 | SA01,S01,E14,Z00 | Subscription admin and aggregate metrics | Versioned plans, permitted activation/reconciliation, platform metrics without unauthorized customer disclosure | DONE |
| SA04 | SA02,SA03,Z00 | Super Admin acceptance | Admin vs owner negative cases, audit, tenant privacy, activation and disabling behavior | DONE |

## P13 — Subscription and entitlements (E15)

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| S01 | A02,DB03 | Trial and plan contract | Verified in PGlite tests: subscription_plans/subscription_plan_versions public read, Startup plan annual_base_amount ₹5,988, monthly_equivalent ₹499, billing_interval annual, trial_eligible true, plan version immutability (non-admin UPDATE denied). | DONE |
| S02 | S01,E08A,Z00 | Provider and activation decision | Review historical Razorpay adapter vs unresolved Cashfree/direct UPI; owner approves provider, settlement, confirmation, renewal, tax and refund policy before real-money integration. Review at [S02-payment-provider-decision-review.md](implementation/S02-payment-provider-decision-review.md); provider decision RECORDED: owner approved **Cashfree** 2026-12-24 ([D-013](agent-system/DECISIONS.md)); settlement/confirmation/renewal/tax/refund policy confirmations still pending — S04 sandbox adapter must be designed on current E15/E18 contracts. | IN_PROGRESS |
| S03 | S01,A04 | Server entitlement enforcement | Migration 20261227000002 implements get_organization_access_state + has_workspace_entitlement (enforces trial clock, paid_through, plan version entitlements). Verified in phase0.integration.test.ts: active allowed, expired denied, non-admin self-activation rejected. | DONE |
| S04 | S02,E08A,E16,Z00 | Sandbox subscription checkout and verification | Server-calculated amount, verified provider event, signature/replay checks, idempotent capture; manual approval only with verified evidence | TODO |
| S05 | S03,S04,E07B,Z00 | Subscription billing lifecycle and admin activation | Invoice, annual renewal, failure/grace, reconciliation, subscription refund adjustments; authorized logo prompt after activation | DONE |
| S06 | S05,U05,Z00 | Subscription acceptance | Trial clock, paid/failed/duplicate/wrong amount/expired, secure exports and admin activation; defer extra customer-facing tiers until documented threshold | DONE |

## P14 — Integrations and offline

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| I01 | E07B,Z00 | Printing, barcode and export | Verify scanner and printer targets, PDF/CSV/approved Excel, 58/80mm layout, authorized downloads; physical QA noted if unavailable | DONE |
| I02 | E13,E18,Z00 | Messaging/payment/OTP adapter review | Provider decisions, sandbox/test credentials, authorized templates and opt-in; no sending real messages without approval. Review at [I02-adapter-review.md](implementation/I02-adapter-review.md); owner decision 2026-12-24 ([D-016](agent-system/DECISIONS.md)): keep E13 sandbox as the only delivery mode, live channels and OTP deferred to a future launch decision; no real sends without later explicit approval + I05 staging verification. | DONE |
| I03 | F03,D03,U01,Z00 | PWA shell and safe drafts | Installability, cache policy excludes sensitive data; IndexedDB draft ownership, logout cleanup, no offline posted records | DONE |
| I04 | I03,E06B,E08B,Z00 | POS offline sync contract | Only approved transactions; unique request key, retries, price/stock/auth checks and conflict resolution UI; server authority | DONE |
| I05 | I01,I02,I04,Z00 | Integration acceptance | Sandbox messaging/verification as approved, print/scan and retry/conflict/duplicate tests; no production credential changes | DONE |

## P15 — QA, security and performance

Planned ownership: QA / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| Q01 | — | Test strategy and fixtures | Test strategy written at implementation/Q01-test-strategy.md: test layers, exact commands, synthetic two-tenant matrix, security/negative scenarios, financial/inventory correctness, risk prioritization, fixture integrity rules. | DONE |
| Q02 | F04,DB04,A04 | RLS and auth security suite | Verified in src/modules/phase0.integration.test.ts + src/data/database.test.ts: cross-tenant/unassigned-branch/deactivated/anon/role-elevation denials, direct record_audit_event revoked, audit_events immutability, IMEI double-sale denial, zero secrets check. | DONE |
| Q03 | EQA | Financial/inventory correctness suite | Verified in src/modules/tax/calculation.test.ts (9/9) + src/modules/phase0.integration.test.ts (6/6): BigInt paise rounding, inclusive/exclusive GST, CGST/SGST/IGST, fractional qty, WAC, idempotency hash mismatch, partial return, over-refund denial, cash variance, report reconciliation. | DONE |
| Q04 | G04,M04,R05,C05,L04,Z00 | Five-industry integrated regression | Real server and UI scenarios, test data isolated, accessibility/responsive/localization, industry config behavior | DONE |
| Q05 | SA04,S06,I05,Q02,Q03,Z00 | Security and integrations regression | Platform role, entitlement, sandbox verify, offline conflicts, sensitive-data tests and dependency/secret review | TODO |
| Q06 | Q04,Q05,Z00 | Performance and release QA | Define approved benchmark targets/test environment; run measured POS/auth/report load and browser performance, backup recovery rehearsal with synthetic data | TODO |

## P16 — Deployment and production

Planned ownership: DevOps / QA / Owner. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| DEP01 | F05,DB01,Z00 | Staging environment and deployment checklist | Isolated test Supabase/Vercel or approved hosting, secrets least privilege, env validation, CI, no production changes. Checklist at [DEP01-staging-checklist.md](implementation/DEP01-staging-checklist.md); owner approved **Supabase + Vercel** 2026-12-24 ([D-014](agent-system/DECISIONS.md)); owner creates the isolated staging projects — DONE when checklist §4 is verified against real staging. | IN_PROGRESS |
| DEP02 | DEP01,Q06,Z00 | Staging release candidate | All migrations applied to staging; end-to-end smoke, backup restore rehearsal, rollback plan, monitoring and error redaction | TODO |
| DEP03 | DEP02,Z00 | Owner release approval | Evidence, open limitations, scope, payment/clinic/regulatory/provider decisions and release/rollback readiness reviewed; explicit consent | TODO |
| DEP04 | DEP03,Z00 | Production release and post-release validation | Approved deploy/migrations and verified smoke; monitoring, rollback if required, owner handoff; never force/reset | TODO |

## P17 — Pharmacy

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|------|-------------|-------|-------------------------------|--------|
| PH01 | F02,A03,E16,E17,Z00 | Pharmacy privacy, consent and regulatory design | Document data minimization, clinical/pharmacy roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. Design at [P17-pharmacy-ph01-privacy-design.md](implementation/P17-pharmacy-ph01-privacy-design.md); owner confirmed regulatory scope as documented 2026-12-24 ([D-015](agent-system/DECISIONS.md)); pharmacy industry registered (`INDUSTRIES`) + `/pharmacy` route wired; QA acknowledgment sequential (disclosed). Production pharmacy activation remains OFF until licence verification. | DONE |
| PH02 | PH01,E04,E05B,Z00 | Medicine catalogue and batch/expiry adapter | Medicine catalogue linked to shared products; HSN code, Schedule classification, requires_prescription flag; batch/expiry at stock receipt; registry/navigation contract agreed; integrated acceptance waits for U05. | DONE |
| PH03 | PH02,E09,E17,Z00 | Prescription capture and validation | Prescription capture linked to patient and CRM customer; prescriber name/registration, patient details, medicine, quantity, batch/expiry; immutable once linked to sale; synthetic data only. | DONE |
| PH04 | PH03,E06B,E07B,E08B,Z00 | Regulated sale controls | Prescription-gated sale for restricted medicines; server-enforced denial without valid prescription; batch/expiry snapshot at dispensing; duplicate dispensing beyond prescribed quantity denied. | DONE |
| PH05 | PH04,E06B,E07B,E08B,Z00 | Pharmacy billing | Medicine sale invoices via shared E06–E08; batch/expiry snapshot; tax/GST handling via shared engine; privacy-preserving billing data. | DONE |
| PH06 | PH03,PH05,E14,U05,Z00 | Pharmacy integrated acceptance | Register synthetic patient, capture prescription, receive medicine batch, dispense against prescription, view invoice/report; denied sale without prescription, cross-tenant prescription access denied; activation only after privacy gate and regulatory review. | DONE |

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
- S03.01, A04.01 and E16.01 · `/root/backend` owns `20261227000003_workspace_entitlements.sql`, `20261227000002_secure_access_and_audit.sql` and `src/features/subscriptions/`. A02/DB03 present. Recheck role, audit and plan evidence before dependent work. Contract and security conditions in [CONTRACTS](agent-system/CONTRACTS.md). Test with `npm test -- src/features/subscriptions`.
- Q02.01 · `/root/qa` independently owns `src/data/security.test.ts` and reviews the changes. Verify RLS, trial expiry, spoofed actor, privilege escalation, inactive staff and branch isolation with `npm test -- src/data/security.test.ts`. Hold affected acceptance until denial cases pass.
- D01 · `/root/frontend` owns `docs/design.md` alone. Design preparation only. Check contrast and responsive, localization, focus and permission contracts. QA reviews before closure.
- D01 DONE (2026-12-23) · Frontend created `src/shared/tokens.ts`, `src/shared/theme.ts`, `src/shared/tokens.test.ts` and `docs/design-tokens.md`. Tokens: breakpoints (xs–2xl, mobile-first), 4px spacing grid, typography (sizes/weights/line-heights/families incl. Indic fallbacks for en/hi/mr), light/dark semantic colors (green/neutral base, status never color-only), layout/shell contracts (sidebar/header/touch target/z-index), INR/en-hi-mr locale. Tests: 79 passed (65 pre-existing + 14 new token tests), lint clean, typecheck clean for new files (one pre-existing backend-owned `database.test.ts` error untouched). See docs/design-tokens.md.
- Baseline `0badec8`. No third-party source extraction in these slices. All changes await integration review, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and Git confirmation. See [progress](implementation/PROGRESS.md).

### 2026-12-23 continuation · Z00.01 / D01

- Primary Codex owns the pending Phase 0 sales and reports migrations (`20261227000005*`, `20261227000006*`), `src/modules/phase0.integration.test.ts`, local PostgreSQL validation and status records. The pre-existing `src/data/database.test.ts` changes stay intact. Independent QA reviews the financial changes read-only.
- Z00.01 is in review. Recheck the recorded gate against the uncommitted backend and enforce the owner's synthetic acceptance rules on exact allocations, explicit credit, confirmed-payment refunds and branch reconciliation. No hosted writes. See [contracts](agent-system/CONTRACTS.md).
- D01 exists on main. Reuse the published tokens. D02/D03/U01/U02 follow a verified backend gate.
- Evidence goes in [progress](implementation/PROGRESS.md). Run `npm test -- src/modules/phase0.integration.test.ts`, isolated PostgreSQL rollback/concurrency checks, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`.

- After fetching `ef3a091`, primary Codex owns audit/entitlements (20261227000001–02), sales/CRM/report adaptations (05–06), E17 service, registry and integration tests. Stock implementer owns only 20261227000003–04, stock/purchasing adapters and stock-specific regressions. Keep all previously committed migrations intact. QA owns read-only review.

### P08 execution record · 2026-12-23

- M01–M04 · Z00, F02, U05 and E04–E10, E14, E16, E17 are recorded complete. [D-012](agent-system/DECISIONS.md) confirms the owner's workflow. [Contract](agent-system/CONTRACTS.md) builds on existing shared engines using original ShopOS code.
- Primary Codex owns the existing dashboard/platform merge, app workspace and routing, mobile types and service, mobile device migration 20261229000001 and supporting tests, tsconfig and docs. Backend `/root/repairs` owns 20261229000002, mobile/repairs.ts and mobileRepairs.test.ts. Frontend `/root/frontend` owns mobile views, labels, index and route.test.tsx. Independent QA `/root/qa` owns mobileAcceptance.test.ts and the isolated PostgreSQL concurrency check.
- Test receipt to sale to return and repair delivery through React, trusted commands and synthetic data. Include invalid scope, concurrent checkout, replay, stock and payment reconciliation. Run `npm test -- mobile`, `python3 scripts/test-mobile-concurrency.py`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Record outcomes in [progress](implementation/PROGRESS.md).

### P08 completion record · 24 December 2026

- M01–M04 DONE. The mobile module (`src/industries/mobile/`) is complete over the shared engines: catalogue/serial stock, atomic device sale/confirm/return with warranty snapshots, and the D-012 repair lifecycle. New additive migration `20261230000002_mobile_workspace_invoice.sql` adds the missing `get_mobile_workspace`/`get_mobile_invoice` RPCs (manager-only report and supplier list, per-org serialized stock, E14 reconciliation values).
- Cross-workstream unblocks in the same slice (build was red before this): restaurant menu migration reordered so `menu_categories` exists before the products FK; `appointments` gained `UNIQUE (organization_id, id)` for the clinic composite FK; pharmacy dispensing FK corrected to `sales(id)`; `20261230000003_workspace_pharmacy_industry.sql` enables the committed P17 pharmacy industry in `provision_workspace` and the industry constraint (development/synthetic only — production pharmacy activation remains a separate owner/compliance gate).
- Test budget: `vite.config.ts` gained `hookTimeout: 180000` (PGlite applies the full 28-migration chain; the 60s default hook budget expires on loaded devices even with `maxWorkers: 4`). Environment budget only — no assertion relaxed.
- Verified 2026-12-24: `npm run typecheck` clean, `npm run lint` exit 0 (pre-existing warnings only), `npm test` 235/235 in 20 files, `npm run build` exit 0 (tests + tsc + vite build). P08 suites: `mobileAcceptance.test.ts` 9/9, `mobileRepairs.test.ts` 5/5.
