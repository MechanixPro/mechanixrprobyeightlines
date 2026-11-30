-- 1) The service the customer booked (and its add-ons) as estimate lines, at the price for the bike's engine size: crm_booked_lines(lead) for Crew and Admin, booked_lines_for(lead) for the garage app.
-- 2) The garage estimates inbox carries the quote as it stands now (the reviewer's corrected words, and whether the customer approved by email), so a screen never shows the garage's first draft as the approved one.
-- Rollback: drop function public.crm_booked_lines(uuid), public.booked_lines_for(public.leads); re-run crm_garage_estimates_inbox from 20270101000000_garage_app.sql.
create or replace function public.booked_lines_for(l public.leads) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare svc public.services; tier public.services; ad public.services; bk record; out jsonb := '[]'::jsonb; a text; tid text;
begin
  select engine_class into bk from public.bikes where id = l.bike_id;
  select * into svc from public.services where id = l.service_id and kind = 'service';
  if found then
    if svc.id in ('basic','general','full') and bk.engine_class in ('mid','big') then
      tid := svc.id || case when bk.engine_class = 'big' then '500' else '250' end;
      select * into tier from public.services where id = tid and kind = 'service';
      if not found and bk.engine_class = 'big' then select * into tier from public.services where id = svc.id || '250' and kind = 'service'; end if;
    end if;
    out := out || jsonb_build_array(jsonb_build_object('kind', 'other', 'name', coalesce(tier.name, svc.name), 'amount', coalesce(tier.price, svc.price)));
  end if;
  foreach a in array coalesce(l.addons, '{}'::text[]) loop
    select * into ad from public.services where id = a and kind = 'addon';
    if found and ad.price > 0 then out := out || jsonb_build_array(jsonb_build_object('kind', 'other', 'name', ad.name, 'amount', ad.price)); end if;
  end loop;
  return out;
end; $$;
revoke all on function public.booked_lines_for(public.leads) from public, anon, authenticated;
grant execute on function public.booked_lines_for(public.leads) to service_role;

create or replace function public.booked_lines_by_id(p_lead uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select public.booked_lines_for(l) from public.leads l where l.id = p_lead), '[]'::jsonb);
$$;
revoke all on function public.booked_lines_by_id(uuid) from public, anon, authenticated;
grant execute on function public.booked_lines_by_id(uuid) to service_role;

create or replace function public.crm_booked_lines(p_lead uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r text := public.crm_need_role(); l public.leads;
begin
  select * into l from public.leads where id = p_lead and deleted_at is null;
  if not found or not public.crm_can_see(l, r) then raise exception 'lead not found' using errcode = 'P0002'; end if;
  return public.booked_lines_for(l);
end; $$;
revoke all on function public.crm_booked_lines(uuid) from public, anon;
grant execute on function public.crm_booked_lines(uuid) to authenticated;

do $$ declare d text; d2 text;
begin
  d := pg_get_functiondef('public.crm_garage_estimates_inbox(text)'::regprocedure);
  if d not like '%''quote''%' then
    d2 := replace(d, '''converted_quote_id'', e.converted_quote_id)', '''converted_quote_id'', e.converted_quote_id, ''quote'', (select jsonb_build_object(''version'', q.version, ''status'', q.status, ''lines'', q.lines, ''subtotal'', q.subtotal, ''gst'', q.gst, ''total'', q.total, ''eta_text'', q.eta_text, ''decided_at'', q.decided_at, ''decided_via'', q.decided_via) from public.job_quotes q where q.lead_id = a.lead_id and e.converted_quote_id is not null and q.version >= coalesce((select cq.version from public.job_quotes cq where cq.id = e.converted_quote_id), 0) and q.status <> ''superseded'' order by q.version limit 1))');
    if d2 = d then raise exception 'crm_garage_estimates_inbox: pattern not found'; end if;
    execute d2;
  end if;
end $$;
