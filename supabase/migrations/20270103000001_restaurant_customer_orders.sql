-- ==============================================================================
-- P09 RQR-01 — Restaurant customer orders (QR ordering).
--
-- Additive. Links a dining/guest session to a posted sale so the cashier and
-- kitchen can see which table placed which order. Customer orders are
-- tenant/table/session isolated; all writes go through trusted RPCs.
-- ==============================================================================

-- Customer order header: one row per customer order placed from a table.
CREATE TABLE IF NOT EXISTS public.restaurant_customer_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  dining_session_id uuid NOT NULL,
  guest_session_id uuid NOT NULL,
  restaurant_table_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) > 0),
  customer_phone text,
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'upi')),
  payment_status text NOT NULL DEFAULT 'recorded_unverified'
    CHECK (payment_status IN ('recorded_unverified', 'confirmed', 'partially_refunded', 'refunded')),
  kitchen_status text NOT NULL DEFAULT 'pending'
    CHECK (kitchen_status IN ('pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled')),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  placed_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, dining_session_id)
    REFERENCES public.dining_sessions(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, guest_session_id)
    REFERENCES public.guest_sessions(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, restaurant_table_id)
    REFERENCES public.restaurant_tables(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, store_id, sale_id)
    REFERENCES public.sales(organization_id, store_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS restaurant_customer_orders_session_idx
  ON public.restaurant_customer_orders (organization_id, dining_session_id);
CREATE INDEX IF NOT EXISTS restaurant_customer_orders_table_idx
  ON public.restaurant_customer_orders (organization_id, restaurant_table_id, kitchen_status);
CREATE INDEX IF NOT EXISTS restaurant_customer_orders_sale_idx
  ON public.restaurant_customer_orders (organization_id, store_id, sale_id);

-- Order item snapshot: records what was ordered at the placed price.
CREATE TABLE IF NOT EXISTS public.restaurant_customer_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name_snapshot text NOT NULL CHECK (char_length(trim(product_name_snapshot)) > 0),
  variant_snapshot text NOT NULL DEFAULT '',
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  total_price numeric(14,2) NOT NULL CHECK (total_price >= 0),
  modifier_selections jsonb NOT NULL DEFAULT '{}'::jsonb,
  special_instructions text,
  kitchen_status text NOT NULL DEFAULT 'pending'
    CHECK (kitchen_status IN ('pending', 'preparing', 'ready', 'served', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id, order_id)
    REFERENCES public.restaurant_customer_orders(organization_id, store_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS restaurant_customer_order_items_order_idx
  ON public.restaurant_customer_order_items (organization_id, order_id, kitchen_status);

-- RLS: default-deny.
ALTER TABLE public.restaurant_customer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_customer_order_items ENABLE ROW LEVEL SECURITY;

-- Members read orders/items within their org.
CREATE POLICY restaurant_customer_orders_read ON public.restaurant_customer_orders FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY restaurant_customer_order_items_read ON public.restaurant_customer_order_items FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));

-- Staff/admin manage orders within their org (confirm, cancel, update kitchen status).
CREATE POLICY restaurant_customer_orders_manage ON public.restaurant_customer_orders FOR ALL TO authenticated
  USING (public.is_active_member(organization_id))
  WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY restaurant_customer_order_items_manage ON public.restaurant_customer_order_items FOR ALL TO authenticated
  USING (public.is_active_member(organization_id))
  WITH CHECK (public.is_active_member(organization_id));

-- Grants: authenticated roles read/manage; anon reads nothing directly (writes via RPC).
GRANT SELECT ON public.restaurant_customer_orders, public.restaurant_customer_order_items TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.restaurant_customer_orders, public.restaurant_customer_order_items TO authenticated;

-- Keep timestamps consistent.
CREATE TRIGGER update_restaurant_customer_orders_updated_at BEFORE UPDATE ON public.restaurant_customer_orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_restaurant_customer_order_items_updated_at BEFORE UPDATE ON public.restaurant_customer_order_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
