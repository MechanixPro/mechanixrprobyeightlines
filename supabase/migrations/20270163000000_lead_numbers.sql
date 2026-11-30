-- Lead numbers: every lead gets a plain number in the order it arrived, shown as L-0001, L-0002 and so on (a confirmed booking still shows its booking ID).
-- The private lookup ref is unchanged and is no longer what people see. Existing leads are numbered once, oldest first. lead_no reaches Admin directly (leads select *), the Crew lead sheet,
-- Web leads, and the Conversion lists (late first contacts and quotes).
-- rollback: alter table public.leads drop column lead_no; drop sequence public.lead_no_seq; then re-run the earlier crm_lead, crm_web_leads and crm_funnel definitions.
create sequence if not exists public.lead_no_seq;
alter table public.leads add column if not exists lead_no bigint;
with n as (select id, row_number() over (order by created_at, id) as rn from public.leads where lead_no is null)
  update public.leads l set lead_no = n.rn from n where l.id = n.id;
select setval('public.lead_no_seq', coalesce((select max(lead_no) from public.leads), 0) + 1, false);
alter table public.leads alter column lead_no set default nextval('public.lead_no_seq');
create unique index if not exists leads_lead_no_uq on public.leads (lead_no);

CREATE OR REPLACE FUNCTION public.crm_funnel(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_source text DEFAULT NULL::text, p_campaign text DEFAULT NULL::text, p_owner uuid DEFAULT NULL::uuid, p_vehicle text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := public.flow_need(); adm boolean := public.is_admin(); tg jsonb := public.funnel_targets();
  f timestamptz := case when p_from is null then null else p_from::timestamp at time zone 'Asia/Kolkata' end;
  t timestamptz := case when p_to is null then null else (p_to + 1)::timestamp at time zone 'Asia/Kolkata' end;
  cm numeric := (tg ->> 'claim_minutes')::numeric; qh numeric := (tg ->> 'quote_hours')::numeric; res jsonb;
begin
  with base as (
    select l.id, l.ref, l.status, l.vehicle, l.created_at, l.crm_first_contact_at as t_contact, l.crm_owner, l.crm_lost_reason,
           coalesce(l.confirm_paid_at, l.paid_at, l.confirmed_at) as t_paid, l.completed_at as t_done, l.booking_id,
           lower(coalesce(nullif(l.utm ->> 'utm_source', ''), l.source, 'unknown')) as src, l.campaign
    from public.leads l
    where l.deleted_at is null and l.status <> 'junk'
      and (public.crm_can('view_all_leads') or adm or l.crm_owner is null or l.crm_owner = auth.uid())
      and (f is null or l.created_at >= f) and (t is null or l.created_at < t)
      and (p_source is null or lower(coalesce(nullif(l.utm ->> 'utm_source', ''), l.source, 'unknown')) = lower(p_source))
      and (p_campaign is null or l.campaign = p_campaign)
      and (p_owner is null or l.crm_owner = p_owner)
      and (p_vehicle is null or l.vehicle = p_vehicle)
  ), q as (
    select b.id, min(jq.sent_at) as t_sent, min(jq.decided_at) filter (where jq.status = 'approved') as t_appr, bool_or(jq.status = 'approved') as appr
    from base b join public.job_quotes jq on jq.lead_id = b.id and jq.status <> 'draft' group by b.id
  ), inv as (
    select b.id, min(i.issued_at) as t_inv, sum(i.total) as inv_total from base b join public.invoices i on i.lead_id = b.id and i.voided_at is null group by b.id
  ), s as (
    select b.*, q.t_sent, coalesce(q.t_appr, case when q.appr then q.t_sent end) as t_appr, (q.id is not null and q.t_sent is not null) as has_q, coalesce(q.appr, false) as appr,
           inv.t_inv, inv.inv_total,
           (b.t_paid is not null or b.status in ('paid','scheduled','completed')) as paid,
           (b.t_done is not null or b.status = 'completed') as done
    from base b left join q on q.id = b.id left join inv on inv.id = b.id
  ), med as (
    select
      percentile_cont(0.5) within group (order by extract(epoch from (t_contact - created_at)) / 3600) filter (where t_contact is not null and t_contact >= created_at) as m_contact,
      percentile_cont(0.5) within group (order by extract(epoch from (t_sent - coalesce(t_contact, created_at))) / 3600) filter (where t_sent is not null and t_sent >= coalesce(t_contact, created_at)) as m_quote,
      percentile_cont(0.5) within group (order by extract(epoch from (t_appr - t_sent)) / 3600) filter (where t_appr is not null and t_sent is not null and t_appr >= t_sent) as m_appr,
      percentile_cont(0.5) within group (order by extract(epoch from (t_paid - coalesce(t_appr, t_sent, created_at))) / 3600) filter (where t_paid is not null and t_paid >= coalesce(t_appr, t_sent, created_at)) as m_paid,
      percentile_cont(0.5) within group (order by extract(epoch from (t_done - t_paid)) / 3600) filter (where t_done is not null and t_paid is not null and t_done >= t_paid) as m_done,
      percentile_cont(0.5) within group (order by extract(epoch from (t_inv - t_done)) / 3600) filter (where t_inv is not null and t_done is not null and t_inv >= t_done) as m_inv
    from s
  )
  select jsonb_build_object(
    'targets', tg, 'money', adm,
    'stages', jsonb_build_array(
      jsonb_build_object('key','lead','label','Lead','n',(select count(*) from s),'median_hours',null),
      jsonb_build_object('key','contacted','label','Contacted','n',(select count(*) from s where t_contact is not null or status in ('contacted','quoted','payment_sent','paid','scheduled','completed')),'median_hours',(select round(m_contact::numeric, 2) from med)),
      jsonb_build_object('key','quote_sent','label','Quote sent','n',(select count(*) from s where has_q),'median_hours',(select round(m_quote::numeric, 2) from med)),
      jsonb_build_object('key','quote_approved','label','Quote approved','n',(select count(*) from s where appr),'median_hours',(select round(m_appr::numeric, 2) from med)),
      jsonb_build_object('key','paid','label','Paid and booked','n',(select count(*) from s where paid),'median_hours',(select round(m_paid::numeric, 2) from med)),
      jsonb_build_object('key','completed','label','Completed','n',(select count(*) from s where done),'median_hours',(select round(m_done::numeric, 2) from med)),
      jsonb_build_object('key','invoiced','label','Invoiced','n',(select count(*) from s where t_inv is not null),'median_hours',(select round(m_inv::numeric, 2) from med))),
    'lost', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc, reason) from (select coalesce(nullif(btrim(crm_lost_reason), ''), 'No reason recorded') as reason, count(*) as n from s where status = 'lost' group by 1) x), '[]'::jsonb),
    'quote_outcomes', jsonb_build_object('sent', (select count(*) from s where has_q), 'approved', (select count(*) from s where appr),
        'declined', (select count(*) from public.job_quotes jq join s on s.id = jq.lead_id where jq.status = 'declined'),
        'changes', (select count(*) from public.job_quotes jq join s on s.id = jq.lead_id where jq.status = 'changes_requested'),
        'expired', (select count(*) from public.job_quotes jq join s on s.id = jq.lead_id where jq.status = 'sent' and jq.valid_until is not null and jq.valid_until < now())),
    'overdue_claim', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'ref', ref, 'lead_no', (select x.lead_no from public.leads x where x.id = s.id), 'vehicle', vehicle, 'age_min', round(extract(epoch from (now() - created_at)) / 60)) order by created_at) from s
        where status = 'new' and t_contact is null and crm_owner is null and created_at < now() - make_interval(mins => cm::int)), '[]'::jsonb),
    'overdue_quote', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'ref', ref, 'lead_no', (select x.lead_no from public.leads x where x.id = s.id), 'vehicle', vehicle, 'age_hours', round((extract(epoch from (now() - coalesce(t_contact, created_at))) / 3600)::numeric, 1)) order by coalesce(t_contact, created_at)) from s
        where not has_q and booking_id is null and status in ('new','contacted') and t_contact is not null and t_contact < now() - make_interval(secs => (qh * 3600)::int)), '[]'::jsonb),
    'invoiced_total', case when adm then (select coalesce(sum(inv_total), 0) from s) end
  ) into res;
  return res;
end; $function$;

CREATE OR REPLACE FUNCTION public.crm_lead(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := public.crm_need_role(); l public.leads; sla int;
begin
  select * into l from public.leads where id = p_id and deleted_at is null;
  if not found or not public.crm_can_see(l, r) then raise exception 'lead not found' using errcode = 'P0002'; end if;
  select coalesce((value #>> '{}')::int, 15) into sla from public.settings where key = 'crm_sla_minutes'; sla := coalesce(sla, 15);
  return jsonb_build_object(
    'lead', (select jsonb_build_object('id', l.id, 'ref', l.ref, 'lead_no', l.lead_no, 'booking_id', l.booking_id, 'vehicle', l.vehicle, 'vehicle_source', l.vehicle_source, 'junk_reason', l.junk_reason, 'junk_at', l.junk_at, 'name', l.name, 'phone', l.phone, 'area', l.area, 'pincode', l.pincode, 'address', l.address,
        'bike', nullif(trim(coalesce(b.brand,'') || ' ' || coalesce(b.model,'')), ''), 'brand', b.brand, 'model', b.model, 'service_id', l.service_id, 'addons', to_jsonb(l.addons), 'service_name', s.name, 'source', l.source,
        'campaign', l.utm ->> 'utm_campaign', 'utm_source', l.utm ->> 'utm_source', 'status', l.status, 'crm_owner', l.crm_owner,
        'owner_name', public.crm_name(l.crm_owner), 'est_total', l.est_total, 'coupon_code', l.coupon_code, 'coupon_discount', l.coupon_discount, 'notes', l.notes, 'preferred_date', l.preferred_date,
        'preferred_slot', l.preferred_slot, 'job_place', l.job_place, 'disposition', l.disposition, 'sub_disposition', l.sub_disposition, 'created_at', l.created_at, 'updated_at', l.updated_at, 'crm_next_action_at', l.crm_next_action_at,
        'crm_first_contact_at', l.crm_first_contact_at, 'crm_lost_reason', l.crm_lost_reason, 'crm_won_at', l.crm_won_at, 'mechanic_id', l.mechanic_id, 'mechanic_name', (select m.name from public.mechanics m where m.id = l.mechanic_id), 'mechanic_phone', (select m.phone from public.mechanics m where m.id = l.mechanic_id), 'garage_id', (select ga.garage_id from public.garage_assignments ga where ga.lead_id = l.id and ga.status <> 'cancelled' order by ga.assigned_at desc limit 1), 'garage_name', (select g.name from public.garage_assignments ga join public.garages g on g.id = ga.garage_id where ga.lead_id = l.id and ga.status <> 'cancelled' order by ga.assigned_at desc limit 1), 'garage_phone', case when coalesce(public.is_admin(), false) or coalesce(public.crm_can('view_all_leads'), false) or coalesce(public.crm_can('assign_leads'), false) or coalesce(public.crm_can('manage_technicians'), false) then (select g.mobile from public.garage_assignments ga join public.garages g on g.id = ga.garage_id where ga.lead_id = l.id and ga.status <> 'cancelled' order by ga.assigned_at desc limit 1) end,
        'is_late', (l.crm_first_contact_at is null and l.status = 'new' and l.created_at < now() - make_interval(mins => sla)),
        'overdue', (l.crm_next_action_at is not null and l.crm_next_action_at < now() and l.status in ('new','contacted','quoted','payment_sent')))
      from (select 1) x left join public.bikes b on b.id = l.bike_id left join public.services s on s.id = l.service_id),
    'activities', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'body', a.body, 'status_to', a.status_to,
        'actor', public.crm_name(a.actor), 'created_at', a.created_at) order by a.created_at desc)
      from public.crm_activities a where a.lead_id = l.id), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('direction', m.direction, 'sender', m.sender, 'body', m.body, 'created_at', m.created_at) order by m.created_at)
      from (select * from public.messages where lead_id = l.id order by created_at desc limit 30) m), '[]'::jsonb));
end; $function$;

CREATE OR REPLACE FUNCTION public.crm_web_leads(p_filter text DEFAULT 'open'::text, p_search text DEFAULT NULL::text, p_vehicle text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q text := nullif(trim(p_search), '');
begin
  perform public.crm_need_role();
  if not (public.crm_can('take_leads') or public.crm_can('view_all_leads')) then raise exception 'you do not have permission to do this' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by (x ->> 'created_at') desc) from (
    select jsonb_build_object('id', l.id, 'ref', l.ref, 'lead_no', l.lead_no, 'booking_id', l.booking_id, 'vehicle', l.vehicle, 'name', l.name, 'phone', l.phone, 'area', l.area, 'service', s.name, 'status', l.status, 'first_contact_at', l.crm_first_contact_at,
      'est_total', l.est_total, 'created_at', l.created_at, 'owner', public.crm_name(l.crm_owner), 'owner_id', l.crm_owner,
      'when', nullif(concat_ws(' ', l.preferred_date::text, l.preferred_slot), '')) as x
    from public.leads l left join public.services s on s.id = l.service_id
    where l.source = 'website' and l.deleted_at is null
      and (case when coalesce(p_filter, 'open') = 'open' then l.status in ('new','contacted','quoted','payment_sent') when p_filter = 'junk' then l.status = 'junk' else l.status <> 'junk' end)
      and (nullif(p_vehicle, '') is null or l.vehicle = p_vehicle)
      and (public.crm_can('view_all_leads') or l.crm_owner is null or l.crm_owner = auth.uid())
      and (q is null or l.name ilike '%' || q || '%' or l.phone ilike '%' || q || '%' or l.ref ilike '%' || q || '%' or l.booking_id ilike '%' || q || '%')
    order by l.created_at desc limit 300) t), '[]'::jsonb);
end; $function$;
