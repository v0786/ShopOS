# ShopOS Database Map

**Migrations directory:** `supabase/migrations/`  
**Total migrations:** 32 (chronological: `20261013000001` through `20261231000002`)  
**Seed file:** `supabase/seed.sql`  
**Contract directory:** `supabase/contracts/`  
**Rule:** Check whether required table/column already exists before adding. Add additive migrations only. Never modify already-applied migrations. Never run destructive migrations against production.

---

## Migration List (Chronological)

| Migration | Purpose |
|-----------|---------|
| `20261013000001_phase1_foundation_and_multitenancy.sql` | Foundation: profiles, organizations, memberships, stores, assignments, platform admins; RLS; helper functions; create_organization_with_store RPC |
| `20261209000001_business_trials.sql` | Business trials |
| `20261210000002_business_records_and_inventory.sql` | Business records and inventory foundation |
| `20261211000001_saas_plan_catalog.sql` | SaaS plan catalog |
| `20261215000002_three_month_business_trials.sql` | Three-month business trials |
| `20261223000001_shared_transaction_audit_infrastructure.sql` | Stock movements, audit events, advisory locks, record_audit_event RPC |
| `20261224000001_stock_ledger_and_movements_rpcs.sql` | Stock ledger RPCs (receipt, adjustment, transfer) |
| `20261224000002_inventory_policies_and_reconciliation.sql` | Inventory units, batches, serials, cost basis, reorder alerts |
| `20261225000001_invoice_tax_engine.sql` | Sale invoices, tax calculation, invoice numbering |
| `20261226000001_cart_and_sale_contract.sql` | Sale drafts, sales, sale lines |
| `20261226000002_crm_customer_ledger_primitives.sql` | CRM customers, ledger entries |
| `20261226000003_file_document_engine.sql` | File objects, storage policies |
| `20261226000004_tender_payment_allocation_contract.sql` | Payment tenders, allocations |
| `20261226000005_supplier_purchasing_engine.sql` | Suppliers, purchase orders, returns, ledger |
| `20261226000007_notifications_communication.sql` | Notification consents, outbox |
| `20261227000001_secure_audit.sql` | Secure audit infrastructure |
| `20261227000002_entitlements_and_tax_settings.sql` | Entitlements, tax settings |
| `20261227000003_stock_ledger_posting_rpc.sql` | Stock posting RPC |
| `20261227000004_inventory_stock_and_purchasing.sql` | Inventory and purchasing stock |
| `20261227000005_sales_payments_returns_and_crm.sql` | Sales, payments, returns, CRM (post_sale, post_sale_return, etc.) |
| `20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | Finance, scheduling, outbox, files, integrations, reports |
| `20261228000001_platform_admin.sql` | Platform admin |
| `20261229000001_workspace_dashboard.sql` | Workspace dashboard, modules |
| `20261229000002_mobile_devices.sql` | Mobile devices, IMEI/serial |
| `20261229000003_mobile_repairs.sql` | Mobile repairs |
| `20261229000004_restaurant_menu_schema.sql` | Restaurant menus |
| `20261229000005_clinic_patients_doctors.sql` | Clinic patients, doctors |
| `20261229000006_clinic_visits_prescriptions.sql` | Clinic visits, prescriptions |
| `20261230000001_pharmacy_medicines_prescriptions.sql` | Pharmacy medicines, prescriptions |
| `20261230000002_mobile_workspace_invoice.sql` | Mobile workspace/invoice RPCs |
| `20261230000003_workspace_pharmacy_industry.sql` | Pharmacy industry enablement |
| `20261231000001_performance_indexes.sql` | Performance indexes |
| `20261231000002_subscription_checkout_payment.sql` | Subscription checkout/payment |

---

## Table Inventory

| Table | Purpose | PK | FKs | Tenant | Branch | RLS | Key Indexes |
|-------|---------|-----|-----|--------|--------|-----|-------------|
| `profiles` | User profiles | id | auth.users(id) | No | No | Yes | — |
| `organizations` | Tenant organizations | id | created_by → auth.users | Yes (id) | No | Yes | slug unique |
| `organization_memberships` | Org membership | id | organization_id, user_id | Yes (org_id) | No | Yes | (org_id, user_id) unique |
| `stores` | Branch stores | id | organization_id | Yes (org_id) | Yes (id) | Yes | — |
| `store_assignments` | Staff→store assignments | id | organization_id, store_id, user_id | Yes (org_id) | Yes (store_id) | Yes | — |
| `platform_admins` | Platform admins | id | user_id | No | No | Yes | — |
| `products` | Product catalogue | id | organization_id | Yes (org_id) | No | Yes | SKU/barcode unique per org |
| `measurement_units` | Units of measure | id | organization_id | Yes (org_id) | No | Yes | — |
| `store_inventory` | Stock per store | id | store_id, product_id | Yes (org_id) | Yes (store_id) | Yes | — |
| `stock_movements` | Audited stock ledger | id | organization_id, store_id | Yes (org_id) | Yes (store_id) | Yes | — |
| `stock_receipts` | Stock receipts | id | organization_id, store_id | Yes | Yes | Yes | — |
| `stock_receipt_lines` | Receipt line items | id | receipt_id | Yes | Yes | Yes | — |
| `inventory_units` | Individual stock units | id | store_id, product_id | Yes (org_id) | Yes (store_id) | Yes | Serial/IMEI unique per org |
| `inventory_batches` | Batch/expiry tracking | id | product_id | Yes (org_id) | Yes | Yes | — |
| `inventory_adjustments` | Stock adjustments | id | organization_id | Yes | Yes | Yes | — |
| `stock_transfers` | Inter-store transfers | id | from_store, to_store | Yes | Yes | Yes | — |
| `stock_transfer_lines` | Transfer line items | id | transfer_id | Yes | Yes | Yes | — |
| `sale_drafts` | Draft sales/cart | id | organization_id, store_id | Yes | Yes | Yes | — |
| `sales` | Posted sales | id | organization_id, store_id | Yes | Yes | Yes | Idempotency hash |
| `sale_lines` | Sale line items | id | sale_id | Yes | Yes | Yes | — |
| `sale_invoices` | Invoices (tax snapshot) | id | organization_id, store_id | Yes | Yes | Yes | Invoice number per branch/FY |
| `sale_payments` | Payment tenders | id | sale_id | Yes | Yes | Yes | — |
| `sale_returns` | Sales returns | id | sale_id | Yes | Yes | Yes | — |
| `sale_return_lines` | Return line items | id | return_id | Yes | Yes | Yes | — |
| `sale_refunds` | Refunds | id | return_id | Yes | Yes | Yes | — |
| `payment_tenders` | Tender types | id | — | No | No | Yes | — |
| `payment_allocations` | Payment allocations | id | — | Yes | Yes | Yes | — |
| `payment_allocation_requests` | Allocation requests | id | — | Yes | Yes | Yes | — |
| `customers` | CRM customers | id | organization_id | Yes (org_id) | No | Yes | — |
| `customer_ledger_entries` | Customer credit ledger | id | customer_id | Yes (org_id) | Yes | Yes | — |
| `suppliers` | Suppliers | id | organization_id | Yes (org_id) | No | Yes | — |
| `purchase_orders` | Purchase orders | id | organization_id, store_id | Yes | Yes | Yes | — |
| `purchase_order_lines` | PO line items | id | po_id | Yes | Yes | Yes | — |
| `purchase_returns` | Purchase returns | id | po_id | Yes | Yes | Yes | — |
| `purchase_return_lines` | Return line items | id | return_id | Yes | Yes | Yes | — |
| `supplier_ledger_entries` | Supplier payables | id | supplier_id | Yes | Yes | Yes | — |
| `expenses` | Expenses (voidable) | id | organization_id | Yes | Yes | Yes | — |
| `cash_sessions` | Cash open/close | id | organization_id, store_id | Yes | Yes | Yes | — |
| `service_resources` | Schedulable resources | id | organization_id | Yes (org_id) | No | Yes | — |
| `appointments` | Appointments | id | organization_id, resource_id | Yes | Yes | Yes | Overlap prevention (advisory lock) |
| `notification_consents` | Notification consent | id | customer_id | Yes (org_id) | No | Yes | — |
| `notification_outbox` | Notification queue | id | organization_id | Yes (org_id) | No | Yes | Sandbox only |
| `notification_templates` | Notification templates | id | organization_id | Yes | No | Yes | — |
| `file_objects` | File/document metadata | id | organization_id, store_id, uploader | Yes | Yes | Yes | Private bucket |
| `audit_events` | Immutable audit log | id | organization_id | Yes (org_id) | No | Yes | Append-only (DELETE denied) |
| `integration_adapters` | Integration adapters | id | organization_id | Yes | No | Yes | Sandbox only |
| `integration_events` | Integration events | id | adapter_id | Yes | No | Yes | Sandbox only |
| `subscription_plans` | Subscription plans | id | — | No | No | Yes | Public read |
| `subscription_plan_versions` | Plan versions | id | plan_id | No | No | Yes | Immutable versions |
| `organization_subscriptions` | Org subscriptions | id | organization_id, plan_version_id | Yes | No | Yes | — |
| `subscription_admin_audit` | Admin audit | id | — | No | No | Yes | — |
| `subscription_checkout_orders` | Checkout orders | id | organization_id | Yes | No | Yes | — |
| `subscription_payment_events` | Payment events | id | checkout_order_id | Yes | No | Yes | — |
| `document_sequences` | Invoice numbering | id | organization_id, branch_id, FY | Yes | Yes | Yes | — |
| `organization_business_settings` | Tax/business settings | id | organization_id | Yes | No | Yes | — |
| `menu_categories` | Restaurant menu categories | id | organization_id, store_id | Yes | Yes | Yes | — |
| `modifier_groups` | Menu modifier groups | id | menu_category_id | Yes | Yes | Yes | — |
| `recipe_units` | Recipe consumption units | id | — | Yes | Yes | Yes | — |
| `clinic_patients` | Clinic patients | id | organization_id | Yes | Yes | Yes | Privacy-restricted |
| `clinic_doctors` | Clinic doctors | id | organization_id | Yes | Yes | Yes | — |
| `clinic_visits` | Clinic visits | id | patient_id, doctor_id | Yes | Yes | Yes | Privacy-restricted |
| `clinic_prescriptions` | Clinic prescriptions | id | visit_id | Yes | Yes | Yes | Privacy-restricted |
| `clinic_staff` | Clinic staff | id | organization_id | Yes | Yes | Yes | — |
| `clinic_patient_consent` | Patient consent | id | patient_id | Yes | Yes | Yes | — |
| `pharmacy_medicines` | Pharmacy medicines | id | organization_id | Yes | Yes | Yes | — |
| `pharmacy_prescriptions` | Pharmacy prescriptions | id | patient_id | Yes | Yes | Yes | — |
| `pharmacy_dispensing_events` | Dispensing events | id | prescription_id | Yes | Yes | Yes | — |
| `pharmacy_stock_batches` | Pharmacy stock batches | id | medicine_id | Yes | Yes | Yes | — |
| `mobile_devices` | Mobile device registry | id | organization_id | Yes (org_id) | No | Yes | IMEI/serial unique per org |
| `mobile_repairs` | Mobile repair jobs | id | device_id, customer_id | Yes | Yes | Yes | — |
| `workspace_dashboard` | Dashboard config | id | organization_id | Yes | Yes | Yes | — |
| `workspace_modules` | Enabled modules | id | workspace_id | Yes | Yes | Yes | — |

---

## RLS Policy Pattern

All tenant-owned tables follow this pattern:
1. `RLS DEFAULT-DENY` (no public access)
2. Policies for owner/admin: full access within their org
3. Policies for staff: access to assigned stores only
4. Cross-tenant reads/inserts denied
5. Composite FK containment: `organization_id` must match parent's organization_id

Helper functions: `is_active_member()`, `has_org_role()`, `has_store_access()`, `is_platform_admin()`.

---

## Migration Guidelines

1. **Check existing schema first** — don't duplicate tables
2. **Check existing columns** — don't add redundant columns
3. **Use additive migrations** — never modify applied migrations
4. **Add constraints and indexes** — unique, check, FK, tenant lookup indexes
5. **Add RLS policies** — default-deny, least privilege
6. **Update generated types** — use project workflow
7. **Add database integration tests** — test unauthorized and cross-tenant access
8. **Test with two tenants** — Tenant A must not access Tenant B data
