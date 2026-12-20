-- Phase 5: preserve expense history with auditable voids.
-- Existing expense rows remain posted. No financial record is physically deleted.

ALTER TABLE public.expenses
  ADD COLUMN status text NOT NULL DEFAULT 'posted'
    CHECK (status IN ('posted', 'voided')),
  ADD COLUMN void_reason text,
  ADD COLUMN voided_by uuid REFERENCES auth.users(id),
  ADD COLUMN voided_at timestamptz;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_void_metadata_check
  CHECK (
    (status = 'posted' AND void_reason IS NULL AND voided_by IS NULL AND voided_at IS NULL)
    OR
    (status = 'voided'
      AND void_reason IS NOT NULL
      AND char_length(trim(void_reason)) > 0
      AND voided_by IS NOT NULL
      AND voided_at IS NOT NULL)
  );

CREATE INDEX expenses_store_status_date_idx
  ON public.expenses (organization_id, store_id, status, expense_date DESC);

-- Disable the legacy hard-delete RPC before introducing the audited replacement.
REVOKE ALL ON FUNCTION public.delete_expense(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.void_expense(
  p_organization_id uuid,
  p_store_id uuid,
  p_expense_id uuid,
  p_reason text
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

  IF NOT public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only active organization owners or admins can void expenses' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE organization_id = p_organization_id
      AND id = p_store_id
      AND is_active = true
  ) OR NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Store access required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.has_workspace_entitlement(p_organization_id, 'reports') THEN
    RAISE EXCEPTION 'Workspace reports entitlement is unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_expense_id IS NULL THEN
    RAISE EXCEPTION 'Expense ID is required' USING ERRCODE = '22023';
  END IF;

  IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
    RAISE EXCEPTION 'A void reason of at least 3 characters is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_expense
  FROM public.expenses
  WHERE organization_id = p_organization_id
    AND store_id = p_store_id
    AND id = p_expense_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense not found in store' USING ERRCODE = '22023';
  END IF;

  IF v_expense.status <> 'posted' THEN
    RAISE EXCEPTION 'Expense has already been voided' USING ERRCODE = '22023';
  END IF;

  UPDATE public.expenses
  SET status = 'voided',
      void_reason = trim(p_reason),
      voided_by = auth.uid(),
      voided_at = now()
  WHERE id = v_expense.id
  RETURNING * INTO v_expense;

  RETURN v_expense;
END;
$$;

REVOKE ALL ON FUNCTION public.void_expense(uuid, uuid, uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.void_expense(uuid, uuid, uuid, text)
  TO authenticated;

COMMENT ON FUNCTION public.void_expense(uuid, uuid, uuid, text) IS
  'Voids an expense without deleting its financial history; requires owner/admin and a reason.';

NOTIFY pgrst, 'reload schema';
