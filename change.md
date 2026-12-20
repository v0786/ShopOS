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
