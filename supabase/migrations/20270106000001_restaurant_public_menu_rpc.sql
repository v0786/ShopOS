-- ==============================================================================
-- P09 RQR — Public menu RPC for QR customer ordering.
--
-- Additive. get_public_menu(p_session_code) lets an anonymous customer
-- browse the active, available menu for the store behind an open dining
-- session, using only the session code (no database identifiers exposed to
-- the client). All prices are returned as server-authoritative paise and are
-- re-validated at order time; the client never sets prices.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_public_menu(p_session_code text)
RETURNS TABLE (
  product_id text,
  name text,
  description text,
  category text,
  price_paise numeric,
  available boolean,
  prep_time_minutes integer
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
    p.prep_time_minutes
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
