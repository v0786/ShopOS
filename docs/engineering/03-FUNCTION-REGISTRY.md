# ShopOS Function Registry

**Canonical registry:** `src/modules/registry.ts` (E01–E18 engine contract registry)  
**Rule:** Before writing a new business function, search for an existing equivalent. Never create a second stock deduction function if the shared inventory engine already provides the correct operation.

---

## E01 — Authentication & Session Lifecycle

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| signUp | `src/features/auth/authService.ts` | email, password | session | Public | `profiles` | No | Auth tests |
| signIn | `src/features/auth/authService.ts` | email, password | session | Public | `profiles` | No | Auth tests |
| resetPassword | `src/features/auth/authService.ts` | email | success | Public | `profiles` | No | Auth tests |
| updatePassword | `src/features/auth/authService.ts` | newPassword | success | Authenticated | `profiles` | No | Auth tests |
| signOut | `src/features/auth/authService.ts` | — | success | Authenticated | — | No | Auth tests |
| getSession | `src/features/auth/authService.ts` | — | session | Public | — | No | Auth tests |
| onAuthStateChange | `src/features/auth/authService.ts` | callback | subscription | Public | — | No | Auth tests |

## E02 — Tenant & Branch Management

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| create_organization_with_store | `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | org data, store data | org + store + membership | Authenticated (owner) | `organizations`, `stores`, `organization_memberships`, `store_assignments` | Yes (atomic) | A02 tests |
| is_active_member | `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | user, org | boolean | Public | `organization_memberships` | No | Security tests |
| has_store_access | `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | user, store | boolean | Public | `store_assignments` | No | Security tests |

## E03 — Staff, Roles & Branch Permissions

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| has_org_role | `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | user, org, role | boolean | Public | `organization_memberships` | No | Security tests |
| has_store_access | (shared with E02) | user, store | boolean | Public | `store_assignments` | No | Security tests |

## E04 — Product & Service Catalogue

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| create_product | `src/modules/catalogue/service.ts` | product data | product | Authenticated | `products`, `measurement_units` | Yes | Catalogue tests |

## E05 — Inventory Ledger, Batches, Serials & Transfers

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| post_stock_receipt | `src/modules/stock/service.ts` | receipt data | receipt | Authenticated (inventory) | `store_inventory`, `stock_receipts`, `stock_receipt_lines`, `stock_movements`, `inventory_units` | Yes (atomic) | E05A tests |
| post_stock_adjustment | `src/modules/stock/service.ts` | adjustment data | adjustment | Authenticated | `inventory_units`, `stock_movements` | Yes | E05A tests |
| post_stock_transfer | `src/modules/stock/service.ts` | transfer data | transfer | Authenticated | `stock_transfers`, `stock_transfer_lines`, `inventory_units` | Yes | E05A tests |
| create_inventory_unit | `src/modules/stock/service.ts` | unit data | unit | Authenticated | `inventory_units` | Yes | E05B tests |
| reserve_inventory_units | `src/modules/stock/service.ts` | units, qty | reserved | Authenticated | `inventory_units` | Yes | E05B tests |
| release_inventory_units | `src/modules/stock/service.ts` | units, qty | released | Authenticated | `inventory_units` | Yes | E05B tests |
| get_low_stock_alerts | `src/modules/stock/service.ts` | filters | alerts | Authenticated | `store_inventory` | No | E05B tests |
| get_expiring_batches | `src/modules/stock/service.ts` | filters | batches | Authenticated | `inventory_units` | No | E05B tests |
| adjust_stock_quantity | `src/modules/stock/service.ts` | item, delta | adjusted | Authenticated | `inventory_units`, `stock_movements` | Yes | E05 tests |

**Note:** All inventory deduction MUST go through E05. Do not implement stock deduction in POS screens or industry adapters.

## E06 — Cart, Draft & Atomic Sale Posting

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| post_sale | `src/modules/sale/service.ts` | sale draft, lines, tender | sale | Authenticated (sales) | `sale_drafts`, `sales`, `sale_lines`, `stock_movements`, `audit_events` | Yes (atomic) | E06B tests |
| (calculation) | `src/modules/sale/calculation.ts` | line items, tax rules | totals, tax | Server-side | — | Pure | Tax calculation tests |

## E07 — Invoice, GST/non-GST Tax & Receipts

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| calculate_line_tax | `src/modules/tax/calculation.ts` | amount, GST rate, intra/inter-state | tax amount, CGST/SGST/IGST | Server-side | — | Pure | 9/9 tests |
| set_business_settings | `src/modules/tax/calculation.ts` (RPC) | settings | settings | Authenticated | `organization_business_settings` | Yes | E07A tests |
| get_invoice_snapshot | `src/modules/tax/calculation.ts` (RPC) | sale ID | invoice snapshot | Authenticated | `sale_invoices` | No | E07B tests |
| next_invoice_number | `supabase/migrations/20261225000001_invoice_tax_engine.sql` | branch, FY | invoice number | Server-side | `document_sequences` | Yes | E07A tests |

## E08 — Tender Allocations, Reconciliation, Returns & Refunds

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| reconcile_sale_payment | `src/modules/sale/service.ts` | sale, tender allocations | reconciled | Authenticated (sales) | `sale_payments`, `sale_returns` | Yes | E08A tests |
| post_sale_return | `src/modules/sale/service.ts` | sale, lines, disposition | return | Authenticated (sales) | `sale_returns`, `sale_return_lines`, `inventory_units` | Yes | E08B tests |
| record_sale_refund | `src/modules/sale/service.ts` | return, amount | refund | Authenticated | `sale_refunds` | Yes | E08B tests |
| refund_sale_return | `src/modules/sale/service.ts` | return | refund | Authenticated | `sale_refunds` | Yes | E08B tests |

## E09 — CRM, Customer Credit Policies & Ledger

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| upsert_customer | `src/modules/crm/service.ts` | customer data | customer | Authenticated (crm) | `customers` | Yes | E09 tests |
| archive_customer | `src/modules/crm/service.ts` | customer ID | archived | Authenticated | `customers` | Yes | E09 tests |
| post_customer_ledger_entry | `src/modules/crm/service.ts` | entry data | ledger entry | Authenticated | `customer_ledger_entries` | Yes | E09 tests |
| get_customer_balance | `src/modules/crm/service.ts` | customer ID | balance | Authenticated | `customer_ledger_entries` | No | E09B tests |
| record_customer_payment | `src/modules/crm/service.ts` | customer, amount | payment | Authenticated | `customer_ledger_entries` | Yes | E09B tests |
| get_customer_statement | `src/modules/crm/service.ts` | customer ID | statement | Authenticated | `customer_ledger_entries` | No | E09B tests |

## E10 — Suppliers, Purchase Orders, Returns & Payable Ledger

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| create_purchase_order | `src/modules/purchasing/service.ts` | PO data | PO | Authenticated (inventory) | `purchase_orders`, `purchase_order_lines` | Yes | E10 tests |
| receive_purchase_order | `src/modules/purchasing/service.ts` | PO, receipt | receipt | Authenticated | `store_inventory`, `stock_movements`, `supplier_ledger_entries` | Yes | E10 tests |
| post_purchase_return | `src/modules/purchasing/service.ts` | PO, return | return | Authenticated | `purchase_returns` | Yes | E10 tests |
| record_supplier_payment | `src/modules/purchasing/service.ts` | supplier, amount | payment | Authenticated | `supplier_ledger_entries` | Yes | E10 tests |

## E11 — Finance, Expenses (Voidable) & Cash Sessions

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| record_expense | `src/modules/finance/service.ts` | expense data | expense | Authenticated | `expenses`, `cash_sessions` | Yes | E11 tests |
| void_expense | `src/modules/finance/service.ts` | expense ID | voided | Authenticated (finance) | `expenses` | Yes | E11 tests |
| open_cash_session | `src/modules/finance/service.ts` | session data | session | Authenticated | `cash_sessions` | Yes | E11 tests |
| close_cash_session | `src/modules/finance/service.ts` | session ID | closed | Authenticated | `cash_sessions` | Yes | E11 tests |
| get_finance_reconciliation | `src/modules/reports/service.ts` (RPC) | filters | reconciliation | Authenticated (reports) | Source tables | No | E14 tests |

## E12 — Appointments & Overlap-Safe Resource Scheduling

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| book_appointment | `src/modules/scheduling/service.ts` | appointment data | appointment | Authenticated | `service_resources`, `appointments` | Yes (advisory lock) | E12 tests |
| reschedule_appointment | `src/modules/scheduling/service.ts` | appointment, new slot | appointment | Authenticated | `appointments` | Yes | E12 tests |
| cancel_appointment | `src/modules/scheduling/service.ts` | appointment ID | cancelled | Authenticated | `appointments` | Yes | E12 tests |

## E13 — Notifications & Consent-Gated Outbox

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| enqueue_notification | `src/modules/notifications/service.ts` | notification data | outbox entry | Authenticated | `notification_consents`, `notification_outbox` | Yes | E13 tests (sandbox) |
| record_notification_consent | `src/modules/notifications/service.ts` | customer, channel, consent | consent record | Authenticated | `notification_consents` | Yes | E13 tests |
| mark_notification_sent | `src/modules/notifications/service.ts` | outbox ID | marked | Internal | `notification_outbox` | Yes | E13 tests |
| mark_notification_failed | `src/modules/notifications/service.ts` | outbox ID | failed | Internal | `notification_outbox` | Yes | E13 tests |
| cancel_notification_outbox | `src/modules/notifications/service.ts` | outbox ID | cancelled | Internal | `notification_outbox` | Yes | E13 tests |

**Sandbox only** — zero live sends (D-016).

## E14 — Reporting & Source-Reconciled Analytics

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| get_finance_reconciliation | `src/modules/reports/service.ts` (RPC) | filters | reconciliation data | Authenticated (reports) | `sales`, `cash_sessions`, `expenses`, etc. | No | E14 tests |
| get_collections_report | `src/modules/reports/service.ts` (RPC) | filters | collections data | Authenticated (reports) | `customer_ledger_entries` | No | E14 tests |

## E15 — Subscriptions, Trials & Server Entitlements

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| get_organization_access_state | `src/modules/entitlements/service.ts` | org ID | access state | Authenticated | `organization_subscriptions`, `subscription_plans` | No | S03 tests |
| has_workspace_entitlement | `src/modules/entitlements/service.ts` | org, feature | boolean | Authenticated | `subscription_plan_versions` | No | S03 tests |
| get_workspace_access | `src/modules/entitlements/service.ts` | org ID | workspace access | Authenticated | `organizations`, `organization_subscriptions` | No | S03 tests |
| publish_subscription_plan | `src/modules/entitlements/service.ts` | plan data | plan | Admin | `subscription_plans`, `subscription_plan_versions` | Yes | S01 tests |

## E16 — Immutable Audit & Activity Log

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| record_audit_event | Trusted RPC | actor, action, entity, reason | audit event | Trusted only | `audit_events` | Yes | E16 tests (DELETE denied) |

**Append-only** — DELETE is denied on `audit_events`.

## E17 — Tenant-Scoped Private File & Document Metadata

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| register_file_object | `src/modules/files/service.ts` | file metadata | file object | Owner/Admin | `file_objects`, `storage.objects` | Yes | E17 tests |
| archive_file_object | `src/modules/files/service.ts` | file ID | archived | Owner/Admin | `file_objects` | Yes | E17 tests |

## E18 — Integration & Automation Boundaries

| Function | File | Input | Output | Authorization | DB Dependency | Transaction | Tests |
|----------|------|-------|--------|---------------|---------------|-------------|-------|
| record_integration_event | `src/modules/integrations/service.ts` | event data | event | Authenticated | `integration_adapters`, `integration_events` | Yes | E18 tests |

**Sandbox only** — no external provider or AI bypasses authorization.

---

## Cross-Engine Posting Contract

Sale finalization must atomically commit: sale + lines + tax snapshot + stock movements + tender/ledger entries + audit. Use server-derived tenant/branch, idempotent request, transactional locks. Payment provider operations are separate verified state transitions; failed/pending remote payment must not appear captured.

---

## Functions That Do NOT Exist (Must Not Duplicate)

No second stock deduction function exists outside E05. No separate auth system exists outside E01. No second inventory engine exists outside E05. All industry adapters MUST call these shared engine functions.
