-- A garage can pay the company's share too (a Cashfree payment link from Admin), so a remittance or payout can name a garage instead of a mechanic.
-- Before, the ledger required a mechanic on every remittance and payout. Now it needs a mechanic or a garage. Nothing existing changes.
-- rollback: alter table public.ledger_entries drop constraint ledger_entries_partner_check, add constraint ledger_entries_check1 check (entry_type <> all (array['remittance','payout']) or mechanic_id is not null); alter table public.ledger_entries drop column garage_id;
alter table public.ledger_entries add column if not exists garage_id uuid references public.garages(id);
alter table public.ledger_entries drop constraint if exists ledger_entries_check1;
alter table public.ledger_entries drop constraint if exists ledger_entries_partner_check;
alter table public.ledger_entries add constraint ledger_entries_partner_check check (entry_type <> all (array['remittance'::text, 'payout'::text]) or mechanic_id is not null or garage_id is not null);
create index if not exists ledger_entries_garage_idx on public.ledger_entries (garage_id) where garage_id is not null;
