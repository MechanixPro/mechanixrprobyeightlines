-- Remove the partner from a booking. Until now the Assign / Reassign dialog could only swap a garage or outside partner for another one; nothing could take the booking back.
-- crm_unassign_booking: cancels an open garage assignment (sent or received; not once the garage has started work) or clears the outside partner,
-- expires any open technician job link for the booking, and writes the history line. The booking goes back to Dispatch as unassigned.
-- Rollback: drop function public.crm_unassign_booking(uuid, text);
create or replace function public.crm_unassign_booking(p_lead uuid, p_reason text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.leads; cur public.garage_assignments; why text := public.crm_clean_text(p_reason, 200); who text; removed text;
begin
  perform public.garage_staff_need();
  select * into l from public.leads where id = p_lead and deleted_at is null for update;
  if not found or not public.crm_can_see(l, public.flow_need()) then raise exception 'lead not found' using errcode = 'P0002'; end if;
  if l.status in ('cancelled', 'lost', 'junk') then raise exception 'this booking is closed' using errcode = 'P0001'; end if;
  if why is not null and public.crm_has_pii(why) then raise exception 'remove ID, bank or card numbers' using errcode = 'P0001'; end if;
  who := coalesce(public.crm_name(auth.uid()), 'a team member');
  select * into cur from public.garage_assignments where lead_id = p_lead and status in ('sent', 'received', 'in_work', 'ready') for update;
  if found then
    if cur.status in ('in_work', 'ready') then raise exception 'the garage has already started this job' using errcode = 'P0001'; end if;
    update public.garage_assignments set status = 'cancelled', cancel_kind = 'desk', cancel_reason = why, cancelled_at = now(), updated_at = now() where id = cur.id;
    select g.name into removed from public.garages g where g.id = cur.garage_id;
  elsif nullif(btrim(coalesce(l.assigned_to, '')), '') is not null then
    removed := l.assigned_to;
    update public.leads set assigned_to = null where id = p_lead;
  else
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  update public.tech_job_links set expires_at = now() where lead_id = p_lead and reported_at is null and expires_at > now();
  insert into public.crm_activities (lead_id, actor, kind, body) values (p_lead, auth.uid(), 'assign', 'Partner ' || coalesce(removed, '') || ' removed (by ' || who || ')' || coalesce('. Reason: ' || why, ''));
  insert into public.audit_log (actor, action, details) values (auth.uid(), 'partner_unassigned', jsonb_build_object('lead', l.ref, 'partner', removed));
  return jsonb_build_object('ok', true, 'removed', removed);
end; $$;
revoke all on function public.crm_unassign_booking(uuid, text) from public, anon;
grant execute on function public.crm_unassign_booking(uuid, text) to authenticated;
