# ShopOS / UBOS — Complete Feature Expansion

**Status:** Approved implementation scope; delivery is incremental and not yet complete.  
**Benchmark:** Vasy product capabilities, translated into ShopOS's own architecture and workflows.  
**Repository:** `v0786/ShopOS`  
**Architecture:** Existing React + TypeScript + Vite + Supabase/PostgreSQL modular monolith.

## 1. Product direction

Evolve ShopOS into an India-first modular business operating system. Preserve the existing ShopOS application, tenant data, business rules, and working modules. Build shared business engines once and expose industry-specific workflows through configurable modules. This document is a delivery scope, not evidence that the listed features are already implemented.

## 2. Capability scope

### A. POS, sales and billing
- Fast checkout with product search, barcode input, SKU/variant selection and configurable tax-inclusive/exclusive pricing.
- Multiple tenders per invoice: cash, UPI, card, bank transfer, wallet/other; split tender and outstanding balance.
- Draft/held carts, estimates/quotations, invoices, credit notes, discounts, customer credit controls and receipt reprints.
- Returns by original sale line and quantity, exchange workflows, refund liability, refund payment confirmation and audit trail.
- Thermal receipt layouts and printer integration behind a device adapter.
- Weighing-scale input and quantity precision for supported industries.
- Server-authoritative totals, tax snapshots, inventory posting, payment settlement and idempotent retries.

### B. Inventory and warehouse
- Organization/branch/warehouse stock, stock transfers, receiving, adjustments, stock counts and reconciliation.
- Weighted-average inventory costing as the initial valuation policy; preserve historical cost snapshots and valuation movements.
- Decimal base quantities with explicit unit conversions (kg/g, litre/ml, piece/pack); no unsafe global integer-to-decimal conversion.
- Batch/lot, manufacture date, expiry date, serial/IMEI, warranty and barcode tracking where relevant.
- Reorder points, low-stock alerts, dead-stock and ageing reports, stock reservation and availability.
- Auditable movement ledger; stock changes only through transactional business operations.

### C. Procurement and supplier management
- Supplier directory, contacts, tax identifiers, payment terms and opening balances.
- Purchase requisitions (optional), purchase orders, goods-received notes, purchase invoices and purchase returns.
- Partial receipts, invoice matching, landed-cost allocation, supplier debit/credit notes and supplier statements.
- Supplier payment records, allocations, outstanding balances and reconciliation.
- Duplicate invoice protection and idempotent receipt posting.

### D. Finance and accounting
- Chart of accounts, account groups, journal entries and double-entry posting.
- Customer receivables, supplier payables, payment allocations, refunds, advances and credit notes.
- Cash/bank accounts, cashbook, bank reconciliation, expense categories and audited void/reversal workflows.
- Trial balance, general ledger, profit and loss, balance sheet, cash flow and receivable/payable ageing.
- Financial period controls, posting dates, source-document traceability and immutable posted entries.
- Reconcile every sales, purchase, inventory, payment, return and expense event to accounting entries before claiming accounting completeness.

### E. CRM and customer engagement
- Customer profiles, addresses, GST details, purchase history, credit limits and notes.
- Customer groups/segments, loyalty points, membership tiers, gift vouchers and store credit.
- Promotions, coupons, price lists, customer-specific pricing and consent-aware campaigns.
- WhatsApp/SMS/email notifications through provider adapters with delivery status and opt-out controls.

### F. Multi-branch and administration
- Organization, branches, warehouses, staff, roles, permissions and scoped dashboards.
- Inter-branch transfers with dispatch, in-transit, receipt, discrepancy and cancellation states.
- Consolidated and branch-specific reports; central catalog and branch-specific prices/availability.
- Subscription entitlements, module activation, seat/branch limits and auditable plan changes.

### G. Reports and business intelligence
- Sales, margin, tax, payment, cashier, product, customer, supplier, purchase and inventory reports.
- Gross margin based on actual inventory cost; distinguish gross profit, operating contribution and net profit.
- Daily closing, cash reconciliation, outstanding dues, stock valuation and audit reports.
- Exportable CSV/PDF reports with tenant/branch/date filters and permission checks.
- Scheduled report delivery only after consent, access validation and delivery safeguards.

### H. ShopOS Intelligence (AI business operator)
- Read-only, tenant-scoped tools for sales, margin, stock, purchasing, supplier balances, expenses and reports.
- Natural-language questions with date/branch filters, source references, calculation definitions and clear uncertainty.
- Demand and reorder suggestions based on trustworthy history; show assumptions and confidence.
- Draft purchase orders, draft stock adjustments, draft promotions and draft reports.
- Human approval required for all financial, inventory, customer communication or other write actions.
- Tool allowlists, strict schemas, authorization on every call, rate/cost limits, audit logs and prompt-injection defenses.
- Never permit arbitrary production SQL or let an LLM decide authorization.

### I. Offline and device workflows
- PWA/installable shell and selected offline POS draft/queue workflows.
- IndexedDB persistence, stable operation IDs, idempotent sync, retries, conflict detection and visible sync status.
- Server-confirmed versus local-pending state must be visually distinct.
- No silent loss or overwrite of sales, payments, stock, refunds or accounting data.
- Barcode scanners, weighing scales, thermal printers and cash drawers through tested adapters/capability detection.

### J. India-first integrations and compliance
- GST configuration and reports; validate applicable rules with qualified tax guidance.
- E-invoice/e-way bill integrations only through authorized providers and verified credentials.
- Payment gateway adapters and verified server-side webhooks; never mark a payment settled from a client assertion.
- UPI references, cash/card/bank reconciliation and refund confirmations.
- WhatsApp/SMS/email adapters with templates, consent and provider status.
- Import/export and accounting-software integrations with mapping, validation and reconciliation.

### K. Industry modules
- **Grocery/grain:** weighed goods, decimal quantities, unit conversion, loose/packed stock, batches, expiry, weighing labels and wholesale pricing.
- **Mobile/electronics:** IMEI/serial, warranty, accessories, repair/service jobs, parts consumption and device handover.
- **Salon:** appointments, service catalog, staff calendars, commissions, packages, memberships and customer history.
- **Clinic:** appointments, patient records, practitioner schedules, billing and role-restricted sensitive records. Clinical/medical features require separate privacy and regulatory review; not a substitute for a certified clinical system.
- **Restaurant:** table management, menus, modifiers, KOT, kitchen display, split bills, service charges and ingredient stock; food safety and tax rules require validation.
- **Wholesale/distribution:** customer-specific price lists, tiers, credit limits, order fulfilment, dispatch, delivery and sales-representative workflows.
- **Manufacturing:** BOM/versioning, work orders, raw-material issue, production output, scrap/by-products, batch traceability and production costing.
- Industry-specific features remain isolated behind module contracts and entitlement/permission checks.

## 3. Delivery sequence and dependencies

### Phase 4 — Complete shared business engines (first priority)
1. Sale-return records, line-level partial returns, request idempotency, refund liability and authorized refund confirmation.
2. Payment settlement and verified payment/refund lifecycle.
3. Weighted-average inventory costing and valuation history.
4. Purchase order, receipt, purchase invoice, supplier ledger and payment allocation.
5. Branch transfers, stock counts and reconciliation.
6. Double-entry accounting foundation and source-to-ledger posting.
7. Operational and financial reports backed by authoritative data.

**Exit gate:** transactional integrity, idempotency, tenant/branch authorization, financial reconciliation, PGlite regression suite, typecheck, lint, build, independent security review.

### Phase 5 — Grocery and grain
1. UOM/base-unit model and decimal quantity migration strategy.
2. Conversion-aware receipt, sale, return, transfer and stock count.
3. Weighing and barcode workflows.
4. Batch/expiry, reorder and wholesale price lists.

**Exit gate:** quantity conservation across every movement and conversion; precision/rounding tests; legacy inventory compatibility.

### Phase 6 — Mobile shop and salon
1. Complete serial/IMEI lifecycle and warranty.
2. Repair/service jobs and parts consumption.
3. Appointment/calendar and staff commission engine.
4. Membership/package and customer history.

**Exit gate:** device/service/appointment audit trails, branch access and financial reconciliation.

### Phase 7 — Clinic, restaurant, wholesale and manufacturing
Deliver each industry as a separately testable module with its own schema/API contracts, permissions, lifecycle, reports and onboarding configuration. Do not add placeholder navigation that suggests an incomplete workflow is operational.

**Exit gate:** per-industry acceptance suite and sensitive-data review where applicable.

### Phase 8 — Advanced platform and production readiness
1. AI operator and approval workflow.
2. Offline/PWA and synchronization.
3. Device integrations and printing.
4. Advanced analytics, forecasting and scheduled reporting.
5. GST/payment/messaging integrations.
6. Security, performance, accessibility, backup/restore, monitoring and release runbooks.

**Exit gate:** verified staging deployment, migration rehearsal, restore test, load/security checks, operational monitoring and explicit production release approval.

## 4. Non-negotiable engineering rules

- Inspect and reuse current schema/services before adding tables or APIs.
- Additive migrations only unless a reviewed data migration and recovery plan exists.
- Every tenant-owned record must be organization-scoped; branch scope must be enforced where applicable.
- Enable RLS on exposed tables and use least-privilege grants. SECURITY DEFINER functions require a fixed search_path, explicit auth/role/tenant/branch checks, and restricted EXECUTE grants.
- Use database transactions for coupled stock, sale, payment, return and accounting events.
- Use idempotency keys plus server-verified canonical request hashes for retryable writes.
- Posted financial history is corrected through reversal/void/credit/refund records, never silent deletion.
- Money uses exact numeric/decimal arithmetic; quantity precision is explicit and domain-specific.
- Payment confirmation is server/provider verified and audited.
- AI is advisory by default; write operations require an authorized human approval.
- Keep secrets out of client bundles and logs.
- Update `change.md`, tests and implementation status for every delivered batch.
- Run actual repository scripts and report exact results; do not claim unrun tests passed.
- No production migration, production deployment or merge to main without release checks and approval.

## 5. Status vocabulary

Use only:
- **Implemented and verified:** code, tests and relevant checks have actually passed.
- **Implemented, verification pending:** code exists but checks have not passed or were not run.
- **Partial:** some workflow pieces exist, but end-to-end behavior is incomplete.
- **Planned:** requirements only; no implementation claim.
- **Blocked:** dependency or decision prevents safe implementation.

## 6. Current starting point

The repository audit identifies Phase 4 as partial. Existing foundations include organization/branch tenancy, catalog, inventory, stock receipts/adjustments, sales/invoices, sale returns, customers, suppliers, expenses, GST calculations and serial/IMEI tracking. These are not equivalent to complete enterprise workflows. In particular, sale returns/refunds, payment verification, inventory valuation, supplier/purchase accounting, full double-entry accounting, offline sync and AI operator require further work. Refer to `docs/AUDIT.md` and `docs/implementation-plan.md` for current evidence.

The expense-void work is present in the stacked Phase 4 pull request and has not yet been independently verified by a successful CI run. Preserve that work and fix any issues found before release.
