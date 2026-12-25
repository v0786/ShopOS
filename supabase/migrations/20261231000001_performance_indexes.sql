-- PERF-08 — Database indexing (additive).
--
-- Additional indexes to support server-side pagination (PERF-02) and N+1
-- query elimination (PERF-05) on hot cross-entity lookup paths. All indexes
-- are additive (CREATE INDEX IF NOT EXISTS) and tenant-scoped so they never
-- change table semantics or risk cross-tenant leakage.
--
-- Index audit note (PERF-08): existing migrations already index tenant/branch
-- lookup columns (see supabase/migrations/*_idx). This migration adds indexes
-- for entity lookups that drive N+1 patterns when rendering lists with related
-- sale/invoice/movement rows. Verify with EXPLAIN ANALYZE against a
-- representative workload before/after.

CREATE INDEX IF NOT EXISTS idx_sales_org_id_date ON public.sales (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sale_lines_sale ON public.sale_lines (organization_id, sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_invoices_org_id ON public.sale_invoices (organization_id, posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_org_entity ON public.audit_events (organization_id, entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_org_product ON public.stock_movements (organization_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_units_org_store ON public.inventory_units (organization_id, store_id, status);
