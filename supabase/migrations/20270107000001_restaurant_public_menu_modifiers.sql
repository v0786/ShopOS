-- ==============================================================================
-- P09 RQR — Extend public menu RPC with modifier groups for customization.
--
-- Additive. get_public_menu now also returns modifier groups per menu item so
-- customers can customize dishes (size, crust, toppings, spice, instructions,
-- etc.) before adding to cart. Modifier pricing comes from the server and is
-- re-validated at order time; the client never sets prices.
--
-- Anonymous customers may read modifier groups for active, available menu
-- items so the public menu can render customization options.
-- ==============================================================================

GRANT SELECT ON public.modifier_groups TO anon;

CREATE POLICY public_modifier_groups_menu_read ON public.modifier_groups FOR SELECT TO anon
  USING (EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.organization_id = modifier_groups.organization_id
      AND p.id = modifier_groups.menu_item_id
      AND p.is_active = true
      AND p.available = true
  ));

DROP FUNCTION IF EXISTS public.get_public_menu(text);

CREATE OR REPLACE FUNCTION public.get_public_menu(p_session_code text)
RETURNS TABLE (
  product_id text,
  name text,
  description text,
  category text,
  price_paise numeric,
  available boolean,
  prep_time_minutes integer,
  modifier_groups jsonb
)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id::text,
    p.name,
    coalesce(p.description, ''),
    mc.name,
    p.default_selling_price,
    p.available,
    p.prep_time_minutes,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', mg.id,
          'name', mg.name,
          'required', mg.required,
          'minSelection', mg.min_selection,
          'maxSelection', mg.max_selection,
          'options', mg.options
        )
        ORDER BY mg.name
      ) FILTER (WHERE mg.id IS NOT NULL)
      FROM public.modifier_groups mg
      WHERE mg.organization_id = p.organization_id
        AND mg.menu_item_id = p.id
    ), '[]'::jsonb) AS modifier_groups
  FROM public.dining_sessions ds
  JOIN public.products p
    ON p.organization_id = ds.organization_id
   AND p.store_id = ds.store_id
   AND p.is_active = true
   AND p.available = true
  LEFT JOIN public.menu_categories mc
    ON mc.organization_id = p.organization_id
   AND mc.id = p.menu_category_id
  WHERE ds.session_code = p_session_code
    AND ds.status = 'open'
    AND (ds.expires_at IS NULL OR ds.expires_at > now());
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_menu(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_menu(text) TO anon, authenticated;
