-- P12 / A05. Internal grants never imply membership of a merchant organization.
create table public.portal_staff (
  user_id uuid primary key references auth.users(id) on delete restrict,
  name text not null check(length(trim(name)) between 1 and 100),
  role text not null check(role in ('operations','sales_manager','sales','consultant','support','finance','technical','hr')),
  active boolean not null default true,
  department text not null default '' check(length(department)<=80),
  territory text not null default '' check(length(territory)<=100),
  manager uuid references public.portal_staff(user_id),
  target integer not null default 0 check(target>=0),
  check(manager is distinct from user_id)
);
create table public.portal_history (
  id bigint generated always as identity primary key,
  actor uuid not null references auth.users(id),
  action text not null,
  subject uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create trigger protect_portal_history before update or delete on public.portal_history
  for each row execute function public.prevent_audit_event_mutation();
create table public.portal_accounts (
  organization_id uuid primary key references public.organizations(id),
  representative uuid references public.portal_staff(user_id),
  verified boolean not null default false,
  follow_up date
);
alter table public.portal_staff enable row level security;
alter table public.portal_history enable row level security;
alter table public.portal_accounts enable row level security;
revoke all on public.portal_staff,public.portal_history,public.portal_accounts from public,anon,authenticated;

create function public.portal_role() returns text language sql stable security definer set search_path='' as $$
  select case when (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal')='aal2'
    and auth.uid() is not null then
    case when public.is_platform_admin() then 'founder'
    else (select role from public.portal_staff where user_id=auth.uid() and active) end end
$$;
create function public.portal_people() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'name',name,'role',role) order by name),'[]')
  from public.portal_staff where active and public.portal_role() is not null
$$;
-- Installation checks return a schema version only, never settings or business data.
create function public.portal_compatibility() returns integer language sql stable security definer set search_path='' as $$
  select case when to_regprocedure('public.portal_inbox_stats()') is not null
    and to_regprocedure('public.portal_review_register(text,integer)') is not null
    and to_regprocedure('public.portal_feedback_trends()') is not null
    and to_regclass('public.platform_sales_leads') is not null
    and to_regclass('public.subscription_checkout_orders') is not null then 1 else 0 end
$$;
revoke all on function public.portal_compatibility() from public;
grant execute on function public.portal_compatibility() to anon,authenticated;

create function public.portal_team() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','hr') then raise insufficient_privilege; end if;
  return coalesce((select jsonb_agg(to_jsonb(s) order by name) from public.portal_staff s),'[]');
end $$;
create function public.portal_save_staff(p_user uuid,p_name text,p_role text,p_active boolean,p_department text,
  p_territory text,p_manager uuid,p_target integer) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if public.portal_role() is distinct from 'founder' or exists(select 1 from public.platform_admins where user_id=p_user)
    then raise insufficient_privilege; end if;
  if not exists(select from jsonb_array_elements(current_setting('request.jwt.claims',true)::jsonb->'amr') a
    where a->>'method' in ('totp','mfa/totp') and abs(extract(epoch from clock_timestamp())-(a->>'timestamp')::numeric)<300)
    then raise insufficient_privilege; end if;
  -- Serialize hierarchy edits, so two managers cannot become each other's superior.
  lock table public.portal_staff in share row exclusive mode;
  if exists (with recursive chain as (
    select user_id,manager from public.portal_staff where user_id=p_manager
    union select s.user_id,s.manager from public.portal_staff s join chain c on s.user_id=c.manager)
    select from chain where user_id=p_user) then raise exception 'Invalid hierarchy'; end if;
  insert into public.portal_staff(user_id,name,role,active,department,territory,manager,target)
  values(p_user,trim(p_name),p_role,p_active,p_department,p_territory,p_manager,p_target)
  on conflict(user_id) do update set name=excluded.name,role=excluded.role,active=excluded.active,
    department=excluded.department,territory=excluded.territory,manager=excluded.manager,target=excluded.target;
  insert into public.portal_history(actor,action,subject,detail)
    values(auth.uid(),'staff access',p_user,jsonb_build_object('role',p_role,'active',p_active));
  return true;
end $$;

create function public.portal_activity(p_action text) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if public.portal_role() is null or p_action is null or p_action not in ('portal opened','check in','check out') then raise insufficient_privilege; end if;
  insert into public.portal_history(actor,action) values(auth.uid(),p_action);
  return true;
end $$;

create function public.portal_log() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(t order by created_at desc),'[]') from (
    select actor,action,subject,created_at,detail from public.portal_history
    where public.portal_role()='founder' or (actor=auth.uid() and public.portal_role() is not null)
      or (public.portal_role()='hr' and action in ('check in','check out'))
    union all
    select actor_id,action,organization_id,created_at,jsonb_build_object('reason',reason)
      from public.platform_action_audit where public.portal_role()='founder'
    order by created_at desc limit 100
  ) t
$$;
create function public.portal_save_account(p_org uuid,p_rep uuid,p_verified boolean,p_follow date,p_note text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','operations') then raise insufficient_privilege; end if;
  if coalesce(length(trim(p_note)),0) not between 5 and 500 or (p_rep is not null and not exists(
    select from public.portal_staff where active and user_id=p_rep and role in ('operations','sales_manager','consultant','sales','support')))
    then raise exception 'Invalid assignment or reason'; end if;
  insert into public.portal_accounts values(p_org,p_rep,p_verified,p_follow)
  on conflict(organization_id) do update set representative=p_rep,verified=p_verified,follow_up=p_follow;
  insert into public.portal_history(actor,action,subject,detail)
  values(auth.uid(),'account review',p_org,jsonb_build_object('representative',p_rep,'verified',p_verified,'follow_up',p_follow,'note',trim(p_note)));
  return true;
end $$;
create function public.portal_directory(p_search text,p_page integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text:=coalesce(public.portal_role(),'');
begin
  if r not in ('founder','operations','consultant','sales','support','sales_manager') then raise insufficient_privilege; end if;
  return coalesce((select jsonb_agg(t) from (
    select o.id,o.name,o.created_at,w.industry,w.owner_name,pr.phone,u.email,
      (select address from public.stores where organization_id=o.id order by id limit 1) as branch_address,s.plan_id,s.plan_version,
      public.subscription_effective_status(s) as status,s.trial_ends_at,s.paid_through,
      a.representative,a.verified,a.follow_up,
      (select count(*) from public.stores b where b.organization_id=o.id) branches,
      (select status from public.subscription_checkout_orders c where c.organization_id=o.id order by created_at desc limit 1) payment,
      (select jsonb_agg(h) from (select created_at,detail from public.portal_history
        where subject=o.id and action='account review' order by created_at desc limit 20) h) timeline
    from public.organizations o left join public.portal_accounts a on a.organization_id=o.id
      left join public.workspace_configuration w on w.organization_id=o.id
      left join public.profiles pr on pr.id=o.created_by left join auth.users u on u.id=o.created_by
      left join public.organization_subscriptions s on s.organization_id=o.id
    where (r in ('founder','operations') or a.representative=auth.uid())
      and strpos(lower(o.name||' '||o.id::text),lower(left(p_search,100)))>0
    order by o.created_at desc,o.id limit 25 offset greatest(0,p_page)*25
  ) t),'[]');
end $$;

create function public.portal_report(p_days integer,p_industry text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare since timestamptz:=now()-make_interval(days=>p_days);
begin
  if coalesce(public.portal_role(),'') not in ('founder','operations','finance') then raise insufficient_privilege; end if;
  if p_days is null or p_days not in (7,30,90,365) then raise exception 'Invalid range'; end if;
  return (with cohort as (
    select o.id,o.created_at,public.subscription_effective_status(s) status,s.paid_through,v.annual_base_amount amount,
      coalesce(c.disabled,false) disabled
    from public.organizations o left join public.workspace_configuration w on o.id=w.organization_id
    left join public.organization_subscriptions s on s.organization_id=o.id
    left join public.subscription_plan_versions v on (s.plan_id,s.plan_version)=(v.plan_id,v.version)
    left join public.platform_workspace_controls c on o.id=c.organization_id
    where p_industry='' or w.industry=p_industry
  ) select jsonb_build_object(
    'total',count(*),'active',count(*) filter(where not disabled and status in ('trialing','active')),
    'trials',count(*) filter(where status='trialing'),'paid',count(*) filter(where status='active'),
    'expired',count(*) filter(where status='expired'),'renewals',count(*) filter(where status='active' and paid_through<=now()+interval '30 days'),
    'new',count(*) filter(where created_at>=since),
    'previous',count(*) filter(where created_at>=since-make_interval(days=>p_days) and created_at<since),
    'arr',case when count(*) filter(where status='active' and amount is null)=0 then coalesce(sum(amount) filter(where status='active'),0)::text end,
    'collections',(select (coalesce(sum(total_paise),0)/100.0)::text from public.subscription_checkout_orders ck join cohort x on x.id=ck.organization_id
      where ck.status='captured' and ck.captured_at>=since),
    'trend',(select jsonb_agg(n order by bucket) from (
      select i.bucket,count(c.id) n from generate_series(0,6) i(bucket)
      left join cohort c on c.created_at>=since+(now()-since)*i.bucket/7 and c.created_at<since+(now()-since)*(i.bucket+1)/7 group by i.bucket) k)
  ) from cohort);
end $$;

create function public.portal_finance(p_view text,p_page integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare skip_rows integer:=greatest(0,p_page)*30;
begin
  if coalesce(public.portal_role(),'') not in ('founder','finance') then raise insufficient_privilege; end if;
  if p_view='Subscriptions' then
    return (select coalesce(jsonb_agg(t),'[]') from (
      select p.name,v.version,p.is_active and p.current_version=v.version as current_version,v.annual_base_amount::text as annual_inr,
        v.gst_rate,v.gst_treatment,v.feature_entitlements from public.subscription_plan_versions v
        join public.subscription_plans p using(plan_id) order by p.name,v.version desc limit 30 offset skip_rows) t);
  elsif p_view='Commissions' then
    return (select coalesce(jsonb_agg(t),'[]') from (
      select created_at,organization_id,event_type,commission_amount::text amount_inr,paid,paid_at
      from public.platform_commission_ledger order by created_at desc,id limit 30 offset skip_rows) t);
  elsif p_view in ('Payments','Refunds') then
    return (select coalesce(jsonb_agg(t),'[]') from (
      select ck.created_at,o.name,ck.id,ck.plan_id,ck.status,(ck.total_paise/100.0)::numeric(18,2)::text amount_inr,ck.captured_at,
        exists(select from public.subscription_payment_events ev where ev.organization_id=ck.organization_id
          and ev.provider_order_id=ck.provider_order_id and ev.provider_payment_id=ck.provider_payment_id
          and ev.amount_paise=ck.total_paise and ev.status=ck.status) event_matched
      from public.subscription_checkout_orders ck join public.organizations o on o.id=ck.organization_id
      where p_view='Payments' or ck.status='refunded' order by ck.created_at desc,ck.id limit 30 offset skip_rows) t);
  else raise exception 'Invalid view'; end if;
end $$;

do $$
declare f regprocedure;
begin
  foreach f in array array[
    'public.portal_role()'::regprocedure,'public.portal_people()'::regprocedure,'public.portal_team()'::regprocedure,
    'public.portal_save_staff(uuid,text,text,boolean,text,text,uuid,integer)'::regprocedure,'public.portal_activity(text)'::regprocedure,
    'public.portal_log()'::regprocedure,'public.portal_save_account(uuid,uuid,boolean,date,text)'::regprocedure,
    'public.portal_directory(text,integer)'::regprocedure,'public.portal_report(integer,text)'::regprocedure,
    'public.portal_finance(text,integer)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
    execute format('grant execute on function %s to authenticated',f);
  end loop;
end $$;

-- Do not prompt ordinary merchants to enroll an authenticator for the internal site.
create function public.portal_candidate() returns boolean language sql stable security definer set search_path='' as $$
  select public.is_platform_admin() or exists(select from public.portal_staff where active and user_id=auth.uid())
$$;
revoke all on function public.portal_candidate() from public,anon;
grant execute on function public.portal_candidate() to authenticated;

create function public.portal_health() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','technical') then raise insufficient_privilege; end if;
  return jsonb_build_object('database','Connected','api','Responding','checked_at',now(),
    'active_files_bytes',(select coalesce(sum(size_bytes),0) from public.file_objects where status='active'),
    'failed_notifications',(select count(*) from public.notification_outbox where status='failed'),
    'pending_notifications',(select count(*) from public.notification_outbox where status='pending'));
end $$;
revoke all on function public.portal_health() from public,anon;
grant execute on function public.portal_health() to authenticated;
