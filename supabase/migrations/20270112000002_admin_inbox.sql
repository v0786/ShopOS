-- SA08/SA13. Pre-registration requests do not have a tenant or a staff identity.
-- Existing DB05 leads keep their canonical tenant record. Private intake, work
-- queue, notes and merchant replies must never inherit its tenant SELECT policy.
create table public.portal_cases (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lead','request','feedback','ticket')),
  category text not null,
  organization_id uuid references public.organizations(id) on delete restrict,
  lead_id uuid unique references public.platform_sales_leads(id) on delete cascade,
  author uuid references auth.users(id) on delete restrict,
  details jsonb not null check (jsonb_typeof(details)='object'),
  rating smallint check (rating between 1 and 5),
  stage text not null default 'New',
  assignee uuid references auth.users(id) on delete restrict,
  priority text not null default 'Normal' check (priority in ('Low','Normal','High','Urgent')),
  follow_up timestamptz,
  meeting timestamptz,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  revision int not null default 1
);
create index portal_case_queue on public.portal_cases(kind,created_at desc);
create index portal_case_author on public.portal_cases(author,organization_id);
create index portal_case_contact on public.portal_cases((details->>'phone'),created_at desc);

create table public.portal_case_events (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.portal_cases(id) on delete cascade,
  actor uuid not null references auth.users(id) on delete restrict,
  event text not null,
  body text not null check (length(body)<=3000),
  occurred_at timestamptz not null default clock_timestamp()
);
create index portal_case_thread on public.portal_case_events(case_id,id);
create table public.portal_case_images (
  case_id uuid primary key references public.portal_cases(id) on delete cascade,
  png bytea not null check (octet_length(png) between 32 and 524288 and
    substring(png from 1 for 8)=decode('89504e470d0a1a0a','hex'))
);
alter table public.portal_cases enable row level security;
alter table public.portal_case_events enable row level security;
alter table public.portal_case_images enable row level security;
revoke all on public.portal_cases, public.portal_case_events, public.portal_case_images from public,anon,authenticated;

-- Existing and subsequent DB05 entries use the same work queue. The display
-- data is derived from the lead on read, never copied into the intake payload.
create function public.portal_queue_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.portal_cases(kind,category,lead_id,organization_id,details,assignee,stage,created_at)
  values ('lead',new.source,new.id,new.organization_id,'{}',new.assigned_to,initcap(new.status),new.created_at);
  return new;
end $$;
revoke all on function public.portal_queue_lead() from public,anon,authenticated;
create trigger portal_new_lead after insert on public.platform_sales_leads
  for each row execute function public.portal_queue_lead();
insert into public.portal_cases(kind,category,lead_id,organization_id,details,assignee,stage,created_at)
select 'lead',source,id,organization_id,'{}',assigned_to,initcap(status),created_at
from public.platform_sales_leads on conflict(lead_id) do nothing;

-- Strict allowlist shared by public requests and manual sales entry. Only
-- the private manual entry path can set an employee or attach a tenant.
create function public.portal_enquiry(p_details jsonb,p_id uuid,p_manual boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
<<form>>
declare
  -- Manual submissions require a staff role.
  r text;
  contact text:=trim(p_details->>'contact');
  phone text:=regexp_replace(p_details->>'phone','[^0-9]','','g');
  email text:=lower(trim(p_details->>'email'));
  category text:=p_details->>'category';
  payload jsonb;
  org uuid;
begin
  if p_manual is null or p_id is null or octet_length(p_details::text)>6000
     or coalesce(length(contact),0) not between 2 and 100
     or coalesce(length(phone),0) not between 8 and 15
     or coalesce(email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or coalesce(length(trim(p_details->>'business')),0) not between 2 and 160
     or coalesce(length(trim(p_details->>'description')),0) not between 3 and 2000
     or coalesce(p_details->>'website','')<>'' then
    raise exception 'Invalid enquiry' using errcode='22023';
  end if;
  if p_manual then
    r:=public.portal_role();
    if coalesce(r,'') not in ('founder','operations','sales_manager','sales','consultant') then
      raise exception 'Denied' using errcode='42501';
    end if;
    if r in ('founder','operations','sales_manager') then org:=nullif(p_details->>'organization_id','')::uuid; end if;
    if coalesce(category,'') not in ('Referral','Walk-in','Phone','Campaign','Other') then raise exception 'Invalid source'; end if;
  elsif coalesce(category,'') not in ('Demo','Contact sales','Onboarding','Callback','Upgrade','Business enquiry') then
    raise exception 'Invalid category' using errcode='22023';
  end if;
  payload:=jsonb_build_object('contact',contact,'business',trim(p_details->>'business'),'phone',phone,'email',email,
    'industry',p_details->>'industry','city',p_details->>'city','state',p_details->>'state','pin',p_details->>'pin',
    'branches',p_details->>'branches','plan',p_details->>'plan','description',trim(p_details->>'description'));

  perform pg_advisory_xact_lock(70231,1);
  if exists(select from public.portal_cases c where c.id=p_id and c.details=payload and c.category=form.category
    and c.kind=case when p_manual then 'lead' else 'request' end and c.author is not distinct from case when p_manual then auth.uid() end
    and c.organization_id is not distinct from org) then return p_id; end if;
  if (not p_manual and (select count(*) from public.portal_cases c where c.kind='request' and c.created_at > now()-interval '1 minute')>=40)
     or (select count(*) from public.portal_cases c where c.details->>'phone'=phone and c.created_at>now()-interval '1 hour'
         and c.kind=case when p_manual then 'lead' else 'request' end)>=4
     or exists(select from public.portal_cases c where c.details->>'phone'=phone and c.category=form.category
       and c.kind=case when p_manual then 'lead' else 'request' end and c.created_at>now()-interval '1 day') then
    raise exception 'Duplicate or quota reached' using errcode='P0001';
  end if;
  insert into public.portal_cases(id,kind,category,details,author,assignee,organization_id)
  values(p_id,case when p_manual then 'lead' else 'request' end,category,payload,case when p_manual then auth.uid() end,
         case when r in ('sales','consultant') then auth.uid() end,org);
  return p_id;
end $$;

create function public.portal_feedback(p_org uuid,p_id uuid,p_category text,p_description text,
  p_module text,p_rating int,p_png text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  payload jsonb;
begin
  if not coalesce(public.is_active_member(p_org),false) then raise exception 'Denied' using errcode='42501'; end if;
  if coalesce(p_category,'') not in ('Support ticket','General feedback','Bug','Feature request','User experience',
     'Performance','Billing','Complaint','Suggestion','Appreciation') or coalesce(length(trim(p_description)),0) not between 3 and 3000
     or length(p_module)>100 or length(p_png)>699052 then raise exception 'Invalid feedback' using errcode='22023'; end if;
  payload:=jsonb_build_object('module',p_module,'description',trim(p_description),
    'business',(select name from public.organizations where id=p_org));
  perform pg_advisory_xact_lock(70231,hashtext(auth.uid()::text));
  if exists(select from public.portal_cases where id=p_id and organization_id=p_org and author=auth.uid()
    and details=payload and category=p_category and rating is not distinct from p_rating and
    (select png from public.portal_case_images where case_id=p_id) is not distinct from decode(p_png,'base64')) then return p_id; end if;
  if (select count(*) from public.portal_cases where author=auth.uid() and created_at>now()-interval '1 hour')>=12 then
    raise exception 'Quota reached';
  end if;
  insert into public.portal_cases(id,kind,category,author,organization_id,details,rating)
    values(p_id,case when p_category='Support ticket' then 'ticket' else 'feedback' end,p_category,auth.uid(),p_org,payload,p_rating);
  if p_png is not null then
    insert into public.portal_case_images values(p_id,decode(p_png,'base64'));
  end if;
  return p_id;
end $$;

create function public.portal_can_work(p_kind text,p_assignee uuid,p_role text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_role in ('founder','operations') or
    case when p_kind in ('lead','request') then
      p_role='sales_manager' or (p_role in ('sales','consultant') and p_assignee=auth.uid())
    else p_role='support' and p_assignee=auth.uid() end,false)
$$;

create function public.portal_inbox_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'leads',count(*) filter(where kind in ('lead','request')),
    'pending',count(*) filter(where kind='request' and stage='New'),
    'converted',count(*) filter(where kind in ('lead','request') and stage='Converted'),
    'tickets',count(*) filter(where kind='ticket' and stage not in ('Resolved','Closed')),
    'rating',round(avg(rating),2))
  from public.portal_cases where public.portal_can_work(kind,assignee,(select public.portal_role()))
$$;

create function public.portal_inbox(p_page text,p_search text default '',p_offset int default 0,p_stage text default '')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r text:=public.portal_role();
begin
  if r is null then raise exception 'Denied' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(row_data),'[]') from (
    select c.*,coalesce(l.idetails,c.details) as record
    from public.portal_cases c
    left join lateral (select jsonb_build_object('contact',contact_name,'business',o.name,'industry',s.industry,
      'email',contact_email,'phone',contact_phone,'description',notes) idetails
      from public.platform_sales_leads s join public.organizations o on o.id=s.organization_id where s.id=c.lead_id) l on true
    where public.portal_can_work(c.kind,c.assignee,r) and case p_page
      when 'Connection Requests' then c.kind='request'
      when 'Follow-ups' then c.kind in ('lead','request') and follow_up is not null
      when 'Meetings' then c.kind in ('lead','request') and meeting is not null
      when 'Feedback' then c.kind='feedback'
      when 'Feature Requests' then c.kind='feedback' and category='Feature request'
      when 'Support Tickets' then c.kind='ticket'
      when 'Leads' then c.kind in ('lead','request')
      when 'Sales Pipeline' then c.kind in ('lead','request') else false end
      and (p_stage='' or c.stage=p_stage)
      and (p_search='' or strpos(lower(concat(c.id,c.category,coalesce(l.idetails,c.details)::text,c.organization_id)),lower(p_search))>0)
    order by case p_page when 'Follow-ups' then follow_up when 'Meetings' then meeting end,
      c.created_at desc,c.id limit 51 offset greatest(0,p_offset)
  ) row_data);
end $$;

create function public.portal_case_detail(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select from public.portal_cases c where c.id=p_id and public.portal_can_work(c.kind,c.assignee,(select public.portal_role()))) then
    raise exception 'Denied' using errcode='42501';
  end if;
  return jsonb_build_object(
    'events',(select coalesce(jsonb_agg(e order by e.id),'[]') from public.portal_case_events e where case_id=p_id),
    'image',(select encode(png,'base64') from public.portal_case_images where case_id=p_id));
end $$;

create function public.portal_case_update(p_id uuid,p_revision int,p_change jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  r text:=public.portal_role();
  c public.portal_cases;
  v_assignee uuid:=nullif(p_change->>'assignee','')::uuid;
  next_stage text:=p_change->>'stage';
  activity text:=p_change->>'activity';
  message text:=trim(p_change->>'message');
  sales boolean;
  org uuid:=nullif(p_change->>'organization_id','')::uuid;
begin
  select * into c from public.portal_cases where id=p_id for update;
  if not found or not public.portal_can_work(c.kind,c.assignee,r) then
    raise exception 'Denied' using errcode='42501';
  end if;
  if c.revision is distinct from p_revision then raise exception 'Refresh this item' using errcode='40001'; end if;
  sales:=c.kind in ('lead','request');
  if next_stage is null or (sales and next_stage not in ('New','Contacted','Qualified','Demo Scheduled','Demo Completed','Proposal Sent','Converted','Lost'))
    or (not sales and next_stage not in ('New','Under Review','Planned','In Progress','Resolved','Closed'))
    or coalesce(activity,'') not in ('Note','Call','Meeting','Reply','Escalation') or
    (activity='Reply' and (sales or coalesce(length(message),0)=0)) then
    raise exception 'Invalid update' using errcode='22023';
  end if;
  if org is distinct from c.organization_id and (c.organization_id is not null or not sales or r not in ('founder','operations','sales_manager')) then
    raise exception 'Denied' using errcode='42501';
  end if;
  if v_assignee is distinct from c.assignee and (
    r not in ('founder','operations','sales_manager') or
    (v_assignee is not null and not exists(select from public.portal_staff s where s.user_id=v_assignee and s.active and
      (s.role='operations' or (sales and s.role in ('sales_manager','sales','consultant')) or (not sales and s.role='support'))))) then
    raise exception 'Invalid assignment' using errcode='42501';
  end if;
  update public.portal_cases set stage=next_stage,assignee=v_assignee,organization_id=org,
    priority=case when activity='Escalation' then 'Urgent' else p_change->>'priority' end,
    follow_up=nullif(p_change->>'follow_up','')::timestamptz,meeting=nullif(p_change->>'meeting','')::timestamptz,
    responded_at=case when activity='Reply' then coalesce(responded_at,now()) else responded_at end,
    revision=revision+1 where id=p_id;
  if c.lead_id is not null then
    update public.platform_sales_leads set assigned_to=v_assignee,
      status=case when next_stage in ('Demo Scheduled','Demo Completed','Proposal Sent') then 'qualified' else lower(next_stage) end
      where id=c.lead_id;
  end if;
  insert into public.portal_case_events(case_id,actor,event,body)
    values(p_id,auth.uid(),'Update',(p_change-'message')::text);
  if length(message)>0 then
    insert into public.portal_case_events(case_id,actor,event,body) values(p_id,auth.uid(),activity,message);
  end if;
  insert into public.portal_history(actor,action,subject,detail) values(auth.uid(),'inbox update',p_id,jsonb_build_object('stage',next_stage,'activity',activity));
  return c.revision+1;
end $$;

-- The merchant can see only their own submissions and explicitly published
-- replies while their membership remains active. Staff notes never leave.
create function public.portal_my_cases(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_data),'[]') from (
    select id,category,stage,details->>'description' as description,rating,created_at,
      (select coalesce(jsonb_agg(jsonb_build_object('event',event,'body',body,'occurred_at',occurred_at) order by e.id),'[]')
       from public.portal_case_events e where case_id=c.id and event in ('Reply','Merchant')) as events
    from public.portal_cases c where organization_id=p_org and author=auth.uid() and kind in ('ticket','feedback')
      and public.is_active_member(p_org) order by created_at desc limit 50
  ) row_data
$$;
create function public.portal_case_reply(p_id uuid,p_message text,p_rating int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(length(trim(p_message)),0) not between 1 and 3000 then raise exception 'Invalid message'; end if;
  update public.portal_cases set rating=coalesce(p_rating,rating),revision=revision+1,
    stage=case when stage in ('Resolved','Closed') then 'Under Review' else stage end
    where id=p_id and author=auth.uid() and kind in ('ticket','feedback') and public.is_active_member(organization_id);
  if not found then raise exception 'Denied' using errcode='42501'; end if;
  if (select count(*) from public.portal_case_events where actor=auth.uid() and occurred_at>now()-interval '1 hour')>=60 then
    raise exception 'Quota reached'; end if;
  insert into public.portal_case_events(case_id,actor,event,body) values(p_id,auth.uid(),'Merchant',trim(p_message));
end $$;

revoke all on function public.portal_can_work(text,uuid,text),public.portal_enquiry(jsonb,uuid,boolean),
  public.portal_feedback(uuid,uuid,text,text,text,int,text),public.portal_inbox_stats(),public.portal_inbox(text,text,int,text),
  public.portal_case_detail(uuid),public.portal_case_update(uuid,int,jsonb),public.portal_my_cases(uuid),public.portal_case_reply(uuid,text,int)
  from public,anon,authenticated;
grant execute on function public.portal_enquiry(jsonb,uuid,boolean) to anon,authenticated;
grant execute on function public.portal_feedback(uuid,uuid,text,text,text,int,text),public.portal_inbox_stats(),public.portal_inbox(text,text,int,text),
  public.portal_case_detail(uuid),public.portal_case_update(uuid,int,jsonb),public.portal_my_cases(uuid),public.portal_case_reply(uuid,text,int)
  to authenticated;

create function public.portal_export_leads(p_page text,p_search text,p_offset int,p_stage text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','operations','sales_manager') or
    coalesce(p_page,'') not in ('Leads','Connection Requests','Sales Pipeline','Meetings','Follow-ups') then
    raise exception 'Denied' using errcode='42501';
  end if;
  insert into public.portal_history(actor,action,detail) values(auth.uid(),'lead export',jsonb_build_object('page',p_page,'offset',p_offset));
  return public.portal_inbox(p_page,p_search,p_offset,p_stage);
end $$;
revoke all on function public.portal_export_leads(text,text,int,text) from public,anon,authenticated;
grant execute on function public.portal_export_leads(text,text,int,text) to authenticated;

-- All authorized feedback, independent of pagination, grouped by submitted
-- module and calendar month. No note bodies, attachments or merchant details.
create function public.portal_feedback_trends() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r text:=public.portal_role();
begin
  if coalesce(r,'') not in ('founder','operations','support') then raise insufficient_privilege; end if;
  return (with scoped as (
    select category,coalesce(nullif(lower(trim(details->>'module')),''),'Unspecified') as module_name,
      rating,to_char(created_at at time zone 'Asia/Kolkata','YYYY-MM') as month
    from public.portal_cases where kind in ('feedback','ticket') and public.portal_can_work(kind,assignee,r)
  ), monthly as (
    select month,count(*) as submissions,count(rating) as ratings,round(avg(rating),2) as average
    from scoped group by month order by month desc limit 6
  ), topics as (
    select category,module_name,count(*) as amount from scoped
    where category in ('Feature request','Complaint','Bug') group by category,module_name
  ), ranked as (
    select *,row_number() over(partition by category order by amount desc,module_name) as position from topics
  )
  select jsonb_build_object('months',coalesce((select jsonb_agg(monthly order by month desc) from monthly),'[]'),
    'topics',coalesce((select jsonb_agg(ranked order by category,position) from ranked where position<=3),'[]')));
end $$;
revoke all on function public.portal_feedback_trends() from public,anon,authenticated;
grant execute on function public.portal_feedback_trends() to authenticated;

-- Recipients see the same scope as the work queue. No message bodies or PII.
create function public.portal_reminders() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(t),'[]') from (
    select c.id,c.category,c.stage,c.priority,due.action,due.at_time
    from public.portal_cases c cross join lateral (
      values ('Follow-up',c.follow_up),('Meeting',c.meeting),
        ('New request',case when c.stage='New' and c.kind='request' then c.created_at end),
        ('Urgent ticket',case when c.kind='ticket' and c.priority='Urgent' then c.created_at end)
    ) due(action,at_time)
    where c.stage not in ('Converted','Lost','Closed','Resolved') and due.at_time<now()+interval '24 hours'
      and public.portal_can_work(c.kind,c.assignee,(select public.portal_role()))
    order by due.at_time,c.id limit 50
  ) t
$$;
create function public.portal_targets() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(public.portal_role(),'') not in ('founder','hr') then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(t),'[]') from (
    select s.name,s.target,count(c.id) as assigned,count(c.id) filter(where c.stage='Converted') as converted,
      count(c.id) filter(where c.follow_up<now() and c.stage not in ('Converted','Lost')) as overdue
    from public.portal_staff s left join public.portal_cases c on c.assignee=s.user_id and c.kind in ('lead','request')
    where s.role in ('sales','consultant','sales_manager','operations') and s.active group by s.user_id order by s.name
  ) t);
end $$;
revoke all on function public.portal_reminders(),public.portal_targets() from public,anon;
grant execute on function public.portal_reminders(),public.portal_targets() to authenticated;
