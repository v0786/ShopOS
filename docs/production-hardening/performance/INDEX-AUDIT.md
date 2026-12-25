# PERF-08 — Database Index Audit

**Requirement:** Database indexing — index tenant/branch lookup columns and hot
query paths; support server-side pagination (PERF-02) and N+1 elimination
(PERF-05). Verify with EXPLAIN ANALYZE against a representative workload.

## Existing indexes (from migrations)

Tenant/branch-scoped indexes already exist across the schema:

| Table | Index | Purpose |
|-------|-------|---------|
| organization_memberships | (user_id, status), (organization_id, status) | membership lookups |
| stores | (organization_id, is_active) | store lookup per tenant |
| store_assignments | (user_id, store_id), (organization_id, store_id) | branch access |
| stock_movements | (org,store,product,created_at DESC), (org,store,type), (actor,created_at DESC) | stock ledger queries |
| audit_events | (org,created_at DESC), (entity_type,entity_id,created_at DESC), (actor,created_at DESC) | audit lookups |
| products | (organization_id, is_active, name) | catalogue lookup |
| customers | (organization_id, phone) | CRM lookup |
| store_inventory | (organization_id, store_id, is_available) | stock availability |
| stock_receipts | (organization_id, store_id, posted_at DESC) | receiving |
| inventory_units | (organization_id, store_id, status) | unit status |
| sales | (organization_id, store_id, created_at DESC) | sales list/pagination |
| sale_invoices | (organization_id, store_id, posted_at DESC), (organization_id, store_id, sale_id) | invoices |
| payment_tenders / payment_allocations | tender/sale indexes | payment reconciliation |
| notification_outbox | (org,store,status,next_retry_at,created_at DESC) | queue processing |
| appointment/resource, supplier, purchase | various | scheduling/purchasing |

All tenant tables use composite FK `(organization_id, id)` and RLS default-deny,
so indexes are naturally tenant-scoped and cannot leak across tenants.

## New indexes added (PERF-08)

Migration `20261231000001_performance_indexes.sql` (additive, `IF NOT EXISTS`):

| Index | Table | Why |
|-------|-------|-----|
| idx_sales_org_id_date | sales | tenant-scoped sales list pagination |
| idx_sale_lines_sale | sale_lines | N+1 elimination when loading sale lines per sale |
| idx_sale_invoices_org_id | sale_invoices | tenant invoice list pagination |
| idx_audit_events_org_entity | audit_events | entity audit N+1 elimination |
| idx_stock_movements_org_product | stock_movements | product movement history N+1 elimination |
| idx_inventory_units_org_store | inventory_units | per-branch stock status pagination |

## Verification

Run `EXPLAIN ANALYZE` on representative list queries (sales by tenant/store,
sale lines by sale, audit events by entity, stock movements by product) before
and after applying the migration, confirming index scans replace sequential
scans and that pagination uses the index. Record baseline/post measurements in
the task execution record.

## Safeguards

- Additive only — `CREATE INDEX IF NOT EXISTS`, no DROP, no ALTER of existing
  columns, no data mutation.
- Indexes are tenant-scoped; no cross-tenant leakage risk.
- Redis is never the financial source of truth (unrelated to indexing).
