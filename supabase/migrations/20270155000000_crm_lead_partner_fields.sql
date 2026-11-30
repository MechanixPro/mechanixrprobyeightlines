-- Crew lead sheet: bring back the technician fields and add the garage ones.
-- 20261218000000_desk_technician.sql added mechanic_id, mechanic_name and mechanic_phone to crm_lead by patching it, but 20261225000000 and
-- 20261226000000 then re-created crm_lead from their own copy, which dropped them. The Crew sheet lost the technician name, the Send job button and
-- the partner card. This patches the live function again (same replace approach, so nothing else in it is touched) and adds the garage on the job.
-- garage_phone is given only to people who run dispatch (view all leads, assign leads, manage technicians) or admins, like the Service Watch screen.
-- rollback: re-run the 20261226000000_lead_vehicle.sql definition of crm_lead.
do $$
declare d text; n text; patch text;
begin
  select pg_get_functiondef('public.crm_lead(uuid)'::regprocedure) into d;
  if position('garage_phone' in d) > 0 then return; end if;
  patch := '''crm_won_at'', l.crm_won_at, ''mechanic_id'', l.mechanic_id, ''mechanic_name'', (select m.name from public.mechanics m where m.id = l.mechanic_id), ''mechanic_phone'', (select m.phone from public.mechanics m where m.id = l.mechanic_id), '
    || '''garage_id'', (select ga.garage_id from public.garage_assignments ga where ga.lead_id = l.id and ga.status <> ''cancelled'' order by ga.assigned_at desc limit 1), '
    || '''garage_name'', (select g.name from public.garage_assignments ga join public.garages g on g.id = ga.garage_id where ga.lead_id = l.id and ga.status <> ''cancelled'' order by ga.assigned_at desc limit 1), '
    || '''garage_phone'', case when coalesce(public.is_admin(), false) or coalesce(public.crm_can(''view_all_leads''), false) or coalesce(public.crm_can(''assign_leads''), false) or coalesce(public.crm_can(''manage_technicians''), false) then (select g.mobile from public.garage_assignments ga join public.garages g on g.id = ga.garage_id where ga.lead_id = l.id and ga.status <> ''cancelled'' order by ga.assigned_at desc limit 1) end,';
  if position('mechanic_name' in d) > 0 then
    n := replace(d, '''mechanic_phone'', (select m.phone from public.mechanics m where m.id = l.mechanic_id),', '''mechanic_phone'', (select m.phone from public.mechanics m where m.id = l.mechanic_id), ' || substr(patch, position('''garage_id''' in patch)));
  else
    n := replace(d, '''crm_won_at'', l.crm_won_at,', patch);
  end if;
  if n = d then raise exception 'crm_lead was not patched'; end if;
  execute n;
end $$;
