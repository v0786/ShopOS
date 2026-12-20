# ShopOS Change Log

## 2026-12-20 — Phase 4: auditable expense voids

### Scope
- Add an additive PostgreSQL migration that marks expenses as `posted` or `voided`.
- Record who voided an expense, when it was voided, and the reason.
- Add an owner/admin-only `void_expense` RPC with tenant, branch, entitlement, and already-voided checks.
- Keep the legacy `delete_expense` RPC name for older clients, but route it through the void workflow so it no longer hard-deletes financial history.
- Update ShopOS expense reporting to exclude voided expenses from totals and replace the destructive Remove action with a reason-required Void action.
- Extend the PGlite migration harness and add authorization, retention, repeated-void, and legacy-client regression coverage.

### Files changed
- `supabase/migrations/20261220000001_phase4_expense_void_audit.sql`
- `src/data/database.test.ts`
- `src/types/database.ts`
- `src/features/billing/salesService.ts`
- `src/components/MobileShopSection.tsx`

### Verification
- Tests were authored/updated but have not yet been executed in this environment.
- No production Supabase migration was applied.
- No production deployment or merge to `main` was performed.

### Remaining Phase 4 work
- Receipt idempotency and retry lifecycle hardening.
- Sale return idempotency, refund liability, and payment allocation.
- Payment settlement/confirmation boundaries.
- Inventory costing and valuation.
- Purchasing/supplier ledger, branch transfers, and reconciliation/reporting.
- Full database migration suite, typecheck, lint, build, and independent review.


## 2026-12-20 — Approved full ShopOS feature expansion

### Scope
- Record the approved Vasy-benchmarked expansion into a complete modular business operating system.
- Define requirements for POS, inventory, procurement, accounting, CRM, multi-branch operations, reporting, AI operator, offline/device workflows, India-first integrations, and industry modules.
- Establish dependencies, phase exit criteria, security rules, and truthful implementation status vocabulary.
- Correct an expense audit type placement issue: void metadata belongs to ExpenseRecord, not StoreAssignment.

### Files changed
- `docs/vasy-feature-expansion.md`
- `src/types/database.ts`

### Verification
- Repository files were inspected through GitHub.
- Type placement was corrected by source inspection; TypeScript checks were not executable through the connected GitHub repository interface.
- No production database migration, deployment, or merge to main was performed.


## 2026-12-20 — Phase 4: idempotent sale returns and refund liabilities

### Scope
- Add return headers and line records with sale-line-level quantity accounting and database-generated canonical request hashes.
- Make return retries idempotent and reject idempotency-key payload changes.
- Calculate proportional refund liability from the original sale-line taxable value and tax amount, including exact residual allocation on the final partial return.
- Restore inventory and write stock movements against the unique return record rather than the original sale ID.
- Bind sold IMEI/serial units to their exact sale line and require that relationship when returning tracked products.
- Add pending refund payment records and owner/admin-only confirmation; update return and sale refund status only after confirmation.
- Fail closed on the legacy sale-return RPC so older clients cannot create untracked returns.
- Update the invoice UI for partial quantities, remaining returnable quantities, tracked-unit selection, and pending-liability messaging.
- Add PGlite regression coverage for idempotency, payload mismatch, over-return, unit linkage, refund pending/partial/paid states, and authorization.

### Files changed
- `supabase/migrations/20261220000002_phase4_sale_returns_and_refunds.sql`
- `supabase/migrations/20261220000003_phase4_sale_line_unit_linkage.sql`
- `src/features/billing/salesService.ts`
- `src/components/MobileShopSection.tsx`
- `src/types/database.ts`
- `src/data/database.test.ts`
- `docs/AUDIT.md`
- `docs/implementation-plan.md`

### Verification
- Source and migration order were inspected through GitHub.
- PGlite migration/test coverage was updated but has not yet been executed in this environment.
- Typecheck, lint, and production build have not yet been executed.
- No production Supabase migration, production deployment, or merge to `main` was performed.

### Remaining Phase 4 work
- Validate and run the complete database migration suite and repair any SQL/test failures.
- Pending refund payment recording, confirmation, and return history are now wired into the invoice screen. Remaining work is broader payment reconciliation and audit reporting.
- Harden receipt idempotency, POS payment verification/settlement, inventory valuation, purchasing/supplier ledger, transfers, and accounting.


### Follow-up implementation notes
- Added invoice-screen return/refund history, pending refund recording, and owner/admin confirmation controls.
- Return quantity fields now start at zero to prevent accidental full returns; tracked unit choices must be explicitly selected.
- Return idempotency keys remain stable for an unchanged retry and rotate when request details change.
- CI was configured to trigger on stacked feature PRs and run the focused sale-return/refund database regression. The first run failed before any job step executed; logs were unavailable, so no test result is claimed.


### Refund lifecycle hardening
- Added reason-required voiding for pending refund payment records; voided allocations no longer reserve the refund liability.
- Added owner/admin authorization and audit fields for voided payments.
- Added regression coverage for denied staff void attempts and persisted void reason.
- Added explicit zero-value return state (`not_required`) and rejects refund amounts with fractional precision beyond paise.
- Existing workspace loading now tolerates a staged rollout where the new return tables have not yet been installed; return actions remain unavailable until the migration is applied.


### Final Phase 4 return-workflow review
- Added composite foreign-key enforcement so a tracked IMEI/serial unit cannot be linked to a sale line from a different sale, organization or branch.
- Added an index for querying sold units by sale line.
- Service history queries now include the complete actor/confirmation/void audit fields and tolerate missing return tables during staged rollout.
- Vercel preview build on commit `d4c7780` completed successfully, including `tsc -b && vite build`.
- GitHub Actions still could not execute: the latest job was created and immediately failed with `runner_id=0`, empty runner name and zero steps. No database test result is claimed.
