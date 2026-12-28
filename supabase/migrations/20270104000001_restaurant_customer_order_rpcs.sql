-- ==============================================================================
-- P09 RQR-01 — Restaurant customer order RPCs.
--
-- Trusted RPCs for the customer QR ordering flow:
--   place_customer_order — guest places an order from a dining session;
--     validates the session, computes the total server-side from the menu,
--     posts a sale via post_sale, and records the customer order.
-- All writes validate server-side; no client-trusted prices or totals.
-- ==============================================================================

-- Place a customer order from an active dining session.
-- p_guest_token identifies the guest; p_customer_name is required;
-- p_customer_phone is optional; p_payment_method is 'cash' or 'upi'.
-- p_items is JSON: [{ product_id, quantity, modifier_selections, special_instructions }]
CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_guest_token text,
  p_customer_name text,
  p_customer_phone text DEFAULT NULL,
  p_payment_method text DEFAULT 'cash',
  p_items jsonb DEFAULT '[]'::jsonb,
  p_idempotency_key uuid DEFAULT gen_random_uuid()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_guest public.guest_sessions%ROWTYPE;
  v_session public.dining_sessions%ROWTYPE;
  v_organization_id uuid;
  v_store_id uuid;
  v_table_id uuid;
  v_sale_id uuid;
  v_order_id uuid;
  v_total numeric(14,2) := 0;
  v_item jsonb;
  v_product_id uuid;
  v_product_name text;
  v_unit_price numeric(14,2);
  v_quantity integer;
  v_modifier_selections jsonb;
  v_special_instructions text;
  v_request_hash text;
  v_sale_lines jsonb := '[]'::jsonb;
  v_is_taxable boolean;
  v_tax_rate numeric(5,2);
BEGIN
  -- Validate guest token.
  SELECT * INTO v_guest
  FROM public.guest_sessions
  WHERE guest_token = trim(p_guest_token)
    AND status = 'active'
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Guest session is not active or has expired');
  END IF;

  v_organization_id := v_guest.organization_id;
  v_store_id := v_guest.store_id;

  -- Validate dining session is open.
  SELECT * INTO v_session
  FROM public.dining_sessions
  WHERE id = v_guest.dining_session_id
    AND status = 'open'
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Dining session is not open or has expired');
  END IF;

  v_table_id := v_session.restaurant_table_id;

  -- Validate customer name.
  IF p_customer_name IS NULL OR trim(p_customer_name) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Customer name is required');
  END IF;

  -- Validate payment method.
  IF p_payment_method NOT IN ('cash', 'upi') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid payment method');
  END IF;

  -- Validate items.
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'At least one item is required');
  END IF;

  -- Build sale lines and compute total server-side from menu prices.
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    v_modifier_selections := coalesce(v_item->'modifier_selections', '{}'::jsonb);
    v_special_instructions := coalesce(v_item->>'special_instructions', '');

    IF NOT (v_quantity > 0) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Invalid quantity');
    END IF;

    -- Look up the product server-side (never trust client price).
    SELECT p.id, p.name, p.default_selling_price, p.gst_rate, p.is_taxable
    INTO v_product_id, v_product_name, v_unit_price, v_tax_rate, v_is_taxable
    FROM public.products p
    WHERE p.organization_id = v_organization_id
      AND p.store_id = v_store_id
      AND p.id = v_product_id
      AND p.is_active = true
      AND p.available = true
    LIMIT 1;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Product not available: ' || v_product_id::text);
    END IF;

    v_total := v_total + (v_unit_price * v_quantity);

    v_sale_lines := v_sale_lines || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product_id,
        'quantity', v_quantity,
        'unitPrice', v_unit_price,
        'taxRate', v_tax_rate,
        'isTaxable', v_is_taxable
      )
    );
  END LOOP;

  -- Post the sale via the trusted post_sale RPC (single-tender overload).
  -- p_customer_id = NULL means guest (no CRM customer record).
  SELECT public.post_sale(
    v_organization_id,
    v_store_id,
    NULL, -- p_customer_id
    trim(p_customer_name),
    coalesce(trim(p_customer_phone), ''),
    '', '', '', '', -- address, state_code, gstin
    p_idempotency_key,
    encode(sha256(convert_to(random()::text || clock_timestamp()::text, 'UTF8')), 'hex'), -- p_request_hash
    p_payment_method,
    v_sale_lines
  ) INTO v_sale_id;

  -- Record the customer order.
  INSERT INTO public.restaurant_customer_orders (
    organization_id, store_id, dining_session_id, guest_session_id,
    restaurant_table_id, sale_id, customer_name, customer_phone,
    payment_method, payment_status, kitchen_status, total,
    idempotency_key, request_hash
  ) VALUES (
    v_organization_id, v_store_id, v_session.id, v_guest.id,
    v_table_id, v_sale_id, trim(p_customer_name), coalesce(trim(p_customer_phone), ''),
    p_payment_method, 'recorded_unverified', 'pending', v_total,
    p_idempotency_key, encode(sha256(convert_to(random()::text || clock_timestamp()::text, 'UTF8')), 'hex')
  ) RETURNING id INTO v_order_id;

  -- Record order items (snapshot from menu).
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    v_modifier_selections := coalesce(v_item->'modifier_selections', '{}'::jsonb);
    v_special_instructions := coalesce(v_item->>'special_instructions', '');

    SELECT p.name, p.default_selling_price
    INTO v_product_name, v_unit_price
    FROM public.products p
    WHERE p.organization_id = v_organization_id
      AND p.store_id = v_store_id
      AND p.id = v_product_id
    LIMIT 1;

    INSERT INTO public.restaurant_customer_order_items (
      organization_id, store_id, order_id, product_id,
      product_name_snapshot, variant_snapshot, quantity,
      unit_price, total_price, modifier_selections, special_instructions
    ) VALUES (
      v_organization_id, v_store_id, v_order_id, v_product_id,
      v_product_name, '', v_quantity,
      v_unit_price, v_unit_price * v_quantity,
      v_modifier_selections, v_special_instructions
    );
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'sale_id', v_sale_id,
    'table_number', (SELECT table_number FROM public.restaurant_tables
                     WHERE organization_id = v_organization_id AND id = v_table_id LIMIT 1),
    'total', v_total,
    'payment_method', p_payment_method,
    'kitchen_status', 'pending'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_customer_order(text,text,text,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_customer_order(text,text,text,text,jsonb,uuid) TO anon, authenticated;

-- Confirm a customer order for the kitchen (cashier confirms cash payment).
CREATE OR REPLACE FUNCTION public.confirm_customer_order(
  p_order_id uuid,
  p_actor_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.restaurant_customer_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.restaurant_customer_orders
  WHERE id = p_order_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Order not found');
  END IF;

  -- Only owner/admin/staff of the org can confirm.
  PERFORM public.require_workspace_access(v_order.organization_id, v_order.store_id, 'sales', ARRAY['owner', 'admin']);

  IF v_order.payment_status <> 'recorded_unverified' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Order payment already processed');
  END IF;

  IF v_order.kitchen_status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Order already sent to kitchen');
  END IF;

  UPDATE public.restaurant_customer_orders
  SET payment_status = 'confirmed',
      kitchen_status = 'confirmed',
      confirmed_at = now()
  WHERE id = p_order_id;

  UPDATE public.restaurant_customer_order_items
  SET kitchen_status = 'preparing'
  WHERE order_id = p_order_id AND kitchen_status = 'pending';

  RETURN jsonb_build_object('ok', true, 'order_id', p_order_id, 'kitchen_status', 'confirmed');
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_customer_order(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_customer_order(uuid,uuid) TO authenticated;
