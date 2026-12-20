# UBOS implementation plan

**Roadmap authority:** `docs/PRD.md`, Section 17. This file records repository status against that eight-phase sequence; it does not define a competing phase numbering. Each phase is delivered, tested, documented, independently reviewed, and approved before the next starts.

## Current phase status

| PRD phase | Scope | Status | Evidence / remaining work |
|---|---|---|---|
| 1. Repository audit and architecture | Audit application, database, RLS, local storage, reusable modules, and technical debt; maintain audit, architecture, and implementation plan | Completed (repository-only) | `docs/AUDIT.md`, `docs/ARCHITECTURE.md`; live Supabase state and external provider settings remain unverified |
| 2. Universal core | Industry/module registries, contracts/dependencies, tenant configuration, dynamic navigation, dashboard configuration | Completed locally; approval gate reached | Module metadata now includes declarative capabilities and configuration needs. Registry-driven navigation resolves through explicit frontend screen adapters, including custom module components. Direct hashes to role- or entitlement-restricted enabled routes show a 403 access page; unknown or unavailable routes show a 404 page. Dashboard widget selections are limited to configured widgets with implemented renderers. Trusted configuration writes remain owner/admin-only with RLS, dependency, required-module, lifecycle, widget, and revision checks. Hosted migration state remains unverified. |
| 3. Business onboarding | Industry selection, business profile/contact, modules, tax/billing preferences, workspace, branch, owner assignment | Completed locally; approval gate reached | Signup/SSO onboarding creates the workspace, first branch, owner membership, and trial; setup persists industry/module configuration, business/branch/invoice details, GST status, and accepted payment methods. Owner/admin writes use validated RPCs; private tenant-scoped logo upload/skip is offered after paid activation. PGlite covers migration/RLS and invalid/direct-write denial. Hosted Supabase remains unverified. |
| 4. Shared engines | PostgreSQL-backed billing, inventory, customers, suppliers, purchases, payments, expenses, operational reporting | Partial; integrated locally, not release-ready | Current UI/services wire catalog CRUD, branch stock reads/adjustments, stock receipts, supplier directory, transactional POS sales, invoice history, returns, branch-scoped customers, expenses, and sales/expense reports. Migrations `20261215000003`, `20261215000004`, `20261216000001`, and `20261216000002` define the current RPCs/policies; PGlite applies all four with focused tests for 04 policies, adjustment behavior, and sale idempotency. Broader UI/service workflow tests are absent; POS payment methods are recorded unverified; sale returns now have a new idempotent return-record workflow, line-level refund liability and authorized refund confirmation; tracked units are linked to sale lines. Legacy return RPC fails closed. Tests are authored but pending execution because GitHub Actions did not allocate a runner (runner_id=0); hosted migration state remains unverified; the receipt RPC still trusts client request hashes; and inventory costing and several GST/return rules remain unresolved. New sales use server-generated canonical SHA-256 request hashes; legacy sales fail closed on retry because their original payloads cannot be reconstructed safely. Organization/branch scope-switch state is reset through keyed app and section remounts. Hosted migration state is unverified. |
| 5. Grocery and grain | Units, weight billing, barcodes, batch/expiry, wholesale pricing, purchases | Not started | Depends on completed shared catalog and transactional inventory/purchase contracts. Current `store_inventory.quantity_on_hand`, `stock_receipt_lines.quantity`, and `stock_movements.quantity_delta` are integer-only, so loose-item KG/gram billing requires a reviewed compatible precision/unit migration and explicit conversion/rounding rules before implementation. |
| 6. Mobile shop and salon | Preserve/extend IMEI, serial, warranty, repair, appointments, service billing, commissions | Partial | Mobile-shop catalog, inventory, tracked units, receiving, billing, returns, customer and reporting paths are partly database-backed; profile/appearance and finance partners remain browser-local, and warranty/repair workflows plus the salon module are not implemented. |
| 7. Clinic, restaurant, and remaining industries | Clinic, kitchen/table, clothing, pharmacy, gym, electronics, repair-centre modules | Not started | Clinic/pharmacy regulatory and consent decisions remain open |
| 8. Advanced platform | Approved offline sync, integrations, analytics, GST, subscriptions, performance | Partial | Subscription catalog, checkout/refund Edge Functions, entitlements, promotions, and admin UI exist locally. POS payment verification, approved offline sync, business integrations, production monitoring/backups, hosted deployment checks, and end-to-end evidence remain absent. |

Subscription monetization was authorized separately from the universal-core phase sequence and is implemented in additive migrations `20261211000001` and `20261212000001` through `20261212000005`. The five versioned plans, independent workspace subscriptions, server-side entitlements, usage metering, annual checkout, Razorpay payment/refund verification, GST invoice snapshots, lifecycle controls, platform billing administration, and capped/time-bounded promotional offers are covered in code. **Current launch scope is narrower:** expose the simple trial and Startup offer to first-time business signups; defer additional customer-facing billing rules and plan options until ShopOS exceeds 10,000 users. Preserve existing billing code and records. Startup terms are ₹499/month equivalent, ₹5,988 annual base plus 18% GST, charged upfront for 12 months. Hosted migration and Razorpay Test Mode verification remain release tasks; no hosted migration or payment was performed.

Phase 1 is complete only as a repository audit and target-architecture baseline. It does not mean cloud deployment or production readiness is complete.

## Current repository baseline (re-audited 16 December 2026)

- React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS, PostgreSQL migrations/RLS, Vitest, Testing Library, and PGlite are present.
- Foundation migration: `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`.
- Trial migration: `supabase/migrations/20261209000001_business_trials.sql`.
- Workspace configuration migration: `supabase/migrations/20261210000001_universal_core_configuration.sql`.
- Phase 4 RPC/policy migrations: `20261215000003_phase4_inventory_and_sales_rpcs.sql`, `20261215000004_phase4_customers_expenses_and_settings.sql`, `20261216000001_phase4_inventory_adjustment_concurrency.sql`, and `20261216000002_phase4_server_sale_idempotency.sql`. The PGlite setup applies all four; focused coverage remains narrower than the production function surface.
- Additive inventory adjustment lock: `20261216000001_phase4_inventory_adjustment_concurrency.sql` serializes same-item adjustment calls before the stock row is read.
- Sale idempotency: `20261216000002_phase4_server_sale_idempotency.sql` computes a canonical server-side SHA-256 over submitted customer, line, and payment intent; same-key requests serialize before replay lookup. Existing version-1 sales are retained and fail closed on retry because their original payloads cannot be verified.
- Existing suites cover environment config, foundation/configuration/onboarding and selected Phase 4 RPCs, auth UI, dashboard, tax, CSV, tenant-scoped storage, and subscription billing. No mobile-shop workflow component or browser E2E suite is configured.
- Mobile-shop product, stock receipt, branch inventory, sale, customer, supplier, return, expense, and report paths call server services. Staff/shop profile details and finance-partner settings remain browser-local; POS tender selection is not payment-provider confirmation.
- No live Supabase schema, Auth provider configuration, Razorpay Test Mode flow, or Vercel project configuration was verified.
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

### Phase 4 current implementation and review

- The product catalog is PostgreSQL-backed through `src/features/catalog/productService.ts` and `ProductCatalogPanel.tsx`. Product creation uses `create_product`; update/archive use scoped RLS writes.
- Branch stock balances, stock adjustments, movement history, tracked-unit reads, stock receipts, supplier create/archive, and receipt history are connected through `inventoryService.ts`, `stockIntakeService.ts`, `ServerStockBalancesPanel.tsx`, and `StockIntakePanel.tsx`.
- POS sales use `salesService.createSale` and the `create_sale` RPC to snapshot tax and commit sale/stock/movement records transactionally. Invoice history and printing, returns, customers, expenses, and sales/expense reports are connected to server records. Tender methods are recorded as unverified; no POS payment provider confirms settlement.
- `20261215000004_phase4_customers_expenses_and_settings.sql` adds branch-scoped customer policies, supplier entitlements, tax-mode updates, hardened receipt/sale RPCs, and expense operations. PGlite applies this migration with focused coverage for customer branch scope, tax-mode role/validation, and expense branch/role behavior; broader receipt/sale and supplier-entitlement coverage remains open. Hosted migration state remains unverified.
- Static review gaps blocking Phase 4 completion: the stock-receipt RPC still trusts a client-supplied request hash; returns have no idempotency key or monetary refund allocation; expenses are hard-deleted; and costing, branch invoice/tax, credit, payment, and refund rules remain open. New sale writes now use server-generated canonical hashes, but pre-migration sales fail closed for retry and require invoice-history reconciliation. Same-item inventory adjustments now serialize through an additive advisory lock, including when no stock row exists; PGlite checks lock placement and existing permissions/movements but does not simulate simultaneous database sessions.
- A workspace/branch switch could previously render records from the prior scope while new requests loaded. `App.tsx` now keys `Dashboard` by organization, and `Dashboard.tsx` keys `MobileShopSection` by organization and store, so both workspace-profile and branch-operational state reset on scope change.
- Shop/staff profiles and finance-partner settings remain browser-local. Do not import these records automatically; the local forms must remain clearly distinguished from server-confirmed business records.

**Exit criteria before Phase 4 can be marked complete:** verify the new sale idempotency migration against the supported hosted PostgreSQL version and assess legacy retry operations; make receipt retry hashes server-verifiable; broaden allowed/denied member and branch coverage; resolve payment/return/refund and expense-history behavior; add UI/service coverage for core operations; reconcile open business decisions; verify same-key sale and inventory-adjustment concurrency in a database integration environment; and review the resulting diff independently. Do not start Phase 5 until these and the Phase 4 gate are addressed.

## Product decisions to resolve before dependent phases

The PRD's open decisions remain open: brand; tier pricing/limits and subscription payment routing; industry launch priority; GST and invoice behavior including branch variation; costing and profit definitions; customer credit; returns/refund/payment allocation; printer/scanner hardware; offline transaction scope/conflict behavior; retention/deletion/export; backup/recovery objectives; hosting and integration providers; and clinic/pharmacy regulatory and consent scope.

Do not encode assumptions about these decisions in schema or workflows. Resolve each before the phase that depends on it.

## Phase gates

At the end of each phase, report the PRD phase number, delivered behavior, changed files, database impact, exact checks and actual results, independent review, regressions, risks, unresolved decisions, and next proposed phase. Stop for explicit owner approval before proceeding.
