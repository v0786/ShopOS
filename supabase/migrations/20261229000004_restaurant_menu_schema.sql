-- ==============================================================================
-- P09 R01 — Restaurant & Cafe menu schema
--
-- Adds menu categories, modifier groups and recipe units on top of the shared
-- catalogue (E04 products) and stock ledger (E05). All changes are additive;
-- no existing columns or constraints are dropped. Writes go through trusted
-- RPCs / RLS; the service layer never trusts client-supplied organization IDs.
-- ==============================================================================

-- 2. Menu categories (tenant/branch scoped). Created first so the products FK can reference it.
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id)
);
CREATE INDEX IF NOT EXISTS menu_categories_org_store_idx ON public.menu_categories (organization_id, store_id, is_active);

-- 1. Menu-related columns on the shared products table (additive).
--    store_id scopes a menu item to a branch; available toggles visibility;
--    prep_time_minutes drives KOT/KDS scheduling; menu_category_id groups items.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS store_id uuid,
  ADD COLUMN IF NOT EXISTS available boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS prep_time_minutes integer NOT NULL DEFAULT 15 CHECK (prep_time_minutes >= 0),
  ADD COLUMN IF NOT EXISTS menu_category_id uuid;

CREATE INDEX IF NOT EXISTS products_store_idx ON public.products (organization_id, store_id);
CREATE INDEX IF NOT EXISTS products_available_idx ON public.products (organization_id, is_active, available);
CREATE INDEX IF NOT EXISTS products_menu_category_idx ON public.products (organization_id, menu_category_id);

-- Composite FK: product -> its branch (store) within the same organization.
ALTER TABLE public.products
  ADD CONSTRAINT products_store_fk
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id)
    ON DELETE SET NULL;

-- Composite FK: product -> its menu category within the same organization.
ALTER TABLE public.products
  ADD CONSTRAINT products_menu_category_fk
    FOREIGN KEY (organization_id, menu_category_id)
    REFERENCES public.menu_categories(organization_id, id)
    ON DELETE SET NULL;

-- 3. Modifier groups attached to a menu item.
CREATE TABLE IF NOT EXISTS public.modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  required boolean NOT NULL DEFAULT false,
  min_selection integer NOT NULL DEFAULT 0 CHECK (min_selection >= 0),
  max_selection integer NOT NULL DEFAULT 1 CHECK (max_selection >= min_selection),
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, menu_item_id)
    REFERENCES public.products(organization_id, id)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS modifier_groups_item_idx ON public.modifier_groups (organization_id, menu_item_id);

-- 4. Recipe units: ingredient consumption per menu item (shared stock products).
CREATE TABLE IF NOT EXISTS public.recipe_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity >= 0),
  unit text NOT NULL DEFAULT 'piece',
  wastage_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (wastage_percent >= 0 AND wastage_percent <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, menu_item_id)
    REFERENCES public.products(organization_id, id)
    ON DELETE CASCADE,
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id)
    ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS recipe_units_item_idx ON public.recipe_units (organization_id, menu_item_id);

-- 5. Row Level Security (default-deny, owner/admin manage, members read).
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_units ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members_read_menu_categories" ON public.menu_categories
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY "admins_manage_menu_categories" ON public.menu_categories
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY "members_read_modifier_groups" ON public.modifier_groups
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY "admins_manage_modifier_groups" ON public.modifier_groups
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

CREATE POLICY "members_read_recipe_units" ON public.recipe_units
  FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY "admins_manage_recipe_units" ON public.recipe_units
  FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- 6. Least-privilege grants: browser roles retain SELECT; writes are RPC/service-layer driven.
GRANT SELECT ON public.menu_categories, public.modifier_groups, public.recipe_units TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_categories, public.modifier_groups, public.recipe_units TO authenticated;

-- Keep timestamps consistent with the rest of the schema.
CREATE TRIGGER update_menu_categories_updated_at BEFORE UPDATE ON public.menu_categories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_modifier_groups_updated_at BEFORE UPDATE ON public.modifier_groups
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_recipe_units_updated_at BEFORE UPDATE ON public.recipe_units
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
