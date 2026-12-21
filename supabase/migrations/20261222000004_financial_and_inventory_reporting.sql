-- Phase 2 Shared Business Engine: financial and inventory reporting views.
-- Pre-aggregated views for sales, expense, profit/loss, and inventory reports.
-- All views use security_invoker so RLS policies on underlying tables apply.

-- Daily sales summary by store.
CREATE OR REPLACE VIEW public.daily_sales_summary WITH (security_invoker = true) AS
SELECT
  organization_id,
  store_id,
  date(created_at) AS sale_date,
  count(*) AS sale_count,
  coalesce(sum(total), 0)::numeric(14,2) AS gross_sales,
  coalesce(sum(tax_total), 0)::numeric(14,2) AS tax_collected,
  coalesce(sum(discount_total), 0)::numeric(14,2) AS discounts,
  coalesce(sum(cogs_total), 0)::numeric(14,2) AS cogs,
  coalesce(sum(returned_cogs_total), 0)::numeric(14,2) AS returned_cogs
FROM public.sales
GROUP BY organization_id, store_id, date(created_at);

GRANT SELECT ON public.daily_sales_summary TO authenticated;

-- Monthly sales summary by store.
CREATE OR REPLACE VIEW public.monthly_sales_summary WITH (security_invoker = true) AS
SELECT
  organization_id,
  store_id,
  to_char(date_trunc('month', created_at), 'YYYY-MM') AS sale_month,
  count(*) AS sale_count,
  coalesce(sum(total), 0)::numeric(14,2) AS gross_sales,
  coalesce(sum(tax_total), 0)::numeric(14,2) AS tax_collected,
  coalesce(sum(discount_total), 0)::numeric(14,2) AS discounts,
  coalesce(sum(cogs_total), 0)::numeric(14,2) AS cogs,
  coalesce(sum(returned_cogs_total), 0)::numeric(14,2) AS returned_cogs
FROM public.sales
GROUP BY organization_id, store_id, date_trunc('month', created_at);

GRANT SELECT ON public.monthly_sales_summary TO authenticated;

-- Expense summary by store and category.
CREATE OR REPLACE VIEW public.expense_summary WITH (security_invoker = true) AS
SELECT
  organization_id,
  store_id,
  category,
  count(*) AS expense_count,
  coalesce(sum(amount), 0)::numeric(14,2) AS total_amount,
  max(expense_date) AS last_expense_date
FROM public.expenses
WHERE status = 'posted'
GROUP BY organization_id, store_id, category;

GRANT SELECT ON public.expense_summary TO authenticated;

-- Financial summary (P&L) by store: revenue, tax, COGS, expenses, estimated gross profit.
-- "Profit" here is an operational estimate, not a finalized accounting result.
CREATE OR REPLACE VIEW public.financial_summary WITH (security_invoker = true) AS
WITH sales_agg AS (
  SELECT
    organization_id,
    store_id,
    coalesce(sum(total), 0)::numeric(14,2) AS gross_sales,
    coalesce(sum(tax_total), 0)::numeric(14,2) AS tax_collected,
    coalesce(sum(cogs_total), 0)::numeric(14,2) AS cogs,
    coalesce(sum(returned_cogs_total), 0)::numeric(14,2) AS returned_cogs
  FROM public.sales
  GROUP BY organization_id, store_id
),
expense_agg AS (
  SELECT
    organization_id,
    store_id,
    coalesce(sum(amount), 0)::numeric(14,2) AS total_expenses
  FROM public.expenses
  WHERE status = 'posted'
  GROUP BY organization_id, store_id
)
SELECT
  s.organization_id,
  s.store_id,
  s.gross_sales,
  s.tax_collected,
  s.cogs,
  s.returned_cogs,
  greatest(s.gross_sales - s.returned_cogs, 0)::numeric(14,2) AS net_sales,
  (greatest(s.gross_sales - s.returned_cogs, 0) - s.cogs)::numeric(14,2) AS estimated_gross_profit,
  coalesce(e.total_expenses, 0)::numeric(14,2) AS total_expenses,
  (greatest(s.gross_sales - s.returned_cogs, 0) - s.cogs - coalesce(e.total_expenses, 0))::numeric(14,2) AS estimated_operating_profit
FROM sales_agg s
LEFT JOIN expense_agg e
  ON e.organization_id = s.organization_id AND e.store_id = s.store_id;

GRANT SELECT ON public.financial_summary TO authenticated;

-- Inventory valuation by store (from existing store_inventory_valuation view).
-- Already granted in migration 20261220000004.

-- Stock movement summary by store and product.
CREATE OR REPLACE VIEW public.stock_movement_summary WITH (security_invoker = true) AS
SELECT
  organization_id,
  store_id,
  product_id,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'receipt'), 0)::numeric(14,3) AS received,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'sale'), 0)::numeric(14,3) AS sold,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'return'), 0)::numeric(14,3) AS returned,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'adjustment'), 0)::numeric(14,3) AS adjusted,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'transfer_in'), 0)::numeric(14,3) AS transferred_in,
  coalesce(sum(quantity_delta) FILTER (WHERE movement_type = 'transfer_out'), 0)::numeric(14,3) AS transferred_out,
  count(*) FILTER (WHERE movement_type = 'sale') AS sale_count,
  max(created_at) AS last_movement_at
FROM public.stock_movements
GROUP BY organization_id, store_id, product_id;

GRANT SELECT ON public.stock_movement_summary TO authenticated;

-- Low stock report: items below reorder level.
CREATE OR REPLACE VIEW public.low_stock_report WITH (security_invoker = true) AS
SELECT
  si.organization_id,
  si.store_id,
  si.product_id,
  p.name AS product_name,
  p.sku,
  p.barcode,
  si.quantity_on_hand,
  si.reorder_level,
  si.selling_price,
  si.average_cost,
  round(si.quantity_on_hand * si.average_cost, 2) AS inventory_value,
  (si.quantity_on_hand <= si.reorder_level) AS is_low_stock,
  (si.quantity_on_hand = 0) AS is_out_of_stock
FROM public.store_inventory si
JOIN public.products p ON p.organization_id = si.organization_id AND p.id = si.product_id
WHERE si.is_available = true
  AND p.is_active = true
  AND si.quantity_on_hand <= si.reorder_level;

GRANT SELECT ON public.low_stock_report TO authenticated;

COMMENT ON VIEW public.daily_sales_summary IS 'Daily sales totals by store for financial reporting.';
COMMENT ON VIEW public.monthly_sales_summary IS 'Monthly sales totals by store for financial reporting.';
COMMENT ON VIEW public.expense_summary IS 'Expense totals by store and category for financial reporting.';
COMMENT ON VIEW public.financial_summary IS 'P&L summary by store. Estimated profit is operational, not finalized accounting.';
COMMENT ON VIEW public.stock_movement_summary IS 'Stock movement totals by store and product for inventory reporting.';
COMMENT ON VIEW public.low_stock_report IS 'Items at or below reorder level for inventory reporting.';
NOTIFY pgrst,'reload schema';
