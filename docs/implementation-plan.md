# UBOS implementation plan

**Roadmap authority:** `docs/PRD.md`, Section 17. This file records repository status against that eight-phase sequence; it does not define a competing phase numbering. Each phase is delivered, tested, documented, independently reviewed, and approved before the next starts.

## Current phase status

| PRD phase | Scope | Status | Evidence / remaining work |
|---|---|---|---|
| 1. Repository audit and architecture | Audit application, database, RLS, local storage, reusable modules, and technical debt; maintain audit, architecture, and implementation plan | Completed (repository-only) | `docs/AUDIT.md`, `docs/ARCHITECTURE.md`; live Supabase state and external provider settings remain unverified |
| 2. Universal core | Industry/module registries, contracts/dependencies, tenant configuration, dynamic navigation, dashboard configuration | Completed locally; approval gate reached | Module metadata now includes declarative capabilities and configuration needs. Registry-driven navigation resolves through explicit frontend screen adapters, including custom module components. Direct hashes to role- or entitlement-restricted enabled routes show a 403 access page; unknown or unavailable routes show a 404 page. Dashboard widget selections are limited to configured widgets with implemented renderers. Trusted configuration writes remain owner/admin-only with RLS, dependency, required-module, lifecycle, widget, and revision checks. Hosted migration state remains unverified. |
| 3. Business onboarding | Industry selection, business profile/contact, modules, tax/billing preferences, workspace, branch, owner assignment | Completed locally; approval gate reached | Signup/SSO onboarding creates the workspace, first branch, owner membership, and trial; setup persists industry/module configuration, business/branch/invoice details, GST status, and accepted payment methods. Owner/admin writes use validated RPCs; private tenant-scoped logo upload/skip is offered after paid activation. PGlite covers migration/RLS and invalid/direct-write denial. Hosted Supabase remains unverified. |
| 4. Shared engines | PostgreSQL-backed billing, inventory, customers, suppliers, purchases, payments, expenses, operational reporting | Fractional sale/return/payment allocation, supplier purchasing, quantity pricing and restaurant recipe paths implemented; CI verification pending | Fractional quantities now flow through product units, stock receipts, adjustments, transfers, weighted-average costing and invoice posting. Fractional returns restore branch stock through an idempotent movement-ledger RPC. Deferred/partial invoice payments can be allocated against the remaining balance and require owner/admin settlement confirmation. Grocery and Restaurant use shared catalog, inventory and billing services; Clinic patient registration also creates a shared CRM customer record. Legacy whole-unit RPCs remain available. Migration `20261221000008_supplier_purchase_orders_price_tiers.sql` adds supplier payables, multi-line purchase orders, partial receiving, retail/wholesale price tiers and recipe BOMs. Supplier purchases and payments feed an append-only supplier ledger and aggregate balance view. The invoice RPC applies the selected price tier inside the transaction. Restaurant recipe SKUs remain invoice identities while recipe ingredients are depleted through stock movements; recipe ingredient average costs feed sale COGS snapshots. Hosted migration and test verification are still pending. |
| 5. Grocery and grain | Units, weight billing, barcodes, batch/expiry, wholesale pricing, purchases | Basic Grocery/Kirana operations implemented; remaining feature set open | Grocery route provides product catalogue, branch stock, fractional receipts, fractional billing, fractional returns, deferred payment and payment allocation through shared backend services. Batch/expiry tracking now records receipt lot metadata, allocates sale/transfer stock using FEFO, blocks expired batches, quarantines returned/manual-adjustment stock until owner/admin inspection and preserves original lot/expiry metadata across branch transfers, and records exact-lot wastage against the shared movement ledger with immutable batch-level movement history. Existing stock is migrated as non-expiring opening batches without inventing expiry dates. Retail/wholesale price tiers now apply in the invoice RPC. Supplier CRUD, supplier payable ledger/payments, multi-line purchase orders, approval, partial receiving and supplier purchase/payable summaries are implemented. Remaining: supplier purchase returns/opening balances, barcode labels/camera scanning, multi-line PO receiving in one batch, and richer purchase analytics. |
| 6. Mobile shop and salon | Preserve/extend IMEI, serial, warranty, repair, appointments, service billing, commissions | Partial UI only | Existing mobile-shop workflows are local demos; there is no authoritative stock/sales ledger or salon module |
| 7. Clinic, restaurant, and remaining industries | Clinic, kitchen/table, clothing, pharmacy, gym, electronics, repair-centre modules | Restaurant recipe-aware stock consumption, branch-scoped table reservations, and Clinic operational slices implemented; not production-complete | Restaurant has tenant menu records linked to shared inventory products, branch tables, atomic order creation, item-level KDS tickets, validated kitchen transitions, and branch-scoped reservations with server-side table-capacity checks, advisory-lock-protected overlap prevention, idempotent creation and reservation lifecycle transitions. Serving an order posts an idempotent shared invoice and stock deduction; menu price must match branch stock price. Clinic has branch-scoped patient registration, appointments/check-in and prescriptions with prescriber name/registration. Patient identity is also written to shared CRM. Prescription reads/writes are owner/admin-only. Diagnosis, consultation notes, clinical billing, practitioner calendars, consent and jurisdictional compliance remain open. |
| 8. Advanced platform | Approved offline sync, integrations, analytics, GST, subscriptions, performance | Partial prerequisites | Trial row exists; paid entitlements, provider confirmation, offline sync, and production operations do not |

Subscription monetization was authorized separately from the universal-core phase sequence and is implemented in additive migrations `20261211000001` and `20261212000001` through `20261212000005`. The five versioned plans, independent workspace subscriptions, server-side entitlements, usage metering, annual checkout, Razorpay payment/refund verification, GST invoice snapshots, lifecycle controls, platform billing administration, and capped/time-bounded promotional offers are covered in code. **Current launch scope is narrower:** expose the simple trial and Startup offer to first-time business signups; defer additional customer-facing billing rules and plan options until ShopOS exceeds 10,000 users. Preserve existing billing code and records. Startup terms are ₹499/month equivalent, ₹5,988 annual base plus 18% GST, charged upfront for 12 months. Hosted migration and Razorpay Test Mode verification remain release tasks; no hosted migration or payment was performed.

Phase 1 is complete only as a repository audit and target-architecture baseline. It does not mean cloud deployment or production readiness is complete.

## Verified repository baseline

- React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS, PostgreSQL migrations/RLS, Vitest, Testing Library, and PGlite are present.
- Foundation migration: `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`.
- Trial migration: `supabase/migrations/20261209000001_business_trials.sql`.
- Workspace configuration migration: `supabase/migrations/20261210000001_universal_core_configuration.sql`.
- Business records/inventory migration: `supabase/migrations/20261210000002_business_records_and_inventory.sql`; additive inventory/transfer/sales/industry migrations are `20261221000001` through `20261221000006`. Grocery product, stock receipt, inventory, fractional invoice/return and payment-allocation screens use shared services; Restaurant and Clinic operational flows connect to shared billing/inventory/CRM where applicable. Restaurant reservations are available through the branch workspace; hosted migration and local regression verification remain pending. Hosted migration state remains unverified.
- Existing test suites cover environment config, database/RLS, auth UI, dashboard, app flow, tax, CSV, tenant-scoped storage, and workspace configuration.
- Mobile-retail inventory, receipts, sales, finance partners, and profile settings still use browser storage, now scoped by organization (and staff profile by user). They are not server-confirmed records.
- No live Supabase schema or provider configuration was queried.
- See `docs/AUDIT.md` for evidence, gaps, risks, and verification limits.

## Phase 2 delivered scope and boundaries

Phase 2 followed the PRD universal-core scope, not the old six-phase catalog/inventory sequence. The delivered contract covers:

1. Industry registry entries and typed module metadata: lifecycle, route/group, required roles, descriptive capabilities, and configuration needs.
2. Module dependency validation, required-module enforcement, configuration revision checks, and duplicate-selection validation.
3. Persisted configuration ownership, RLS, and organization default/backfill behavior.
4. Navigation and dashboard derivation from enabled in-industry modules, lifecycle, role requirements, and frontend-owned screen/widget adapters.
5. Compatibility behavior for existing mobile-shop screens and URL hashes.

`capabilities` and `configuration_needs` are descriptive registry metadata. They do not grant permissions, validate business settings, or imply that the named configuration has been collected. `required_roles` filters UI routes; database policies and trusted operations remain the authorization boundary. Subscription entitlements are a separate future concern and are not represented as roles or implemented in this phase.

Module route adapters are frontend-owned. A new registry module needs a matching adapter and implemented screen component before it can appear in navigation. Registry data cannot choose arbitrary React component names. Dashboard widget IDs likewise require an implemented renderer. Existing browser-local demo screens remain explicitly non-authoritative.

`20261210000001_universal_core_configuration.sql` defines the registries, tenant-owned configuration and selections, defaults/backfill, RLS-protected reads, and trusted owner/admin configuration RPC. The separate business-records migration remains outside Phase 2 and is not applied to any hosted database by this task.

### Phase 2 verification and review

- `npm run typecheck`: passed.
- Focused: `npm run test -- src/features/workspace-config/validation.test.ts src/features/workspace-config/navigation.test.ts src/components/Dashboard.test.tsx src/data/database.test.ts`: 42 tests passed across 4 files.
- Full suite: `npm run test`: 74 tests passed across 12 files.
- `npm run lint`: passed with existing React effect/purity warnings in `Dashboard.tsx`, `WorkspaceConfigurationPanel.tsx`, and `App.tsx`.
- `npm run build`: passed; Vite reports the existing 552 kB main JS chunk and 430 kB PDF chunk size warning.
- Independent security review: approved with non-blocking limits; no security or migration blocker found. Hosted deployment state was not reviewed.
- Independent QA review: navigation, validation, direct-route fallback, DB authorization, activation, and dependency coverage reviewed; no remaining Phase 2 blocker identified after the adapter-render test was added.

## Phase 3 business onboarding

- Account setup preserves the existing atomic organization/first-store creation path, active owner membership, three-calendar-month trial for new organizations, and authenticated session behavior. Social signup collects the first branch during onboarding.
- Google OAuth return requires a verified email and checks active organization memberships and active stores before routing. Verified users with an active ShopOS store reach the dashboard; users without a workspace enter first-workspace setup, while memberships without an active store are routed through first-store setup. Lookup errors remain visible with a retry action instead of sending users back to sign-in. The dashboard greets the account holder and shows the active store name and code. Referral source is persisted to organization business settings through an owner-authorized onboarding RPC.
- The onboarding wizard loads industry/module registries, allows available industries/modules, labels planned options, validates dependencies, and saves through `configure_organization_workspace`.
- `complete_business_onboarding(...)` persists business/contact/address/invoice fields, GST registration and GSTIN, supported payment preferences, first-branch address/contact, and completion time. Trusted server-side checks enforce active owner and branch access, GST format/status consistency, unique supported payment methods, PIN format, and invoice prefix.
- Business settings are readable by active members; authenticated clients cannot update the table directly. Onboarding and billing-profile writes use validated owner/admin RPCs. The billing-profile RPC also synchronizes `gst_registered` with GSTIN presence.
- After an annual paid workspace plan becomes active, owner/admin users can upload a PNG/JPEG/WebP logo (2 MB limit) to private organization-prefixed storage or record that they skipped. Storage policies scope access to active organization members/managers and require the paid plan for writes.
- `src/data/database.test.ts` applies all local migrations in PGlite and covers onboarding success/denials, GST/payment validation, cross-tenant branch denial, direct table-write denial, billing-profile RPC validation, and logo storage/RLS behavior. `ShopOnboarding.test.tsx` covers the wizard flow and preference collection.
- Hosted Supabase migration application, provider configuration, and real storage behavior remain unverified; phase completion is local and does not authorize deployment.

Phase 2 was accepted by the owner's “continue building” instruction. On 14 December 2026, the owner authorized continuing through the remaining roadmap, including Phase 4. OAuth workspace lookup, no-store onboarding, plan display, and new-trial pricing are implemented locally. Additive migrations `20261215000001_google_signup_discovery_source.sql` and `20261215000002_three_month_business_trials.sql` must be applied to hosted Supabase before deploying the matching frontend. Hosted Google provider configuration and both migrations remain unverified. Existing workspaces' trial periods are unchanged.

### Phase 4 initial shared catalog slice

- `src/features/catalog/productService.ts` reads active workspace products through RLS, creates them through the existing `create_product` RPC, updates them through the owner/admin RLS policy, and archives by soft-deactivation. Its read projection omits `default_purchase_price`; organization IDs scope queries but do not grant access.
- `src/components/ProductCatalogPanel.tsx` exposes loading, empty, error, success, add, edit, archive, and search states. The UI collects explicit product tax treatment and a business-configured rate; it does not suggest GST rates.
- `MobileShopSection` shows the shared catalog separately from pre-existing browser-local inventory and invoice data. No local demo records are imported, and catalog products are not yet used by billing or stock intake.
- `src/features/catalog/inventoryService.ts` reads active branch stock balances with organization and store filters, then joins visible product labels through the organization-scoped product read policy. `ServerStockBalancesPanel` shows quantities, reorder thresholds, selling prices, and availability; it does not expose purchase cost or write stock. The old browser-local inventory remains visibly labeled as demo data.
- This increment adds no migration. It depends on `20261210000002_business_records_and_inventory.sql`, which must be applied and verified in hosted Supabase before production use.
- Fractional receipt/sale/return posting, branch inventory mutations and payment allocation are implemented in additive RPCs; supplier settlement, customer credit aging, refunds and financial reporting remain incomplete. Validate the new migration chain and the business rules before hosted deployment.
- Customer records are branch-scoped in the shared CRM. Clinic patient creation writes a corresponding contact through a trusted RPC; clinical prescription data remains isolated in a separately restricted table.

## Product decisions to resolve before dependent phases

The PRD's open decisions remain open: brand; tier pricing/limits and subscription payment routing; industry launch priority; GST and invoice behavior including branch variation; costing and profit definitions; customer credit; returns/refund/payment allocation; printer/scanner hardware; offline transaction scope/conflict behavior; retention/deletion/export; backup/recovery objectives; hosting and integration providers; and clinic/pharmacy regulatory and consent scope.

Do not encode assumptions about these decisions in schema or workflows. Resolve each before the phase that depends on it.

## Phase gates

At the end of each phase, report the PRD phase number, delivered behavior, changed files, database impact, exact checks and actual results, independent review, regressions, risks, unresolved decisions, and next proposed phase. Stop for explicit owner approval before proceeding.
