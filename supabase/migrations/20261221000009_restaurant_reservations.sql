-- Restaurant reservations: branch-scoped, conflict-safe booking lifecycle.
-- All writes go through SECURITY DEFINER RPCs; clients cannot bypass overlap checks.

CREATE TABLE IF NOT EXISTS public.restaurant_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  table_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  guest_name text NOT NULL CHECK (length(trim(guest_name)) BETWEEN 1 AND 120),
  guest_phone text NOT NULL DEFAULT '' CHECK (length(guest_phone) <= 40),
  party_size smallint NOT NULL CHECK (party_size BETWEEN 1 AND 40),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
  status text NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed','seated','completed','cancelled','no_show')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, store_id, table_id)
    REFERENCES public.restaurant_tables(organization_id, store_id, id) ON DELETE RESTRICT,
  CHECK (ends_at > starts_at),
  CHECK (ends_at - starts_at <= interval '8 hours')
);

CREATE INDEX IF NOT EXISTS restaurant_reservations_schedule_idx
  ON public.restaurant_reservations(organization_id, store_id, starts_at)
  WHERE status IN ('confirmed','seated');
CREATE INDEX IF NOT EXISTS restaurant_reservations_table_slot_idx
  ON public.restaurant_reservations(organization_id, store_id, table_id, starts_at, ends_at)
  WHERE status IN ('confirmed','seated');

ALTER TABLE public.restaurant_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_reservations FROM anon, authenticated;
GRANT SELECT ON public.restaurant_reservations TO authenticated;

DROP POLICY IF EXISTS restaurant_reservations_branch_read ON public.restaurant_reservations;
CREATE POLICY restaurant_reservations_branch_read
  ON public.restaurant_reservations FOR SELECT TO authenticated
  USING (public.has_store_access(organization_id, store_id));

CREATE OR REPLACE FUNCTION public.create_restaurant_reservation(
  p_organization_id uuid,
  p_store_id uuid,
  p_table_id uuid,
  p_idempotency_key uuid,
  p_guest_name text,
  p_guest_phone text,
  p_party_size integer,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing public.restaurant_reservations%ROWTYPE;
  v_table public.restaurant_tables%ROWTYPE;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_store_access(p_organization_id, p_store_id) THEN
    RAISE EXCEPTION 'Branch access required' USING ERRCODE='42501';
  END IF;
  IF p_idempotency_key IS NULL OR p_table_id IS NULL
    OR p_guest_name IS NULL OR length(trim(p_guest_name)) NOT BETWEEN 1 AND 120
    OR p_party_size IS NULL OR p_party_size NOT BETWEEN 1 AND 40
    OR p_starts_at IS NULL OR p_ends_at IS NULL OR p_ends_at <= p_starts_at
    OR p_ends_at - p_starts_at > interval '8 hours' THEN
    RAISE EXCEPTION 'Valid guest, table, party size and reservation time are required' USING ERRCODE='22023';
  END IF;

  -- Serialize identical retries even when they race from separate application workers.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text||':'||p_store_id::text||':reservation:'||p_idempotency_key::text,0));
  SELECT * INTO v_existing FROM public.restaurant_reservations
   WHERE organization_id=p_organization_id AND store_id=p_store_id
     AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('reservation_id',v_existing.id,'duplicate',true,'status',v_existing.status);
  END IF;

  -- Serialize competing reservations for the same table, then check overlapping intervals.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_organization_id::text||':'||p_store_id::text||':'||p_table_id::text,0));
  SELECT * INTO v_table FROM public.restaurant_tables
   WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_table_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Table not found in this branch' USING ERRCODE='22023'; END IF;
  IF p_party_size > v_table.seats THEN RAISE EXCEPTION 'Party size exceeds table capacity' USING ERRCODE='22023'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.restaurant_reservations r
     WHERE r.organization_id=p_organization_id AND r.store_id=p_store_id AND r.table_id=p_table_id
       AND r.status IN ('confirmed','seated')
       AND tstzrange(r.starts_at,r.ends_at,'[)') && tstzrange(p_starts_at,p_ends_at,'[)')
  ) THEN
    RAISE EXCEPTION 'This table is already reserved for the selected time' USING ERRCODE='23P01';
  END IF;

  INSERT INTO public.restaurant_reservations(
    organization_id,store_id,table_id,idempotency_key,guest_name,guest_phone,
    party_size,starts_at,ends_at,notes,created_by
  ) VALUES (
    p_organization_id,p_store_id,p_table_id,p_idempotency_key,trim(p_guest_name),
    coalesce(trim(p_guest_phone),''),p_party_size,p_starts_at,p_ends_at,
    coalesce(trim(p_notes),''),auth.uid()
  ) RETURNING id INTO v_id;

  UPDATE public.restaurant_tables SET status='reserved',updated_at=now()
   WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_table_id
     AND status='available';

  RETURN jsonb_build_object('reservation_id',v_id,'duplicate',false,'status','confirmed');
END;
$$;

CREATE OR REPLACE FUNCTION public.update_restaurant_reservation_status(
  p_organization_id uuid,
  p_store_id uuid,
  p_reservation_id uuid,
  p_status text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.restaurant_reservations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE='28000'; END IF;
  IF NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Branch access required' USING ERRCODE='42501';
  END IF;
  IF p_status NOT IN ('seated','completed','cancelled','no_show') THEN
    RAISE EXCEPTION 'Invalid reservation transition' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_row FROM public.restaurant_reservations
   WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_reservation_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reservation not found' USING ERRCODE='P0002'; END IF;
  IF v_row.status NOT IN ('confirmed','seated') THEN
    RAISE EXCEPTION 'Reservation is already closed' USING ERRCODE='22023';
  END IF;
  IF p_status='seated' AND v_row.status<>'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed reservations can be seated' USING ERRCODE='22023';
  END IF;
  UPDATE public.restaurant_reservations SET status=p_status,updated_at=now() WHERE id=p_reservation_id;
  IF p_status='seated' THEN
    UPDATE public.restaurant_tables SET status='occupied',updated_at=now()
     WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=v_row.table_id;
  END IF;
  IF p_status IN ('completed','cancelled','no_show') THEN
    UPDATE public.restaurant_tables t SET status='available',updated_at=now()
     WHERE t.organization_id=p_organization_id AND t.store_id=p_store_id AND t.id=v_row.table_id
       AND t.status='reserved'
       AND NOT EXISTS (
         SELECT 1 FROM public.restaurant_reservations r
          WHERE r.organization_id=p_organization_id AND r.store_id=p_store_id
            AND r.table_id=v_row.table_id AND r.id<>p_reservation_id
            AND r.status IN ('confirmed','seated')
            AND r.starts_at < now() + interval '1 day' AND r.ends_at > now()
       );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.create_restaurant_reservation(uuid,uuid,uuid,uuid,text,text,integer,timestamptz,timestamptz,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_restaurant_reservation(uuid,uuid,uuid,uuid,text,text,integer,timestamptz,timestamptz,text) TO authenticated;
REVOKE ALL ON FUNCTION public.update_restaurant_reservation_status(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_restaurant_reservation_status(uuid,uuid,uuid,text) TO authenticated;
