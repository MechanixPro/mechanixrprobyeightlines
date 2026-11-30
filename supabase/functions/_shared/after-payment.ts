// What happens when a confirmation fee is paid, and the sweep that retries and nudges. Used by verify-payment, razorpay-webhook, booking-notify and desk-automation.
// Every message is its own job (notify.ts deliver): claimed once, failure-isolated, logged in the booking history, retryable. None of them can block the payment or each other.
import { adminDb, env, getSetting } from './util.ts';
import { sendEmail, FROM_BOOKING } from './resend.ts';
import { sendCampaign } from './aisensy-send.ts';
import { DESK_TEMPLATES } from './desk-templates.ts';
import { teamEmails } from './desk-notify.ts';
import { paidConfirmation, feeReceipt, quoteMail, etaChanged, mechanicOnTheWay } from './email-templates.ts';
import { COMPANY } from './company.ts';
import { estimatePdf, base64 } from './estimate-pdf.ts';
import { estimateDocFrom } from './estimate-doc.ts';
import { gstSplit } from './confirm-fee.ts';
import { discountedQuote } from './collect-payment.ts';
import { formatWhen } from './when.ts';
import { idParam } from './booking-id.ts';
import { deliver, deliverAll, dueKinds, olderThan, teamPaidMessage, teamNudgeMessage, teamIssueMessage, type Kind, type Result, type Store } from './notify.ts';
import { teamGarageMessage, type EstimateDetail } from './garage.ts';
import { deliveryUpdate, approvalReceived } from './email-templates.ts';
import { sendSmart, sendTemplate, whatsappReady, TPL } from './whatsapp.ts';
import { deliveryText, approvalText, approvalState } from './lifecycle.ts';

type Db = ReturnType<typeof adminDb>;
const FROM_DESK = 'Mechanix Pro Desk <no-reply@mechanixpro.in>';
export const siteInfo = () => ({ siteUrl: env('SITE_URL', 'https://mechanixpro.in'), phoneDisplay: env('PHONE_DISPLAY', '+91 83106 21498'), phoneTel: env('PHONE_TEL', '+918310621498'), whatsappUrl: env('WHATSAPP_URL', 'https://wa.me/918310621498'), email: 'hello@mechanixpro.in' });
export const deskUrl = () => env('DESK_URL', 'https://crew.mechanixpro.in/crm/');

export const dbStore = (db: Db): Store => ({
  async claim(leadId, kind, force = false) { const { data, error } = await db.rpc('notification_claim', { p_lead: leadId, p_kind: kind, p_force: force }); if (error) throw error; return data === true; },
  async finish(leadId, kind, status, error) { await db.rpc('notification_finish', { p_lead: leadId, p_kind: kind, p_status: status, p_error: error ?? null }); },
});

type Ctx = { lead: any; email: string | null; vehicleName: string; service: string; mechanicFirst: string | null; token: string | null; code: string | null; address: string; whenText: string; trackUrl: string };
async function contextOf(db: Db, lead: any): Promise<Ctx> {
  const [cust, bike, svc, mech, sec] = await Promise.all([
    lead.customer_id ? db.from('customers').select('email').eq('id', lead.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    lead.bike_id ? db.from('bikes').select('brand,model').eq('id', lead.bike_id).maybeSingle() : Promise.resolve({ data: null }),
    lead.service_id ? db.from('services').select('name').eq('id', lead.service_id).maybeSingle() : Promise.resolve({ data: null }),
    lead.mechanic_id ? db.from('mechanics').select('name').eq('id', lead.mechanic_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from('booking_secrets').select('track_token,door_code').eq('lead_id', lead.id).maybeSingle(),
  ]);
  const b = bike.data as { brand?: string; model?: string } | null;
  let secrets: any = sec.data;
  // A booking made or paid by hand may have no private tracking link yet. Without it the "Approve now" link in the quote email opens the plain tracking page and fails. Make the link first (safe to repeat: it returns what exists).
  if (!secrets?.track_token) { try { await db.rpc('booking_open_secrets', { p_lead: lead.id }); const again = await db.from('booking_secrets').select('track_token,door_code').eq('lead_id', lead.id).maybeSingle(); secrets = again.data ?? secrets; } catch { /* the link stays the plain page; the team can still send the customer link from the booking */ } }
  const token = secrets?.track_token ?? null;
  return {
    lead, email: (cust.data as any)?.email ?? lead.email ?? null,
    vehicleName: b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') || (lead.vehicle === 'car' ? 'Car' : 'Bike') : (lead.vehicle === 'car' ? 'Car' : 'Bike'),
    service: (svc.data as any)?.name ?? (lead.vehicle === 'car' ? 'Car service or problem check' : 'Bike service'),
    mechanicFirst: (mech.data as any)?.name ? String((mech.data as any).name).trim().split(/\s+/)[0] : null,
    token, code: secrets?.door_code ?? null,
    address: [lead.address, lead.area, lead.pincode].filter(Boolean).join(', ') || 'Bengaluru',
    whenText: lead.preferred_date && lead.preferred_slot ? formatWhen(String(lead.preferred_date), String(lead.preferred_slot), lead.preferred_time ?? null) : 'We will confirm the time',
    trackUrl: token ? `${siteInfo().siteUrl}/track/?t=${token}` : `${siteInfo().siteUrl}/track/`,
  };
}

async function mailTo(db: Db, leadId: string, to: string | null, template: string, mail: { subject: string; html: string; text: string }, extra: { bcc?: string[]; attachments?: { filename: string; content: string }[] } = {}): Promise<Result> {
  if (!to) return { ok: false, skipped: true, error: 'no email address' };
  const r = await sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text, from: FROM_BOOKING, tags: { template }, ...extra });
  await db.from('email_log').insert({ lead_id: leadId, to_email: to, template, status: r.ok ? 'sent' : r.skipped ? 'skipped' : 'failed', provider_id: r.id ?? null, error: r.error ?? null }).then(() => {}, () => {});
  return { ok: r.ok, skipped: r.skipped, error: r.error };
}

const sendConfirmEmail = (db: Db, c: Ctx) => async (): Promise<Result> => {
  const g = gstSplit(Number(c.lead.confirm_fee));
  return mailTo(db, c.lead.id, c.email, 'paid_confirmation', paidConfirmation({ ...siteInfo(), name: c.lead.name, ref: c.lead.booking_id ?? null, vehicle: c.lead.vehicle === 'car' ? 'car' : 'bike', vehicleName: c.vehicleName, service: c.service,
    address: c.address, whenText: c.whenText, amount: Number(c.lead.confirm_fee), gstBase: g.base, gst: g.gst, trackUrl: c.trackUrl, code: c.code }));
};
const sendReceiptEmail = (db: Db, c: Ctx) => async (): Promise<Result> => {
  const g = gstSplit(Number(c.lead.confirm_fee));
  // The receipt number is the booking ID from the invoice numbering (invoice_no_alloc); the final invoice keeps that number and shows this fee as already paid.
  const { data: no, error } = await db.rpc('invoice_no_alloc', { p_lead: c.lead.id });
  if (error || !no) return { ok: false, error: 'could not allocate the receipt number' };
  const date = new Date(Date.now() + 330 * 60_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return mailTo(db, c.lead.id, c.email, 'fee_receipt', feeReceipt({ ...siteInfo(), name: c.lead.name, ref: c.lead.booking_id ?? String(no), number: String(no), dateLabel: date, amount: Number(c.lead.confirm_fee), gstBase: g.base, gst: g.gst, vehicleName: c.vehicleName, service: c.service, company: COMPANY }));
};
// WhatsApp: the existing "Booking confirmed" template through AiSensy, same 5 variables (name, booking, when, mechanic, area). No mechanic yet, so the mechanic slot says "from our team".
const sendConfirmWhatsApp = (db: Db, c: Ctx) => async (): Promise<Result> => {
  if (!c.lead.consent_whatsapp || c.lead.opted_out) return { ok: false, skipped: true, error: 'customer did not agree to WhatsApp updates' };
  if (!env('AISENSY_API_KEY')) return { ok: false, skipped: true, error: 'AiSensy is not connected' };
  const t = DESK_TEMPLATES.find((x) => x.name === 'mxp_booking_confirmed')!;
  const ready = await getSetting<Record<string, boolean>>(db, 'desk_campaigns', {});
  if (!ready[t.campaign]) return { ok: false, skipped: true, error: 'the Booking confirmed template is not approved yet' };
  const r = await sendCampaign({ apiKey: env('AISENSY_API_KEY'), campaignName: t.campaign, phone: c.lead.phone, name: c.lead.name, params: [String(c.lead.name).split(' ')[0], idParam(c.lead), c.whenText, c.mechanicFirst ?? 'from our team', c.lead.area || 'your address'], source: 'mechanix-paid-confirmation' });
  if (r.ok) await db.from('messages').insert({ lead_id: c.lead.id, phone: c.lead.phone, direction: 'out', sender: 'system', body: 'Booking confirmation sent automatically' }).then(() => {}, () => {});
  return r;
};

async function teamRecipients(db: Db): Promise<string[]> {
  const extra = await getSetting<string[]>(db, 'lead_alert_emails', []);
  return [...new Set([...(Array.isArray(extra) ? extra : []), ...(await teamEmails(db))].map((e) => String(e).trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)))];
}
async function mailTeam(db: Db, m: { subject: string; text: string; html: string }, template: string, attachments?: { filename: string; content: string }[]): Promise<Result> {
  const to = await teamRecipients(db);
  if (!to.length) return { ok: false, skipped: true, error: 'no team email addresses are set' };
  let sent = 0, last = '';
  for (const addr of to) { const r = await sendEmail({ to: addr, subject: m.subject, html: m.html, text: m.text, from: FROM_DESK, tags: { template }, ...(attachments && attachments.length ? { attachments } : {}) }); if (r.ok) sent++; else last = r.error ?? 'failed'; }
  return sent > 0 ? { ok: true } : { ok: false, error: last || 'no email was sent' };
}
const sendTeamPaid = (db: Db, c: Ctx) => (): Promise<Result> => mailTeam(db, teamPaidMessage({ bookingId: c.lead.booking_id, vehicle: c.lead.vehicle ?? 'bike', area: c.lead.area, pincode: c.lead.pincode, whenText: c.whenText, amount: Number(c.lead.confirm_fee), deskUrl: deskUrl() }), 'team_paid');

/** The four things that happen when the fee is paid. Safe to call any number of times, from any path. Never throws. */
export async function afterConfirmationPaid(db: Db, leadId: string, force = false): Promise<Record<string, string>> {
  try {
    const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
    if (!lead || lead.confirm_fee == null || !lead.confirm_paid_at) return { skipped: 'not a paid confirmation' };
    try { await db.rpc('booking_open_secrets', { p_lead: leadId }); } catch (e) { console.error('booking secrets', e); }
    const c = await contextOf(db, lead);
    return await deliverAll(dbStore(db), leadId, { confirm_email: sendConfirmEmail(db, c), receipt_email: sendReceiptEmail(db, c), confirm_whatsapp: sendConfirmWhatsApp(db, c), team_paid: sendTeamPaid(db, c) }, force);
  } catch (e) { console.error('afterConfirmationPaid', e); return { error: 'failed' }; }
}
/** Crew's Resend: one kind for one booking, forced. */
export async function resendKind(db: Db, leadId: string, kind: Kind): Promise<string> {
  const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
  if (!lead || lead.confirm_fee == null || !lead.confirm_paid_at) return 'not a paid confirmation';
  const c = await contextOf(db, lead), jobs: Partial<Record<Kind, () => Promise<Result>>> = { confirm_email: sendConfirmEmail(db, c), receipt_email: sendReceiptEmail(db, c), confirm_whatsapp: sendConfirmWhatsApp(db, c), team_paid: sendTeamPaid(db, c) };
  const job = jobs[kind]; if (!job) return 'this message cannot be resent';
  return await deliver(dbStore(db), leadId, kind, job, true);
}

/* ---------- quote and delivery messages (sent by quote-send) ---------- */
/** The estimate PDF attached to the customer's quote email, and a silent copy (bcc) to the team, so the admin sees exactly what the customer got. A failure here never stops the email. */
async function quoteExtras(db: Db, lead: any, q: any, c: Ctx, version: number): Promise<{ bcc?: string[]; attachments?: { filename: string; content: string }[] }> {
  try {
    const { data: ga } = await db.from('garage_assignments').select('garage_id').eq('lead_id', lead.id).neq('status', 'cancelled').order('assigned_at', { ascending: false }).limit(1).maybeSingle();
    const { data: g } = (ga as any)?.garage_id ? await db.from('garages').select('name').eq('id', (ga as any).garage_id).maybeSingle() : { data: null };
    const doc = estimateDocFrom({ lead, q: { ...q, version }, vehicle: c.vehicleName, service: c.service, garage: (g as any)?.name ?? null });
    const team = await teamRecipients(db).catch(() => [] as string[]);
    return { attachments: [{ filename: `Estimate-${String(lead.booking_id ?? lead.ref ?? 'booking').replace(/[^A-Za-z0-9-]/g, '')}${version > 1 ? '-v' + version : ''}.pdf`, content: base64(estimatePdf(doc)) }], ...(team.length ? { bcc: team } : {}) };
  } catch (e) { console.error('quote pdf', (e as Error).message); return {}; }
}
export async function sendQuoteMessages(db: Db, leadId: string, version: number, revised: boolean, force = false, only: 'quote_email' | 'quote_whatsapp' | null = null): Promise<Record<string, string>> {
  const { data: lead } = await db.from('leads').select('*').eq('id', leadId).maybeSingle();
  const { data: q0 } = await db.from('job_quotes').select('*').eq('lead_id', leadId).eq('version', version).maybeSingle();
  if (!lead || !q0) return { error: 'not found' };
  const q = discountedQuote(q0, lead);
  const c = await contextOf(db, lead);
  const email = async (): Promise<Result> => mailTo(db, leadId, c.email, 'quote', quoteMail({ ...siteInfo(), name: lead.name, ref: lead.booking_id ?? null, version, lines: q.lines, subtotal: Number(q.subtotal), discount: Number(q.discount) || 0, gst: Number(q.gst), total: Number(q.total), feeCredit: Number(q.fee_credit), balance: Number(q.balance), etaText: q.eta_text, trackUrl: c.trackUrl, revised }), await quoteExtras(db, lead, q, c, version));
  // The existing "Quote ready" template (mxp_quote_ready_v2): first name, booking, total. The itemised quote and the approval link are in the email and on the tracking page.
  const wa = async (): Promise<Result> => {
    if (!lead.consent_whatsapp || lead.opted_out) return { ok: false, skipped: true, error: 'customer did not agree to WhatsApp updates' };
    if (!env('AISENSY_API_KEY')) return { ok: false, skipped: true, error: 'AiSensy is not connected' };
    const t = DESK_TEMPLATES.find((x) => x.name === 'mxp_quote_ready_v2')!;
    const ready = await getSetting<Record<string, boolean>>(db, 'desk_campaigns', {});
    if (!ready[t.campaign]) return { ok: false, skipped: true, error: 'the Quote ready template is not approved yet' };
    return await sendCampaign({ apiKey: env('AISENSY_API_KEY'), campaignName: t.campaign, phone: lead.phone, name: lead.name, params: [String(lead.name).split(' ')[0], idParam(lead), String(Math.round(Number(q.total)))], source: 'mechanix-quote' });
  };
  const jobs: Record<string, () => Promise<Result>> = {};
  if (!only || only === 'quote_email') jobs[`quote_email:${version}`] = email;
  if (!only || only === 'quote_whatsapp') jobs[`quote_whatsapp:${version}`] = wa;
  return await deliverAll(dbStore(db), leadId, jobs as any, force);
}
export async function sendEtaMessages(db: Db, leadId: string, rev: number, force = false): Promise<Record<string, string>> {
  const { data: lead } = await db.from('leads').select('*').eq('id', leadId).maybeSingle();
  const { data: q } = await db.from('job_quotes').select('eta_text').eq('lead_id', leadId).in('status', ['sent', 'approved']).order('version', { ascending: false }).limit(1).maybeSingle();
  if (!lead || !q) return { error: 'not found' };
  const c = await contextOf(db, lead);
  return await deliverAll(dbStore(db), leadId, { [`eta_email:${rev}`]: async () => mailTo(db, leadId, c.email, 'eta_changed', etaChanged({ ...siteInfo(), name: lead.name, ref: lead.booking_id ?? null, etaText: q.eta_text, trackUrl: c.trackUrl })) } as any, force);
}
export async function notifyTeamDecision(db: Db, leadId: string, version: number, decision: string): Promise<string> {
  const { data: lead } = await db.from('leads').select('booking_id,vehicle,area').eq('id', leadId).maybeSingle();
  if (!lead) return 'not found';
  const line = `${lead.booking_id ?? 'Booking'} (${String(lead.vehicle ?? 'bike').toUpperCase()}${lead.area ? ', ' + lead.area : ''}): customer ${decision === 'changes requested on' ? 'asked for changes to' : decision} quote v${version}.`;
  return await deliver(dbStore(db), leadId, `team_quote_decision:${version}` as Kind, () => mailTeam(db, { subject: `Quote ${decision === 'changes requested on' ? 'changes requested' : decision}: ${lead.booking_id ?? ''}`.trim(), text: `${line}\nOpen: ${deskUrl()}`, html: `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p><p><a href="${deskUrl()}">Open the desk</a></p>` }, 'team_quote'));
}

/** Run by desk-automation every few minutes: retries failed customer messages, tells the team about unpaid links and unassigned paid bookings. Each item once. */
export async function sweepConfirmations(db: Db): Promise<Record<string, number>> {
  const out = { retried: 0, link_nudges: 0, unassigned: 0 };
  const nudgeMin = Number(await getSetting(db, 'confirm_nudge_minutes', 30)) || 30, unMin = Number(await getSetting(db, 'unassigned_alert_minutes', 15)) || 15;
  const since = new Date(Date.now() - 3 * 86400_000).toISOString();
  // 1. paid in the last 3 days: anything not sent yet (never run, or failed) is run again
  const { data: paid } = await db.from('leads').select('id').not('confirm_fee', 'is', null).not('confirm_paid_at', 'is', null).gt('confirm_paid_at', since).is('deleted_at', null).limit(40);
  for (const l of paid ?? []) {
    const { data: rows } = await db.from('booking_notifications').select('kind,status,attempts').eq('lead_id', l.id);
    const todo = dueKinds(rows ?? [], ['confirm_email', 'receipt_email', 'confirm_whatsapp', 'team_paid']);
    if (todo.length) { await afterConfirmationPaid(db, l.id); out.retried++; }
  }
  // 2. link sent, unpaid after N minutes
  const { data: unpaid } = await db.from('leads').select('id,booking_id,vehicle,area,payment_link_sent_at').not('confirm_fee', 'is', null).is('confirm_paid_at', null).not('payment_link_sent_at', 'is', null).is('deleted_at', null).in('status', ['payment_sent', 'new', 'contacted', 'quoted']).gt('payment_link_sent_at', since).limit(40);
  for (const l of unpaid ?? []) if (olderThan(l.payment_link_sent_at, nudgeMin)) {
    const r = await deliver(dbStore(db), l.id, 'team_link_unpaid', () => mailTeam(db, teamNudgeMessage('team_link_unpaid', { bookingId: l.booking_id, vehicle: l.vehicle ?? 'bike', area: l.area, minutes: nudgeMin, deskUrl: deskUrl() }), 'team_nudge'));
    if (r === 'sent') out.link_nudges++;
  }
  // 3. paid, no mechanic after M minutes
  const { data: bare } = await db.from('leads').select('id,booking_id,vehicle,area,confirm_paid_at').not('confirm_fee', 'is', null).not('confirm_paid_at', 'is', null).is('mechanic_id', null).is('deleted_at', null).in('status', ['paid', 'scheduled']).gt('confirm_paid_at', since).limit(40);
  for (const l of bare ?? []) if (olderThan(l.confirm_paid_at, unMin)) {
    const r = await deliver(dbStore(db), l.id, 'team_unassigned', () => mailTeam(db, teamNudgeMessage('team_unassigned', { bookingId: l.booking_id, vehicle: l.vehicle ?? 'bike', area: l.area, minutes: unMin, deskUrl: deskUrl() }), 'team_nudge'));
    if (r === 'sent') out.unassigned++;
  }
  return out;
}

/** The mechanic marked On the way: one email to the customer with the private live link, once per booking (booking_notifications ontheway_email). There is no approved WhatsApp template for this yet, so WhatsApp is not sent. Never throws. */
export async function sendOnTheWay(db: Db, leadId: string, force = false): Promise<string> {
  try {
    const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
    if (!lead || lead.confirm_fee == null || !lead.confirm_paid_at) return 'not a paid confirmation';
    const c = await contextOf(db, lead);
    return await deliver(dbStore(db), leadId, 'ontheway_email', async () => c.token ? mailTo(db, leadId, c.email, 'mechanic_on_the_way', mechanicOnTheWay({ ...siteInfo(), name: lead.name, ref: lead.booking_id ?? null, mechanicFirst: c.mechanicFirst, trackUrl: c.trackUrl })) : { ok: false, skipped: true, error: 'no tracking link yet' }, force);
  } catch (e) { console.error('sendOnTheWay', (e as Error).message); return 'failed'; }
}
/** A customer reported a problem: one team email per issue (team_issue:N), plus the issue itself in the desk. Never throws. */
export async function notifyTeamIssue(db: Db, leadId: string, n: number, category: string): Promise<string> {
  try {
    const { data: lead } = await db.from('leads').select('booking_id,vehicle,area').eq('id', leadId).maybeSingle();
    if (!lead) return 'not found';
    const k = `team_issue:${Math.max(1, Math.min(999, n || 1))}` as Kind;
    return await deliver(dbStore(db), leadId, k, () => mailTeam(db, teamIssueMessage({ bookingId: lead.booking_id, vehicle: lead.vehicle ?? 'bike', area: lead.area, category, deskUrl: deskUrl() }), 'team_issue'));
  } catch (e) { console.error('notifyTeamIssue', (e as Error).message); return 'failed'; }
}
/** A partner garage sent an estimate (n = its number for this job) or marked the vehicle ready: one team email each, logged in booking_notifications. No customer name or number. Never throws. */
/** The garage's estimate as a PDF for the team email. Never throws: without it the email still goes, with every line in the body. */
export async function estimateAttachment(db: Db, lead: any, d: EstimateDetail, garageName: string, n: number): Promise<{ filename: string; content: string }[] | undefined> {
  try {
    const [{ data: bike }, { data: svc }] = await Promise.all([lead.bike_id ? db.from('bikes').select('brand,model').eq('id', lead.bike_id).maybeSingle() : Promise.resolve({ data: null }), lead.service_id ? db.from('services').select('name').eq('id', lead.service_id).maybeSingle() : Promise.resolve({ data: null })]);
    const b: any = bike, vehicle = b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : null;
    const doc = estimateDocFrom({ lead, q: { lines: d.lines, subtotal: d.subtotal, gst: d.gst, total: d.total, eta_text: d.day ? 'Return by ' + d.day + (d.hours ? ', about ' + d.hours + ' hours of work' : '') : d.hours ? 'About ' + d.hours + ' hours of work' : null, notes: d.notes, version: Math.max(1, n || 1), created_at: new Date().toISOString() }, vehicle, service: (svc as any)?.name ?? null, garage: garageName });
    return [{ filename: `Garage-estimate-${String(lead.booking_id ?? lead.ref ?? 'booking').replace(/[^A-Za-z0-9-]/g, '')}-v${Math.max(1, n || 1)}.pdf`, content: base64(estimatePdf(doc)) }];
  } catch (e) { console.error('garage estimate pdf', (e as Error).message); return undefined; }
}
export async function notifyTeamGarage(db: Db, leadId: string, kind: 'estimate' | 'ready', n: number, garageName: string, total?: number, detail?: EstimateDetail): Promise<string> {
  try {
    const { data: lead } = await db.from('leads').select('id,ref,name,booking_id,vehicle,bike_id,service_id').eq('id', leadId).maybeSingle();
    if (!lead) return 'not found';
    const k = (kind === 'ready' ? 'team_garage_ready' : `team_garage_estimate:${Math.max(1, Math.min(999, n || 1))}`) as Kind;
    const attachments = kind === 'estimate' && detail?.lines?.length ? await estimateAttachment(db, lead, detail, garageName, n) : undefined;
    return await deliver(dbStore(db), leadId, k, () => mailTeam(db, teamGarageMessage(kind, { bookingId: lead.booking_id, vehicle: lead.vehicle ?? 'bike', garageName, total, deskUrl: deskUrl(), detail }), 'team_garage', attachments));
  } catch (e) { console.error('notifyTeamGarage', (e as Error).message); return 'failed'; }
}

/* ---------- lifecycle messages (booking-notify delivery_update, approval_notice, estimate_rejected; quote-decision on a customer approval) ---------- */
/** WhatsApp through the Meta Cloud API with the existing sendSmart pattern: plain text inside the 24 hour window, the approved template outside it. Needs the customer's WhatsApp consent. Never throws. */
async function waNotice(db: Db, lead: any, text: string, template: { name: string; params: string[] }): Promise<Result> {
  if (!lead.consent_whatsapp || lead.opted_out) return { ok: false, skipped: true, error: 'customer did not agree to WhatsApp updates' };
  if (!whatsappReady()) return { ok: false, skipped: true, error: 'WhatsApp is not connected' };
  const phone = String(lead.phone ?? '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) return { ok: false, skipped: true, error: 'no valid phone number' };
  const id = await sendSmart(db as any, { id: lead.id, phone, last_customer_msg_at: lead.last_customer_msg_at ?? null }, text, template);
  return id ? { ok: true } : { ok: false, error: `WhatsApp did not accept the message. Outside the 24 hour window it needs the approved template ${template.name}.` };
}
const firstOf = (n: unknown) => String(n ?? '').trim().split(/\s+/)[0] || 'there';

/** The vehicle is ready or delivered: one email and one WhatsApp to the customer, once per stage (booking_notifications delivery_*_email / _whatsapp). Needs the stage to be set in the database first. Never throws. */
export async function sendDeliveryUpdate(db: Db, leadId: string, stage: 'ready' | 'delivered', force = false): Promise<Record<string, string>> {
  try {
    const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
    if (!lead) return { error: 'not found' };
    const reached = stage === 'ready' ? ['ready', 'delivered', 'closed'] : ['delivered', 'closed'];
    if (!reached.includes(String(lead.delivery_stage ?? ''))) return { error: stage === 'ready' ? 'the vehicle is not marked ready yet' : 'the vehicle is not marked delivered yet' };
    const c = await contextOf(db, lead), s = stage === 'ready' ? 'delivery_ready' : 'delivery_done', text = deliveryText(stage, lead, c.vehicleName);
    const tpl = stage === 'ready' ? TPL.deliveryReady() : TPL.deliveryDone();
    return await deliverAll(dbStore(db), leadId, {
      [`${s}_email`]: async () => mailTo(db, leadId, c.email, s, deliveryUpdate({ ...siteInfo(), name: lead.name, ref: lead.booking_id ?? null, stage, vehicleName: c.vehicleName, trackUrl: c.trackUrl })),
      [`${s}_whatsapp`]: () => waNotice(db, lead, text, { name: tpl, params: [firstOf(lead.name), c.vehicleName, lead.booking_id ?? 'request'] }),
    } as any, force);
  } catch (e) { console.error('sendDeliveryUpdate', (e as Error).message); return { error: 'failed' }; }
}

/** An approved quote (by the customer or by an admin on their behalf): the customer gets an email and a WhatsApp, the assigned partner garage gets a notice. Once per quote version. Never throws. */
export async function sendApprovalNotice(db: Db, leadId: string, force = false): Promise<Record<string, string>> {
  try {
    const { data: lead } = await db.from('leads').select('*').eq('id', leadId).is('deleted_at', null).maybeSingle();
    if (!lead) return { error: 'not found' };
    const { data: q } = await db.from('job_quotes').select('version,status,decided_at,decided_method,decided_via').eq('lead_id', leadId).eq('status', 'approved').order('version', { ascending: false }).limit(1).maybeSingle();
    if (!q) return { error: 'there is no approved quote' };
    const ap = approvalState(q), by = ap.by === 'admin' ? 'admin' : 'customer', n = Number(q.version);
    const c = await contextOf(db, lead), text = approvalText(by, lead);
    const jobs: Record<string, () => Promise<Result>> = {
      [`approval_email:${n}`]: async () => mailTo(db, leadId, c.email, 'quote_approved', approvalReceived({ ...siteInfo(), name: lead.name, ref: lead.booking_id ?? null, by, trackUrl: c.trackUrl })),
      [`approval_whatsapp:${n}`]: () => waNotice(db, lead, text, { name: TPL.approval(), params: [firstOf(lead.name), lead.booking_id ?? 'request'] }),
      [`garage_approved:${n}`]: async () => {
        const { data: a } = await db.from('garage_assignments').select('garage_id').eq('lead_id', leadId).in('status', ['sent', 'received', 'in_work', 'ready']).maybeSingle();
        if (!a) return { ok: false, skipped: true, error: 'no partner garage on this booking' };
        const { data: g } = await db.from('garages').select('name,mobile').eq('id', a.garage_id).maybeSingle();
        const mob = String((g as any)?.mobile ?? '').replace(/\D/g, '').slice(-10);
        if (!/^[6-9]\d{9}$/.test(mob)) return { ok: false, skipped: true, error: 'the garage has no valid mobile' };
        if (!whatsappReady()) return { ok: false, skipped: true, error: 'WhatsApp is not connected' };
        const id = await sendTemplate(mob, TPL.garageApproved(), [firstOf((g as any)?.name), lead.booking_id ?? 'request']);   // template only: the garage app also shows the approval on the job
        return id ? { ok: true } : { ok: false, error: `WhatsApp did not accept the garage notice (template ${TPL.garageApproved()})` };
      },
    };
    return await deliverAll(dbStore(db), leadId, jobs as any, force);
  } catch (e) { console.error('sendApprovalNotice', (e as Error).message); return { error: 'failed' }; }
}

/** The desk rejected a garage estimate with a remark: the garage gets a WhatsApp notice (the remark is also on the job in the garage app). Once per estimate number. Never throws. */
export async function notifyGarageEstimateRejected(db: Db, leadId: string, estimateId: string): Promise<string> {
  try {
    const { data: e } = await db.from('garage_estimates').select('id,status,review_note,assignment_id').eq('id', estimateId).maybeSingle();
    if (!e || e.status !== 'rejected') return 'the estimate is not rejected';
    const { data: a } = await db.from('garage_assignments').select('garage_id,lead_id').eq('id', e.assignment_id).maybeSingle();
    if (!a || a.lead_id !== leadId) return 'not found';
    const [{ data: g }, { data: lead }, { data: all }] = await Promise.all([db.from('garages').select('mobile').eq('id', a.garage_id).maybeSingle(), db.from('leads').select('booking_id').eq('id', leadId).maybeSingle(), db.from('garage_estimates').select('id,created_at').eq('assignment_id', e.assignment_id).order('created_at')]);
    const n = Math.max(1, Math.min(999, ((all ?? []).findIndex((x: any) => x.id === estimateId) + 1) || 1)), mob = String((g as any)?.mobile ?? '').replace(/\D/g, '').slice(-10);
    return await deliver(dbStore(db), leadId, `garage_estimate_rejected:${n}` as Kind, async () => {
      if (!/^[6-9]\d{9}$/.test(mob)) return { ok: false, skipped: true, error: 'the garage has no valid mobile' };
      if (!whatsappReady()) return { ok: false, skipped: true, error: 'WhatsApp is not connected' };
      const id = await sendTemplate(mob, TPL.garageRejected(), [lead?.booking_id ?? 'request', String(e.review_note ?? '').slice(0, 160)]);
      return id ? { ok: true } : { ok: false, error: `WhatsApp did not accept the garage notice (template ${TPL.garageRejected()})` };
    });
  } catch (err) { console.error('notifyGarageEstimateRejected', (err as Error).message); return 'failed'; }
}
