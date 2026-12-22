# Database Assets and Migration Reuse Plan

**Status:** Historical schema preserved; audit required before reuse  
**Database:** Supabase PostgreSQL

## 1. Preservation decision

All existing files under `supabase/migrations/` are intentionally preserved unchanged on the clean-rebuild branch. The repository also retains `supabase/config.toml` and `supabase/seed.sql`.

These files are historical implementation assets. Their presence does not prove that every migration has been applied to the hosted project, that the hosted schema matches the repository, or that the migrations can safely be replayed in a new environment.

**Never reset the hosted database or replay this migration chain without an explicit approval and a verified backup/recovery plan.**

## 2. Reuse inventory

The preserved migration chain covers these broad areas:
- Initial foundation and multi-tenancy
- Business trials and onboarding
- Universal core configuration and business records
- SaaS plans, workspace accounts, subscriptions, checkout, refunds, and billing lifecycle
- Inventory, sales, customers, expenses, and settings RPCs
- Auditable expense voids, sale-return idempotency, payment reconciliation, weighted-average costing
- Branch stock transfers and fractional inventory
- Industry workspaces, fractional sales, returns, payment allocations, and prescriptions
- Grocery batches/FEFO and supplier purchase orders/price tiers
- Restaurant reservations and kitchen stations/tickets
- Shared sale/refund ledger

The migration directory contains 30 SQL migration files. Preserve their original filenames and contents.

## 3. Required audit before reuse

For every migration, record:
1. Filename, timestamp, purpose, tables, columns, indexes, constraints, functions, triggers, policies, and grants.
2. Dependencies on earlier migrations and external extensions.
3. Whether the operation is additive, destructive, repeatable, or environment-specific.
4. RLS enabled state and policy coverage for every tenant-owned table.
5. Whether functions use safe search paths and appropriate invoker/definer privileges.
6. Whether grants expose privileged functions or tables.
7. Whether tenant/branch references are enforced by constraints.
8. Whether rollback is possible and what recovery would require.
9. Whether the migration is present in the hosted migration history, if read-only access is explicitly authorized.
10. Reuse decision: keep as-is, adapt through a new migration, replace only in a new database, or reject.

## 4. Migration rules

- Never edit an already-applied migration to change live database history.
- Make approved schema changes through new forward migrations.
- Do not renumber or casually reorder historical migrations.
- Do not assume a migration is idempotent because it uses `IF NOT EXISTS`.
- Do not run `db reset`, `DROP`, `TRUNCATE`, destructive renames, or hosted `db push` without explicit approval.
- Never put production credentials in the repository.
- Use a disposable local database for experiments.
- Record schema compatibility and data backfill plans before adopting old structures into new application services.

## 5. Reconciliation strategy

The new application model must be mapped to the actual preserved schema before new tables are designed. Produce:
- Current schema inventory
- Entity relationship map
- Existing table/function/policy catalogue
- Feature-to-schema mapping
- Gaps and conflicting models
- Migration reuse matrix
- Proposed additive migration plan

Do not build a duplicate table or engine until the old schema has been checked for an equivalent capability.

## 6. Seed data

Treat `supabase/seed.sql` as historical seed material. Review it for hard-coded IDs, real business data, unsafe permissions, and assumptions about schema state before execution. Never execute it against production as part of the rebuild.


## 7. Historical main-branch implementation findings

A documentation review of the 22 December 2026 `main` snapshot identified existing schema and domain work that may be reusable: tenant/branch RLS and onboarding, module registry/configuration, product/catalogue, inventory and movement ledgers, sales/returns/payments, supplier purchasing, weighted-average costing, Grocery batch/FEFO, Restaurant KDS/reservations/recipes, Clinic patient/appointment/prescription slices, and SaaS subscription/Razorpay foundations.

These findings are documented in [Main Branch Historical Implementation Reference](legacy/MAIN_BRANCH_REUSE_REFERENCE.md). Treat them as audit leads only. The old application source was removed from this branch; old implementation statuses and local test results are not current verification. Inspect every preserved migration before reusing an object. Do not assume hosted Supabase has applied the migrations.
