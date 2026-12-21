-- Independent station tickets for restaurant KDS.
-- Tickets are generated atomically from order lines and progress independently per prep station.

CREATE TABLE public.restaurant_kitchen_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  order_id uuid NOT NULL,
  station_name text NOT NULL CHECK (length(trim(station_name)) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','preparing','ready','served','cancelled')),
  queued_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id,store_id,id),
  UNIQUE (organization_id,store_id,order_id,station_name),
  FOREIGN KEY (organization_id,store_id,order_id)
    REFERENCES public.restaurant_orders(organization_id,store_id,id) ON DELETE CASCADE
);

CREATE TABLE public.restaurant_kitchen_ticket_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  ticket_id uuid NOT NULL,
  order_line_id uuid NOT NULL,
  item_name_snapshot text NOT NULL,
  quantity numeric(10,2) NOT NULL CHECK (quantity > 0),
  notes text NOT NULL DEFAULT '',
  UNIQUE (organization_id,store_id,ticket_id,order_line_id),
  FOREIGN KEY (organization_id,store_id,ticket_id)
    REFERENCES public.restaurant_kitchen_tickets(organization_id,store_id,id) ON DELETE CASCADE,
  FOREIGN KEY (order_line_id) REFERENCES public.restaurant_order_lines(id) ON DELETE CASCADE
);

CREATE INDEX restaurant_kitchen_ticket_queue_idx
  ON public.restaurant_kitchen_tickets(organization_id,store_id,status,queued_at);
CREATE INDEX restaurant_kitchen_ticket_order_idx
  ON public.restaurant_kitchen_tickets(organization_id,store_id,order_id);

ALTER TABLE public.restaurant_kitchen_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_kitchen_ticket_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY restaurant_kitchen_tickets_branch_read ON public.restaurant_kitchen_tickets
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
CREATE POLICY restaurant_kitchen_ticket_lines_branch_read ON public.restaurant_kitchen_ticket_lines
  FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));
GRANT SELECT ON public.restaurant_kitchen_tickets,public.restaurant_kitchen_ticket_lines TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.restaurant_kitchen_tickets,public.restaurant_kitchen_ticket_lines FROM authenticated,anon;

CREATE OR REPLACE FUNCTION public.create_restaurant_kitchen_ticket_for_line()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_station text; v_ticket_id uuid;
BEGIN
  SELECT coalesce(nullif(trim(m.prep_station),''),'Kitchen') INTO v_station
  FROM public.restaurant_menu_items m
  WHERE m.organization_id=NEW.organization_id AND m.id=NEW.menu_item_id;
  v_station:=coalesce(v_station,'Kitchen');
  INSERT INTO public.restaurant_kitchen_tickets(organization_id,store_id,order_id,station_name)
  VALUES(NEW.organization_id,NEW.store_id,NEW.order_id,v_station)
  ON CONFLICT (organization_id,store_id,order_id,station_name)
  DO UPDATE SET station_name=EXCLUDED.station_name
  RETURNING id INTO v_ticket_id;

  INSERT INTO public.restaurant_kitchen_ticket_lines(
    organization_id,store_id,ticket_id,order_line_id,item_name_snapshot,quantity
  ) VALUES(NEW.organization_id,NEW.store_id,v_ticket_id,NEW.id,NEW.item_name_snapshot,NEW.quantity)
  ON CONFLICT (organization_id,store_id,ticket_id,order_line_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER restaurant_order_line_kitchen_ticket
AFTER INSERT ON public.restaurant_order_lines
FOR EACH ROW EXECUTE FUNCTION public.create_restaurant_kitchen_ticket_for_line();
REVOKE ALL ON FUNCTION public.create_restaurant_kitchen_ticket_for_line() FROM PUBLIC,anon,authenticated;

-- Backfill open orders created before this migration so they are not stranded
-- without station tickets after rollout.
INSERT INTO public.restaurant_kitchen_tickets(
  organization_id,store_id,order_id,station_name,status,queued_at,started_at,ready_at
)
SELECT o.organization_id,o.store_id,o.id,
  coalesce(nullif(trim(m.prep_station),''),'Kitchen'),
  CASE o.status WHEN 'ready' THEN 'ready' WHEN 'preparing' THEN 'preparing' ELSE 'queued' END,
  o.created_at,
  CASE WHEN o.status IN ('preparing','ready') THEN o.updated_at ELSE NULL END,
  CASE WHEN o.status='ready' THEN o.updated_at ELSE NULL END
FROM public.restaurant_orders o
JOIN public.restaurant_order_lines l
  ON l.organization_id=o.organization_id AND l.store_id=o.store_id AND l.order_id=o.id
JOIN public.restaurant_menu_items m
  ON m.organization_id=l.organization_id AND m.id=l.menu_item_id
WHERE o.status IN ('placed','preparing','ready')
GROUP BY o.organization_id,o.store_id,o.id,m.prep_station,o.status,o.created_at,o.updated_at
ON CONFLICT (organization_id,store_id,order_id,station_name) DO NOTHING;

INSERT INTO public.restaurant_kitchen_ticket_lines(
  organization_id,store_id,ticket_id,order_line_id,item_name_snapshot,quantity
)
SELECT l.organization_id,l.store_id,t.id,l.id,l.item_name_snapshot,l.quantity
FROM public.restaurant_order_lines l
JOIN public.restaurant_orders o
  ON o.organization_id=l.organization_id AND o.store_id=l.store_id AND o.id=l.order_id
JOIN public.restaurant_menu_items m
  ON m.organization_id=l.organization_id AND m.id=l.menu_item_id
JOIN public.restaurant_kitchen_tickets t
  ON t.organization_id=l.organization_id AND t.store_id=l.store_id AND t.order_id=l.order_id
 AND t.station_name=coalesce(nullif(trim(m.prep_station),''),'Kitchen')
WHERE o.status IN ('placed','preparing','ready')
ON CONFLICT (organization_id,store_id,ticket_id,order_line_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.update_restaurant_kitchen_ticket_status(
  p_organization_id uuid,p_store_id uuid,p_ticket_id uuid,p_status text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_ticket public.restaurant_kitchen_tickets%ROWTYPE; v_order_status text; v_ready boolean; v_all_served boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_store_access(p_organization_id,p_store_id) THEN
    RAISE EXCEPTION 'Branch access required' USING ERRCODE='42501';
  END IF;
  IF p_status NOT IN ('preparing','ready','cancelled') THEN
    RAISE EXCEPTION 'Invalid kitchen ticket transition' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_ticket FROM public.restaurant_kitchen_tickets
   WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kitchen ticket not found' USING ERRCODE='P0002'; END IF;
  SELECT status INTO v_order_status FROM public.restaurant_orders
   WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=v_ticket.order_id FOR UPDATE;
  IF v_order_status IS NULL OR v_order_status IN ('served','cancelled') THEN
    RAISE EXCEPTION 'Order is already closed' USING ERRCODE='23514';
  END IF;
  IF NOT (
    (v_ticket.status='queued' AND p_status IN ('preparing','cancelled')) OR
    (v_ticket.status='preparing' AND p_status IN ('ready','cancelled'))
  ) THEN
    RAISE EXCEPTION 'Invalid kitchen ticket state transition' USING ERRCODE='23514';
  END IF;
  UPDATE public.restaurant_kitchen_tickets SET status=p_status,
    started_at=CASE WHEN p_status='preparing' THEN coalesce(started_at,now()) ELSE started_at END,
    ready_at=CASE WHEN p_status='ready' THEN now() ELSE ready_at END,
    updated_at=now()
   WHERE id=p_ticket_id;

  SELECT NOT EXISTS (
    SELECT 1 FROM public.restaurant_kitchen_tickets
    WHERE organization_id=p_organization_id AND store_id=p_store_id AND order_id=v_ticket.order_id
      AND status NOT IN ('ready','served')
  ) INTO v_ready;
  IF v_ready AND v_order_status IN ('placed','preparing') THEN
    UPDATE public.restaurant_orders SET status='ready',updated_at=now()
     WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=v_ticket.order_id;
  ELSIF p_status='preparing' AND v_order_status='placed' THEN
    UPDATE public.restaurant_orders SET status='preparing',updated_at=now()
     WHERE organization_id=p_organization_id AND store_id=p_store_id AND id=v_ticket.order_id;
  END IF;
  RETURN jsonb_build_object('order_ready',v_ready,'ticket_status',p_status);
END $$;
REVOKE ALL ON FUNCTION public.update_restaurant_kitchen_ticket_status(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_restaurant_kitchen_ticket_status(uuid,uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_restaurant_order_tickets_served()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.status='served' AND OLD.status<>'served' THEN
    UPDATE public.restaurant_kitchen_tickets SET status='served',served_at=now(),updated_at=now()
     WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND order_id=NEW.id
       AND status='ready';
  ELSIF NEW.status='cancelled' AND OLD.status<>'cancelled' THEN
    UPDATE public.restaurant_kitchen_tickets SET status='cancelled',updated_at=now()
     WHERE organization_id=NEW.organization_id AND store_id=NEW.store_id AND order_id=NEW.id
       AND status IN ('queued','preparing','ready');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER restaurant_order_ticket_closeout
AFTER UPDATE OF status ON public.restaurant_orders
FOR EACH ROW EXECUTE FUNCTION public.mark_restaurant_order_tickets_served();
REVOKE ALL ON FUNCTION public.mark_restaurant_order_tickets_served() FROM PUBLIC,anon,authenticated;
