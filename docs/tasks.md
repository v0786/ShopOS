# UBOS task board

The phase order and exit criteria come from [PRD.md](PRD.md), Section 17. Current repository status is tracked in [implementation-plan.md](implementation-plan.md). This board distinguishes local code from hosted or production behavior.

## Current state (16 December 2026)

- [x] Phase 1 repository audit and architecture baseline (repository-only).
- [x] Phase 2 universal core registry, tenant configuration, navigation adapters, and dashboard widget configuration (local; hosted migration unverified).
- [x] Phase 3 onboarding, business profile, branch setup, module configuration, trials, and private logo flow (local; hosted Auth, migration, and Storage behavior unverified).
- [ ] Complete Phase 4 review and release criteria. Product catalog, branch inventory, stock receipts/adjustments, supplier directory, sales, returns, customers, expenses, and operational reports have PostgreSQL-backed code paths, but payment/refund, idempotency, concurrency, and history requirements remain incomplete.
- [x] Apply migration `20261215000004_phase4_customers_expenses_and_settings.sql` in the PGlite test bootstrap and add focused tests for customer branch scope, tax-mode permissions, and expense branch/role behavior. Broader hardened receipt/sale and supplier-entitlement coverage remains open.
- [x] Serialize same-item inventory adjustments with an additive transaction lock, including the missing-row case. PGlite exercises the lock path and existing adjustment permissions/movements; a true simultaneous-session race still needs a database integration environment.
- [ ] Add focused UI/service tests for the Phase 4 workflows; no browser E2E runner is configured.
- [ ] Resolve Phase 4 business rules: POS payment settlement, return/refund allocation, inventory costing, customer credit, invoice/tax branch policy, and expense correction/history.
- [ ] Fix remaining transactional risks: server-verified stock receipt retry payloads, repeat-safe returns, and expense reversal/audit history. New sale requests use a canonical server SHA-256 and advisory lock; legacy sale retries fail closed pending reconciliation. Same-item adjustment calls use a transaction advisory lock, but simultaneous-session behavior still needs database integration verification.
- [x] Preserve tenant isolation on organization/branch changes. A stale-data render risk was fixed locally by keying `Dashboard` to the active organization and `MobileShopSection` to the organization and branch.
- [ ] Reconcile local and server-backed shop settings; do not imply local profile or finance-partner data is authoritative.
- [ ] Verify current migration/auth/provider state in a staging Supabase project before release.
- [ ] Implement Phase 5 grocery/grain only after shared-engine gates and unit precision/conversion/rounding rules are approved.
- [ ] Implement Phase 6 mobile-shop warranty/repair and salon workflows; keep existing mobile-retail behavior working.
- [ ] Define regulated scope and access/retention requirements before Phase 7 clinic or pharmacy workflows; then add restaurant, clothing, gym, electronics, and repair-centre modules in approved order.
- [ ] Implement approved offline workflows, POS payment confirmation, integrations, reconciled analytics, audit retention, backup/recovery, and monitoring in Phase 8.
- [ ] Establish CI, migration validation, release checks, and deployment configuration; no CI workflow, hosting manifest, or E2E runner is present in the repository. GitHub Pages publishes `main` from the repository root at `https://v0786.github.io/ShopOS/`. The Vercel Git integration completed a successful PR preview for this branch; the preview URL/configuration and Vercel production target are not verified.

## Current verification note

On 16 December 2026, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm audit --audit-level=low` completed; lint reported existing React effect/purity warnings, and the build reported a 662.63 kB main-bundle warning. Audit found zero vulnerabilities after updating the development-only `undici` lockfile entry. Test mode supplies safe placeholder Supabase values so tests do not depend on local credentials. `npm run test -- --exclude src/data/database.test.ts --maxWorkers=2` passed 57 tests across 14 files; isolated `ShopOnboarding.test.tsx` passed. Focused database coverage (`adjust_store_inventory`, Phase 4 customer/tax/expense policies, and `create_sale`) passed 5 tests (48 skipped), including sale hash tampering/address mismatch, price-change replay, stock/payment non-duplication, and legacy-row preservation/fail-closed behavior. The independent review approved with a non-blocking limitation: PGlite does not verify simultaneous same-key requests. A full database-suite attempt stalled after more than three minutes and was interrupted, so it is not recorded as passed. No hosted Supabase or Vercel operation has been performed.

## Team ownership

- **Orchestration:** phase scope, contracts, handoffs, and release gates.
- **Frontend:** `src/App.tsx`, `src/components/`, navigation, and typed service integration.
- **Backend:** `supabase/migrations/`, `supabase/functions/`, feature data services, RLS, and transactions.
- **QA:** `src/data/database.test.ts`, component/service coverage, security-denial cases, and check evidence.

## Approval boundaries

Phase 4 is current. Do not move to Phase 5 until Phase 4 exits and the owner approves the phase gate. Do not deploy a frontend version that requires hosted migrations until the target database is verified and migrations are applied through the reviewed release process.
