/**
 * Canonical Phase 0 shared engine contract registry (E01–E18).
 *
 * Stable typed descriptor consumed by P02/P06–P14 teams after Z00.
 * No industry UI logic lives here; industry modules compose these engines.
 */

export type EngineId =
  | 'E01' | 'E02' | 'E03' | 'E04' | 'E05' | 'E06'
  | 'E07' | 'E08' | 'E09' | 'E10' | 'E11' | 'E12'
  | 'E13' | 'E14' | 'E15' | 'E16' | 'E17' | 'E18'

export interface EngineContractDescriptor {
  id: EngineId
  name: string
  modulePath: string
  tables: readonly string[]
  rpcs: readonly string[]
  entitlementKey?: string
  sandboxOnly?: boolean
}

export const SHARED_ENGINE_REGISTRY: Record<EngineId, EngineContractDescriptor> = {
  E01: {
    id: 'E01',
    name: 'Authentication & session lifecycle',
    modulePath: 'src/features/auth/authService.ts',
    tables: ['profiles', 'platform_admins'],
    rpcs: ['is_platform_admin'],
  },
  E02: {
    id: 'E02',
    name: 'Tenant & branch management',
    modulePath: 'supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql',
    tables: ['organizations', 'stores'],
    rpcs: ['create_organization_with_store', 'is_active_member', 'has_store_access'],
  },
  E03: {
    id: 'E03',
    name: 'Staff, roles & branch permissions',
    modulePath: 'supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql',
    tables: ['organization_memberships', 'store_assignments'],
    rpcs: ['has_org_role', 'has_store_access'],
  },
  E04: {
    id: 'E04',
    name: 'Product & service catalogue',
    modulePath: 'src/modules/catalogue/service.ts',
    tables: ['products', 'measurement_units'],
    rpcs: ['create_product'],
  },
  E05: {
    id: 'E05',
    name: 'Inventory ledger, batches, serials & transfers',
    modulePath: 'src/modules/stock/service.ts',
    tables: ['store_inventory', 'stock_receipts', 'stock_receipt_lines', 'stock_movements', 'inventory_units', 'inventory_batches', 'inventory_adjustments', 'stock_transfers', 'stock_transfer_lines'],
    rpcs: ['post_stock_receipt', 'adjust_stock_quantity', 'post_stock_transfer', 'get_low_stock_alerts', 'get_expiring_batches'],
    entitlementKey: 'inventory',
  },
  E06: {
    id: 'E06',
    name: 'Cart, draft & atomic sale posting',
    modulePath: 'src/modules/sale/service.ts',
    tables: ['sale_drafts', 'sales', 'sale_lines'],
    rpcs: ['post_sale'],
    entitlementKey: 'sales',
  },
  E07: {
    id: 'E07',
    name: 'Invoice, GST/non-GST tax & thermal receipt snapshots',
    modulePath: 'src/modules/tax/calculation.ts',
    tables: ['organization_business_settings', 'document_sequences', 'sale_invoices'],
    rpcs: ['set_business_settings', 'get_invoice_snapshot'],
  },
  E08: {
    id: 'E08',
    name: 'Tender allocations, reconciliation, returns & refunds',
    modulePath: 'src/modules/sale/service.ts',
    tables: ['sale_payments', 'sale_returns', 'sale_return_lines', 'sale_refunds', 'sale_refund_requests'],
    rpcs: ['reconcile_sale_payment', 'post_sale_return', 'record_sale_refund', 'refund_sale_return'],
    entitlementKey: 'sales',
  },
  E09: {
    id: 'E09',
    name: 'CRM, customer credit policies & ledger',
    modulePath: 'src/modules/crm/service.ts',
    tables: ['customers', 'customer_ledger_entries'],
    rpcs: ['upsert_customer', 'archive_customer', 'post_customer_ledger_entry', 'get_customer_balance', 'record_customer_payment', 'get_customer_statement'],
    entitlementKey: 'crm',
  },
  E10: {
    id: 'E10',
    name: 'Suppliers, purchase orders, returns & payable ledger',
    modulePath: 'src/modules/purchasing/service.ts',
    tables: ['suppliers', 'purchase_orders', 'purchase_order_lines', 'purchase_returns', 'purchase_return_lines', 'supplier_ledger_entries'],
    rpcs: ['create_purchase_order', 'receive_purchase_order', 'post_purchase_return', 'record_supplier_payment'],
    entitlementKey: 'inventory',
  },
  E11: {
    id: 'E11',
    name: 'Finance, expenses (voidable) & cash sessions',
    modulePath: 'src/modules/finance/service.ts',
    tables: ['expenses', 'cash_sessions'],
    rpcs: ['record_expense', 'void_expense', 'open_cash_session', 'close_cash_session'],
  },
  E12: {
    id: 'E12',
    name: 'Appointments & overlap-safe resource scheduling',
    modulePath: 'src/modules/scheduling/service.ts',
    tables: ['service_resources', 'appointments'],
    rpcs: ['book_appointment', 'reschedule_appointment', 'cancel_appointment'],
  },
  E13: {
    id: 'E13',
    name: 'Notifications & consent-gated outbox',
    modulePath: 'src/modules/notifications/service.ts',
    tables: ['notification_consents', 'notification_outbox'],
    rpcs: ['enqueue_notification_outbox', 'record_notification_consent', 'mark_notification_sent', 'mark_notification_failed', 'cancel_notification_outbox'],
    sandboxOnly: true,
  },
  E14: {
    id: 'E14',
    name: 'Reporting & source-reconciled analytics',
    modulePath: 'src/modules/reports/service.ts',
    tables: [],
    rpcs: ['get_finance_reconciliation', 'get_collections_report'],
    entitlementKey: 'reports',
  },
  E15: {
    id: 'E15',
    name: 'Subscriptions, trials & server entitlements',
    modulePath: 'src/modules/entitlements/service.ts',
    tables: ['subscription_plans', 'subscription_plan_versions', 'subscription_admin_audit', 'organization_subscriptions'],
    rpcs: ['get_workspace_access', 'get_organization_access_state', 'has_workspace_entitlement', 'publish_subscription_plan'],
  },
  E16: {
    id: 'E16',
    name: 'Immutable audit & activity log',
    modulePath: 'supabase/migrations/20261227000001_secure_audit.sql',
    tables: ['audit_events'],
    rpcs: [],
  },
  E17: {
    id: 'E17',
    name: 'Tenant-scoped private file & document metadata',
    modulePath: 'src/modules/files/service.ts',
    tables: ['file_objects'],
    rpcs: ['register_file_object', 'archive_file_object'],
  },
  E18: {
    id: 'E18',
    name: 'Integration & automation boundaries',
    modulePath: 'src/modules/integrations/service.ts',
    tables: ['integration_adapters', 'integration_events'],
    rpcs: ['record_integration_event'],
    sandboxOnly: true,
  },
}
