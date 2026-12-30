# ShopOS API Registry

**Service layer:** `src/modules/` (one module per shared engine)  
**Rule:** Before writing a new API operation, search for an existing equivalent. Never duplicate engine operations.

---

## E01 — Auth Service (`src/features/auth/authService.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| signUp | email, password | session | Public | None | No | Creates profile | Auth screens |
| signIn | email, password | session | Public | None | No | Reads profile | Auth screens |
| resetPassword | email | success | Public | None | No | — | Auth screens |
| updatePassword | newPassword | success | Authenticated | None | No | Updates profile | Settings |
| signOut | — | success | Authenticated | None | No | — | Shell |
| getSession | — | session | Public | None | No | — | App initialization |
| onAuthStateChange | callback | subscription | Public | None | No | — | App |

## E02/E03 — Tenancy & Staff (via Supabase RPC)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| create_organization_with_store | org data, store data | org+store+membership | Authenticated | Owner | Yes (creator org) | organizations, stores, memberships, assignments (atomic) | Onboarding |
| is_active_member | user, org | boolean | Public | None | Yes | organization_memberships | Route guards |
| has_store_access | user, store | boolean | Public | None | Yes | store_assignments | Route guards |
| has_org_role | user, org, role | boolean | Public | None | Yes | organization_memberships | Route guards |

## E04 — Catalogue (`src/modules/catalogue/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| create_product | product data | product | Authenticated | Catalogue | Yes (org_id) | products, measurement_units | Industry adapters |

## E05 — Inventory (`src/modules/stock/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| post_stock_receipt | receipt data | receipt | Authenticated | Inventory | Yes | store_inventory, stock_receipts, stock_movements, inventory_units, audit | Grocery receiving, pharmacy receiving |
| post_stock_adjustment | adjustment data | adjustment | Authenticated | Inventory | Yes | inventory_units, stock_movements | Stock adjustments |
| post_stock_transfer | transfer data | transfer | Authenticated | Inventory | Yes | stock_transfers, stock_transfer_lines, inventory_units | Branch transfers |
| create_inventory_unit | unit data | unit | Authenticated | Inventory | Yes | inventory_units | Serial/IMEI tracking |
| reserve_inventory_units | units, qty | reserved | Authenticated | Inventory | Yes | inventory_units | Sale stock reservation |
| release_inventory_units | units, qty | released | Authenticated | Inventory | Yes | inventory_units | Sale cancellation |
| get_low_stock_alerts | filters | alerts | Authenticated | Inventory | Yes | store_inventory | Reports |
| get_expiring_batches | filters | batches | Authenticated | Inventory | Yes | inventory_units | Expiry alerts |

## E06/E07/E08 — Sales, Tax, Payments (`src/modules/sale/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| post_sale | sale draft, lines, tender | sale | Authenticated | Sales | Yes | sale_drafts, sales, sale_lines, stock_movements, audit (atomic) | POS (all industries) |
| calculate_line_tax | amount, rate, state | tax breakdown | Server | None | No | Pure calculation | Sale posting |
| reconcile_sale_payment | sale, tenders | reconciled | Authenticated | Sales | Yes | sale_payments, sale_returns | Payment reconciliation |
| post_sale_return | sale, lines, disposition | return | Authenticated | Sales | Yes | sale_returns, sale_return_lines, inventory_units | Returns (all industries) |
| record_sale_refund | return, amount | refund | Authenticated | Sales | Yes | sale_refunds | Refunds |
| refund_sale_return | return | refund | Authenticated | Sales | Yes | sale_refunds | Return refunds |

## E09/E09B — CRM (`src/modules/crm/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| upsert_customer | customer data | customer | Authenticated | CRM | Yes (org_id) | customers | Customer management |
| archive_customer | customer ID | archived | Authenticated | CRM | Yes | customers | Customer archival |
| post_customer_ledger_entry | entry data | ledger entry | Authenticated | CRM | Yes | customer_ledger_entries | Credit tracking |
| get_customer_balance | customer ID | balance | Authenticated | CRM | Yes | customer_ledger_entries | Credit UI |
| record_customer_payment | customer, amount | payment | Authenticated | CRM | Yes | customer_ledger_entries | Credit payments |
| get_customer_statement | customer ID | statement | Authenticated | CRM | Yes | customer_ledger_entries | Statements |

## E10 — Purchasing (`src/modules/purchasing/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| create_purchase_order | PO data | PO | Authenticated | Inventory | Yes | purchase_orders, purchase_order_lines | Supplier orders |
| receive_purchase_order | PO, receipt | receipt | Authenticated | Inventory | Yes | store_inventory, stock_movements, supplier_ledger_entries | Goods receipt |
| post_purchase_return | PO, return | return | Authenticated | Inventory | Yes | purchase_returns | Supplier returns |
| record_supplier_payment | supplier, amount | payment | Authenticated | Inventory | Yes | supplier_ledger_entries | Supplier payments |

## E11 — Finance (`src/modules/finance/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| record_expense | expense data | expense | Authenticated | Finance | Yes | expenses, cash_sessions | Expense tracking |
| void_expense | expense ID | voided | Authenticated | Finance | Yes | expenses | Expense voiding |
| open_cash_session | session data | session | Authenticated | Finance | Yes | cash_sessions | Cash opening |
| close_cash_session | session ID | closed | Authenticated | Finance | Yes | cash_sessions | Cash closing |

## E12 — Scheduling (`src/modules/scheduling/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| book_appointment | appointment data | appointment | Authenticated | Scheduling | Yes | service_resources, appointments (advisory lock) | Clinic, salon |
| reschedule_appointment | appointment, slot | appointment | Authenticated | Scheduling | Yes | appointments | Rescheduling |
| cancel_appointment | appointment ID | cancelled | Authenticated | Scheduling | Yes | appointments | Cancellation |

## E13 — Notifications (`src/modules/notifications/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| enqueue_notification | notification data | outbox entry | Authenticated | None | Yes | notification_consents, notification_outbox | Sandbox only |
| record_notification_consent | customer, channel, consent | consent | Authenticated | None | Yes | notification_consents | Consent management |
| mark_notification_sent | outbox ID | marked | Internal | None | Yes | notification_outbox | Internal |
| mark_notification_failed | outbox ID | failed | Internal | None | Yes | notification_outbox | Internal |
| cancel_notification_outbox | outbox ID | cancelled | Internal | None | Yes | notification_outbox | Internal |

**Sandbox only** — zero live sends (D-016).

## E14 — Reports (`src/modules/reports/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| get_finance_reconciliation | filters | reconciliation | Authenticated | Reports | Yes | Source tables | Finance reports |
| get_collections_report | filters | collections | Authenticated | Reports | Yes | customer_ledger_entries | Collections reports |

## E15 — Entitlements (`src/modules/entitlements/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| get_organization_access_state | org ID | access state | Authenticated | None | Yes | organization_subscriptions, plans | Route guards |
| has_workspace_entitlement | org, feature | boolean | Authenticated | None | Yes | subscription_plan_versions | Feature gating |
| get_workspace_access | org ID | workspace access | Authenticated | None | Yes | organizations, subscriptions | Workspace access |
| publish_subscription_plan | plan data | plan | Admin | None | No | subscription_plans, versions | Admin (S07) |

## E16 — Audit

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| record_audit_event | actor, action, entity, reason | audit event | Trusted RPC | None | Yes | audit_events (append-only) | All engines (via trusted RPC) |

## E17 — Files (`src/modules/files/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| register_file_object | file metadata | file object | Owner/Admin | None | Yes | file_objects, storage.objects | Document upload |
| archive_file_object | file ID | archived | Owner/Admin | None | Yes | file_objects | Document archival |

## E18 — Integrations (`src/modules/integrations/service.ts`)

| Operation | Input | Output | Auth | Permission | Tenant Validation | DB Operations | Callers |
|-----------|-------|--------|------|------------|-------------------|---------------|---------|
| record_integration_event | event data | event | Authenticated | None | Yes | integration_adapters, integration_events | Sandbox only |

---

## Security Rules for All API Operations

1. User must be authenticated (except public auth operations)
2. User must belong to requested tenant (org_id from JWT, not client)
3. User must have required branch access (store_assignments)
4. User must have required permission (role-based)
5. Subscription must permit operation (E15 entitlement check)
6. Requested record must belong to authorized tenant
7. Input must be validated
8. Database enforces constraints (RLS, FK, CHECK)
9. Sensitive operations audited (E16)
10. Test with two tenants (Tenant A cannot access Tenant B)
