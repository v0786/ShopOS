CREATE TABLE public.mobile_repair_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  sale_line_id uuid,
  file_id uuid,
  device text NOT NULL CHECK (length(device) BETWEEN 1 AND 160),
  device_condition text NOT NULL CHECK (length(device_condition) BETWEEN 1 AND 500),
  issue text NOT NULL CHECK (length(issue) BETWEEN 1 AND 500),
  accessories text NOT NULL CHECK (length(accessories) <= 500),
  technician_id uuid,
  estimate numeric(14,2) CHECK (estimate >= 0),
  status text NOT NULL DEFAULT 'received' CHECK (status IN
    ('received','estimated','approved','in_progress','ready','delivered','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, store_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id),
  FOREIGN KEY (organization_id, customer_id) REFERENCES public.customers(organization_id, id),
  FOREIGN KEY (organization_id, store_id, sale_line_id) REFERENCES public.sale_lines(organization_id, store_id, id),
  FOREIGN KEY (organization_id, technician_id) REFERENCES public.organization_memberships(organization_id, user_id),
  FOREIGN KEY (organization_id, file_id) REFERENCES public.file_objects(organization_id, id),
  CHECK (status IN ('received','cancelled') OR (estimate IS NOT NULL AND technician_id IS NOT NULL))
);
CREATE INDEX mobile_repair_branch_history ON public.mobile_repair_jobs
  (organization_id, store_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX mobile_repair_open_job ON public.mobile_repair_jobs (sale_line_id)
  WHERE sale_line_id IS NOT NULL AND status NOT IN ('delivered','cancelled');

CREATE TABLE public.mobile_repair_events (
  event_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL,
  store_id uuid NOT NULL,
  job_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  action text NOT NULL,
  resulting_status text NOT NULL,
  note text CHECK (length(note) BETWEEN 1 AND 500),
  technician_id uuid,
  product_id uuid,
  product_name text,
  quantity numeric(14,0) CHECK (quantity > 0),
  adjustment_id uuid UNIQUE REFERENCES public.inventory_adjustments(id),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id, job_id)
    REFERENCES public.mobile_repair_jobs(organization_id, store_id, id),
  FOREIGN KEY (organization_id, product_id) REFERENCES public.products(organization_id, id),
  FOREIGN KEY (organization_id, technician_id) REFERENCES public.organization_memberships(organization_id, user_id),
  CHECK (action <> 'part' OR (adjustment_id IS NOT NULL AND quantity IS NOT NULL AND product_id IS NOT NULL))
);
CREATE INDEX mobile_repair_history ON public.mobile_repair_events (job_id, event_no);
ALTER TABLE public.mobile_repair_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mobile_repair_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mobile_repair_jobs, public.mobile_repair_events FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mobile_repair_events_immutable BEFORE UPDATE OR DELETE ON public.mobile_repair_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_event_mutation();

CREATE FUNCTION public.guard_mobile_repair_return()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.sale_lines line
    JOIN public.mobile_products product USING (organization_id, product_id)
    WHERE line.organization_id = NEW.organization_id AND line.store_id = NEW.store_id
      AND line.id = NEW.sale_line_id AND line.inventory_unit_id IS NOT NULL FOR UPDATE OF line;
  IF FOUND AND EXISTS (SELECT FROM public.mobile_repair_jobs
      WHERE sale_line_id = NEW.sale_line_id AND status NOT IN ('delivered','cancelled')) THEN
    RAISE EXCEPTION 'Device has an open repair' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_mobile_repair_return() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER mobile_repair_return BEFORE INSERT ON public.sale_return_lines
  FOR EACH ROW EXECUTE FUNCTION public.guard_mobile_repair_return();

CREATE FUNCTION public.mobile_repair_technicians(p_organization_id uuid, p_store_id uuid)
RETURNS TABLE(id uuid, name text) LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT member.user_id, coalesce(profile.full_name,
    CASE WHEN member.user_id = org.created_by THEN nullif(trim(config.owner_name),'') END,
    initcap(member.role)||' · '||right(member.user_id::text,8))
  FROM public.organization_memberships member
  JOIN public.organizations org ON org.id = member.organization_id
  LEFT JOIN public.workspace_configuration config ON config.organization_id = member.organization_id
  LEFT JOIN public.profiles profile ON profile.id = member.user_id
  WHERE member.organization_id = p_organization_id AND member.status = 'active'
    AND (member.role IN ('owner','admin') OR EXISTS (
      SELECT FROM public.store_assignments assignment
      WHERE assignment.organization_id = member.organization_id AND assignment.user_id = member.user_id
        AND assignment.store_id = p_store_id
    ));
$$;
REVOKE ALL ON FUNCTION public.mobile_repair_technicians(uuid,uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.post_mobile_repair(
  p_organization_id uuid, p_store_id uuid, p_idempotency_key uuid, p_command jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := public.require_mobile_access(p_organization_id,p_store_id,ARRAY['owner','admin']);
  modules text[] := public.workspace_modules(p_organization_id);
  operation text := p_command->>'action';
  fingerprint text;
  prior public.mobile_repair_events%ROWTYPE;
  job public.mobile_repair_jobs%ROWTYPE;
  previous_status text;
  evidence text;
  part_id uuid;
  part_name text;
  part_count numeric;
  adjustment jsonb;
BEGIN
  IF NOT ('crm' = ANY(modules)) THEN
    RAISE EXCEPTION 'Customer access required' USING ERRCODE = '42501';
  END IF;
  IF operation IS NULL OR operation NOT IN
      ('create','estimate','assign','approve','start','part','ready','deliver','cancel') THEN
    RAISE EXCEPTION 'Invalid repair action' USING ERRCODE = '22023';
  END IF;
  fingerprint := public.stock_request_hash(p_idempotency_key,actor::text,p_command);
  PERFORM pg_advisory_xact_lock(hashtextextended('repair:' || p_idempotency_key::text,0));
  SELECT * INTO prior FROM public.mobile_repair_events
    WHERE organization_id = p_organization_id AND store_id = p_store_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF prior.request_hash <> fingerprint THEN
      RAISE EXCEPTION 'Repair request changed' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('jobId',prior.job_id,'status',prior.resulting_status,'duplicate',true);
  END IF;

  IF operation IN ('approve','cancel') THEN
    evidence := nullif(regexp_replace(p_command->>'note','^[[:space:]]+|[[:space:]]+$','','g'),'');
    IF evidence IS NULL OR jsonb_typeof(p_command->'note') <> 'string' OR length(evidence)>500 THEN
      RAISE EXCEPTION 'A customer approval reference or cancellation reason is required' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF operation = 'create' THEN
    job.customer_id := (p_command->>'customerId')::uuid;
    job.sale_line_id := (p_command->>'saleLineId')::uuid;
    job.file_id := (p_command->>'fileId')::uuid;
    IF EXISTS (SELECT FROM unnest(ARRAY['device','condition','issue']) field
        WHERE jsonb_typeof(p_command->field) IS DISTINCT FROM 'string'
          OR p_command->>field !~ '[^[:space:]]' OR length(trim(p_command->>field)) > 500)
       OR length(trim(p_command->>'device')) > 160 OR length(trim(p_command->>'accessories')) > 500
       OR coalesce(jsonb_typeof(p_command->'accessories'),'string') <> 'string' THEN
      RAISE EXCEPTION 'Invalid device, condition, accessories or problem' USING ERRCODE = '22023';
    END IF;
    PERFORM 1 FROM public.customers WHERE organization_id = p_organization_id AND id = job.customer_id
      AND NOT is_archived AND (store_id = p_store_id OR store_id IS NULL) FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invalid repair customer' USING ERRCODE = '22023'; END IF;
    IF job.file_id IS NOT NULL THEN
      PERFORM 1 FROM public.file_objects WHERE organization_id = p_organization_id AND store_id = p_store_id
        AND id = job.file_id AND status = 'active' AND purpose IN ('customer_document','other') FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invalid attachment' USING ERRCODE = '22023'; END IF;
    END IF;
    IF job.sale_line_id IS NOT NULL THEN
      IF NOT ('sales' = ANY(modules)) THEN
        RAISE EXCEPTION 'Sales access required' USING ERRCODE = '42501';
      END IF;
      PERFORM 1 FROM public.sale_lines line
        JOIN public.sales sale ON sale.id = line.sale_id
        JOIN public.mobile_products product ON product.organization_id = line.organization_id
          AND product.product_id = line.product_id
        WHERE line.organization_id = p_organization_id AND line.store_id = p_store_id
          AND line.id = job.sale_line_id AND line.inventory_unit_id IS NOT NULL
          AND sale.customer_id = job.customer_id AND sale.payment_status <> 'cancelled' FOR UPDATE OF line;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invalid device sale' USING ERRCODE = '22023'; END IF;
      IF EXISTS (SELECT FROM public.sale_return_lines WHERE sale_line_id = job.sale_line_id) THEN
        RAISE EXCEPTION 'Device already returned' USING ERRCODE = '23514';
      END IF;
    END IF;
    INSERT INTO public.mobile_repair_jobs (
      organization_id, store_id, customer_id, sale_line_id, file_id, device, device_condition, issue, accessories
    ) VALUES (
      p_organization_id,p_store_id,job.customer_id,job.sale_line_id,job.file_id,trim(p_command->>'device'),
      trim(p_command->>'condition'),trim(p_command->>'issue'),coalesce(trim(p_command->>'accessories'),'')
    ) RETURNING * INTO job;
  ELSE
    SELECT * INTO job FROM public.mobile_repair_jobs WHERE organization_id = p_organization_id
      AND store_id = p_store_id AND id = (p_command->>'jobId')::uuid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Unknown repair' USING ERRCODE = '22023'; END IF;
    previous_status := job.status;
    IF operation = 'estimate' AND job.status = 'received' THEN
      IF coalesce(p_command->>'amount','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' THEN
        RAISE EXCEPTION 'Invalid estimate amount' USING ERRCODE = '22023';
      END IF;
      job.estimate := (p_command->>'amount')::numeric;
      job.technician_id := (p_command->>'technicianId')::uuid;
      job.status := 'estimated';
    ELSIF operation = 'assign' AND job.status IN ('estimated','approved','in_progress') THEN
      job.technician_id := (p_command->>'technicianId')::uuid;
    ELSIF operation = 'approve' AND job.status = 'estimated' THEN
      job.status := 'approved';
    ELSIF operation = 'start' AND job.status = 'approved' THEN
      job.status := 'in_progress';
    ELSIF operation = 'part' AND job.status = 'in_progress' THEN
      part_id := (p_command->>'productId')::uuid;
      IF coalesce(p_command->>'quantity','') !~ '^[1-9][0-9]{0,9}$' THEN
        RAISE EXCEPTION 'Parts require positive whole pieces' USING ERRCODE = '22023';
      END IF;
      part_count := (p_command->>'quantity')::numeric;
      SELECT product.name INTO part_name FROM public.products product
        JOIN public.mobile_products mobile ON mobile.organization_id = product.organization_id
          AND mobile.product_id = product.id
        WHERE product.organization_id = p_organization_id AND product.id = part_id AND product.is_active
          AND NOT product.tracks_imei AND NOT product.tracks_serial AND NOT product.is_service FOR SHARE OF product;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invalid spare part' USING ERRCODE = '22023'; END IF;
    ELSIF operation = 'ready' AND job.status = 'in_progress' THEN
      job.status := 'ready';
    ELSIF operation = 'deliver' AND job.status = 'ready' THEN
      job.status := 'delivered';
    ELSIF operation = 'cancel' AND job.status IN ('received','estimated','approved','in_progress')
      AND NOT EXISTS (SELECT FROM public.mobile_repair_events WHERE job_id = job.id AND action = 'part') THEN
      job.status := 'cancelled';
    ELSE
      RAISE EXCEPTION 'Repair action unavailable in this state' USING ERRCODE = '23514';
    END IF;
    IF operation IN ('estimate','assign','approve','start','part','ready') AND NOT EXISTS (
      SELECT FROM public.mobile_repair_technicians(p_organization_id,p_store_id) technician
      WHERE technician.id = job.technician_id
    ) THEN
      RAISE EXCEPTION 'Active branch technician required' USING ERRCODE = '22023';
    END IF;
    IF operation = 'part' THEN
      adjustment := public.adjust_stock_quantity(p_organization_id,p_store_id,part_id,-part_count,
        'adjustment','Repair ' || job.id::text,gen_random_uuid(),fingerprint);
    END IF;
    UPDATE public.mobile_repair_jobs SET status = job.status,estimate = job.estimate,technician_id = job.technician_id
      WHERE id = job.id;
  END IF;
  INSERT INTO public.mobile_repair_events (
    organization_id, store_id, job_id, idempotency_key, request_hash, actor_id, action, resulting_status,
    note, technician_id, product_id, product_name, quantity, adjustment_id
  ) VALUES (
    p_organization_id,p_store_id,job.id,p_idempotency_key,fingerprint,actor,operation,job.status,
    evidence,job.technician_id,part_id,part_name,part_count,(adjustment->>'adjustment_id')::uuid
  );
  PERFORM public.append_audit_event(p_organization_id,p_store_id,'mobile_repair',job.id,operation,
    jsonb_build_object('status',previous_status),
    jsonb_build_object('status',job.status,'adjustment_id',adjustment->>'adjustment_id'),
    'Repair lifecycle',actor);
  RETURN jsonb_build_object('jobId',job.id,'status',job.status,'duplicate',false);
EXCEPTION WHEN invalid_text_representation THEN
  RAISE EXCEPTION 'Invalid repair reference' USING ERRCODE = '22023';
END;
$$;
REVOKE ALL ON FUNCTION public.post_mobile_repair(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.post_mobile_repair(uuid,uuid,uuid,jsonb) TO authenticated;

CREATE FUNCTION public.get_mobile_repairs(
  p_organization_id uuid, p_store_id uuid, p_search text DEFAULT '', p_offset integer DEFAULT 0
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE
  manager boolean := public.has_org_role(p_organization_id,ARRAY['owner','admin']);
  modules text[] := public.workspace_modules(p_organization_id);
  needle text := lower(trim(coalesce(p_search,'')));
  board jsonb;
BEGIN
  PERFORM public.require_mobile_access(p_organization_id,p_store_id,ARRAY['owner','admin','staff']);
  IF NOT ('crm' = ANY(modules)) THEN
    RAISE EXCEPTION 'Customer access required' USING ERRCODE = '42501';
  END IF;
  IF length(needle) > 100 OR p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'Invalid repair search' USING ERRCODE = '22023';
  END IF;
  WITH technicians AS MATERIALIZED (
    SELECT * FROM public.mobile_repair_technicians(p_organization_id,p_store_id) WHERE manager
  ), page AS MATERIALIZED (
    SELECT job.*, customer.name AS customer_name, unit.imei, unit.serial_number,
      line.id AS visible_line, attachment.id AS visible_file, attachment.original_name,
      technician.name AS technician_name
    FROM public.mobile_repair_jobs job
    JOIN public.customers customer ON customer.id = job.customer_id AND customer.organization_id = job.organization_id
    LEFT JOIN public.sale_lines line ON line.id = job.sale_line_id AND 'sales' = ANY(modules)
    LEFT JOIN public.inventory_units unit ON unit.id = line.inventory_unit_id
      AND unit.organization_id = job.organization_id AND unit.store_id = job.store_id
    LEFT JOIN public.file_objects attachment ON manager AND attachment.id = job.file_id
      AND attachment.store_id = job.store_id AND attachment.status = 'active'
    LEFT JOIN technicians technician ON technician.id = job.technician_id
    WHERE job.organization_id = p_organization_id AND job.store_id = p_store_id
      AND (manager OR (customer.store_id = p_store_id AND NOT customer.is_archived))
      AND strpos(lower(concat_ws(' ',job.id,customer.name,job.device,unit.imei,unit.serial_number)),needle)>0
    ORDER BY job.created_at DESC, job.id DESC LIMIT 26 OFFSET p_offset
  )
  SELECT jsonb_build_object(
    'hasMore',(SELECT count(*)>25 FROM page),
    'jobs',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id',job.id,'customerId',job.customer_id,'customerName',job.customer_name,
      'device',job.device,'condition',job.device_condition,'issue',job.issue,'accessories',job.accessories,
      'saleLineId',job.visible_line,'imei',job.imei,'serialNumber',job.serial_number,
      'fileId',job.visible_file,'fileName',job.original_name,'technicianId',CASE WHEN manager THEN job.technician_id END,
      'technicianName',job.technician_name,'amount',job.estimate::text,'status',job.status,'createdAt',job.created_at,
      'history',(SELECT jsonb_agg(jsonb_build_object(
        'action',event.action,'at',event.recorded_at,'note',CASE WHEN manager THEN event.note END,
        'productName',event.product_name,'quantity',event.quantity::text
      ) ORDER BY event.event_no) FROM public.mobile_repair_events event WHERE event.job_id = job.id)
    ) ORDER BY job.created_at DESC,job.id DESC)
    FROM (SELECT * FROM page ORDER BY created_at DESC,id DESC LIMIT 25) job),'[]'::jsonb),
    'technicians',coalesce((SELECT jsonb_agg(to_jsonb(technician) ORDER BY technician.name, technician.id)
      FROM technicians technician),'[]'::jsonb),
    'files',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',original_name) ORDER BY created_at DESC,id)
      FROM public.file_objects WHERE manager AND organization_id = p_organization_id AND store_id = p_store_id
        AND status = 'active' AND purpose IN ('customer_document','other')),'[]'::jsonb)
  ) INTO board;
  RETURN board;
END;
$$;
REVOKE ALL ON FUNCTION public.get_mobile_repairs(uuid,uuid,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_mobile_repairs(uuid,uuid,text,integer) TO authenticated;
