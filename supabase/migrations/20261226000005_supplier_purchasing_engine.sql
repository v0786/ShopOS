-- E10: Supplier / purchasing engine
-- Additive migration. Extends suppliers and adds purchase returns + supplier ledger.
-- Atomic RPCs for purchase receipt (stock + payable) and purchase return (reverse).
-- D-007: stock ledger-driven; negative stock rejected by existing stock RPCs/guards.
-- D-010: owners/admins manage business records; staff only assigned branch records.

-- -----------------------------------------------------------------------------
-- 1. Extend suppliers (existing table) — additive only
-- -----------------------------------------------------------------------------
ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS state_code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS archive_reason text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'suppliers_archive_consistency') THEN
    ALTER TABLE public.suppliers
      ADD CONSTRAINT suppliers_archive_consistency
      CHECK (
        (is_archived = false AND archived_at IS NULL AND archived_by IS NULL)
        OR (is_archived = true AND archived_at IS NOT NULL AND archived_by IS NOT NULL)
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS suppliers_org_archived_name_idx
  ON public.suppliers (organization_id, is_archived, name);

-- -----------------------------------------------------------------------------
-- 2. Supplier ledger entries (append-only payable/credit history)
--    Positive amount = increases amount owed to supplier (payable).
--    Negative amount = decreases amount owed (payment/return/credit).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid REFERENCES public.stores(id) ON DELETE RESTRICT,
  supplier_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN (
    'purchase_receipt', 'purchase_return', 'payment', 'adjustment', 'opening_balance'
  )),
  source_type text NOT NULL,
  source_id uuid,
  amount numeric(14,2) NOT NULL CHECK (amount <> 0),
  currency_code text NOT NULL DEFAULT 'INR',
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT supplier_ledger_supplier_scope
    FOREIGN KEY (organization_id, supplier_id)
    REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT supplier_ledger_store_scope
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS supplier_ledger_supplier_created_idx
  ON public.supplier_ledger_entries (organization_id, supplier_id, created_at DESC);
CREATE INDEX IF NOT EXISTS supplier_ledger_store_created_idx
  ON public.supplier_ledger_entries (organization_id, store_id, created_at DESC);

ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.prevent_supplier_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Supplier ledger entries are immutable; create a compensating entry instead' USING ERRCODE = '23514';
END;
$$;

DROP TRIGGER IF EXISTS supplier_ledger_entries_immutable ON public.supplier_ledger_entries;
CREATE TRIGGER supplier_ledger_entries_immutable
  BEFORE UPDATE OR DELETE ON public.supplier_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_supplier_ledger_mutation();

REVOKE ALL ON FUNCTION public.prevent_supplier_ledger_mutation() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Purchase returns (branch-scoped)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchase_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  receipt_id uuid,
  return_number text NOT NULL,
  reason text NOT NULL DEFAULT '',
  total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  posted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  posted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  CONSTRAINT purchase_returns_store_scope
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT purchase_returns_supplier_scope
    FOREIGN KEY (organization_id, supplier_id)
    REFERENCES public.suppliers(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT purchase_returns_receipt_scope
    FOREIGN KEY (organization_id, store_id, receipt_id)
    REFERENCES public.stock_receipts(organization_id, store_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS purchase_returns_supplier_idx
  ON public.purchase_returns (organization_id, supplier_id, posted_at DESC);
CREATE INDEX IF NOT EXISTS purchase_returns_store_idx
  ON public.purchase_returns (organization_id, store_id, posted_at DESC);

CREATE TABLE IF NOT EXISTS public.purchase_return_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  return_id uuid NOT NULL,
  receipt_line_id uuid,
  product_id uuid NOT NULL,
  quantity numeric(14,4) NOT NULL CHECK (quantity > 0),
  unit_cost numeric(14,2) NOT NULL CHECK (unit_cost >= 0),
  line_amount numeric(14,2) NOT NULL CHECK (line_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  CONSTRAINT purchase_return_lines_return_scope
    FOREIGN KEY (organization_id, store_id, return_id)
    REFERENCES public.purchase_returns(organization_id, store_id, id) ON DELETE RESTRICT,
  CONSTRAINT purchase_return_lines_product_scope
    FOREIGN KEY (organization_id, product_id)
    REFERENCES public.products(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT purchase_return_lines_receipt_line_scope
    FOREIGN KEY (organization_id, store_id, receipt_line_id)
    REFERENCES public.stock_receipt_lines(organization_id, store_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS purchase_return_lines_return_idx
  ON public.purchase_return_lines (organization_id, store_id, return_id);
CREATE INDEX IF NOT EXISTS purchase_return_lines_product_idx
  ON public.purchase_return_lines (organization_id, product_id);

ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_return_lines ENABLE ROW LEVEL SECURITY;
