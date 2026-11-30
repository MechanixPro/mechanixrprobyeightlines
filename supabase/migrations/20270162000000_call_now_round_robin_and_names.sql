-- Call now: new leads are handed out automatically in turn (round robin), and a customer's name can be set by the team.
--  * crm_auto_assign(): every minute, each new lead nobody owns (not a website booking, no booking ID, made in the last 48 hours so the old backlog is not dumped) goes to the active sales
--    team member who was given a lead longest ago and is not off or on leave in today's roster. It can be switched off on the Team screen (setting desk_auto_assign, on by default).
--  * crm_set_lead_name(): sets the customer name on a lead (a lead from WhatsApp starts as 'WhatsApp customer'). Pasted text is cleaned: hidden direction marks are removed, spaces collapsed.
--    The customer record follows when it had no name or the old one.
-- rollback: select cron.unschedule('desk-auto-assign'); drop function public.crm_auto_assign(); drop function public.crm_set_lead_name(uuid, text); alter table public.crm_users drop column last_assigned_at;
alter table public.crm_users add column if not exists last_assigned_at timestamptz;

create or replace function public.crm_auto_assign() returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; l record; u uuid; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_auto_assign'), true) then return 0; end if;
  for l in select id from public.leads where deleted_at is null and status = 'new' and crm_owner is null and booking_id is null and coalesce(source, '') <> 'website' and created_at > now() - interval '48 hours' order by created_at for update skip locked loop
    select cu.user_id into u from public.crm_users cu where cu.active and cu.role = 'sales'
      and not exists (select 1 from public.crm_roster r where r.user_id = cu.user_id and r.day = today and r.status in ('off', 'leave'))
      order by cu.last_assigned_at nulls first, cu.created_at limit 1;
    exit when u is null;
    update public.leads set crm_owner = u where id = l.id and crm_owner is null;
    update public.crm_users set last_assigned_at = now() where user_id = u;
    insert into public.crm_activities (lead_id, actor, kind, body) values (l.id, null, 'assign', 'Assigned to ' || coalesce(public.crm_name(u), 'a team member') || ' (round robin)');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.crm_auto_assign() from public;

create or replace function public.crm_set_lead_name(p_lead uuid, p_name text) returns text language plpgsql security definer set search_path = public as $$
declare r text := public.crm_need_role(); l public.leads; nm text;
begin
  select * into l from public.leads where id = p_lead and deleted_at is null;
  if not found or not public.crm_can_see(l, r) then raise exception 'lead not found' using errcode = 'P0002'; end if;
  if not (coalesce(public.is_admin(), false) or coalesce(public.crm_can('edit_leads'), false) or coalesce(public.crm_can('take_leads'), false)) then raise exception 'you do not have permission to do this' using errcode = '42501'; end if;
  nm := regexp_replace(coalesce(p_name, ''), '[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]', '', 'g');
  nm := trim(regexp_replace(nm, '\s+', ' ', 'g'));
  if char_length(nm) not between 2 and 60 then raise exception 'enter the customer name (2 to 60 letters)' using errcode = 'P0001'; end if;
  if public.crm_has_pii(nm) then raise exception 'a name cannot contain an ID, card or account number' using errcode = 'P0001'; end if;
  update public.leads set name = nm where id = p_lead;
  update public.customers set name = nm where (id = l.customer_id or phone = l.phone) and (name is null or btrim(name) = '' or name = l.name or lower(name) = 'whatsapp customer');
  insert into public.crm_activities (lead_id, actor, kind, body) values (p_lead, auth.uid(), 'edit', 'Customer name changed from ' || coalesce(l.name, '(none)') || ' to ' || nm);
  return nm;
end $$;
revoke all on function public.crm_set_lead_name(uuid, text) from public;
grant execute on function public.crm_set_lead_name(uuid, text) to authenticated;

CREATE OR REPLACE FUNCTION public.crm_automation_set(p_switch text, p_on boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text := case p_switch when 'rating' then 'desk_auto_rating' when 'sla' then 'desk_sla_alerts' when 'report' then 'desk_daily_report' when 'journey' then 'desk_auto_journey' when 'auto_assign' then 'desk_auto_assign' end;
begin
  perform public.crm_need_role(); perform public.crm_require('manage_users');
  if k is null then raise exception 'unknown switch' using errcode = 'P0001'; end if;
  insert into public.settings (key, value) values (k, to_jsonb(coalesce(p_on, false))) on conflict (key) do update set value = excluded.value, updated_at = now();
  insert into public.audit_log (actor, action, details) values (auth.uid(), 'desk_automation_switch', jsonb_build_object('switch', p_switch, 'on', p_on));
end; $function$;

CREATE OR REPLACE FUNCTION public.crm_automation_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.crm_need_role(); perform public.crm_require('manage_users');
  return jsonb_build_object(
    'switches', jsonb_build_object('auto_assign', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_auto_assign'), true), 'rating', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_auto_rating'), true), 'sla', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_sla_alerts'), true),
      'journey', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_auto_journey'), true),
      'report', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_daily_report'), true), 'campaigns_ready', coalesce((select (value #>> '{}')::boolean from public.settings where key = 'desk_campaigns_ready'), false)),
    'campaigns', coalesce((select value from public.settings where key = 'desk_campaigns'), '{}'::jsonb),
    'heartbeat', jsonb_build_object('automation', (select value from public.settings where key = 'desk_automation_heartbeat'), 'poll', (select value from public.settings where key = 'desk_poll_heartbeat')),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('job', j.job, 'ran_at', j.ran_at, 'ok', j.ok, 'summary', j.summary) order by j.job) from (select distinct on (job) job, ran_at, ok, summary from public.crm_automation_log order by job, ran_at desc) j), '[]'::jsonb),
    'ratings_30d', (select jsonb_build_object('count', count(*), 'avg', round(avg(rating)::numeric, 2)) from public.lead_ratings where created_at > now() - interval '30 days'),
    'cron', coalesce((select jsonb_agg(jsonb_build_object('name', jobname, 'schedule', schedule, 'active', active)) from cron.job where jobname like 'desk-%'), '[]'::jsonb));
end; $function$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'desk-auto-assign';
    perform cron.schedule('desk-auto-assign', '* * * * *', 'select public.crm_auto_assign()');
  end if;
end $$;
