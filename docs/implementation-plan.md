# UBOS implementation plan

**Roadmap authority:** `docs/PRD.md`, Section 17. This file records repository status against that eight-phase sequence; it does not define a competing phase numbering. Each phase is delivered, tested, documented, independently reviewed, and approved before the next starts.

## Current phase status

| PRD phase | Scope | Status | Evidence / remaining work |
|---|---|---|---|
| 1. Repository audit and architecture | Audit application, database, RLS, local storage, reusable modules, and technical debt; maintain audit, architecture, and implementation plan | Completed (repository-only) | `docs/AUDIT.md`, `docs/ARCHITECTURE.md`; live Supabase state and external provider settings remain unverified |
| 2. Universal core | Industry/module registries, contracts/dependencies, tenant configuration, dynamic navigation, dashboard configuration | Completed locally; approval gate reached | Module metadata now includes declarative capabilities and configuration needs. Registry-driven navigation resolves through explicit frontend screen adapters, including custom module components. Direct hashes to role- or entitlement-restricted enabled routes show a 403 access page; unknown or unavailable routes show a 404 page. Dashboard widget selections are limited to configured widgets with implemented renderers. Trusted configuration writes remain owner/admin-only with RLS, dependency, required-module, lifecycle, widget, and revision checks. Hosted migration state remains unverified. |
| 3. Business onboarding | Industry selection, business profile/contact, modules, tax/billing preferences, workspace, branch, owner assignment | Completed locally; approval gate reached | Signup/SSO onboarding creates the workspace, first branch, owner membership, and trial; setup persists industry/module configuration, business/branch/invoice details, GST status, and accepted payment methods. Owner/admin writes use validated RPCs; private tenant-scoped logo upload/skip is offered after paid activation. PGlite covers migration/RLS and invalid/direct-write denial. Hosted Supabase remains unverified. |
| 4. Shared engines | PostgreSQL-backed billing, inventory, customers, suppliers, purchases, payments, expenses, operational reporting | Partial | Core catalog, branch balances, stock receipts, stock adjustments, stock transfers, stock movement history, sales/invoices, sale returns, manual payment reconciliation, supplier records, customer records, expenses, and operational reports are connected to PostgreSQL services/RPCs and the retail UI. Receipt posting now preserves distinct unit costs when grouping repeated product rows, protecting moving weighted-average cost inputs. Remaining blockers: branch-scoped customer RLS has been added and PGlite regression coverage is authored but not yet executed; purchase invoices/payables and supplier payment allocation are not implemented; customer credit and refund settlement policies remain unresolved; hosted migrations and runtime UI remain unverified. |
| 5. Grocery and grain | Units, weight billing, barcodes, batch/expiry, wholesale pricing, purchases | Not started | Depends on completed shared catalog and transactional inventory/purchase contracts. Current `store_inventory.quantity_on_hand`, `stock_receipt_lines.quantity`, and `stock_movements.quantity_delta` are integer-only, so loose-item KG/gram billing requires a reviewed compatible precision/unit migration and explicit conversion/rounding rules before implementation. |
| 6. Mobile shop and salon | Preserve/extend IMEI, serial, warranty, repair, appointments, service billing, commissions | Partial UI only | Existing mobile-shop workflows are local demos; there is no authoritative stock/sales ledger or salon module |
| 7. Clinic, restaurant, and remaining industries | Clinic, kitchen/table, clothing, pharmacy, gym, electronics, repair-centre modules | Not started | Clinic/pharmacy regulatory and consent decisions remain open |
| 8. Advanced platform | Approved offline sync, integrations, analytics, GST, subscriptions, performance | Partial prerequisites | Trial row exists; paid entitlements, provider confirmation, offline sync, and production operations do not |

Subscription monetization was authorized separately from the universal-core phase sequence and is implemented in additive migrations `20261211000001` and `20261212000001` through `20261212000005`. The five versioned plans, independent workspace subscriptions, server-side entitlements, usage metering, annual checkout, Razorpay payment/refund verification, GST invoice snapshots, lifecycle controls, platform billing administration, and capped/time-bounded promotional offers are covered in code. **Current launch scope is narrower:** expose the simple trial and Startup offer to first-time business signups; defer additional customer-facing billing rules and plan options until ShopOS exceeds 10,000 users. Preserve existing billing code and records. Startup terms are ₹499/month equivalent, ₹5,988 annual base plus 18% GST, charged upfront for 12 months. Hosted migration and Razorpay Test Mode verification remain release tasks; no hosted migration or payment was performed.

Phase 1 is complete only as a repository audit and target-architecture baseline. It does not mean cloud deployment or production readiness is complete.

## Verified repository baseline

- React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS, PostgreSQL migrations/RLS, Vitest, Testing Library, and PGlite are present.
- Foundation migration: `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql`.
- Trial migration: `supabase/migrations/20261209000001_business_trials.sql`.
- Workspace configuration migration: `supabase/migrations/20261210000001_universal_core_configuration.sql`.
- Business records/inventory migration: `supabase/migrations/20261210000002_business_records_and_inventory.sql` (schema, RLS, and product RPC; the initial shared catalog UI is now wired, while receipt/sale operations remain unwired).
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
- Receipt/sale posting and inventory balance mutations, customer/supplier ledgers, payment allocation, and finance reporting remain incomplete. Do not implement the financially dependent pieces until the open decisions below are resolved.
- Customer contact UI is connected to the branch-scoped directory. Migration `20261215000004_phase4_customers_expenses_and_settings.sql` assigns customers to branches and limits legacy unassigned records to owners/admins; CRM entitlement is enforced in RLS. New regression tests are added to `src/data/database.test.ts`, but have not yet been executed in this environment.

## Product decisions to resolve before dependent phases

The PRD's open decisions remain open: brand; tier pricing/limits and subscription payment routing; industry launch priority; GST and invoice behavior including branch variation; costing and profit definitions; customer credit; returns/refund/payment allocation; printer/scanner hardware; offline transaction scope/conflict behavior; retention/deletion/export; backup/recovery objectives; hosting and integration providers; and clinic/pharmacy regulatory and consent scope.

Do not encode assumptions about these decisions in schema or workflows. Resolve each before the phase that depends on it.

## Phase gates

At the end of each phase, report the PRD phase number, delivered behavior, changed files, database impact, exact checks and actual results, independent review, regressions, risks, unresolved decisions, and next proposed phase. Stop for explicit owner approval before proceeding.


### Phase 4 current shared-engine wiring review

Repository review of the current implementation confirms the following connected PostgreSQL workflows:

- **Catalog and inventory:** shared product catalog, branch stock balances, auditable stock adjustments, append-only stock movement history, and immediate atomic branch-to-branch transfers.
- **Receiving and suppliers:** organization supplier directory, manual/Tally-export/OCR-assisted receipt drafting, transactional stock receipt posting, tracked IMEI/serial unit registration, duplicate invoice/idempotency checks, and moving weighted-average cost updates.
- **Sales and billing:** branch stock-locked sale posting, server-side invoice numbering and GST calculation from saved workspace settings, sale line/payment snapshots, idempotent sale returns, and manual owner/admin payment confirmation. Payment confirmation records staff evidence; it is not gateway/bank verification.
- **Customers:** branch customer CRUD and sale snapshots are connected, but the current customer SELECT policy is broader than branch scope. Do not expose the directory as generally safe until a branch/role RLS boundary is approved and tested.
- **Expenses and reporting:** PostgreSQL expense posting and reasoned voiding, plus operational reports assembled from branch sales, expenses, and stock records. These are operational summaries, not statutory accounting statements.

The stock-intake posting adapter groups receipt rows by both product and unit cost. Rows with different costs remain separate database receipt lines so the deferred weighted-average costing trigger receives the correct purchase values. Regression tests cover mixed costs, same-cost aggregation, tracked identifiers, unknown products, invalid costs, and safe-integer overflow.

**Still not a complete purchase/accounts-payable engine:** supplier invoices are currently stock receipts, not a full payable ledger. Supplier payment, purchase tax allocation, landed costs, supplier credit notes, and reconciliation are not implemented. Likewise, sale payment confirmation is manual evidence only; payment gateway settlement and refund allocation are not implemented.

Customer RLS is now implemented as branch-scoped: assigned users can read and write only customer rows for branches they can access; unassigned legacy rows are visible to owner/admin only; new customer rows must be assigned to an active accessible branch; CRM entitlement is required. PGlite regression tests now assert branch isolation, legacy shared-row visibility, tenant isolation, deactivated membership denial, and cross-branch write denial; execution remains pending.\n\nPhase 4 remains partial until the purchase/accounts-payable and supplier-payment workflows are explicitly scoped, repository checks pass, and hosted database state is verified through an approved release process. No hosted migration is authorized or performed by this increment.
