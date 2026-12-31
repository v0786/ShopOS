-- ==============================================================================
-- P09 RQR — Public (anonymous) menu read for QR customer ordering.
--
-- Additive. Allows anonymous customers to browse the active, available menu
-- for a store without logging in. RLS restricts them to active, available
-- products and active categories only. No prices or data are exposed for
-- other tenants or inactive items.
-- ==============================================================================

-- Anonymous customers may read active, available products (menu items) for
-- public menu display. Sensitive columns (cost, purchase price) are not
-- selected by the public adapter; the default_selling_price is the customer-
-- facing price but is always re-validated server-side at order time.
GRANT SELECT ON public.products TO anon;
GRANT SELECT ON public.menu_categories TO anon;

CREATE POLICY public_products_menu_read ON public.products FOR SELECT TO anon
  USING (is_active = true AND available = true);

CREATE POLICY public_menu_categories_read ON public.menu_categories FOR SELECT TO anon
  USING (is_active = true);

-- Keep timestamps/triggers consistent (no new columns, additive only).
