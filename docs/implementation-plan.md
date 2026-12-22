# UDBHAV ShopOS — Clean Rebuild Roadmap

**Branch:** `rebuild/clean-foundation`  
**Status:** Phase 0 — repository reset and documentation baseline

## Rebuild strategy

Rebuild from a clean application foundation without throwing away useful database work. The old frontend source, package manifests, and old Edge Function implementation have been removed from this branch. All 30 Supabase migrations, Supabase configuration, seed data, and Git history remain preserved.

Do not start all modules at once. Deliver one verified vertical slice at a time.

## Phase 0 — Safe reset and project baseline
- [x] Create isolated rebuild branch from main.
- [x] Remove old application source and runtime manifests from rebuild branch.
- [x] Preserve all historical Supabase migrations.
- [x] Preserve Supabase config and seed file.
- [ ] Replace all core project documentation.
- [ ] Verify the branch tree and migration inventory.
- **Gate:** documentation is internally consistent and main remains untouched.

## Phase 1 — Database and product discovery

The pre-reset `main` documentation has now been reviewed and summarized in [the historical implementation reference](legacy/MAIN_BRANCH_REUSE_REFERENCE.md). Use it to guide discovery, but verify all capabilities directly against the preserved SQL migrations. Do not inherit old application-completion claims or commercial decisions as current approvals.
- [ ] Inventory every existing table, view, enum, function, trigger, policy, grant, and extension.
- [ ] Map the 30 migrations and their dependencies/order.
- [ ] Identify existing tenant, branch, membership, role, catalog, inventory, sales, payment, and industry entities.
- [ ] Audit tenant/branch isolation and privileged function exposure.
- [ ] Compare the current schema with the PRD and new domain boundaries.
- [ ] Produce a reuse matrix: reuse, adapt through a new migration, replace only in a new environment, or reject.
- [ ] Confirm hosted schema state only through read-only access and explicit authorization.
- **Gate:** schema inventory and reuse plan reviewed; no hosted writes.

## Phase 2 — Foundation technology and application shell
- [ ] Select exact runtime/framework/library versions based on compatibility and project constraints.
- [ ] Restore package manifest, lockfile, lint, typecheck, test, and build scripts.
- [ ] Create minimal runnable app and CI.
- [ ] Implement UDBHAV design tokens, responsive shell, navigation, route handling, and error boundaries.
- [ ] Establish environment validation and safe Supabase client setup.
- [ ] Add automated smoke tests.
- **Gate:** clean install, tests, typecheck, lint, and production build pass.

## Phase 3 — Identity, tenancy, and permissions
- [ ] Authentication and session lifecycle.
- [ ] Business workspace selection and membership.
- [ ] Branch selection and assignment.
- [ ] Backend-enforced roles and permissions.
- [ ] Tenant/branch isolation tests.
- **Gate:** a user cannot access another tenant or unassigned branch by changing client state or API inputs.

## Phase 4 — Universal business engines
Build and verify in dependency order:
1. Catalog, categories, variants, units, and pricing
2. Suppliers and purchasing
3. Inventory ledger, adjustments, and transfers
4. Customers and customer ledger
5. Sales, invoices, taxes, returns, and exchanges
6. Payments, allocations, refunds, and reconciliation
7. Expenses, cash operations, and reporting
- [ ] Reuse compatible existing database structures; add forward migrations only where necessary.
- [ ] Add transactional RPC/service contracts and idempotency.
- **Gate:** core retail lifecycle reconciles across sales, payments, returns, and stock.

## Phase 5 — First industry vertical: mobile/electronics retail
- [ ] IMEI/serial capture and uniqueness.
- [ ] Device and accessory catalog.
- [ ] Warranty and service history.
- [ ] Purchase, stock intake, sale, return, and repair intake.
- [ ] Branch-aware stock and reporting.
- **Gate:** complete end-to-end mobile-shop journey with authorization and regression tests.

## Phase 6 — Grocery and general retail
- [ ] Fractional units and weighing.
- [ ] Barcode workflows.
- [ ] Batch and expiry/FEFO.
- [ ] Supplier purchase and receiving.
- [ ] Retail/wholesale price tiers.
- **Gate:** complete purchase-to-sale-to-return lifecycle with inventory reconciliation.

## Phase 7 — Additional industry modules
- [ ] Restaurant/cafe: tables, orders, tickets, kitchen display, recipes.
- [ ] Salon/spa: services, appointments, staff, packages.
- [ ] Clinic: patient, appointment, visit, prescription with strict access review.
- [ ] Clothing: variants, exchange, stock.
- [ ] Gym: membership and attendance.
- [ ] Repair/service: job cards and parts.
- [ ] Pharmacy: only after regulated workflow review.
- **Gate:** each vertical independently accepted; no incomplete module is shown as production-ready.

## Phase 8 — Integrations and operational readiness
- [ ] Payment provider adapter and webhook verification.
- [ ] WhatsApp/notifications with consent and opt-out.
- [ ] Receipt/label printing.
- [ ] Import/export and backup/recovery procedures.
- [ ] Monitoring, audit review, and incident runbooks.
- [ ] Offline workflows only where synchronization behavior is proven.
- **Gate:** security, recovery, and operational readiness review.

## Phase 9 — Release hardening
- [ ] End-to-end regression suite.
- [ ] Performance and accessibility review.
- [ ] Tenant isolation and authorization review.
- [ ] Backup restore rehearsal.
- [ ] Deployment and rollback rehearsal.
- [ ] Documentation and support runbooks.
- **Gate:** explicit release approval.

## Execution rules

- One active phase at a time.
- The orchestrator creates small tasks and assigns bounded implementation work.
- Subagents do not plan or redesign; they execute and return evidence.
- Do not skip gates to appear faster.
- No hosted database changes or destructive operations without explicit approval.
- At each gate, report what passed, what failed, what remains, and ask whether to continue.
