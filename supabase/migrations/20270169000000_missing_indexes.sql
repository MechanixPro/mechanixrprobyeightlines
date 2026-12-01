-- Missing indexes found by comparing the live database with the columns the app and Edge Functions filter, join and sort by.
-- Only indexes that did not exist. All use IF NOT EXISTS, so running this twice is safe. Tables are small, so the build is instant.

-- Foreign keys (joins and cascading deletes stay fast as the data grows)
create index if not exists crm_playbook_flags_playbook_idx on public.crm_playbook_flags (playbook_id);
create index if not exists crm_ticket_notes_ticket_idx on public.crm_ticket_notes (ticket_id, created_at);
create index if not exists crm_tickets_garage_idx on public.crm_tickets (garage_id) where garage_id is not null;
create index if not exists crm_tickets_rsa_idx on public.crm_tickets (rsa_case_id) where rsa_case_id is not null;
create index if not exists email_log_lead_idx on public.email_log (lead_id) where lead_id is not null;
create index if not exists garage_announcement_reads_garage_idx on public.garage_announcement_reads (garage_id);
create index if not exists garage_cancel_requests_garage_idx on public.garage_cancel_requests (garage_id);
create index if not exists garage_cancel_requests_lead_idx on public.garage_cancel_requests (lead_id);
create index if not exists garage_estimates_quote_idx on public.garage_estimates (converted_quote_id) where converted_quote_id is not null;
create index if not exists garage_visits_garage_idx on public.garage_visits (garage_id);
create index if not exists garages_hub_idx on public.garages (hub_id) where hub_id is not null;
create index if not exists mechanics_garage_idx on public.mechanics (garage_id) where garage_id is not null;
create index if not exists mechanics_hub_idx on public.mechanics (hub_id) where hub_id is not null;
create index if not exists handovers_mechanic_idx on public.handovers (mechanic_id) where mechanic_id is not null;
create index if not exists invoices_customer_idx on public.invoices (customer_id) where customer_id is not null;
create index if not exists job_commission_garage_idx on public.job_commission (garage_id) where garage_id is not null;
create index if not exists job_commission_mechanic_idx on public.job_commission (mechanic_id) where mechanic_id is not null;
create index if not exists leads_bike_idx on public.leads (bike_id) where bike_id is not null;
create index if not exists leads_service_idx on public.leads (service_id) where service_id is not null;
create index if not exists rsa_case_events_case_idx on public.rsa_case_events (case_id, created_at);
create index if not exists rsa_cases_garage_idx on public.rsa_cases (garage_id) where garage_id is not null;
create index if not exists rsa_cases_mechanic_idx on public.rsa_cases (mechanic_id) where mechanic_id is not null;
create index if not exists rsa_cases_ticket_idx on public.rsa_cases (ticket_id) where ticket_id is not null;
create index if not exists tech_job_links_mechanic_idx on public.tech_job_links (mechanic_id);
create index if not exists tech_locations_mechanic_idx on public.tech_locations (mechanic_id);
create index if not exists wa_conversations_lead_idx on public.wa_conversations (lead_id) where lead_id is not null;
create index if not exists customer_merges_dropped_idx on public.customer_merges (dropped);
create index if not exists lead_merges_dropped_idx on public.lead_merges (dropped);

-- Payment webhooks look a booking up by these ids
create index if not exists leads_rzp_order_idx on public.leads (rzp_order_id) where rzp_order_id is not null;
create index if not exists leads_payment_link_idx on public.leads (payment_link_id) where payment_link_id is not null;
create index if not exists leads_final_link_idx on public.leads (final_link_id) where final_link_id is not null;

-- Lists and screens that filter or sort by these
create index if not exists leads_preferred_date_idx on public.leads (preferred_date) where deleted_at is null;
create index if not exists leads_confirm_paid_idx on public.leads (confirm_paid_at desc) where confirm_paid_at is not null;
create index if not exists leads_final_paid_idx on public.leads (final_paid_at desc) where final_paid_at is not null;
create index if not exists leads_updated_idx on public.leads (updated_at desc);
create index if not exists customers_created_idx on public.customers (created_at desc);
create index if not exists mechanics_active_idx on public.mechanics (active, name);
create index if not exists mechanics_phone_idx on public.mechanics (phone);
create index if not exists garages_ops_state_idx on public.garages (ops_state) where deleted_at is null;
create index if not exists garage_assignments_status_idx on public.garage_assignments (status, updated_at desc);
create index if not exists garage_estimates_status_idx on public.garage_estimates (status, created_at desc);
create index if not exists job_quotes_status_idx on public.job_quotes (status, created_at desc);
create index if not exists ledger_entries_created_idx on public.ledger_entries (created_at desc);
create index if not exists ledger_entries_occurred_idx on public.ledger_entries (occurred_on desc);
create index if not exists crm_activities_kind_idx on public.crm_activities (kind, created_at desc);
create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists tech_job_links_expires_idx on public.tech_job_links (expires_at);
create index if not exists partner_onboarding_log_partner_idx on public.partner_onboarding_log (partner_id, at desc);
create index if not exists warranty_cards_created_idx on public.warranty_cards (created_at desc);
create index if not exists crm_automation_log_ok_idx on public.crm_automation_log (ran_at desc) where ok = false;
