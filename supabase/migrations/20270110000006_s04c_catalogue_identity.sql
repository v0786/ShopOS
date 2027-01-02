-- ==============================================================================
-- E04C (P05): Catalogue, units and barcode identity gaps
-- Additive migration. No existing migrations, tables, or rows are edited.
--
-- Adds tenant-scoped product identity layer on top of the shared products table:
--   * product_barcode_aliases: merchant-defined manufacturer/internal/custom
--     barcode/SKU aliases that resolve to a canonical product. Multiple aliases
--     may point to the same product; each alias is unique within a tenant.
--   * product_pack_conversions: pack/unit conversions between products
--     (e.g. 1 box = 10 strips), used to convert quantities across pack levels.
-- All writes are server-authoritative via trusted RPCs; direct DML is revoked
-- from authenticated roles. Scan/lookup uses resolve_product_by_barcode which
-- resolves barcode, SKU, or alias to a canonical product within the tenant.
-- ==============================================================================

-- Product barcode/SKU aliases (tenant-scoped identity).
CREATE TABLE IF NOT EXISTS public.product_barcode_aliases (
  alias_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (char_length(trim(code)) > 0),
  code_type text NOT NULL DEFAULT 'barcode' CHECK (code_type IN ('barcode','sku','internal')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE CASCADE
);

-- The scanner supplies a code without a type, so aliases share one namespace.
CREATE UNIQUE INDEX product_barcode_aliases_org_code_unique
  ON public.product_barcode_aliases (organization_id, lower(trim(code)));

-- Pack/unit conversions between products within a tenant.
CREATE TABLE IF NOT EXISTS public.product_pack_conversions (
  conversion_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  parent_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  child_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  conversion_factor numeric(14,4) NOT NULL CHECK (conversion_factor > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, parent_product_id, child_product_id),
  FOREIGN KEY (organization_id, parent_product_id)
    REFERENCES public.products(organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, child_product_id)
    REFERENCES public.products(organization_id, id) ON DELETE CASCADE
);

-- RLS default-deny on both tables.
ALTER TABLE public.product_barcode_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_pack_conversions ENABLE ROW LEVEL SECURITY;

CREATE POLICY product_barcode_aliases_select_member
  ON public.product_barcode_aliases FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY product_pack_conversions_select_member
  ON public.product_pack_conversions FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));

REVOKE ALL ON TABLE public.product_barcode_aliases, public.product_pack_conversions
  FROM anon, authenticated;
GRANT SELECT ON TABLE public.product_barcode_aliases, public.product_pack_conversions
  TO authenticated;

-- Resolve a barcode/SKU/alias to a canonical product within the tenant.
CREATE OR REPLACE FUNCTION public.resolve_product_by_barcode(
  p_organization_id uuid,
  p_code text
)
RETURNS TABLE (
  product_id uuid,
  organization_id uuid,
  name text,
  sku text,
  barcode text,
  default_selling_price numeric(14,2),
  default_purchase_price numeric(14,2),
  unit text,
  tracks_imei boolean,
  tracks_serial boolean,
  is_active boolean
)
LANGUAGE plpgsql
STABLE SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_code text := lower(trim(p_code));
BEGIN
  IF coalesce(v_code, '') = '' OR NOT public.is_active_member(p_organization_id) THEN
    RETURN;
  END IF;

  -- Prefer a product's own barcode, then its SKU, before consulting aliases.
  RETURN QUERY
  SELECT
    p.id, p.organization_id, p.name, p.sku, p.barcode,
    p.default_selling_price, p.default_purchase_price, p.unit,
    p.tracks_imei, p.tracks_serial, p.is_active
  FROM public.products p
  WHERE p.organization_id = p_organization_id
    AND (lower(trim(p.barcode)) = v_code OR lower(trim(p.sku)) = v_code)
    AND p.is_active = true
  ORDER BY CASE WHEN trim(p.barcode) = trim(p_code) THEN 0
                WHEN lower(trim(p.barcode)) = v_code THEN 1 ELSE 2 END, p.id
  LIMIT 1;
  IF FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.organization_id, p.name, p.sku, p.barcode,
    p.default_selling_price, p.default_purchase_price, p.unit,
    p.tracks_imei, p.tracks_serial, p.is_active
  FROM public.product_barcode_aliases a
  JOIN public.products p
    ON p.organization_id = a.organization_id
   AND p.id = a.product_id
  WHERE a.organization_id = p_organization_id
    AND lower(trim(a.code)) = v_code
    AND p.is_active = true;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_product_by_barcode(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_product_by_barcode(uuid, text)
  TO authenticated;

-- Add a product barcode alias (owner/admin only; enforced by RLS + helper).
CREATE OR REPLACE FUNCTION public.add_product_barcode_alias(
  p_organization_id uuid,
  p_product_id uuid,
  p_code text,
  p_code_type text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_alias_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Owner or admin authorization required' USING ERRCODE = '42501';
  END IF;
  IF p_code IS NULL OR char_length(trim(p_code)) = 0 THEN
    RAISE EXCEPTION 'Alias code is required' USING ERRCODE = '22023';
  END IF;
  IF p_code_type IS NULL OR p_code_type NOT IN ('barcode','sku','internal') THEN
    RAISE EXCEPTION 'Invalid alias code type' USING ERRCODE = '22023';
  END IF;

  -- Validate product belongs to the organization.
  IF NOT EXISTS (
    SELECT 1 FROM public.products
    WHERE id = p_product_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Product not found in organization' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.product_barcode_aliases(
    organization_id, product_id, code, code_type
  ) VALUES (
    p_organization_id, p_product_id, trim(p_code), p_code_type
  )
  RETURNING alias_id INTO v_alias_id;

  RETURN v_alias_id;
END;
$$;

REVOKE ALL ON FUNCTION public.add_product_barcode_alias(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_product_barcode_alias(uuid, uuid, text, text)
  TO authenticated;
