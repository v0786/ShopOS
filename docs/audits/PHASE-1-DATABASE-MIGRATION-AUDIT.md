# Phase 1 — Database Migration Audit

**Branch:** `rebuild/clean-foundation`  
**Audited revision:** `0bcd877e89e45bb3ab4cbf20294fabce0f0f4fc2`  
**Audit date:** 2026-12-22  
**Scope:** Static, source-only review of all 30 SQL migration files and the current repository reuse documentation.  
**Database access:** None. No hosted database was queried or modified.  
**Code changes:** None. This commit adds only this audit report.

## Executive result

The migration set contains a substantial existing ShopOS foundation: organizations and memberships, branches, product/customer/supplier records, inventory movements, sales, returns, payment allocation and reconciliation, subscription billing, purchase orders, grocery batches/FEFO, restaurant operations, and clinic workflows.

**Do not treat the migration set as clean-build ready yet.** Static inspection found three migrations with malformed PL/pgSQL dollar-quote delimiters. These are migration blockers for a fresh sequential application. The review also found four public-schema tables without explicit RLS enablement, a migration that replaces Supabase's built-in `auth.uid()`, and a broad set of `SECURITY DEFINER` functions that need a dedicated privilege/search-path review.

This is a source audit only. No migration was executed, and the actual state of any hosted database is unknown.

## 1. Confirmed migration blockers

The following function bodies use `AS $` and close with `$;`. PostgreSQL dollar-quoted function bodies require a valid matching delimiter such as `$$ ... $$;` or `$tag$ ... $tag$;`.

| Migration | Lines | Finding | Required correction |
|---|---:|---|---|
| `20261220000004_weighted_average_inventory_costing.sql` | 134, 148 | `snapshot_sale_line_cost()` opens and closes with a single dollar sign | Use a matching valid delimiter, e.g. `AS $$` and `$$;` |
| `20261221000002_fractional_inventory_and_transfers.sql` | 63, 127 | Replaced `apply_weighted_average_receipt_cost()` has the same malformed delimiter | Use a matching valid delimiter |
| `20261221000006_vertical_shared_engine_wiring.sql` | 66, 94 | `can_access_workspace_application()` has the same malformed delimiter | Use a matching valid delimiter |

**Impact:** A clean sequential migration run is expected to stop when it reaches the first malformed migration. Later migrations cannot repair a migration that already failed. Whether any environment has separately applied or recorded these migrations is not known.

**Next action:** Correct the delimiters in a dedicated migration-fix commit, then run the complete migration chain against a disposable local PostgreSQL/Supabase database before treating the schema as usable.

## 2. Tables without explicit RLS enablement

The following tables are created in the exposed `public` schema but have no `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` in the migration set:

| Table | Created in | Current access posture found in source | Audit action |
|---|---|---|---|
| `sale_return_requests` | `20261220000002_sale_return_idempotency.sql` | All table privileges revoked from PUBLIC, anon and authenticated; used by a privileged RPC | Enable RLS and retain least-privilege grants |
| `inventory_cost_receipts` | `20261220000004_weighted_average_inventory_costing.sql` | All table privileges revoked from PUBLIC, anon and authenticated; used by trigger logic | Enable RLS and retain least-privilege grants |
| `measurement_units` | `20261221000002_fractional_inventory_and_transfers.sql` | Authenticated receives SELECT; no RLS policy | Enable RLS and add an explicit read-only policy for the intended audience |
| `stock_batch_transfer_allocations` | `20261221000007_grocery_batches_fefo.sql` | All table privileges revoked from PUBLIC, anon and authenticated; used by privileged stock-transfer logic | Enable RLS and retain least-privilege grants |

The first, second and fourth tables are not directly exposed to client roles according to their explicit revokes. That reduces direct API exposure, but it does not replace explicit RLS protection. `measurement_units` is the clearest gap because authenticated users are granted SELECT without an RLS policy.

Supabase's current guidance is to enable RLS for every table in an exposed schema, set grants deliberately, define policies per operation, and test both allowed and denied access paths: https://supabase.com/docs/guides/database/postgres/row-level-security

## 3. Supabase Auth ownership concern

In `20261013000001_phase1_foundation_and_multitenancy.sql` lines 8–20, the migration:

- creates the `auth` schema if missing;
- defines/replaces `auth.uid()`;
- creates `auth.users` if missing for standalone test environments.

Supabase already owns and supplies `auth.uid()` and `auth.users`. Replacing a platform-owned function in a production migration is not a safe compatibility strategy, even if the replacement intends to mimic the local JWT-claim behavior.

**Recommended change:** Keep Supabase Auth objects untouched in production migrations. Move any standalone-test compatibility shim into an isolated test bootstrap/fixture that is never applied to a hosted Supabase project. Validate the local test strategy before changing this migration.

## 4. SECURITY DEFINER review required

The migrations define many privileged functions using `SECURITY DEFINER`. The inspected definitions generally pin `search_path` to `public` and frequently schema-qualify table references. This is better than leaving the path uncontrolled, but it is not the strongest current Supabase pattern.

**Required review for every SECURITY DEFINER function:**

1. Prefer `SET search_path = ''`.
2. Schema-qualify every application object reference.
3. Revoke EXECUTE from PUBLIC and anon unless explicitly needed.
4. Grant EXECUTE only to the required role.
5. Confirm the function independently validates the authenticated user, organization, branch, role, subscription entitlement and request ownership.
6. Verify no user-controlled identifier or dynamic SQL can redirect privileged access.
7. Add positive and negative authorization tests.

Supabase specifically recommends an empty search path with schema-qualified references for SECURITY DEFINER functions: https://supabase.com/docs/guides/database/postgres/row-level-security

This audit has not yet performed a complete function-by-function privilege and business-rule proof. Do not interpret this section as a claim that every such function is exploitable.

## 5. Test coverage gap

The repository tree contains no `supabase/tests/` SQL/pgTAP suite at this revision. No database migration test run was performed.

Before accepting the database foundation, add tests for:

- tenant A cannot read or mutate tenant B data;
- branch-assigned staff cannot access unassigned branches;
- role boundaries for owner, admin, staff and technician;
- anon cannot access private operational or billing tables;
- authenticated users cannot directly mutate append-only ledgers;
- duplicate idempotency keys do not repeat sales, returns, payments, receipts or transfers;
- payment allocations, refunds and inventory quantities reconcile;
- fractional quantity precision is enforced;
- expired/non-sellable batches cannot be sold;
- purchase order, restaurant kitchen and clinic records obey tenant/branch boundaries.

For each RLS-protected table, test allowed and denied SELECT, INSERT, UPDATE and DELETE behavior, including member and non-member cases where applicable.

## 6. Reuse-document status

The branch contains `docs/OPEN_SOURCE_REUSE_CATALOG.md` and `docs/legacy/MAIN_BRANCH_REUSE_REFERENCE.md`.

The catalog describes itself as a **candidate research backlog** and explicitly says that no external repository has yet been approved or integrated. It contains a prioritized shortlist, but priority is not approval.

No separate approved-repository selection document was found in the current branch tree. Do not import or wire any candidate repository yet. First obtain/locate the intended selection document, then evaluate each candidate's license, maintenance, dependency health, architecture, security model and compatibility in isolation.

## 7. Positive architecture observations

The existing migrations already contain useful patterns worth preserving and validating:

- organization-scoped composite foreign keys for branch-owned records;
- idempotency keys and request hashes for financial/inventory operations;
- immutable stock-movement and refund ledgers;
- weighted-average costing snapshots;
- fractional quantities and unit precision;
- branch-to-branch stock transfer records;
- grocery batch and FEFO allocation logic;
- shared product/customer records linked to restaurant and clinic modules;
- explicit RPC boundaries for several high-impact writes.

These are valuable foundations, not proof that all edge cases or invariants are correct.

## 8. Recommended execution order

1. Fix the three malformed dollar-quote delimiters.
2. Move the Auth compatibility shim out of production migrations.
3. Enable RLS on the four identified tables and define the intended grants/policies.
4. Audit every SECURITY DEFINER function and its EXECUTE privileges.
5. Add pgTAP tests for tenant isolation, branch access and financial/inventory invariants.
6. Run the entire migration chain on a disposable local database.
7. Only after the database baseline passes, finalize the shared-engine contracts and evaluate selected open-source repositories.
8. Import only approved code behind ShopOS-owned contracts and UI/UX.

## Audit limitations

- Static review only; no PostgreSQL parser, local database, Supabase CLI, pgTAP or hosted project was run.
- No production database state, migration history table, grants, deployed functions or live RLS policies were inspected.
- The dollar-quote findings are direct source-level syntax defects; other SQL/runtime defects may still exist.
- The reuse catalog was inspected as repository documentation; upstream repositories have not yet been individually audited.
