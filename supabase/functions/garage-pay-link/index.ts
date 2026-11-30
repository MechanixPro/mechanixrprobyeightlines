// POST /functions/v1/garage-pay-link  { lead_id, amount?, offset?, dry? }   (dry: only work out what the garage owes, make no link)  — called from Admin, or from Crew by a team member who runs dispatch.
// Makes a Cashfree payment link (an order on the hosted page) for the company share a garage owes from money it collected from the customer, and returns the link for a WhatsApp message.
// When the garage pays, cashfree-webhook records it in the ledger as a remittance for that garage and booking (purpose 'remittance' in the link notes).
// Uses a Cashfree order and Cashfree's hosted payment page, so it works without Payment Links API access.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminDb, env, json, corsHeaders } from '../_shared/util.ts';
import { createCashfreeOrder, hostedCheckoutUrl, cashfreeReady, NOT_CONFIGURED } from '../_shared/cashfree.ts';
import { garageDues } from '../_shared/garage-dues-live.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  const userClient = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json(req, { error: 'Sign in again' }, 401);
  const db = adminDb();
  const b = await req.json().catch(() => ({}));
  const leadId = String(b.lead_id ?? '');
  // Who may: an admin, or a team member who runs dispatch on a booking they can see (the database decides, as this person).
  const { data: admin } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  let garageId: string | null = null;
  if (!admin) {
    const { data: gate, error: ge } = await userClient.rpc('crm_garage_gate', { p_lead: leadId });
    if (ge) return json(req, { error: ge.message }, ge.code === '42501' ? 403 : 400);
    garageId = String((gate as any)?.garage_id ?? '') || null;
  }
  const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
  if (!lead) return json(req, { error: 'Booking not found' }, 404);
  if (!garageId) {
    const { data: ga } = await db.from('garage_assignments').select('garage_id').eq('lead_id', lead.id).neq('status', 'cancelled').order('assigned_at', { ascending: false }).limit(1).maybeSingle();
    garageId = (ga as any)?.garage_id ?? null;
  }
  if (!garageId) return json(req, { error: 'Send this booking to a garage first' }, 400);
  const { data: g } = await db.from('garages').select('id,name,mobile').eq('id', garageId).maybeSingle();
  if (!g) return json(req, { error: 'Garage not found' }, 404);
  // What the garage owes, worked out here from the invoice and the ledger (the browser never sends the money for a team member).
  const dues = await garageDues(db, lead, garageId);
  if (b.dry) return json(req, { ok: true, dues });
  // An admin's screen may already have netted settlements recorded for the garage as a whole, so an admin's own amount is kept; a team member always gets the server's.
  const adminAmount = Math.round(Number(b.amount) * 100) / 100;
  let amount: number, offset: number;
  if (admin && adminAmount >= 1) { amount = adminAmount; offset = Math.round(Math.max(0, Number(b.offset) || 0) * 100) / 100; }
  else if (dues) { amount = dues.netDue; offset = dues.setOff; }
  else return json(req, { error: 'The bill for this booking is not ready. Make the invoice in Admin first.' }, 400);
  if (!(amount >= 1 && amount <= 100000)) return json(req, { error: amount > 0 ? 'Amount must be between ₹1 and ₹1,00,000' : 'Nothing is left for the garage to pay' }, 400);
  if (offset > 100000) return json(req, { error: 'The set-off amount is not valid' }, 400);
  if (!cashfreeReady()) return json(req, { error: NOT_CONFIGURED }, 503);

  try {
    // A Cashfree order paid on Cashfree's hosted page: the order tags carry the booking, the garage and the set-off, and cashfree-webhook records it. 3 days to pay.
    const o = await createCashfreeOrder({ leadId: lead.id, ref: lead.ref, rupees: amount, phone: String(g.mobile ?? '').replace(/\D/g, '').slice(-10), name: g.name, note: `Company share for ${lead.booking_id ? 'booking ' + lead.booking_id : 'a job'}`, returnPath: '/', expiryMinutes: 3 * 24 * 60, tags: { purpose: 'remittance', garage_id: g.id, ...(offset > 0 ? { offset: String(offset) } : {}) } });
    const link = { url: hostedCheckoutUrl(o.payment_session_id) };
    await db.from('audit_log').insert({ actor: user.id, action: 'garage_pay_link_created', details: { lead: lead.ref, garage: g.name, amount, offset } });
    return json(req, { ok: true, url: link.url, garage: g.name, phone: g.mobile ?? null, amount, offset, dues });
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
