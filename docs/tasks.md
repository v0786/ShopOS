# ShopOS task board

This file is the short actionable queue. [PRD.md](PRD.md) Section 17 is the phase-order authority; [implementation-plan.md](implementation-plan.md) maps repository status to those phases.

## Current state

- [x] Create React/Vite/strict-TypeScript/Tailwind baseline.
- [x] Add typed public Supabase configuration and exact browser-key allowlist.
- [x] Add setup status screen and baseline documentation.
- [x] Add the MVP implementation guide and reusable documentation review prompt.
- [x] Verify tests, typecheck, lint, build, dependency audit, and secret sentinel absence.
- [x] Complete PRD Phase 1 repository audit and architecture baseline (`docs/AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/implementation-plan.md`).
- [x] Remediation pass (9 December 2026): tenant-scoped browser storage, session restore/sign-out fixes, shared GST service, consistent invoice tax snapshots, CSV formula neutralization, PDF resource cleanup, and database/RLS coverage for the business-records migration. Verified: 60/60 tests, typecheck, lint (warnings only), production build.
- [x] Complete PRD Phase 2: universal core registry, module contracts/dependencies, tenant configuration, adapter-driven navigation, dashboard widget configuration, and backend authorization checks. Local verification is recorded in `docs/implementation-plan.md`.
- [x] Complete PRD Phase 3 onboarding locally: persist business/invoice profile, GST/payment preferences, and first-branch details through validated RPCs; configure registry-selected modules; offer private tenant-scoped logo setup after paid activation. See `docs/implementation-plan.md` for verification and hosted-deployment limits.
- [x] Add fractional stock receipt, adjustment, branch transfer and weighted-average costing RPCs; keep the existing whole-unit RPCs compatible.
- [x] Add fractional sale posting through the shared invoice, tax, payment and stock ledgers.
- [x] Add Grocery product, stock, purchase-receipt and invoice UI using shared backend services.
- [x] Add Restaurant menu, branch tables, order creation and kitchen status workflow with tenant/branch RLS.
- [x] Add Clinic patient registration and appointment scheduling with branch RLS; no clinical notes or diagnosis data in this MVP slice.
- [x] Add idempotent fractional sale returns that restore stock through the shared movement ledger.
- [x] Add partial/deferred invoice payment allocation with outstanding-balance checks and manual settlement confirmation.
- [x] Add Grocery return and deferred-payment UI.
- [x] Add Restaurant menu-to-inventory mapping, item-level KDS tickets and shared invoice/stock posting when an order is served.
- [x] Add Clinic prescriptions with prescriber identity/registration and owner/admin-only access; keep diagnosis and consultation notes out of this initial release.
- [x] Link Clinic patient registration to the shared branch-scoped CRM customer record.
- [x] Verify migrations 20261221000001–20261221000011 plus additive migrations 20261222000001–20261222000004, full PGlite suite, typecheck, lint and production build; migration syntax errors fixed (invalid dollar-quoting, ambiguous function overloads, view dependency on ALTER COLUMN, RLS grants). All 23 migrations apply cleanly in PGlite. Pre-existing test failures unchanged (5 of 121 tests); 116 passed.
- [x] Add Grocery barcode capture on product records and keyboard-wedge scanner lookup during billing; camera scanning and barcode label printing remain open.
- [x] Add Restaurant multi-item order entry, invoice balance view, payment allocation and owner/admin settlement confirmation.
- [x] Add Grocery batch/expiry tracking, FEFO sales allocation, expired-stock blocking, manager release of quarantined returned/manual-adjustment stock; branch transfers preserve lot metadata and expiry, and exact-batch wastage write-offs with batch-level audit records.
- [x] Add Grocery retail/wholesale quantity price tiers applied by the invoice RPC, supplier CRUD/payable ledger/payments, multi-line purchase orders with approval and partial receiving, and supplier purchase/payable summaries.
- [x] Add Restaurant recipe BOM management, ingredient-level stock depletion on served orders, and recipe-based COGS snapshots through the shared sales engine.\n- [x] Add branch-scoped Restaurant table reservations with server-side capacity checks, overlapping-slot locking, idempotent booking, guest details, and reservation lifecycle controls.
- [x] Add station-filtered KDS views using each menu item's configured prep station; station filtering preserves the shared order lifecycle.
- [x] Add shared append-only sale refund ledger tied to confirmed original payments, with partial/full refunds, payment-level caps, idempotency and branch-scoped read access; expose the workflow in Grocery.
- [x] Extend the shared refund ledger UI into Restaurant invoice/payment workflows.
- [ ] Add kitchen timing analytics and kitchen ticket reassignment.
- [ ] Add Clinic practitioner scheduling, clinical notes/records with a reviewed access model, consent, billing and regulatory review.
- [x] Start Phase 4 shared catalog: organization-scoped product reads, owner/admin create/update, soft archive, and search. Existing local demo inventory is preserved and clearly separated; see `docs/implementation-plan.md`.
- [x] Add branch-scoped customer access and a trusted Clinic patient-to-CRM creation RPC.
- [ ] Implement password recovery and the post-link password update screen.
- [ ] Verify live Supabase project state before any hosted deployment or production claim.
- [x] Phase 2 shared business engine - customer ledger: customer_ledger_entries table, branch-scoped customers (store_id), record_customer_ledger_entry RPC, customer balance queries, customer directory UI with ledger view.
- [x] Phase 2 shared business engine - supplier purchase returns: supplier_purchase_returns and return lines tables, record_supplier_purchase_return RPC with ledger credit entries, UI forms.
- [x] Phase 2 shared business engine - supplier opening balances: record_supplier_opening_balance RPC with idempotency, UI.
- [x] Phase 2 shared business engine - cash opening and closing: cash_sessions table, open_cash_session/close_cash_session RPCs with variance calculation, single-open-session-per-store enforcement, UI.
- [x] Phase 2 shared business engine - financial and inventory reporting: daily_sales_summary, monthly_sales_summary, expense_summary, financial_summary (P&L), stock_movement_summary, low_stock_report views with security_invoker RSL; financial report service and inventory report service; UI reports view.

## Existing foundation (implemented before the UBOS audit)

**Delivered:**
1. Defined profiles, organizations, memberships, stores, store assignments, and platform admins schema in `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`.
2. Composite foreign keys `(organization_id, store_id)` and `(organization_id, user_id)` preventing cross-organization assignments.
3. RLS policies with least-privilege grants and SECURITY DEFINER helper functions (`is_platform_admin`, `is_active_member`, `has_org_role`, `has_store_access`).
4. Trusted atomic self-service onboarding RPC `create_organization_with_store`.
5. Seed fixtures in `supabase/seed.sql` for Apex Mobiles and Star Cellular with multiple stores, active/deactivated staff, and a platform admin.
6. Automated database integration tests in `src/data/database.test.ts` executing real PostgreSQL via PGlite in Vitest (25 cases across tenancy, trials/config, and business-record RLS).
7. Mobile-first Dashboard (`src/components/Dashboard.tsx`) with organization/store selectors and AuthScreen (`src/components/AuthScreen.tsx`) with unit tests.

## Phase 2 delivered

Module capability/configuration-needs metadata is descriptive and does not grant permissions. Navigation and dashboard widgets resolve only through frontend-owned adapters. User role checks and subscription entitlements remain distinct; no paid entitlement enforcement was added. The authorized configuration RPC and RLS remain the server-side authority for workspace configuration.

**Gate:** Phase 2 implementation and local verification are complete. The owner's “continue building” instruction authorizes Phase 3. Hosted migration application and live Supabase policy verification are not included.

## Phase 3 onboarding

`organization_business_settings` and `complete_business_onboarding(...)` persist the business/invoice profile, GST/payment preferences, and first-branch contact/address details. The onboarding flow loads the registry, displays planned industries, lets the owner select eligible modules, and saves through the validated workspace-configuration RPC. Direct authenticated table updates are revoked; the billing form uses a validated owner/admin RPC. A private tenant-scoped logo prompt is available after paid annual activation. Local PGlite/UI coverage and independent review are recorded in `docs/implementation-plan.md`. Only mobile-shop is currently available; hosted migration/storage behavior is unverified. Phase 3 is complete locally at the owner approval gate.

## Decisions needed before dependent work

Record options, recommendation, affected modules/data, and approval needed before work that depends on:

- GST and invoice requirements, including store-specific variation.
- Inventory costing and valuation.
- Customer credit and dues.
- Refund and payment allocation behavior.
- Printer/scanner compatibility.
- Subscription pricing, limits, renewals, and provider.
- Supported offline workflows and conflict resolution.
- Retention, deletion, export, backup retention, and recovery objectives.

## Later phase queue

- **PRD Phase 3:** Business onboarding and tenant setup.
- **PRD Phase 4:** Shared business engines.
- **PRD Phase 5:** Grocery and grain modules.
- **PRD Phase 6:** Mobile shop and salon modules.
- **PRD Phase 7:** Clinic, restaurant, and remaining industries.
- **PRD Phase 8:** Advanced platform capabilities and production readiness.
