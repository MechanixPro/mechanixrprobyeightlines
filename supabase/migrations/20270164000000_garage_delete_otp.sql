-- 1. Deleting a garage: the check for open jobs counted assignments whose booking was deleted or already finished, so a garage with no real open booking could not be deleted.
--    Now only an assignment whose booking is still live (paid or scheduled) counts as an open job.
-- 2. Deleting a garage needs a code emailed to the admin who is deleting it (admin_otps, sent by the admin-otp function, valid 10 minutes, 5 tries, used once).
--    admin_garage_delete now takes the code; the old one-argument version is removed so there is no way around it.
-- rollback: drop function public.admin_garage_delete(uuid, text); re-run 20270133000000_admin_garage_delete.sql; drop function public.admin_otp_use(text, text, text); drop function public.admin_otp_store(uuid, text, text, text); drop table public.admin_otps.
create table if not exists public.admin_otps (
  id uuid primary key default gen_random_uuid(), user_id uuid not null, purpose text not null, target text not null, code_hash text not null,
  expires_at timestamptz not null, attempts integer not null default 0, used_at timestamptz, created_at timestamptz not null default now()
);
alter table public.admin_otps enable row level security;
revoke all on table public.admin_otps from anon, authenticated;
create index if not exists admin_otps_lookup on public.admin_otps (user_id, purpose, target, created_at desc);

create or replace function public.admin_otp_hash(p_user uuid, p_purpose text, p_target text, p_code text) returns text language sql immutable set search_path = public as $$
  select encode(extensions.digest(convert_to(p_code || ':' || p_user::text || ':' || p_purpose || ':' || p_target, 'utf8'), 'sha256'), 'hex');
$$;
revoke all on function public.admin_otp_hash(uuid, text, text, text) from public, anon, authenticated;

-- Called by the admin-otp function (service role) after it has emailed the code. One live code per person, purpose and target.
create or replace function public.admin_otp_store(p_user uuid, p_purpose text, p_target text, p_code text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.admins where user_id = p_user) then raise exception 'not an admin' using errcode = '42501'; end if;
  update public.admin_otps set used_at = now() where user_id = p_user and purpose = p_purpose and target = p_target and used_at is null;
  insert into public.admin_otps (user_id, purpose, target, code_hash, expires_at) values (p_user, p_purpose, p_target, public.admin_otp_hash(p_user, p_purpose, p_target, p_code), now() + interval '10 minutes');
end $$;
revoke all on function public.admin_otp_store(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_otp_store(uuid, text, text, text) to service_role;

-- Checked inside the action it protects. Raises unless the signed-in admin gives the live code for this purpose and target; the code works once.
create or replace function public.admin_otp_use(p_purpose text, p_target text, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare o public.admin_otps; me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in again' using errcode = '42501'; end if;
  select * into o from public.admin_otps where user_id = me and purpose = p_purpose and target = p_target and used_at is null and expires_at > now() order by created_at desc limit 1 for update;
  if not found then raise exception 'Ask for a new code: there is no live code (it lasts 10 minutes).' using errcode = 'P0001'; end if;
  if o.attempts >= 5 then raise exception 'Too many wrong codes. Ask for a new code.' using errcode = 'P0001'; end if;
  if o.code_hash <> public.admin_otp_hash(me, p_purpose, p_target, btrim(coalesce(p_code, ''))) then
    update public.admin_otps set attempts = attempts + 1 where id = o.id;
    raise exception 'That code is not right.' using errcode = 'P0001';
  end if;
  update public.admin_otps set used_at = now() where id = o.id;
end $$;
revoke all on function public.admin_otp_use(text, text, text) from public, anon;
grant execute on function public.admin_otp_use(text, text, text) to authenticated;

drop function if exists public.admin_garage_delete(uuid);

CREATE OR REPLACE FUNCTION public.admin_garage_delete(p_id uuid, p_otp text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g public.garages; n int;
begin
  perform public.kyc_need_admin();
  perform public.admin_otp_use('garage_delete', p_id::text, p_otp);   -- the emailed code must be right, or nothing is deleted
  select * into g from public.garages where id = p_id for update;
  if not found or g.deleted_at is not null then raise exception 'garage not found' using errcode = 'P0002'; end if;
  select count(*) into n from public.garage_assignments ga join public.leads l on l.id = ga.lead_id where ga.garage_id = p_id and ga.status in ('sent', 'received', 'in_work', 'ready') and l.deleted_at is null and l.status in ('paid', 'scheduled');   -- a booking that was deleted or is finished is not an open job
  if n > 0 then raise exception 'This garage has % open job(s). Move or finish them first.', n using errcode = 'P0001'; end if;
  update public.garages set deleted_at = now(), ops_state = 'inactive' where id = p_id;
  update public.garage_access set active = false, revoked_at = coalesce(revoked_at, now()) where garage_id = p_id;
  update public.partner_onboarding_links set revoked_at = now() where partner_kind = 'garage' and partner_id = p_id and revoked_at is null;
  insert into public.partner_onboarding_log (who, action, partner_kind, partner_id) values (auth.uid(), 'garage_deleted', 'garage', p_id);
  insert into public.audit_log (actor, action, details) values (auth.uid(), 'garage_deleted', jsonb_build_object('garage', p_id));
  return jsonb_build_object('ok', true);
end $function$;

revoke all on function public.admin_garage_delete(uuid, text) from public, anon;
grant execute on function public.admin_garage_delete(uuid, text) to authenticated;
