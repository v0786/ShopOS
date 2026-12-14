# ShopOS engineering remediation checklist

**Status:** In progress
**Scope:** Production-readiness remediation requested 9 December 2026
**Baseline:** Existing React/TypeScript/Vite, Supabase Auth, PostgreSQL/RLS, and current uncommitted Phase 2 work.

This checklist tracks the user-authorized remediation across workstreams. “Done” requires implementation evidence and relevant verification; repository or cloud deployment is not implied.

## Phase 0 — repository discovery

- [x] Inventory tracked and untracked source, docs, tests, migrations, configuration, and dependencies.
- [x] Inspect current working-tree changes before editing; preserve existing Phase 2 changes.
- [x] Read PRD, architecture, rules, audit, implementation plan, context, memory, guide, and current package scripts.
- [x] Identify unresolved business-rule conflict: tax-inclusive versus tax-exclusive product pricing.
- [x] Reconcile stale documentation after remediation status is verified (`docs/AUDIT.md`, `docs/implementation-plan.md`, this file).

## P0 — tenant isolation and authentication

- [ ] Replace global demo persistence with organization/branch-owned records and RLS-backed services.
  - **Partial:** server tables, RLS, and a product-creation RPC exist in `20261210000002_business_records_and_inventory.sql`; the UI still uses browser caches.
- [x] Ensure organization/branch switching reloads and clears prior scoped UI state.
  - Keys are organization-scoped (`src/lib/tenantStorage.ts`); `Dashboard` reloads profiles when the organization or user changes; `MobileShopSection` resets hydration before reading the new tenant key.
- [x] Add database coverage for cross-tenant and unassigned-branch access.
  - `src/data/database.test.ts` covers cross-tenant reads/writes, unassigned-store denial, deactivated members, and owner/admin branch access.
- [ ] Make signup confirmation-aware, resumable, and safe against duplicate organizations.
  - **Partial:** confirmation-pending state and atomic org/first-store RPC exist; duplicate slug protection comes from the unique constraint; no resumable onboarding draft.
- [ ] Add password recovery, auth-state/session restoration, and explicit pending-confirmation/error states.
  - **Partial:** session restore hydrates tenant context and sign-out invalidates the Supabase session; password recovery is not implemented.
- [ ] Make profile initialization retryable and surface failure.
  - **Partial:** profile-write failures propagate to the auth form; there is no dedicated retry action.
- [ ] Harden membership role changes and organization-creation RPC authorization/idempotency.
  - **Partial:** RLS/RPC authorization is tested; organization creation is not idempotent beyond the unique slug.

## P0 — tax, invoice, and stock-intake correctness

- [x] Implement a single typed tax calculation service with item-specific rates, tax categories, discounts, splits, and explicit rounding.
  - `src/features/billing/tax.ts`, covered by `tax.test.ts`.
- [x] Keep sale/invoice tax snapshots consistent across checkout, detail, print, report, and export.
  - Checkout stores per-line taxable/tax values and the rate breakup; the detail/print view reuses the snapshot; reports and exports sum the stored invoice totals.
- [x] Suppress “TAX INVOICE” until required business and transaction fields and approved tax configuration are present.
  - The heading is `TAX INVOICE` only when the shop GSTIN is configured; checkout blocks incomplete GST details. Product price basis remains an open decision.
- [ ] Preserve every Tally source row; reject inconsistent supplier/invoice/date values and blocking import errors.
  - **Partial:** row-level supplier/invoice/date conflicts and missing identifiers are blocking errors; `stock_receipts.original_source_rows` exists, but the mapping UI does not yet persist every source row.
- [ ] Add complete import-result validation, resolution UI, downloadable error report, and duplicate protection.
  - **Partial:** validation and duplicate invoice/IMEI/serial checks exist; there is no downloadable error report or resolution workflow.
- [ ] Ensure stock receipt and stock movements commit atomically on the trusted database boundary.
  - **Partial:** schema and append-only movement trigger exist; receipt/sale write RPCs are not implemented.

## P1 — catalog and inventory

- [ ] Add organization-scoped product CRUD, search/filter, SKU/barcode, unit, price/cost, tax attributes, and reorder settings.
  - **Partial:** schema and `create_product` RPC exist with organization-scoped RLS; the UI is not wired.
- [ ] Add branch inventory, adjustments, receipts, movements, low-stock state, and transaction-safe stock updates.
  - **Partial:** `store_inventory`, `stock_receipts`, `inventory_units`, and append-only `stock_movements` exist with branch RLS; no UI or adjustment RPC.
- [ ] Add product import/export with validation; prevent spreadsheet formula injection.
  - **Partial:** safe CSV serialization is implemented and tested; product import/export is not.
- [ ] Guide new organizations through business profile, branch, catalog, initial inventory, tax setup, and first sale.
  - **Partial:** account, organization, first branch, and trial creation exist; catalog/tax/first-sale onboarding does not.

## P1 — persistence, exports, files, and errors

- [x] Add safe CSV serialization for untrusted cell values and test formula-prefixed inputs.
  - `src/lib/csv.ts` and `src/lib/csv.test.ts`.
- [x] Bound PDF page count and render dimensions before canvas allocation; release resources and support cancellation.
  - Page count and canvas pixel budget are enforced and PDF.js is destroyed in `finally`; there is no explicit user-facing cancel control.
- [x] Make remaining local cache reads/writes versioned, scoped, recoverable, and non-authoritative.
  - Versioned keys, organization/user scoping, corrupt-data fallback, and sign-out clearing are in place and documented as non-authoritative.
- [ ] Add typed error handling and visible retry/error states; never swallow critical persistence/auth errors.
  - **Partial:** workspace configuration and auth errors surface with retry; some feature-level catches still fall back silently.

## P2 — module registry and quality gates

- [ ] Complete registry metadata for capabilities, configuration needs, lifecycle, permissions, and dependencies.
  - **Partial:** lifecycle, permissions, dependencies, and configuration revisions exist; capability/configuration-needs metadata is missing.
- [ ] Derive navigation from registry entries and active permissions without a second fixed module list.
  - **Partial:** enabled modules/widgets filter the existing fixed navigation; there is no route adapter.
- [ ] Add focused unit, database/RLS, component, and critical user-flow coverage.
  - **Partial:** tax, CSV, tenant storage, auth UI, dashboard, app shell, workspace configuration, and database/RLS tests exist; critical server-backed sale/receipt flows cannot be tested until implemented.
- [x] Run typecheck, lint, full tests, and production build; record exact results.
  - See “Verification evidence” below. Note: `npm run <script>` failed in this environment with `Permission denied` on `node_modules/.bin` shims, so the underlying binaries were invoked with `node`.
- [x] Review security-sensitive diffs and migration compatibility.
  - Reviewed scoped storage, sign-out clearing, GST snapshot consistency, RLS policies, grants, append-only stock movements, and new migration coverage.
- [x] Update README, PRD, architecture, audit, database/security docs, implementation plan, context, memory, and guide to match verified behavior.
  - Updated `docs/AUDIT.md`, `docs/implementation-plan.md`, `docs/tasks.md`, and this checklist. PRD/architecture were left unchanged because no phase contract changed.

## Verification evidence

| Check | Command | Result |
|---|---|---|
| TypeScript | `node node_modules/typescript/bin/tsc -b --pretty` | Passed, 0 errors |
| Lint | `node node_modules/oxlint/bin/oxlint` | Exited 0; React effect/purity warnings remain |
| Tests | `node node_modules/vitest/vitest.mjs run` | 60 passed (10 files) |
| Build | `node node_modules/vite/bin/vite.js build` | Passed; existing >500 kB chunk warning |

## External verification / release limits

- [ ] Verify hosted Supabase Auth settings and migration state in a non-production/staging project.
- [ ] Apply reviewed migrations to staging and verify RLS through Supabase roles.
- [ ] Do not deploy to production or use production customer data as part of this remediation.

## Open decisions

- Product price basis: tax-inclusive, tax-exclusive, or configurable per product (awaiting owner answer).
- Discount authority, invoice numbering scope, branch-specific invoice/tax settings, and approved return/refund behavior remain unresolved in the PRD.
- Hosting/provider and production deployment remain outside this code change.
