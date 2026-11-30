// Loads one garage booking's data and works out the dues (see garage-dues.ts). Deno side: the invoice is the saved one, else the booking's bill built like the invoice.
import { buildInvoice } from './invoice.ts';
import { getSetting } from './util.ts';
import { jobDues, sumEntries, garagePct, type Dues } from './garage-dues.ts';

export type GarageDues = Dues & { ref: string; status: string; date: string; place: string; adjustNote: string | null; garageId: string; garageName: string; garagePhone: string | null };

export async function garageDues(db: any, lead: any, garageId: string): Promise<GarageDues | null> {
  const [{ data: garage }, { data: saved }, { data: services }, { data: bike }, { data: entries }, std] = await Promise.all([
    db.from('garages').select('id,name,mobile,payout_rate').eq('id', garageId).maybeSingle(),
    db.from('invoices').select('total,taxable').eq('lead_id', lead.id).is('voided_at', null).order('revision', { ascending: false }).limit(1).maybeSingle(),
    db.from('services').select('id,kind,name,price'),
    lead.bike_id ? db.from('bikes').select('big_bike,engine_class').eq('id', lead.bike_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from('ledger_entries').select('id,entry_type,collected_by,amount,reverses_id').eq('lead_id', lead.id),
    getSetting(db, 'garage_pct', 30),
  ]);
  if (!garage) return null;
  let bill: { total: number; taxable: number } | null = saved ? { total: Number((saved as any).total), taxable: Number((saved as any).taxable) } : null;
  if (!bill) { try { const b = buildInvoice({ ...lead, big_bike: (bike as any)?.big_bike ?? false, engine_class: (bike as any)?.engine_class ?? null }, (services ?? []) as any); if (b.total > 0) bill = { total: b.total, taxable: b.taxable }; } catch { bill = null; } }
  if (!bill || !(bill.total > 0)) return null;
  const s = sumEntries(entries ?? []);
  const d = jobDues({ total: bill.total, taxable: bill.taxable, byChannel: s.byChannel, pct: garagePct({ lead, garage, standard: std }), adjust: Number(lead.commission_adjust) || 0, allocated: s.allocated });
  return { ...d, ref: String(lead.booking_id ?? lead.ref), status: String(lead.status), date: String(lead.completed_at ?? lead.paid_at ?? lead.created_at), place: String(lead.job_place ?? 'garage'), adjustNote: lead.commission_note ?? null,
    garageId: String(garage.id), garageName: String(garage.name), garagePhone: (garage as any).mobile ?? null };
}
