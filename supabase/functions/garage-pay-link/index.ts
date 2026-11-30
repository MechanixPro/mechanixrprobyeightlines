// POST /functions/v1/garage-pay-link  { lead_id, amount, offset? }  — called from the admin panel by a signed-in admin.
// Makes a Cashfree payment link for the company share a garage owes from money it collected from the customer, and returns the link for a WhatsApp message.
// When the garage pays, cashfree-webhook records it in the ledger as a remittance for that garage and booking (purpose 'remittance' in the link notes).
// Cashfree Payment Links must be enabled on the Cashfree account. If it is not, Cashfree's answer is passed back so Admin can say so.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminDb, env, json, corsHeaders } from '../_shared/util.ts';
import { createCashfreeLink, cashfreeReady, NOT_CONFIGURED } from '../_shared/cashfree.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  const userClient = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json(req, { error: 'Sign in again' }, 401);
  const db = adminDb();
  const { data: admin } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) return json(req, { error: 'Not allowed' }, 403);

  const b = await req.json().catch(() => ({}));
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!(amount >= 1 && amount <= 100000)) return json(req, { error: 'Amount must be between ₹1 and ₹1,00,000' }, 400);
  const offset = Math.round(Math.max(0, Number(b.offset) || 0) * 100) / 100;   // what Mechanix Pro owes the garage on this job, set off against the amount asked
  if (offset > 100000) return json(req, { error: 'The set-off amount is not valid' }, 400);
  const { data: lead } = await db.from('leads').select('id,ref,booking_id').eq('id', String(b.lead_id ?? '')).is('deleted_at', null).maybeSingle();
  if (!lead) return json(req, { error: 'Booking not found' }, 404);
  const { data: ga } = await db.from('garage_assignments').select('garage_id').eq('lead_id', lead.id).neq('status', 'cancelled').order('assigned_at', { ascending: false }).limit(1).maybeSingle();
  if (!ga?.garage_id) return json(req, { error: 'Send this booking to a garage first' }, 400);
  const { data: g } = await db.from('garages').select('id,name,mobile').eq('id', ga.garage_id).maybeSingle();
  if (!g) return json(req, { error: 'Garage not found' }, 404);
  if (!cashfreeReady()) return json(req, { error: NOT_CONFIGURED }, 503);

  try {
    const link = await createCashfreeLink({ amount, ref: lead.ref, leadId: lead.id, name: g.name, phone: String(g.mobile ?? '').replace(/\D/g, '').slice(-10), description: `Company share for ${lead.booking_id ? 'booking ' + lead.booking_id : 'a job'}`, notes: { purpose: 'remittance', garage_id: g.id, ...(offset > 0 ? { offset: String(offset) } : {}) } });
    await db.from('audit_log').insert({ actor: user.id, action: 'garage_pay_link_created', details: { lead: lead.ref, garage: g.name, amount, offset } });
    return json(req, { ok: true, url: link.url, garage: g.name, phone: g.mobile ?? null });
  } catch (e) {
    return json(req, { error: (e as Error).message }, 400);
  }
});
