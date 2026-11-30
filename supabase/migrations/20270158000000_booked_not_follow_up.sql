-- Once the customer has paid and the booking is confirmed (it has a booking ID), it is no longer a follow-up:
--  * Crew queues (mine, unassigned), the follow-ups list and the overdue flag leave out leads that have a booking ID.
--  * The moment a lead gets its booking ID its next-action and automatic follow-up dates are cleared, so it does not come back in any list.
--  * Leads that already have a booking ID have those dates cleared now (they are bookings, not follow-ups).
-- Only filters and two cleared dates change. rollback: re-run the earlier definitions of crm_queue, crm_leads_list and leads_booking_id_auto.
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
         (l.crm_next_action_at is not null and l.crm_next_action_at < now() and l.status in ('new','contacted','quoted','payment_sent') and l.booking_id is null),
         l.booking_id, l.vehicle
  from public.crm_desk_leads l
  left join public.bikes b on b.id = l.bike_id
  left join public.services s on s.id = l.service_id
  where l.deleted_at is null
    and (q is null or l.name ilike '%' || q || '%' or l.phone like '%' || q || '%' or l.ref ilike '%' || q || '%')
    and case p_view
      when 'mine'       then l.crm_owner = auth.uid() and l.status in ('new','contacted','quoted','payment_sent') and l.booking_id is null
      when 'unassigned' then l.crm_owner is null and l.status in ('new','contacted','quoted','payment_sent') and l.booking_id is null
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

CREATE OR REPLACE FUNCTION public.crm_leads_list(p_filter text DEFAULT 'all'::text, p_search text DEFAULT NULL::text, p_owner uuid DEFAULT NULL::uuid, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_limit integer DEFAULT 500, p_vehicle text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, ref text, lead text, mobile text, source text, platform text, stage text, owner_id uuid, owner_name text, disposition text, sub_disposition text, follow_up timestamp with time zone, created_at timestamp with time zone, last_activity timestamp with time zone, area text, bike text, service_name text, est_total integer, is_late boolean, overdue boolean, lost_reason text, updated_at timestamp with time zone, booking_id text, vehicle text, first_contact_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q text := nullif(trim(p_search), ''); sla int; allv boolean;
begin
  perform public.crm_need_role(); perform public.crm_require('view_all_leads');
  -- view_all_leads is required for the full table; people without it use crm_my_leads (own and unassigned only)
  select coalesce((value #>> '{}')::int, 15) into sla from public.settings where key = 'crm_sla_minutes'; sla := coalesce(sla, 15);
  return query
  select l.id, l.ref, l.name, l.phone, l.source, coalesce(nullif(l.utm ->> 'utm_source', ''), l.source), l.status, l.crm_owner, public.crm_name(l.crm_owner), l.disposition, l.sub_disposition,
    l.crm_next_action_at, l.created_at, greatest(l.updated_at, (select max(a.created_at) from public.crm_activities a where a.lead_id = l.id)),
    l.area, nullif(trim(coalesce(b.brand, '') || ' ' || coalesce(b.model, '')), ''), s.name, l.est_total,
    (l.crm_first_contact_at is null and l.status = 'new' and l.created_at < now() - make_interval(mins => sla)),
    (l.crm_next_action_at is not null and l.crm_next_action_at < now() and l.status in ('new','contacted','quoted','payment_sent') and l.booking_id is null), case when l.status = 'junk' then l.junk_reason else l.crm_lost_reason end, l.updated_at, l.booking_id, l.vehicle, l.crm_first_contact_at
  from public.crm_desk_leads l left join public.bikes b on b.id = l.bike_id left join public.services s on s.id = l.service_id
  where l.deleted_at is null
    and (q is null or l.name ilike '%' || q || '%' or l.phone like '%' || q || '%' or l.ref ilike '%' || q || '%' or l.booking_id ilike '%' || q || '%')
    and (p_filter = 'junk') = (l.status = 'junk')
    and (p_owner is null or l.crm_owner = p_owner)
    and (nullif(p_vehicle, '') is null or l.vehicle = p_vehicle)
    and (p_from is null or l.created_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
    and (p_to is null or l.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
    and case p_filter
      when 'all' then true
      when 'mine' then l.crm_owner = auth.uid()
      when 'unassigned' then l.crm_owner is null
      when 'new' then l.status = 'new'
      when 'followups' then l.crm_next_action_at is not null and l.crm_next_action_at < (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '1 day') at time zone 'Asia/Kolkata' and l.status in ('new','contacted','quoted','payment_sent') and l.booking_id is null
      when 'converted' then l.status in ('paid','scheduled','completed')
      when 'won' then l.status = 'completed'
      when 'lost' then l.status = 'lost'
      when 'junk' then l.status = 'junk'
      else false end
  order by l.created_at desc
  limit greatest(1, least(coalesce(p_limit, 500), 2000));
end; $function$;

CREATE OR REPLACE FUNCTION public.leads_booking_id_auto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.booking_id is null and new.status <> 'junk' and (new.status in ('paid','scheduled','completed') or coalesce(new.paid_amount, 0) > 0) then
    new.booking_id := public.order_ref_next(); new.crm_next_action_at := null; new.next_followup_at := null;
  end if;
  return new;
end $function$;

update public.leads set crm_next_action_at = null, next_followup_at = null where booking_id is not null and (crm_next_action_at is not null or next_followup_at is not null);
