-- Crew can ask a garage for the company share. The amounts are worked out on the server (the garage-pay-link function, from the invoice and the ledger, with the same rules as Admin),
-- never typed or sent by the browser. crm_garage_gate only answers: may this person do it on this booking, and which garage is it. It is for people who run dispatch (view all leads,
-- assign leads, manage technicians) and admins, on a booking they may see that went to a garage. rollback: drop function public.crm_garage_gate(uuid).
drop function if exists public.crm_garage_dues(uuid);
create or replace function public.crm_garage_gate(p_lead uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r text := public.crm_need_role(); l public.leads; gid uuid;
begin
  select * into l from public.leads where id = p_lead and deleted_at is null;
  if not found or not public.crm_can_see(l, r) then raise exception 'lead not found' using errcode = 'P0002'; end if;
  if not (coalesce(public.is_admin(), false) or coalesce(public.crm_can('view_all_leads'), false) or coalesce(public.crm_can('assign_leads'), false) or coalesce(public.crm_can('manage_technicians'), false)) then
    raise exception 'you do not have permission to do this' using errcode = '42501'; end if;
  select ga.garage_id into gid from public.garage_assignments ga where ga.lead_id = l.id and ga.status <> 'cancelled' order by ga.assigned_at desc limit 1;
  if gid is null or l.mechanic_id is not null then raise exception 'this booking is not a garage job' using errcode = 'P0001'; end if;
  return jsonb_build_object('lead_id', l.id, 'garage_id', gid);
end $$;
revoke all on function public.crm_garage_gate(uuid) from public;
grant execute on function public.crm_garage_gate(uuid) to authenticated;
