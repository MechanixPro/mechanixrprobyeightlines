-- Crew visibility: bookings and leads that were in no list.
--  1. Dispatch showed only booked jobs dated yesterday to 3 days ahead, so overdue (date passed, not done) and undated booked jobs were invisible. Now every paid or scheduled job up to the window shows; overdue ones were the missed ones.
--  2. Unassigned showed only status 'new', so a lead nobody owned that had moved to contacted, quoted or advance link sent was in no list. Now every open lead nobody owns is in Unassigned.
--  3. Done showed only the agent's own wins, so a booked job nobody owned was in no list. It now includes unowned ones.
-- Only the filters change (create or replace). rollback: re-run the earlier definitions (20261111000000 and later edits).
CREATE OR REPLACE FUNCTION public.crm_queue(p_view text DEFAULT 'mine'::text, p_search text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, ref text, name text, phone text, area text, bike text, service_name text, source text, campaign text, utm_source text, status text, crm_owner uuid, owner_name text, est_total integer, notes text, preferred_date date, preferred_slot text, created_at timestamp with time zone, crm_next_action_at timestamp with time zone, crm_first_contact_at timestamp with time zone, crm_lost_reason text, crm_won_at timestamp with time zone, is_late boolean, overdue boolean, booking_id text, vehicle text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := public.crm_need_role(); sla int; q text := nullif(trim(p_search), '');
begin
  select coalesce((value #>> '{}')::int, 15) into sla from public.settings where key = 'crm_sla_minutes';
  sla := coalesce(sla, 15);
  if p_view = 'all' and r <> 'supervisor' then raise exception 'supervisors only' using errcode = '42501'; end if;
  return query
  select l.id, l.ref, l.name, l.phone, l.area, nullif(trim(coalesce(b.brand,'') || ' ' || coalesce(b.model,'')), ''), s.name, l.source,
         l.utm ->> 'utm_campaign', l.utm ->> 'utm_source', l.status, l.crm_owner, public.crm_name(l.crm_owner), l.est_total, l.notes, l.preferred_date,
         l.preferred_slot, l.created_at, l.crm_next_action_at, l.crm_first_contact_at, l.crm_lost_reason, l.crm_won_at,
         (l.crm_first_contact_at is null and l.status = 'new' and l.created_at < now() - make_interval(mins => sla)),
         (l.crm_next_action_at is not null and l.crm_next_action_at < now() and l.status in ('new','contacted','quoted','payment_sent')),
         l.booking_id, l.vehicle
  from public.crm_desk_leads l
  left join public.bikes b on b.id = l.bike_id
  left join public.services s on s.id = l.service_id
  where l.deleted_at is null
    and (q is null or l.name ilike '%' || q || '%' or l.phone like '%' || q || '%' or l.ref ilike '%' || q || '%')
    and case p_view
      when 'mine'       then l.crm_owner = auth.uid() and l.status in ('new','contacted','quoted','payment_sent')
      when 'unassigned' then l.crm_owner is null and l.status in ('new','contacted','quoted','payment_sent')
      when 'won'        then (l.crm_owner = auth.uid() or l.crm_owner is null) and l.status in ('paid','scheduled','completed')
      when 'lost'       then l.crm_owner = auth.uid() and l.status = 'lost'
      when 'all'        then true
      else false end
  order by
    case when p_view in ('mine','unassigned','all') then
      case when l.crm_first_contact_at is null and l.status = 'new' then 0
           when l.crm_next_action_at is not null and l.crm_next_action_at < now() then 1 else 2 end
    else 0 end,
    case when p_view in ('mine','unassigned','all') then coalesce(l.crm_next_action_at, l.created_at) else l.created_at end,
    l.created_at desc
  limit 300;
end; $function$;

CREATE OR REPLACE FUNCTION public.crm_dispatch_list(p_days integer DEFAULT 3)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  perform public.flow_need();
  if not (public.flow_can('assign_leads') or public.flow_can('manage_technicians')) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(row order by (row ->> 'assigned') , row ->> 'preferred_date', (row ->> 'slot_rank')::int, row ->> 'created_at') from (
    select jsonb_build_object('id', l.id, 'booking_id', l.booking_id, 'first_name', split_part(l.name, ' ', 1), 'area', l.area, 'pincode', l.pincode, 'vehicle', l.vehicle,
      'bike', nullif(trim(coalesce(b.brand,'') || ' ' || coalesce(b.model,'')), ''), 'service_name', s.name, 'preferred_date', l.preferred_date, 'preferred_slot', l.preferred_slot,
      'slot_rank', case l.preferred_slot when 'asap' then 0 when 'morning' then 1 when 'afternoon' then 2 when 'evening' then 3 else 4 end,
      'assigned', (l.mechanic_id is not null or ga.id is not null)::text, 'mechanic_id', l.mechanic_id, 'mechanic_name', m.name, 'visit_stage', l.visit_stage, 'confirm_fee', l.confirm_fee, 'review', l.confirm_fee_review, 'created_at', l.created_at,
      'garage_id', ga.garage_id, 'garage_name', g.name, 'garage_assigned_at', ga.assigned_at, 'garage_seen_at', ga.received_at, 'garage_status', ga.status) as row
    from public.leads l left join public.bikes b on b.id = l.bike_id left join public.services s on s.id = l.service_id left join public.mechanics m on m.id = l.mechanic_id
    left join public.garage_assignments ga on ga.lead_id = l.id and ga.status in ('sent','received','in_work','ready') left join public.garages g on g.id = ga.garage_id
    where l.deleted_at is null and l.status in ('paid','scheduled') and (l.preferred_date is null or l.preferred_date <= today + greatest(1, least(coalesce(p_days, 3), 30)))) q), '[]'::jsonb);
end; $function$;
