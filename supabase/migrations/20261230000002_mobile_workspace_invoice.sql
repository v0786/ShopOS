-- ==============================================================================
-- P08 M01/M02 — Mobile & Electronics workspace and invoice RPCs
--
-- Adds get_mobile_workspace and get_mobile_invoice SECURITY DEFINER RPCs that
-- the mobile service layer (src/industries/mobile/service.ts) calls. All reads
-- are tenant/branch scoped via RLS and the require_mobile_access helper.
-- ==============================================================================

CREATE FUNCTION public.get_mobile_workspace(
  p_organization_id uuid,
  p_store_id uuid,
  p_search text DEFAULT '',
  p_offset integer DEFAULT 0
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE
  manager boolean := public.has_org_role(p_organization_id, ARRAY['owner', 'admin']);
  modules text[] := public.workspace_modules(p_organization_id);
  settings public.organization_business_settings%ROWTYPE;
  cfg public.workspace_configuration%ROWTYPE;
  needle text := lower(trim(coalesce(p_search, '')));
  board jsonb;
BEGIN
  PERFORM public.require_mobile_access(p_organization_id, p_store_id, ARRAY['owner', 'admin', 'staff']);

  IF NOT EXISTS (SELECT 1 FROM public.workspace_configuration
                 WHERE organization_id = p_organization_id AND industry = 'mobile')
  THEN RAISE EXCEPTION 'Mobile workspace unavailable' USING ERRCODE = '42501'; END IF;

  IF length(needle) > 100 OR p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'Invalid mobile workspace search' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO settings FROM public.organization_business_settings
   WHERE organization_id = p_organization_id;
  SELECT * INTO cfg FROM public.workspace_configuration
   WHERE organization_id = p_organization_id;

  WITH products_q AS MATERIALIZED (
    SELECT p.id, p.sku, p.barcode, p.name, p.brand, p.model, p.variant,
           p.tracks_imei, p.tracks_serial, mp.warranty_months, mp.accessory_type,
           coalesce(si.quantity_on_hand, 0) AS stock_qty, p.default_selling_price
    FROM public.products p
    LEFT JOIN public.store_inventory si
      ON si.organization_id = p.organization_id AND si.store_id = p_store_id AND si.product_id = p.id
    LEFT JOIN public.mobile_products mp
      ON mp.organization_id = p.organization_id AND mp.product_id = p.id
    WHERE p.organization_id = p_organization_id
      AND p.is_active = true
      AND (needle = '' OR strpos(lower(p.name || ' ' || p.sku || ' ' || p.barcode), needle) > 0)
  ), units_q AS MATERIALIZED (
    SELECT iu.id, iu.product_id, p.name AS product_name, iu.imei, iu.serial_number,
           iu.status, iu.cost_basis
    FROM public.inventory_units iu
    JOIN public.products p ON p.organization_id = iu.organization_id AND p.id = iu.product_id
    WHERE iu.organization_id = p_organization_id AND iu.store_id = p_store_id
      AND (p.tracks_imei OR p.tracks_serial)
      AND (needle = '' OR strpos(lower(concat_ws(' ', p.name, iu.imei, iu.serial_number)), needle) > 0)
  ), history_q AS MATERIALIZED (
    SELECT sl.id AS sale_line_id, sl.sale_id, s.invoice_number,
           c.id AS customer_id, c.name AS customer_name,
           p.name AS product_name, iu.id AS unit_id, iu.imei, iu.serial_number,
           s.created_at AS sold_on, mw.warranty_months,
           (s.created_at AT TIME ZONE 'Asia/Kolkata')::date +
             make_interval(months => coalesce(mw.warranty_months, 0)) AS expires_on,
           sl.quantity, sl.unit_price, sl.tax_amount, sl.hsn_snapshot,
           EXISTS (SELECT 1 FROM public.sale_return_lines srl
                   WHERE srl.sale_line_id = sl.id
                     AND srl.organization_id = sl.organization_id
                     AND srl.store_id = sl.store_id) AS returned,
           sr.credit_note_number,
           s.payment_status,
           s.payment_method = 'cash' AS cash,
           s.total
    FROM public.sale_lines sl
    JOIN public.sales s ON s.organization_id = sl.organization_id AND s.store_id = sl.store_id AND s.id = sl.sale_id
    JOIN public.products p ON p.organization_id = sl.organization_id AND p.id = sl.product_id
    LEFT JOIN public.inventory_units iu ON iu.organization_id = sl.organization_id
      AND iu.store_id = sl.store_id AND iu.id = sl.inventory_unit_id
    LEFT JOIN public.mobile_warranties mw ON mw.sale_line_id = sl.id
    LEFT JOIN public.sale_returns sr ON sr.sale_id = s.id
      AND sr.organization_id = s.organization_id AND sr.store_id = s.store_id
    LEFT JOIN public.customers c ON c.organization_id = s.organization_id AND c.id = s.customer_id
    WHERE sl.organization_id = p_organization_id AND sl.store_id = p_store_id
      AND (p.tracks_imei OR p.tracks_serial)
      AND (needle = '' OR strpos(lower(concat_ws(' ', s.invoice_number, c.name, p.name, iu.imei, iu.serial_number)), needle) > 0)
  ), suppliers_q AS MATERIALIZED (
    SELECT id, name FROM public.suppliers
    WHERE organization_id = p_organization_id AND is_active AND NOT is_archived
      AND (needle = '' OR strpos(lower(name), needle) > 0)
  ), customers_q AS MATERIALIZED (
    SELECT id, name, state_code FROM public.customers
    WHERE organization_id = p_organization_id AND NOT is_archived
      AND (needle = '' OR strpos(lower(name), needle) > 0)
  ), report_calc AS MATERIALIZED (
    SELECT
      (SELECT coalesce(sum(s.total), 0) FROM public.sales s
        WHERE s.organization_id = p_organization_id AND s.store_id = p_store_id
          AND s.payment_status <> 'refunded') AS gross_sales,
      (SELECT coalesce(sum(sr.return_total), 0) FROM public.sale_returns sr
        WHERE sr.organization_id = p_organization_id AND sr.store_id = p_store_id) AS refunds_total,
      (SELECT coalesce(sum(s.tax_total), 0) FROM public.sales s
        WHERE s.organization_id = p_organization_id AND s.store_id = p_store_id
          AND s.payment_status <> 'refunded') -
      (SELECT coalesce(sum(sr.tax_total), 0) FROM public.sale_returns sr
        WHERE sr.organization_id = p_organization_id AND sr.store_id = p_store_id) AS net_tax,
      (SELECT coalesce(sum(si.quantity_on_hand * si.cost_basis), 0)
        FROM public.store_inventory si
        WHERE si.organization_id = p_organization_id AND si.store_id = p_store_id
          AND EXISTS (SELECT 1 FROM public.mobile_products mp
                      WHERE mp.organization_id = si.organization_id AND mp.product_id = si.product_id)) AS stock_value,
      (SELECT coalesce(sum(sle.amount), 0) FROM public.supplier_ledger_entries sle
        WHERE sle.organization_id = p_organization_id AND sle.store_id = p_store_id) AS supplier_dues
  )
  SELECT jsonb_build_object(
    'products', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'sku', sku, 'barcode', barcode, 'name', name, 'brand', brand,
      'model', model, 'variant', variant, 'stockQty', stock_qty,
      'imeiRequired', tracks_imei, 'serialRequired', tracks_serial,
      'warrantyMonths', coalesce(warranty_months, 0), 'accessoryType', accessory_type,
      'sellingPrice', default_selling_price::text
    ) ORDER BY name) FROM products_q LIMIT 26 OFFSET p_offset), '[]'::jsonb),
    'units', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'productId', product_id, 'productName', product_name,
      'imei', imei, 'serialNumber', serial_number, 'status', status,
      'costBasis', cost_basis::text
    ) ORDER BY status, product_name) FROM units_q LIMIT 26 OFFSET p_offset), '[]'::jsonb),
    'history', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'saleId', sale_id, 'saleLineId', sale_line_id, 'invoiceNumber', invoice_number,
      'customerId', customer_id, 'customerName', customer_name, 'productName', product_name,
      'unitId', unit_id, 'imei', imei, 'serialNumber', serial_number,
      'soldOn', sold_on, 'warrantyMonths', coalesce(warranty_months, 0),
      'expiresOn', expires_on, 'quantity', quantity, 'amount', total::text,
      'returned', returned, 'creditNoteNumber', credit_note_number,
      'paymentStatus', payment_status, 'cash', cash
    ) ORDER BY sold_on DESC) FROM history_q LIMIT 26 OFFSET p_offset), '[]'::jsonb),
    'suppliers', CASE WHEN manager THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name) ORDER BY name)
      FROM suppliers_q), '[]'::jsonb) ELSE '[]'::jsonb END,
    'customers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'stateCode', state_code) ORDER BY name)
      FROM customers_q), '[]'::jsonb),
    'taxEnabled', settings.tax_enabled,
    'priceTaxMode', settings.price_tax_mode,
    'stateCode', settings.state_code,
    'canManage', manager,
    'canPurchase', 'purchases' = ANY(modules),
    'canSell', 'sales' = ANY(modules),
    'canCrm', 'crm' = ANY(modules),
    'report', CASE WHEN manager THEN (SELECT jsonb_build_object(
      'grossSales', gross_sales::text,
      'netSales', (gross_sales - refunds_total)::text,
      'netTax', round(net_tax, 2)::text,
      'returnsTotal', refunds_total::text,
      'refundsTotal', refunds_total::text,
      'stockValue', round(stock_value, 2)::text,
      'supplierDues', supplier_dues::text
    ) FROM report_calc) ELSE NULL END,
    'hasMore', false
  ) INTO board;
  RETURN board;
END;
$$;
REVOKE ALL ON FUNCTION public.get_mobile_workspace(uuid, uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mobile_workspace(uuid, uuid, text, integer) TO authenticated;

CREATE FUNCTION public.get_mobile_invoice(
  p_organization_id uuid,
  p_store_id uuid,
  p_sale_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE
  invoice jsonb;
BEGIN
  PERFORM public.require_mobile_access(p_organization_id, p_store_id, ARRAY['owner', 'admin', 'staff']);

  SELECT jsonb_build_object(
    'saleId', s.id,
    'invoiceNumber', s.invoice_number,
    'soldOn', s.created_at,
    'customerName', s.customer_name_snapshot,
    'paymentStatus', s.payment_status,
    'taxableSubtotal', s.taxable_subtotal::text,
    'taxTotal', s.tax_total::text,
    'total', s.total::text,
    'lines', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'saleLineId', sl.id,
      'warrantyMonths', coalesce(mw.warranty_months, 0),
      'imei', iu.imei,
      'serialNumber', iu.serial_number,
      'returned', EXISTS (SELECT 1 FROM public.sale_return_lines srl
        WHERE srl.sale_line_id = sl.id AND srl.organization_id = sl.organization_id
          AND srl.store_id = sl.store_id),
      'unitPrice', sl.unit_price::text,
      'taxAmount', sl.tax_amount::text,
      'hsn', sl.hsn_snapshot,
      'productName', sl.product_name_snapshot
    ) ORDER BY sl.id) FROM public.sale_lines sl
    LEFT JOIN public.inventory_units iu ON iu.organization_id = sl.organization_id
      AND iu.store_id = sl.store_id AND iu.id = sl.inventory_unit_id
    LEFT JOIN public.mobile_warranties mw ON mw.sale_line_id = sl.id
    WHERE sl.organization_id = s.organization_id AND sl.store_id = s.store_id
      AND sl.sale_id = s.id), '[]'::jsonb)
  ) INTO invoice
  FROM public.sales s
  WHERE s.organization_id = p_organization_id AND s.store_id = p_store_id AND s.id = p_sale_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Mobile invoice not found' USING ERRCODE = '22023'; END IF;
  RETURN invoice;
END;
$$;
REVOKE ALL ON FUNCTION public.get_mobile_invoice(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_mobile_invoice(uuid, uuid, uuid) TO authenticated;
