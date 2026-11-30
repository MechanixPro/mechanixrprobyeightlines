-- Garages get what mechanics have: a revenue split of their own (the garage's share of the service amount before GST) and a details list for Admin.
-- garages.payout_rate empty means the standard garage rate in Settings. admin_garage_partners lists garages for any admin (the table itself is owner-only).
-- admin_garage_rate_set changes the rate and writes the audit log. rollback: drop both functions; alter table public.garages drop column payout_rate.
alter table public.garages add column if not exists payout_rate integer check (payout_rate is null or (payout_rate between 0 and 100));

create or replace function public.admin_garage_partners() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.is_owner()) then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'code', g.code, 'name', g.name, 'owner_name', g.owner_name, 'mobile', g.mobile, 'pincode', g.pincode, 'address', g.address,
    'status', g.status, 'tier', g.tier, 'plan', g.plan, 'rating', g.rating, 'bays', g.bays, 'payout_rate', g.payout_rate) order by g.name)
    from public.garages g where g.deleted_at is null), '[]'::jsonb);
end $$;

create or replace function public.admin_garage_rate_set(p_id uuid, p_rate integer) returns void language plpgsql security definer set search_path = public as $$
declare old integer;
begin
  if not (public.is_admin() or public.is_owner()) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_rate is not null and (p_rate < 0 or p_rate > 100) then raise exception 'the rate must be 0 to 100' using errcode = 'P0001'; end if;
  select payout_rate into old from public.garages where id = p_id and deleted_at is null;
  if not found then raise exception 'garage not found' using errcode = 'P0002'; end if;
  update public.garages set payout_rate = p_rate, updated_at = now() where id = p_id;
  insert into public.audit_log (actor, action, details) values (auth.uid(), 'garage_rate_set', jsonb_build_object('garage', p_id, 'from', old, 'to', p_rate));
end $$;

revoke all on function public.admin_garage_partners(), public.admin_garage_rate_set(uuid, integer) from public;
grant execute on function public.admin_garage_partners(), public.admin_garage_rate_set(uuid, integer) to authenticated;
