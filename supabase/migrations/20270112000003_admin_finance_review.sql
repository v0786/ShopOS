-- SA12. This register does not issue invoices, authorize payments or change E15.
create table public.portal_invoice_links (
  order_id uuid primary key references public.subscription_checkout_orders(id),
  reference text not null check(length(reference) between 1 and 120),
  actor uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index portal_external_reference on public.portal_invoice_links(lower(reference));
create table public.portal_refund_requests (
  id uuid primary key,
  order_id uuid not null references public.subscription_checkout_orders(id),
  amount_paise bigint not null check(amount_paise>0),
  reason text not null check(length(reason) between 5 and 500),
  actor uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  status text not null default 'Requested' check(status in ('Requested','Referred','Declined')),
  reviewer uuid references auth.users(id) check(reviewer<>actor),
  reviewed_at timestamptz,
  review_note text check(length(review_note) between 5 and 500),
  check((status='Requested' and reviewer is null and reviewed_at is null and review_note is null)
     or (status<>'Requested' and reviewer is not null and reviewed_at is not null and review_note is not null))
);
create unique index portal_open_refund on public.portal_refund_requests(order_id) where status<>'Declined';
alter table public.portal_invoice_links enable row level security;
alter table public.portal_refund_requests enable row level security;
revoke all on public.portal_invoice_links,public.portal_refund_requests from public,anon,authenticated;

-- Lock the authoritative order and require matching server-recorded evidence.
create function public.portal_captured_total(p_order uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare paid bigint;
begin
  if coalesce(public.portal_role(),'') not in ('founder','finance') then raise insufficient_privilege; end if;
  select c.total_paise into paid from public.subscription_checkout_orders c
    where c.id=p_order and c.status='captured' and c.captured_at is not null and
      exists(select from public.subscription_payment_events e where e.organization_id=c.organization_id
        and e.status='captured' and e.provider_order_id=c.provider_order_id
        and e.provider_payment_id=c.provider_payment_id and e.amount_paise=c.total_paise)
    for update;
  if paid is null then raise exception 'Capture required' using errcode='22023'; end if;
  return paid;
end $$;

create function public.portal_link_invoice(p_order uuid,p_reference text) returns boolean
language plpgsql security definer set search_path='' as $$
declare ref text:=trim(p_reference);
begin
  perform public.portal_captured_total(p_order);
  if coalesce(ref,'') !~ '^[a-zA-Z0-9][a-zA-Z0-9./_-]{0,119}$' then raise invalid_parameter_value; end if;
  if exists(select from public.portal_invoice_links where order_id=p_order and reference=ref) then return true; end if;
  insert into public.portal_invoice_links(order_id,reference,actor) values(p_order,ref,auth.uid());
  insert into public.portal_history(actor,action,subject,detail)
    values(auth.uid(),'external invoice linked',p_order,jsonb_build_object('reference',ref));
  return true;
end $$;

create function public.portal_request_refund(p_id uuid,p_order uuid,p_amount text,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare total bigint;
begin
  total:=public.portal_captured_total(p_order);
  if coalesce(p_amount,'') !~ '^[1-9][0-9]{0,18}$' or coalesce(length(trim(p_reason)),0) not between 5 and 500 then
    raise invalid_parameter_value;
  end if;
  if p_amount::numeric>total then raise invalid_parameter_value; end if;
  if exists(select from public.portal_refund_requests where id=p_id and order_id=p_order and actor=auth.uid()
    and amount_paise=p_amount::bigint and reason=trim(p_reason)) then return p_id; end if;
  insert into public.portal_refund_requests(id,order_id,amount_paise,reason,actor)
    values(p_id,p_order,p_amount::bigint,trim(p_reason),auth.uid());
  insert into public.portal_history(actor,action,subject,detail) values(auth.uid(),'refund requested',p_order,
    jsonb_build_object('request_id',p_id,'amount_paise',p_amount));
  return p_id;
end $$;

create function public.portal_review_refund(p_id uuid,p_outcome text,p_note text) returns boolean
language plpgsql security definer set search_path='' as $$
declare target_order uuid;
begin
  if coalesce(public.portal_role(),'') not in ('founder','finance') then raise insufficient_privilege; end if;
  if coalesce(p_outcome,'') not in ('Referred','Declined') or coalesce(length(trim(p_note)),0) not between 5 and 500 then
    raise invalid_parameter_value;
  end if;
  select order_id into target_order from public.portal_refund_requests where id=p_id and actor<>auth.uid();
  if not found then raise insufficient_privilege; end if;
  perform public.portal_captured_total(target_order);
  update public.portal_refund_requests set status=p_outcome,reviewer=auth.uid(),review_note=trim(p_note),reviewed_at=now()
    where id=p_id and status='Requested';
  if not found then
    if exists(select from public.portal_refund_requests where id=p_id and reviewer=auth.uid()
      and review_note=trim(p_note) and status=p_outcome) then return true; end if;
    raise exception 'Already reviewed';
  end if;
  insert into public.portal_history(actor,action,subject,detail)
    values(auth.uid(),'refund review',target_order,jsonb_build_object('request_id',p_id,'outcome',p_outcome));
  return true;
end $$;

create function public.portal_review_register(p_view text,p_page integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','finance') then raise insufficient_privilege; end if;
  if p_view='Requests' then
    return (select coalesce(jsonb_agg(q),'[]') from (
      select r.id,r.order_id,o.name,r.status,c.status as payment_status,r.amount_paise::text,r.reason,r.created_at,
        r.actor,r.reviewer,r.reviewed_at,r.review_note,r.actor<>auth.uid() and r.status='Requested' and c.status='captured' as can_review
      from public.portal_refund_requests r join public.subscription_checkout_orders c on c.id=r.order_id
        join public.organizations o on o.id=c.organization_id
      order by r.created_at desc,r.id limit 30 offset greatest(p_page,0)*30) q);
  elsif p_view in ('Invoices','Pending','Captured') then
    return (select coalesce(jsonb_agg(q),'[]') from (
      select c.id as order_id,o.name,c.plan_id,c.created_at,c.status as payment_status,c.total_paise::text,
        i.reference,i.created_at as linked_at
      from public.subscription_checkout_orders c join public.organizations o on o.id=c.organization_id
        left join public.portal_invoice_links i on i.order_id=c.id
      where case p_view when 'Invoices' then i.order_id is not null when 'Pending' then c.status='pending'
        else c.status='captured' and c.captured_at is not null and exists(select from public.subscription_payment_events e
          where e.organization_id=c.organization_id and e.status='captured' and e.provider_order_id=c.provider_order_id
            and e.provider_payment_id=c.provider_payment_id and e.amount_paise=c.total_paise) end
      order by c.created_at desc,c.id limit 30 offset greatest(p_page,0)*30) q);
  end if;
  raise invalid_parameter_value;
end $$;

revoke all on function public.portal_captured_total(uuid),public.portal_link_invoice(uuid,text),
  public.portal_request_refund(uuid,uuid,text,text),public.portal_review_refund(uuid,text,text),public.portal_review_register(text,int)
  from public,anon,authenticated;
grant execute on function public.portal_link_invoice(uuid,text),public.portal_request_refund(uuid,uuid,text,text),
  public.portal_review_refund(uuid,text,text),public.portal_review_register(text,int) to authenticated;
