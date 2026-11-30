// POST /functions/v1/admin-otp  { purpose: 'garage_delete', target: <garage id> } — an admin asks for a code to confirm a risky action. The code is emailed to THAT admin's own address only.
// The action itself (admin_garage_delete) checks the code in the database, so the code cannot be skipped. One code a minute, valid 10 minutes, five tries, used once.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminDb, env, json, corsHeaders } from '../_shared/util.ts';
import { sendEmail } from '../_shared/resend.ts';
import { otpMail, newCode, maskEmail } from '../_shared/otp-mail.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  const userClient = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user || !user.email) return json(req, { error: 'Sign in again' }, 401);
  const db = adminDb();
  const { data: admin } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) return json(req, { error: 'Not allowed' }, 403);
  const b = await req.json().catch(() => ({}));
  const purpose = String(b.purpose ?? ''), target = String(b.target ?? '');
  if (purpose !== 'garage_delete' || !/^[0-9a-f-]{36}$/.test(target)) return json(req, { error: 'Unknown request' }, 400);
  const { data: g } = await db.from('garages').select('id,name').eq('id', target).is('deleted_at', null).maybeSingle();
  if (!g) return json(req, { error: 'Garage not found' }, 404);
  const { data: recent } = await db.from('admin_otps').select('created_at').eq('user_id', user.id).eq('purpose', purpose).eq('target', target).gte('created_at', new Date(Date.now() - 60_000).toISOString()).limit(1);
  if (recent && recent.length) return json(req, { error: 'A code was just sent. Wait a minute before asking for another.' }, 429);
  const code = newCode();
  const { error: se } = await db.rpc('admin_otp_store', { p_user: user.id, p_purpose: purpose, p_target: target, p_code: code });
  if (se) { console.error('admin-otp store', se.message); return json(req, { error: 'Could not make a code. Try again.' }, 500); }
  const mail = otpMail({ code, what: `deleting the garage ${g.name}` });
  const r = await sendEmail({ to: user.email, subject: mail.subject, html: mail.html, text: mail.text, tags: { template: 'admin_otp' } });
  if (!r.ok) return json(req, { error: r.skipped ? 'Email is not set up, so no code could be sent.' : 'The email could not be sent: ' + (r.error ?? 'try again') }, 502);
  await db.from('audit_log').insert({ actor: user.id, action: 'admin_otp_sent', details: { purpose, target } });
  return json(req, { ok: true, sent_to: maskEmail(user.email) });
});
