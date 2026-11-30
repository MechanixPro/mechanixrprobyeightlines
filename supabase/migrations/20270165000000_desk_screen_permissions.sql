-- Desk screens get their own permission boxes (they all opened on "Leads" before) and one new action: collect garage dues.
-- Nobody loses access: a screen box that was never saved for a person follows their Leads box; the new action is additive to who could already send a garage link.
-- Rollback: re-run crm_perms/crm_set_permissions/crm_garage_gate from 20261110000000 and 20270160000000; drop function public.crm_screen_pages().
create or replace function public.crm_screen_pages() returns text[] language sql immutable as $$
  select array['callnow','followups','playbooks','dispatch','watch','issues','cancellations','dupes','webleads','garageapp'];
$$;

create or replace function public.crm_perms() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cu public.crm_users; base jsonb; k text;
begin
  if public.is_owner() then base := public.crm_preset('supervisor');
  else
    select * into cu from public.crm_users where user_id = auth.uid() and active;
    if not found then return '{"pages":{},"actions":{}}'::jsonb; end if;
    base := case when cu.permissions = '{}'::jsonb then public.crm_preset(cu.role, cu.designation) else cu.permissions end;
  end if;
  foreach k in array public.crm_screen_pages() loop
    if (base -> 'pages' ->> k) is null then base := jsonb_set(base, array['pages', k], coalesce(base -> 'pages' -> 'leads', 'false'::jsonb)); end if;
  end loop;
  return base;
end; $$;

create or replace function public.crm_set_permissions(p_user uuid, p_perms jsonb, p_designation text default null) returns void
language plpgsql security definer set search_path = public as $$
declare clean jsonb := '{"pages":{},"actions":{}}'::jsonb; x text;
begin
  perform public.crm_require('manage_users');
  foreach x in array public.crm_pages() loop clean := jsonb_set(clean, array['pages', x], to_jsonb(coalesce((p_perms -> 'pages' ->> x)::boolean, false))); end loop;
  foreach x in array public.crm_screen_pages() loop clean := jsonb_set(clean, array['pages', x], to_jsonb(coalesce((p_perms -> 'pages' ->> x)::boolean, false))); end loop;
  foreach x in array public.crm_actions() loop clean := jsonb_set(clean, array['actions', x], to_jsonb(coalesce((p_perms -> 'actions' ->> x)::boolean, false))); end loop;
  update public.crm_users set permissions = clean, designation = coalesce(p_designation, designation) where user_id = p_user;
  insert into public.audit_log (actor, action, details) values (auth.uid(), 'crm_permissions_set', jsonb_build_object('user', p_user));
end; $$;

do $$ declare d text; d2 text;
begin
  -- the new action in the list of actions
  d := pg_get_functiondef('public.crm_actions()'::regprocedure);
  if d not like '%collect_garage_dues%' then
    d2 := replace(d, '''manage_technicians''', '''manage_technicians'',''collect_garage_dues''');
    if d2 = d then raise exception 'crm_actions: manage_technicians not found'; end if;
    execute d2;
  end if;
  -- the garage payment link: also open to anyone with the new box
  d := pg_get_functiondef('public.crm_garage_gate(uuid)'::regprocedure);
  if d not like '%collect_garage_dues%' then
    d2 := replace(d, 'coalesce(public.crm_can(''view_all_leads''), false) or', 'coalesce(public.crm_can(''view_all_leads''), false) or coalesce(public.crm_can(''collect_garage_dues''), false) or');
    if d2 = d then raise exception 'crm_garage_gate: pattern not found'; end if;
    execute d2;
  end if;
end $$;
revoke all on function public.crm_screen_pages() from public;
grant execute on function public.crm_screen_pages() to authenticated;
revoke all on function public.crm_perms(), public.crm_set_permissions(uuid, jsonb, text) from public;
grant execute on function public.crm_perms(), public.crm_set_permissions(uuid, jsonb, text) to authenticated;
