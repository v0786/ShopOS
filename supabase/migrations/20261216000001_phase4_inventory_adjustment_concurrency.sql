-- Serialize inventory adjustments for the same organization, store, and product.
-- This protects the first adjustment, where there is no inventory row to lock yet.
CREATE OR REPLACE FUNCTION public.adjust_store_inventory(
  p_organization_id uuid,
  p_store_id uuid,
  p_product_id uuid,
  p_quantity_delta integer,
  p_reason text,
  p_reorder_level integer DEFAULT NULL,
  p_selling_price numeric DEFAULT NULL,
  p_is_available boolean DEFAULT NULL
)
RETURNS public.store_inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product public.products;
  v_current_qty integer;
  v_next_qty integer;
  v_inventory public.store_inventory;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can adjust inventory' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'inventory') THEN
    RAISE EXCEPTION 'Workspace inventory entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'Product ID is required' USING ERRCODE = '22023';
  END IF;
  IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Quantity delta must be non-zero' USING ERRCODE = '22023';
  END IF;
  IF p_reason IS NULL OR char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Adjustment reason is required' USING ERRCODE = '22023';
  END IF;
  IF p_reorder_level IS NOT NULL AND p_reorder_level < 0 THEN
    RAISE EXCEPTION 'Reorder level must be non-negative' USING ERRCODE = '22023';
  END IF;
  IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
    RAISE EXCEPTION 'Selling price must be non-negative' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE organization_id = p_organization_id
    AND id = p_product_id
    AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active product not found in organization' USING ERRCODE = '22023';
  END IF;

  -- Row locks cannot serialize concurrent first adjustments because the row is absent.
  -- Hash collisions only serialize unrelated adjustments; they cannot merge tenant keys.
  PERFORM pg_advisory_xact_lock(hashtextextended(
    p_organization_id::text || ':' || p_store_id::text || ':' || p_product_id::text,
    0
  ));

  SELECT quantity_on_hand INTO v_current_qty
  FROM public.store_inventory
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND product_id = p_product_id
  FOR UPDATE;

  v_next_qty := coalesce(v_current_qty, 0) + p_quantity_delta;
  IF v_next_qty < 0 THEN
    RAISE EXCEPTION 'Insufficient stock for inventory adjustment' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.store_inventory (
    organization_id, store_id, product_id, quantity_on_hand,
    reorder_level, selling_price, purchase_price, is_available
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, v_next_qty,
    coalesce(p_reorder_level, 0),
    coalesce(p_selling_price, v_product.default_selling_price),
    v_product.default_purchase_price,
    coalesce(p_is_available, true)
  )
  ON CONFLICT (organization_id, store_id, product_id) DO UPDATE
  SET quantity_on_hand = v_next_qty,
      reorder_level = coalesce(p_reorder_level, public.store_inventory.reorder_level),
      selling_price = coalesce(p_selling_price, public.store_inventory.selling_price),
      is_available = coalesce(p_is_available, public.store_inventory.is_available),
      updated_at = now()
  RETURNING * INTO v_inventory;

  INSERT INTO public.stock_movements (
    organization_id, store_id, product_id, quantity_delta,
    movement_type, source_type, source_id, reason, actor_id
  ) VALUES (
    p_organization_id, p_store_id, p_product_id, p_quantity_delta,
    'adjustment', 'inventory_adjustment', p_product_id, trim(p_reason), auth.uid()
  );

  RETURN v_inventory;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_store_inventory(uuid,uuid,uuid,integer,text,integer,numeric,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_store_inventory(uuid,uuid,uuid,integer,text,integer,numeric,boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
