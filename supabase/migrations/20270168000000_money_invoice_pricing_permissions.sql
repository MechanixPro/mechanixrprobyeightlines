-- Three more desk permission boxes for people with Admin access: see Money, use Invoices, edit partner pricing.
-- Nobody loses anything on their own: Money and Invoices stay open unless the owner unticks them; editing prices stays owner-only unless the owner ticks it.
-- Price writes are enforced in the database (the services policy). Money and Invoices hide those Admin tabs.
-- Rollback: restore policy services_admin_write using is_owner(); drop function public.admin_limits(), public.admin_granted(text), public.admin_denied(text); re-run crm_actions from 20270165.
do $$ declare d text; d2 text;
begin
  d := pg_get_functiondef('public.crm_actions()'::regprocedure);
  if d not like '%view_money%' then
    d2 := replace(d, '''collect_garage_dues''', '''collect_garage_dues'',''view_money'',''manage_invoices'',''edit_partner_pricing''');
    if d2 = d then raise exception 'crm_actions: collect_garage_dues not found'; end if;
    execute d2;
  end if;
end $$;

-- explicit saved value of a box for the signed-in person, or null when none was saved (a preset, or no desk row)
create or replace function public.admin_saved_box(p_action text) returns boolean language sql stable security definer set search_path = public as $$
  select (cu.permissions -> 'actions' ->> p_action)::boolean from public.crm_users cu where cu.user_id = auth.uid() and cu.permissions <> '{}'::jsonb;
$$;
create or replace function public.admin_granted(p_action text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.is_owner(), false) or (coalesce(public.is_admin(), false) and coalesce(public.admin_saved_box(p_action), false));
$$;
create or replace function public.admin_denied(p_action text) returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce(public.is_owner(), false) and coalesce(public.admin_saved_box(p_action) = false, false);
$$;
create or replace function public.admin_limits() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('view_money', not public.admin_denied('view_money'), 'manage_invoices', not public.admin_denied('manage_invoices'), 'edit_partner_pricing', public.admin_granted('edit_partner_pricing'));
$$;
revoke all on function public.admin_saved_box(text), public.admin_granted(text), public.admin_denied(text), public.admin_limits() from public, anon;
grant execute on function public.admin_saved_box(text), public.admin_granted(text), public.admin_denied(text), public.admin_limits() to authenticated;

drop policy if exists services_admin_write on public.services;
create policy services_admin_write on public.services for all to authenticated using (public.is_owner() or public.admin_granted('edit_partner_pricing')) with check (public.is_owner() or public.admin_granted('edit_partner_pricing'));
