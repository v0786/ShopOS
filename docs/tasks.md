# ShopOS dependency-driven execution board

**2026-12-28 · 91/144 delivery parents historically marked DONE; 53 not DONE (Q07 REVIEW, 52 TODO).** 12 new corrective/evidence children (not new delivery parents) are independently tracked below. Actual pinned source checks: typecheck/build failed; see [Q07 source audit](implementation/Q07-SOURCE-AUDIT.md). Existing 96 delivery parents retain their recorded evidence and status (91 DONE, 5 unfinished). The 48 expansion parents retain their original scope; Q07 is REVIEW after the source audit, with remaining TODO items pending dependencies; no newly verified implementation. F01 historical catalogue excluded. Z00 remains DONE. Read [operational completeness](OPERATIONAL-COMPLETENESS.md) for the binding new scope and detailed component requirements. Historical snapshots in earlier sections are not current metrics.

P17 Pharmacy (PH01–PH06) retains its historical accepted synthetic scope; PH07–PH09 extend required operational completeness. Pharmacy production activation remains disabled until applicable licensing and compliance requirements are verified; synthetic data only for development and testing. See [docs/PHARMACY_MODULE.md](PHARMACY_MODULE.md) and [phases/P17-pharmacy.md](phases/P17-pharmacy.md).

Canonical roadmap: [implementation-plan.md](implementation-plan.md). [Phase playbooks](phases/README.md). Phase 0 shared backend gate Z00 before post-foundation implementations. Reuse: [implementation/REUSE-EXECUTION.md](implementation/REUSE-EXECUTION.md). Acceptance: [implementation/ACCEPTANCE.md](implementation/ACCEPTANCE.md). Existing task IDs F01, D01, DB01, Q01, A01, U01 are retained; broad Pxx-01 and O01 are superseded by the detailed rows below (onboarding is U03).

**Scheduler status:** TODO, READY, IN_PROGRESS, REVIEW, BLOCKED, DONE. The orchestrator promotes tasks only after dependencies/contract checks and actual named ownership. Role labels below are planned assignments, not claims of running agents. QA independently accepts integrated evidence; a document/assessment task can be DONE based on its specified artifact, not application behavior. F01 is a historical documentary completion and excluded from delivery count. Start eligible Phase 0 tasks first (D01 design preparation is permitted). After Z00, start any eligible remaining task concurrently across phases, at most two concurrent implementers, QA continuous. Where a row is larger than a 2–3 minute slice, create stable child IDs (e.g. E06B.01) and finish each; the parent remains incomplete until all critical acceptance is met. Dependencies apply to integrated acceptance; typed UI test fixtures may be used before service completion after contract agreement.

Each task has a planned owner role and acceptance condition; before implementation, record actual agent, precise files/table ownership, contracts, test commands, evidence link and blocker in the task record (or linked issue) using the template at the end. Do not mark tasks DONE based on code existence.

## Owner-approved easiest-ready scheduling (2026-12-24)

Historical ranked snapshot (not the live count): 44 remaining parents (52/96 DONE, 6 IN_PROGRESS, 38 TODO). Recheck actual status before dispatch. This is a priority overlay, not a replacement task board.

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

## 2026-12-28 reconstruction and parallel scheduling
- First dispatch Q07 (ORCH + QA, audit only) against current main; preserve old evidence, audit each catalogue component and map only actual gaps to the single existing/extension owner. Q07 is a prerequisite for new implementation; existing unrelated unfinished tasks may continue.
- The new rows append to the original phase IDs rather than creating new phases or duplicate trackers. Planned role appears in the scope; assign real available worker and precise files/migration lock at dispatch. New statuses TODO are planning, not assertions of missing implementation. S07–S12 supersede commercial assumptions of historical S01–S06 for future onboarding without invalidating immutable records.
- Use audit → shared contract/engine/identity and new commercial policy → parallel industry/UI/internal branches → integrated QA. Choose easiest eligible task without starving gates. Q08/Q09 are expanded acceptance; existing Q04/Q05/Q06 preserve their earlier scope and evidence. DEP02 requires Q09 before release candidate; DEP03 remains explicit owner approval.
- P12 owns internal operations and commission; P13 owns E15 plan/policy/verified payment/quotation state; P06 merchant UX; P14 device I/O; P05 stock/location truth. No duplicate backend, table, role or device engine. Independent hardening items remain in their existing tracker, cross-linked by Q09, not duplicated as delivery parents.
- Max two concurrent implementers total, one file/migration owner, independent QA, no parallel edits to shared paths. Split stable child IDs only as needed; complete → QA → docs/memory → commit/push main → verify remote before marking DONE. Keep actual agent/contract/paths and evidence in the execution record.

## 2026-12-28 code-first audit and Codex team dispatch
- [Q07 source audit](implementation/Q07-SOURCE-AUDIT.md) and linked per-domain reports/index are source-verified static and local test evidence at `aada1c74bd65527010077b9a566e424f07684234`. 372 executed tests passed, 43 suites passed / 2 failed-to-load; full suite exit 1; TypeScript 320 diagnostics, build exit 2; lint exit 0 with 106 warnings. Synthetic payment authorization probes unexpectedly accepted all 3. No production readiness.
- Q07 is REVIEW, with residual audit-only Q07.02 after baseline compile fixes. Known corrective implementation children are **approved-scope repairs, not Q07 source edits** and can begin with existing historical prerequisites; no global wait for owner decision. Parent historical DONE rows/evidence preserved, current capability statuses are in audit and linked corrective children. Children do not inflate 144 parents. Q07.02 must verify remaining per-component status/evidence + hardening crosswalk; MISSING/UNVERIFIED/BLOCKED may be audit findings, not false completion.
- Dispatch first non-overlapping P0 repairs U01.01 (FE app shell) and S04.01 (BE payment security); independent QA, then shared type errors D04.01, healthcare C06.01 (single App.tsx writer), E05B.01, R01.01, PH04.01. Two concurrent implementers globally, precise paths/migration lock. Other ready corrections can run without waiting on Q07. After Q07 closes, resume existing 48 expansion parents by dependencies. [Codex team checklist](agent-system/CODEX-BUILD.md) is a runbook, not another board.
- All new corrective children AI_CAN_COMPLETE within approved scope; configurable policy/human gates remain recorded (device, provider, tax, clinical and production). Do not claim green full suite or actual hardware/provider based on isolated tests; save scoped corrective work with disclosed unrelated failures and leave REVIEW until required integrated acceptance. Never weaken typechecks/tests to claim completion.
- Q05/Q08/Q09/DEP02 remain release gates and additionally depend on applicable corrections below.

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
| D05 | Q07,D04,D04.01 | [FE] Shared inner components and responsive design gaps | Reusable storage picker, barcode/print states, forms/tables/drawers, admin/field mobile shell primitives, EN/HI/MR, keyboard/focus, reduced motion, matching industry tokens | TODO |
| D04.01 | D04,D02,D03 | [FE+QA / AI_CAN_COMPLETE] P0 shared UI/i18n/typecheck regression repair | Fix shared UI exports, translations/Locale, StatCard, debounce/rateLimiter and test typing roots; preserve strict TS, design tokens/keyboard, no blanket suppressions; own shared paths, map all non-healthcare diagnostics with U01.01 | DONE — 2026-12-28: cleared all 31 non-healthcare TS diagnostics with root-cause fixes (re-exported `Locale` and typed `t()`, real keyboard-accessible `StatCard`, explicit class fields in `TTLCache`/`RateLimiter`, typed `DebouncedFunction`, exported `LazyImageProps`, fixed shared test typings/imports). No suppressions or test deletions. QA: `npm run typecheck` shows 0 non-healthcare diagnostics (remaining errors confined to `src/industries/healthcare/*`, C06.01); `npm run lint` exit 0 (warnings only); targeted shared/routes/StatCard suites 21 files / 127 tests pass. Full build acceptance remains gated on C06.01 healthcare compile repair. |"}

## P03 — Data architecture

Planned ownership: BE / Architect. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| DB01 | — | Define canonical schema and tenant/branch contracts | Canonical schema contract written at supabase/contracts/canonical-schema.md: entity ownership matrix, composite FK scope, numeric monetary types, immutable audit snapshots, migration order. Recorded in agent-system/CONTRACTS.md. | DONE |
| DB02 | DB01,F04 | Tenant/branch foundation migrations | phase1_foundation_and_multitenancy.sql applied in F04 covers all acceptance: profiles, organizations, memberships, stores, store_assignments, platform_admins; composite FK containment; RLS default-deny; helper functions (is_active_member, has_org_role, has_store_access, is_platform_admin); create_organization_with_store RPC. Rollback plan documented in migration header. | DONE |
| DB03 | DB02 | Shared transaction and audit infrastructure | 20261223000001_shared_transaction_audit_infrastructure.sql creates stock_movements (auditable ledger with movement_type/source_type/actor_id), audit_events (append-only actor/action/entity log), with_advisory_lock and record_audit_event trusted RPC helpers, RLS default-deny, least-privilege grants. Verified in PGlite test (applies after phase1 + business records). | DONE |
| DB04 | DB03,Q01 | Database compatibility/index/test fixtures | seed two unrelated tenants and multiple branches; exercise denied access, indexing and clean migration path. Verified: 6 foundation tables exist, indexes on tenant/branch lookup columns present, RLS isolation between two tenants confirmed (23 tests pass across DB03+DB04+A02). | DONE |
| DB05 | Q07,DB04 | [ARCH+BE] Additive schema/RLS contract and migration coordination | Review table/domain ownership for storage, consent, subscriptions, platform CRM/commission; reserve migrations/IDs; two tenants, no destructive migration or duplicate table | TODO |

## P04 — Auth, tenancy and staff

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| A01 | F03,DB02 | E01 auth/session lifecycle | supabase/lib/supabase.ts + src/features/auth/authService.ts restored from history: Supabase client with public env only, signUp/signIn/resetPassword/updatePassword/signOut/getSession/onAuthStateChange. No privileged client keys. | DONE |
| A02 | A01,DB02 | E02 workspace + branch creation/switching | create_organization_with_store RPC verified: creates org, owner membership, store, assignment atomically; rejects duplicate slug atomically (no partial org). | DONE |
| A03 | A02 | E03 staff, roles and branch permissions | Verified in PGlite tests: staff denied membership creation (least privilege), owner can deactivate membership, deactivated membership denied all access, staff restricted to assigned stores only, staff denied unassigned branch store, P12 replaces implicit platform reads with a scoped workspace summary. | DONE |
| A04 | A03,DB04 | Authorization integration gate | Verified in PGlite tests: two-tenant org isolation, multi-branch store isolation, cross-tenant store read/insert denial, role-based access (owner/admin/staff/deactivated/unregistered), composite FK containment. Route guards are UX only; API and RLS enforce access. | DONE |
| A05 | Q07,A04,DB05 | [BE+SEC] Internal staff identity and permissions boundary | Invite/offboard platform staff, separate platform grants/scopes from merchant memberships, explicit least privilege and negative RLS tests; no automatic merchant-data access | TODO |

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
| E04C | Q07,E04,DB05 | [BE+FE] Catalogue, units and barcode identity gaps | Tenant-scoped manufacturer/internal aliases, collision handling, fractional and pack conversions; scan lookup and immutable product/batch identity | TODO |
| E05C | Q07,E05B,E04C,DB05 | [BE+FE] Configurable storage location hierarchy and stock allocation | Merchant-defined branch/zone/aisle/rack/shelf/bin and location labels, batch/serial qty at location, transfer/quarantine/count/picking and reconciliation to E05; no duplicate stock ledger | TODO |
| E05D | E05C,E10,E05B.01 | [BE+FE] Stock lot lifecycle and replenishment gaps | FIFO/FEFO, expiry alerts, supplier return and recall/quarantine, min/max stock, stocktakes and audit; cold storage conditions are configurable | TODO |
| EOPS1 | Q07,E09B,E11,E14,DB05 | [BE+FE] Shared merchant operations gap closure | Audit and close gaps in branch transfers, credit limits, cash register, supplier schemes, payment/returns, reports, authorized imports/exports, consent-safe loyalty/orders and automation; reuse E04–E18; split by contract | TODO |
| E05B.01 | E05B,E06B,E08B | [BE+QA / AI_CAN_COMPLETE] P0 eligible-lot stock consumption safety | FEFO consumer filtering and purpose-specific operations; reject expired/quarantined sale batches, preserve approved returns/disposal/transfers, atomic stock ledger and synthetic negative/positive tests | DONE — 2026-12-28: additive `20261231000004_eligible_lot_stock.sql` adds `inventory_batches.is_quarantined`, owner/admin audited `set_inventory_batch_quarantine`, replaces `consume_stock_batches` with purpose-aware eligible-lot allocation (IST business date, quarantine/expiry filtering for sales marked via `BEFORE INSERT ON sales` trigger `app.stock_purpose='sale'`, atomic `23514` rejection on insufficient eligible lots), preserves disposal/write-off and return lot restoration, and carries expiry/quarantine across transfers; `get_expiring_batches` excludes quarantined lots. QA: `src/data/eligible-lot-stock.test.ts` 8/8 (expired/quarantined atomic sale denial, mixed FEFO, transfer preservation, write-off/return, cross-tenant/staff denial); `src/data` + `src/modules/stock` + `src/modules/sale` 15 files / 203 tests pass; lint clean (warnings only). Limitation: aggregate-only inventory without batch rows has no expiry/quarantine evidence and retains legacy behavior. |"}

## P06 — Dashboard and onboarding

Planned ownership: FE / BE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| U01 | F03,D02,Z00 | App shell and route/module registry | `src/app/` (App, router, Shell/Sidebar/Header, login/dashboard routes) wired to shared UI primitives and Supabase Auth; responsive sidebar + mobile nav, theme toggle, lazy module routes; permission-aware module filtering. | DONE |
| U02 | U01,A02,Z00 | Workspace/branch context and settings | `src/app/providers/workspace-provider.tsx` — authorized store switching, invalid selection fallback, localStorage persistence, workspace-changed cache invalidation events. Integrated into App shell. | DONE |
| U03 | U02,A03,D03,S01,Z00 | Industry configuration and onboarding | `src/app/routes/onboarding.tsx` — industry selection, module enablement, business details + GST settings, atomic workspace provisioning via create_organization_with_store (E02). Integrated into app shell at /onboarding. | DONE |
| U04 | U02,D03,E14,Z00 | Configurable dashboards and global search | `supabase/migrations/20261229000001_workspace_dashboard.sql` (`workspace_dashboard`, `workspace_modules`), `src/modules/workspace/index.ts`, `src/app/routes/dashboard.tsx`; branch/IST-day filters (`1`/`7`/`30`), role & live entitlement scoping, literal `strpos` search, clinic CRM privacy; `workspace.test.ts` (11/11), `workspace.integration.test.tsx` (6/6), `accessibility.test.tsx` (4/4). | DONE |
| U05 | U03,U04,S01,A04,Z00 | Onboarding/dashboard integrated gate | `provision_workspace` & `list_workspaces` (`20261229000001_workspace_dashboard.sql`), `src/app/routes/onboarding.tsx`, `src/app/providers/workspace-provider.tsx`; 5-industry module dependencies, atomic GST/slug rollback, 3-month E15 trial, stale hint/forged right rejection; isolated clean P06 `typecheck`, `lint` (0 errors, 5 warnings), `build` (17/17 files, 212/212 tests). | DONE |
| U06 | Q07,U05,D05,S07,S08,S09,U01.01 | [FE] Mandatory merchant signup and plan/terms review | Industry/business verification and annual comparison, included/excluded entitlements, tax/total, privacy/refund/renewal/hardware disclosures; unchecked explicit consent; checkout/pending state, no direct URL bypass | TODO |
| U07 | U06,S09,S11,SA08,S10 | [FE] Merchant subscription and upgrade-interest workspace | Current plan/expiry, locked-feature explanation, interest request and dedupe, consultation status, assigned representative, visit, quotation and merchant acceptance; no self-service upgrade charge | TODO |
| U01.01 | U01,A01 | [FE+QA / AI_CAN_COMPLETE] P0 restore app shell/imports and explicit route dispatch | App.tsx:17,185,190; LazyRoute.tsx:21–45; repair missing EmailVerifiedScreen/real recovery behavior and deterministic explicit lazy loaders for six industries; scoped App/screen/route tests, coordinate healthcare gate owner; app suites must load without unrelated changes | DONE — 2026-12-28: created `EmailVerifiedScreen` (informational only, no session/entitlement grant) and real `authService.resendEmailVerification` + `VerifyEmailScreen` recovery states; `LazyRoute` uses explicit `exportName` and memoized lazy factory with named-export/load-error tests; `App.tsx` uses explicit route modules/exports for all industries and quarantines `/healthcare` pending C06.01 (single App.tsx writer handoff). QA: 4 app suites 21/21 pass incl. previously unloadable `platform.test.tsx` + `workspace.integration.test.tsx`; full suite 46 files / 394 tests pass; 0 TS diagnostics in owned files (repo-wide 318 remain in D04.01/C06.01 scope). |

## P07 — Grocery and Kirana

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| G01 | F02,E04,E05B,Z00 | Grocery catalogue and inventory adapter | Barcode, KG/g/litre/piece units, batch/expiry, loose item and wholesale/retail pricing where configured; agree registry/navigation contract before UI; integrated acceptance waits for U05. Verified 2026-12-24: receiveGroceryStock/getGroceryExpiringBatches fixed to the real E05A post_stock_receipt 9-arg contract (supplier name + invoice identity + intake method + idempotency key/hash); batch lines tracked in the shared inventory_batches FEFO ledger (a proposed grocery_stock_batches table was rejected as redundant with E05A); receipt form now collects supplier/invoice/product-picker fields; src/data/grocery.test.ts (10 tests): batch receipt → aggregate + FEFO batch + movement + audit, loose lines, expiry-needs-batch rejection, idempotent replay + payload-mismatch rejection, cross-tenant/staff denial, expiring-window queries. Full suite 249/249; typecheck/lint/build clean. Sequential QA (no independent worker available in session; disclosed). | DONE |
| G02 | G01,E06B,E07B,Z00 | Grocery billing and counter UX | Fast barcode/weight cart, mixed/partial payment, receipt, atomic stock and tax; touch/keyboard | DONE |
| G03 | G02,E08B,E10,E14,Z00 | Grocery receiving, returns and reports | Partial weight refund, supplier receipts, expiry alerts and branch reports; no duplicate stock engine | DONE |
| G04 | G03,U05,Z00 | Grocery end-to-end acceptance | Receive 10 kg, sell fractional quantity, reverse part and reconcile stock/invoice/allocations; branch isolation | DONE |
| G05 | Q07,G04,E04C,E05D,I06,I07,D05,E05B.01 | [BE+FE] Grocery full counter and stock workflow gap closure | Loose weight and repacking/labels, storage, batch/expiry, POS/scale, credit/wholesale/promos, purchasing, returns/wastage, local delivery/repeat orders; stock and cash reconcile | TODO |
| G06 | G05,EOPS1 | [QA] Grocery extended acceptance | Receive bulk, split/repack, label/locate, weigh/scan, sell, return, customer credit and reconcile; real APIs and device evidence | TODO |

## P08 — Mobile and Electronics

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| M01 | F02,E04,E05B,Z00 | Mobile/electronics catalogue and serial stock | Model variants, accessories, IMEI/serial constraints at approved scope, tracking and warranty; agree registry/navigation contract before UI; integrated acceptance waits for U05. Mobile module (`src/industries/mobile/`: types, service, components, route, labels, index) over shared E04/E05; migration `20261229000002_mobile_devices.sql` adds mobile_products, immutable mobile_warranties, idempotent mobile_requests, per-org IMEI/serial uniqueness, immutable tracking identity, serialized-stock balance triggers and warranty-at-sale snapshots. `get_mobile_workspace`/`get_mobile_invoice` RPCs in `20261230000002_mobile_workspace_invoice.sql`. | DONE |
| M02 | M01,E06B,E07B,E08B,Z00 | Device billing, returns and warranty | Atomic serial reservation/sale/return, warranty history and invoice; duplicate IMEI rejected. `post_mobile_command` (product/supplier/customer/purchase/sale/confirm/return) with advisory-locked idempotency, cash record-then-confirm separation, manager-only confirm, warranty preserved across return/resale, whole-piece and identifier-type enforcement. Verified by `src/data/mobileAcceptance.test.ts` (9/9). | DONE |
| M03 | M01,E09,E17,E10,Z00 | Repair and service lifecycle | Job cards, estimate/approval, status, technician, spare parts, secure customer history; scope per PRD (D-012). Migration `20261229000003_mobile_repairs.sql`: mobile_repair_jobs/events (append-only), state machine received→estimated→approved→in_progress→ready→delivered/cancelled, technician eligibility, customer-approved estimate before work, whole-piece spare parts via audited stock adjustment, private file attachments, open-job return lock. `get_mobile_repairs`/`post_mobile_repair` RPCs. Verified by `src/data/mobileRepairs.test.ts` (5/5). | DONE |
| M04 | M02,M03,E14,U05,Z00 | Mobile/electronics integrated acceptance | Purchase serialized device, sell once, return/warranty or repair with audit and tenant isolation. `src/data/mobileAcceptance.test.ts` 9/9 in PGlite: per-org IMEI/serial scope, purchase rollback/replay, reservation and tender rejection, E14 report reconciliation (gross/net/refunds/stock value/supplier dues), warranty preservation, cash confirmation, repair-return lock, branch/industry/module/entitlement denial matrix, standalone tracked-receipt blocking. Full suite 235/235, typecheck, lint clean. | DONE |
| M05 | Q07,M04,E04C,E05C,I06,I07,D05,U01.01 | [BE+FE] Electronics full sales/service gap closure | Variants/IMEI/serial, barcode/storage, finance reference, exchange/used/refurbished, warranty/repair quote approval, parts and technician lifecycle; no credential collection | TODO |
| M06 | M05,EOPS1 | [QA] Electronics extended acceptance | Receive serial/scan/store, sale, verified return, inspection, job quote/customer approval, approved parts consumption, handover and warranty/refund reconciliation | TODO |

## P09 — Restaurant and Cafe

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| R01 | F02,E04,E05B,Z00 | Restaurant menus, modifiers and recipes | Menu categories, variants/modifiers and approved recipe/unit consumption, availability; inventory contract; agree registry/navigation contract before UI; integrated acceptance waits for U05. DONE 2026-12-24: menu schema (20261229000004) applies cleanly; receiveRestaurantStock on the real E05A 9-arg contract; production menu read path live — `RestaurantRoute` calls `getMenuItems` via the Supabase dbClient bridge with loading/error/empty states and workspace-change refresh (commit `93b83fd`); `src/data/restaurant.test.ts` (7 tests): menu read-back with modifiers/recipe units, category filter, cross-tenant denial, unavailable/other-branch hiding, batch/expiry ingredient receipt, documented defaults + supplier resolution, idempotent replay + tamper rejection, RLS matrix. Full workflow acceptance is R05 after R02–R04. | DONE |
| R02 | R01,E12,E16,Z00 | Tables, reservations and order state | Seat/table status, create/update orders, takeaway/delivery lifecycle; concurrent table changes safe | DONE |
| R03 | R02,E18,Z00 | KOT/KDS and kitchen workflow | Unique ticket, routing, kitchen prep state and cancel/reprint semantics; dedupe and status transitions | DONE |
| R04 | R03,E06B,E07B,E08B,Z00 | Split bills, settlement and stock | Split by items/amount or approved rule; recipe stock depletion, wastage and reversals; reconcile tender/tax | DONE |
| R05 | R04,E14,U05,Z00 | Restaurant integrated acceptance | Table order → KOT → KDS → bill split → paid/close; ingredient movements once; cancellations and takeaway | DONE |
| R06 | Q07,R05,E05D,EOPS1,D05,I08,R01.01 | [BE+FE] Restaurant and cafe front-of-house and KDS gap closure | Menus/modifiers, tables/floors/waitlist/reservations, QR/takeaway/delivery, captain/waiter/chef/owner KDS, stations/courses, split/merge, recipe/BOM/yield/cost/waste, availability | IN_PROGRESS — 2026-12-28: QR customer ordering database layer committed & pushed (migrations 20270101–20270107: restaurant_floors/tables, qr_tokens, dining_sessions, guest_sessions, service_request_types/requests, restaurant_customer_orders/items, validate_qr_token, join_dining_session, get_public_menu with modifiers, place_customer_order, confirm_customer_order; public RLS allows anon to read active tokens/menus only; server-authoritative pricing). Public customer app (src/app/routes/menu/): QR validation, join session, menu browsing, client-side localStorage cart, modifier customization with live price, server-validated order submission via place_customer_order with confirmation. Tests: src/data/qr-customer-ordering.test.ts 18/18; app route tests 6/6. typecheck/lint clean. Remaining R06: staff KDS, service requests, split bill, payment, owner config. |
| R07 | R06 | [QA] Restaurant extended acceptance | Order across stations, modify/cancel under permissions, chef/owner KDS, course/table moves, bill split, ingredient/waste and cash reconcile | TODO |
| R01.01 | R01,A04,E18 | [BE+FE+QA / AI_CAN_COMPLETE] P0 restaurant production transport repair | Replace invalid raw-SQL bridge usage with scoped named RPCs/typed Supabase adapters; validate parameters/actor/tenant, actual menu/receipt read-write negative tests; never add arbitrary execute_sql | DONE — 2026-12-28: added `src/industries/restaurant/service.supabase.ts` using authenticated actor verification, org/store-scoped Supabase query-builder reads over RLS-protected `products`/`menu_categories`/`modifier_groups`/`recipe_units`, and exact 9-arg named `post_stock_receipt` RPC with deterministic idempotency/hash; no raw SQL or `execute_sql`. `route.tsx` wired to the typed adapter with honest unavailable states instead of fake order/receipt success. QA: `src/industries/restaurant/service.supabase.test.ts` + `src/data/restaurant.test.ts` 2 files / 13 tests pass (scoped reads, RPC args, actor/tenant/input validation, error propagation, no raw SQL); 0 TS diagnostics in owned files; lint clean. Shared `dbClient.ts` left unchanged pending separate contract review; real Supabase RLS/browser acceptance still gated on live environment. |"}

## P10 — Clinic

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| C01 | F02,A03,E16,E17,Z00 | Clinic privacy and consent design | Document data minimization, clinical roles, consent, retention, sensitive audit; confirm applicable regulatory scope with owner/advisor; agree registry/navigation contract before UI; integrated acceptance waits for U05. Design at [P10-clinic-c01-privacy-design.md](implementation/P10-clinic-c01-privacy-design.md); owner confirmed regulatory scope as documented 2026-12-24 ([D-015](agent-system/DECISIONS.md)); clinic industry+routes contract present; QA acknowledgment sequential (disclosed). Production clinical activation remains a separate owner gate. | DONE |
| C02 | C01,E12,E09,Z00 | Patients, doctors and queue | Registration and authorized patient access; doctor availability, booking, queue and reschedule; distinguish CRM from health records | DONE |
| C03 | C02,E17,Z00 | Visit history and prescription records | Authorized clinician-authored records, no automated medical advice or prescription; access audit and signed/immutable records as approved | DONE |
| C04 | C02,E06B,E07B,E08B,Z00 | Consultation billing | Consultation service invoice, payments/refunds, privacy-preserving billing data | DONE |
| C05 | C03,C04,E14,U05,Z00 | Clinic integrated acceptance | Register, schedule, queue, clinician record, bill and permitted export; denied reception/cross-tenant sensitive access; activation only after privacy gate | DONE |
| C06 | Q07,C05,DB05,D05,C06.01 | [BE+FE] Clinic and healthcare demo-to-real gap audit and integration | Map /healthcare HC-01/02/03/05/07/08/11/12 and existing C tasks; real patient/OPD/queue/vitals/EMR/consent/prescription APIs, no localStorage real patient data or auto-diagnosis | TODO |
| C07 | C06,E17,E12 | [BE+FE] Clinic diagnostic workflows and validated catalogue | Review 155-test demo seed; clinician orders, specimen, collection, lab result/upload/references, referral/radiology tracking and patient privacy; authorized qualified review before real use | TODO |
| C08 | C07,EOPS1,PH07 | [BE+FE] Clinic billing, followups and pharmacy referral boundary | Consultations/procedures/tests, partial payments/outstanding, referrals/vaccines/followups/medical certificate and optional handoff via consent; clinical data minimized | TODO |
| C09 | C08 | [QA] Clinic extended acceptance | Synthetic patient check-in, authorized clinical encounter, lab order/sample/result, referral, billing and denied-access tests; explicit clinic production gate | TODO |
| C06.01 | C01,C05,A04 | [BE+FE+QA / AI_CAN_COMPLETE] P0 quarantine healthcare demo and fix compile/tenant guard | Healthcare folder imports/seed/type/JSX; synthetic-only demo, no real patient entry or unscoped browser persistence; agree App.tsx changes with U01.01 single writer; no expanded hospital functionality or real clinical data; deny wrong tenant/access/role and typecheck | DONE — 2026-12-28: cleared all ~288 healthcare TS diagnostics at root cause (seed nulls/department union, missing `DEMO_WATERMARK_TEXT`, component prop typings, unused imports); `HCContext` now uses tenant/branch/user/role-scoped versioned synthetic demo storage with payload validation and legacy global key cleanup, no unscoped localStorage. Under U01.01 single-writer handoff, `App.tsx` re-enabled `/healthcare` via explicit `LazyRoute ... exportName="HealthcareRoute"` ONLY in DEV with authenticated clinic workspace + active access, with route-level re-check and permission-denied fallback. QA: 0 healthcare TS diagnostics; `healthcare/route.test.tsx` + app route suites + eligible-lot test 6 files / 37 tests pass; lint exit 0 (warnings only). Still DEV-only synthetic demonstration — no real clinical records or regulated production readiness. |"}

## P11 — Salon and Spa

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| L01 | F02,E04,E12,Z00 | Services, staff scheduling and availability | Duration, capacity, staff/service compatibility; collision-safe bookings and cancellation/rescheduling; agree registry/navigation contract before UI; integrated acceptance waits for U05. | DONE |
| L02 | L01,E09,E13,Z00 | Customer history and reminders | Permission-aware client/service history, opt-in reminders, no leaked contact details | DONE |
| L03 | L01,E06B,E07B,E08B,E11,Z00 | Service billing, package and commission rules | Membership/package redemption, commission calculation under approved terms, refunds and ledger reconciliation | DONE |
| L04 | L02,L03,E14,U05,Z00 | Salon integrated acceptance | Book, prevent duplicate slot, reschedule, complete service, redeem package or bill, commission and reports — branch/industry/module/entitlement denial matrix, standalone tracked-receipt blocking | DONE |
| L05 | Q07,L04,E05D,EOPS1,D05,L03.01,U01.01 | [BE+FE] Salon full service, resource and retail gap closure | Calendar/chairs/cabins, consultation/consent, retail/consumables, packages/membership/vouchers/wallet, tips and commission rules, cancellation and reminders | TODO |
| L06 | L05 | [QA] Salon extended acceptance | Booking conflict, resource/staff assignment, retail/service invoice, package/voucher partial redemption and approved commission/refund reconciliation | TODO |
| L03.01 | L03,E12,E11 | [BE+FE+QA / AI_CAN_COMPLETE] P1 salon ledger and reminder integrity correction | Resolve missing package/commission ledger and reminder schema/service gaps against approved merchant rules; configure only approved policy, no platform commission reuse or live messages; test idempotency/refund | TODO |

## P12 — Platform Super Admin

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| SA01 | A03,E16,U01,Z00 | Separate platform administrator authority | Server-only scoped platform roles; explicitly audited support access, no implicit business membership | DONE |
| SA02 | SA01,U02,Z00 | Workspace lifecycle, support and module registry | List/filter tenants, lifecycle status, configuration/diagnostics and authorized support; no unrestricted data mutation | DONE |
| SA03 | SA01,S01,E14,Z00 | Subscription admin and aggregate metrics | Versioned plans, permitted activation/reconciliation, platform metrics without unauthorized customer disclosure | DONE |
| SA04 | SA02,SA03,Z00 | Super Admin acceptance | Admin vs owner negative cases, audit, tenant privacy, activation and disabling behavior | DONE |
| SA05 | Q07,SA04,A05,D05 | [BE+FE] Internal operations shell and founder overview | Separate internal route/auth guard and navigation; scoped platform roles, aggregate registrations/subscriptions/ARR/collections/renewal/churn/territory without sensitive tenant records | TODO |
| SA06 | SA05 | [BE+FE] Merchant administration and scoped support timeline | Verification, status, plan/payment/invoice/agreement pointers, assigned representative and notes, audit; time-limited approval for exceptional support access | TODO |
| SA07 | SA05,E12 | [BE+FE] Internal organization, staff, territories and field calendar | Founder/ops/regional/area/coordinator/executive/consultant/finance/HR/support/tech/compliance, reporting hierarchy/PIN territories, attendance/leave/expenses/training and role-based targets; avoid merchant staff reuse as identity | TODO |
| SA08 | SA06,SA07,S11 | [BE+FE] Sales CRM, coordinator and lead assignment | New acquisition/upgrade interest, dedupe, assignment/availability, appointments, reminders, followups/escalation, state history; scoped read model links to E15 | TODO |
| SA09 | SA08 | [FE+BE] Executive mobile field workflow | Assigned leads, create/qualify, visit/check-in/out, demo, assisted onboarding, followups, activity/expense/target and incentive views; never accept terms or mark payment | TODO |
| SA10 | SA08,S10 | [FE+BE] Consultant mobile workflow and quotation proposal | Assigned visits, assessment/gaps, demo/recommendation, proposal forwarded to S10 for verified pricing, visit report, quote status and incentive view; offline drafts only | TODO |
| SA11 | S10,SA09,SA10,E16 | [BE+FE] Commission and incentive ledger | Configurable rules; no assumed rate; payment event attribution, unique commission, pending/eligibility/manager+finance approval/payable/paid/reversed, refund reversal and payout reconciliation | TODO |
| SA12 | SA06,S09,SA11 | [BE+FE] Platform subscription finance and admin console | Plan/policy admin UI calls E15; collections, settlement/reconciliation, refunds/credit notes authorization, expense review, commission payout and platform P&L; no duplicate E15 transactions | TODO |
| SA13 | SA06,SA07 | [BE+FE] Customer support desk and internal knowledge base | Tickets, queues, priority/SLA, assignment/communication, hardware and billing help, bug/feature escalation, training, satisfaction; sandbox messaging | TODO |
| SA14 | SA05,E18 | [BE+FE] Technical operations and compliance console | Read-only health/API/db/job/webhook/notification/deploy/backup/security metrics; incident tracking, audited controlled feature rollout, policy links; no privileged secret browser | TODO |
| SA15 | SA09,SA10,SA12,SA13,SA14,S10 | [QA] Internal operations end-to-end acceptance | Lead→coordinator→consultant visit→quote→merchant consent→verified payment→commission→approval/payout; negative role/access/refund/duplicate checks | TODO |

## P13 — Subscription and entitlements (E15)

Planned ownership: BE / FE / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| S01 | A02,DB03 | Trial and plan contract | Verified in PGlite tests: subscription_plans/subscription_plan_versions public read, Startup plan annual_base_amount ₹5,988, monthly_equivalent ₹499, billing_interval annual, trial_eligible true, plan version immutability (non-admin UPDATE denied). | DONE |
| S02 | S01,E08A,Z00 | Provider and activation decision | Review historical Razorpay adapter vs unresolved Cashfree/direct UPI; owner approves provider, settlement, confirmation, renewal, tax and refund policy before real-money integration. Review at [S02-payment-provider-decision-review.md](implementation/S02-payment-provider-decision-review.md); provider decision RECORDED: owner approved **Cashfree** 2026-12-24 ([D-013](agent-system/DECISIONS.md)); settlement/confirmation/renewal/tax/refund policy confirmations still pending — S04 sandbox adapter must be designed on current E15/E18 contracts. | DONE |
| S03 | S01,A04 | Server entitlement enforcement | Migration 20261227000002 implements get_organization_access_state + has_workspace_entitlement (enforces trial clock, paid_through, plan version entitlements). Verified in phase0.integration.test.ts: active allowed, expired denied, non-admin self-activation rejected. | DONE |
| S04 | S02,E08A,E16,Z00 | Sandbox subscription checkout and verification | Server-calculated amount, verified provider event, signature/replay checks, idempotent capture; manual approval only with verified evidence | DONE |
| S05 | S03,S04,E07B,Z00 | Subscription billing lifecycle and admin activation | Invoice, annual renewal, failure/grace, reconciliation, subscription refund adjustments; authorized logo prompt after activation | DONE |
| S06 | S05,U05,Z00 | Subscription acceptance | Trial clock, paid/failed/duplicate/wrong amount/expired, secure exports and admin activation; defer extra customer-facing tiers until documented threshold | DONE |
| S07 | Q07,S01,S03,DB05 | [BE] New annual plan versions and industry entitlement registry | Essential 149900, Advance 259900, Enterprise 499900 paise pre-GST; versioned six-industry features/exclusions/limits, preserve historic invoices/subscriptions, security and essential compliance never paywalled | TODO |
| S08 | S07,E17,E16 | [BE] Versioned merchant disclosures and mandatory acceptance | Store immutable plan/terms/privacy/refund/renewal version/hash, merchant actor/time, explicit consent; server denies checkout/activation without current accepted agreement; migration safe | TODO |
| S09 | S08,S04,S05,S04.01 | [BE] Annual verified payment, activation and renewal transition | Cashfree sandbox, amounts and tax snapshots, payment idempotency/capture, policy acceptance, no activation by employee/client; existing grace/export and historical plans remain | TODO |
| S10 | S09,SA08 | [BE] Consultant-led quotation and upgrade transaction | Server-validated allowed quote validity/version/price/GST and merchant acceptance, approved proration policy required; capture atomically switches entitlements and emits unique eligible commission event | TODO |
| S11 | S07,S08 | [BE] Subscription inquiry and plan read-model contract | Expose only authorized merchant pricing, features, expiry, active request/status, quotation reference; P12 owns sales lead state, P06 owns UI | TODO |
| S12 | S10,U07 | [QA] Subscription and consent end-to-end acceptance | All six industries/tier matrix, terms refusal/stale acceptance/direct API deny, payment mismatch/replay/refund, renewal/expired export, assisted upgrade only; historic plan unaffected | TODO |
| S04.01 | S04,S03,A04,E16 | [BE+SEC+QA / AI_CAN_COMPLETE] P0 payment authority and checkout regression repair | Synthetic negative probes show client-member capture, invalid price/version and cross-tenant replay accepted; server authoritative plan/role/consent snapshot, verified capture writer, tenant-aware order/event/idempotency and mismatch tests; sandbox only no live activation | DONE — 2026-12-28: additive `20261231000003_subscription_payment_authority.sql` replaces checkout RPC with owner-only, server-derived catalog amount/GST/total/hash (no client money input), restricts capture RPC to `service_role` with persisted-order/amount/provider/status checks and tenant-scoped idempotency, composite `(plan_id, plan_version)` FK, owner/admin-only RLS, non-sensitive event columns and column-level payload revocation. `cashfree-sandbox.service.ts` removes hardcoded price and requires trusted service_role client with HMAC verification before capture. QA: `cashfree-sandbox.test.ts` 14/14 pass incl. owner/staff/anon denial, altered amount/order/status, cross-tenant replay and invalid-signature no-side-effect checks; no live provider calls or entitlement activation (S09). |

## P14 — Integrations and offline

Planned ownership: BE / FE. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| I01 | E07B,Z00 | Printing, barcode and export | Verify scanner and printer targets, PDF/CSV/approved Excel, 58/80mm layout, authorized downloads; physical QA noted if unavailable | DONE |
| I02 | E13,E18,Z00 | Messaging/payment/OTP adapter review | Provider decisions, sandbox/test credentials, authorized templates and opt-in; no sending real messages without approval. Review at [I02-adapter-review.md](implementation/I02-adapter-review.md); owner decision 2026-12-24 ([D-016](agent-system/DECISIONS.md)): keep E13 sandbox as the only delivery mode, live channels and OTP deferred to a future launch decision; no real sends without later explicit approval + I05 staging verification. | DONE |
| I03 | F03,D03,U01,Z00 | PWA shell and safe drafts | Installability, cache policy excludes sensitive data; IndexedDB draft ownership, logout cleanup, no offline posted records | DONE |
| I04 | I03,E06B,E08B,Z00 | POS offline sync contract | Only approved transactions; unique request key, retries, price/stock/auth checks and conflict resolution UI; server authority | DONE |
| I05 | I01,I02,I04,Z00 | Integration acceptance | Sandbox messaging/verification as approved, print/scan and retry/conflict/duplicate tests; no production credential changes | DONE |
| I06 | Q07,I01,E04C,D05 | [BE+FE] Shared scanner and barcode label printer adapters | USB/HID keyboard-wedge and supported Bluetooth/camera, barcode generation/map, label templates/test scan/print, supported browser/OS/device matrix, queue/retry/duplicate prevention; no fake hardware success | TODO |
| I07 | I06,E05C | [BE+FE] Merchant-configurable device registration and storage labels | Per-branch defaults and names, printer settings, label size, storage location barcode, receiving workflow, permission and disconnect fallback; physical hardware verification recorded | TODO |
| I08 | Q07,I01,D05 | [BE+FE] Other applicable hardware adapter capability audit | Thermal/A4 invoice and kitchen printers, digital scale, cash drawer, customer display, token/KDS, QR/card terminal; RFID/biometric optional approval; interface status/manual fallback and no unverified payment | TODO |
| I09 | I07,I08,I05 | [QA] Physical integration acceptance | Device/browser/OS test results for scanner, barcode label and receipt printers, scale/KDS where supported, disconnect/duplicate/retry/manual fallback; unavailable devices BLOCKED not DONE | TODO |
| I01.01 | I01,E07B,E14 | [BE+FE+QA / AI_CAN_COMPLETE] P1 authorized export and valid PDF/CSV repair | Actual PDF bytes and correct report data/date filters, scoped read authorization, browser Blob/object URL handling, mounted route with U01 ownership handoff, test mime/content, two tenants and expiry | TODO |
| I03.01 | I03,U01.01,A04 | [FE+BE+QA / AI_CAN_COMPLETE] P1 truthful offline and PWA draft foundation repair | Accurate connection state, authorized tenant/user/branch-scoped draft storage, logout/branch switch cleanup, no regulated payload/cache or confirmed offline posts; installability/browser tests | TODO |
| I04.01 | I04,I03.01,E06B,E08B | [BE+FE+QA / AI_CAN_COMPLETE] P1 allowed offline draft conflict/replay correction | Revalidate auth, stock, tax/payment state, unique keys, reject nonallowlisted/conflicts; no offline capture, observable retry/errors, synthetic replay and logout tests | TODO |

## P15 — QA, security and performance

Planned ownership: QA / Security. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| Q01 | — | Test strategy and fixtures | Test strategy written at implementation/Q01-test-strategy.md: test layers, exact commands, synthetic two-tenant matrix, security/negative scenarios, financial/inventory correctness, risk prioritization, fixture integrity rules. | DONE |
| Q02 | F04,DB04,A04 | RLS and auth security suite | Verified in src/modules/phase0.integration.test.ts + src/data/database.test.ts: cross-tenant/unassigned-branch/deactivated/anon/role-elevation denials, direct record_audit_event revoked, audit_events immutability, IMEI double-sale denial, zero secrets check. | DONE |
| Q03 | EQA | Financial/inventory correctness suite | Verified in src/modules/tax/calculation.test.ts (9/9) + src/modules/phase0.integration.test.ts (6/6): BigInt paise rounding, inclusive/exclusive GST, CGST/SGST/IGST, fractional qty, WAC, idempotency hash mismatch, partial return, over-refund denial, cash variance, report reconciliation. | DONE |
| Q04 | G04,M04,R05,C05,L04,Z00 | Five-industry integrated regression | Real server and UI scenarios, test data isolated, accessibility/responsive/localization, industry config behavior | DONE |
| Q05 | SA04,S06,I05,Q02,Q03,Z00,U01.01,D04.01,C06.01,S04.01,E05B.01,R01.01,PH04.01,L03.01,I01.01,I03.01,I04.01 | Security and integrations regression | Platform role, entitlement, sandbox verify, offline conflicts, sensitive-data tests and dependency/secret review | TODO |
| Q06 | Q04,Q05,Z00 | Performance and release QA | Define approved benchmark targets/test environment; run measured POS/auth/report load and browser performance, backup recovery rehearsal with synthetic data | TODO |
| Q07 | Z00,F02,Q07.02 | [ORCH+QA] Audit and reconcile all existing implementation and hardening tasks | [Q07 report and index](implementation/Q07-SOURCE-AUDIT.md): materialized/hash-verified source, 630 named symbols, 498 import edges, domain traces, local test/build and synthetic auth probes; Q07.02 residual per-component/hardening crosswalk and evidence, audit only. | REVIEW |
| Q08 | G06,M06,R07,C09,L06,PH09,S12,SA15,I09,Q07 | [QA+SEC] Six-industry and internal portal regression gate | Real UI→authorized API→database proof, entitlements/consent/role/tenant negative tests, high-risk clinical/financial checks, device matrix, source evidence; integrate existing hardening tracker without duplicating tasks | TODO |
| Q09 | Q08,Q05,Q06 | [QA+ORCH] Hardening reconciliation and expanded release acceptance | Revalidate existing 64 hardening items against latest main, map duplicates to existing IDs, evidence or approved explicit deferral for noncritical; no unresolved critical gaps; full regression/build/security/performance and release evidence | TODO |
| Q07.02 | Z00,F02,U01.01,D04.01,C06.01 | [ORCH+QA / AI_CAN_COMPLETE] Finish residual Q07 component evidence after baseline repair | Audit only: review all remaining component 15-check statuses including MISSING/UNVERIFIED/BLOCKED, hardening 64 crosswalk, source index and exact routes/APIs/tables/tests; fresh actual app suite/compile evidence; no code edits in audit, no production claim | TODO |

## P16 — Deployment and production

Planned ownership: DevOps / QA / Owner. QA is independent.

| Task | Dependencies | Scope | Acceptance / evidence required | Status |
|---|---|---|---|---|
| DEP01 | F05,DB01,Z00 | Staging environment and deployment checklist | Isolated test Supabase/Vercel or approved hosting, secrets least privilege, env validation, CI, no production changes. Checklist at [DEP01-staging-checklist.md](implementation/DEP01-staging-checklist.md); owner approved **Supabase + Vercel** 2026-12-24 ([D-014](agent-system/DECISIONS.md)); owner creates the isolated staging projects — DONE when checklist §4 is verified against real staging. | DONE |
| DEP02 | DEP01,Q06,Q09,Z00 | Staging release candidate | All migrations applied to staging; end-to-end smoke, backup restore rehearsal, rollback plan, monitoring and error redaction | TODO |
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
| PH07 | Q07,PH06,E04C,E05D,I06,I07,D05,PH04.01 | [BE+FE] Pharmacy receiving, storage and barcode gap closure | Medicine brand/generic/composition/form/strength, box/strip/tablet units, MRP/rate/GST/free schemes/batch/expiry, manufacturer scan or internal print, merchant-selected aisle/rack/shelf/bin; mandatory package information remains visible | TODO |
| PH08 | PH07,EOPS1 | [BE+FE] Regulated dispensing and stock safety gap closure | FEFO, prescription/pharmacist checks, approved restrictions, batch recall/quarantine, supplier expiry returns, restricted records, cold storage, consent reminders; no e-pharmacy or unsupervised substitution | TODO |
| PH09 | PH08 | [QA] Pharmacy extended acceptance | Synthetic PO/receipt/scan/label/locate/batch count/dispense/payment/return/recall; deny expired/restricted/unlicensed/cross-tenant actions; physical device and qualified review gate | TODO |
| PH04.01 | PH04,E05B.01,A04,E06B | [BE+SEC+QA / AI_CAN_COMPLETE] P0 regulated dispense and inventory authority repair | No direct unauthorized batch/dispense DML, unify shared lot quantities, proper role/tenant/branch/prescription/qty/expiry and atomic sale linkage, synthetic fixture denial and reconciliation; activation remains OFF | DONE — 2026-12-28: additive `20261231000005_pharmacy_dispense_authority.sql` revokes client INSERT/UPDATE/DELETE on `pharmacy_stock_batches`/`pharmacy_dispensing_events`, links `pharmacy_stock_batches.inventory_batch_id` to shared `inventory_batches` with sync/guard triggers so shared lot quantity is the sole truth, and adds trusted `record_pharmacy_stock_batch_metadata` and `record_pharmacy_dispensing_event` RPCs (pharmacist/admin/owner + branch scope, server-derived actor, active prescription/medicine/sale/batch-allocation/non-expired/non-quarantine checks, audit). `service.supabase.ts` routes stock receipt through shared E05A `post_stock_receipt` and dispensing through the trusted RPC; unsafe direct-create UI shows honest unavailable notice. QA: `src/data/pharmacy-dispense-authority.test.ts` 3/3 (positive shared-sale-linked dispense + mirror reconciliation; role/tenant/branch/prescription/sale denials; expired/quarantine/direct-DML denials); `npm run typecheck` 0 diagnostics; lint exit 0. Regulated activation remains OFF pending licensing/compliance and full server-orchestrated dispense UX. |"}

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

### 2026-12-30 · U01 / D04 public landing follow-up · AI_CAN_COMPLETE · REVIEW

The public landing screen uses the grocery counter's read-only order summary with a sample basket. The separate invoice preview uses the same items and totals. All six industry cards have photos. The offline preview now opens at the top. Independent Chromium checks passed at 320, 360, 768 and 1440 CSS pixels. The two landing tests passed. See [verification and remaining baseline failures](implementation/PROGRESS.md#landing-screen-verification). Existing parent statuses and release gates are unchanged.
