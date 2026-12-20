# ShopOS Completion Roadmap

## Objective

Deliver ShopOS as a complete, tenant-safe, multi-store business operating system. A feature is complete only when its database model, RLS policies, transactional service, user workflow, tests, documentation, and deployment verification are complete. A screen backed only by local/browser state is not a production workflow.

## Delivery rules

- Work on `main` only; make small, reviewable commits.
- Preserve existing working flows and migrations. Never rewrite migration history.
- Backend/database transaction first, then service contract, then UI.
- No production migration, destructive data operation, paid service, or recurring-cost activation without explicit approval.
- Never mark a feature complete from code presence alone. Require tests and a verified end-to-end workflow.
- Keep tenant isolation enforced by PostgreSQL RLS; client-side organization filters are defense in depth only.
- Use integer minor currency units or the established precise numeric strategy; never use floating-point arithmetic for financial totals.
- Every mutation that can be retried must have idempotency protection.
- Maintain backward compatibility or provide a safe migration path.

## Workstreams and acceptance criteria

### 1. Platform foundation
- Audit all tables, migrations, RLS policies, RPCs, services and browser/local persistence.
- Create a single source of truth for active organization, branch and permissions.
- Verify every tenant-owned table has RLS enabled and correct SELECT/INSERT/UPDATE/DELETE policies.
- Add automated cross-tenant isolation tests for each critical entity.
- Standardize typed service errors, pagination, validation and audit metadata.

**Exit criteria:** no critical business mutation depends on browser storage; tenant-isolation tests pass.

### 2. Inventory and purchasing
- Complete branch transfer history, details and user workflow.
- Supplier CRUD, contacts, tax identifiers and supplier ledger.
- Purchase orders with draft, submitted, partially received, received and cancelled states.
- Goods receipt posts inventory and weighted-average cost in one database transaction.
- Supplier payments, allocations and outstanding balance calculation.
- Purchase returns and supplier credit notes with stock and ledger reversal.
- Inventory reconciliation, reservations, low-stock thresholds and movement history.
- Serial/IMEI lifecycle and warranty tracking for applicable products.

**Exit criteria:** order → receipt → stock valuation → supplier payable → payment → return works end-to-end and reconciles.

### 3. Sales and customer operations
- Server-authoritative checkout, invoice numbering and stock deduction.
- Cash, UPI, card, split tender, partial payments and payment allocation.
- Idempotent refunds, returns, credit notes and reversal entries.
- Customer credit/dues, collection receipts and customer ledger.
- Invoice PDF/print, GST calculations and auditable edits.
- Cash register opening/closing and shift reconciliation.

**Exit criteria:** sale, partial payment, return, refund and customer balance reconcile without client-side financial authority.

### 4. Finance and compliance
- Chart of accounts, journal entries and double-entry posting rules.
- General ledger, AP/AR, cash/bank accounts and reconciliation.
- Trial balance, profit & loss, balance sheet and cash-flow reports.
- Branch-wise profitability and tax summaries.
- GST document and reporting workflows reviewed against current Indian requirements.

**Exit criteria:** every posted financial event balances; reports reconcile to ledgers and source transactions.

### 5. Staff, permissions and governance
- Staff invitation, activation, suspension and removal.
- Role and permission builder with branch-level scope.
- Approval workflows for discounts, voids, refunds and stock adjustments.
- Immutable audit trail for sensitive operations.
- Data export, retention and deletion controls.

**Exit criteria:** permission matrix and negative authorization tests pass for all sensitive actions.

### 6. Industry modules
Deliver modules incrementally on top of the shared core, not as isolated duplicate apps:
- Mobile/electronics: IMEI/serials, warranty, repair/service.
- Grocery/kirana: units, loose goods, weighing, batches and expiry.
- Grain: KG/quintal, wholesale and retail pricing.
- Clothing: size/colour variants and exchanges.
- Salon/spa: appointments, services, packages and commissions.
- Clinic: appointment and patient workflows with appropriate access controls.
- Restaurant: tables, orders, kitchen display and takeaway.
- Pharmacy: batch/expiry and applicable regulated workflows.
- Gym: memberships, renewals, attendance and trainers.
- Repair centre: job cards, technician assignment, estimates and spare parts.
- General retail: configurable catalogue, stock and billing.

**Exit criteria:** each industry marked available only after its complete workflow and tests pass.

### 7. SaaS administration and billing
- Organization onboarding and guided branch setup.
- Plans, entitlements, usage limits and feature gates enforced server-side.
- Razorpay subscription lifecycle: create, verify, renew, cancel, failed-payment recovery and webhook idempotency.
- Platform admin tenant, usage and revenue dashboards.
- Tenant export and account lifecycle workflows.

**Exit criteria:** subscription state and entitlements are verified from trusted server-side events, not browser state.

### 8. PWA and offline reliability
- Installable PWA and service worker caching strategy.
- Explicit offline-capable workflows and local persistence.
- Durable mutation queue, idempotent sync and conflict resolution.
- Clear pending/synced/failed status and manual retry.
- Multi-device recovery and duplicate prevention.

**Exit criteria:** documented offline scenarios pass, including duplicate/retry and conflict tests.

### 9. Release and operations
- Unit, integration, RLS, migration and browser E2E test suites.
- CI must execute tests, typecheck, lint and production build successfully.
- Accessibility, responsive/mobile and performance checks.
- Backup/restore drill, monitoring, error reporting and incident runbooks.
- Staging smoke test and production release checklist.
- Verify deployed commit and live health after every release.

**Exit criteria:** clean CI, successful staging E2E, approved migrations, backup verified, production smoke test passed.

## Immediate sequence

1. Verify latest CI failure cause and restore a green CI baseline.
2. Add transfer read-service tests and verify existing transfer mutation tests.
3. Complete transfer UI wiring and end-to-end test.
4. Audit supplier/purchase schema and implement supplier ledger without duplicating existing tables.
5. Implement atomic goods receipt and purchase payment allocation.
6. Continue through the workstreams in dependency order.

## Status policy

Use only these statuses:
- **Not started**: no implementation exists.
- **In progress**: implementation exists but acceptance criteria are incomplete.
- **Blocked**: a credential, product decision, external dependency or approval is required.
- **Verified**: tests and required end-to-end checks passed.
- **Released**: verified and deployed to the intended environment.

Do not call the whole product production-ready until all release-critical acceptance criteria are verified.
