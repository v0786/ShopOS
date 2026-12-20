# ShopOS repository audit

| Field | Value |
|---|---|
| Product | Universal Business OS (UBOS), evolving from ShopOS |
| Current re-audit | 16 December 2026 |
| Historical baseline | 9 December 2026 |
| Scope | Repository source, migrations, project configuration, and existing documentation |
| Live cloud state | Not verified; repository configuration is not evidence that migrations are deployed |

## Current re-audit (16 December 2026)

The 9 December sections below are a historical baseline and must not be read as the current implementation status. The present tree has locally completed Phases 2 and 3 and materially more Phase 4 code than that baseline records. `MobileShopSection` and feature services connect product/catalog, stock receipt and adjustment, sale/return, customer, supplier, expense, and reporting flows to PostgreSQL; subscription billing code is also present. Phase 4 remains partial and is not release-ready.

Current high-priority findings:

- Fixed locally: `App.tsx` keys `Dashboard` by organization, and `Dashboard.tsx` keys `MobileShopSection` by organization and branch. A scope switch remounts both workspace-profile and branch-operational state before the new scope renders.
- `src/data/database.test.ts` now applies the Phase 4 expense-void, sale-return/refund, and tracked-unit-linkage migrations. Focused PGlite tests cover sale return idempotency, over-return prevention, tracked-unit lifecycle, refund liability and authorized confirmation; these tests are authored but CI has not yet executed them. Broader UI/service coverage for stock, supplier and expense workflows remains missing; no browser E2E runner is configured.
- Fixed locally: `20261216000001_phase4_inventory_adjustment_concurrency.sql` serializes adjustments by organization/store/product, including first adjustments when no inventory row exists. PGlite exercises the lock path, but cannot prove a simultaneous-session race in this setup.
- POS payment rows remain `recorded_unverified`; current provider verification covers subscription payments, not customer POS payments.
- Static review found correctness risks requiring resolution before Phase 4 can be marked complete: the stock-receipt RPC still trusts its client-supplied request hash; sale returns now have a new idempotent return-record workflow, line-level refund liability, pending refund payment records, and owner/admin payment confirmation; the legacy return RPC fails closed. Tracked inventory units are now linked to the exact sale line for safe IMEI/serial returns. These changes are implemented on a feature branch with tests authored but not yet executed; repeated GitHub Actions jobs failed before runner allocation (runner_id=0, no steps/logs); hosted migration state remains unverified. New sales now use a server-generated canonical hash that includes the customer address; legacy sales fail closed on retry because their original payloads cannot be reconstructed safely.
- The shop-details/profile and finance-partner screens still contain browser-local data. Hosted Supabase migrations/RLS, provider settings, and deployment state were not queried.

The source paths and phase evidence are maintained in [implementation-plan.md](implementation-plan.md). Checks run for this re-audit are recorded in the current task report; historical verification sections below describe prior runs only.

## Executive summary

ShopOS is an existing React 19, TypeScript, Vite, Tailwind CSS, and Supabase application. It has an initial organization/store tenancy foundation with PostgreSQL RLS and a separate platform-admin table, plus a seven-day organization trial migration. It also has a mobile-retail interface for inventory, receiving, sales, customers, reports, and finance partners.

The mobile-retail workflows are currently browser-local demonstrations, not shared SaaS business records. At baseline, inventory, receipts, sales, finance partners, shop details, and staff profile used unscoped `localStorage` keys; the 9 December remediation scoped those keys by organization (and staff profile by user), but the records remain browser-local and are not synchronized across devices. Do not treat these screens as a production billing or inventory system.

The repository does not yet implement the PRD's industry/module registry, tenant configuration, configurable navigation, or database-backed shared business engines. The existing organization/store records can remain the tenancy foundation. The first implementation risk is moving current browser-only business state to tenant- and branch-scoped, auditable server records without losing or misattributing existing local data.

## Historical remediation status (9 December 2026 working tree)

The audit above records the baseline. The following changes are implemented in the working tree and verified locally; they reduce, but do not close, the gaps listed later.

| Area | Change | Status |
|---|---|---|
| Browser workspace isolation | Shop, staff, inventory, receipts, sales, and finance-partner caches now use organization- (and staff, user-) scoped keys through `src/lib/tenantStorage.ts`; sign-out clears all `shopos-` keys; workspace switching reloads scoped state | Fixed and covered by unit tests |
| GST calculations | Single `src/features/billing/tax.ts` service with per-line rates, CGST/SGST versus IGST split, paise rounding, discounts, and tax categories; checkout, saved invoice, print view, and invoice detail use the same snapshot | Fixed and covered by unit tests |
| Invoice heading | `TAX INVOICE` is shown only when a shop GSTIN is configured; otherwise the document is a sales receipt | Verified in source |
| CSV exports | `src/lib/csv.ts` neutralizes spreadsheet formula prefixes while preserving ordinary values such as `-10 Main Road` | Fixed and covered by unit tests |
| PDF intake | Page count is bounded before rendering, canvas pixel budget is enforced, and the PDF.js loading task is destroyed in `finally` | Fixed; typecheck/build clean |
| Server-owned records | `20261210000002_business_records_and_inventory.sql` adds business settings, catalog, customers, suppliers, branch inventory, receipt/sale ledgers, and append-only stock movements with RLS and owner/admin product RPC | Schema and RLS covered by PGlite tests; product catalog read/create/update/archive and read-only branch stock balance visibility are wired, while customer access scope and operational ledger writes remain unwired |
| Auth lifecycle | Sign-out now calls `authService.signOut()`; session restore hydrates organizations and roles; the unused local onboarding/OAuth-intent flags were removed; profile hydration failures surface through the auth screen | Fixed and covered by component/database tests |

Still open: tenant-backed inventory/sales UI, customer access policy and purchase history/ledgers, supplier directory, import-result resolution/download, and hosted Supabase verification.


## Repository evidence

### Application and dependencies

- `package.json` defines React 19, TypeScript, Vite, Tailwind CSS 4, Supabase JS, Vitest, Testing Library, and PGlite.
- Existing scripts are `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`.
- No router, query cache, form framework, PWA plugin, or end-to-end browser runner is configured in `package.json`. Architecture and PRD describe these as conditional choices, not installed requirements.
- The application is organized in a small set of `components`, `features`, `config`, `data`, `lib`, and `types` paths. Avoid a broad folder migration just to match the proposed future tree.

### Authentication and tenancy

- `src/features/auth/authService.ts` wraps Supabase email/password sign-in and sign-up, password reset email/update, Google/Facebook OAuth, sign-out, session/user reads, and auth-state subscription.
- `src/components/AuthScreen.tsx` provides sign-in, sign-up, reset-link request, and recovery-link password update forms. Reset links return to the app root, where Supabase's `PASSWORD_RECOVERY` event opens the focused new-password screen; the new value must be confirmed before update.
- Email sign-up now defers profile and organization writes until Supabase returns an authenticated session, and profile-write failures propagate to the form. User creation, profile creation, and organization/first-store creation remain separate requests rather than one transaction.
- `src/App.tsx` connects auth to onboarding, organization creation, password recovery, and the mobile-shop dashboard. Session restore reads the Supabase session, hydrates the user's memberships/organizations/stores, and derives the active role. Password sign-in reloads authorized tenant context. The Dashboard sign-out callback calls `authService.signOut()` and clears tenant-scoped browser state. Hosted Supabase email template and redirect allow-list behavior remain unverified.
- `src/features/organizations/organizationService.ts` calls the atomic `create_organization_with_store` RPC and reads organizations/memberships. `src/features/stores/storeService.ts` reads active stores and creates stores.
- `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` defines profiles, organizations, organization memberships, stores, store assignments, platform admins, tenant/branch helper functions, RLS policies, grants, and the onboarding RPC. Composite foreign keys protect store assignment relationships across organizations.
- `supabase/seed.sql` contains two organizations, multiple stores, and representative owner/admin/staff/deactivated/platform-admin fixtures.
- Current built-in roles are `owner`, `admin`, `staff`, and `technician`; PRD roles such as manager/cashier and custom permissions are not implemented.

### Subscription foundation

- `supabase/migrations/20261209000001_business_trials.sql` creates an organization subscription row on organization creation and initializes a seven-day trial.
- Authenticated active members can read their organization's subscription; platform admins can update it through RLS. This is trial state only, not paid checkout, verified provider settlement, plan entitlements, renewals, or access enforcement.
- `src/features/billing/subscriptionService.ts` reads trial/subscription state for the dashboard.

### Business workflows and persistence

- `src/components/MobileShopSection.tsx` holds product inventory, stock receipts, sales, and finance partners in browser storage. The keys are now organization-scoped (`shopos-…:<organization-id>`); they remain browser caches, not authoritative records.
- `src/components/Dashboard.tsx` stores shop and staff profiles in organization-scoped keys, and the staff key also includes the user id. Staff profile fields include Aadhaar and PAN inputs; the interface warns against real values because the data remains in the browser.
- `src/App.tsx` writes the shop profile to the active organization's scoped key. The former global onboarding-complete and OAuth-intent flags were removed because nothing read them.
- Browser storage now passes through `src/lib/tenantStorage.ts`, which tolerates unavailable/corrupt storage and clears all `shopos-` keys on sign-out. These browser records are still not authoritative and must not be silently imported into a business tenant.
- Billing, reports, inventory valuation, and stock views derive from local arrays and client-side calculations. Payment status is not verified by a provider, and posted stock/sale transactions are not committed transactionally in PostgreSQL.
- `src/features/stock-intake/` parses intake drafts and OCR data. This is an intake/review UI capability, not a persisted server-side receiving ledger.

### Database and security

- Repository migrations define the foundation, trials, workspace configuration, and server-owned business-record schema. The cloud project migration state and Auth/OAuth provider settings have not been queried or verified in this audit.
- Foundation tables enable RLS and use authenticated-user helper checks for organization, branch, and platform-admin access. PGlite-based database integration coverage in `src/data/database.test.ts` applies the foundation, trial, configuration, and business-record migrations plus the seed. It covers cross-tenant reads/writes, branch-assignment denial, owner/admin product creation, business-settings updates, and append-only stock movements. Test files are evidence of intended local behavior, not proof of current cloud policy state.
- `src/config/env.ts` requires a public Supabase URL and anon key. Vite exposes only the explicit public allowlist according to the existing project configuration. Never expose a service-role key in the browser.
- There is no domain-operation audit log, authoritative stock receipt/sale/payment workflow, supplier/customer ledger, or production offline synchronization. The shared product catalog is partially wired to the UI.
- A local `.env.local` file exists. Its values were not read or copied into this document. Treat it as local configuration and keep it out of commits.

## Architecture baseline and direction

Retain the existing React/Vite/Supabase/PostgreSQL modular-monolith foundation. Reuse organizations as tenants and stores as branches. Add explicit, typed domain modules and database-backed data services incrementally. Enforce organization and branch ownership in PostgreSQL constraints and RLS; browser-selected IDs and role labels remain display context, not authorization.

Recommended dependency direction:

1. Core identity, tenant context, roles, module registry, and configuration.
2. Onboarding that persists industry and business profile/configuration.
3. Shared catalog, inventory, sales, payments, purchasing, parties, finance, and reporting engines with explicit transaction boundaries.
4. Industry workflows built on those shared contracts.
5. Integrations, offline workflows, subscription entitlements, and production operations after their policies and providers are approved.

Keep local demos separate from server-confirmed records until a migration/import design is approved. Do not delete browser state as a side effect of backend adoption.

## Material gaps and risks

| Gap | Impact | Required before |
|---|---|---|
| Browser-local business records (now tenant-scoped but still non-authoritative) | No cross-device source of truth; clearing browser data loses records | Migrating affected workflows to shared engines |
| No module registry or tenant configuration | Industry selection and navigation cannot be reliably configured | PRD Phase 2 |
| Server business-record schema exists but no receipt/sale write RPC or UI wiring | No auditable or concurrency-safe inventory/sales flow from the app | Shared-engine and grocery/grain work |
| No transactional sales/payments through the client | Client values cannot establish authoritative totals/payment state | Billing and sales work |
| Unresolved GST, costing, returns, credit, and invoice policies | Schema and calculations could encode incorrect business rules | Dependent shared engines |
| Hosted Supabase auth configuration not verified | Email template links, redirect allow-list, and live recovery behavior have not been confirmed | Staging/production release |
| Sensitive identifiers appear in local demo form | Users may store Aadhaar/PAN in shared browser storage | Replacing/removing demo profile inputs before real use |
| No domain audit history, backup/recovery objectives, or production monitoring | Operational recovery and accountability are incomplete | Production launch |

## Open decisions from the PRD

Before dependent implementation, the owner must resolve or bound: product branding; industry launch order; GST/invoice and branch variation; inventory costing; customer credit; return/refund allocation; subscription tiers, limits, payment routing, and settlement confirmation; printer/scanner support; approved offline operations and conflict policy; retention/deletion/export; backup retention and recovery objectives; hosting/integration providers; and clinic/pharmacy regulatory and consent scope.

These do not block architecture documentation or the core registry contract, but they block workflows whose schema or behavior depends on them.

## Verification limits

This audit is based on checked-in source, documentation, and the local working tree. No live Supabase project was queried. During the 9 December 2026 remediation pass, `tsc -b`, the full Vitest suite, the production Vite build, and `oxlint` were executed locally after the changes; results are recorded in `docs/remediation-checklist.md`. These checks do not verify hosted RLS, Auth provider settings, or production behavior.
