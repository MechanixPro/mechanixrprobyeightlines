-- Crew New booking: when the customer already has an open lead, the answer now says whether the agent may open it and who has it.
-- Before, the id of a lead owned by someone else was returned, and the desk then showed 'lead not found' and created nothing.
-- Only the duplicate answer changes; a new booking is made exactly as before. rollback: re-run the previous definition (20261111000000_desk_garages_mechanics_bookings.sql, then the later edits).
CREATE OR REPLACE FUNCTION public.crm_create_booking(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ph text := regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9]', '', 'g'); nm text := public.crm_clean_text(p ->> 'name', 60); pin text := nullif(trim(p ->> 'pincode'), ''); svc text := p ->> 'service_id';
  adds text[] := coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p -> 'addons') = 'array' then p -> 'addons' else '[]'::jsonb end)), '{}');
  slot text := nullif(p ->> 'preferred_slot', ''); pdate date; src text := coalesce(nullif(p ->> 'source', ''), 'phone'); total int; disc int := 0; cid uuid; bid uuid; dl public.leads; nid uuid; nref text;
  brand text := public.crm_clean_text(p ->> 'brand', 40); model text := public.crm_clean_text(p ->> 'model', 60); owner uuid := auth.uid(); mech uuid; code text := nullif(upper(regexp_replace(coalesce(p ->> 'coupon_code', ''), '[^A-Za-z0-9_-]', '', 'g')), ''); regno text := nullif(upper(regexp_replace(coalesce(p ->> 'reg_no', ''), '[^A-Za-z0-9]', '', 'g')), '');
begin
  perform public.crm_need_role(); perform public.crm_require('create_bookings');
  if length(ph) = 12 and ph like '91%' then ph := substr(ph, 3); end if;
  if ph !~ '^[6-9][0-9]{9}$' then raise exception 'enter a valid 10 digit mobile number' using errcode = 'P0001'; end if;
  if nm is null or char_length(nm) < 2 then raise exception 'enter the customer name' using errcode = 'P0001'; end if;
  if pin is null or not public.crm_pin_ok(pin) then raise exception 'the PIN code must be inside the Bengaluru service area' using errcode = 'P0001'; end if;
  if src not in ('website','whatsapp','phone','walk_in','instagram') then raise exception 'unknown source' using errcode = 'P0001'; end if;
  if slot is not null and slot not in ('morning','afternoon','evening','asap') then raise exception 'choose a valid time slot' using errcode = 'P0001'; end if;
  begin pdate := nullif(p ->> 'preferred_date', '')::date; exception when others then raise exception 'preferred date is not valid' using errcode = 'P0001'; end;
  if pdate is not null and pdate < (now() at time zone 'Asia/Kolkata')::date then raise exception 'the preferred date cannot be in the past' using errcode = 'P0001'; end if;
  if public.crm_has_pii(p::text) then raise exception 'Remove Aadhaar, PAN, bank or card numbers from the booking.' using errcode = 'P0001'; end if;
  if regno is not null and regno !~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$' then raise exception 'the registration number looks wrong' using errcode = 'P0001'; end if;
  total := public.crm_booking_price(svc, adds, nullif(p ->> 'engine_class', ''));
  if code is not null then disc := public.crm_coupon_discount(code, total); if disc = 0 then raise exception 'this coupon is not valid for this booking' using errcode = 'P0001'; end if; end if;
  select * into dl from public.leads where phone = ph and deleted_at is null and status in ('new','contacted','quoted','payment_sent') and created_at > now() - interval '30 days' order by created_at desc limit 1;
  if dl.id is not null then   -- the same open lead again: say whether this person can open it, and who has it, so the desk never shows 'lead not found'
    return jsonb_build_object('id', dl.id, 'duplicate', true, 'status', dl.status, 'owner_name', public.crm_name(dl.crm_owner),
      'visible', (public.is_admin() or public.crm_can_see(dl, public.crm_need_role())));
  end if;
  if nullif(p ->> 'mechanic_id', '') is not null then perform public.crm_require('assign_leads'); mech := (p ->> 'mechanic_id')::uuid; end if;
  if nullif(p ->> 'owner_id', '') is not null then perform public.crm_require('assign_leads'); owner := (p ->> 'owner_id')::uuid; end if;
  insert into public.customers (phone, name, address, area) values (ph, nm, public.crm_clean_text(p ->> 'address', 200), public.crm_clean_text(p ->> 'area', 80)) on conflict (phone) do update set name = coalesce(public.customers.name, excluded.name) returning id into cid;
  if brand is not null or model is not null then insert into public.bikes (customer_id, brand, model, reg_no, engine_class, big_bike) values (cid, brand, model, regno, case when p ->> 'engine_class' in ('std', 'mid', 'big') then p ->> 'engine_class' end, coalesce(p ->> 'engine_class', '') = 'big') returning id into bid; end if;
  insert into public.leads (customer_id, bike_id, name, phone, area, pincode, address, service_id, addons, est_total, preferred_date, preferred_slot, notes, source, status, job_place, mechanic_id, coupon_code, coupon_discount, crm_owner, consent_whatsapp)
  values (cid, bid, nm, ph, public.crm_clean_text(p ->> 'area', 80), pin, public.crm_clean_text(p ->> 'address', 200), svc, adds, total, pdate, slot, public.crm_clean_text(p ->> 'notes', 1000), src, 'new',
    case when p ->> 'job_place' = 'garage' then 'garage' else 'doorstep' end, mech, code, disc, owner, false) returning id, ref into nid, nref;
  insert into public.crm_activities (lead_id, actor, kind, body) values (nid, auth.uid(), 'create', 'Booking created in the Care Buddy desk (' || src || ')');
  return jsonb_build_object('id', nid, 'ref', nref, 'duplicate', false, 'est_total', total, 'coupon_discount', disc);
end; $function$;
