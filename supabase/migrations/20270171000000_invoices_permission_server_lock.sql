-- "Use Invoices" is now enforced by the database too, not just by hiding the tab: an Admin whose Invoices box the owner unticked can no longer create invoices or edit the invoice item list,
-- even by calling the API directly. Reading stays open (booking sheets show invoice totals). Owners and admins whose box is ticked or never set are unaffected (admin_denied is false for them).
-- Edge Functions use the service key and are unaffected. rollback: recreate both policies with only is_admin().
drop policy if exists invoices_admin_add on public.invoices;
create policy invoices_admin_add on public.invoices for insert to authenticated with check (public.is_admin() and not public.admin_denied('manage_invoices'));
drop policy if exists invoice_items_admin on public.invoice_items;
create policy invoice_items_admin on public.invoice_items for all to authenticated using (public.is_admin() and not public.admin_denied('manage_invoices')) with check (public.is_admin() and not public.admin_denied('manage_invoices'));
