-- Phase 4: preserve expense audit history through voids instead of hard deletes.
-- Additive and backward-compatible: the legacy delete_expense RPC now records a void.

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'posted'
    CHECK (status IN ('posted', 'voided')),
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS void_reason text;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_void_metadata_check
  CHECK (
    (status = 'posted' AND voided_at IS NULL AND voided_by IS NULL)
    OR
    (status = 'voided' AND voided_at IS NOT NULL AND voided_by IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS expenses_active_store_date_idx
  ON public.expenses (organization_id, store_id, expense_date DESC)
  WHERE status = 'posted';

CREATE OR REPLACE FUNCTION public.void_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_expense_id uuid,
  p_reason text DEFAULT 'Voided by an authorized administrator'
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expense public.expenses;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  IF NOT public.has_org_role(p_organization_id, ARRAY['owner','admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can void expenses' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id AND id = p_store_id AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_workspace_entitlement(p_organization_id, 'reports') THEN
    RAISE EXCEPTION 'Workspace reports entitlement is unavailable' USING ERRCODE = '42501';
  END IF;
  IF p_expense_id IS NULL OR p_reason IS NULL OR char_length(trim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'Expense ID and void reason are required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.expenses
  SET status = 'voided',
      voided_at = now(),
      voided_by = auth.uid(),
      void_reason = trim(p_reason)
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_expense_id
    AND status = 'posted'
  RETURNING * INTO v_expense;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Posted expense not found in store or already voided' USING ERRCODE = '22023';
  END IF;
  RETURN v_expense;
END;
$$;

REVOKE ALL ON FUNCTION public.void_expense(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.void_expense(uuid, uuid, uuid, text) TO authenticated;

-- Preserve compatibility for older clients without permitting destructive deletion.
CREATE OR REPLACE FUNCTION public.delete_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_expense_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.void_expense(
    p_organization_id,
    p_store_id,
    p_expense_id,
    'Voided through legacy delete action'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_expense(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_expense(uuid, uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
