// Mechanix Pro admin panel — Supabase Auth + Row Level Security. All data access is checked in the database.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { leadDetailRows, sourceReport, vehicleOf, VEHICLE_LABEL } from './lead-view.js';
import { customerRows, searchCustomers, mechanicStats, cleanCustomerEdit, cleanBikeEdit } from './people.js';
import { couponRows } from './coupon-view.js';
import { rangeFor, buildReport, reportCsv, payoutReport } from './report.js';
import { splitJob } from './split.js';
import { pinRows, validPin, cleanPin, cleanPinName } from './pins-view.js';
import { interestCounts, waitlistRows, interestLabel } from './waitlist-view.js';
import { buildInvoice as buildInvoiceRaw, missingDetails } from './invoice.js';
import { missingInvoiceCandidates, planCandidates, bannerHtml, reviewHtml, createMissing, summaryText, autoInvoice, invoiceProblem, feeUnpaid } from './invoice-auto.js';
import { buildNewBooking } from './new-booking.js';
import { buildServiceEdit } from './booking-edit.js';
import { GROUPS, groupOf, firstTab, navBadges } from './nav.js';
import { boardGroups, stageGroups, WAY_STAGES, nextStep, paidNeedsMechanic, paidInfo } from './board.js';
import { boardHtml, stageBoardHtml, paidBadge as paidChipHtml } from './board-view.js';
import { docKey, latestDocs, nextDocKey, combineDocs, mechanicCut, snapshotRow, sameFigures, filterRegister, registerTotals, byMechanic, gstSummary, registerCsv } from './invoice-register.js';
import { jobAccount, jobAccountOwn, mechanicAccount, summaryCards } from './ledger.js';
import { packagePriceFor, packageMatrix, ENGINE_LABELS } from './package-price.js';
import { buildEntry } from './ledger-forms.js';
import { filterAccounts, salesCsv, ledgerCsv, entryLabel } from './sales-view.js';
import { tellUrl, customerDetailsMessage, customerPayLinkMessage, partnerDetailsMessage } from './tell-mechanic.js';
import { effectiveRate, jobSplit, cleanCommission, payoutShareText, statementShareText, PLACES, garageRequestMessage } from './commission.js';
import { customerSummaries, customerLeads, normPhone, bookingRows, summarize } from './customer-bookings.js';
import { adsConversions } from './ads-export.js';
import { bookingStep, nextAction as stepAction, stepGuard, lostReasonCheck, LOST_REASONS, conversionReport, paidBadge, flowPaid, balanceOpen } from './booking-steps.js';
import { PILLS, pillsHtml, maskPhone, PILLS_FOR, defaultPill, pillFor } from './booking-pills.js';
import { progressSteps, progressHtml, moneyTriple, moneyHtml, codeCardHtml, partnerCardHtml } from './booking-head.js';
import { createFlow } from './flow-core.js';
import { statusOptions, stateFromLead, PLAIN_STATES } from './manage-rules.js';
import { isCrewTab, crewView, mountCrew } from './crew-screens.js';
import { createGarageDesk } from './garage-desk.js';
import { watchList, watchCard, redCount } from "./watch.js";
import { createWaDesk } from './wa-desk.js';   // WhatsApp supervision
import { createFunnelDesk, createRouting } from "./funnel.js";   // Conversion screen
import { createSpeedPanel } from "./speed-panel.js";
import { createDupesPanel } from "./dupes-panel.js";
import { createImportPanel, phoneSet } from "./import-panel.js";
import { createTargetsPanel } from "./targets-panel.js";
import { createKycView } from "./kyc-view.js";
import { createGaragesView } from "./garages-view.js";   // sales targets on the Sales page   // lead speed on the Sales page
import { createQuoteDoc } from "./quote-doc.js";   // numbered quote page
import { createMechanicDesk } from './mechanic-desk.js';
import { STATUS, skeleton, errorState, labelTables, initShell, initials } from './ds.js';
import { moneyCell, shareCompact, chipsHtml, totalsRow, tableHtml, rupeeText, clip, dateText, moneyWhole } from './money-table.js';
import { issueRows, openIssueCount, warrantyInfo, KIND_LABEL, STATUS_LABEL } from './issue-view.js';

const C = window.MXP || {};
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupee = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const BOOKED_STATUSES = ['paid', 'scheduled', 'completed'];
const STATUSES = ['new', 'contacted', 'quoted', 'payment_sent', 'paid', 'scheduled', 'completed', 'lost'];
// One vocabulary (ds.js): paid and scheduled both read "Booked" in pills, lists and the pipeline. The status dropdown must still be able to set either stored value, so its second entry reads "Visit scheduled" (the word Booked appears once).
const LABEL = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label]));
const OPTION_LABEL = { ...LABEL, scheduled: 'Visit scheduled' };
// A lead has no booking ID until it is confirmed: show the ID when there is one, else the word Lead. The private ref (L-...) is never shown.
const leadNo = (l) => (l && l.lead_no ? 'L-' + String(l.lead_no).padStart(4, '0') : 'Lead');   // L-0001, L-0002 ... in the order leads arrived
const bid = (l) => (l && l.booking_id) || leadNo(l);
const bkg = (l) => (l && l.booking_id ? 'booking ' + l.booking_id : 'booking');
// The step bar: Lead, Called, Quote sent, Confirmed, Scheduled, Done (worked out from the status, first contact and booking ID). Spans, because it also sits inside list buttons.
const stepBar = (l, compact) => {
  const st = bookingStep(l), note = st.closed ? (st.closed === 'junk' ? 'Junk' : 'Lost') + ' at ' + st.label : 'Step ' + (st.index + 1) + ' of 6: ' + st.label;
  const pb = paidBadge(l), chips = (pb ? ` <span class="pill ${pb.tone === 'good' ? 'paid' : 'lost'}">${esc(pb.text)}</span>` : '') + (st.sub ? ` <span class="pill">${esc(st.sub.label)}</span>` : '');
  return `<span class="steps${compact ? ' compact' : ''}${st.closed ? ' closed' : ''}" role="img" aria-label="Booking steps. ${esc(note)}">${st.steps.map((x) => `<span class="step ${x.state}"><span>${esc(x.label)}</span></span>`).join('')}</span>${chips}`;
};
// The one button for the next step. Call now is a phone link that also marks the lead contacted.
const nextBtn = (l) => {
  const a = stepAction(l); if (!a) return '';
  return `<p class="next-step">${a.key === 'call' ? `<a class="btn btn-primary btn-sm" href="tel:+91${esc(l.phone)}" data-act="stepCall">${a.label}</a>` : `<button class="btn btn-primary btn-sm" type="button" data-act="stepNext" data-key="${a.key}">${a.label}</button>`}</p>`;
};
const SLOT = { morning: 'Morning 9–12', afternoon: 'Afternoon 12–4', evening: 'Evening 4–8', asap: 'ASAP (SOS)' };

if (!C.supabaseUrl || !C.supabaseAnonKey) {
  $('#login').innerHTML = '<h1>Admin not connected yet</h1><p class="muted">Add your Supabase URL and anon key to <code>/assets/js/config.js</code>, then reload.</p>';
  throw new Error('Supabase not configured');
}
const sb = createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
const S = { catalog: [], invNo: {}, icsel: new Set(), imode: false, isel: new Set(), me: null, tab: 'dash', lastTab: {}, invoices: [], invoicesAll: [], cb: { q: '', id: null }, ledger: [], sf: { period: 'month', mechanic: '', status: '', q: '', channel: '', gst: '', from: '', to: '' }, finJob: null, finKind: 'payment', mlOpen: null, ifl: { gst: '', rate: '', mechanic: '', period: 'month', q: '', from: '', to: '' }, leads: [], services: [], settings: {}, customers: [], bikes: [], mechanics: [], coupons: [], homeimgs: [], issues: [], pins: [], pq: '', waitlist: [], wi: '', wq: '', ifilter: 'open', selMode: false, sel: new Set(), range: '30d', df: { range: '7d', from: '', to: '', src: '', area: '', svc: '' }, cq: '', q: '', status: 'paid', fFrom: '', fTo: '', assign: 'all', open: null, openCust: null, channel: null };

// A failed action that nobody caught must still tell the person, never fail silently.
window.addEventListener('unhandledrejection', (e) => { const r = e.reason; console.error('unhandled', r); toast('That did not work: ' + String((r && r.message) || r || 'something went wrong').replace(/^Error:\s*/, '').slice(0, 140)); });
function toast(m, ms = 2600) { const t = document.createElement('div'); t.className = 'toast fade'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
async function audit(action, details) { try { await sb.from('audit_log').insert({ action, details, actor: S.me.user_id }); } catch (e) {} }
const basis = () => 'before_gst'; // payouts are always worked out on the amount before GST
const fee = (id, d) => S.services.find((x) => x.id === id)?.price ?? d;
// New customers pay the small slot fee; a phone with an earlier completed job pays the checkup and quote fee.
const slotFeeFor = (l) => (S.leads.some((x) => x.phone === l.phone && x.id !== l.id && x.status === 'completed') ? fee('advance', 349) : fee('newfee', 99));
const isOwner = () => S.me?.role === 'owner';
const canPrice = () => isOwner() || S.limits?.edit_partner_pricing === true;   // the owner, or someone the owner ticked 'Edit package and partner prices'
const canDelete = () => ['owner', 'admin'].includes(S.me?.role);   // any admin can delete a booking
// A mechanic who became a garage (same phone number) is the same partner: their jobs, invoices and ledger count under the garage. Nothing in the history is rewritten.
// A mechanic who is also a garage is ONE partner: by the saved link, else by the same mobile number (last 10 digits).
const tenDigits = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const mergedGarageId = (mechId) => {
  const m = mechId ? S.mechanics.find((x) => x.id === mechId) : null; if (!m) return null;
  const list = S.garageList || [];
  if (m.converted_to_garage && list.some((g) => g.id === m.converted_to_garage)) return m.converted_to_garage;
  const n = tenDigits(m.phone); if (n.length < 10) return null;
  const g = list.find((x) => !x.deleted_at && tenDigits(x.mobile) === n);
  return g ? g.id : null;
};

/* ---------- auth ---------- */
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#loginErr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
  if (error) { $('#loginErr').textContent = 'Wrong email or password.'; return; }
  boot();
});
// No login codes and no magic links: the admin signs in with a password. "Forgot password" emails a one-time link that opens the "choose a new password" form below.
let recovering = /type=recovery/.test(location.hash) || /type=recovery/.test(location.search);
const showReset = () => { recovering = true; $('#loginForm').hidden = true; $('#resetForm').hidden = false; $('#np1').focus(); };
sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') showReset(); });
if (recovering) showReset();
$('#forgot').addEventListener('click', async () => {
  const email = $('#em').value.trim(); $('#loginErr').textContent = ''; $('#loginInfo').textContent = '';
  if (!/^\S+@\S+\.\S+$/.test(email)) { $('#loginErr').textContent = 'Type your email above, then press Forgot password.'; return; }
  $('#forgot').disabled = true;
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
  setTimeout(() => { $('#forgot').disabled = false; }, 4000);
  if (error && /rate|seconds|too many/i.test(error.message)) { $('#loginErr').textContent = 'Please wait a minute before asking again.'; return; }
  // The same message whether or not the email belongs to an admin, so nobody can use this page to find out who is one.
  $('#loginInfo').textContent = 'If that email belongs to an admin, a link to choose a new password is on its way. It works for an hour.';
});
$('#resetForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#resetErr').textContent = '';
  const a = $('#np1').value, b = $('#np2').value;
  if (a.length < 10) { $('#resetErr').textContent = 'Use at least 10 characters.'; return; }
  if (a !== b) { $('#resetErr').textContent = 'The two passwords are not the same.'; return; }
  const { error } = await sb.auth.updateUser({ password: a });
  if (error) { $('#resetErr').textContent = /same|different/i.test(error.message) ? 'Choose a password you have not used before.' : 'Could not save the password. Ask for a new link and try again.'; return; }
  recovering = false; try { history.replaceState(null, '', location.pathname); } catch (x) {}
  $('#resetForm').hidden = true; $('#loginForm').hidden = false; toast('Password saved'); boot();
});
$('#signOut').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

// While the first data loads, show the SHAPE of the page (a title, four tiles, a table) so the screen never looks blank or jumps when the data arrives.
const LOADING = `<div role="status" aria-live="polite" aria-busy="true" class="sk-page"><span class="mx-sr">Loading</span><span class="mx-skeleton sk-title"></span><div class="sk-tiles">${'<span class="mx-skeleton sk-tile"></span>'.repeat(4)}</div><div class="sk-table">${'<span class="mx-skeleton sk-row"></span>'.repeat(7)}</div></div>`;
const errorHtml = (title, e, retry) => errorState({ title, detail: (e && e.message) || e || 'Something went wrong', retry: { label: 'Retry', attr: `data-retry="${retry}"` } });
const LOADERS = [['bookings', () => loadLeads()], ['services', () => loadServices()], ['settings', () => loadSettings()], ['customers and mechanics', () => loadPeople()], ['home images', () => loadHome()], ['issues', () => loadIssues()], ['PIN codes', () => loadPins()], ['waitlist', () => loadWaitlist()], ['invoices', () => loadInvoices()], ['money ledger', () => loadLedger()], ['commission records', () => loadCommissions()]];
// Load everything the panel needs. Bookings are essential: without them the page shows an error and Retry. Another table that fails shows a notice above the page.
async function bootData() {
  $('#view').innerHTML = LOADING; S.failed = [];
  try {
    const r = await Promise.allSettled(LOADERS.map(([, f]) => f()));
    r.forEach((x, i) => { if (x.status === 'rejected') failed(LOADERS[i][0]); });
    if (S.failed.includes('bookings')) throw new Error('Bookings could not be loaded. Check your connection.');
    render();
    syncCommissionSnapshots();
  } catch (e) { console.error('boot', e); $('#view').innerHTML = errorHtml('The admin panel could not load.', e, 'boot'); }
}
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k') { const q = document.getElementById('gq'); if (q && !document.getElementById('gsearch').hidden) { e.preventDefault(); q.focus(); q.select(); } } });
// Live activity: the newest things that happened to bookings, from the data already loaded. Each line opens its booking.
function activityCard() {
  const ev = [];
  for (const l of S.leads) {
    const who = esc(l.name || bid(l)), ref = esc(bid(l));
    if (l.created_at) ev.push({ at: l.created_at, tone: 'info', t: `New enquiry · ${who}`, sub: `${esc(svcName(l.service_id) || 'Enquiry')}${l.area ? ' · ' + esc(l.area) : ''}`, id: l.id });
    if (l.confirm_paid_at) ev.push({ at: l.confirm_paid_at, tone: 'warn', t: `Booking confirmed · ${ref}`, sub: 'Confirmation fee paid', id: l.id });
    if (l.paid_at) ev.push({ at: l.paid_at, tone: 'good', t: `Payment received · ${ref}`, sub: rupee(l.paid_amount || 0), id: l.id });
    if (l.completed_at) ev.push({ at: l.completed_at, tone: 'good', t: `Job completed · ${ref}`, sub: who, id: l.id });
  }
  ev.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const top = ev.slice(0, 6);
  return `<div class="card feed"><h3>Live activity</h3>${top.length ? `<ul>${top.map((e) => `<li><button type="button" class="feed-i" data-lead="${e.id}"><span class="dot t-${e.tone}"></span><span class="feed-t">${e.t}<small>${e.sub}</small></span><time>${when(e.at)}</time></button></li>`).join('')}</ul>` : '<p class="muted small">Nothing has happened yet today.</p>'}</div>`;
}
// "Needs attention": the four things most likely to be waiting on a person, each opening the right page.
function attnInner() {
  const waiting = S.leads.filter((l) => l.status === 'new' && Date.now() - new Date(l.created_at) > 30 * 6e4 && new Date(l.created_at) > Date.now() - 864e5).length;
  const items = [[paidNeedsMechanic(S.leads).length, 'Paid bookings with no partner', 'Assign now', 'dispatch'], [waiting, 'Enquiries waiting for a reply', 'Reply now', 'enquiries'], [bellState.estimates, 'Garage estimates to review', 'Review', 'garageapp'], [bellState.approved, 'Quotes approved by customers (24 h)', 'Open bookings', 'leads']];
  return items.map(([n, l, a, t]) => `<button type="button" class="attn-i${n ? '' : ' ok'}" data-bell-tab="${t}"><span>${esc(l)}</span><b>${n}</b><em>${n ? esc(a) + ' →' : 'All clear'}</em></button>`).join('');
}
// Notification bell: what needs you right now, each line opens the right page. Estimates to review and customer decisions are fetched when the panel opens (and once a minute).
const bellState = { at: 0, estimates: 0, approved: 0, declined: 0, changes: 0 };
function bellItems() {
  const waiting = S.leads.filter((l) => l.status === 'new' && Date.now() - new Date(l.created_at) > 30 * 6e4 && new Date(l.created_at) > Date.now() - 864e5).length;
  return [
    { n: waiting, text: 'Enquiries waiting for a reply', tab: 'enquiries', tone: 'warn' },
    { n: bellState.estimates, text: 'Garage estimates to review', tab: 'garageapp', tone: 'warn' },
    { n: bellState.approved, text: 'Customers approved a quote (last 24 h)', tab: 'leads', tone: 'good', soft: true },
    { n: bellState.changes, text: 'Customers asked for changes to a quote', tab: 'leads', tone: 'warn' },
    { n: bellState.declined, text: 'Customers declined a quote (last 24 h)', tab: 'leads', tone: 'bad' },
    { n: paidNeedsMechanic(S.leads).length, text: 'Paid bookings with no partner yet', tab: 'dispatch', tone: 'warn' },
    { n: openIssueCount(S.issues), text: 'Open customer issues', tab: 'issues', tone: 'bad' },
    { n: S.kycWaiting || 0, text: 'Partners waiting for a KYC decision', tab: 'kyc', tone: 'warn' },
  ];
}
function bellPaint() {
  const items = bellItems(), total = items.filter((i) => !i.soft).reduce((t, i) => t + (i.n || 0), 0), bn = document.getElementById('bellN');
  if (bn) { bn.textContent = total > 99 ? '99+' : String(total); bn.hidden = !total; }
  const panel = document.getElementById('bellPanel'); if (!panel) return;
  const live = items.filter((i) => i.n > 0);
  panel.innerHTML = `<div class="bp-h"><b>Notifications</b><span>${total ? total + ' need you' : 'All clear'}</span></div>` + (live.length ? live.map((i) => `<button type="button" class="bp-i" data-bell-tab="${i.tab}"><span class="bp-dot t-${i.tone}"></span><span class="bp-t">${esc(i.text)}</span><b>${i.n}</b></button>`).join('') : '<p class="bp-e">Nothing is waiting for you.</p>');
}
async function bellLoad(force) {
  if (!force && Date.now() - bellState.at < 60000) return; bellState.at = Date.now();
  try { const r = await adminRpc('crm_garage_estimates_inbox', { p_status: 'submitted' }); bellState.estimates = Array.isArray(r) ? r.length : 0; } catch (e) { /* the line just stays at 0 */ }
  try { const since = new Date(Date.now() - 864e5).toISOString(); const { data } = await sb.from('job_quotes').select('status,decided_at').in('status', ['approved', 'declined', 'changes_requested']).gte('decided_at', since).limit(200);
    const c = { approved: 0, declined: 0, changes_requested: 0 }; (data || []).forEach((q) => { if (q.status in c) c[q.status]++; }); bellState.approved = c.approved; bellState.declined = c.declined; bellState.changes = c.changes_requested; } catch (e) { /* the lines stay at 0 */ }
  bellPaint(); const a = document.getElementById('attnStrip'); if (a) a.innerHTML = attnInner();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#bell'), item = e.target.closest('[data-bell-tab]'), panel = document.getElementById('bellPanel');
  if (item) { S.tab = item.dataset.bellTab; if (panel) panel.hidden = true; syncNav(); render(); return; }
  if (b) { let p = panel; if (!p) { p = document.createElement('div'); p.id = 'bellPanel'; p.className = 'bell-panel'; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'Notifications'); b.closest('.who').appendChild(p); } p.hidden = !p.hidden; if (!p.hidden) { bellPaint(); bellLoad(true); } b.setAttribute('aria-expanded', String(!p.hidden)); return; }
  if (panel && !panel.hidden && !e.target.closest('#bellPanel')) panel.hidden = true;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const p = document.getElementById('bellPanel'); if (p && !p.hidden) { p.hidden = true; document.getElementById('bell')?.focus(); } } });
setInterval(() => { if (!document.hidden && S.me) bellLoad(false); }, 60000);
$('#view').addEventListener('click', (e) => { const b = e.target.closest('[data-retry]'); if (!b) return; if (b.dataset.retry === 'render') render(); else bootData(); });
async function boot() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: me } = await sb.from('admins').select('user_id,name,role').eq('user_id', user.id).maybeSingle();
  if (!me) { $('#loginErr').textContent = 'This account is not an admin. Ask the owner to add you.'; await sb.auth.signOut(); return; }
  S.me = me;
  // Boxes the owner set in the desk Team tab. Money and Invoices are hidden only when switched off; price editing opens only when switched on. The database enforces price writes.
  try { S.limits = (await adminRpc('admin_limits')) || {}; } catch (e) { S.limits = {}; }
  { const hide = new Set([...(S.limits.view_money === false ? ['sales', 'mechledger', 'conversion', 'reports'] : []), ...(S.limits.manage_invoices === false ? ['invoices'] : [])]);
    if (hide.size) for (const g of GROUPS) g.tabs = g.tabs.filter((t) => !hide.has(t[0])); }
  $('#login').hidden = true; $('#view').hidden = false; $('#tabs').hidden = false; $('#whoBox').hidden = false; $('#gsearch').hidden = false; $('#bottombar').hidden = false; document.body.classList.add('authed');
  $('#who').textContent = (me.name || 'Admin') + ' · ' + (me.role === 'owner' ? 'Owner' : 'Admin'); $('#avatar').textContent = initials(me.name || 'Admin');
  shell ||= initShell({ jumps: [['today', 'Today', () => goGroup('today')], ['enquiries', 'Enquiries', () => goGroup('enquiries')], ['bookings', 'Bookings', () => goGroup('bookings')], ['money', 'Money', () => goGroup('money')]] });
  await bootData();
  if (!S.channel) S.channel = sb.channel('mxp-admin')
    // Performance (2026-11-09): every change to any lead used to reload all leads in every open Admin tab, which with the WhatsApp chat stamps kept the database near 100% CPU.
    // Now a burst of changes causes at most one reload per 20 seconds, and none while the tab is hidden (it refreshes when the tab is shown again).
    .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, (p) => { if (p.eventType === 'INSERT') toast('New lead'); rtKick(); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ledger_entries' }, async () => { await Promise.all([loadLedger(), loadLeads()]); if (['sales', 'mechledger'].includes(S.tab)) render(); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => { if (S.open && p.new?.lead_id === S.open) openLead(S.open, true); })
    .subscribe();
}

/* Throttled refresh for realtime lead changes (see the note where the channel is opened). */
const RT = { last: 0, timer: null };
async function rtRefresh() {
  RT.timer = null; RT.last = Date.now();
  await Promise.all([loadLeads(), loadPeople().catch(() => {})]);   // customers too: an address changed in Crew lives on the customer record
  if (!['prices', 'settings', 'offers', 'homeimgs'].includes(S.tab)) render(); if (S.open) openLead(S.open, true);
}
function rtKick() {
  if (document.hidden || RT.timer) return;
  RT.timer = setTimeout(rtRefresh, Math.max(0, 20000 - (Date.now() - RT.last)));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.me && Date.now() - RT.last > 20000) rtKick(); });

/* The engine size lives on the bike. An invoice needs it, so bring it onto the booking before billing. */
// Invoice numbers run in one series (MP/26-27/0001). A booking gets its number when its first invoice is made, and keeps it.
// The bike's engine size always goes into the bill, so a booking reopened from the database bills the same as the one on screen.
const buildInvoice = (lead, services, o = {}) => buildInvoiceRaw(withBike(lead), services, { number: S.invNo[lead.id], ...o });
// The quote the customer approved is the work done, so it fills the invoice (a repair or a car booking has no package to bill). Read through the admin-passing crm_quote_get, because the table itself is closed.
S.quoteBy = S.quoteBy || {};
const applyQuote = (l) => { const q = S.quoteBy[l.id]; if (q && !l.invoice_override) { l.quote_lines = q.lines; l.quote_rate = q.rate; } };
async function attachQuote(lead) {
  if (!(lead.id in S.quoteBy)) {
    S.quoteBy[lead.id] = null;
    try { const r = await sb.rpc('crm_quote_get', { p_lead: lead.id }); const q = r.data && r.data.latest; if (!r.error && q && q.status === 'approved' && Array.isArray(q.lines) && q.lines.length) S.quoteBy[lead.id] = { lines: q.lines.map((x) => ({ name: x.name, amount: Number(x.amount) })), rate: Number(q.gst_rate) || 18 }; } catch (e) { console.error('attachQuote', e); }
  }
  applyQuote(lead);
}
async function ensureInvNo(lead, o = {}) {
  await attachQuote(lead);
  if (S.invNo[lead.id]) return S.invNo[lead.id];
  const { data, error } = await sb.rpc('invoice_no_for', { p_lead: lead.id });
  if (error || !data) { const why = (error && error.message) || 'try again'; if (o.quiet) { S.invNoErr = why; return null; } toast('Could not get the invoice number: ' + why); return null; }
  if (!lead.booking_id) lead.booking_id = data;   // the number is the booking ID, given now if it had none
  return (S.invNo[lead.id] = data);
}
// The booking whose invoice is on screen. The invoice can be opened from the Invoices list, where no booking sheet is open, so it cannot rely on S.open.
const leadOf = (id) => S.leads.find((x) => x.id === id) || (S.junkLeads || []).find((x) => x.id === id);
const invLead = () => S.leads.find((x) => x.id === (S.invLead || S.open));
const bikeOf = (l) => S.bikes.find((x) => x.id === l.bike_id) || S.bikes.filter((x) => x.customer_id && x.customer_id === l.customer_id)[0] || null;
function withBike(l) { const b = S.bikes.find((x) => x.id === l.bike_id); return b ? { ...l, big_bike: !!b.big_bike, engine_class: b.engine_class || null } : l; }

/* Engine size: bikes of 150 to 250cc and above have their own prices. Without those price rows the form keeps the old single "above 180cc" box. */
function hasTiers() { return S.services.some((x) => x.id === 'basic250' && x.active); }
function hasBig() { return S.services.some((x) => x.id === 'basic500' && x.active); }
function engineOf(bike) { return bike.engine_class || (bike.big_bike ? 'big' : 'std'); }
function engineField(prefix, bike, enabled) {
  if (!hasTiers()) return `<label class="check"><input type="checkbox" id="${prefix}-big"${bike?.big_bike ? ' checked' : ''}${enabled ? '' : ' disabled'}><span>Above 180cc (adds the big-bike surcharge to Basic, General and Full)${enabled ? '' : ' (no bike saved on this booking)'}</span></label>`;
  const cur = bike ? engineOf(bike) : 'std';
  return `<label class="label" for="${prefix}-engine">Engine size</label><select id="${prefix}-engine"${enabled ? '' : ' disabled'}>${[['std', 'Up to 149cc'], ['mid', '150 to 250cc'], ['big', hasBig() ? '251 to 500cc' : 'Above 250cc (adds the surcharge)']].map(([v, t]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${enabled ? '' : '<p class="muted tiny">No bike saved on this booking.</p>'}`;
}
// The package prices follow the engine size picked in the form: Full service is one price up to 149cc and another for 150 to 250cc and above. The estimate line adds the add-ons.
function refreshPackagePrices(prefix) {
  const sel = $('#' + prefix + '-service'); if (!sel) return;
  const eng = $('#' + prefix + '-engine'), engine = eng && !eng.disabled ? eng.value : 'std';
  [...sel.options].forEach((o) => { const svc = o.value ? S.services.find((x) => x.id === o.value) : null; if (!svc) return; const p = packagePriceFor(S.services, svc.id, engine); o.textContent = prefix === 'nb' ? `${svc.name} · ${rupee(p)}` : `${svc.name} (${rupee(p)})`; });
  const q = $('#' + prefix + '-quote'); if (!q) return;
  const id = sel.value, base = id ? packagePriceFor(S.services, id, engine) : null;
  const adds = [...document.querySelectorAll('[data-nb-addon]:checked')].map((c) => S.services.find((x) => x.id === c.getAttribute('data-nb-addon'))).filter(Boolean);
  q.textContent = base == null ? '' : `Estimate for ${ENGINE_LABELS[engine] || 'this bike'}: ${rupee(base + adds.reduce((n, a) => n + (Number(a.price) || 0), 0))} before GST${adds.length ? ' (package ' + rupee(base) + ' plus add-ons)' : ''}.`;
}
document.addEventListener('change', (e) => { const t = e.target; if (!t || !t.id) { if (t && t.matches && t.matches('[data-nb-addon]')) refreshPackagePrices('nb'); return; } if (t.id === 'nb-engine' || t.id === 'nb-service') refreshPackagePrices('nb'); else if (t.id === 'es-engine') refreshPackagePrices('es'); });
function engineRead(prefix) { const s = $('#' + prefix + '-engine'); return s ? { engine: s.value } : { bigBike: !!$('#' + prefix + '-big')?.checked }; }

/* ---------- data ---------- */
// A table that cannot be read is remembered here, so the page says so (with a Retry button) instead of quietly showing "nothing yet".
const failed = (name) => { (S.failed ||= []); if (!S.failed.includes(name)) S.failed.push(name); };
async function loadLeads() {
  const { data, error } = await sb.from('leads').select('*').is('deleted_at', null).order('created_at', { ascending: false }).limit(500);
  if (error) { toast('Could not load bookings'); failed('bookings'); } else { S.leads = data.filter((l) => l.status !== 'junk'); S.junkLeads = data.filter((l) => l.status === 'junk'); S.leads.forEach((l) => applyQuote(l)); }
  await loadGarageState();
}
// Which bookings are with a garage, and the garage list for the board. Owner and admin only; failing quietly leaves the board as before.
async function loadGarageState() {
  if (!['owner', 'admin'].includes(S.me?.role)) return;
  try {
    const [open, pick] = await Promise.all([adminRpc('admin_garage_job_map').catch(() => adminRpc('admin_garage_open_jobs')), adminRpc('crm_garage_picker')]);
    const by = new Map((open || []).map((r) => [r.lead_id, r]));
    S.garagePick = (pick || []).filter((g) => g.status !== 'paused');
    try { S.garageList = (await adminRpc('admin_garage_partners')) || []; } catch { S.garageList = S.garageList || []; }   // details, rate and phone of every garage (any admin)
    try { const own = new Map(((await adminRpc('admin_lead_owners')) || []).map((r) => [r.lead_id, r.owner_name])); [S.leads, S.junkLeads || []].forEach((rows) => rows.forEach((l) => { l.owner_name = own.get(l.id) || null; })); } catch { /* function not installed yet: cards simply show no owner */ }
    [S.leads, S.junkLeads || []].forEach((rows) => rows.forEach((l) => { const r = by.get(l.id); l.garage_id = r ? r.garage_id : null; l.garage_name = r ? r.garage : null; }));
    try { const mob = new Map((S.garageList || []).map((g) => [g.id, g.mobile])); const ids = [...new Set([...by.values()].map((r) => r.garage_id).filter((id) => id && !mob.has(id)))]; if (ids.length) { const { data: gm } = await sb.rpc('admin_garage_phones', { p_ids: ids }); (gm || []).forEach((g) => mob.set(g.id, g.mobile)); } S.leads.forEach((l) => { l.garage_mobile = l.garage_id ? (mob.get(l.garage_id) || null) : null; }); } catch { /* the share button then says there is no number */ }
  } catch (e) { console.error('garage state', e); }
}
async function loadInvoices() {
  const { data, error } = await sb.from('invoices').select('*').order('issued_at', { ascending: false }).limit(3000);
  if (error) { toast('Could not load invoices: ' + error.message); failed('invoices'); } else { S.invoicesAll = data ?? []; S.invoices = S.invoicesAll.filter((r) => !r.voided_at); }
  const { data: nos } = await sb.from('invoice_numbers').select('lead_id,number'); for (const r of nos ?? []) S.invNo[r.lead_id] = r.number;
  const { data: cat } = await sb.from('invoice_items').select('*').order('uses', { ascending: false }).order('name'); S.itemsAll = cat ?? []; S.catalog = S.itemsAll.filter((r) => r.active);
}
async function loadLedger() {
  const { data, error } = await sb.from('ledger_entries').select('*').order('created_at', { ascending: false }).limit(5000);
  if (error) { toast('Could not load the money ledger: ' + error.message); failed('money ledger'); } else S.ledger = data ?? [];
}
async function loadPeople() {
  const [c, b, m, cp] = await Promise.all([sb.from('customers').select('*').order('created_at', { ascending: false }).limit(1000), sb.from('bikes').select('*').limit(2000), sb.from('mechanics').select('*').order('name'), sb.from('coupons').select('*').order('code')]);
  S.customers = c.data ?? []; S.bikes = b.data ?? []; S.mechanics = m.data ?? []; S.coupons = cp.data ?? [];
  if (c.error || b.error || m.error || cp.error) { toast('Could not load customers or mechanics'); failed('customers and mechanics'); }
}
async function loadHome() { const { data, error } = await sb.from('home_images').select('*').order('position').order('created_at'); S.homeimgs = data ?? []; if (error) failed('home images'); }
async function loadIssues() { const { data, error } = await sb.from('issues').select('*').order('created_at', { ascending: false }).limit(500); S.issues = data ?? []; if (error) failed('issues'); }
async function loadPins() { const { data, error } = await sb.from('service_pincodes').select('*').order('pin').limit(2000); S.pins = data ?? []; if (error) failed('PIN codes'); }
async function loadWaitlist() { const { data, error } = await sb.from('waitlist').select('*').order('created_at', { ascending: false }).limit(2000); S.waitlist = data ?? []; if (error) failed('waitlist'); }
async function loadServices() { const { data, error } = await sb.from('services').select('*').order('sort'); S.services = data ?? []; if (error) failed('services'); }
async function loadSettings() { const { data, error } = await sb.from('settings').select('*'); S.settings = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])); if (error) failed('settings'); }
const svcName = (id) => S.services.find((s) => s.id === id)?.name ?? id ?? '—';

/* ---------- views ---------- */
document.addEventListener('input', (e) => { if (e.target.id === 'cc-co') ACT.ccCoSync(); else if (e.target.id === 'cc-gp') ACT.ccGpSync(); });
document.addEventListener('input', (e) => { const t = e.target; if (t && t.matches && t.matches('.ptable [data-k=price]')) { const tr = t.closest('tr'), g = gstOf(parseInt(t.value, 10) || 0), a = tr.querySelector('.gstc'), b = tr.querySelector('.totc'); if (a) a.textContent = g.gst; if (b) b.innerHTML = '<b>' + g.total + '</b>'; } });
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-goassign]')) {   // opens the assign dialog itself (it used to scroll to a section that is not drawn for every booking, so the button seemed dead)
    const l = S.leads.find((x) => x.id === S.open); if (!l) return toast('Open the booking first');
    Promise.resolve().then(() => flow.actions.garageAssign(l, flow, { dataset: l.garage_id || l.mechanic_id ? { re: '1' } : {} })).catch((err) => toast(String((err && err.message) || err || 'Could not open the assign screen').replace(/^Error:\s*/, '')));
    return;
  }
  const kb = e.target.closest('[data-kpi]'); if (kb && (kb.dataset.kpi === 'bookedToday' || kb.dataset.kpi === 'enqToday')) { S.tab = kb.dataset.kpi === 'bookedToday' ? 'leads' : 'enquiries'; S.status = 'today'; S.fFrom = S.fTo = ''; S.q = ''; S.vehicle = ''; S.assign = 'all'; syncNav(); render(); return; }
  const pf = e.target.closest('[data-pill]'); if (pf) { S.status = pf.dataset.pill; render(); return; }
  const dt = e.target.closest('[data-dt]'); if (dt) { S.dt = dt.dataset.dt; document.querySelectorAll('.dpanel').forEach((p) => { p.hidden = p.id !== 'dt-' + S.dt; }); document.querySelectorAll('[data-dt]').forEach((b) => b.setAttribute('aria-selected', b.dataset.dt === S.dt)); return; }
  const gb = e.target.closest('[data-group]'); if (gb) { const g = gb.dataset.group; S.tab = S.lastTab[g] || firstTab(g); syncNav(); render(); return; }
  const t = e.target.closest('#side [data-tab], .subbar [data-tab]'); if (t) { S.tab = t.dataset.tab; syncNav(); render(); return; }
  { const ab = e.target.closest('[data-bk-assign]'); if (ab) { const l = leadOf(ab.dataset.bkAssign); if (l) Promise.resolve().then(() => flow.actions.garageAssign(l, flow, { dataset: l.garage_id || l.mechanic_id ? { re: '1' } : {} })).catch((err) => toast(String((err && err.message) || err || 'Could not open the assign screen').replace(/^Error:\s*/, ''))); return; }
    if (e.target.closest('.bk-row a')) return; }
  const r = e.target.closest('[data-lead]'); if (r && (r.classList.contains('inv-tr') || r.classList.contains('inv-row'))) return; if (r) { if (S.selMode) { const id = r.dataset.lead; if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id); render(); } else openLead(r.dataset.lead); return; }
  const bt = e.target.closest('[data-btab]'); if (bt) { S.bt = bt.dataset.btab; render(); return; }
  const bm = e.target.closest('[data-bmore]'); if (bm) { const k = bm.dataset.bmore; S.bshown = { ...(S.bshown || {}), [k]: ((S.bshown || {})[k] || 20) + 20 }; render(); return; }
  const cu = e.target.closest('[data-cust]'); if (cu) { openCustomer(cu.dataset.cust); return; }
  const cbr = e.target.closest('[data-cb]'); if (cbr) { S.cb.id = cbr.dataset.cb; if (matchMedia('(min-width:1100px)').matches) renderCustomers(); else { document.querySelectorAll('.cu-r.on').forEach((x) => x.classList.remove('on')); cbr.classList.add('on'); openCustSheet(); } return; }
  const cuf = e.target.closest('[data-cuf]'); if (cuf) { S.cb.f = cuf.dataset.cuf; S.cb.cap = 0; renderCustomers(); return; }
  if (e.target.closest('[data-cumore]')) { S.cb.cap = (S.cb.cap || CU_CAP) + CU_CAP; renderCustomers(); return; }
  const is = e.target.closest('[data-issue]'); if (is) { openIssue(is.dataset.issue); return; }
  const wb = e.target.closest('[data-wi]'); if (wb) { S.wi = S.wi === wb.dataset.wi ? '' : wb.dataset.wi; render(); return; }
  const wl = e.target.closest('[data-wl]'); if (wl) { openWaitlist(wl.dataset.wl); return; }
  const pn = e.target.closest('[data-pin]'); if (pn) { openPin(pn.dataset.pin); return; }
  const me = e.target.closest('[data-mech]'); if (me) { openMechanic(me.dataset.mech); return; }
  const co = e.target.closest('[data-coupon]'); if (co) { openCoupon(co.dataset.coupon); return; }
  const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { try { const p = ACT[a.dataset.act](a); if (p && p.catch) p.catch((x) => { console.error('act', a.dataset.act, x); toast('That did not work: ' + String((x && x.message) || x || 'something went wrong').replace(/^Error:\s*/, '').slice(0, 140)); }); } catch (x) { console.error('act', a.dataset.act, x); toast('That did not work: ' + String((x && x.message) || x).slice(0, 140)); } }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'cu-q') { S.cb.q = e.target.value; S.cb.cap = 0; clearTimeout(S.cbT); S.cbT = setTimeout(() => { renderCustomers(); const q = $('#cu-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 200); return; }
  if (e.target.id === 'cc-q') { const n = e.target.value.trim().toLowerCase(), res = $('#cc-res'); if (!res) return; const lead = S.leads.find((x) => x.id === S.open); res.innerHTML = n.length < 2 ? '' : S.customers.filter((c) => (!lead || c.id !== lead.customer_id) && (String(c.name).toLowerCase().includes(n) || String(c.phone).includes(n))).slice(0, 6).map((c) => `<button class="row" type="button" data-act="moveBooking" data-id="${c.id}" style="border-radius:10px;width:100%;margin-bottom:6px"><span>${esc(c.name)}</span><span class="meta">+91 ${esc(c.phone)}</span></button>`).join('') || '<p class="tiny muted">No customer found. Add them under Customers first.</p>'; return; } if (e.target.id === 'mr-range' || e.target.id === 'mr') { const v = Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)); if (e.target.id === 'mr-range') $('#mr').value = v; else $('#mr-range').value = v; updateSplitPreview(); }  if (e.target.id === 'q') { S.q = e.target.value; renderList(); } if (e.target.id === 'wq') { S.wq = e.target.value; render(); const again = $('#wq'); if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); } } if (e.target.id === 'pq') { S.pq = e.target.value; const l = $('#pinlist'); if (l) { const keep = e.target; render(); const again = $('#pq'); if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); } } } if (e.target.id === 'cq') { S.cq = e.target.value; renderCustomers(); } });
// The Status list: plain statuses save with the bar; statuses with side effects (cancel, done, ready, delivered, closed) open their dialog instead, and a jump that makes no sense is explained under the list.
document.addEventListener('change', (e) => {
  if (e.target.id !== 'ls') return;
  const sel = e.target, cur = sel.dataset.state || sel.value, lb = $('#lostBox'), msg = $('#lsMsg'), j = flow.statusJump(cur, sel.value);
  if (msg) msg.textContent = '';
  if (!j.ok) { if (msg) msg.textContent = j.error; sel.value = cur; if (lb) lb.hidden = cur !== 'lost'; return; }
  if (j.action) {
    sel.value = cur; if (lb) lb.hidden = cur !== 'lost';
    const l = leadOf(S.open); if (!l) return;
    Promise.resolve(j.action === 'cancel' ? flow.actions.cancel(l) : flow.deliveryDialog(l, j.action)).catch((err) => toast((err && err.message) || String(err), true));
    return;
  }
  if (lb) lb.hidden = sel.value !== 'lost';
});
document.addEventListener('change', (e) => { const m = { 'df-range': 'range', 'df-from': 'from', 'df-to': 'to', 'df-src': 'src', 'df-area': 'area', 'df-svc': 'svc' }[e.target.id]; if (m) { S.df[m] = e.target.value; render(); } });
document.addEventListener('click', (e) => { if (e.target.id === 'df-reset') { S.df = { range: '7d', from: '', to: '', src: '', area: '', svc: '' }; render(); } });
document.addEventListener('change', (e) => { if (e.target.matches && e.target.matches('[data-ie=name]')) { const c = catItem(e.target.value), a = e.target.closest('.ie-row').querySelector('[data-ie=amount]'); if (c && a && !a.value.trim()) a.value = c.price; } });
document.addEventListener('change', (e) => { if (e.target.id === 'il') { const l = S.leads.find((x) => x.id === e.target.value), w = warrantyInfo(l, WARRANTY_DAYS); $('#iw').textContent = l ? (w.active ? `Warranty is active until ${w.endsOn} (${w.daysLeft} days left).` : 'No active warranty on this booking (needs a completed job within 30 days).') : ''; } if (e.target.id === 'hf') ACT.uploadHome(e.target); if (e.target.id === 'ifs') { S.ifilter = e.target.value; render(); } if (e.target.id === 'fs') { S.status = e.target.value; renderList(); } if (e.target.id === 'fv') { S.vehicle = e.target.value; renderList(); } if (e.target.id === 'fa') { S.assign = e.target.value; renderList(); } if (e.target.id === 'fd1' || e.target.id === 'fd2') { S[e.target.id === 'fd1' ? 'fFrom' : 'fTo'] = e.target.value; render(); } if (e.target.id === 'vsel') ACT.setVehicle(e.target.value); if (e.target.id === 'rr') { S.range = e.target.value; render(); } });
document.addEventListener('change', (e) => { if (e.target.matches && e.target.matches('[data-board-garage]')) { ACT.boardGarage(e.target); return; } const m = { 'if-period': 'period', 'if-gst': 'gst', 'if-rate': 'rate', 'if-mech': 'mechanic', 'if-from': 'from', 'if-to': 'to' }[e.target.id]; if (m) { S.ifl[m] = e.target.value; render(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'if-q') { S.ifl.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#if-q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });
document.addEventListener('change', (e) => { const c = e.target.closest && e.target.closest('[data-icsel]'); if (c) { if (c.checked) S.icsel.add(c.dataset.icsel); else S.icsel.delete(c.dataset.icsel); if (S.open) openLead(S.open, true); } });
document.addEventListener('click', (e) => { const r = e.target.closest('.inv-tr, .inv-row'); if (r && e.target.closest('[data-isel]')) { const id = r.dataset.lead; if (S.isel.has(id)) S.isel.delete(id); else S.isel.add(id); render(); return; } if (r && S.tab === 'invoices') { const l = S.leads.find((x) => x.id === r.dataset.lead); if (l) { if (S.imode) { if (S.isel.has(l.id)) S.isel.delete(l.id); else S.isel.add(l.id); render(); } else openInvoice(withBike(l), { quick: true, edit: true }); } return; } if (r) openLead(r.dataset.lead); const f = e.target.closest('.fin-tr'); if (f) ACT.finOpen(f); });
document.addEventListener('change', (e) => { const id = e.target.id; if (id === 'fin-by') { const p = $('#fin-portal'); if (p) p.hidden = e.target.value !== 'company_portal'; return; } if (id === 'fin-kind') { S.finKind = e.target.value; render(); return; } const m = { 'sf-period': 'period', 'sf-mech': 'mechanic', 'sf-status': 'status', 'sf-channel': 'channel', 'sf-gst': 'gst', 'sf-from': 'from', 'sf-to': 'to' }[id]; if (m) { S.sf[m] = e.target.value; render(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'sf-q') { S.sf.q = e.target.value; clearTimeout(S.sfT); S.sfT = setTimeout(() => { render(); const q = $('#sf-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#inv')) $('#inv').remove(); else if (!$('#sheet').hidden) closeSheet(); } });
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ci]'); if (b) { S.ciFilter = b.dataset.ci; loadCustIssues(); } });


// The top bar shows five sections; the row under it shows the pages of the section you are in. The last page used in each section is remembered.
let shell = null;
const goGroup = (g) => { S.tab = S.lastTab[g] || firstTab(g); syncNav(); render(); };
// Global search in the top bar: opens Bookings filtered by what was typed.
$('#gsearch').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#gq').value.trim(); if (!q) return; S.q = q; S.status = 'all'; S.tab = 'leads'; syncNav(); render(); });
/* Partners who have sent their documents and wait for a decision, as a badge on Team and areas (owner and admin only; refreshed every 2 minutes). */
function kycBadgeLoad() {
  if (!['owner', 'admin'].includes(S.me?.role) || Date.now() - (S.kycAt || 0) < 120000) return;
  S.kycAt = Date.now();
  sb.rpc('kyc_review_list').then(({ data, error }) => {
    if (error) return;
    S.kycWaiting = (data || []).filter((r) => r.submitted && r.decision === 'pending').length;
    document.querySelectorAll('[data-badge="kyc"]').forEach((el) => { el.textContent = String(S.kycWaiting); el.hidden = !S.kycWaiting; });
  });
}
function syncNav() {
  const g = groupOf(S.tab); S.lastTab[g] = S.tab;
  if (shell) shell.setActive(g);
  document.querySelectorAll('[data-group]').forEach((b) => (b.dataset.group === g ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  document.querySelectorAll('[data-sub]').forEach((d) => { d.hidden = d.dataset.sub !== g; });
  document.querySelectorAll('#side [data-tab]').forEach((b) => (b.dataset.tab === (S.tab === 'custbook' ? 'customers' : S.tab) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  const gb = document.querySelector('[data-tab=garages]'); if (gb) gb.hidden = !['owner', 'admin'].includes(S.me?.role);
  const kb = document.querySelector('[data-tab=kyc]'); if (kb) kb.hidden = !['owner', 'admin'].includes(S.me?.role);   // owner and admin only
  const ga = document.querySelector('[data-tab=garageapp]'); if (ga) ga.hidden = !['owner', 'admin'].includes(S.me?.role);   // owner and admin (settlement amounts stay owner only)
  // the pages of this section as a row under the top bar (desktop shows it instead of the menu's sub-list)
  { const bar = document.getElementById('subbar'), sub = document.querySelector(`[data-sub="${g}"]`);
    if (bar && sub) { bar.textContent = ''; [...sub.querySelectorAll('[data-tab]')].filter((b) => !b.hidden).forEach((b) => { const c = b.cloneNode(true); c.hidden = false; bar.appendChild(c); }); bar.hidden = !bar.children.length; } }
  const bd = navBadges({ leads: S.leads, issues: S.issues });
  bd.paidOpen = paidNeedsMechanic(S.leads).length; bd.kyc = S.kycWaiting || 0;
  kycBadgeLoad();
  try { bellPaint(); bellLoad(false); } catch (e) { /* the bell is decoration if it fails */ }
  document.querySelectorAll('[data-badge]').forEach((el) => { const n = bd[el.dataset.badge] || 0; el.textContent = n > 99 ? '99+' : String(n); el.hidden = !n; });
}
// The page chips sit right under the page title, as in the reference. A fresh copy of #subbar is placed after the title every time the page is redrawn (the original stays outside #view, hidden).
let placing = false;
function placeSubbar() {
  const bar = document.getElementById('subbar'), view = document.getElementById('view'); if (!bar || !view || placing) return; placing = true;
  try { view.querySelectorAll(':scope > .subbar-in').forEach((n) => n.remove()); if (bar.children.length) { const c = bar.cloneNode(true); c.removeAttribute('id'); c.hidden = false; c.classList.add('subbar-in'); const h = view.querySelector(':scope > h1, :scope > .view-head'); if (h) h.after(c); else view.prepend(c); } } finally { placing = false; }
}
new MutationObserver((recs) => { if (recs.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n.classList && n.classList.contains('subbar-in')))) return; placeSubbar(); }).observe(document.getElementById('view'), { childList: true });   // ignores its own edits, so it cannot loop
function render() { try { renderPage(); } catch (e) { console.error('render', S.tab, e); $('#view').innerHTML = errorHtml('This page could not be shown.', e, 'render'); } }
const failBanner = () => ((S.failed || []).length ? `<div class="alert" role="alert"><b>Some data could not be loaded:</b> ${esc(S.failed.join(', '))}. What you see may be incomplete. <button class="btn btn-ghost btn-sm" type="button" data-retry="boot">Retry</button></div>` : '');
const tabTitle = (t) => (GROUPS.flatMap((g) => g.tabs).find((x) => x[0] === t) || [t, t])[1];
const openRefundSheet = (leadId) => { S.tab = 'sales'; S.finJob = leadId; S.finKind = 'refund'; render(); window.scrollTo({ top: 0 }); };
function renderPage() { if (S.tab === 'mechanics') S.tab = 'garages'; try { const g = GROUPS.find((x) => x.id === groupOf(S.tab)); $('#view').dataset.crumb = ((g && g.label) || '') + ' / ' + tabTitle(S.tab); } catch (e) { /* the crumb is decoration only */ } if (S.tab === 'enquiries' || S.tab === 'leads') S.status = pillFor(S.tab, S.status); syncNav(); const v = $('#view'); v.innerHTML = failBanner() + (isCrewTab(S.tab) ? () => crewView(tabTitle(S.tab)) : { dash, watch: watchView, whatsapp, dispatch, board, enquiries: leads, leads, customers, mechanics, garages, garageapp, kyc, coupons, issues, pins, waitlist, offers, conversion, reports, invoices, sales, mechledger, custbook, prices, homeimgs, settings, activity }[S.tab])(); if (isCrewTab(S.tab)) mountCrew(S.tab, $('#crewRoot'), { sb, me: S.me, openRefund: openRefundSheet, refundNow: (id, label, amt) => flow.refundDialog({ lead_id: id, label, outstanding: amt }), openLead: (id) => { S.tab = 'leads'; render(); openLead(id); } }); if (S.tab === 'whatsapp') waDesk.mount($('#waRoot')); else waDesk.unmount(); if (S.tab === 'conversion') funnelDesk.mount($('#fnRoot')); if (S.tab === "sales") { speedPanel.mount($("#spRoot")); targetsPanel.mount($("#tgRoot")); importPanel.mount($("#ipRoot")); } if (S.tab === 'dispatch') loadDispatch(); if (S.tab === "watch") loadWatch(); if (S.tab === 'issues') loadCustIssues(); if (S.tab === 'garageapp') garageDesk.mount($('#gdRoot')); if (S.tab === 'kyc') kycView.mount($('#kycRoot')); if (S.tab === 'garages') garagesView.mount($('#gvRoot')); if (S.tab === 'leads' || S.tab === 'enquiries') renderList(); if (S.tab === 'customers' || S.tab === 'custbook') renderCustomers(); if (S.tab === 'customers') bindDupes(); if (S.tab === 'activity') loadActivity(); }

function dash() {
  const L = S.leads, dayAgo = Date.now() - 864e5, weekAgo = Date.now() - 7 * 864e5;
  const today = L.filter((l) => new Date(l.created_at) > new Date(new Date().setHours(0, 0, 0, 0)));
  const df = S.df, now = new Date(), startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const fromT = df.range === 'custom' ? (df.from ? new Date(df.from + 'T00:00:00').getTime() : 0) : ({ today: startToday, '7d': Date.now() - 7 * 864e5, '30d': Date.now() - 30 * 864e5, month: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), all: 0 })[df.range] ?? 0;
  const toT = df.range === 'custom' && df.to ? new Date(df.to + 'T23:59:59').getTime() : Infinity;
  const srcOf = (l) => l.utm?.utm_source || 'direct';
  const week = L.filter((l) => { const t = new Date(l.created_at).getTime(); return t >= fromT && t <= toT && (!df.src || srcOf(l) === df.src) && (!df.area || l.area === df.area) && (!df.svc || l.service_id === df.svc); });
  const paidWeek = week.filter((l) => l.paid_at);
  const rl = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days', month: 'This month', all: 'All time', custom: 'Selected dates' }[df.range] || 'Last 7 days';
  const uniq = (f) => [...new Set(L.map(f).filter(Boolean))].sort();
  const opt = (v, cur, t) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t ?? v)}</option>`;
  const filterBar = `<div class="toolbar" id="dfBar" role="group" aria-label="Dashboard filters"><select id="df-range" aria-label="Date range">${[['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Pick dates']].map(([v, t]) => opt(v, df.range, t)).join('')}</select>${df.range === 'custom' ? `<input id="df-from" type="date" value="${esc(df.from)}" aria-label="From date"><input id="df-to" type="date" value="${esc(df.to)}" aria-label="To date">` : ''}<select id="df-src" aria-label="Source"><option value="">All sources</option>${uniq(srcOf).map((v) => opt(v, df.src)).join('')}</select><select id="df-area" aria-label="Area"><option value="">All areas</option>${uniq((l) => l.area).map((v) => opt(v, df.area)).join('')}</select><select id="df-svc" aria-label="Service"><option value="">All services</option>${uniq((l) => l.service_id).map((v) => opt(v, df.svc, svcName(v))).join('')}</select><button class="btn btn-ghost btn-sm" type="button" id="df-reset">Reset</button><span class="tiny muted">${week.length} of ${L.length} bookings</span></div>`;
  const conv = week.length ? Math.round((week.filter((l) => ['paid', 'scheduled', 'completed'].includes(l.status)).length / week.length) * 100) : 0;
  const waiting = L.filter((l) => l.status === 'new' && Date.now() - new Date(l.created_at) > 30 * 6e4 && new Date(l.created_at) > dayAgo);
  const by = (k) => { const m = {}; week.forEach((l) => { const v = (k === 'utm' ? l.utm?.utm_source : l[k]) || (k === 'utm' ? 'direct' : '—'); m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8); };
  const bars = (rows) => { const mx = Math.max(1, ...rows.map((r) => r[1])); return '<div class="bars">' + rows.map(([k, v]) => `<div class="b"><span>${esc(LABEL[k] ?? k)}</span><span class="t"><i style="width:${Math.round((v / mx) * 100)}%"></i></span><b>${v}</b></div>`).join('') + '</div>'; };
  const funnel = STATUSES.filter((s) => s !== 'scheduled').map((s) => [s, week.filter((l) => (s === 'paid' ? ['paid', 'scheduled'].includes(l.status) : l.status === s)).length]);   // one Booked row: paid and scheduled together
  const yDay = isoDay(new Date(Date.now() - 864e5)), bookedToday = S.leads.filter((l) => isBookedLead(l) && madeToday(l)).length, bookedYest = S.leads.filter((l) => isBookedLead(l) && isoDay(madeAt(l)) === yDay).length;
  const enqToday = S.leads.filter(enquiredToday).length, enqYest = S.leads.filter((l) => !isBookedLead(l) && isoDay(l.created_at) === yDay).length;
  // seven day counts (oldest first) for the little trend line in a tile
  const daily = (pick, at) => { const days = [...Array(7)].map((_, i) => isoDay(new Date(Date.now() - (6 - i) * 864e5))); return days.map((d) => S.leads.filter((l) => pick(l) && isoDay(at(l)) === d).length); };
  const sparkSvg = (v) => { const mx = Math.max(1, ...v), pts = v.map((n, i) => `${Math.round(i * 14)},${Math.round(22 - (n / mx) * 20)}`).join(' '); return `<svg class="kpi-spark" viewBox="0 0 84 24" aria-hidden="true"><title>Last 7 days</title><polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`; };
  const deltaChip = (now, before) => { const d = now - before; return `<em class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${d > 0 ? '+' + d : d < 0 ? String(d) : 'same'} vs yesterday</em>`; };
  return `<h1>Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${esc(S.me.name)}</h1>
  ${filterBar}
  <div class="attn" id="attnStrip" aria-label="Needs attention">${attnInner()}</div>
  <section class="hero-dark" aria-label="Today at a glance"><div class="hero-l"><p class="hero-eyebrow">Today at a glance</p><p class="hero-line"><b>${bookedToday}</b> ${bookedToday === 1 ? 'booking' : 'bookings'} made today and <b>${waiting.length}</b> ${waiting.length === 1 ? 'enquiry is' : 'enquiries are'} waiting for a reply.</p></div>
    <dl class="hero-r"><div><dt>Made today</dt><dd>${bookedToday}</dd></div><div><dt>Enquiries today</dt><dd>${enqToday}</dd></div><div><dt>Needs a reply</dt><dd>${waiting.length}</dd></div><div><dt>Open issues</dt><dd>${openIssueCount(S.issues)}</dd></div></dl></section>
  <div class="kpis">
    <button type="button" class="kpi kpi-btn" data-kpi="bookedToday" aria-label="Bookings made today, open the list"><b>${bookedToday}</b><span>Bookings made today</span>${deltaChip(bookedToday, bookedYest)}${sparkSvg(daily((l) => isBookedLead(l), madeAt))}</button>
    <button type="button" class="kpi kpi-btn" data-kpi="enqToday" aria-label="Enquiries today, open the list"><b>${enqToday}</b><span>Enquiries today</span>${deltaChip(enqToday, enqYest)}${sparkSvg(daily((l) => !isBookedLead(l), (l) => l.created_at))}</button>
    <div class="kpi"><b>${openIssueCount(S.issues)}</b><span>Open issues</span></div>
    <div class="kpi"><b>${week.filter(isBookedLead).length}</b><span>Confirmed bookings: ${rl}</span></div>
    <div class="kpi"><b>${week.filter((l) => !isBookedLead(l)).length}</b><span>Enquiries not booked: ${rl}</span></div>
    <div class="kpi"><b>${conv}%</b><span>Paid conversion (${rl})</span></div>
    <div class="kpi"><b>${rupee(paidWeek.reduce((s, l) => s + (l.paid_amount || 0), 0))}</b><span>Collected online (${rl})</span></div>
    <div class="kpi"><b>${L.filter((l) => l.status === 'payment_sent').length}</b><span>Waiting for payment</span></div>
  </div>
  <div class="dash-two">  ${waiting.length ? `<div class="card" style="margin-bottom:16px;border:1.5px solid var(--ember)"><h3>Needs a reply (${waiting.length})</h3><div class="scroll"><table class="grid needs"><thead><tr><th>Ref</th><th>Customer</th><th>Service</th><th>Area</th><th>Received</th><th class="num">Waiting</th></tr></thead><tbody>${waiting.slice(0, 8).map((l) => { const m = Math.max(0, Math.round((Date.now() - new Date(l.created_at)) / 60000)), w = m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; return `<tr class="row-link" data-lead="${l.id}" tabindex="0"><td class="ref"><b>${esc(bid(l))}</b></td><td>${esc(l.name || '–')}</td><td>${esc(svcName(l.service_id) || '–')}</td><td>${esc(l.area || '–')}</td><td>${when(l.created_at)}</td><td class="num"><b>${w}</b></td></tr>`; }).join('')}</tbody></table></div>${waiting.length > 8 ? `<p class="small muted" style="margin:8px 0 0">Showing 8 of ${waiting.length}. Open Enquiries for the rest.</p>` : ''}</div>` : ''}
  ${activityCard()}</div>
  <div class="split2"><div class="card"><h3>Pipeline (${rl})</h3>${bars(funnel)}</div><div class="card"><h3>Where enquiries come from</h3>${bars(by('utm'))}<h3 style="margin-top:14px">Top areas</h3>${bars(by('area'))}</div></div>
  ${sourcesCard(week, rl)}
  ${conversionCard(week, rl)}`;
}
// Leads to bookings for the dates chosen above, by vehicle and source. Cost per booking is not shown: no ad spend is stored anywhere.
function conversionCard(week, rl) {
  const rep = conversionReport(week), t = rep.total, n = rep.slaMin;
  if (!t.leads) return `<div class="card" style="margin-top:16px"><h3>Conversion (${esc(rl)})</h3><p class="small muted">No leads in these dates.</p></div>`;
  const row = (name, m) => `<tr><td>${esc(name)}</td><td class="num">${m.leads}</td><td class="num">${m.withinPct}%</td><td class="num">${m.quotes}</td><td class="num"><b>${m.confirmed}</b></td><td class="num">${m.scheduled}</td><td class="num">${m.done}</td><td class="num">${m.lost}</td></tr>`;
  const table = (first, rows) => `<div class="scroll"><table style="min-width:520px"><thead><tr><th>${first}</th><th class="num">Leads</th><th class="num">Called in ${n} min</th><th class="num">Quotes</th><th class="num">Confirmed</th><th class="num">Scheduled or done</th><th class="num">Done</th><th class="num">Lost</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  const why = t.lostReasons.length ? t.lostReasons.map((x) => `<div class="b"><span>${esc(x.reason)}</span><b>${x.n}</b></div>`).join('') : '<p class="small muted">No lost leads.</p>';
  return `<div class="card" style="margin-top:16px"><h3>Conversion (${esc(rl)})</h3><p class="tiny muted" style="margin:0 0 8px">Quotes means the lead reached the quote step or later. Junk is left out. Cost per booking is not shown: no ad spend is saved here.</p>
    <h4>By vehicle</h4>${table('Vehicle', [...['bike', 'car', 'parts'].map((v) => row(VEHICLE_LABEL[v], rep.byVehicle[v])), row('All', t)])}
    <h4>By source</h4>${table('Source', rep.bySource.map((x) => row(x.source, x)))}
    <h4>By day</h4>${table('Day', rep.daily.map((x) => row(x.date, x)))}
    <h4>Why leads were lost</h4>${why}</div>`;
}
function sourcesCard(week, rl = 'Last 7 days') {
  const r = sourceReport(week);
  const rows = (a) => (a.length ? a.map(([k, v]) => `<div class="b"><span>${esc(k)}</span><b>${v}</b></div>`).join('') : '<p class="small muted">None yet</p>');
  return `<div class="card" style="margin-top:16px"><h3>Sources (${esc(rl)})</h3><div class="split2"><div><h4>Source</h4>${rows(r.source)}</div><div><h4>Campaign</h4>${rows(r.campaign)}</div><div><h4>Referrer</h4>${rows(r.referrer)}</div><div><h4>Vehicle</h4>${rows(r.vehicle)}</div></div></div>`;
}

const addDays = (iso, n) => new Date(new Date(iso + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
const dateRange = () => { const f = S.fFrom || '', t = S.fTo || ''; return f || t ? { from: f || '0000-01-01', to: t || (f ? f : '9999-12-31') } : null; };   // one date chosen = that day only
const filtersOn = () => !!(S.fFrom || S.fTo || S.vehicle || S.assign !== 'all' || S.status !== defaultPill(S.tab) || S.q);
const isAssigned = (l) => !!(l.mechanic_id || l.garage_id);   // from the real assignment data, not the booking status
function leads() {
  const tdy = todayIST(), tmr = addDays(tdy, 1), single = (d) => S.fFrom === d && S.fTo === d;
  return `${newUi() ? pillsHtml(Object.fromEntries(PILLS.map(([v]) => [v, v === 'junk' ? (S.junkLeads || []).length : filtered(v).length])), S.status, PILLS_FOR[S.tab] || null) : ''}<div class="toolbar" id="fbar" role="group" aria-label="Booking filters"><input id="q" type="search" placeholder="Search name, phone or booking ID" value="${esc(S.q)}" aria-label="Search bookings">
  <div class="fdates" style="flex:1 1 100%;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn btn-sm ${single(tdy) ? 'btn-primary' : 'btn-ghost'}" type="button" data-act="dateToday" aria-pressed="${single(tdy)}">Today</button><button class="btn btn-sm ${single(tmr) ? 'btn-primary' : 'btn-ghost'}" type="button" data-act="dateTomorrow" aria-pressed="${single(tmr)}">Tomorrow</button><input id="fd1" type="date" value="${esc(S.fFrom)}" aria-label="Service date, from" style="flex:1 1 130px"><span class="tiny muted">to</span><input id="fd2" type="date" value="${esc(S.fTo)}" aria-label="Service date, to (leave empty for one day)" style="flex:1 1 130px">${S.fFrom || S.fTo ? '<button class="btn btn-ghost btn-sm" type="button" data-act="dateClear">Clear dates</button>' : ''}</div>
  <select id="fv" aria-label="Filter by vehicle"><option value="">All vehicles</option>${['bike', 'car', 'parts'].map((v) => `<option value="${v}"${S.vehicle === v ? ' selected' : ''}>${VEHICLE_LABEL[v]}</option>`).join('')}</select>
  <select id="fa" aria-label="Filter by garage assignment">${[['all', 'All'], ['assigned', 'Assigned'], ['tba', 'To be assigned']].map(([v, t]) => `<option value="${v}"${S.assign === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
  ${newUi() ? '' : `<select id="fs" aria-label="Filter by status"><option value="open"${S.status === 'open' ? ' selected' : ''}>Open (needs action)</option><option value="all"${S.status === 'all' ? ' selected' : ''}>All</option><option value="cancelled"${S.status === 'cancelled' ? ' selected' : ''}>Cancelled (red)</option><option value="overdue"${S.status === 'overdue' ? ' selected' : ''}>Customer overdue</option><option value="junk"${S.status === 'junk' ? ' selected' : ''}>Junk (${(S.junkLeads || []).length})</option>${STATUSES.filter((s) => s !== 'scheduled').map((s) => `<option value="${s}"${S.status === s ? ' selected' : ''}>${LABEL[s]}</option>`).join('')}</select>`}
  ${filtersOn() ? '<button class="btn btn-ghost btn-sm" type="button" data-act="filtersReset">Reset filters</button>' : ''}
  <button class="btn btn-ghost btn-sm" type="button" data-act="csv">Export CSV</button><button class="btn btn-primary btn-sm" type="button" data-act="newLead">Add booking</button>${isOwner() ? '<button class="btn btn-ghost btn-sm" type="button" data-act="showDeleted">Deleted bookings</button>' : ''}
  ${canDelete() ? (S.selMode ? `<button class="btn btn-ghost btn-sm" type="button" data-act="selectAll">Select all shown</button><button class="btn btn-dark btn-sm" type="button" data-act="deleteSelected"${S.sel.size ? '' : ' disabled'}>Delete selected (${S.sel.size})</button><button class="btn btn-ghost btn-sm" type="button" data-act="selectDone">Done</button>` : '<button class="btn btn-ghost btn-sm" type="button" data-act="selectMode">Select to delete</button>') : ''}</div><div class="list" id="list"></div>`;
}

/* ---------- customers ---------- */
function customers() {
  return `<h1>Customers</h1><p class="muted">Everyone who has booked. Pick a customer to see their bookings, invoices and payments.</p><details class="dp-det" id="dpDet"><summary>Duplicates: customers who share a phone number</summary><div id="dpRoot"></div></details><div id="cuTop"></div><div class="cu-grid"><div class="cu-main"><div id="cuList"></div></div><aside class="cu-detail" id="cuDetail" aria-live="polite"></aside></div>`;
}
const CU_FILTERS = [['', 'All'], ['open', 'Has open booking'], ['paid', 'Paid'], ['noname', 'No name'], ['dup', 'Duplicate?']];
const CU_CAP = 100;
// ONE screen for customers: a compact table on the left and the selected customer's bookings, invoices and payments on the right (a sheet on a phone).
// The old "Customer bookings" tab opens this same screen. Counts and totals come from customerSummaries(), the same rule the detail uses.
function renderCustomers() {
  const top = $('#cuTop'), el = $('#cuList'); if (!el || !top) return;
  const all = customerSummaries({ customers: S.customers, leads: S.leads, bikes: S.bikes }), rows = customerSummaries({ customers: S.customers, leads: S.leads, bikes: S.bikes, q: S.cb.q, filter: S.cb.f || '' });
  const cap = S.cb.cap || CU_CAP, shown = rows.slice(0, cap), fmt = (t) => (t ? new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');
  top.innerHTML = `<div class="cu-tools"><input id="cu-q" type="search" placeholder="Search name, phone or bike" value="${esc(S.cb.q)}" aria-label="Search customers"><div class="cu-chips" role="group" aria-label="Filter customers">${CU_FILTERS.map(([k, t]) => `<button type="button" class="cu-chip" data-cuf="${k}" aria-pressed="${(S.cb.f || '') === k}">${t}</button>`).join('')}</div></div>
    <p class="tiny muted cu-sum"><span class="num">${rows.length}</span> of <span class="num">${all.length}</span> customers · <span class="num">${rupee(rows.reduce((t, r) => t + r.paid, 0))}</span> paid</p>`;
  const line = (r) => `<button class="cu-r${S.cb.id === r.id ? ' on' : ''}" type="button" data-cb="${esc(r.id)}"><span class="cu-name"><span class="cu-nm">${r.name ? esc(r.name) : `<span class="muted">${esc(r.phone10 ? '+91 ' + r.phone10 : '(no phone)')}</span>`}</span>${r.duplicate ? ' <span class="dup" title="Another customer has the same phone number (last 10 digits)">Duplicate?</span>' : ''}${r.blocked ? ' <span class="pill lost">Blocked</span>' : ''}</span><span class="cu-phone num">${r.phone10 ? '+91 ' + esc(r.phone10) : '—'}</span><span class="cu-bike${r.bikes.length ? '' : ' is-none'}">${esc(r.bikes.join(', ') || '—')}</span><span class="cu-n num">${r.bookings}</span><span class="cu-paid num">${r.paid ? rupee(r.paid) : '—'}</span><span class="cu-last num">${fmt(r.lastAt)}</span></button>`;
  el.innerHTML = rows.length ? `<div class="cu-table" role="list"><div class="cu-h" aria-hidden="true"><span>Customer</span><span>Phone</span><span>Bike</span><span class="num">Bookings</span><span class="num">Paid</span><span class="num">Last</span></div>${shown.map(line).join('')}${rows.length > cap ? `<div class="bmore"><button class="btn btn-ghost btn-sm" type="button" data-cumore="1">Show more (${rows.length - cap})</button></div>` : ''}</div>` : '<p class="muted" style="padding:16px">No customers match. They appear when someone books on the website.</p>';
  const d = $('#cuDetail'); if (d) d.innerHTML = custbookDetail();
}
function openCustSheet() {
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:var(--s3)"><h2 id="sheetTitle" style="margin:0">Customer</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>${custbookDetail()}`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}
function openCustomer(id) {
  const r = customerRows(S.customers, S.bikes, S.leads).find((x) => x.id === id); if (!r) return;
  S.openCust = id; S.open = null;
  const mine = customerLeads(S.customers.find((x) => x.id === id) || { id }, S.leads); r.bookings = mine.length; r.paidTotal = mine.reduce((t, l) => t + (Number(l.paid_amount) || 0), 0);   // same rule as the Customers list
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${esc(r.name)}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <p>${r.blocked ? '<span class="pill lost">Blocked</span>' : ''}</p>
  <div class="card"><dl class="kv"><dt>Phone</dt><dd><a href="tel:+91${esc(r.phone)}">+91 ${esc(r.phone)}</a></dd><dt>Bikes</dt><dd>${esc(r.bikes.join(', ') || 'None saved')}</dd><dt>Bookings</dt><dd>${r.bookings}</dd><dt>Total spent</dt><dd><b>${rupee(r.paidTotal)}</b></dd></dl>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><a class="btn btn-wa btn-sm" href="https://wa.me/91${esc(r.phone)}" target="_blank" rel="noopener">Open WhatsApp chat</a><a class="btn btn-ghost btn-sm" href="tel:+91${esc(r.phone)}">Call</a></div></div>
  <div class="card" style="margin-top:12px"><h3>Edit details</h3><p class="tiny muted" style="margin:0 0 6px">Changes also update this customer's bookings and invoices.</p>
    <label class="label" for="cd-name">Name</label><input id="cd-name" maxlength="80" value="${esc(r.name)}">
    <label class="label" for="cd-phone">Mobile number</label><input id="cd-phone" inputmode="numeric" maxlength="14" value="${esc(r.phone)}">
    <label class="label" for="cd-email">Email</label><input id="cd-email" type="email" inputmode="email" maxlength="254" value="${esc(r.email || '')}">
    <label class="label" for="cd-area">Area</label><input id="cd-area" maxlength="60" value="${esc(r.area || '')}" placeholder="For example: HSR Layout">
    <label class="label" for="cd-address">Address</label><textarea id="cd-address" rows="2" maxlength="160">${esc(r.address || '')}</textarea>
    <label class="label" for="cd-company">Company name <span class="muted" style="font-weight:400">(for a GST invoice)</span></label><input id="cd-company" maxlength="80" value="${esc(r.company || '')}">
    <label class="label" for="cd-gstin">GSTIN <span class="muted" style="font-weight:400">(15 characters)</span></label><input id="cd-gstin" maxlength="15" autocapitalize="characters" value="${esc(r.gstin || '')}">
    <button class="btn btn-primary" style="margin-top:14px" type="button" data-act="saveCustomerDetails">Save details</button> <button class="btn btn-dark" style="margin-top:14px" type="button" data-act="newBookingForCustomer">New booking for this customer</button></div>
  ${S.bikes.filter((b) => b.customer_id === id).length ? `<div class="card" style="margin-top:12px"><h3>Bikes</h3>${S.bikes.filter((b) => b.customer_id === id).map((b) => `<div class="bike-edit" data-bike-row="${b.id}" style="border-top:1px solid var(--line);padding-top:10px;margin-top:10px">
    <label class="label" for="bk-brand-${b.id}">Brand</label><input id="bk-brand-${b.id}" maxlength="30" value="${esc(b.brand || '')}">
    <label class="label" for="bk-model-${b.id}">Model</label><input id="bk-model-${b.id}" maxlength="40" value="${esc(b.model || '')}">
    <label class="label" for="bk-reg-${b.id}">Registration number</label><input id="bk-reg-${b.id}" maxlength="14" autocapitalize="characters" value="${esc(b.reg_no || '')}">
    <button class="btn btn-ghost btn-sm" style="margin-top:10px" type="button" data-act="saveBike" data-id="${b.id}">Save bike</button></div>`).join('')}</div>` : ''}
  <div class="card" style="margin-top:12px"><h3>Notes and blocking</h3>
    <label class="label" for="cn">Notes</label><textarea id="cn" rows="3" maxlength="1000">${esc(r.notes || '')}</textarea>
    <label class="check"><input type="checkbox" id="cb"${r.blocked ? ' checked' : ''}><span>Block this customer. New website bookings from this number are not saved. They can still message you on WhatsApp.</span></label>
    <label class="label" for="cr">Reason (private)</label><input id="cr" maxlength="200" value="${esc(r.blockedReason || '')}">
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-primary" type="button" data-act="saveCustomer">Save</button>${isOwner() ? '<button class="btn btn-ghost" type="button" data-act="deleteCustomer">Delete customer</button>' : ''}</div></div>
  <div class="card" style="margin-top:12px"><h3>Booking history</h3>${mine.length ? mine.map((l) => `<button class="row" data-lead="${l.id}" style="border-radius:12px"><span class="ref">${esc(bid(l))}</span><span>${esc(svcName(l.service_id))}<br><span class="meta">${when(l.created_at)}</span></span><span class="pill ${l.status}">${LABEL[l.status]}</span></button>`).join('') : '<p class="small muted">No bookings yet.</p>'}</div>`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}

/* ---------- garage app (partner garages): the shared desk fills #gdRoot ---------- */
function garageapp() { return '<h1>Garage app</h1><div id="gdRoot"></div>'; }
function garages() { return '<h1>Partners</h1><p class="muted">Garages and mechanics in one list. Filter by type, open one to edit it, see its revenue split and its ledger. Deleted garages can be brought back.</p><div id="gvRoot"></div>'; }
function kyc() { return '<h1>Partner KYC</h1><p class="muted">Check the documents of garages and mechanics who are applying, approve them, then take them live.</p><div id="kycRoot"></div>'; }
function whatsapp() { return '<div id="waRoot"></div>'; }
const waDesk = createWaDesk({ sb, url: C.supabaseUrl, anonKey: C.supabaseAnonKey, toast: (m, bad) => toast(m, bad ? 6000 : 2600) });

/* ---------- mechanics ---------- */
function mechanics() {
  const rows = mechanicStats(S.mechanics, S.leads, { basis: basis() }), led = new Map(salesModel().mechAccts.map((a) => [a.mechanic.id, a]));
  return `<div class="toolbar"><p class="small muted" style="margin:0;flex:1">Jobs now go to partner garages only. Open a mechanic to see their history and statement, or to convert them to a garage.</p></div>
  <div class="list">${rows.length ? rows.map((m) => `<button class="row mrow" data-mech="${m.id}"><span>${esc(m.name)} ${m.active ? '' : '<span class="pill off">Inactive</span>'}${mergedGarageId(m.id) ? ' <span class="pill p-info">Merged into the garage</span>' : ''}<br><span class="meta">${esc(m.city)} · ${m.years} yr · Mechanic ${m.rate}% · Company ${m.companyRate}%${m.certified ? ' · Certified' : ''}<br><span class="splitbar" role="img" aria-label="Mechanic ${m.rate} percent, company ${m.companyRate} percent"><i style="width:${m.rate}%"></i></span>${m.specialties ? '<br>' + esc(m.specialties) : ''}</span></span><span class="meta">${m.open} open · ${m.completed} done<br>Earned ${rupee2((led.get(m.id) || {}).earnings || 0)}</span><span class="meta">${(led.get(m.id) || {}).remitRemaining > 0.005 ? 'Owes us ' + rupee2(led.get(m.id).remitRemaining) : ''}${(led.get(m.id) || {}).remitRemaining > 0.005 && (led.get(m.id) || {}).payoutRemaining > 0.005 ? '<br>' : ''}${(led.get(m.id) || {}).payoutRemaining > 0.005 ? 'We owe ' + rupee2(led.get(m.id).payoutRemaining) : ''}</span><b>${(led.get(m.id) || {}).net ? rupee2(Math.abs(led.get(m.id).net)) : ''}</b></button>`).join('') : '<p class="muted" style="padding:16px">No mechanics yet. Add your first one to start assigning jobs.</p>'}</div>`;
}
/* The revenue split picture: a two-colour bar and a sample job, so the percentage is never just a number. */
function updateSplitPreview() {
  const n = $('#mr'); if (!n) return;
  const rate = Math.min(100, Math.max(0, parseInt(n.value, 10) || 0)), sp = splitJob(1000, rate, basis());
  const bar = $('#split-bar'), sample = $('#split-sample');
  if (bar) { bar.setAttribute('aria-label', `Mechanic ${rate} percent, company ${100 - rate} percent`); bar.innerHTML = `<span class="sb-mech" style="width:${rate}%">${rate >= 14 ? 'Mechanic ' + rate + '%' : ''}</span><span class="sb-co" style="width:${100 - rate}%">${100 - rate >= 14 ? 'Company ' + (100 - rate) + '%' : ''}</span>`; }
  if (sample) sample.textContent = `On a ${rupee(1000)} job: the mechanic gets ${rupee(sp.mechanic)} and the company keeps ${rupee(sp.company)}.` + (sp.gst ? ` (${rupee(sp.gst)} is GST.)` : '');
}
function openNewBooking(c) {
  const svcs = S.services.filter((x) => x.kind === 'service' && x.active && !/(250|500)$/.test(x.id)), adds = S.services.filter((x) => x.kind === 'addon' && x.active);
  const sel = (id, opts, d) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}"${v === d ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  S.open = null; S.openCust = null; S.openMech = null;
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">Add booking</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <p class="small muted" style="margin:8px 0 0">Name and mobile number are all you need. Add the rest if you have it, so the mechanic and the invoice have the details.</p>
  <div class="card" style="margin-top:12px"><h3>Customer</h3><div class="inline-form">
    <label class="label" for="nb-name">Name *</label><input id="nb-name" maxlength="60" autocomplete="off">
    <label class="label" for="nb-phone">Mobile number *</label><input id="nb-phone" inputmode="numeric" maxlength="14" placeholder="10 digits" autocomplete="off">
    <label class="label" for="nb-email">Email (for the confirmation and invoice)</label><input id="nb-email" type="email" maxlength="120" autocomplete="off">
    <label class="label" for="nb-ref">Ad ref code <span class="muted" style="font-weight:400">(at the end of their WhatsApp message, links the booking to the Google ad)</span></label><input id="nb-ref" maxlength="5" autocapitalize="characters" placeholder="For example K7P2M" autocomplete="off">
    <label class="label" for="nb-source">How did they reach us?</label>${sel('nb-source', [['phone', 'Phone call'], ['whatsapp', 'WhatsApp'], ['walk_in', 'Walk-in or referral'], ['instagram', 'Instagram']], 'phone')}
    <label class="check"><input type="checkbox" id="nb-wa"><span>The customer agreed to WhatsApp updates</span></label></div></div>
  <div class="card" style="margin-top:12px"><h3>Bike</h3><div class="inline-form">
    <label class="label" for="nb-brand">Brand</label><input id="nb-brand" maxlength="30" placeholder="Honda, Royal Enfield…">
    <label class="label" for="nb-model">Model</label><input id="nb-model" maxlength="40" placeholder="Activa 6G, Classic 350…">
    <label class="label" for="nb-nick">Nickname (optional)</label><input id="nb-nick" maxlength="24">
    <label class="label" for="nb-reg">Registration number (optional)</label><input id="nb-reg" maxlength="14" placeholder="KA 03 AB 1234">
    ${engineField('nb', null, true)}</div></div>
  <div class="card" style="margin-top:12px"><h3>Service</h3><div class="inline-form">
    <label class="label" for="nb-service">Package</label>${sel('nb-service', [['', 'Not decided yet'], ...svcs.map((x) => [x.id, `${x.name} · ${rupee(x.price)}`])], '')}<p class="tiny muted" id="nb-quote" aria-live="polite" style="margin:6px 0 0"></p>
    <div><span class="label">Add-ons</span>${adds.map((a) => `<label class="check"><input type="checkbox" data-nb-addon="${esc(a.id)}"><span>${esc(a.name)} · ${rupee(a.price)}</span></label>`).join('')}</div>
    <label class="label" for="nb-km">Since the last service</label>${sel('nb-km', [['', 'Not known'], ['new', 'New bike'], ['lt3', 'Under 3,000 km'], ['mid', '3,000–6,000 km'], ['gt6', 'Over 6,000 km'], ['unsure', 'Not sure']], '')}
    <label class="label" for="nb-note">Problems or notes</label><textarea id="nb-note" rows="3" maxlength="1000"></textarea></div></div>
  <div class="card" style="margin-top:12px"><h3>Where and when</h3><div class="inline-form">
    <label class="label" for="nb-place">Where is the bike?</label>${sel('nb-place', [['home', 'At home or office'], ['road', 'Stuck on the road'], ['pickup', 'Needs pickup'], ['unsure', 'Not sure']], 'home')}
    <label class="label" for="nb-area">Area</label><input id="nb-area" maxlength="40" placeholder="HSR Layout">
    <label class="label" for="nb-pin">PIN code</label><input id="nb-pin" inputmode="numeric" maxlength="6" placeholder="560102">
    <label class="label" for="nb-addr">Address or landmark</label><input id="nb-addr" maxlength="200">
    <label class="label" for="nb-date">Day</label><input id="nb-date" type="date">
    <label class="label" for="nb-slot">Time slot</label>${sel('nb-slot', [['', 'Pick a slot'], ['morning', 'Morning 9–12'], ['afternoon', 'Afternoon 12–4'], ['evening', 'Evening 4–8'], ['asap', 'ASAP']], '')}
    <label class="label" for="nb-time">Exact time (optional)</label><input id="nb-time" maxlength="30" placeholder="10:30 AM">
    <label class="label" for="nb-status">Status</label>${sel('nb-status', [['contacted', 'Contacted'], ['quoted', 'Quoted'], ['payment_sent', 'Payment sent'], ['paid', 'Paid'], ['scheduled', 'Scheduled'], ['new', 'New']], 'contacted')}
    <label class="check"><input type="checkbox" id="nb-rem"><span>Remind them when the next service is due</span></label>
    <button class="btn btn-primary" style="margin-top:8px" type="button" data-act="saveNewBooking">Save booking</button></div></div>`;
  if (c) {
    const set = (id, v) => { const el = $('#' + id); if (el && v) el.value = v; };
    set('nb-name', c.name); set('nb-phone', c.phone); set('nb-email', c.email); set('nb-area', c.area); set('nb-addr', c.address);
    const b = S.bikes.filter((x) => x.customer_id === c.id)[0]; if (b) { set('nb-brand', b.brand); set('nb-model', b.model); set('nb-nick', b.nickname); set('nb-reg', b.reg_no); }
  }
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0; $((c ? '#nb-service' : '#nb-name')).focus();
  refreshPackagePrices('nb');
}
function openMechanic(id) {
  const m = id === 'new' ? { id: 'new', name: '', phone: '', area: '', active: true, payout_rate: 0, city: 'Bengaluru', specialties: '', experience_years: 0, certified: true, notes: '' } : S.mechanics.find((x) => x.id === id); if (!m) return;
  const st = id === 'new' ? null : mechanicStats(S.mechanics, S.leads, { basis: basis() }).find((x) => x.id === id);
  const ro = isOwner() ? '' : ' disabled';
  S.open = null; S.openCust = null; S.openMech = id;
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${id === 'new' ? 'New mechanic' : esc(m.name)}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <div class="card" style="margin-top:12px"><div class="inline-form">
    <label class="label" for="mn">Name</label><input id="mn" maxlength="60" value="${esc(m.name)}"${ro}>
    <label class="label" for="mp">Mobile number</label><input id="mp" inputmode="numeric" maxlength="10" value="${esc(m.phone)}"${ro}>
    <label class="label" for="ma">Area they cover (optional)</label><input id="ma" maxlength="40" value="${esc(m.area || '')}"${ro}>
    <div class="split-card"><h3 style="margin:0 0 4px">Revenue split</h3><p class="tiny muted" style="margin:0 0 10px">The company decides the percentage for each mechanic. It applies to the money collected on this mechanic's completed jobs${basis() === 'before_gst' ? ', before GST' : ' (GST included)'}.</p>
      <label class="label" for="mr-range">Mechanic's share</label>
      <div class="split-inputs"><input type="range" id="mr-range" min="0" max="100" step="5" value="${esc(m.payout_rate || 0)}"${ro} aria-label="Mechanic's share in percent"><span class="split-num"><input id="mr" inputmode="numeric" maxlength="3" value="${esc(m.payout_rate || 0)}"${ro} aria-label="Mechanic's share, number"><b>%</b></span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><span class="tiny muted" style="align-self:center">Quick pick:</span>${[30, 40, 50].map((p) => `<button class="btn btn-ghost btn-sm" type="button" data-act="mrPreset" data-pct="${p}"${ro}>${p}%</button>`).join('')}</div>
      <div id="split-bar" class="split-bar" role="img"></div><p id="split-sample" class="split-sample" role="status"></p><p class="tiny muted" style="margin:6px 0 0">In-garage jobs use ${esc(S.settings.garage_pct ?? 30)}% instead (change in Settings). A job can also have its own percentage and a plus or minus adjustment, from the booking.</p></div>
    <label class="label" for="mcity">City</label><input id="mcity" maxlength="40" value="${esc(m.city || 'Bengaluru')}"${ro}>
    <label class="label" for="msp">Specialties (for example: scooters, Royal Enfield, EV)</label><input id="msp" maxlength="120" value="${esc(m.specialties || '')}"${ro}>
    <label class="label" for="mexp">Years of experience</label><input id="mexp" inputmode="numeric" maxlength="2" value="${esc(m.experience_years || 0)}"${ro}>
    <label class="label" for="mnotes">Private notes (not shown to customers)</label><input id="mnotes" maxlength="500" value="${esc(m.notes || '')}"${ro}>
    <label class="check"><input type="checkbox" id="mcert"${m.certified !== false ? ' checked' : ''}${ro}><span>Mechanix Pro certified (shown to the customer in the confirmation)</span></label>
    <label class="check"><input type="checkbox" id="mc"${m.active ? ' checked' : ''}${ro}><span>Active (can be assigned new jobs)</span></label>
    ${m.converted_to_garage ? '<p class="tiny" style="margin:6px 0 0"><b>Converted to a garage.</b> Jobs now go to the garage. This record stays as history. Open the garage in Team and areas, Garages, and press History.</p>' : ''}
    ${isOwner() ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary" type="button" data-act="saveMechanic">Save</button>' + (id !== 'new' && !m.converted_to_garage && ['owner', 'admin'].includes(S.me?.role) ? '<button class="btn btn-primary" type="button" data-act="convertMechanic">Convert to garage</button>' : '') + (id !== 'new' ? '<button class="btn btn-ghost" type="button" data-act="deleteMechanic">Delete mechanic</button>' : '') + '</div>' : '<p class="tiny muted">Only the owner can change mechanics.</p>'}</div></div>
  ${id === 'new' ? '' : '<div class="card" style="margin-top:12px" id="mxRoot"></div>' + mechDetail(id, st)}`;
  updateSplitPreview();
  if (id !== 'new' && isOwner()) { const mr = $('#mxRoot'); if (mr) mechanicDesk.mountCard(mr, { id: m.id, name: m.name, phone: m.phone }); } else { const mr = $('#mxRoot'); if (mr) mr.remove(); }
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}

/* One mechanic: every job's split in a table, totals, and the statement to share. */
function mechDetail(id, st) {
  const acct = salesModel().mechAccts.find((a) => a.mechanic.id === id), m = S.mechanics.find((x) => x.id === id);
  const open = st ? `${st.open} open · ${st.completed} completed` : '';
  if (!acct) return `<div class="card" style="margin-top:12px"><h3>Jobs and split</h3><p class="small muted" style="margin:0">${open}. The split appears here once a job has an invoice or a payment.</p></div>`;
  const jobs = [...acct.jobAccounts].sort((x, y) => new Date(y.issuedAt) - new Date(x.issuedAt));
  const sum = (f) => jobs.reduce((t, j) => t + f(j), 0);
  const rows = jobs.map((j) => `<tr class="inv-tr" data-lead="${j.lead_id}" tabindex="0"><td>${esc(new Date(j.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }))}<br><span class="tiny muted mono">${esc(j.ref)}</span><br><span class="tiny">${esc(j.customer || '')}</span><br><span class="tiny muted">${esc((S.leads.find((x) => x.id === j.lead_id) || {}).vehicle || '')}</span></td><td>${j.jobPlace === 'garage' ? 'In garage' : 'Doorstep'}</td><td class="num">${rupee2(j.service)}${j.gst ? '<br><span class="tiny muted">+ GST ' + rupee2(j.gst) + '</span>' : ''}</td><td class="num">${j.mechanicPct}%${j.commissionAdjust ? '<br><span class="tiny muted">' + (j.commissionAdjust > 0 ? '+' : '−') + rupee2(Math.abs(j.commissionAdjust)) + '</span>' : ''}</td><td class="num"><b>${rupee2(j.earningsTotal)}</b></td><td class="num">${rupee2(j.companyShareTotal)}</td><td>${[j.byChannel.company_manual ? 'Company ' + rupee2(j.byChannel.company_manual) : '', j.byChannel.company_portal ? 'Online ' + rupee2(j.byChannel.company_portal) : '', j.byChannel.mechanic ? 'Mechanic ' + rupee2(j.byChannel.mechanic) : ''].filter(Boolean).join('<br>') || '<span class="muted">Unpaid</span>'}</td><td class="num">${j.payoutDue > 0.005 ? 'We owe ' + rupee2(j.payoutDue) : ''}${j.remitDue > 0.005 ? (j.payoutDue > 0.005 ? '<br>' : '') + 'Owes us ' + rupee2(j.remitDue) : ''}${j.payoutDue <= 0.005 && j.remitDue <= 0.005 ? '<span class="muted">Clear</span>' : ''}</td></tr>`).join('');
  const text = statementShareText({ mechanicName: m ? m.name : acct.mechanic.name, rows: jobs.map((j) => ({ ref: j.ref, date: new Date(j.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), place: j.jobPlace, earnings: j.earningsTotal })), totals: { earnings: acct.earnings, remitDue: acct.remitRemaining, payoutDue: acct.payoutRemaining, net: acct.net, netLabel: acct.netLabel } });
  const kpi = (v, l) => `<div class="kpi"><b>${rupee2(v)}</b><span>${l}</span></div>`;
  return `<div class="card" style="margin-top:12px"><h3>Jobs and split</h3><p class="tiny muted" style="margin:0 0 10px">${open}. Tap a job to open it and correct the commission.</p>
    <div class="kpis">${kpi(acct.serviceSales, 'Service sales')}${kpi(acct.earnings, 'Mechanic earnings')}${kpi(sum((j) => j.companyShareTotal), 'Company share')}${kpi(acct.paidOut, 'Paid to the mechanic')}${kpi(acct.payoutRemaining, 'We still owe')}${kpi(acct.remitRemaining, 'Mechanic still owes us')}</div>
    <p style="margin:10px 0"><span class="pill ${acct.status === 'Settled' ? 'p-ok' : 'p-warn'}">${esc(acct.status)}</span> <b class="tnum">${acct.net ? rupee2(Math.abs(acct.net)) : ''}</b> <span class="muted">${esc(acct.netLabel)}</span></p>
    <div class="scroll"><table style="min-width:680px"><thead><tr><th>Job</th><th>Type</th><th class="num">Service</th><th class="num">Share</th><th class="num">Mechanic earns</th><th class="num">We keep</th><th>Paid to</th><th class="num">Balance</th></tr></thead><tbody>${rows}<tr class="tot"><td colspan="2"><b>${jobs.length} job${jobs.length === 1 ? '' : 's'}</b></td><td class="num"><b>${rupee2(sum((j) => j.service))}</b></td><td></td><td class="num"><b>${rupee2(acct.earnings)}</b></td><td class="num"><b>${rupee2(sum((j) => j.companyShareTotal))}</b></td><td></td><td></td></tr></tbody></table></div>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${m && m.phone ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${esc(waLink(m.phone, text))}">Share statement on WhatsApp</a>` : ''}<button class="btn btn-ghost btn-sm" type="button" data-act="copyText" data-text="${esc(text)}">Copy statement</button><button class="btn btn-ghost btn-sm" type="button" data-act="openMoneyTab">Open mechanic ledgers</button></div></div>`;
}

/* ---------- coupons ---------- */
function coupons() {
  const rows = couponRows(S.coupons, S.leads);
  return `<div class="toolbar"><p class="small muted" style="margin:0;flex:1">Customers type a code on the booking form. The server works out the discount, and your expert applies it on the WhatsApp quote. A code counts as used once its booking is paid, scheduled or completed.</p>${isOwner() ? '<button class="btn btn-primary btn-sm" type="button" data-act="newCoupon">New coupon</button>' : ''}</div>
  <div class="list">${rows.length ? rows.map((c) => `<button class="row mrow" data-coupon="${c.id}"><span><b>${esc(c.code)}</b> <span class="pill ${c.status === 'Active' ? 'paid' : 'off'}">${c.status}</span><br><span class="meta">${esc(c.offer)}</span></span><span class="meta">${c.requested} asked</span><span class="meta">${c.used}${c.maxUses ? ' of ' + c.maxUses : ''} used</span><b>${rupee(c.given)}</b></button>`).join('') : '<p class="muted" style="padding:16px">No coupons yet. Create your first one to run an offer.</p>'}</div>`;
}
function openCoupon(id) {
  const c = id === 'new' ? { id: 'new', code: '', kind: 'percent', value: 10, minAmount: 0, maxUses: null, startsOn: '', endsOn: '', active: true, note: '' } : couponRows(S.coupons, S.leads).find((x) => x.id === id); if (!c) return;
  const ro = isOwner() ? '' : ' disabled';
  S.open = null; S.openCust = null; S.openMech = null; S.openCoupon = id;
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${id === 'new' ? 'New coupon' : esc(c.code)}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <div class="card" style="margin-top:12px"><div class="inline-form">
    <label class="label" for="cc">Code (letters, numbers, dash)</label><input id="cc" maxlength="20" autocapitalize="characters" value="${esc(c.code)}"${id === 'new' ? ro : ' disabled'}>
    <label class="label" for="ck">Type</label><select id="ck"${ro}><option value="percent"${c.kind === 'percent' ? ' selected' : ''}>Percent off</option><option value="flat"${c.kind === 'flat' ? ' selected' : ''}>Rupees off</option></select>
    <label class="label" for="cv">Amount (percent, or rupees)</label><input id="cv" inputmode="numeric" maxlength="5" value="${esc(c.value)}"${ro}>
    <label class="label" for="cm">Minimum order, rupees (0 for none)</label><input id="cm" inputmode="numeric" maxlength="6" value="${esc(c.minAmount)}"${ro}>
    <label class="label" for="cu">Use limit (leave empty for none)</label><input id="cu" inputmode="numeric" maxlength="5" value="${esc(c.maxUses ?? '')}"${ro}>
    <label class="label" for="cs">Starts on</label><input id="cs" type="date" value="${esc(c.startsOn || '')}"${ro}>
    <label class="label" for="ce">Ends on</label><input id="ce" type="date" value="${esc(c.endsOn || '')}"${ro}>
    <label class="label" for="cn2">Private note</label><input id="cn2" maxlength="200" value="${esc(c.note || '')}"${ro}>
    <label class="check"><input type="checkbox" id="ca"${c.active ? ' checked' : ''}${ro}><span>Switched on</span></label>
    ${isOwner() ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary" type="button" data-act="saveCoupon">Save</button>' + (id !== 'new' ? '<button class="btn btn-ghost" type="button" data-act="deleteCoupon">Delete coupon</button>' : '') + '</div>' : '<p class="tiny muted">Only the owner can change coupons.</p>'}</div></div>
  ${id === 'new' ? '' : `<div class="card" style="margin-top:12px"><h3>Use so far</h3><dl class="kv"><dt>Asked for</dt><dd>${c.requested}</dd><dt>Went ahead</dt><dd>${c.used}</dd><dt>Discount given</dt><dd>${rupee(c.given)}</dd></dl></div>`}`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}

/* ---------- reports ---------- */
const RANGES = [['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['90d', 'Last 90 days'], ['all', 'All time']];
function payoutTable(p) {
  if (!p.rows.length) return '<div class="card" style="margin-top:16px"><h3>Partner payouts</h3><p class="muted">No completed jobs with a mechanic in this period yet.</p></div>';
  return `<div class="card" style="margin-top:16px"><h3>Partner payouts</h3><p class="tiny muted" style="margin:0 0 8px">From completed jobs. Mechanic and company shares use each mechanic's percentage${basis() === 'before_gst' ? ', worked out before GST' : ''}.</p>
  <div style="overflow-x:auto"><table class="rtable"><thead><tr><th>Partner</th><th>Split</th><th>Jobs</th><th>Collected</th>${p.totals.gst ? '<th>GST</th>' : ''}<th>Partner gets</th><th>Company keeps</th></tr></thead><tbody>
  ${p.rows.map((r) => `<tr><td>${esc(r.name)}</td><td><span class="splitbar" aria-hidden="true"><i style="width:${r.rate}%"></i></span> ${r.rate}/${100 - r.rate}</td><td>${r.jobs}</td><td>${rupee(r.collected)}</td>${p.totals.gst ? `<td>${rupee(r.gst)}</td>` : ''}<td>${rupee(r.mechanic)}</td><td>${rupee(r.company)}</td></tr>`).join('')}
  <tr class="tot"><td><b>Total</b></td><td></td><td><b>${p.totals.jobs}</b></td><td><b>${rupee(p.totals.collected)}</b></td>${p.totals.gst ? `<td><b>${rupee(p.totals.gst)}</b></td>` : ''}<td><b>${rupee(p.totals.mechanic)}</b></td><td><b>${rupee(p.totals.company)}</b></td></tr></tbody></table></div></div>`;
}
function reportData() { return buildReport(S.leads, { services: S.services, mechanics: S.mechanics }, rangeFor(S.range)); }
function adsInfoText() {
  const r = adsConversions(S.leads), k = r.skipped;
  return `${r.rows.length} completed job${r.rows.length === 1 ? '' : 's'} ready to send` + (k.noClick ? `. ${k.noClick} completed job${k.noClick === 1 ? ' has' : 's have'} no Google click ID (not from a Google ad)` : '') + (k.tooOld ? `. ${k.tooOld} too old (over 90 days)` : '') + '.';
}
function reports() {
  const r = reportData(), t = r.totals;
  const table = (title, rows) => `<div class="card"><h3>${title}</h3>${rows.length ? tableHtml({ rowCls: '', rows, cols: [
    { k: 'n', label: title.replace(/^By /, '').replace(/^./, (c) => c.toUpperCase()), w: 190, sticky: 1, cell: (x) => `<span class="mt-name" title="${esc(x.name ?? '')}">${esc(x.name || '–')}</span>` },
    { k: 'c', label: 'Bookings', w: 90, kind: 'num', cell: (x) => Number(x.count) || 0 },
    { k: 'm', label: 'Collected', w: 120, kind: 'num', cell: (x) => moneyWhole(x.collected) },
  ] }) : '<p class="small muted">No bookings in this period.</p>'}</div>`;
  return `<div class="toolbar"><select id="rr" aria-label="Period">${RANGES.map(([k, n]) => `<option value="${k}"${S.range === k ? ' selected' : ''}>${n}</option>`).join('')}</select><button class="btn btn-ghost btn-sm" type="button" data-act="reportCsv">Download CSV</button></div>
  <div class="kpis">
    <div class="kpi"><b>${t.bookings}</b><span>Bookings</span></div>
    <div class="kpi"><b>${t.wentAhead}</b><span>Went ahead (paid, scheduled, completed)</span></div>
    <div class="kpi"><b>${t.conversion}%</b><span>Share that went ahead</span></div>
    <div class="kpi"><b>${rupee(t.collected)}</b><span>Collected</span></div>
    <div class="kpi"><b>${rupee(t.avgOrder)}</b><span>Average paid order</span></div>
    <div class="kpi"><b>${rupee(t.discount)}</b><span>Coupon discount given</span></div>
  </div>
  <div class="split2">${table('By service', r.byService)}${table('By area', r.byArea)}${table('By mechanic', r.byMechanic)}${table('By source', r.bySource)}</div><div class="card" style="margin-top:12px"><h3>Google Ads: completed jobs</h3><p class="small muted" style="margin:0 0 8px">Tell Google which ad clicks became real customers, so it finds more like them. Download the file and upload it in Google Ads (steps in docs/GOOGLE-ADS-OFFLINE.md). Only completed jobs from the last 90 days that have a Google click ID are included.</p><p class="small" id="adsInfo" style="margin:0 0 10px">${adsInfoText()}</p><button class="btn btn-ghost btn-sm" type="button" data-act="adsExport">Download Google Ads upload file</button></div>${payoutTable(payoutReport(r.leads, S.mechanics, basis()))}`;
}

const SRC_LABEL = { website: 'Website', whatsapp: 'WhatsApp', phone: 'Phone call', walk_in: 'Walk-in', app: 'Customer app', instagram: 'Instagram' };
// A new lead nobody has contacted within 15 minutes shows how long it has been waiting.
const waitingMin = (l) => { if (l.status !== 'new' || l.crm_first_contact_at || l.deleted_at) return 0; const m = Math.floor((Date.now() - new Date(l.created_at).getTime()) / 6e4); return m > 15 ? m : 0; };
/** A confirmed booking, and the day it was made: when the fee or money came in, else when it was created (India time). 'Today' on Bookings and Enquiries uses these. */
const isBookedLead = (l) => ['paid', 'scheduled', 'completed'].includes(l.status);
const madeAt = (l) => l.confirm_paid_at || l.paid_at || l.crm_won_at || l.created_at;
const madeToday = (l) => isoDay(madeAt(l)) === todayIST();
const enquiredToday = (l) => !isBookedLead(l) && isoDay(l.created_at) === todayIST();
function filtered(statusOverride) {
  const ST = statusOverride === undefined ? S.status : statusOverride;
  const q = S.q.trim().toLowerCase(), dr = dateRange();
  const overdueSet = ST === 'overdue' ? new Set(salesModel().accounts.filter((a) => a.statusLabels.includes('Overdue')).map((a) => a.lead_id)) : null;
  const statusOk = (l) => ST === 'enq_done' ? (isBookedLead(l) || Number(l.paid_amount) > 0 || !!l.confirm_paid_at) : ST === 'today' ? (S.tab === 'enquiries' ? enquiredToday(l) : madeToday(l) && isBookedLead(l)) : ST === 'overdue' ? overdueSet.has(l.id) : ST === 'all' || (ST === 'open' ? ['new', 'contacted', 'quoted', 'payment_sent'].includes(l.status) : ST === 'paid' ? ['paid', 'scheduled'].includes(l.status) : l.status === ST);   // "Booked" covers both stored values
  return (ST === 'junk' ? S.junkLeads || [] : S.leads).filter((l) => statusOk(l) &&
    (!S.vehicle || vehicleOf(l) === S.vehicle) &&
    (!dr || (l.preferred_date && l.preferred_date >= dr.from && l.preferred_date <= dr.to)) &&
    (S.assign === 'all' || (S.assign === 'assigned') === isAssigned(l)) &&
    (!q || [l.name, l.phone, l.booking_id, l.ref, l.area].some((v) => String(v ?? '').toLowerCase().includes(q))));
}
// Bookings as a table: one row per booking, initials circle, status with a dot, and the common actions on the row.
const BK_TONE = { new: 's-b', contacted: 's-b', quote_sent: 's-w', payment_sent: 's-w', paid: 's-g', scheduled: 's-g', completed: 's-g', lost: 's-r', cancelled: 's-r', junk: 's-n' };
const bkAvatar = (name) => { const n = String(name || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim(), parts = n.split(/\s+/).filter(Boolean), ini = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase(); let h = 0; for (const ch of n) h = (h * 31 + ch.codePointAt(0)) % 6; return `<span class="av c${h}" aria-hidden="true">${esc(ini)}</span>`; };
function bookingsTable(pin, rest) {
  const partner = (l) => (l.status === 'cancelled' ? '–' : isAssigned(l) ? esc(l.garage_name || S.mechanics.find((x) => x.id === l.mechanic_id)?.name || 'Technician') : '<span class="st s-w">To be assigned</span>');
  const row = (l) => { const pi = paidInfo(l), phone = String(l.phone || '').replace(/\D/g, '').slice(-10), picked = S.selMode && S.sel.has(l.id);
    return `<tr class="row-link bk-row${l.status === 'cancelled' ? ' is-cancelled' : pi.paid ? ' is-paid' : ''}${picked ? ' picked' : ''}" data-lead="${l.id}" tabindex="0">${S.selMode ? `<td class="bk-chk" aria-hidden="true">${picked ? '\u2611' : '\u2610'}</td>` : ''}<td class="bk-ref"><b>${esc(bid(l))}</b><small>${esc(SRC_LABEL[l.source] || 'Website')}</small></td><td class="bk-cust"><div class="bk-cell">${bkAvatar(l.name)}<span class="bk-name"><b>${esc(l.name || '–')}</b><small>${esc(newUi() ? maskPhone(l.phone) : l.phone)}</small></span></div></td><td>${esc(svcName(l.service_id) || '–')}<small class="bk-sub">${VEHICLE_LABEL[vehicleOf(l)]}</small></td><td>${esc(l.area || '–')}</td><td>${partner(l)}</td><td class="bk-when">${l.preferred_date ? esc(l.preferred_date) + '<small>' + esc(SLOT[l.preferred_slot] ?? '') + '</small>' : '–'}</td><td><span class="st ${BK_TONE[l.status] || 's-n'}">${esc(LABEL[l.status] || l.status)}</span>${l.status !== 'cancelled' && pi.paid ? ' <span class="st s-g">Paid</span>' : ''}${waitingMin(l) ? ` <span class="st s-w">Waiting ${waitingMin(l)} min</span>` : ''}</td><td class="bk-act"><div class="rowact">${phone.length === 10 ? `<a class="mini" href="tel:+91${phone}">Call</a><a class="mini wa" href="https://wa.me/91${phone}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${l.status !== 'cancelled' && !S.selMode ? `<button type="button" class="mini" data-bk-assign="${l.id}">${isAssigned(l) ? 'Reassign' : 'Assign'}</button>` : ''}</div></td></tr>`; };
  const cols = (S.selMode ? 1 : 0) + 8, grp = (t, n) => `<tr class="bk-grp"><td colspan="${cols}">${t} <span class="count">${n}</span></td></tr>`;
  const head = `<tr>${S.selMode ? '<th></th>' : ''}<th>Booking</th><th>Customer</th><th>Service</th><th>Area</th><th>Partner</th><th>When</th><th>Status</th><th></th></tr>`;
  return `<table class="grid bk-table"><thead>${head}</thead><tbody>${pin.length ? grp('Paid, needs a garage', pin.length) + pin.map(row).join('') + grp('Everything else', rest.length) : ''}${rest.map(row).join('')}</tbody></table>`;
}
function renderList() {
  const el = $('#list'); if (!el) return; const rows = filtered();
  // Paid bookings stand out: bold green PAID badge, green left border, and paid-but-unassigned ones are pinned first under their own heading.
  const pin = S.status === 'junk' ? [] : rows.filter((l) => paidInfo(l).needsMechanic), rest = pin.length ? rows.filter((l) => !paidInfo(l).needsMechanic) : rows;
  const one = (l) => `<button class="row${l.status === 'cancelled' ? ' is-cancelled' : paidInfo(l).paid ? ' is-paid' : ''}${S.selMode && S.sel.has(l.id) ? ' picked' : ''}" data-lead="${l.id}"${S.selMode ? ` aria-pressed="${S.sel.has(l.id)}"` : ''}><span class="ref">${S.selMode ? `<span class="chk" aria-hidden="true">${S.sel.has(l.id) ? '\u2611' : '\u2610'}</span> ` : ''}${esc(bid(l))}<br><span class="meta">${esc(SRC_LABEL[l.source] || 'Website')}</span>${waitingMin(l) ? `<br><span class="pill p-warn">Waiting ${waitingMin(l)} min</span>` : ''}${l.owner_name ? `<br><span class="meta">With ${esc(l.owner_name)}</span>` : ''}</span><span>${esc(l.name)} <span class="pill veh-${vehicleOf(l)}">${VEHICLE_LABEL[vehicleOf(l)]}</span> · <span class="meta">${esc(newUi() ? maskPhone(l.phone) : l.phone)}</span><br><span class="meta">${esc(svcName(l.service_id))} · ${esc(l.area || '')} · ${l.preferred_date ? esc(l.preferred_date) + ' ' + esc(SLOT[l.preferred_slot] ?? '') : ''}</span><br>${isAssigned(l) ? `<span class="pill p-ok">Assigned: ${esc(l.garage_name || S.mechanics.find((x) => x.id === l.mechanic_id)?.name || 'Technician')}</span>` : l.status === 'cancelled' ? '' : `<span class="pill p-warn">To be assigned</span>`}<br>${stepBar(l, true)}</span><span style="text-align:right">${l.status === 'cancelled' ? '' : paidChipHtml(l)} <span class="pill ${l.status}">${LABEL[l.status]}</span><br><span class="meta">${l.est_total ? rupee(l.est_total) : ''} · ${when(l.created_at)}</span></span></button>`;
  const cards = rows.length ? (pin.length ? `<h3 class="pin-head">Paid, needs a garage <span class="count count-paid">${pin.length}</span></h3>${pin.map(one).join('')}<h3 class="pin-head pin-rest">Everything else <span class="count">${rest.length}</span></h3>` : '') + rest.map(one).join('') : '<p class="muted" style="padding:16px">No bookings here yet.</p>';
  // Desktop shows the same bookings as a real table (the cards stay for phones and narrow windows).
  el.innerHTML = rows.length ? `<div class="bk-cards">${cards}</div><div class="bk-tablewrap">${bookingsTable(pin, rest)}</div>` : cards;
}

/* ---------- commission: one simple rule per job ---------- */
const defaults = () => ({ doorstep_pct: S.settings.doorstep_pct, garage_pct: S.settings.garage_pct });
function jobRate(l) { return effectiveRate({ lead: l, mechanic: S.mechanics.find((x) => x.id === l.mechanic_id) || null, settings: defaults(), garage: (S.garageList || []).find((g) => g.id === l.garage_id) || null }); }
function mechFor(l) { const m = S.mechanics.find((x) => x.id === l.mechanic_id) || null; return m ? { ...m, payout_rate: jobRate(l).pct } : null; }
const SRC = { job: 'set on this job', mechanic: "this mechanic's usual rate", default: 'the standard rate', 'garage default': 'the in-garage rate', 'garage rate': "this garage's usual rate" };
const isoDay = (d) => (d ? new Date(new Date(d).getTime() + 330 * 60000).toISOString().slice(0, 10) : '');
function jobFacts(l) {
  const a = salesModel().accounts.find((x) => x.lead_id === l.id);
  const inv = buildInvoice(withBike(l), S.services), rate = jobRate(l), sp = jobSplit({ service: inv.taxable, gst: inv.total - inv.taxable, pct: rate.pct, adjust: l.commission_adjust });
  const dd = new Date(l.completed_at || l.paid_at || l.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const bc = a ? a.byChannel : { company_manual: 0, company_portal: 0, mechanic: 0 };
  return { inv, rate, sp, a, job: { ref: bid(l), date: dd, place: rate.place, service: sp.base, gst: sp.gst, total: inv.total, pct: sp.pct, adjust: sp.adjust, adjustNote: l.commission_note || '', earnings: sp.earnings, company: sp.company, collected: a ? a.collected : 0, byChannel: bc, remitDue: a ? a.remitDue : 0, payoutDue: a ? a.payoutDue : 0 } };
}
/* ---------- Commission & Revenue Sharing: one section per booking for a mechanic OR a garage, kept after completion ---------- */
async function loadCommissions() {
  try { const rows = await adminRpc('admin_commission_list'); S.commission = new Map((rows || []).map((r) => [r.lead_id, r])); S.commissionReady = true; }
  catch (e) { S.commission = new Map(); S.commissionReady = false; }   // the database function is not installed yet: the card still works, from the live figures
}
// Who shares the money: the garage when the job went to a garage, else the mechanic.
function cmParty(l) {
  if (l.garage_id) return { kind: 'garage', id: l.garage_id, name: l.garage_name || 'the garage' };
  const m = S.mechanics.find((x) => x.id === l.mechanic_id);
  return m ? { kind: 'mechanic', id: m.id, name: m.name } : null;
}
// The split: the saved snapshot when there is one, otherwise worked out now from the same rule (admin/commission.js). Collections are always live from the ledger.
function cmFacts(l) {
  const party = cmParty(l); if (!party) return null;
  const snap = S.commission && S.commission.get(l.id), inv = (() => { try { return invoiceFor(l); } catch (e) { return null; } })();
  if (!snap && !inv) return null;
  let sp, rate, total;
  if (snap) { sp = { base: Number(snap.service_base), gst: Number(snap.gst), pct: Number(snap.pct), adjust: Number(snap.adjust), earnings: Number(snap.earnings), company: Number(snap.company) }; rate = { place: snap.place, source: snap.rate_source || 'job' }; total = Number(snap.total); }
  else {
    rate = effectiveRate({ lead: { ...l, job_place: party.kind === 'garage' ? 'garage' : l.job_place }, mechanic: S.mechanics.find((x) => x.id === l.mechanic_id) || null, settings: defaults() });
    sp = jobSplit({ service: inv.taxable, gst: inv.total - inv.taxable, pct: rate.pct, adjust: l.commission_adjust }); total = inv.total;
  }
  const entries = S.ledger.filter((e) => e.lead_id === l.id), ex = salesModel().accounts.find((x) => x.lead_id === l.id);
  const sum = (t) => entries.filter((e) => e.entry_type === t && !S.ledger.some((r) => r.entry_type === 'reversal' && r.reverses_id === e.id)).reduce((n, e) => n + (Number(e.amount) || 0), 0);
  const allocated = ex && ex.mechanicId ? { remit: ex.remitAllocated, payout: ex.payoutAllocated } : { remit: sum('remittance'), payout: sum('payout') };
  const acct = jobAccount({ invoice: { ...(inv || {}), lead_id: l.id, ref: bid(l), number: inv ? inv.number : '', issued_at: (inv && inv.issued_at) || l.completed_at || l.created_at, customer_name: l.name, total, taxable: sp.base, mechanic_id: party.id, mechanic_rate: sp.pct, commission_adjust: sp.adjust, commission_note: l.commission_note || '', job_place: rate.place }, entries, mechanic: { id: party.id, name: party.name, payout_rate: sp.pct }, allocated });
  return { party, sp, rate, total, acct, frozen: !!snap, snapshotRow: { lead_id: l.id, garage_id: party.kind === 'garage' ? party.id : null, mechanic_id: party.kind === 'mechanic' ? party.id : (l.mechanic_id || null), place: rate.place, service_base: sp.base, gst: sp.gst, total, pct: sp.pct, rate_source: rate.source, adjust: sp.adjust, adjust_note: l.commission_note || null, earnings: sp.earnings, company: sp.company } };
}
// Save one job's commission: the booking row first, then the saved split with who/why in the history. Other bookings and the default rate are never touched.
async function applyCommission(l, value, historyReason) {
  const had = S.commission && S.commission.get(l.id), changesPct = had && Number(had.pct) !== (value.commission_pct == null ? jobRate({ ...l, ...value }).pct : value.commission_pct);
  if ((had || l.status === 'completed') && (changesPct || (Number(l.commission_adjust) || 0) !== (value.commission_adjust || 0)) && String(historyReason || '').trim().length < 3) return toast('Say why the commission is changed (at least 3 letters).');
  const { error } = await sb.from('leads').update(value).eq('id', l.id);
  if (error) return toast('Could not save: ' + error.message);
  await audit('commission_edited', { ref: l.ref, ...value }); toast('Commission saved'); await Promise.all([loadLeads(), loadLedger()]);
  try { const l2 = S.leads.find((x) => x.id === l.id), keep = S.commission && S.commission.get(l.id); if (S.commissionReady && l2 && (keep || l2.status === 'completed' || (l2.paid_amount || 0) > 0)) { S.commission.delete(l.id); const f = cmFacts(l2); if (f) await adminRpc('admin_commission_set', { p_row: f.snapshotRow, p_reason: String(historyReason || '').trim() }); else if (keep) S.commission.set(l.id, keep); await loadCommissions(); } } catch (e) { console.error('commission snapshot', e); toast('Saved, but the commission history could not be written: ' + (e.message || e)); }
  openLead(l.id, true);
}
function commissionCard(l) {
  try { return commissionCardBody(l); } catch (e) { console.error('commissionCard', e); return '<div class="card" style="margin-top:12px"><h3>Commission &amp; Revenue Sharing</h3><p class="small muted" style="margin:0">Could not work out the split for this booking.</p></div>'; }
}
/** The commission and sharing details for a booking (the same lines as the Commission card), as WhatsApp text and as a printable page, for the mechanic or garage. */
function partnerStatement(l) {
  const f = cmFacts(l); if (!f) return null;
  const { party, sp, rate, total, acct: a } = f;
  const job = { ref: bid(l), date: new Date(l.completed_at || l.paid_at || l.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), place: rate.place, service: sp.base, gst: sp.gst, total, pct: sp.pct, adjust: sp.adjust, adjustNote: l.commission_note || '', earnings: sp.earnings, company: sp.company, collected: a.collected, byChannel: a.byChannel, remitDue: a.remitDue, payoutDue: a.payoutDue };
  const phone = party.kind === 'garage' ? l.garage_mobile : (S.mechanics.find((m) => m.id === party.id) || {}).phone;
  return { party, f, job, phone, text: payoutShareText({ mechanicName: party.name, job }) };
}
function statementPdf(l) {
  const st = partnerStatement(l); if (!st) return toast('Assign a mechanic or garage first');
  const { party, f, job } = st, { sp, rate, total, acct: a } = f, who = party.kind === 'garage' ? 'Garage' : 'Mechanic', earnPct = sp.base ? Math.round((sp.earnings / sp.base) * 100) : 0;
  const rows = [['Booking', job.ref], ['Date', job.date], ['Customer invoice total', rupee2(total)], ['Service amount (before GST)', rupee2(sp.base)], ['GST kept aside', rupee2(sp.gst || 0)], ['Commission percentage', (100 - earnPct) + '% for Mechanix Pro, ' + who.toLowerCase() + ' ' + earnPct + '%'],
    ['Mechanix Pro commission', rupee2(sp.company)], [party.name + ' earns', rupee2(sp.earnings)], ['Collected by Mechanix Pro', rupee2(a.byChannel.company_manual + a.byChannel.company_portal)], ['Collected by the ' + who.toLowerCase(), rupee2(a.byChannel.mechanic)],
    [who + ' must pay Mechanix Pro', rupee2(a.remitDue)], ['Mechanix Pro must pay the ' + who.toLowerCase(), rupee2(a.payoutDue)]];
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to get the PDF');
  w.document.write('<!doctype html><meta charset="utf-8"><title>Statement ' + esc(job.ref) + '</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:640px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:20px;margin:0}p{color:#555;margin:2px 0 18px}table{width:100%;border-collapse:collapse}td{padding:9px 6px;border-bottom:1px solid #ddd}td:last-child{text-align:right;font-weight:600}.f{margin-top:22px;font-size:12px;color:#666}</style><h1>Mechanix Pro: commission and sharing statement</h1><p>' + esc(party.name) + ' · ' + esc(who) + '</p><table>' + rows.map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v) + '</td></tr>').join('') + '</table><p class="f">Amounts in rupees. Commission is worked out on the service amount before GST. GST is not part of earnings or company share. Nova Ventures, Mechanix Pro.</p>');
  w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) { /* the page stays open to print by hand */ } }, 300);
}

function commissionCardBody(l) {
  const f = cmFacts(l);
  if (!f) return `<div class="card" style="margin-top:12px"><h3>Commission &amp; Revenue Sharing</h3><p class="small muted" style="margin:0">${cmParty(l) ? 'The split appears once the service is chosen and an invoice can be made.' : 'Assign a mechanic or a garage to see how the money is shared.'}</p></div>`;
  const { party, sp, rate, total, acct: a } = f, who = party.kind === 'garage' ? 'Garage' : 'Mechanic', row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const overdue = a.remitDue > 0.005 && Date.now() - new Date(a.issuedAt).getTime() > 7 * 864e5;
  const status = a.collected <= 0.005 ? ['Awaiting payment', 'p-info'] : a.remitDue > 0.005 || a.payoutDue > 0.005 ? (overdue ? ['Overdue remittance', 'lost'] : ['Pending', 'p-warn']) : ['Settled', 'p-ok'];
  const earnPct = sp.base ? Math.round((sp.earnings / sp.base) * 100) : 0;
  const basis = `${sp.pct}% of the service amount before GST${sp.adjust ? ` ${sp.adjust > 0 ? '+' : '−'} ${rupee2(Math.abs(sp.adjust))} adjustment` : ''} (${SRC[rate.source] || rate.source})`;
  const shareText = payoutShareText({ mechanicName: party.name, job: { ref: bid(l), date: new Date(l.completed_at || l.paid_at || l.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), place: rate.place, service: sp.base, gst: sp.gst, total, pct: sp.pct, adjust: sp.adjust, adjustNote: l.commission_note || '', earnings: sp.earnings, company: sp.company, collected: a.collected, byChannel: a.byChannel, remitDue: a.remitDue, payoutDue: a.payoutDue } });
  const ph = party.kind === 'mechanic' ? (S.mechanics.find((m) => m.id === party.id) || {}).phone : l.garage_mobile, shareHref = ph ? waLink(ph, shareText) : 'https://wa.me/?text=' + encodeURIComponent(shareText);
  return `<div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">Commission &amp; Revenue Sharing</h3><span class="pill ${status[1]}">${status[0]}</span></div>
    <div class="split-bar" role="img" aria-label="${who} ${earnPct} percent, Mechanix Pro ${100 - earnPct} percent" style="margin-top:10px"><span class="sb-mech" style="width:${earnPct}%">${earnPct >= 14 ? earnPct + '%' : ''}</span><span class="sb-co" style="width:${100 - earnPct}%">${100 - earnPct >= 14 ? (100 - earnPct) + '%' : ''}</span></div>
    <dl class="kv" style="margin-top:10px">${row('Customer invoice total', '<b>' + rupee2(total) + '</b>')}${row('Service amount (before GST)', rupee2(sp.base) + (sp.gst ? ` <span class="tiny muted">+ GST ${rupee2(sp.gst)} kept aside</span>` : ''))}
    ${row('Commission percentage', `<b>${100 - earnPct}%</b> <span class="tiny muted">for Mechanix Pro · ${who.toLowerCase()} ${earnPct}%</span>`)}${row('Calculation basis', esc(basis))}
    ${row('Mechanix Pro commission', '<b style="color:var(--navy,#14295A)">' + rupee2(sp.company) + '</b>')}${row(esc(party.name) + ' earns', '<b style="color:#B45309">' + rupee2(sp.earnings) + '</b>')}
    ${row('Collected by Mechanix Pro', rupee2(a.byChannel.company_manual + a.byChannel.company_portal) + (a.byChannel.company_portal ? ` <span class="tiny muted">(${rupee2(a.byChannel.company_portal)} online)</span>` : ''))}${row('Collected by the ' + who.toLowerCase(), rupee2(a.byChannel.mechanic))}
    ${row(who + ' must pay Mechanix Pro', a.remitDue > 0.005 ? '<b>' + rupee2(a.remitDue) + '</b>' : rupee2(0))}${row('Mechanix Pro must pay the ' + who.toLowerCase(), a.payoutDue > 0.005 ? '<b>' + rupee2(a.payoutDue) + '</b>' : rupee2(0))}
    ${row('Settlement status', `<span class="pill ${status[1]}">${status[0]}</span>${a.remitAllocated || a.payoutAllocated ? ` <span class="tiny muted">already settled: ${rupee2(a.remitAllocated)} sent to us, ${rupee2(a.payoutAllocated)} paid out</span>` : ''}`)}</dl>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${esc(shareHref)}">Share details on WhatsApp</a><button class="btn btn-ghost btn-sm" type="button" data-act="copyText" data-text="${esc(shareText)}">Copy details</button><button class="btn btn-ghost btn-sm" type="button" data-act="statementPdf" data-id="${l.id}">Download PDF</button>${(() => { const g = party.kind === 'garage', off = g ? Math.min(a.payoutDue, a.remitDue) : 0, net = Math.round((a.remitDue - off) * 100) / 100; return net >= 1 ? `<button class="btn btn-primary btn-sm" type="button" data-act="mechPayLink" data-amt="${net}" data-offset="${Math.round(off * 100) / 100}" data-id="${l.id}">Send payment link, ${rupee2(net)}${off > 0 ? ' (net)' : ''}</button>` : ''; })()}</div>
    ${['owner', 'admin'].includes(S.me?.role) ? `<details class="cm-edit" style="margin-top:12px"><summary class="btn btn-primary btn-sm" style="display:inline-block">Edit commission</summary>
      <div class="inline-form" style="margin-top:10px"><p class="tiny muted" style="margin:0 0 6px">This changes only this booking. The two percentages always add up to 100. Amounts are worked out on the service amount before GST.</p>
        <label class="label" for="cc-co">Mechanix Pro commission (%)</label><input id="cc-co" inputmode="numeric" maxlength="3" value="${100 - sp.pct}">
        <label class="label" for="cc-gp">${who} commission (%)</label><input id="cc-gp" inputmode="numeric" maxlength="3" value="${sp.pct}">
        <label class="label" for="cc-reason">Reason for the change (required)</label><input id="cc-reason" maxlength="200" placeholder="For example: agreed lower rate for this job">
        <div style="margin-top:8px"><button class="btn btn-primary btn-sm" type="button" data-act="saveCommissionCard">Save commission</button></div></div></details>` : ''}
    <details style="margin-top:10px"><summary class="small" data-act="ccHistory" style="cursor:pointer">Commission modification history</summary><div id="cc-hist" style="margin-top:6px"><p class="small muted">Open to load.</p></div></details>
    <p class="tiny muted" style="margin:8px 0 0">${f.frozen ? 'Commission figures are saved for this job and do not change when the standard rate changes. ' : 'Commission figures follow the current rate until the job is completed and saved. '}Collections are live from the payment ledger.${S.commissionReady === false ? ' (The saved-commission table is not installed yet.)' : ''}</p></div>`;
}
// Save the first snapshot for completed jobs that have none (never overwrites). Owner and admin only; runs quietly after the data loads.
async function syncCommissionSnapshots() {
  if (!S.commissionReady || !['owner', 'admin'].includes(S.me?.role)) return;
  const rows = [];
  for (const l of S.leads) { if (rows.length >= 300) break; if (!(l.status === 'completed' || (Number(l.paid_amount) || 0) > 0) || (S.commission && S.commission.has(l.id))) continue; try { const f = cmFacts(l); if (f) rows.push(f.snapshotRow); } catch (e) { /* skip this one */ } }
  if (!rows.length) return;
  try { await adminRpc('admin_commission_sync', { p_rows: rows }); await loadCommissions(); } catch (e) { console.error('commission sync', e); }
}
// A booked or finished booking: share its details with the mechanic or garage, and ask the customer to pay what is left with a payment link.
// These sit in the quick-action row at the top of the sheet, next to WhatsApp, Call and Invoice, so they are seen without scrolling.
function doneActions(l) {
  if (!BOOKED_STATUSES.includes(l.status)) return '';
  try {
    const b = bikeOf(l), bike = b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : '';
    const m = S.mechanics.find((x) => x.id === l.mechanic_id), pName = l.garage_id ? (l.garage_name || 'the garage') : (m ? m.name : ''), pPhone = l.garage_id ? l.garage_mobile : (m && m.phone);
    const a = salesModel().accounts.find((x) => x.lead_id === l.id), inv = a ? null : buildInvoice(withBike(l), S.services, { customer: S.customers.find((cu) => cu.id === l.customer_id), bike: b });
    const total = a ? a.total : inv.total, got = a ? a.collected : (Number(l.paid_amount) || 0), left = Math.max(0, a ? a.outstanding : total - got);
    const svc = [svcName(l.service_id), ...(l.addons || []).map((x) => svcName(x))].filter(Boolean).join(' + ');
    const url = pName && pPhone ? tellUrl(pPhone, partnerDetailsMessage({ name: pName, bookingId: l.booking_id, service: svc, bike, area: l.area, date: l.preferred_date, total, paid: got, left })) : null;
    const partner = url ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" data-share="partner" href="${esc(url)}">Share details with ${esc(String(pName).split(' ')[0])}</a>`
      : `<button class="btn btn-ghost btn-sm" type="button" data-act="needPartner">Share details with mechanic or garage</button>`;
    // Money to collect: when the mechanic or garage took the customer's money at the door, they owe the company its share, so the link goes to THEM. When the company must collect from the customer, the link goes to the customer.
    // For a garage the link is for the NET amount: what it owes minus what Mechanix Pro owes it on the same job (the difference is set off when it pays).
    const isGarage = !!(l.garage_id && !l.mechanic_id), setOff = isGarage && a ? Math.min(a.payoutDue, a.remitDue) : 0;
    const owes = a && l.status === 'completed' && a.remitDue > 0.005 && pName ? Math.round((a.remitDue - setOff) * 100) / 100 : 0;
    const collect = owes >= 1 ? `<button class="btn btn-primary btn-sm" type="button" data-act="mechPayLink" data-amt="${owes}" data-offset="${Math.round(setOff * 100) / 100}" data-id="${l.id}">Collect share from ${esc(String(pName).split(' ')[0])}, ${rupee2(owes)}</button>` : '';
    const ask = !owes && l.status === 'completed' && left > 0.5 ? `<button class="btn btn-primary btn-sm" type="button" data-act="askPay" data-left="${Math.ceil(left)}">Ask the customer to pay, ${rupee(Math.ceil(left))}</button>` : '';
    return partner + collect + ask;
  } catch (e) { console.error('doneActions', e); return ''; }
}
// Share the booking details or the payment link with the CUSTOMER on WhatsApp (wa.me, nothing is sent from here). Neither message carries a phone or street address.
function shareBtns(l) {
  const b = bikeOf(l), bike = b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : '';
  const details = tellUrl(l.phone, customerDetailsMessage({ name: l.name, bookingId: l.booking_id, service: [svcName(l.service_id), ...(l.addons || []).map((x) => svcName(x))].filter(Boolean).join(' + '), bike, area: l.area, date: l.preferred_date, slot: l.preferred_slot }));
  const pay = l.payment_link ? tellUrl(l.phone, customerPayLinkMessage({ name: l.name, bookingId: l.booking_id, amount: l.amount_due, url: l.payment_link })) : null;
  return (details ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" data-share="details" href="${esc(details)}">Share booking details on WhatsApp</a>` : '') + (pay ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" data-share="paylink" href="${esc(pay)}">Share payment link on WhatsApp</a>` : '');
}
const waLink = (phone, text) => 'https://wa.me/91' + String(phone || '').replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(text);
function payoutCard(l) {
  const m = S.mechanics.find((x) => x.id === l.mechanic_id); if (!m) return '';
  try { return payoutCardBody(l, m); } catch (e) { console.error('payoutCard', e); return '<div class="card" style="margin-top:12px"><h3>Payout for this job</h3><p class="small muted" style="margin:0">Could not work out the payout for this job. Open Money, then Mechanic ledgers.</p></div>'; }
}
function payoutCardBody(l, m) {
  const { inv, rate, sp, a, job } = jobFacts(l), place = PLACES[rate.place];
  const text = payoutShareText({ mechanicName: m.name, job }), owner = isOwner();
  const earnPct = sp.base ? Math.round((sp.earnings / sp.base) * 100) : 0;
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const money = a ? row('Customer paid', rupee2(a.collected)) + (a.byChannel.mechanic ? row('Collected by the mechanic', rupee2(a.byChannel.mechanic)) : '') + row(`${esc(m.name)} gets paid`, rupee2(a.payoutDue) + ' <span class="tiny muted">still to pay</span>') + (a.remitDue > 0.005 ? row('Mechanic must send us', '<b>' + rupee2(a.remitDue) + '</b>') : '') : row('Customer paid', rupee2(l.paid_amount || 0));
  const edit = owner ? `<details class="cm-edit" style="margin-top:12px"><summary class="btn btn-ghost btn-sm" style="display:inline-block">Edit commission</summary>
    <div class="inline-form" style="margin-top:10px">
      <label class="label" for="cm-place">Where was the job done?</label><select id="cm-place"><option value="doorstep"${rate.place === 'doorstep' ? ' selected' : ''}>Doorstep</option><option value="garage"${rate.place === 'garage' ? ' selected' : ''}>In garage</option></select>
      <label class="label" for="cm-pct">Mechanic's share of the service amount (%)</label>
      <div class="split-inputs"><span class="split-num"><input id="cm-pct" inputmode="numeric" maxlength="3" value="${l.commission_pct == null ? '' : esc(l.commission_pct)}" placeholder="${rate.pct}"><b>%</b></span><span style="display:flex;gap:6px;flex-wrap:wrap">${[30, 40, 50].map((p) => `<button class="btn btn-ghost btn-sm" type="button" data-act="cmPreset" data-pct="${p}">${p}%</button>`).join('')}<button class="btn btn-ghost btn-sm" type="button" data-act="cmPreset" data-pct="">Usual rate</button></span></div>
      <p class="tiny muted" style="margin:4px 0 0">Empty means ${rate.source === 'job' ? 'the usual rate' : SRC[rate.source]} (${rate.pct}%).</p>
      <label class="label" for="cm-adj">Commission adjustment in rupees (plus or minus)</label><input id="cm-adj" inputmode="decimal" maxlength="9" value="${l.commission_adjust ? esc(l.commission_adjust) : ''}" placeholder="0, for example 50 or -100">
      <label class="label" for="cm-reason">Reason for the adjustment</label><input id="cm-reason" maxlength="200" value="${esc(l.commission_note || '')}" placeholder="For example: extra trip, parts returned">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary btn-sm" type="button" data-act="saveCommission">Save commission</button></div></div></details>` : '';
  return `<div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">Payout for this job</h3><span class="pill ${rate.place === 'garage' ? 'p-info' : 'p-ok'}">${place}</span></div>
    <div class="split-bar" role="img" aria-label="Mechanic ${earnPct} percent, company ${100 - earnPct} percent" style="margin-top:10px"><span class="sb-mech" style="width:${earnPct}%">${earnPct >= 14 ? earnPct + '%' : ''}</span><span class="sb-co" style="width:${100 - earnPct}%">${100 - earnPct >= 14 ? (100 - earnPct) + '%' : ''}</span></div>
    <dl class="kv" style="margin-top:10px">${row('Service amount (before GST)', rupee2(sp.base))}${sp.gst ? row('GST, kept aside', rupee2(sp.gst)) : row('GST', 'None on this invoice')}${row('Invoice total', rupee2(inv.total))}${row(esc(m.name) + "'s share", sp.pct + '% <span class="tiny muted">(' + SRC[rate.source] + ')</span> = ' + rupee2(sp.byPct))}${sp.adjust ? row('Adjustment', (sp.adjust > 0 ? '+' : '−') + rupee2(Math.abs(sp.adjust)) + (l.commission_note ? ' <span class="tiny muted">' + esc(l.commission_note) + '</span>' : '')) : ''}${row(esc(m.name) + ' earns', '<b>' + rupee2(sp.earnings) + '</b>')}${row('Mechanix Pro keeps', '<b>' + rupee2(sp.company) + '</b>')}${money}</dl>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${m.phone ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${esc(waLink(m.phone, text))}">Share payout on WhatsApp</a><button class="btn btn-wa btn-sm" type="button" data-act="mechPayLink" data-amt="${a && a.remitDue > 0.005 ? a.remitDue : 0}" data-id="${l.id}">${a && a.remitDue > 0.005 ? 'Send job details and payment link' : 'Send job details'}</button>` : '<span class="tiny muted">Add the mechanic\'s mobile number to share on WhatsApp.</span>'}<button class="btn btn-ghost btn-sm" type="button" data-act="copyText" data-text="${esc(text)}">Copy message</button></div>${edit}</div>`;
}

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
function serviceEditCard(l) {
  const bike = S.bikes.find((b) => b.id === l.bike_id);
  const pkgs = S.services.filter((x) => x.kind === 'service' && !/(250|500)$/.test(x.id)), adds = S.services.filter((x) => x.kind === 'addon');
  const slot = (v, t) => `<option value="${v}"${l.preferred_slot === v ? ' selected' : ''}>${t}</option>`;
  return `<details class="card" style="margin-top:12px" id="esCard"><summary style="cursor:pointer;font:600 17px var(--f-display)">Service, visit time and address</summary>
    <p class="tiny muted" style="margin:8px 0 6px">Change the package, add-ons, visit time or place. The estimate is worked out again from the live prices. Press Save changes at the bottom to keep your edits.</p>
    <label class="label" for="es-service">Service</label><select id="es-service"><option value="">Not chosen yet</option>${pkgs.map((x) => `<option value="${x.id}"${x.id === l.service_id ? ' selected' : ''}>${esc(x.name)} (${rupee(x.price)})</option>`).join('')}</select>
    <fieldset style="border:0;padding:0;margin:10px 0 0"><legend class="label">Add-ons</legend>${adds.map((x) => `<label class="check"><input type="checkbox" data-es-addon="${x.id}"${(l.addons || []).includes(x.id) ? ' checked' : ''}><span>${esc(x.name)} (${x.price ? rupee(x.price) : 'free'})</span></label>`).join('')}</fieldset>
    ${engineField('es', bike, !!bike)}
    <label class="label" for="es-date">Visit day</label><input id="es-date" type="date" value="${esc(l.preferred_date || '')}">
    <label class="label" for="es-slot">Time slot</label><select id="es-slot"><option value="">No slot</option>${slot('morning', 'Morning (9 to 12)')}${slot('afternoon', 'Afternoon (12 to 4)')}${slot('evening', 'Evening (4 to 8)')}${slot('asap', 'As soon as possible')}</select>
    <label class="label" for="es-time">Exact time <span class="muted" style="font-weight:400">(optional)</span></label><input id="es-time" maxlength="30" value="${esc(l.preferred_time || '')}" placeholder="For example: 5:30 PM">
    <label class="label" for="es-area">Area</label><input id="es-area" maxlength="40" value="${esc(l.area || '')}">
    <label class="label" for="es-pin">PIN code</label><input id="es-pin" inputmode="numeric" maxlength="6" value="${esc(l.pincode || '')}">
    <label class="label" for="es-address">Address</label><textarea id="es-address" rows="2" maxlength="200">${esc(l.address || '')}</textarea>
    <label class="label" for="es-note">What is wrong or what the customer asked for</label><textarea id="es-note" rows="2" maxlength="500">${esc(l.note || '')}</textarea>
    <p class="small" style="margin:12px 0 0"><b>New estimate: <span id="es-est">${l.est_total != null ? rupee(l.est_total) : 'not set'}</span></b></p>
    ${l.invoice_override ? '<p class="tiny muted" style="margin:6px 0 0">The invoice was edited by hand, so it will not change. Open Invoice to update it.</p>' : ''}
  </details>`;
}
// The customer on this booking: edit their details, or move the booking to a different customer.
// Customer and vehicle details, editable on every booking (also on bookings that came in by phone or WhatsApp with no customer record yet).
// Saved with "Save changes". Also: tell the customer the vehicle was picked up, and share the confirmation or pickup message on WhatsApp.
async function saveCustomerVehicle(l, upd) {
  const v = (id) => { const e = $('#' + id); return e ? e.value.trim() : null; }, changed = (id) => { const e = $('#' + id); return e && e.value.trim() !== (e.dataset.init || ''); };
  const ids = ['cv-name', 'cv-email', 'cv-brand', 'cv-model', 'cv-reg']; if (!ids.some(changed)) return true;
  const name = v('cv-name'), email = v('cv-email').toLowerCase(), brand = v('cv-brand'), model = v('cv-model'), reg = v('cv-reg').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { toast('Check the customer email'); return false; }
  if (!name || name.length < 2) { toast('Enter the customer name'); return false; }
  let c = S.customers.find((x) => x.id === l.customer_id) || S.customers.find((x) => x.phone === l.phone) || null;
  if (!c) {
    const { data, error } = await sb.from('customers').insert({ phone: l.phone, name, email: email || null }).select('*').single();
    if (error) { toast('Could not save the customer: ' + error.message); return false; }
    c = data; S.customers.unshift(c);
  } else if (changed('cv-name') || changed('cv-email')) {
    const { error } = await sb.from('customers').update({ name, email: email || null }).eq('id', c.id);
    if (error) { toast('Could not save the customer: ' + error.message); return false; }
  }
  if (l.customer_id !== c.id) upd.customer_id = c.id;
  if (changed('cv-name')) upd.name = name;
  if (changed('cv-email')) upd.email = email || null;
  if (changed('cv-reg')) upd.reg_no = reg || null;
  if (changed('cv-brand') || changed('cv-model') || changed('cv-reg')) {
    const bikeUpd = { brand: brand || null, model: model || null, reg_no: reg || null };
    if (l.bike_id) { const { error } = await sb.from('bikes').update(bikeUpd).eq('id', l.bike_id); if (error) { toast('Could not save the vehicle: ' + error.message); return false; } }
    else if (brand || model || reg) {
      const { data, error } = await sb.from('bikes').insert({ customer_id: c.id, ...bikeUpd }).select('id').single();
      if (error) { toast('Could not save the vehicle: ' + error.message); return false; }
      upd.bike_id = data.id;
    }
  }
  return true;
}
function bikeLabel(b) { return b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : ''; }
function customerVehicleCard(l) {
  const c = S.customers.find((x) => x.id === l.customer_id) || S.customers.find((x) => x.phone === l.phone) || null;
  const b = S.bikes.find((x) => x.id === l.bike_id) || null;
  const name = (c && c.name) || l.name || '', bike = bikeLabel(b) || 'vehicle', reg = (b && b.reg_no) || l.reg_no || '';
  const when = [l.preferred_date, l.preferred_slot].filter(Boolean).join(' ');
  const confirmText = `Hi ${name.split(' ')[0] || ''}, your Mechanix Pro ${bkg(l)} is confirmed${when ? ' for ' + when : ''}. ${bike !== 'vehicle' ? 'Vehicle: ' + bike + (reg ? ' (' + reg + ')' : '') + '. ' : ''}Any extra work is shown to you first and done only after your approval. Reply here for any help.`;
  const pickText = `Hi ${name.split(' ')[0] || ''}, your ${bike}${reg ? ' (' + reg + ')' : ''} has been picked up by the Mechanix Pro team for service (${bkg(l)}). We will update you and share the quote for any extra work before we start it.`;
  const wa = (t) => 'https://wa.me/91' + encodeURIComponent(l.phone) + '?text=' + encodeURIComponent(t);
  return `<div class="card" style="margin-top:12px"><h3>Customer and vehicle</h3>
    <label class="label" for="cv-name">Customer name</label><input id="cv-name" maxlength="60" value="${esc(name)}" data-init="${esc(name)}">
    <label class="label" for="cv-email">Customer email <span class="muted" style="font-weight:400">(confirmation and pickup emails go here)</span></label><input id="cv-email" type="email" inputmode="email" autocomplete="off" maxlength="254" placeholder="name@example.com" value="${esc((c && c.email) || '')}" data-init="${esc((c && c.email) || '')}">
    <div style="display:flex;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:140px"><label class="label" for="cv-brand">Vehicle brand</label><input id="cv-brand" maxlength="40" placeholder="Honda" value="${esc((b && b.brand) || '')}" data-init="${esc((b && b.brand) || '')}"></div>
      <div style="flex:1;min-width:140px"><label class="label" for="cv-model">Vehicle model</label><input id="cv-model" maxlength="60" placeholder="Activa 6G" value="${esc((b && b.model) || '')}" data-init="${esc((b && b.model) || '')}"></div>
      <div style="flex:1;min-width:140px"><label class="label" for="cv-reg">Registration number</label><input id="cv-reg" maxlength="16" placeholder="KA01AB1234" value="${esc(reg)}" data-init="${esc(reg)}"></div></div>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-ghost btn-sm" type="button" data-act="pickedUp">Vehicle picked up: email customer</button>
      <a class="btn btn-wa btn-sm" href="${wa(confirmText)}" target="_blank" rel="noopener">Share confirmation on WhatsApp</a><a class="btn btn-wa btn-sm" href="${wa(pickText)}" target="_blank" rel="noopener">Share pickup on WhatsApp</a></div>
    <p class="tiny muted" style="margin:8px 0 0">Setting the status to Scheduled emails the customer a booking confirmation automatically when an email is saved.</p></div>`;
}
function customerCard(l) {
  const c = S.customers.find((x) => x.id === l.customer_id) || S.customers.find((x) => x.phone === l.phone) || null;
  return `<div class="card" style="margin-top:12px"><h3>Customer</h3><p style="margin:0">${esc(c ? c.name : l.name)} · +91 ${esc(c ? c.phone : l.phone)}${c && c.email ? ' · ' + esc(c.email) : ''}</p>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${c ? `<button class="btn btn-ghost btn-sm" type="button" data-act="editCustomerFromBooking" data-id="${c.id}">Edit customer details</button>` : ''}<button class="btn btn-ghost btn-sm" type="button" data-act="showMoveBooking">Change customer</button></div>
    <div id="moveBox" hidden style="margin-top:10px"><label class="label" for="cc-q">Move this booking to another customer</label><input id="cc-q" type="search" placeholder="Search name or phone" autocomplete="off"><div id="cc-res" style="margin-top:8px"></div></div></div>`;
}
// Saved copies of this booking's invoice. The owner can delete them (they are hidden, not erased) and restore them.
function invoiceCard(l) {
  const mine = S.invoicesAll.filter((r) => r.lead_id === l.id).sort((a, b) => b.revision - a.revision);
  const live = mine.filter((r) => !r.voided_at);
  let made = null;
  if (!mine.length) { try { const inv = buildInvoice(withBike(l), S.services, { customer: S.customers.find((c) => c.id === l.customer_id) || null }); if (inv.lines.length) made = inv; } catch (e) { made = null; } }
  if (!mine.length && !made) return '';
  const row = (r) => `<tr${r.voided_at ? ' style="opacity:.6"' : ''}>${isOwner() ? `<td><input type="checkbox" data-icsel="${r.id}" aria-label="Select ${esc(r.number)}"${S.icsel.has(r.id) ? ' checked' : ''}></td>` : ''}<td><b>${esc(r.number)}</b>${r.voided_at ? ' <span class="pill p-bad">Deleted</span>' : ''}</td><td>${esc(when(r.issued_at))}</td><td class="num">${rupee2(r.total)}</td><td class="tiny muted">${docKey(r) !== 'A' ? '<b>Extra work</b> · ' : ''}${r.has_gst ? 'GST ' + r.gst_rate + '%' : 'No GST'}${r.voided_at && r.void_reason ? ' · ' + esc(r.void_reason) : ''}${docKey(r) !== 'A' && !r.voided_at ? ` <button class="btn btn-ghost btn-sm" type="button" data-act="openExtra" data-id="${r.id}">Open</button>` : ''}</td></tr>`;
  const table = mine.length ? `<div class="scroll"><table style="min-width:420px"><thead><tr>${isOwner() ? '<th></th>' : ''}<th>Number</th><th>Saved</th><th class="num">Total</th><th></th></tr></thead><tbody>${mine.map(row).join('')}</tbody></table></div>` : `<p class="small" style="margin:0"><b>${esc(S.invNo[l.id] || 'Number given when issued')}</b> · ${rupee2(made.total)} <span class="muted">· made from the booking, saved when printed or emailed</span></p>`;
  return `<div class="card" style="margin-top:12px"><h3>Invoice</h3>${table}
    ${isOwner() ? `<div class="row-btns" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">${mine.length ? `<button class="btn btn-ghost btn-sm" type="button" data-act="icselAll">Select all</button><button class="btn btn-primary btn-sm" type="button" data-act="icselDelete"${[...S.icsel].some((id) => live.some((r) => r.id === id)) ? '' : ' disabled'}>Delete selected</button><button class="btn btn-ghost btn-sm" type="button" data-act="icselRestore"${[...S.icsel].some((id) => mine.some((r) => r.id === id && r.voided_at)) ? '' : ' disabled'}>Restore selected</button>` : ''}${live.length || made ? '<button class="btn btn-ghost btn-sm" type="button" data-act="voidInvoice">Delete the whole invoice</button>' : '<button class="btn btn-ghost btn-sm" type="button" data-act="restoreInvoice">Restore invoice</button>'}</div><p class="tiny muted" style="margin:8px 0 0">Deleting hides the invoice from the register and the sales figures. The booking and its payments stay. You can restore it.</p>` : '<p class="tiny muted" style="margin:8px 0 0">Only the owner can delete an invoice.</p>'}</div>`;
}
// Where the booking came from, and a way to link it to a Google ad click with the Ref code from the customer's WhatsApp message.
function adCard(l) {
  const u = l.utm || {}, linked = !!(u.gclid || u.utm_campaign || (u.utm_source && u.utm_source !== 'direct'));
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  return `<div class="card" style="margin-top:12px"><h3>Where it came from</h3><dl class="kv">${row('Source', esc(l.source || '—'))}${linked ? row('Campaign', esc(u.utm_campaign || u.utm_source || 'Ad click')) + (u.utm_term ? row('Search', esc(u.utm_term)) : '') + row('Google click ID', u.gclid ? '<span class="pill p-ok">Saved</span>' : '<span class="pill p-mute">None</span>') : row('Ad', 'Not linked to an ad click')}</dl>
    ${u.gclid ? '' : `<div class="inline-form" style="margin-top:8px"><label class="label" for="ad-ref">Ref code from the customer's WhatsApp message</label><input id="ad-ref" maxlength="5" autocapitalize="characters" placeholder="K7P2M" autocomplete="off"><button class="btn btn-ghost btn-sm" type="button" data-act="linkAdRef" style="margin-top:8px">Link to the ad click</button></div>`}</div>`;
}
// How this booking was paid: who collected each rupee (company manual, online, mechanic), what is still owed, and every payment.
// Top of a booking: the vehicle, what the invoice comes to, what the customer has paid, and what is left.

// New booking head (Stage 1 of the redesign). On by default; open the Admin with ?ui=2 to turn it on again, ?ui=1 to turn it off for this browser.
const newUi = () => { try { const q = new URLSearchParams(location.search).get('ui'); if (q === '2') localStorage.removeItem('mx_ui2'); else if (q === '1') localStorage.setItem('mx_ui2', '0'); return localStorage.getItem('mx_ui2') !== '0'; } catch (e) { return true; } };
function headNew(l) {
  try {
    const f = S.flow && S.flowFor === l.id ? S.flow : null, c = f && f.conf, ap = f && f.est && f.est.approval;
    const b = bikeOf(l), a = salesModel().accounts.find((x) => x.lead_id === l.id);
    const inv = a ? null : buildInvoice(withBike(l), S.services, { customer: S.customers.find((cu) => cu.id === l.customer_id), bike: b });
    const total = a ? a.total : inv.total, paid = a ? a.collected : (l.paid_amount || 0), m = moneyTriple({ total: total || null, paid });
    const steps = progressSteps({ confirmed: flowPaid(l), assigned: isAssigned(l), stage: c && c.stage, quoteStatus: ap && ap.status, completed: l.status === 'completed', balance: m.balance, hasInvoice: hasLiveInvoice(l.id), closed: ['lost', 'junk', 'cancelled'].includes(l.status) });
    return `<div class="head-new">${progressHtml(steps)}${moneyHtml(m)}${codeCardHtml(c && c.door, { actions: flowPaid(l) && !['lost', 'junk', 'cancelled'].includes(l.status) })}</div>`;
  } catch (e) { return ''; }
}
function summaryStrip(l) {
  try {
    const b = bikeOf(l), a = salesModel().accounts.find((x) => x.lead_id === l.id);
    const inv = a ? null : buildInvoice(withBike(l), S.services, { customer: S.customers.find((c) => c.id === l.customer_id), bike: b });
    const total = a ? a.total : inv.total, paid = a ? a.collected : (l.paid_amount || 0), left = a ? a.outstanding : Math.max(0, total - paid);
    const reg = b && b.reg_no ? String(b.reg_no).toUpperCase() : '', label = b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : '';
    return `<div class="sum-strip"><div class="sum-veh"><span>Vehicle</span><b>${reg ? esc(reg) : '<em>Add the vehicle number</em>'}</b>${label ? `<small>${esc(label)}</small>` : ''}</div>
      <div><span>Total</span><b>${total ? rupee2(total) : '—'}</b></div><div><span>Customer paid</span><b>${rupee2(paid)}</b></div><div class="${left > 0.005 ? 'due' : 'ok'}"><span>Balance</span><b>${total ? rupee2(left) : '—'}</b></div></div>`;
  } catch (e) { return ''; }
}
function moneyCard(l) {
  try { return moneyCardBody(l); } catch (e) { console.error('moneyCard', e); return `<div class="card" style="margin-top:12px"><h3>Payments and who collected them</h3><p class="small muted" style="margin:0">Could not load the payment summary (${esc(e && e.message)}). Open Money to see this booking.</p><div class="row-btns" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-act="openMoney" data-id="${l.id}">Open money sheet</button></div></div>`; }
}
function moneyCardBody(l) {
  const a = salesModel().accounts.find((x) => x.lead_id === l.id), entries = S.ledger.filter((e) => e.lead_id === l.id).sort((x, y) => new Date(y.created_at) - new Date(x.created_at));
  const head = '<h3>Payments and who collected them</h3>';
  const btn = `<div class="row-btns" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-act="openMoney" data-id="${l.id}">Open money sheet to record or refund</button></div>`;
  if (!a) return `<div class="card" style="margin-top:12px">${head}<p class="small muted" style="margin:0">${entries.length ? 'Payments are listed below. The invoice figures appear once the service is chosen.' : 'No payment recorded yet. Record one below with Mark paid, or in the money sheet.'}</p>${entries.length ? entryRows(entries, true) : ''}${btn}</div>`;
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  return `<div class="card" style="margin-top:12px">${head}<p style="margin:0 0 6px">${a.statusLabels.map(statusPill).join(' ')}</p>
    <dl class="kv">${row('Invoice total', '<b>' + rupee2(a.total) + '</b>')}${row('Collected by the company, manual', rupee2(a.byChannel.company_manual))}${row('Collected online', rupee2(a.byChannel.company_portal))}${row('Collected by the ' + (a.partnerKind === 'garage' ? 'garage' : 'mechanic'), rupee2(a.byChannel.mechanic))}${row('Customer still owes', '<b>' + rupee2(a.outstanding) + '</b>')}${a.mechanicId ? row('Mechanic must pay the company', rupee2(a.remitDue)) + row('Company must pay the mechanic', rupee2(a.payoutDue)) : ''}</dl>
    ${l.mechanic_id && !(a.remitDue > 0.005) ? `<div class="remit-box"><b>Mechanic</b><span class="tiny muted">Send ${esc(S.mechanics.find((m) => m.id === l.mechanic_id)?.name || 'the mechanic')} the job details on WhatsApp.</span><button class="btn btn-wa btn-sm" type="button" data-act="mechPayLink" data-amt="0" data-id="${l.id}">Send job details to the mechanic</button></div>` : ''}
    ${a.remitDue > 0.005 && l.mechanic_id ? `<div class="remit-box"><b>${esc(S.mechanics.find((m) => m.id === l.mechanic_id)?.name || 'The mechanic')} owes the company ${rupee2(a.remitDue)}</b><span class="tiny muted">Collected at the door. Send a payment link on WhatsApp for the company share only. When it is paid it is recorded here automatically.</span><button class="btn btn-wa btn-sm" type="button" data-act="mechPayLink" data-amt="${a.remitDue}" data-id="${l.id}">Send payment link to the mechanic</button></div>` : ''}
    ${l.status === 'completed' && a.outstanding <= 0.005 && a.collected > 0.005 ? `<div class="remit-box"><b>Fully paid. Warranty card ready to issue.</b><span class="tiny muted">Choose the number of days and what the warranty covers, then send the card (vehicle, dates, cover, terms and a QR code) on WhatsApp.</span><button class="btn btn-wa btn-sm" type="button" data-act="warrantyCard" data-id="${l.id}">Issue warranty card</button></div>` : ''}
    ${entryRows(entries, true)}${btn}</div>`;
}
// The paid-confirmation card (payment link, call script, dispatch, quote, Resend) is the same code as in Crew: admin/flow-core.js. Every admin passes its checks.
// The partner-garage desk (Garage app tab, Send to a partner garage on a booking) is the same code as in Crew: admin/garage-desk.js. Owner only here, and only the owner enters settlement amounts.
const adminRpc = async (n, a) => { const { data, error } = await sb.rpc(n, a); if (error) throw error; return data; };
const garageDesk = createGarageDesk({ rpc: adminRpc, toast, can: () => ['owner', 'admin'].includes(S.me?.role), canSettle: () => isOwner(), sendQuote: (id) => flow.sendQuote(id), dialog: (o) => flow.dialog(o), editEstimate: async (e) => { const fd = await flow.load(e.lead_id); await flow.actions.quote(leadOf(e.lead_id) || { id: e.lead_id, booking_id: e.booking_id }, fd, { dataset: { est: e.id } }); }, openLead: (id) => { S.tab = 'leads'; render(); openLead(id); },
  reload: async () => { await loadLeads(); render(); if (S.open) openLead(S.open, true); } });
// The Mechanic app card (on a mechanic's sheet) is the same code as in Crew: admin/mechanic-desk.js. Owner only here.
// Conversion screen (funnel): admin/funnel.js, counts come from the crm_funnel database function.
const targetsPanel = createTargetsPanel({ rpc: (n, a) => adminRpc(n, a), canSet: () => isOwner(), toast });
const importPanel = createImportPanel({ rpc: (n, a) => adminRpc(n, a), canImport: () => isOwner(), phones: () => phoneSet(S.leads, S.customers), dialog: (o) => flow.dialog(o), toast });
const dupesPanel = createDupesPanel({ rpc: (n, a) => adminRpc(n, a), toast });
function bindDupes() { const d = $('#dpDet'); if (d) d.addEventListener('toggle', () => { if (d.open && !d.dataset.on) { d.dataset.on = '1'; dupesPanel.mount($('#dpRoot')); } }); }
const speedPanel = createSpeedPanel({ rpc: (n, a) => adminRpc(n, a), getLeads: () => S.leads });
const funnelDesk = createFunnelDesk({ rpc: adminRpc, openLead: (id) => { S.tab = "leads"; render(); openLead(id); }, download: (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } });
const routing = createRouting({ rpc: adminRpc, onReady: () => { if (S.tab === "board") render(); } });   // owner, Next step and late chip on the Today board
const conversion = () => `<div class="view-head"><h2>Conversion</h2><p class="muted">Lead to quote to booking to visit to invoice. Counts and median times, by period, source, campaign, Crew member and vehicle.</p></div><div id="fnRoot"></div>`;
const mechanicDesk = createMechanicDesk({ rpc: adminRpc, toast, can: () => isOwner(), dialog: (o) => flow.dialog(o) });
// A booking opened from a garage's history: found by the lead id or by the booking ID itself (even an older or cancelled one that is not in the loaded list), shown over the Garages page, with a Back button that reopens the history.
async function openBookingFromHistory({ ref, leadId, back }) {
  try {
    let l = leadId ? leadOf(leadId) : (S.leads.find((x) => (x.booking_id || x.ref) === ref) || (S.junkLeads || []).find((x) => (x.booking_id || x.ref) === ref));
    if (!l) {
      const q = sb.from('leads').select('*').is('deleted_at', null);
      const { data, error } = await (leadId ? q.eq('id', leadId) : q.or(`booking_id.eq.${ref},ref.eq.${ref}`)).limit(1);
      if (error || !data || !data.length) return toast('Could not find booking ' + ref + '. It may have been deleted.', true);
      l = data[0]; applyQuote(l); S.leads.push(l);
    }
    S.backTo = back || null;
    await openLead(l.id);
    const panel = $('#sheetPanel');
    if (panel && back) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.id = 'sheetBack'; b.textContent = '← Back to garage history'; b.addEventListener('click', () => closeSheet()); panel.prepend(b); }
  } catch (e) { toast('Could not open the booking: ' + ((e && e.message) || e), true); }
}
let smMemo = null, smAt = 0;
const smNow = () => { if (!smMemo || Date.now() - smAt > 400) { smMemo = salesModel(); smAt = Date.now(); } return smMemo; };   // one pass for a whole list of garages
function garageInfo(g) {   // the figures a mechanic row shows, for a garage: jobs, earnings, the split and what is owed
  const acct = smNow().mechAccts.find((a) => a.mechanic.id === g.id), jobs = S.leads.filter((l) => (l.garage_id === g.id && !l.mechanic_id) || mergedGarageId(l.mechanic_id) === g.id), full = (S.garageList || []).find((x) => x.id === g.id) || g;
  const custom = Number(full.payout_rate) > 0, rate = custom ? Number(full.payout_rate) : Math.round(Number(S.settings.garage_pct) || 30);
  return { open: jobs.filter((l) => ['paid', 'scheduled'].includes(l.status)).length, done: jobs.filter((l) => l.status === 'completed').length, rate, custom, earned: acct ? acct.earnings : 0, owes: acct ? acct.remitRemaining : 0, weowe: acct ? acct.payoutRemaining : 0 };
}
// The mechanics shown in the Partners list, with the same figures a garage row shows. A mechanic who became a garage is that garage, so is left out here.
function partnerMechanics() {
  const led = new Map(smNow().mechAccts.map((a) => [a.mechanic.id, a]));
  return mechanicStats(S.mechanics, S.leads, { basis: basis() }).filter((m) => !mergedGarageId(m.id)).map((m) => { const a = led.get(m.id) || {}; return { id: m.id, name: m.name, phone: (S.mechanics.find((x) => x.id === m.id) || {}).phone || '', city: m.city, years: m.years, certified: m.certified, active: m.active, rate: m.rate, open: m.open, completed: m.completed, earned: a.earnings || 0, owes: a.remitRemaining || 0, weowe: a.payoutRemaining || 0 }; });
}
const garagesView = createGaragesView({ rpc: adminRpc, invoke: (name, body) => sb.functions.invoke(name, { body }), dialog: (o) => flow.dialog(o), toast, openBooking: openBookingFromHistory, mechanics: partnerMechanics, openMechanic: (id) => openMechanic(id), newMechanic: () => openMechanic('new'), extra: garageInfo, standardRate: () => Math.round(Number(S.settings.garage_pct) || 30), refresh: async () => { await loadGarageState(); }, openLedger: (id) => { S.tab = 'mechledger'; S.mlOpen = id; syncNav(); render(); } });
const kycView = createKycView({ rpc: adminRpc, invoke: async (fn, body) => { const { data, error } = await sb.functions.invoke(fn, { body }); if (error) { let m = null; try { m = (await error.context.json()).error; } catch (x) { /* no body */ } throw new Error(m || error.message); } if (data && data.error) throw new Error(data.error); return data; }, dialog: (o) => flow.dialog(o), toast });
const flow = createFlow({
  quoteDoc: createQuoteDoc({ rpc: adminRpc, toast, loadCompany }),
  garageDesk,
  rpc: adminRpc,
  invoke: async (fn, body) => { const { data, error } = await sb.functions.invoke(fn, { body }); if (error) { let m = null; try { m = (await error.context.json()).error; } catch (x) { /* no body */ } throw new Error(m || error.message); } return data; },
  adminView: true, me: () => S.me,
  recordRefund: async ({ lead_id, amount, reference, reason }) => { const l = leadOf(lead_id), a = l && salesModel().accounts.find((x) => x.lead_id === lead_id); if (!l || !a) throw new Error('The money record for this booking could not be found. Open the Money sheet.'); const r = buildEntry('refund', { amount, by: 'company_manual', method: 'Manual', reference, on: todayIST(), reason, note: '' }, { today: todayIST(), lead: l, collectedBy: a.byChannel, outstanding: a.outstanding }); if (!r.ok) throw new Error(r.error); const { error } = await sb.from('ledger_entries').insert({ ...r.entry, created_by: S.me.user_id }); if (error) throw new Error('Could not save: ' + error.message); await audit('ledger_' + r.entry.entry_type, { ref: l.ref, amount: r.entry.amount, by: r.entry.collected_by }); await Promise.all([loadLedger(), loadLeads()]); },
  afterDelivery: async (id, stage) => { await loadLeads(); if (stage === 'done') await autoInvoiceFor(id); },
  timelineFallback: async (id) => { const d = await adminRpc('crm_lead', { p_id: id }); return (d && d.activities) || []; },
  toast, can: () => true, paymentFn: 'payment-link', openRefund: (id) => openRefundSheet(id), refundNow: async () => { await loadLeads(); render(); if (S.open) openLead(S.open, true); }, canOverrideRefund: () => true,
  reload: async () => { await loadLeads(); if (S.tab === 'dispatch') loadDispatch(); else render(); if (S.open) openLead(S.open, true); },
  openLead: (id) => { S.tab = 'leads'; render(); openLead(id); },
  photoUrl: async (path) => { const { data, error } = await sb.storage.from('booking-updates').createSignedUrl(path, 600); if (error) throw error; return data.signedUrl; },   // customer photos: private bucket, 10-minute links
  mechanics: async () => { const { data } = await sb.from('mechanics').select('id,name,area').eq('active', true).in('onboarding_status', ['live', 'pilot']).order('name'); return data || []; },
});
// Wire the shared flow card to the page. This must come after `const flow` above: calling it earlier is a temporal-dead-zone error that stops the whole module.
flow.bind($('#sheetPanel'), () => leadOf(S.open), () => S.flow);
flow.bindDispatch($('#view'), () => S.dispatchRows || [], () => S.dispatchTell || {}, () => { const w = document.getElementById('dpWrap'); if (w) w.innerHTML = flow.dispatchHtml(S.dispatchRows, S.dispatchSeen || {}, S.dispatchTell); });
flow.bindIssues($('#view'), () => loadCustIssues());
// Split view: on a wide screen the open booking is docked at the right and the list stays usable beside it. The open row is marked.
const markOpen = () => document.querySelectorAll('#view [data-lead]').forEach((r) => r.classList.toggle('is-open', !!S.open && r.dataset.lead === S.open));
async function openLead(id, silent) { await openLeadBase(id, silent); markOpen(); await paintFlow(id); }
new MutationObserver(() => { const sh = document.getElementById('sheet'); document.body.classList.toggle('split-open', !!sh && !sh.hidden); markOpen(); }).observe(document.getElementById('sheet'), { attributes: true, attributeFilter: ['hidden'] });
// The Status list shows the state the database reports (crm_booking_state). Before that answers, it shows the stored status.
function paintStatus(id) {
  const sel = $('#ls'), l = leadOf(id); if (!sel || !l) return;
  const cur = (S.flow && S.flowFor === id && S.flow.state && S.flow.state.state) || stateFromLead(l);
  sel.innerHTML = statusOptions(cur).map((o) => `<option value="${o.value}"${o.value === cur ? ' selected' : ''}${o.disabled ? ' disabled' : ''}>${esc(o.label)}</option>`).join(''); sel.value = cur; sel.dataset.state = cur;
  const lb = $('#lostBox'); if (lb) lb.hidden = true;
}
async function paintFlow(id) {
  const el = $('#flowCard'), l = leadOf(id); if (!el || !l) return;
  try { S.flow = await flow.load(id); S.flowFor = id; el.innerHTML = flow.card(flow.withFlow(l, S.flow), S.flow); const hn = $('#headNew'); if (hn) hn.innerHTML = headNew(l); paintStatus(id); flow.mountTimeline($('#histCard'), id); } catch (e) { console.error('paintFlow', e); el.innerHTML = '<div class="alert" role="alert"><b>The paid-confirmation card could not be loaded.</b> ' + esc((e && e.message) || 'Try again.') + ' <button class="btn btn-ghost btn-sm" type="button" data-flow="reloadFlow">Retry</button></div>'; }
}
async function openLeadBase(id, silent) {
  if (!silent && S.open !== id) S.dt = 'booking';
  S.open = id; const l = leadOf(id); if (!l) return;
  const { data: msgs } = await sb.from('messages').select('*').eq('lead_id', id).order('created_at').limit(200);
  const wa = 'https://wa.me/91' + l.phone;
  const DETAILS = `<div class="card"><dl class="kv"><dt>Customer</dt><dd>${esc(l.name)}<br><a href="tel:+91${esc(l.phone)}">+91 ${esc(l.phone)}</a></dd><dt>Service</dt><dd>${esc(svcName(l.service_id))}${(l.addons || []).length ? ' + ' + l.addons.map((a) => esc(svcName(a))).join(', ') : ''}</dd><dt>Estimate</dt><dd>${l.est_total ? rupee(l.est_total) : '—'}</dd><dt>Vehicle</dt><dd><select id="vsel" aria-label="Vehicle">${['bike', 'car', 'parts'].map((v) => `<option value="${v}"${v === vehicleOf(l) ? ' selected' : ''}>${VEHICLE_LABEL[v]}</option>`).join('')}</select>${l.vehicle_source === 'desk' ? ' <span class="tiny muted">set by the desk</span>' : ''}</dd><dt>Area</dt><dd>${esc(l.area || '—')}</dd><dt>When</dt><dd>${esc(l.preferred_date || '—')} · ${esc(l.preferred_time || SLOT[l.preferred_slot] || '—')}</dd>${leadDetailRows(l).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${k === 'Map pin' ? `<a href="${esc(v)}" target="_blank" rel="noopener">Open in Google Maps</a>` : esc(v)}</dd>`).join('')}<dt>Source</dt><dd>${esc(l.source)}${l.utm?.utm_campaign ? ' · ' + esc(l.utm.utm_campaign) : ''}</dd><dt>Created</dt><dd>${when(l.created_at)}</dd><dt>Reminders</dt><dd>${l.next_followup_at ? 'Next ' + when(l.next_followup_at) + ' (step ' + (l.followup_step + 1) + ' of 4)' : 'None scheduled'}</dd></dl>
  <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><a class="btn btn-wa btn-sm" href="${wa}" target="_blank" rel="noopener">Open WhatsApp chat</a><a class="btn btn-ghost btn-sm" href="tel:+91${esc(l.phone)}">Call</a>${shareBtns(l)}</div></div>`, MECH = `${S.mechanics.filter((m) => m.id === l.mechanic_id).map((m) => `<option value="${m.id}"${m.id === l.mechanic_id ? ' selected' : ''}>${esc(m.name)} (earlier assignment)</option>`).join('')}`, CONV = `<div class="card"><h3>WhatsApp conversation</h3><div class="chat">${(msgs ?? []).map((m) => `<div class="bubble ${m.direction}">${esc(m.body)}<small>${m.direction === 'in' ? 'Customer' : m.sender === 'ai' ? 'AI assistant' : m.sender === 'staff' ? 'Team' : 'Automatic'} · ${when(m.created_at)}</small></div>`).join('') || '<p class="muted small">No messages yet. The conversation appears here once WhatsApp automation is connected.</p>'}</div></div>`;
  S.dt = S.dt || 'booking'; { const ok = newUi() ? ['overview', 'estimate', 'money', 'partner', 'timeline'] : ['booking', 'money', 'customer', 'messages']; if (!ok.includes(S.dt)) S.dt = ok[0]; }
  const curState = (S.flow && S.flowFor === id && S.flow.state && S.flow.state.state) || stateFromLead(l);
  const dtab = (id, label) => `<button type="button" role="tab" data-dt="${id}" aria-selected="${S.dt === id}">${label}</button>`;
  const panel = (id, inner) => `<section class="dpanel" id="dt-${id}"${S.dt === id ? '' : ' hidden'}>${inner}</section>`;
  const linkBlock = l.payment_link ? `<p class="small">Payment link: <a href="${esc(l.payment_link)}" target="_blank" rel="noopener">${esc(l.payment_link)}</a> (${rupee(l.amount_due)})</p><p><a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(l.phone)}?text=${encodeURIComponent('Hi ' + String(l.name).split(' ')[0] + ', here is your secure link to pay ' + rupee(l.amount_due) + ' for ' + (l.booking_id ? 'booking ' + l.booking_id : 'your request') + ': ' + l.payment_link)}">Send link on WhatsApp</a></p>` : '';
  const customerEmail = S.customers.find((c) => c.id === l.customer_id)?.email || '';
  const payOpen = balanceOpen(l, (() => { try { return buildInvoice(withBike(l), S.services).total; } catch (e) { return 0; } })());   // a booking the desk marked paid does not ask for a payment link again, unless money is genuinely still owed
  const P_UPDATE = `    <div class="card" style="margin-top:12px"><h3>Update</h3>
      <label class="label" for="ls">Status</label><select id="ls" data-state="${esc(curState)}">${statusOptions(curState).map((o) => `<option value="${o.value}"${o.value === curState ? ' selected' : ''}${o.disabled ? ' disabled' : ''}>${esc(o.label)}</option>`).join('')}</select><p class="tiny muted" id="lsMsg" role="status" aria-live="polite" style="margin:4px 0 0"></p>
      <div id="lostBox" hidden><label class="label" for="lr">Why was it lost? (required)</label><select id="lr"><option value="">Choose a reason</option>${LOST_REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
        <label class="label" for="lrn">Note (Other needs at least 5 characters)</label><input id="lrn" maxlength="200"></div>
      <p class="tiny muted" style="margin:10px 0 0">The garage or outside partner is set in the Garage or partner section above.</p>
      <label class="label" for="ln">Notes</label><textarea id="ln" rows="3" maxlength="1000">${esc(l.notes || '')}</textarea>
      <label class="check"><input type="checkbox" id="lai"${l.ai_enabled ? ' checked' : ''}><span>AI assistant replies and automatic reminders for this booking</span></label></div>`;
  const P_HIST = `<div class="card" style="margin-top:12px" id="histCard"><h3>Booking history</h3><p class="tiny muted">Loading…</p></div>`;
  const P_DEL = canDelete() ? '<div class="card" style="margin-top:12px"><h3>Delete this booking</h3><p class="tiny muted" style="margin:0 0 8px">A booking with no invoice or payment is erased. One that has either is moved to Deleted bookings, where you can restore it.</p><button class="btn btn-ghost btn-sm" type="button" data-act="deleteLead">Delete booking</button></div>' : '';
  const P_TAKE = `    <div class="card" style="margin-top:12px"><h3>Take a payment</h3>
      <label class="label" for="pa">Amount (₹) <span class="muted" style="font-weight:400">(${S.leads.some((x) => x.phone === l.phone && x.id !== l.id && x.status === 'completed') ? 'returning customer' : 'new customer'} slot fee by default; saved as the amount due)</span></label><input id="pa" inputmode="numeric" value="${esc(l.amount_due || slotFeeFor(l))}" data-init="${esc(l.amount_due || slotFeeFor(l))}">
      <div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><b>Money received already</b>
        <label class="label" for="pby">Who received it</label><select id="pby"><option value="company_manual">The company (cash, bank or UPI)</option>${l.mechanic_id ? `<option value="mechanic">The mechanic ${esc((S.mechanics.find((m) => m.id === l.mechanic_id) || {}).name || '')}</option>` : l.garage_id ? `<option value="mechanic">The garage ${esc(l.garage_name || '')}</option>` : ''}</select>${l.mechanic_id || l.garage_id ? '' : '<p class="tiny muted" style="margin:4px 0 0">Assign a garage or mechanic on the Booking tab to record money they collected.</p>'}
        <div style="margin-top:10px"><button class="btn btn-primary btn-sm" type="button" data-act="markPaid">Record payment received</button></div></div>
      ${payOpen ? `<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><b>Ask the customer to pay online</b>${linkBlock}
        <label class="label" for="pe">Customer email <span class="muted" style="font-weight:400">(the payment link is emailed here)</span></label><input id="pe" type="email" inputmode="email" autocomplete="off" maxlength="254" placeholder="name@example.com" value="${esc(customerEmail)}">
        <div style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-act="emailLink">Email payment link</button></div></div>` : '<p class="small" style="border-top:1px solid var(--line);margin:14px 0 0;padding-top:12px"><b>Paid.</b> The desk marked this booking paid, so no payment link is needed.</p>'}
      <p class="tiny muted" style="margin:12px 0 0">Online payments through the payment gateway are recorded automatically. Paid bookings stop all automatic reminders.</p></div>`;
  const partnerCard = (l) => { const m = S.mechanics.find((x) => x.id === l.mechanic_id), name = l.garage_id ? (l.garage_name || 'Partner garage') : (m ? m.name : ''); return `<div class="card"><h3>Partner</h3>${name ? `<dl class="kv"><dt>Assigned to</dt><dd><b>${esc(name)}</b></dd><dt>Type</dt><dd>${l.garage_id ? 'Partner garage' : 'Technician'}</dd>${m && m.phone ? `<dt>Phone</dt><dd><a href="tel:+91${esc(m.phone)}">+91 ${esc(m.phone)}</a></dd>` : ''}</dl>` : '<p class="small muted">Not assigned yet.</p>'}<div class="row-btns"><button class="btn btn-ghost btn-sm" type="button" data-goassign>${name ? 'Reassign' : 'Assign'}</button></div></div>`; };
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${esc(bid(l))}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <p style="margin:8px 0"><span class="pill ${l.status}">${LABEL[l.status]}</span> ${l.opted_out ? '<span class="pill lost">Opted out</span>' : ''} ${l.paid_amount ? `<span class="pill paid">Paid ${rupee(l.paid_amount)}</span>` : ''}</p>
  ${newUi() ? `<div id="headNew">${headNew(l)}</div>${nextBtn(l)}` : `${stepBar(l)}${nextBtn(l)}`}
  ${newUi() ? '' : '<div id="flowCard"></div>'}
  ${newUi() ? '' : summaryStrip(l)}
  <div class="qa"><a class="btn btn-wa btn-sm" href="${wa}" target="_blank" rel="noopener">WhatsApp</a><a class="btn btn-ghost btn-sm" href="tel:+91${esc(l.phone)}">Call</a><button class="btn btn-ghost btn-sm" type="button" data-act="invoice">Invoice</button>${doneActions(l)}${l.booking_id || ['lost', 'junk'].includes(l.status) ? '' : '<button class="btn btn-ghost btn-sm" type="button" data-act="giveId">Give booking ID</button>'}<button class="btn btn-ghost btn-sm" type="button" data-act="confirmBooking">Confirm and email customer</button>${!l.booking_id && !BOOKED_STATUSES.includes(l.status) && l.status !== 'junk' ? '<button class="btn btn-ghost btn-sm" type="button" data-act="markJunk">Mark as junk</button>' : ''}${l.status === 'junk' ? '<button class="btn btn-ghost btn-sm" type="button" data-act="restoreJunk">Restore</button>' : ''}<button class="btn btn-ghost btn-sm" type="button" data-act="issueFromLead">Log an issue</button></div>
  ${newUi() ? `<div class="dtabs" role="tablist" aria-label="Booking sections">${dtab('overview', 'Overview')}${dtab('estimate', 'Estimate and invoice')}${dtab('money', 'Money')}${dtab('partner', 'Partner')}${dtab('timeline', 'Timeline')}</div>
  ${panel('overview', `<div id="flowCard"></div>${DETAILS}${customerVehicleCard(l)}${customerCard(l)}${adCard(l)}${P_UPDATE}${serviceEditCard(l)}${P_DEL}`)}
  ${panel('estimate', `${invoiceCard(l)}`)}
  ${panel('money', `${moneyCard(l)}${commissionCard(l)}${P_TAKE}${payoutCard(l)}`)}
  ${panel('partner', partnerCard(l))}
  ${panel('timeline', `${P_HIST}${CONV}`)}` : `<div class="dtabs" role="tablist" aria-label="Booking sections">${dtab('booking', 'Booking')}${dtab('money', 'Money')}${dtab('customer', 'Customer')}${dtab('messages', 'Messages')}</div>
  ${panel('booking', `${DETAILS}${customerVehicleCard(l)}${P_UPDATE}${serviceEditCard(l)}${P_HIST}${P_DEL}`)}
  ${panel('money', `${moneyCard(l)}${commissionCard(l)}${P_TAKE}${invoiceCard(l)}${payoutCard(l)}`)}
  ${panel('customer', `${customerCard(l)}${adCard(l)}`)}
  ${panel('messages', `${CONV}`)}`}
  <div class="sheet-save"><button class="btn btn-primary" type="button" data-act="saveBooking">Save changes</button><span class="tiny muted">Saves the status, mechanic, notes, service details and amount due together.</span></div>`;
  $('#sheet').hidden = false; if (!silent) $('#sheetPanel').scrollTop = 0;
  const chat = $('.chat'); if (chat) chat.scrollTop = chat.scrollHeight;
}
// Asks for a reason in a box on the page. The browser's own prompt() is blocked or ignored in some browsers, which made Delete look like it did nothing.
function askReason(title, hint, okLabel) {
  return new Promise((resolve) => {
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="modal-box"><h3 style="margin:0 0 6px">${esc(title)}</h3><label class="label" for="mr-why">${esc(hint || 'Reason')}</label><input id="mr-why" maxlength="200" autocomplete="off"><p class="tiny muted" id="mr-err" style="margin:6px 0 0;color:var(--ember,#B45309)" hidden>A reason is needed.</p><div class="modal-btns"><button class="btn btn-ghost" type="button" data-md="no">Cancel</button><button class="btn btn-primary" type="button" data-md="yes">${esc(okLabel || 'Delete')}</button></div></div>`;
    document.body.appendChild(m);
    const inp = m.querySelector('#mr-why'), err = m.querySelector('#mr-err'); inp.focus();
    const done = (v) => { document.removeEventListener('keydown', onKey, true); m.remove(); resolve(v); };
    const yes = () => { const v = inp.value.trim(); if (!v) { err.hidden = false; inp.focus(); return; } done(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } else if (e.key === 'Enter' && document.activeElement === inp) { e.preventDefault(); yes(); } };
    document.addEventListener('keydown', onKey, true);
    m.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-md]'); if (b) { if (b.dataset.md === 'yes') yes(); else done(null); } else if (e.target === m) done(null); });
  });
}
// Before issuing a warranty card: how many days it runs and what it covers. Shows the end date as the days change. Resolves { days, covers } or null.
function askWarranty({ days, covers, excludes = '', start, issued }) {
  return new Promise((resolve) => {
    const until = (d) => { const n = parseInt(d, 10); if (!(n >= 1 && n <= 1095)) return 'Enter 1 to 1095 days.'; const t = new Date(start + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n - 1); return 'Valid until ' + t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) + ' (day of service counts as day 1).'; };
    const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Issue warranty card');
    m.innerHTML = `<div class="modal-box"><h3 style="margin:0 0 6px">${issued ? 'Update and send the warranty card' : 'Issue warranty card'}</h3>
      <label class="label" for="wc-days">Warranty days</label><input id="wc-days" type="number" inputmode="numeric" min="1" max="1095" step="1" value="${esc(days)}">
      <p class="tiny muted" id="wc-until" style="margin:4px 0 0">${esc(until(days))}</p>
      <label class="label" for="wc-covers">Valid for <span class="muted" style="font-weight:400">(what the warranty covers, shown on the card)</span></label><input id="wc-covers" maxlength="160" autocomplete="off" value="${esc(covers)}" placeholder="e.g. Engine work and labour on this service">
      <label class="label" for="wc-excl">Not covered <span class="muted" style="font-weight:400">(optional, shown on the card, for example wear and tear, parts, misuse)</span></label><input id="wc-excl" maxlength="240" autocomplete="off" value="${esc(excludes)}">
      ${issued ? '<p class="tiny muted" style="margin:6px 0 0">This booking already has a card. Saving keeps the same card number and link, with the new days and cover.</p>' : ''}
      <p class="tiny muted" id="wc-err" style="margin:6px 0 0;color:var(--ember,#B45309)" hidden></p>
      <div class="modal-btns"><button class="btn btn-ghost" type="button" data-md="no">Cancel</button><button class="btn btn-primary" type="button" data-md="yes">Issue warranty card</button></div></div>`;
    document.body.appendChild(m);
    const di = m.querySelector('#wc-days'), ci = m.querySelector('#wc-covers'), err = m.querySelector('#wc-err'); di.focus(); di.select();
    di.addEventListener('input', () => { m.querySelector('#wc-until').textContent = until(di.value); });
    const done = (v) => { document.removeEventListener('keydown', onKey, true); m.remove(); resolve(v); };
    const yes = () => { const n = Number(di.value); if (!Number.isInteger(n) || n < 1 || n > 1095) { err.textContent = 'Enter the warranty days as a whole number from 1 to 1095.'; err.hidden = false; di.focus(); return; } if (!ci.value.trim()) { err.textContent = 'Say what the warranty covers.'; err.hidden = false; ci.focus(); return; } done({ days: n, covers: ci.value.trim(), excludes: (m.querySelector('#wc-excl').value || '').trim() }); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } else if (e.key === 'Enter' && (document.activeElement === di || document.activeElement === ci)) { e.preventDefault(); yes(); } };
    document.addEventListener('keydown', onKey, true);
    m.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-md]'); if (b) { if (b.dataset.md === 'yes') yes(); else done(null); } else if (e.target === m) done(null); });
  });
}
// Removes bookings. A booking with no invoice or payment is erased for good; one that has either is moved to "Deleted bookings" (hidden everywhere, restorable),
// because invoices and payments are accounting records that must not disappear.
async function removeBookings(ids, reason) {
  // Any admin can delete, in every situation: the database erases a booking with no invoice, payment or invoice number, and moves any other to Deleted bookings (the money records stay).
  const { data, error } = await sb.rpc('admin_remove_bookings', { p_ids: ids, p_reason: reason || null });
  if (error) return { error: error.message };
  return { erased: Number(data && data.erased) || 0, archived: Number(data && data.archived) || 0 };
}
const removedMsg = (r) => (r.archived && r.erased ? `${r.erased} erased, ${r.archived} moved to Deleted bookings` : r.archived ? (r.archived === 1 ? 'Moved to Deleted bookings (it has an invoice or payment). The owner can restore it.' : `${r.archived} moved to Deleted bookings (they have invoices or payments)`) : `${r.erased} deleted`);
function closeSheet() { $('#sheet').hidden = true; S.open = null; S.openCust = null; S.openMech = null; S.openCoupon = null; const back = S.backTo; S.backTo = null; if (back) setTimeout(() => { try { back(); } catch (e) { /* history is a convenience */ } }, 0); }

document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('#esCard')) updateEstimate(); });
document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('#esCard')) updateEstimate(); });
function updateEstimate() {
  const el = $('#es-est'); if (!el) return;
  const r = buildServiceEdit({ service: $('#es-service').value, addons: [...document.querySelectorAll('[data-es-addon]')].filter((c) => c.checked).map((c) => c.getAttribute('data-es-addon')), ...engineRead('es') }, { services: S.services });
  el.textContent = r.ok && r.lead.est_total != null ? rupee(r.lead.est_total) : 'not set';
}
const ACT = {
  close: closeSheet,
  openBooking(btn) { S.tab = 'leads'; render(); openLead(btn.getAttribute('data-id')); },
  openMoney(btn) { S.tab = 'sales'; S.finJob = btn.getAttribute('data-id'); S.finKind = 'payment'; ACT.close(); render(); window.scrollTo({ top: 0 }); },
  finOpen(btn) { S.finJob = btn.getAttribute('data-lead'); S.finKind = 'payment'; render(); window.scrollTo({ top: 0 }); },
  finClose() { S.finJob = null; render(); },
  async finSave() {
    const a = salesModel().accounts.find((x) => x.lead_id === S.finJob), l = S.leads.find((x) => x.id === S.finJob); if (!a || !l) return;
    const v = (id) => ($('#' + id)?.value ?? '');
    const kind = S.finKind, r = buildEntry(kind, { amount: v('fin-amount'), by: v('fin-by'), method: v('fin-method'), reference: v('fin-ref'), on: v('fin-on'), reason: v('fin-reason'), note: v('fin-note'), mechanic: l.mechanic_id || '', gatewayFee: v('fin-fee'), txn: v('fin-txn'), settlement: v('fin-settle') }, { today: todayIST(), lead: l, collectedBy: a.byChannel, outstanding: a.outstanding });
    if (!r.ok) return toast(r.error);
    if (!confirm(`${FIN_KINDS[kind]}: ${rupee2(r.entry.amount)} for ${bid(l)}? This cannot be edited later, only cancelled with a reason.`)) return;
    const garNote = r.entry.collected_by === 'mechanic' && !l.mechanic_id && l.garage_id ? { note: ('Collected by garage ' + (l.garage_name || '') + (r.entry.note ? '. ' + r.entry.note : '')).slice(0, 300) } : {};   // a garage-held payment uses the partner-held channel; the note says which garage
    const { error } = await sb.from('ledger_entries').insert({ ...r.entry, ...garNote, created_by: S.me.user_id });
    if (error) return toast('Could not save: ' + error.message);
    if (kind === 'payment' && !['paid', 'scheduled', 'completed'].includes(l.status)) await sb.from('leads').update({ status: 'paid' }).eq('id', l.id);
    await audit('ledger_' + r.entry.entry_type, { ref: l.ref, amount: r.entry.amount, by: r.entry.collected_by });
    toast('Saved'); await Promise.all([loadLedger(), loadLeads()]); render();
  },
  async finReverse(btn) {
    const target = S.ledger.find((e) => e.id === btn.getAttribute('data-id')); if (!target) return toast('That entry was not found. Refresh the page.');
    const reason = await askReason(`Delete this ${entryLabel(target).toLowerCase()} of ${rupee2(target.amount)}?`, 'Why is it being deleted? It stays in the history, marked deleted.', 'Delete payment');
    if (!reason) return;
    const r = buildEntry('reversal', { reason, on: todayIST() }, { today: todayIST(), target });
    if (!r.ok) return toast(r.error);
    const { error } = await sb.from('ledger_entries').insert({ ...r.entry, created_by: S.me.user_id });
    if (error) return toast('Could not delete: ' + error.message);
    await audit('ledger_reversal', { entry: target.id, reason });
    await Promise.all([loadLedger(), loadLeads()]); toast('Payment deleted. The history keeps a record.');
    render(); if (S.open) openLead(S.open, true); else if (S.openCust) openCustomer(S.openCust);
  },
  mlOpen(btn) { const id = btn.getAttribute('data-id'); S.mlOpen = S.mlOpen === id ? null : id; render(); },
  async mlSave(btn) {
    const mid = btn.getAttribute('data-id'), kind = btn.getAttribute('data-kind'), v = (id) => ($('#' + id + '-' + mid + '-' + kind)?.value ?? '');
    const r = buildEntry(kind, { amount: v('ml-amount'), method: v('ml-method'), reference: v('ml-ref'), on: v('ml-on'), mechanic: mid }, { today: todayIST() });
    if (!r.ok) return toast(r.error);
    const gar = (S.garageList || []).find((x) => x.id === mid), m = gar || S.mechanics.find((x) => x.id === mid);
    if (gar) { r.entry.garage_id = mid; r.entry.mechanic_id = null; }   // a garage's payment or payout is recorded against the garage
    if (!confirm(`${kind === 'remittance' ? (m?.name || 'The mechanic') + ' paid the company' : 'The company paid ' + (m?.name || 'the mechanic')}: ${rupee2(r.entry.amount)}? This cannot be edited later, only cancelled with a reason.`)) return;
    const { error } = await sb.from('ledger_entries').insert({ ...r.entry, created_by: S.me.user_id });
    if (error) return toast('Could not save: ' + error.message);
    await audit('ledger_' + kind, { mechanic: m?.name, amount: r.entry.amount }); toast('Saved'); await loadLedger(); render();
  },
  async settle(btn) {
    const { error } = await sb.rpc('set_settlement', { entry_id: btn.getAttribute('data-id'), settled: btn.getAttribute('data-to') === 'yes' });
    if (error) return toast('Could not update: ' + error.message);
    await audit('ledger_settlement', { entry: btn.getAttribute('data-id'), settled: btn.getAttribute('data-to') === 'yes' }); await loadLedger(); render();
  },
  ledgerCsv() {
    if (!S.ledger.length) return toast('Nothing to download');
    const refs = Object.fromEntries(S.leads.map((l) => [l.id, bid(l)])), mechanics = Object.fromEntries(S.mechanics.map((m) => [m.id, m.name]));
    const blob = new Blob(['\ufeff' + ledgerCsv([...S.ledger].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)), { refs, mechanics, who: whoRecorded })], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mechanix-transactions-' + todayIST() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  salesCsv() {
    const rows = salesRows(); if (!rows.length) return toast('Nothing to download');
    const blob = new Blob(['\ufeff' + salesCsv(rows)], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mechanix-sales-collections-' + todayIST() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  cmPreset(btn) { const i = $('#cm-pct'); if (i) i.value = btn.getAttribute('data-pct'); },
  async saveCommission() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const r = cleanCommission({ place: $('#cm-place').value, pct: $('#cm-pct').value, adjust: $('#cm-adj').value, reason: $('#cm-reason').value });
    if (!r.ok) return toast(r.error);
    await applyCommission(l, r.value, $('#cm-reason').value);
  },
  // The Edit commission form in the Commission & Revenue Sharing card: the two percentages always add up to 100, and a reason is required.
  async saveCommissionCard() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const gp = Number($('#cc-gp').value), reason = $('#cc-reason').value.trim();
    if (!Number.isInteger(gp) || gp < 0 || gp > 100) return toast('The percentage must be a whole number from 0 to 100.');
    const f = cmFacts(l); if (!f) return toast('Nothing to edit yet.');
    if (gp === f.sp.pct && !l.commission_note) return toast('The percentage is unchanged.');
    if (reason.length < 3) return toast('Say why the commission is changed (at least 3 letters).');
    const r = cleanCommission({ place: f.party.kind === 'garage' ? 'garage' : (l.job_place || 'doorstep'), pct: gp, adjust: l.commission_adjust, reason: l.commission_note });
    if (!r.ok) return toast(r.error);
    await applyCommission(l, r.value, reason);
  },
  ccCoSync() { const co = Number($('#cc-co').value); if (Number.isFinite(co)) $('#cc-gp').value = String(Math.max(0, Math.min(100, 100 - Math.round(co)))); },
  ccGpSync() { const gp = Number($('#cc-gp').value); if (Number.isFinite(gp)) $('#cc-co').value = String(Math.max(0, Math.min(100, 100 - Math.round(gp)))); },
  async ccHistory() {
    const box = $('#cc-hist'); if (!box) return;
    try {
      const rows = await adminRpc('admin_commission_history', { p_lead: S.open });
      box.innerHTML = rows.length ? `<div class="scroll"><table class="rtable"><thead><tr><th>When</th><th>Who</th><th>Percent (Mechanix Pro)</th><th>Commission</th><th>Reason</th></tr></thead><tbody>${rows.map((h) => `<tr><td>${esc(when(h.changed_at))}</td><td>${esc(h.by || 'Admin')}</td><td>${h.old_pct == null ? 'first saved' : (100 - h.old_pct) + '% → '}${100 - h.new_pct}%</td><td>${h.old_company == null ? '' : rupee2(h.old_company) + ' → '}${rupee2(h.new_company)}</td><td class="tiny">${esc(h.reason || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">No changes recorded yet.</p>';
    } catch (e) { box.innerHTML = '<p class="small muted">History could not load. Run the latest database update first.</p>'; }
  },

  async copyText(btn) {
    const t = btn.getAttribute('data-text') || '';
    try { await navigator.clipboard.writeText(t); toast('Message copied'); } catch (e) { toast('Could not copy. Use Share on WhatsApp instead.'); }
  },
  mrPreset(btn) { const v = btn.getAttribute('data-pct'), n = $('#mr'), r = $('#mr-range'); if (n) n.value = v; if (r) r.value = v; updateSplitPreview(); },
  openMoneyTab() { S.tab = 'mechledger'; ACT.close(); render(); window.scrollTo({ top: 0 }); },
  async linkAdRef() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const code = ($('#ad-ref').value || '').trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code)) return toast('The ref code is 5 letters or digits, like K7P2M');
    const { data: ck, error: ce } = await sb.from('ad_clicks').select('utm').eq('code', code).maybeSingle();
    if (ce) return toast('Could not look it up: ' + ce.message);
    if (!ck) return toast('That ref code was not found');
    const { error } = await sb.from('leads').update({ utm: ck.utm }).eq('id', l.id);
    if (error) return toast('Could not save: ' + error.message);
    await audit('lead_linked_to_ad', { ref: l.ref, code }); toast('Linked to the Google ad click'); await loadLeads(); openLead(l.id, true);
  },
  editCustomerFromBooking(btn) { ACT.close(); openCustomer(btn.getAttribute('data-id')); },
  showMoveBooking() { const b = $('#moveBox'); if (b) { b.hidden = !b.hidden; if (!b.hidden) $('#cc-q').focus(); } },
  async moveBooking(btn) {
    const l = S.leads.find((x) => x.id === S.open), c = S.customers.find((x) => x.id === btn.getAttribute('data-id')); if (!l || !c) return;
    if (!confirm(`Move ${bid(l)} to ${c.name} (+91 ${c.phone})? The booking will show under that customer.`)) return;
    const bike = S.bikes.find((b) => b.id === l.bike_id), upd = { customer_id: c.id, name: c.name, phone: c.phone };
    if (bike && bike.customer_id !== c.id) upd.bike_id = null;
    const { error } = await sb.from('leads').update(upd).eq('id', l.id);
    if (error) return toast('Could not move it: ' + error.message);
    await audit('booking_customer_changed', { ref: l.ref, to: c.id.slice(0, 8) }); toast('Booking moved to ' + c.name); await Promise.all([loadLeads(), loadPeople()]); openLead(l.id, true);
  },
  async voidInvoice() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const reason = await askReason(`Delete the invoice for ${bid(l)}?`, 'Why is it being deleted? It is hidden from the register and sales figures, and you can restore it.', 'Delete invoice');
    if (!reason) return;
    if (!S.invoicesAll.some((r) => r.lead_id === l.id)) { const saved = await saveInvoiceCopy(l, 'rebuilt'); if (!saved) return toast('There is no invoice on this booking to delete.'); await loadInvoices(); }
    const { data, error } = await sb.rpc('void_invoices', { p_lead: l.id, p_reason: reason });
    if (error) return toast('Could not delete: ' + error.message);
    await audit('invoice_deleted', { ref: l.ref, copies: data, reason }); toast('Invoice deleted'); await loadInvoices(); openLead(l.id, true); if (['sales', 'invoices', 'custbook'].includes(S.tab)) render();
  },
  async restoreInvoice() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const { error } = await sb.rpc('restore_invoices', { p_lead: l.id });
    if (error) return toast('Could not restore: ' + error.message);
    await audit('invoice_restored', { ref: l.ref }); toast('Invoice restored'); await loadInvoices(); openLead(l.id, true); if (['sales', 'invoices', 'custbook'].includes(S.tab)) render();
  },
  cbEdit() { if (S.cb.id) openCustomer(S.cb.id); },
  cbNewBooking() { const c = S.customers.find((x) => x.id === S.cb.id); if (c) { S.openCust = c.id; openNewBooking(c); } },
  async showDeleted() {
    const { data, error } = await sb.from('leads').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(200);
    if (error) return toast('Could not load: ' + error.message);
    S.open = null; S.openCust = null; S.openMech = null;
    $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">Deleted bookings</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
    <p class="small muted">These are hidden from every list and no reminders go out. They are kept because they have an invoice or payment. Restore one to bring it back.</p>
    ${(data ?? []).length ? (data ?? []).map((l) => `<div class="card" style="margin-top:10px"><b class="mono">${esc(bid(l))}</b> · ${esc(l.name)} · ${esc(svcName(l.service_id))}<br><span class="tiny muted">Deleted ${esc(when(l.deleted_at))}${l.deleted_reason ? ' · ' + esc(l.deleted_reason) : ''}</span>${isOwner() ? `<div style="margin-top:8px"><button class="btn btn-ghost btn-sm" type="button" data-act="restoreLead" data-id="${l.id}">Restore</button></div>` : ''}</div>`).join('') : '<p class="muted">No deleted bookings.</p>'}`;
    $('#sheet').hidden = false;
  },
  async restoreLead(btn) {
    const { error } = await sb.from('leads').update({ deleted_at: null, deleted_reason: null }).eq('id', btn.getAttribute('data-id'));
    if (error) return toast('Could not restore: ' + error.message);
    await audit('booking_restored', { id: btn.getAttribute('data-id').slice(0, 8) }); toast('Restored'); await loadLeads(); render(); ACT.showDeleted();
  },
  async saveBooking() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    const sv = $('#ls').value, toLost = sv === 'lost' && l.status !== 'lost', lostNote = (($('#lrn') || {}).value || '').trim();
    if (toLost) { const g = stepGuard(l, 'lost'); if (!g.ok) return toast(g.error); const c = lostReasonCheck(($('#lr') || {}).value, lostNote); if (!c.ok) return toast(c.error); }
    // Only the plain statuses are saved by this bar. Cancel, Done, Vehicle ready, Delivered and Closed have their own dialogs (see the Status list handler), so they never change the status here. The garage or partner is assigned in its own section.
    const upd = { status: PLAIN_STATES.includes(sv) ? sv : l.status, notes: $('#ln').value.trim() || null, ai_enabled: $('#lai').checked };
    if (toLost) upd.crm_lost_reason = $('#lr').value;
    // the service section is only applied when something in it was changed, so saving never reworks an old estimate by accident
    const bike = S.bikes.find((b) => b.id === l.bike_id);
    const f = { service: $('#es-service').value, addons: [...document.querySelectorAll('[data-es-addon]')].filter((c) => c.checked).map((c) => c.getAttribute('data-es-addon')), ...engineRead('es'),
      date: $('#es-date').value, slot: $('#es-slot').value, time: $('#es-time').value, area: $('#es-area').value, pincode: $('#es-pin').value, address: $('#es-address').value, note: $('#es-note').value };
    const was = { service: l.service_id || '', addons: [...(l.addons || [])], engine: bike ? engineOf(bike) : undefined, bigBike: bike && !hasTiers() ? !!bike.big_bike : undefined, date: l.preferred_date || '', slot: l.preferred_slot || '', time: l.preferred_time || '', area: l.area || '', pincode: l.pincode || '', address: l.address || '', note: l.note || '' };
    const key = (o) => JSON.stringify({ ...o, addons: [...o.addons].sort() });
    let svc = null;
    if (key(f) !== key(was)) {
      svc = buildServiceEdit(f, { services: S.services, today: todayIST(), currentDate: l.preferred_date });
      if (!svc.ok) { toast(svc.error); const d = $('#esCard'); if (d) d.open = true; return; }
      Object.assign(upd, svc.lead);
    }
    const pa = $('#pa');
    if (pa && pa.value !== pa.dataset.init) { const n = parseInt(pa.value, 10); if (!(n >= 0 && n <= 100000)) return toast('Check the amount (0 to 1,00,000)'); upd.amount_due = n; }
    const cv = await saveCustomerVehicle(l, upd); if (cv === false) return;
    const { error } = await sb.from('leads').update(upd).eq('id', l.id);
    if (error) return toast('Could not save: ' + error.message);
    if (upd.status === 'scheduled' && l.status !== 'scheduled') {
      const { data: cf, error: ce } = await sb.functions.invoke('confirm-booking', { body: { lead_id: l.id } });
      toast(ce || !cf || cf.error ? 'Saved. Confirmation email could not be sent.' : cf.emailed ? 'Saved. Booking confirmation emailed to the customer.' : 'Saved. No customer email, so no confirmation email was sent.');
    }
    if (svc && svc.bike && l.bike_id) await sb.from('bikes').update(svc.bike).eq('id', l.bike_id);
    await audit('lead_updated', { ref: l.ref, status: upd.status, lost_reason: toLost ? upd.crm_lost_reason : undefined, lost_note: toLost && lostNote ? lostNote : undefined, service_changed: !!svc, amount_due: upd.amount_due });
    toast(svc && svc.lead.est_total != null ? 'Saved. New estimate ' + rupee(svc.lead.est_total) : 'Saved'); await Promise.all([loadLeads(), loadPeople()]); if (upd.status === 'completed' && l.status !== 'completed') await autoInvoiceFor(l.id); renderList(); openLead(l.id, true);
  },
  async routeNext(btn) { const id = btn.getAttribute('data-id'), key = btn.getAttribute('data-step'); await openLead(id); if (key && key !== 'call') await ACT.stepNext({ getAttribute: (k) => (k === 'data-key' ? key : null) }); },   // the chip's Next step runs the lead sheet's own step
  async boardNext(btn) {
    const l = S.leads.find((x) => x.id === btn.getAttribute('data-id')), n = l && nextStep(l.status); if (!n) return;
    const upd = { status: n.to }; if (n.to === 'completed') upd.completed_at = new Date().toISOString();
    const { error } = await sb.from('leads').update(upd).eq('id', l.id);
    if (error) return toast('Could not update: ' + error.message);
    await audit('board_step', { ref: l.ref, from: l.status, to: n.to }); toast(bid(l) + ': ' + n.label.toLowerCase()); await loadLeads(); render();
    if (n.to === 'completed') { await autoInvoiceFor(l.id); render(); }
  },
  async boardGarage(sel) {
    const l = S.leads.find((x) => x.id === sel.getAttribute('data-board-garage')); if (!l || !sel.value || sel.disabled) return;
    sel.disabled = true;   // one pick, one update
    try {
      const r = await adminRpc('crm_garage_assign', { p_lead: l.id, p_garage: sel.value, p_note: null, p_eta: null });
      await audit('board_garage', { ref: l.ref, garage: sel.value });
      toast((r && r.updated ? 'Updated for ' : 'Sent to ') + ((r && r.garage) || 'the garage') + '.'); await loadLeads(); render();
    } catch (e) { toast('Could not assign: ' + (e.message || e)); await loadLeads(); render(); }
  },
  async invMissingOpen() {
    if (!isOwner() && !(S.me && S.me.role === 'admin')) return toast('Only an admin can create invoices.');
    if (!missingList().length) return toast('Every completed booking already has an invoice');
    const plans = await planMissing(); S.imiss = plans;
    $('#imiss')?.remove(); const m = document.createElement('div'); m.id = 'imiss'; m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Create missing invoices');
    m.innerHTML = reviewHtml(plans, { esc, inr }); document.body.appendChild(m); document.body.classList.add('modal-open'); (m.querySelector('[data-fix]') || m.querySelector('[data-act="invMissingGo"]'))?.focus();
  },
  invMissingClose() { $('#imiss')?.remove(); S.imiss = null; document.body.classList.remove('modal-open'); },
  async invMissingFix(btn) {
    const row = btn.closest('.imiss-row'), l = row && S.leads.find((x) => x.id === row.dataset.lead); if (!l) return;
    const g = (k) => row.querySelector('[data-fix="' + k + '"]'), val = (k) => (g(k) ? g(k).value : '');
    const name = g('name') ? val('name').trim() : String(l.name || '').trim(), phone = g('phone') ? val('phone').replace(/\D/g, '').slice(-10) : String(l.phone || '').replace(/\D/g, '').slice(-10), reg = g('reg') ? val('reg').replace(/[^A-Za-z0-9]/g, '').toUpperCase() : (String((bikeOf(l) || {}).reg_no || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase());
    if (name.length < 2) return toast('Add the customer name');
    if (!/^[6-9]\d{9}$/.test(phone)) return toast('Add a 10-digit mobile number');
    if (reg.length < 4 || reg.length > 12) return toast('Add the vehicle number, letters and digits only, for example KA05MQ1234');
    btn.disabled = true;
    try { await persistDetails(l, { name, phone, reg, email: '' }); await audit('invoice_details_saved', { ref: l.ref }); }
    catch (e) { btn.disabled = false; return toast('Could not save the details: ' + (e.message || 'try again')); }
    await Promise.all([loadLeads(), loadPeople()]);
    const plans = await planMissing(); S.imiss = plans; const m = $('#imiss'); if (m) { m.innerHTML = reviewHtml(plans, { esc, inr }); const nx = m.querySelector('[data-fix]') || m.querySelector('[data-act="invMissingGo"]'); if (nx) nx.focus(); }
    toast('Saved. ' + (plans.filter((x) => !x.reason).length) + ' ready to create');
  },
  async invMissingGo(btn) {
    const plans = S.imiss || []; if (!plans.length || S.imissBusy) return;
    S.imissBusy = true; btn.disabled = true; const prog = $('#imiss-progress');
    try {
      const res = await createMissing(plans, { hasLive: hasLiveInvoice, save: (l) => saveInvoiceCopyEx(l, 'rebuilt', { quiet: true }), progress: (t) => { if (prog) prog.textContent = t; } });
      await audit('invoices_created_missing', { created: res.created.length, skipped: res.skipped.length, failed: res.failed.length });
      await loadInvoices();
      if (prog) prog.textContent = summaryText(res);
      toast(summaryText(res), res.failed.length ? 8000 : 4000);
      const done = $('#imiss [data-act="invMissingClose"]'); if (done) { done.textContent = 'Done'; done.focus(); }
      const go = $('#imiss [data-act="invMissingGo"]'); if (go) go.remove();
      if (S.tab === 'invoices') render();
    } catch (e) { if (prog) prog.textContent = 'That did not work: ' + ((e && e.message) || 'try again'); toast('That did not work: ' + ((e && e.message) || 'try again')); btn.disabled = false; }
    finally { S.imissBusy = false; }
  },
  invRegisterCsv() {
    const rows = registerRows(); if (!rows.length) return toast('Nothing to download');
    const blob = new Blob(['\ufeff' + registerCsv(rows)], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mechanix-invoices-' + todayIST() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  async backfillInvoices(btn) {
    const sent = await sb.from('email_log').select('lead_id').eq('template', 'invoice').eq('status', 'sent').limit(3000);
    const ids = new Set((sent.data ?? []).map((x) => x.lead_id)); S.leads.filter((l) => l.invoice_override).forEach((l) => ids.add(l.id));
    const have = new Set(S.invoices.map((r) => r.lead_id)), todo = S.leads.filter((l) => ids.has(l.id) && !have.has(l.id));
    if (!todo.length) return toast('No past invoices to add');
    if (!confirm(`Add ${todo.length} past invoice${todo.length === 1 ? '' : 's'}? They are built from each booking's current details and marked as rebuilt.`)) return;
    const rowsNew = [];
    for (const l of [...todo].sort((a, b) => String(a.completed_at || a.paid_at || a.created_at).localeCompare(String(b.completed_at || b.paid_at || b.created_at)))) {
      if (!(await ensureInvNo(l))) return;
      const customer = S.customers.find((c) => c.id === l.customer_id) || null, mech = S.mechanics.find((m) => m.id === l.mechanic_id) || null, inv = buildInvoice(withBike(l), S.services, { customer });
      if (inv.lines.length) rowsNew.push(snapshotRow({ invoice: inv, lead: l, customer, mechanic: mechFor(l), via: 'rebuilt', basis: basis(), revision: 1, now: l.completed_at || l.paid_at || l.created_at }));
    }
    if (!rowsNew.length) return toast('No past invoices to add');
    const { error } = await sb.from('invoices').insert(rowsNew);
    if (error) return toast('Could not add: ' + error.message);
    await audit('invoices_backfilled', { count: rowsNew.length }); toast(`Added ${rowsNew.length} past invoice${rowsNew.length === 1 ? '' : 's'}`); await loadInvoices(); render();
  },
  async saveCustomerDetails() {
    const r = S.customers.find((x) => x.id === S.openCust); if (!r) return;
    const c = cleanCustomerEdit({ name: $('#cd-name').value, phone: $('#cd-phone').value, email: $('#cd-email').value, area: $('#cd-area').value, address: $('#cd-address').value, company_name: $('#cd-company').value, gstin: $('#cd-gstin').value });
    if (!c.ok) return toast(c.error);
    if (S.customers.some((x) => x.id !== r.id && x.phone === c.value.phone)) return toast('Another customer already has that mobile number');
    const { error } = await sb.from('customers').update(c.value).eq('id', r.id);
    if (error) return toast('Could not save: ' + error.message);
    // The customer's bookings keep their own copy of the name and number, so keep them in step.
    await sb.from('leads').update({ name: c.value.name, phone: c.value.phone }).eq('customer_id', r.id);
    await audit('customer_details_edited', { phone_last4: c.value.phone.slice(-4), fields: Object.keys(c.value).length });
    toast('Customer details saved'); await Promise.all([loadPeople(), loadLeads()]); if (S.tab === 'customers' || S.tab === 'custbook') renderCustomers(); openCustomer(r.id);
  },
  async saveBike(btn) {
    const id = btn.getAttribute('data-id'), row = btn.closest('[data-bike-row]'); if (!row) return;
    const b = cleanBikeEdit({ brand: row.querySelector('[id^=bk-brand]').value, model: row.querySelector('[id^=bk-model]').value, reg_no: row.querySelector('[id^=bk-reg]').value });
    if (!b.ok) return toast(b.error);
    const { error } = await sb.from('bikes').update(b.value).eq('id', id);
    if (error) return toast('Could not save the bike: ' + error.message);
    await audit('bike_edited', { bike: id.slice(0, 8) }); toast('Bike saved'); await loadPeople(); const cid = S.openCust; if (S.tab === 'customers' || S.tab === 'custbook') renderCustomers(); openCustomer(cid);
  },
  async saveCustomer() {
    const r = S.customers.find((x) => x.id === S.openCust); if (!r) return;
    const upd = { notes: $('#cn').value.trim() || null, blocked: $('#cb').checked, blocked_reason: $('#cb').checked ? ($('#cr').value.trim() || null) : null };
    const { error } = await sb.from('customers').update(upd).eq('id', r.id);
    if (error) return toast('Could not save: ' + error.message);
    await audit(upd.blocked && !r.blocked ? 'customer_blocked' : !upd.blocked && r.blocked ? 'customer_unblocked' : 'customer_updated', { phone_last4: r.phone.slice(-4) });
    toast('Saved'); await loadPeople(); if (S.tab === 'customers' || S.tab === 'custbook') renderCustomers(); openCustomer(r.id);
  },

  reportCsv() {
    const r = reportData(), csv = reportCsv(r.leads, { services: S.services, mechanics: S.mechanics });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mechanixpro-report-' + S.range + '-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    audit('exported_report', { range: S.range, rows: r.leads.length });
  },
  adsExport() {
    const r = adsConversions(S.leads);
    if (!r.rows.length) return toast('No completed jobs from Google ads yet. Mark jobs Completed in Bookings, and they appear here.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv' })); a.download = 'mechanixpro-google-ads-conversions-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    audit('exported_ads_conversions', { rows: r.rows.length });
  },
  newCoupon() { openCoupon('new'); },
  async saveCoupon() {
    const num = (v) => (String(v).trim() === '' ? null : parseInt(v, 10));
    const row = { kind: $('#ck').value, value: num($('#cv').value), min_amount: num($('#cm').value) || 0, max_uses: num($('#cu').value), starts_on: $('#cs').value || null, ends_on: $('#ce').value || null, note: $('#cn2').value.trim() || null, active: $('#ca').checked };
    if (S.openCoupon === 'new') { row.code = $('#cc').value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''); if (!/^[A-Z0-9_-]{3,20}$/.test(row.code)) return toast('Code needs 3 to 20 letters, numbers or dashes'); }
    if (!(row.value > 0)) return toast('Enter the discount amount');
    if (row.kind === 'percent' && row.value > 100) return toast('Percent cannot be more than 100');
    if (row.max_uses !== null && !(row.max_uses > 0)) return toast('Use limit must be 1 or more');
    if (row.starts_on && row.ends_on && row.starts_on > row.ends_on) return toast('The end date is before the start date');
    const q = S.openCoupon === 'new' ? sb.from('coupons').insert(row) : sb.from('coupons').update(row).eq('id', S.openCoupon);
    const { error } = await q; if (error) return toast(/duplicate|unique/i.test(error.message) ? 'That code already exists' : 'Could not save: ' + error.message);
    await audit(S.openCoupon === 'new' ? 'coupon_created' : 'coupon_updated', { code: row.code ?? S.coupons.find((c) => c.id === S.openCoupon)?.code });
    toast('Saved'); await loadPeople(); closeSheet(); render();
  },
  newMechanic() { openMechanic('new'); },
  convertMechanic() {
    const m = S.mechanics.find((x) => x.id === S.openMech); if (!m) return;
    flow.dialog({ title: 'Convert ' + m.name + ' to a garage', intro: 'Makes a garage from this mechanic. Past jobs, ledger and payouts stay where they are and show in the garage History. The mechanic gets no new jobs, and is switched off once their open jobs finish. The garage then completes its details and signs the agreement on its own link.',
      body: `<label class="flow-label" for="cv-name">Garage name</label><input id="cv-name" name="name" maxlength="80" value="${esc(m.name)}" autocomplete="off">
        <label class="flow-label" for="cv-plan">Plan</label><select id="cv-plan" name="plan"><option value="bronze">Bronze</option><option value="silver">Silver</option><option value="gold">Gold</option></select>
        <label class="flow-label" for="cv-rate">Bronze commission % (Bronze only; can be set later)</label><input id="cv-rate" name="rate" inputmode="decimal" maxlength="5" autocomplete="off">`,
      submit: 'Convert to garage', onSubmit: async (f, d) => {
        const plan = f.plan.value, rate = plan === 'bronze' && f.rate.value.trim() ? Number(f.rate.value) : null;
        if (f.rate.value.trim() && !(Number(f.rate.value) > 0 && Number(f.rate.value) <= 100)) throw new Error('The Bronze commission must be 1 to 100, or leave it empty for now.');
        const r = await adminRpc('admin_mechanic_convert', { p_mechanic: m.id, p_name: f.name.value.trim() || null, p_plan: plan, p_rate: rate });
        d.close(); closeSheet(); toast('Converted. Garage ' + (r && r.code ? r.code : '') + ' created.'); await loadPeople(); render();
      } });
  },
  async saveMechanic() {
    const row = { name: $('#mn').value.trim(), phone: $('#mp').value.replace(/\D/g, '').slice(-10), area: $('#ma').value.trim() || null, payout_rate: parseInt($('#mr').value, 10) || 0, active: $('#mc').checked, city: $('#mcity').value.trim() || 'Bengaluru', specialties: $('#msp').value.trim() || null, experience_years: Math.min(60, Math.max(0, parseInt($('#mexp').value, 10) || 0)), certified: $('#mcert').checked, notes: $('#mnotes').value.trim() || null };
    if (row.name.length < 2) return toast('Enter the mechanic\'s name');
    if (!/^[6-9]\d{9}$/.test(row.phone)) return toast('Enter a valid 10-digit mobile number');
    if (row.payout_rate < 0 || row.payout_rate > 100) return toast('Payout rate must be 0 to 100');
    const q = S.openMech === 'new' ? sb.from('mechanics').insert(row) : sb.from('mechanics').update(row).eq('id', S.openMech);
    const { error } = await q; if (error) return toast('Could not save: ' + error.message);
    await audit(S.openMech === 'new' ? 'mechanic_added' : 'mechanic_updated', { name: row.name });
    toast('Saved'); await loadPeople(); closeSheet(); render();
  },
  async uploadHome(input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { input.value = ''; return toast('Use a JPG, PNG or WebP picture'); }
    if (f.size > 2 * 1024 * 1024) { input.value = ''; return toast('That picture is over 2 MB. Make it smaller and try again.'); }
    if (S.homeimgs.length >= 12) { input.value = ''; return toast('You can have up to 12 pictures'); }
    const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg', path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    const up = await sb.storage.from('home').upload(path, f, { contentType: f.type, cacheControl: '31536000' });
    if (up.error) { input.value = ''; return toast('Could not upload: ' + up.error.message); }
    const url = sb.storage.from('home').getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from('home_images').insert({ url, caption: ($('#hc').value || '').trim() || null, position: S.homeimgs.length });
    if (error) return toast('Could not save: ' + error.message);
    await audit('home_image_added', { path }); toast('Added'); await loadHome(); render();
  },
  async homeMove(el, dir) {
    const i = S.homeimgs.findIndex((r) => r.id === el.dataset.id), j = i + dir; if (i < 0 || j < 0 || j >= S.homeimgs.length) return;
    const a = S.homeimgs[i], b = S.homeimgs[j];
    const r1 = await sb.from('home_images').update({ position: j }).eq('id', a.id), r2 = await sb.from('home_images').update({ position: i }).eq('id', b.id);
    if (r1.error || r2.error) return toast('Could not reorder'); await loadHome(); render();
  },
  homeUp(el) { return ACT.homeMove(el, -1); },
  homeDown(el) { return ACT.homeMove(el, 1); },
  async homeToggle(el) {
    const r = S.homeimgs.find((x) => x.id === el.dataset.id); if (!r) return;
    const { error } = await sb.from('home_images').update({ active: !r.active }).eq('id', r.id); if (error) return toast('Could not save');
    await audit('home_image_toggled', { id: r.id, active: !r.active }); await loadHome(); render();
  },
  async homeDelete(el) {
    const r = S.homeimgs.find((x) => x.id === el.dataset.id); if (!r || !confirm('Delete this picture from the home page?')) return;
    const { error } = await sb.from('home_images').delete().eq('id', r.id); if (error) return toast('Could not delete');
    const m = r.url.match(/\/object\/public\/home\/(.+)$/); if (m) await sb.storage.from('home').remove([decodeURIComponent(m[1])]);
    await audit('home_image_deleted', { id: r.id }); toast('Deleted'); await loadHome(); render();
  },
  selectMode() { S.selMode = true; S.sel = new Set(); render(); },
  selectDone() { S.selMode = false; S.sel = new Set(); render(); },
  selectAll() { filtered().forEach((l) => S.sel.add(l.id)); render(); },
  async deleteSelected() {
    const ids = [...S.sel]; if (!ids.length) return;
    if (!confirm(`Delete ${ids.length} booking${ids.length === 1 ? '' : 's'}? Ones with an invoice or payment are moved to Deleted bookings, the rest are erased.`)) return;
    const r = await removeBookings(ids, 'Deleted by an admin');
    if (r.error) return toast('Could not delete: ' + r.error);
    await audit('booking_deleted', { count: ids.length, archived: r.archived }); toast(removedMsg(r));
    S.selMode = false; S.sel = new Set(); await loadLeads(); render();
  },
  wlCsv() {
    const rows = [['Joined', 'Name', 'Mobile', 'Email', 'City', 'Interested in', 'Note']].concat(waitlistRows(S.waitlist, { interest: S.wi, q: S.wq }).map((r) => [r.created_at, r.name, r.phone, r.email, r.city, (r.interests || []).map(interestLabel).join('; '), r.note]));
    const csv = rows.map((r) => r.map((c) => { c = String(c ?? ''); if (/^[=+\-@]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mechanixpro-waitlist-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    audit('exported_waitlist', { rows: rows.length - 1 });
  },
  async wlDelete() {
    const r = S.waitlist.find((x) => x.id === S.openWl); if (!r) return;
    if (!confirm(`Delete ${r.name || 'this signup'} from the waitlist? This cannot be undone.`)) return;
    const { error } = await sb.from('waitlist').delete().eq('id', r.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('waitlist_deleted', {}); toast('Deleted'); closeSheet(); await loadWaitlist(); render();
  },
  addPin() { openPin('new'); },
  async savePin() {
    const isNew = S.openPin === 'new', pin = isNew ? cleanPin($('#pp').value) : S.openPin, name = cleanPinName($('#pn').value), active = $('#pa').checked;
    if (!validPin(pin)) return toast('A PIN code has 6 digits');
    if (name.length < 2) return toast('Enter the area name');
    if (isNew && S.pins.some((x) => x.pin === pin)) return toast('That PIN code is already in the list');
    const { error } = isNew ? await sb.from('service_pincodes').insert({ pin, name, active }) : await sb.from('service_pincodes').update({ name, active }).eq('pin', pin);
    if (error) return toast('Could not save: ' + error.message);
    await audit(isNew ? 'pin_added' : 'pin_updated', { pin, name, active }); toast('Saved'); await loadPins(); closeSheet(); render();
  },
  async togglePin() {
    const p = S.pins.find((x) => x.pin === S.openPin); if (!p) return;
    const { error } = await sb.from('service_pincodes').update({ active: !p.active }).eq('pin', p.pin); if (error) return toast('Could not save: ' + error.message);
    await audit('pin_updated', { pin: p.pin, active: !p.active }); toast(p.active ? p.pin + ' paused' : p.pin + ' is served again'); await loadPins(); closeSheet(); render();
  },
  async deletePin() {
    const p = S.pins.find((x) => x.pin === S.openPin); if (!p) return;
    if (!confirm(`Delete PIN code ${p.pin} (${p.name})? To stop serving it but keep it listed, untick "We serve this PIN code" instead.`)) return;
    const { error } = await sb.from('service_pincodes').delete().eq('pin', p.pin); if (error) return toast('Could not delete: ' + error.message);
    await audit('pin_deleted', { pin: p.pin }); toast('Deleted ' + p.pin); closeSheet(); await loadPins(); render();
  },
  async deleteCustomer() {
    const c = S.customers.find((x) => x.id === S.openCust); if (!c) return;
    const theirs = S.leads.filter((l) => l.customer_id === c.id);
    if (!confirm(`Delete ${c.name}? Their saved bikes are deleted too. This cannot be undone.`)) return;
    if (theirs.length && confirm(`Also delete their ${theirs.length} booking${theirs.length === 1 ? '' : 's'}? OK deletes the bookings too. Cancel keeps the bookings.`)) {
      const r = await removeBookings(theirs.map((l) => l.id), 'Customer deleted'); if (r.error) return toast('Could not delete the bookings: ' + r.error);
    }
    const { error } = await sb.from('customers').delete().eq('id', c.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('customer_deleted', { name: c.name }); toast('Deleted ' + c.name); closeSheet(); await Promise.all([loadPeople(), loadLeads()]); render();
  },
  async deleteMechanic() {
    const m = S.mechanics.find((x) => x.id === S.openMech); if (!m) return;
    if (!confirm(`Delete mechanic ${m.name}? Their jobs stay, but show as not assigned. This cannot be undone.`)) return;
    const { error } = await sb.from('mechanics').delete().eq('id', m.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('mechanic_deleted', { name: m.name }); toast('Deleted ' + m.name); closeSheet(); await Promise.all([loadPeople(), loadLeads()]); render();
  },
  async deleteCoupon() {
    const c = S.coupons.find((x) => x.id === S.openCoupon); if (!c) return;
    if (!confirm(`Delete coupon ${c.code}? Past bookings keep their discount. This cannot be undone.`)) return;
    const { error } = await sb.from('coupons').delete().eq('id', c.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('coupon_deleted', { code: c.code }); toast('Deleted ' + c.code); closeSheet(); await loadPeople(); render();
  },
  async deleteIssue() {
    const i = S.issues.find((x) => x.id === S.openIssue); if (!i) return;
    if (!confirm(`Delete this ${KIND_LABEL[i.kind].toLowerCase()} record? This cannot be undone.`)) return;
    const { error } = await sb.from('issues').delete().eq('id', i.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('issue_deleted', { kind: i.kind }); toast('Deleted'); closeSheet(); await loadIssues(); render();
  },
  async deleteLead() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    if (!confirm(`Delete ${l.booking_id ? 'booking ' + l.booking_id : 'the lead'} for ${l.name}?`)) return;
    const r = await removeBookings([l.id], 'Deleted by an admin');
    if (r.error) return toast('Could not delete: ' + r.error);
    await audit('booking_deleted', { ref: l.ref, archived: r.archived }); toast(removedMsg(r));
    closeSheet(); await loadLeads(); render();
  },
  newIssue() { S.issueLead = ''; openIssue('new'); },
  issueFromLead() { const l = S.leads.find((x) => x.id === S.open); S.issueLead = l ? l.id : ''; openIssue('new'); },
  async saveIssue() {
    const amt = $('#ia').value.replace(/\D/g, ''), kind = $('#ik').value, status = $('#is').value;
    const row = { amount: amt ? Math.min(100000, parseInt(amt, 10)) : null, note: $('#in').value.trim() || null, resolution: $('#ir').value.trim() || null, status, resolved_at: status === 'resolved' ? new Date().toISOString() : null };
    if (!row.note) return toast('Describe what happened');
    if (kind === 'refund' && !row.amount) return toast('Enter the refund amount');
    const q = S.openIssue === 'new' ? sb.from('issues').insert({ ...row, kind, lead_id: $('#il').value || null, created_by: S.me.user_id }) : sb.from('issues').update(row).eq('id', S.openIssue);
    const { error } = await q; if (error) return toast('Could not save: ' + error.message);
    await audit(S.openIssue === 'new' ? 'issue_logged' : 'issue_updated', { kind, status }); toast('Saved'); await loadIssues(); closeSheet(); render();
  },
  async offerTest() {
    const f = offerForm(), { data, error } = await sb.functions.invoke('send-broadcast', { body: { ...f, mode: 'test' } });
    $('#offerMsg').textContent = error || !data || data.error ? 'Could not send: ' + ((data && data.error) || (error && error.message) || 'try again') : 'Test sent to ' + data.to + '. Check your inbox and spam.';
  },
  async offerSend() {
    const f = offerForm(), n = eligibleCustomers().length;
    if (!confirm(`Send "${f.subject}" to ${n} customer${n === 1 ? '' : 's'} now? This cannot be undone.`)) return;
    S.offerKey = S.offerKey || 'c' + Date.now();
    $('#offerMsg').textContent = 'Sending. Please keep this page open…';
    const { data, error } = await sb.functions.invoke('send-broadcast', { body: { ...f, mode: 'send', campaign: S.offerKey } });
    if (error || !data || data.error) { $('#offerMsg').textContent = 'Could not send: ' + ((data && data.error) || (error && error.message) || 'try again'); return; }
    $('#offerMsg').textContent = `Sent ${data.sent}${data.failed ? ', ' + data.failed + ' failed' : ''}.` + (data.more ? ' There are more customers: press Send again to continue. Nobody gets it twice.' : '');
    if (!data.more) S.offerKey = null;
  },
  invoice() { const l = S.leads.find((x) => x.id === S.open); if (l) openInvoice(l); },
  async invPrint() { const l = invLead(); if (!l || !detailsOk(l)) return; await saveInvoiceCopy(l, 'print'); window.print(); },
  invEdit() { const b = $('#invEditBox'); if (!b) return; b.hidden = !b.hidden; if (!b.hidden) b.scrollIntoView({ block: 'nearest' }); },
  invAddItem(btn) {
    const c = catItem(btn.dataset.name); if (!c) return;
    const box = btn.closest('.inv-edit'), rows = box && box.querySelector('[id$="-rows"]'); if (!rows) return;
    const last = rows.lastElementChild, empty = last && !last.querySelector('[data-ie=name]').value.trim() && !last.querySelector('[data-ie=amount]').value.trim();
    if (empty) { last.querySelector('[data-ie=name]').value = c.name; last.querySelector('[data-ie=amount]').value = c.price; }
    else rows.insertAdjacentHTML('beforeend', invEditRow(c.name, c.price));
    rows.lastElementChild.querySelector('[data-ie=amount]').focus();
  },
  invAddRow() { $('#ie-rows').insertAdjacentHTML('beforeend', invEditRow('', '')); $('#ie-rows').lastElementChild.querySelector('input').focus(); },
  icselAll() { S.invoicesAll.filter((r) => r.lead_id === S.open).forEach((r) => S.icsel.add(r.id)); openLead(S.open, true); },
  async icselDelete() {
    const l = S.leads.find((x) => x.id === S.open); const ids = [...S.icsel].filter((id) => S.invoicesAll.some((r) => r.id === id && r.lead_id === S.open && !r.voided_at)); if (!l || !ids.length) return;
    const reason = await askReason(`Delete ${ids.length} invoice cop${ids.length === 1 ? 'y' : 'ies'} of ${bid(l)}?`, 'Why? They are hidden from the register and sales figures, and you can restore them.', 'Delete');
    if (!reason) return; const { data, error } = await sb.rpc('void_invoice_ids', { p_ids: ids, p_reason: reason });
    if (error) return toast('Could not delete: ' + error.message);
    await audit('invoice_deleted', { ref: l.ref, copies: data, reason }); S.icsel.clear(); toast('Deleted'); await loadInvoices(); openLead(l.id, true); if (['sales', 'invoices', 'custbook'].includes(S.tab)) render();
  },
  async icselRestore() {
    const l = S.leads.find((x) => x.id === S.open); const ids = [...S.icsel].filter((id) => S.invoicesAll.some((r) => r.id === id && r.lead_id === S.open && r.voided_at)); if (!l || !ids.length) return;
    const { data, error } = await sb.rpc('restore_invoice_ids', { p_ids: ids }); if (error) return toast('Could not restore: ' + error.message);
    await audit('invoice_restored', { ref: l.ref, copies: data }); S.icsel.clear(); toast('Restored'); await loadInvoices(); openLead(l.id, true); if (['sales', 'invoices', 'custbook'].includes(S.tab)) render();
  },
  statementPdf(btn) { const l = S.leads.find((x) => x.id === btn.dataset.id); if (l) statementPdf(l); },
  async mechPayLink(btn) {
    const l = S.leads.find((x) => x.id === btn.dataset.id); if (!l) return;
    let m = S.mechanics.find((x) => x.id === l.mechanic_id);
    if (!m && l.garage_id) {   // a garage job: a Cashfree link for the NET company share. The message goes only when the link exists, so a garage never gets a request without its link.
      if (!l.garage_mobile) return toast('No phone number is saved for the garage');
      const amtG = Math.round(Number(btn.dataset.amt || 0) * 100) / 100, offG = Math.round(Number(btn.dataset.offset || 0) * 100) / 100;
      if (!(amtG >= 1)) return toast('Nothing is left for the garage to pay');
      const stG = partnerStatement(l); if (!stG) return toast('The commission details are not ready yet');
      btn.disabled = true; const oldG = btn.textContent; btn.textContent = 'Making link…';
      const { data, error } = await sb.functions.invoke('garage-pay-link', { body: { lead_id: l.id, amount: amtG, offset: offG } });
      btn.disabled = false; btn.textContent = oldG;
      const why = (data && data.error) || (error?.context?.json ? (await error.context.json().catch(() => null))?.error : '') || (error && error.message) || '';
      if (error || !data || data.error || !data.url) return toast('Could not make the Cashfree payment link: ' + (why || 'try again') + '. Nothing was sent to the garage.');
      const text = garageRequestMessage({ garageName: l.garage_name, job: stG.job, net: amtG, url: data.url });
      window.open(waLink(l.garage_mobile, text), '_blank', 'noopener');
      return toast('Link made for ' + rupee2(amtG) + '. WhatsApp is open with the message and the link ready to send.');
    }
    if (!m || !m.phone) return toast('Assign a mechanic with a phone number first');
    const amt = Math.round(Number(btn.dataset.amt || 0) * 100) / 100; let url = '';
    if (amt >= 1) {
      btn.disabled = true; const old = btn.textContent; btn.textContent = 'Making link…';
      const { data, error } = await sb.functions.invoke('mechanic-pay-link', { body: { lead_id: l.id, amount: amt } });
      btn.disabled = false; btn.textContent = old;
      if (error || !data || data.error) return toast('Could not make the link: ' + ((data && data.error) || (error && error.message) || 'try again'));
      url = data.url;
    }
    const st = partnerStatement(l);
    const first = String(m.name).split(' ')[0];
    const b = bikeOf(l), a = salesModel().accounts.find((x) => x.lead_id === l.id), when = [l.preferred_date ? new Date(l.preferred_date + 'T12:00:00+05:30').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '', l.preferred_slot && l.preferred_slot !== 'asap' ? l.preferred_slot : ''].filter(Boolean).join(' ');
    const line = (k, v) => (v ? `${k}: ${v}\n` : '');
    const text = `Hi ${first}, ${bkg(l)}${l.status === 'completed' ? ' is complete' : ' details'}.\n\n` + line('Customer', `${l.name} (${l.phone})`) + line('Vehicle', [b && b.reg_no ? String(b.reg_no).toUpperCase() : '', b ? [b.brand && b.brand !== 'Other' ? b.brand : '', b.model].filter(Boolean).join(' ') : ''].filter(Boolean).join(' · '))
      + line('Service', [svcName(l.service_id), ...(l.addons || []).map((x) => svcName(x))].filter(Boolean).join(' + ')) + line('Place', [l.area, l.address].filter(Boolean).join(', ')) + line('When', when)
      + line('Bill total', a ? rupee2(a.total) : '') + line('Customer paid', a ? rupee2(a.collected) : '') + line('Collected by you', a && a.byChannel.mechanic ? rupee2(a.byChannel.mechanic) : '')
      + (st ? '\n' + st.text.replace(/^Hi [^\n]*\n\n/, '').replace(/\n\nMechanix Pro$/, '') + '\n' : '') + (url ? `\nPlease pay the company share ${rupee2(amt)} here:\n${url}` : '');
    window.open(waLink(m.phone, text), '_blank', 'noopener'); toast(url ? 'Link made. WhatsApp is open with the message ready.' : 'WhatsApp is open with the job details.');
  },
  async warrantyCard(btn) {
    const l = S.leads.find((x) => x.id === btn.dataset.id); if (!l) return;
    // The card may already exist (made automatically once fully paid); start the form from it.
    const { data: have } = await sb.from('warranty_cards').select('*').eq('lead_id', l.id).maybeSingle();
    const start = have?.done_on || new Date(new Date(l.completed_at || Date.now()).getTime() + 330 * 60_000).toISOString().slice(0, 10);
    const services = [svcName(l.service_id), ...(l.addons || []).map((x) => svcName(x))].filter((x) => x && x !== '—').join(' + ');
    const pick = await askWarranty({ excludes: have?.excludes || '', days: have?.days || WARRANTY_DAYS, covers: have?.covers || (services ? services + ' (workmanship)' : ''), start, issued: !!have });
    if (!pick) return;
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Making card…';
    const { data, error } = await sb.functions.invoke('warranty-card', { body: { lead_id: l.id, days: pick.days, covers: pick.covers, excludes: pick.excludes } });
    btn.disabled = false; btn.textContent = old;
    if (error || !data || data.error) { let msg = data && data.error; if (!msg && error && error.context && error.context.json) { try { msg = (await error.context.json()).error; } catch (x) { /* ignore */ } } return toast('Could not make the card: ' + (msg || (error && error.message) || 'try again')); }
    const first = String(l.name).split(' ')[0], until = new Date(data.valid_until + 'T12:00:00+05:30').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    window.open(waLink(l.phone, `Hi ${first}, thank you. Your Mechanix Pro ${bkg(l)} is fully paid and your service warranty card is ready. It covers ${data.covers || 'the service work'}${data.excludes ? ' (not covered: ' + data.excludes + ')' : ''} for ${data.days} days, valid until ${until}. Open and verify it here: ${data.url}`), '_blank', 'noopener');
    await audit('warranty_card_shared', { ref: l.ref, code: data.code, days: data.days }); toast('Card ready. WhatsApp is open with the message.');
  },
  iselMode() { S.imode = !S.imode; S.isel.clear(); render(); },
  iselAll() { registerRows().forEach((r) => S.isel.add(r.lead_id)); render(); },
  async iselDelete() {
    const ids = [...S.isel]; if (!ids.length) return;
    const reason = await askReason(`Delete ${ids.length} invoice${ids.length === 1 ? '' : 's'}?`, 'Why are they being deleted? They are hidden from the register and sales, not erased, and can be restored.', 'Delete');
    if (!reason) return; let done = 0, failed = 0;
    for (const id of ids) { const { error } = await sb.rpc('void_invoices', { p_lead: id, p_reason: reason }); if (error) failed++; else done++; }
    await audit('invoices_deleted', { count: done, failed, reason }); S.isel.clear(); S.imode = false; await loadInvoices();
    toast(failed ? `${done} deleted, ${failed} could not be deleted` : `${done} invoice${done === 1 ? '' : 's'} deleted`); render();
  },
  invxOpen() { const b = $('#invxBox'); if (!b) return; b.hidden = !b.hidden; if (!b.hidden) b.scrollIntoView({ block: 'nearest' }); },
  invxAddRow() { $('#ix-rows').insertAdjacentHTML('beforeend', invEditRow('', '')); $('#ix-rows').lastElementChild.querySelector('input').focus(); },
  async invxSave() {
    const l = invLead(); if (!l || !detailsOk(l)) return;
    if (!(await ensureInvNo(l))) return;
    const lines = [...document.querySelectorAll('#ix-rows .ie-row')].map((r) => ({ name: r.querySelector('[data-ie=name]').value.trim(), amount: parseFloat(r.querySelector('[data-ie=amount]').value) })).filter((x) => x.name || x.amount);
    if (!lines.length) return toast('Add at least one item');
    if (lines.some((x) => !x.name)) return toast('Give every amount an item name');
    if (lines.some((x) => !(x.amount >= 0) || x.amount > 1000000)) return toast('Check the amounts');
    const key = nextDocKey(S.invoicesAll.filter((r) => r.lead_id === l.id)); if (!key) return toast('This booking has the most invoices it can hold');
    const rate = [0, 5, 12, 18].includes(+$('#ix-rate').value) ? +$('#ix-rate').value : 18, bs = $('#ix-basis').value === 'incl' ? 'incl' : 'excl';
    const customer = S.customers.find((c) => c.id === l.customer_id) || null;
    const inv = buildInvoice({ ...withBike(l), service_id: null, addons: [], big_bike: false, coupon_discount: 0, extra_discount: 0, paid_amount: 0, invoice_override: { basis: bs, rate, lines } }, S.services, { customer, bike: bikeOf(l) });
    if (!inv.lines.length) return toast('Add at least one item');
    inv.number = inv.number + '-' + key; inv.docKey = key; inv.note = ($('#ix-note').value || '').trim().slice(0, 200);
    const row = snapshotRow({ invoice: inv, lead: l, customer, mechanic: mechFor(l), via: 'print', basis: basis(), revision: 1, now: new Date().toISOString() });
    const { error } = await sb.from('invoices').insert(row); if (error) return toast('Could not save the invoice: ' + error.message);
    await learnItems(lines); await audit('invoice_extra_created', { ref: l.ref, number: inv.number, total: inv.total }); toast('Invoice ' + inv.number + ' created'); await loadInvoices();
    $('#inv')?.remove(); openLead(l.id, true); if (['sales', 'invoices', 'custbook'].includes(S.tab)) render();
  },
  async openExtra(btn) { const r = S.invoicesAll.find((x) => x.id === btn.dataset.id); if (r) await openExtraInvoice(r); },
  async invSaveDetails() {
    const l = invLead(); if (!l) return;
    const name = $('#cdn-name').value.trim(), phone = $('#cdn-phone').value.replace(/\D/g, '').slice(-10), reg = $('#cdn-reg').value.replace(/[^A-Za-z0-9]/g, '').toUpperCase(), email = $('#cdn-email').value.trim().toLowerCase();
    if (name.length < 2) return toast('Add the customer name');
    if (!/^[6-9]\d{9}$/.test(phone)) return toast('Add a 10-digit mobile number');
    if (reg.length < 4 || reg.length > 12) return toast('Add the vehicle number, letters and digits only, for example KA05MQ1234');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Check the email, or leave it empty');
    try { await persistDetails(l, { name, phone, reg, email });
    } catch (e) { return toast('Could not save the details: ' + (e.message || 'try again')); }
    toast('Details saved'); const kept = keepInvoiceEdits(); await Promise.all([loadLeads(), loadPeople()]); await openInvoice(S.leads.find((x) => x.id === l.id), { quick: true }); restoreInvoiceEdits(kept);
  },
  invDelRow(btn) { btn.closest('.ie-row').remove(); },
  async invSaveEdit() {
    const l = invLead(); if (!l || !detailsOk(l)) return;
    const lines = [...document.querySelectorAll('#ie-rows .ie-row')].map((r) => ({ name: r.querySelector('[data-ie=name]').value.trim(), amount: parseFloat(r.querySelector('[data-ie=amount]').value) })).filter((x) => x.name || x.amount);
    if (!lines.length) return toast('Add at least one item');
    if (lines.some((x) => !x.name)) return toast('Give every amount an item name');
    if (lines.some((x) => !(x.amount >= 0) || x.amount > 1000000)) return toast('Check the amounts');
    const override = { basis: $('#ie-basis').value === 'incl' ? 'incl' : 'excl', rate: [0, 5, 12, 18].includes(+$('#ie-rate').value) ? +$('#ie-rate').value : 18, lines: lines.map((x) => ({ name: x.name.slice(0, 80), amount: Math.round(x.amount * 100) / 100 })) };
    const { error } = await sb.from('leads').update({ invoice_override: override }).eq('id', l.id);
    if (error) return toast('Could not save the invoice: ' + error.message);
    await learnItems(override.lines); await audit('invoice_edited', { ref: l.ref, basis: override.basis, rate: override.rate, lines: override.lines.length }); toast('Invoice updated');
    await loadLeads(); openInvoice(S.leads.find((x) => x.id === l.id), { quick: true });
  },
  async invResetEdit() {
    const l = invLead(); if (!l) return;
    const { error } = await sb.from('leads').update({ invoice_override: null }).eq('id', l.id);
    if (error) return toast('Could not reset the invoice: ' + error.message);
    await audit('invoice_reset', { ref: l.ref }); toast('Back to package prices');
    await loadLeads(); openInvoice(S.leads.find((x) => x.id === l.id), { quick: true });
  },
  async invDiscount() {
    const l = invLead(); if (!l) return;
    const v0 = buildInvoice({ ...l, extra_discount: 0 }, S.services), left = Math.round((v0.subtotal - v0.couponDiscount) * 100) / 100;
    const raw = parseFloat($('#inv-disc').value) || 0, kind = $('#inv-disc-kind').value;
    if (raw < 0) return toast('The discount cannot be negative');
    const amount = Math.min(Math.round(kind === 'pct' ? (left * Math.min(100, raw)) / 100 : raw), Math.round(left));
    const note = $('#inv-disc-note').value.trim().slice(0, 80) || null;
    const { error } = await sb.from('leads').update({ extra_discount: amount, extra_discount_note: amount ? note : null }).eq('id', l.id);
    if (error) return toast('Could not save the discount: ' + error.message);
    await audit('invoice_discount', { ref: l.ref, amount, note }); toast(amount ? 'Discount of ' + rupee(amount) + ' applied' : 'Discount removed');
    await loadLeads(); openInvoice(S.leads.find((x) => x.id === l.id), { quick: true });
  },
  async invEmail(btn) {
    const l = invLead(); if (!l || !detailsOk(l)) return;
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Sending…';
    const { data, error } = await sb.functions.invoke('send-invoice', { body: { lead_id: l.id } });
    btn.disabled = false; btn.textContent = old;
    if (!(error || !data || data.error)) await saveInvoiceCopy(l, 'email');
    toast(error || !data || data.error ? 'Could not send: ' + ((data && data.error) || (error && error.message) || 'try again') : 'Invoice emailed to the customer and saved in Invoices');
  },
  invClose() { $('#inv')?.remove(); S.invLead = null; },
  invExtraPrint() { window.print(); },
  async pickedUp() {
    const l = S.leads.find((x) => x.id === S.open); if (!l) return;
    if (!confirm('Tell the customer their vehicle has been picked up? An email is sent if the customer has an email saved.')) return;
    const { data, error } = await sb.functions.invoke('booking-notice', { body: { lead_id: l.id, kind: 'picked_up' } });
    if (error || !data || data.error) return toast('Could not send: ' + ((data && data.error) || (error && error.message) || 'try again'));
    toast(data.emailed ? 'Pickup email sent to the customer.' : data.has_email ? 'Pickup noted. The email could not be sent.' : 'Pickup noted. No customer email saved, so use Share pickup on WhatsApp.');
  },
  // The step bar's button. Each step uses the action the panel already had; stepGuard says why a jump is refused.
  async stepCall() {
    const l = leadOf(S.open); if (!l) return;
    const upd = {}; if (!l.crm_first_contact_at) upd.crm_first_contact_at = new Date().toISOString(); if (l.status === 'new') upd.status = 'contacted';
    if (!Object.keys(upd).length) return;
    const { error } = await sb.from('leads').update(upd).eq('id', l.id);
    if (error) return toast('Could not save the call: ' + error.message);
    await audit('lead_step', { ref: l.ref, step: 'called' }); await loadLeads(); renderList(); openLead(l.id, true);
  },
  async stepNext(btn) {
    const l = leadOf(S.open); if (!l) return;
    const key = btn.getAttribute('data-key'), a = stepAction(l);
    if (!a || a.key !== key) return toast('That is no longer the next step.');
    const g = stepGuard(l, key); if (!g.ok) return toast(g.error);
    if (key === 'resend_link') return flow.actions.payLink(l);
    if (key === 'assign') return flow.actions.assignPick(l);
    if (key === 'confirm') return ACT.giveId();
    if (key === 'schedule') return ACT.confirmBooking();
    if (key === 'done') return flow.deliveryDialog(l, 'done');   // the same dialog and database function as Delivery management
    const upd = { status: 'quoted' };
    if (!l.crm_first_contact_at) upd.crm_first_contact_at = new Date().toISOString();
    const { error } = await sb.from('leads').update(upd).eq('id', l.id);
    if (error) return toast('Could not update: ' + error.message);
    await audit('lead_step', { ref: l.ref, step: key });
    if (key === 'quote') { S.dt = 'money'; toast('Marked quote sent. Send the payment link or WhatsApp the quote.'); } else toast(bid(l) + ': done');
    await loadLeads(); if (upd.status === 'completed') await autoInvoiceFor(l.id); render(); openLead(l.id, true);
  },
  // Give the booking ID without emailing anyone. The database gives the same ID again if it already has one, and writes who did it to the history.
  async giveId() {
    const l = leadOf(S.open); if (!l) return;
    const { data, error } = await sb.rpc('confirm_booking', { p_lead: l.id });
    if (error) return toast('Could not give an ID: ' + error.message);
    toast('Booking ID ' + data + ' given'); await loadLeads(); openLead(l.id, true);
  },
  async markJunk() {
    const l = leadOf(S.open); if (!l) return;
    const reason = prompt('Mark ' + l.name + ' as junk? It is kept as data but left out of follow-ups, reminders, totals and reports, and you can restore it.\n\nWhy is it junk? (optional, no ID or card numbers)', '');
    if (reason === null) return;
    const { error } = await sb.rpc('mark_lead_junk', { p_lead: l.id, p_reason: reason || null });
    if (error) return toast('Could not mark as junk: ' + error.message);
    toast('Marked as junk'); await loadLeads(); render(); openLead(l.id, true);
  },
  async setVehicle(v) {
    const l = leadOf(S.open); if (!l) return;
    const { error } = await sb.rpc('set_lead_vehicle', { p_lead: l.id, p_vehicle: v });
    if (error) return toast('Could not change the vehicle: ' + error.message);
    toast('Vehicle set to ' + VEHICLE_LABEL[v]); await loadLeads(); render(); openLead(l.id, true);
  },
  async restoreJunk() {
    const l = leadOf(S.open); if (!l) return;
    if (!confirm('Restore ' + l.name + ' to its earlier stage?')) return;
    const { data, error } = await sb.rpc('restore_lead_junk', { p_lead: l.id });
    if (error) return toast('Could not restore: ' + error.message);
    toast('Restored to ' + (LABEL[data] || data)); await loadLeads(); render(); openLead(l.id, true);
  },
  async confirmBooking() {
    const l = S.leads.find((x) => x.id === S.open);
    if (!l.mechanic_id && !l.garage_id && !confirm('No garage is assigned yet. Confirm without one?')) return;
    const { data, error } = await sb.functions.invoke('confirm-booking', { body: { lead_id: l.id } });
    if (error || !data || data.error) return toast('Could not confirm: ' + ((data && data.error) || (error && error.message) || 'try again'));
    toast(data.emailed ? 'Confirmed. Email sent to the customer.' : data.has_email ? 'Confirmed. Email could not be sent.' : 'Confirmed. This customer gave no email.');
    await loadLeads(); renderList(); openLead(l.id, true);
  },
  async payLink() {
    const l = S.leads.find((x) => x.id === S.open), amount = parseInt($('#pa').value, 10);
    if (!(amount > 0)) return toast('Enter an amount');
    const { data, error } = await sb.functions.invoke('payment-link', { body: { lead_id: l.id, amount } });
    // supabase-js hides the body of a non-2xx answer inside error.context, so read the real reason from there.
    const why = data?.error || (error?.context?.json ? (await error.context.json().catch(() => null))?.error : '') || '';
    if (error || data?.error) return toast('Could not create link: ' + (why || (error && error.message) || 'try again'));
    toast(data.whatsapp_sent ? 'Payment link sent on WhatsApp' + (data.emailed ? ' and email' : '') : data.emailed ? 'Link emailed to the customer. To send on WhatsApp too, tap Send link on WhatsApp.' : data.has_email ? 'Link created, but the email could not be sent. Tap Send link on WhatsApp.' : 'Link created. No email on file and WhatsApp automation is not connected, so tap Send link on WhatsApp.'); await loadLeads(); openLead(l.id, true);
  },
  needPartner() { const l = S.leads.find((x) => x.id === S.open); toast(l && (l.mechanic_id || l.garage_id) ? 'No phone number is saved for the mechanic or garage. Add it in Mechanics or Garages.' : 'Nobody is assigned to this booking yet. Assign a mechanic or garage first (Partner tab).'); },
  async askPay(btn) {
    const l = S.leads.find((x) => x.id === S.open), amount = parseInt(btn && btn.dataset ? btn.dataset.left : '', 10);
    if (!l || !(amount > 0)) return toast('Nothing is left to pay');
    const { data, error } = await sb.functions.invoke('payment-link', { body: { lead_id: l.id, amount, send_whatsapp: false } });
    const why = data?.error || (error?.context?.json ? (await error.context.json().catch(() => null))?.error : '') || '';
    if (error || data?.error) return toast('Could not create the payment link: ' + (why || (error && error.message) || 'try again'));
    await loadLeads(); const l2 = S.leads.find((x) => x.id === l.id);
    const text = l2 && l2.payment_link ? customerPayLinkMessage({ name: l2.name, bookingId: l2.booking_id, amount, url: l2.payment_link }) : '';
    const wa = text ? tellUrl(l2.phone, text) : null;
    if (wa) { const w = window.open(wa, '_blank', 'noopener'); toast(w ? 'Payment link ready. WhatsApp is open with the message.' : 'Payment link ready. Tap "Share payment link on WhatsApp" to send it.'); } else toast('Payment link created, but there is no phone to message.');
    openLead(l.id, true);
  },
  async emailLink() {
    const l = S.leads.find((x) => x.id === S.open), amount = parseInt($('#pa').value, 10), email = $('#pe').value.trim();
    if (!(amount > 0)) return toast('Enter an amount');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast('Enter the customer email first');
    const { data, error } = await sb.functions.invoke('payment-link', { body: { lead_id: l.id, amount, email, resend: true, send_whatsapp: false } });
    const why = data?.error || (error?.context?.json ? (await error.context.json().catch(() => null))?.error : '') || '';
    if (error || data?.error) return toast('Could not email the link: ' + (why || (error && error.message) || 'try again'));
    toast(data.emailed ? 'Payment link emailed to ' + email : 'Link is ready but the email could not be sent. Tap Send link on WhatsApp instead.');
    await loadLeads(); await loadPeople(); openLead(l.id, true);
  },
  async markPaid() {
    const l = S.leads.find((x) => x.id === S.open), amount = parseInt($('#pa').value, 10);
    if (!(amount > 0)) return toast('Enter the amount received');
    const r = buildEntry('payment', { amount, by: $('#pby')?.value || 'company_manual', method: 'Cash or transfer', on: todayIST() }, { today: todayIST(), lead: l });
    if (!r.ok) return toast(r.error);
    if (!confirm(`Record ${rupee(amount)} received by ${r.entry.collected_by === 'mechanic' ? (l.mechanic_id ? 'the mechanic' : 'the garage') : 'the company'} for ${bid(l)}?`)) return;
    const { error } = await sb.from('ledger_entries').insert({ ...r.entry, ...(r.entry.collected_by === 'mechanic' && !l.mechanic_id ? { note: ('Collected by garage ' + (l.garage_name || '') + (r.entry.note ? '. ' + r.entry.note : '')).slice(0, 200) } : {}), created_by: S.me.user_id });
    if (error) return toast(error.message);
    if (!['paid', 'scheduled', 'completed'].includes(l.status)) await sb.from('leads').update({ status: 'paid' }).eq('id', l.id);
    await audit('marked_paid_manually', { ref: l.ref, amount }); toast('Payment recorded'); await Promise.all([loadLedger(), loadLeads()]); openLead(l.id, true);
  },
  newLead() { openNewBooking(); },
  dateToday() { const d = todayIST(); const on = S.fFrom === d && S.fTo === d; S.fFrom = S.fTo = on ? '' : d; render(); },
  dateTomorrow() { const d = addDays(todayIST(), 1); const on = S.fFrom === d && S.fTo === d; S.fFrom = S.fTo = on ? '' : d; render(); },
  dateClear() { S.fFrom = S.fTo = ''; render(); },
  filtersReset() { S.fFrom = S.fTo = ''; S.vehicle = ''; S.assign = 'all'; S.status = defaultPill(S.tab); S.q = ''; render(); },
  newBookingForCustomer() { const c = S.customers.find((x) => x.id === S.openCust); if (c) openNewBooking(c); },
  async saveNewBooking() {
    const v = (id) => ($('#' + id)?.value ?? '');
    const f = { name: v('nb-name'), phone: v('nb-phone'), email: v('nb-email'), source: v('nb-source'), status: v('nb-status'), brand: v('nb-brand'), model: v('nb-model'), nickname: v('nb-nick'), regNo: v('nb-reg'), ...engineRead('nb'),
      service: v('nb-service'), addons: [...document.querySelectorAll('[data-nb-addon]:checked')].map((x) => x.dataset.nbAddon), area: v('nb-area'), pincode: v('nb-pin'), address: v('nb-addr'), place: v('nb-place'),
      date: v('nb-date'), slot: v('nb-slot'), time: v('nb-time'), km: v('nb-km'), note: v('nb-note'), whatsapp: $('#nb-wa').checked, reminder: $('#nb-rem').checked };
    const r = buildNewBooking(f, { services: S.services, today: new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10) });
    if (r.error) return toast(r.error);
    const cust = { phone: r.customer.phone, name: r.customer.name }; if (r.customer.email) cust.email = r.customer.email;
    const { data: c, error: ce } = await sb.from('customers').upsert(cust, { onConflict: 'phone' }).select('id').single();
    if (ce) return toast(ce.message);
    let bikeId = null;
    if (r.bike) { const { data: b } = await sb.from('bikes').insert({ customer_id: c.id, ...r.bike }).select('id').single(); bikeId = b?.id ?? null; }
    let adUtm = null; const refc = v('nb-ref').trim().toUpperCase();
    if (refc) { const { data: ck } = await sb.from('ad_clicks').select('utm').eq('code', refc).maybeSingle(); if (!ck) return toast('That ref code was not found. Check it, or leave it empty.'); adUtm = ck.utm; }
    const { data, error } = await sb.from('leads').insert({ ...r.lead, ...(adUtm ? { utm: adUtm } : {}), customer_id: c.id, bike_id: bikeId }).select('id').single();
    if (error) return toast(error.message);
    await audit('lead_created', { phone_last4: r.customer.phone.slice(-4), source: r.lead.source });
    toast('Booking added'); await loadLeads(); S.tab === 'leads' ? renderList() : render(); openLead(data.id);
  },
  csv() {
    const rows = [['Booking ID', 'Created', 'Name', 'Phone', 'Source', 'Area', 'Service', 'Estimate', 'Date', 'Slot', 'Status', 'Assigned to', 'Paid', 'UTM source', 'UTM campaign']].concat(filtered().map((l) => [l.booking_id || '', l.created_at, l.name, l.phone, l.source, l.area, svcName(l.service_id), l.est_total, l.preferred_date, l.preferred_slot, LABEL[l.status], isAssigned(l) ? (l.garage_name || S.mechanics.find((x) => x.id === l.mechanic_id)?.name || 'Technician') : 'To be assigned', l.paid_amount, l.utm?.utm_source, l.utm?.utm_campaign]));
    const csv = rows.map((r) => r.map((c) => { c = String(c ?? ''); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mechanixpro-bookings-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    audit('exported_csv', { rows: rows.length - 1 });
  },
  async saveIncludes(btn) {
    const id = btn.dataset.id, list = $('#inc-' + id).value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20);
    if (!list.length) return toast('Add at least one item');
    const { error } = await sb.from('services').update({ includes: list }).eq('id', id);
    if (error) return toast(isOwner() ? error.message : 'Only the owner can change this');
    await audit('includes_updated', { id, items: list.length }); toast('Saved. Customers see it now'); await loadServices(); render();
  },
  async addPrice() {
    const name = $('#np-name').value.trim(), kind = $('#np-kind').value === 'addon' ? 'addon' : 'service', price = parseInt($('#np-price').value, 10), description = $('#np-desc').value.trim() || null;
    if (name.length < 3) return toast('Give the option a name'); if (!(price >= 0 && price < 100000)) return toast('Check the price');
    let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'option'; if (S.services.some((x) => x.id === id)) id += String(Date.now()).slice(-3);
    const sort = Math.max(0, ...S.services.map((x) => x.sort || 0)) + 1;
    const { error } = await sb.from('services').insert({ id, kind, name, price, description, sort, active: true });
    if (error) return toast(isOwner() ? error.message : 'Only the owner can add options');
    await audit('price_added', { id, name, kind, price }); toast('Option added'); await loadServices(); render();
  },
  async saveTierPrices() {
    const changes = [...document.querySelectorAll('#tierCard [data-tier]')].map((i) => ({ id: i.dataset.tier, was: Number(i.dataset.was), price: parseInt(i.value, 10) })).filter((c) => c.price !== c.was);
    if (!changes.length) return toast('No price was changed');
    if (changes.some((c) => !(c.price >= 0 && c.price <= 100000))) return toast('Check the prices: each must be a whole number from 0 to 1,00,000');
    for (const c of changes) { const { error } = await sb.from('services').update({ price: c.price }).eq('id', c.id); if (error) return toast(canPrice() ? error.message : 'Only the owner can change prices'); }
    await audit('tier_prices_updated', { changes }); toast(changes.length === 1 ? 'Price saved and live' : changes.length + ' prices saved and live'); await loadServices(); render();
  },
  async savePrice(btn) {
    const id = btn.dataset.id, tr = btn.closest('tr');
    const upd = { name: $('[data-k=name]', tr).value.trim(), price: parseInt($('[data-k=price]', tr).value, 10), active: $('[data-k=active]', tr).checked };
    if (!upd.name || !(upd.price >= 0)) return toast('Check name and price');
    const { error } = await sb.from('services').update(upd).eq('id', id);
    if (error) return toast(canPrice() ? error.message : 'Only the owner can change prices');
    await audit('price_updated', { id, ...upd }); toast('Price live on the website'); loadServices();
  },
  async saveAutoAssign() {
    const on = $('#aa-on').checked, mx = parseInt($('#aa-max').value, 10), km = parseFloat($('#aa-km').value);
    if (!(mx >= 1 && mx <= 50)) return toast('Open jobs per garage must be 1 to 50');
    if (!(km >= 1 && km <= 200)) return toast('Radius must be 1 to 200 km');
    const { data, error } = await sb.from('settings').update({ value: { enabled: on, max_open_jobs: mx, radius_km: km } }).eq('key', 'auto_assign_garage').select('key');
    if (error) return toast(isOwner() ? error.message : 'Only the owner can change settings');
    if (!data || !data.length) return toast(isOwner() ? 'Setting not found. Apply the latest database update first.' : 'Only the owner can change settings');
    await audit('settings_updated', { keys: ['auto_assign_garage'], enabled: on }); await loadSettings(); toast(on ? 'Automatic assignment is on' : 'Automatic assignment is off');
    if (typeof render === 'function') render();
  },
  async saveSettings() {
    const pairs = { doorstep_pct: Math.min(100, Math.max(0, parseInt($('#st-door').value, 10) || 30)), garage_pct: Math.min(100, Math.max(0, parseInt($('#st-garage').value, 10) || 30)), hsn_code: String($('#st-hsn').value || '').replace(/[^0-9]/g, '').slice(0, 8), ai_enabled: $('#st-ai').checked, quiet_hours: { start: parseInt($('#st-q1').value, 10), end: parseInt($('#st-q2').value, 10) }, business_info: { ...(S.settings.business_info || {}), hours: $('#st-hours').value.trim(), areas: $('#st-areas').value.trim(), warranty: $('#st-war').value.trim() } };
        for (const [key, value] of Object.entries(pairs)) { let { data: hit, error } = await sb.from('settings').update({ value }).eq('key', key).select('key'); if (!error && !(hit && hit.length)) ({ error } = await sb.from('settings').insert({ key, value })); if (error) return toast(isOwner() ? error.message : 'Only the owner can change settings'); }
    await audit('settings_updated', { keys: Object.keys(pairs) }); await loadSettings(); toast('Settings saved');
  },
};

const gstOf = (price) => { const p = Number(price) || 0, g = Math.round(p * 18) / 100; return { gst: rupee2(g), total: rupee2(p + g) }; };
function prices() { return pricesBase() + itemsCard(); }
function tierMatrixCard() {
  const rows = packageMatrix(S.services), dis = canPrice() ? '' : ' disabled', big = S.services.find((x) => x.id === 'bigbike');
  if (!rows.length) return '';
  const cell = (row, fallback) => row ? `<td><input data-tier="${esc(row.id)}" data-was="${esc(row.price)}" inputmode="numeric" maxlength="6" value="${esc(row.price)}" aria-label="${esc(row.name)} price"${dis}></td>` : `<td class="muted tiny">${fallback}</td>`;
  const body = rows.map((r) => `<tr><td><b>${esc(r.name)}</b></td>${cell(r.std, '')}${cell(r.mid, 'Same as up to 149cc')}${r.big ? cell(r.big, '') : `<td class="muted tiny">${r.mid ? rupee(Number(r.mid.price) + (big ? Number(big.price) : 300)) : rupee(Number(r.std.price) + (big ? Number(big.price) : 300))} (150 to 250cc price plus the surcharge)</td>`}</tr>`).join('');
  return `<div class="card tbl" id="tierCard" style="margin-bottom:14px"><h3 style="margin:0 0 4px">Package prices by engine size</h3><p class="tiny muted" style="margin:0 0 10px">The price a customer or the team sees for a package follows the engine size picked in the booking. Prices are before GST. Basic, General and Full have one price per size; other services have one price.</p>
    <table class="ptable"><thead><tr><th>Package</th><th>Up to 149cc</th><th>150 to 250cc</th><th>251 to 500cc</th></tr></thead><tbody>${body}${big ? `<tr><td><b>${esc(big.name)}</b> <span class="tiny muted">(added when the large size has no price of its own)</span></td><td colspan="2">${'<input data-tier="bigbike" data-was="' + esc(big.price) + '" inputmode="numeric" maxlength="6" value="' + esc(big.price) + '" aria-label="Big bike surcharge"' + dis + '>'}</td><td></td></tr>` : ''}</tbody></table>
    ${canPrice() ? '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" type="button" data-act="saveTierPrices">Save package prices</button></div>' : ''}</div>`;
}
function pricesBase() {
  return `<h1>Prices</h1><p class="muted">Prices are shown <b>before GST</b>. GST at 18% is added on the final invoice. Changes go live on the website and in AI replies immediately.${canPrice() ? '' : ' Only the owner can edit.'}</p>
  ${tierMatrixCard()}<div class="card tbl"><table class="ptable"><thead><tr><th>Item</th><th>Type</th><th>Price ₹ (before GST)</th><th>GST 18%</th><th>With GST</th><th>Live</th><th></th></tr></thead><tbody>${S.services.map((s) => `<tr><td><input data-k="name" value="${esc(s.name)}" aria-label="Name"${canPrice() ? '' : ' disabled'}></td><td>${({ service: 'Service', addon: 'Add-on', fee: 'Fee' })[s.kind] ?? s.kind}</td><td><input data-k="price" inputmode="numeric" value="${s.price}" style="width:100px" aria-label="Price"${canPrice() ? '' : ' disabled'}></td><td class="gstc">${gstOf(s.price).gst}</td><td class="totc"><b>${gstOf(s.price).total}</b></td><td><input type="checkbox" data-k="active"${s.active ? ' checked' : ''} aria-label="Live"${canPrice() ? '' : ' disabled'}></td><td>${canPrice() ? `<button class="btn btn-ghost btn-sm" type="button" data-act="savePrice" data-id="${esc(s.id)}">Save</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  ${isOwner() ? `<div class="card" style="margin-top:14px"><h3>Add an option</h3><p class="tiny muted" style="margin:0 0 8px">A new service or add-on. It appears in the booking choices and on the website after the next site update. The price is before GST.</p>
    <div class="inv-adjust-row"><input id="np-name" maxlength="80" placeholder="Name, for example Chain set fitted" aria-label="Name"><select id="np-kind" aria-label="Type"><option value="service">Service</option><option value="addon">Add-on</option></select><input id="np-price" inputmode="numeric" maxlength="6" placeholder="Price ₹ before GST" aria-label="Price before GST"></div>
    <input id="np-desc" maxlength="160" placeholder="One line shown to customers (optional)" aria-label="Description" style="margin-top:8px"><div style="margin-top:10px"><button class="btn btn-primary btn-sm" type="button" data-act="addPrice">Add option</button></div></div>` : ''}
  <h2 style="font-size:24px;margin:28px 0 6px">What is included</h2><p class="muted">Shown to customers while they choose a service, one item per line. It also feeds the services page after the next site update.</p>
  ${S.services.filter((x) => x.kind === 'service').map((x) => `<details class="card" style="margin-bottom:10px"><summary style="font-weight:600">${esc(x.name)} <span class="muted" style="font-weight:400">· ${(x.includes || []).length} items</span></summary><label class="label" for="inc-${esc(x.id)}">One item per line</label><textarea id="inc-${esc(x.id)}" rows="6"${isOwner() ? '' : ' disabled'}>${esc((x.includes || []).join('\n'))}</textarea>${isOwner() ? `<button class="btn btn-ghost btn-sm" style="margin-top:10px" type="button" data-act="saveIncludes" data-id="${esc(x.id)}">Save</button>` : ''}</details>`).join('')}`;
}
function settings() {
  const st = S.settings, aa = st.auto_assign_garage || {}, bi = st.business_info || {}, q = st.quiet_hours || { start: 21, end: 9 }, dis = isOwner() ? '' : ' disabled';
  return `<h1>Settings</h1><div class="split2"><div class="card"><h3>WhatsApp automation</h3>
  <label class="check"><input type="checkbox" id="st-ai"${st.ai_enabled !== false ? ' checked' : ''}${dis}><span><b>AI replies and reminders on</b><br><span class="tiny muted">Turn off to answer every chat yourself.</span></span></label>
  <p class="tiny muted" style="margin:10px 0 0">The checkup and quote fee, the new customer slot fee and the above-180cc surcharge are edited in the <b>Prices</b> tab, so every page shows the same number.</p>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label class="label" for="st-q1">No messages after (hour)</label><input id="st-q1" type="number" min="0" max="23" value="${q.start}"${dis}></div><div><label class="label" for="st-q2">Resume at (hour)</label><input id="st-q2" type="number" min="0" max="23" value="${q.end}"${dis}></div></div></div>
  <div class="card" id="auto-assign"><h3>Automatic assignment</h3>
  <label class="check"><input type="checkbox" id="aa-on"${aa.enabled === true ? ' checked' : ''}${dis}><span><b>Auto-assign paid bookings to a garage</b><br><span class="tiny muted">Crew can still assign by hand to a garage or a mechanic at any time.</span></span></label>
  <label class="label" for="aa-max">Most open jobs per garage</label><input id="aa-max" type="number" inputmode="numeric" min="1" max="50" value="${esc(aa.max_open_jobs ?? 3)}"${dis}>
  <label class="label" for="aa-km">Radius from the garage (km)</label><input id="aa-km" type="number" inputmode="decimal" min="1" max="200" value="${esc(aa.radius_km ?? 15)}"${dis}>
  <p class="small" id="aa-state" role="status" style="margin:10px 0 0">Now: <b>${aa.enabled === true ? 'On' : 'Off'}</b>, up to ${esc(aa.max_open_jobs ?? 3)} open jobs per garage, within ${esc(aa.radius_km ?? 15)} km.</p>
  ${isOwner() ? '<button class="btn btn-primary" style="margin-top:10px" type="button" data-act="saveAutoAssign">Save automatic assignment</button>' : '<p class="tiny muted">Only the owner can change this.</p>'}</div>
  <div class="card"><h3>Mechanic payouts</h3><p class="small muted" style="margin:0 0 8px">Each mechanic's usual percentage is set on their own page. These are the standard rates.</p>
  <label class="label" for="st-door">Mechanic's share on doorstep jobs, when a mechanic has no rate of their own (%)</label><input id="st-door" inputmode="numeric" maxlength="3" value="${esc(st.doorstep_pct ?? 30)}"${dis}>
  <label class="label" for="st-garage">Share on in-garage jobs (%)</label><input id="st-garage" inputmode="numeric" maxlength="3" value="${esc(st.garage_pct ?? 30)}"${dis}>
  <label class="label" for="st-hsn">SAC / HSN code printed on invoices (confirm the code with your accountant; leave empty to print none)</label><input id="st-hsn" maxlength="12" inputmode="numeric" autocomplete="off" value="${esc(st.hsn_code || '')}"${dis}>
  <p class="tiny muted" style="margin:8px 0 0">The share is always worked out on the service amount before GST. GST is kept aside. You can still change the percentage for one job, and add a plus or minus adjustment, from the booking.</p></div>
  <div class="card"><h3>What the AI tells customers</h3><label class="label" for="st-hours">Hours</label><input id="st-hours" value="${esc(bi.hours || '')}"${dis}><label class="label" for="st-areas">Areas served</label><textarea id="st-areas" rows="3"${dis}>${esc(bi.areas || '')}</textarea><label class="label" for="st-war">Warranty</label><input id="st-war" value="${esc(bi.warranty || '')}"${dis}></div></div>
  ${isOwner() ? '<button class="btn btn-primary" style="margin-top:16px" type="button" data-act="saveSettings">Save settings</button>' : '<p class="muted">Only the owner can change settings.</p>'}`;
}
/* ---------- offers (marketing email to customers who asked for it) ---------- */
const eligibleCustomers = () => S.customers.filter((c) => c.email && c.email_marketing_consent === true && !c.email_unsubscribed_at && !c.blocked);
function offers() {
  if (!isOwner()) return '<h1>Offers</h1><p class="muted">Only the owner can send offer emails.</p>';
  const n = eligibleCustomers().length, d = S.offerDraft || {};
  return `<h1>Offers</h1><p class="muted">Email an offer to customers who ticked "email me offers". Everyone gets their own unsubscribe link. Always send yourself a test first.</p>
  <div class="card"><label class="label" for="ofs">Subject</label><input id="ofs" maxlength="120" value="${esc(d.subject || '')}">
  <label class="label" for="ofh">Headline inside the email</label><input id="ofh" maxlength="120" value="${esc(d.headline || '')}">
  <label class="label" for="ofb">Message (leave a blank line between paragraphs)</label><textarea id="ofb" rows="6" maxlength="2000">${esc(d.body || '')}</textarea>
  <label class="label" for="oft">Button text (optional)</label><input id="oft" maxlength="40" value="${esc(d.ctaText || 'Build your service')}">
  <label class="label" for="ofu">Button link (optional, must start with https://)</label><input id="ofu" maxlength="300" value="${esc(d.ctaUrl || 'https://mechanixpro.in/book/')}">
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-ghost" type="button" data-act="offerTest">Send a test to me</button><button class="btn btn-primary" type="button" data-act="offerSend"${n ? '' : ' disabled'}>Send to ${n} customer${n === 1 ? '' : 's'}</button></div>
  <p class="tiny muted" id="offerMsg" role="status" style="margin-top:8px">${n ? '' : 'No customer has asked for offers yet.'}</p></div>`;
}
function offerForm() {
  S.offerDraft = { subject: $('#ofs').value, headline: $('#ofh').value, body: $('#ofb').value, ctaText: $('#oft').value, ctaUrl: $('#ofu').value };
  return { ...S.offerDraft };
}
/* ---------- issues, refunds and warranty ---------- */
const WARRANTY_DAYS = 30;
function issues() {
  const rows = issueRows(S.issues, S.leads, S.ifilter);
  const table = rows.length ? `<div class="iss-tablewrap"><table class="grid iss-table"><thead><tr><th>Booking</th><th>Customer</th><th>Type</th><th>Note</th><th class="num">Amount</th><th>Logged</th><th>Status</th></tr></thead><tbody>${rows.map((i) => `<tr data-issue="${i.id}" tabindex="0"><td><b class="mono">${esc(i.ref)}</b></td><td>${esc(i.customer)}</td><td>${esc(KIND_LABEL[i.kind])}</td><td class="iss-note">${esc((i.note || '').slice(0, 80))}</td><td class="num">${i.amount ? rupee(i.amount) : '–'}</td><td>${when(i.created_at)}</td><td><span class="pill ${i.status === 'resolved' ? 'paid' : 'new'}">${esc(STATUS_LABEL[i.status])}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="iss-empty">Nothing here. Good.</div>';
  return `<h1>Issues</h1><p class="muted">Complaints, refund requests and warranty redo jobs. What customers report themselves is first, then what the team has logged.</p>
  <section class="cust-issues iss-sec" aria-label="Reported by customers"><div class="iss-head"><h3>Reported by customers</h3><div class="flow-seg" role="group" aria-label="Show">${[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(([k, t]) => `<button class="flow-btn" type="button" data-ci="${k}" aria-pressed="${(S.ciFilter || 'open') === k}">${t}</button>`).join('')}</div></div><div id="ciList" aria-live="polite">${LOADING}</div></section>
  <section class="iss-sec" aria-label="Logged by the team"><div class="iss-head"><div><h3>Logged by the team</h3><p class="small muted">Refund money is still paid back in the payment gateway dashboard; this is the record.</p></div>
    <div class="iss-tools"><select id="ifs" aria-label="Show">${[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(([v, t]) => `<option value="${v}"${S.ifilter === v ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn btn-primary btn-sm" type="button" data-act="newIssue">Log an issue</button></div></div>
  ${table}</section>`;
}
function openIssue(id) {
  const i = id === 'new' ? { id: 'new', lead_id: S.issueLead || '', kind: 'complaint', status: 'open', amount: '', note: '', resolution: '' } : S.issues.find((x) => x.id === id); if (!i) return;
  S.open = null; S.openCust = null; S.openMech = null; S.openCoupon = null; S.openIssue = id;
  const recent = S.leads.slice(0, 200), w = warrantyInfo(S.leads.find((l) => l.id === i.lead_id), WARRANTY_DAYS);
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${id === 'new' ? 'Log an issue' : 'Issue'}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <div class="card" style="margin-top:12px"><div class="inline-form">
    <label class="label" for="il">Booking</label><select id="il"${id === 'new' ? '' : ' disabled'}><option value="">Not linked to a booking</option>${recent.map((l) => `<option value="${l.id}"${l.id === i.lead_id ? ' selected' : ''}>${esc(bid(l))} · ${esc(l.name)}</option>`).join('')}</select>
    <p class="tiny muted" id="iw">${i.lead_id ? (w.active ? `Warranty is active until ${w.endsOn} (${w.daysLeft} days left).` : 'No active warranty on this booking (needs a completed job within 30 days).') : ''}</p>
    <label class="label" for="ik">Type</label><select id="ik"${id === 'new' ? '' : ' disabled'}>${Object.entries(KIND_LABEL).map(([k, t]) => `<option value="${k}"${k === i.kind ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <label class="label" for="ia">Refund amount in rupees (refunds only)</label><input id="ia" inputmode="numeric" maxlength="6" value="${esc(i.amount ?? '')}">
    <label class="label" for="in">What happened</label><textarea id="in" rows="3" maxlength="1000">${esc(i.note || '')}</textarea>
    <label class="label" for="is">Status</label><select id="is">${Object.entries(STATUS_LABEL).map(([k, t]) => `<option value="${k}"${k === i.status ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <label class="label" for="ir">How it was resolved</label><textarea id="ir" rows="3" maxlength="1000">${esc(i.resolution || '')}</textarea>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary" type="button" data-act="saveIssue">Save</button>${isOwner() && id !== 'new' ? '<button class="btn btn-ghost" type="button" data-act="deleteIssue">Delete issue</button>' : ''}</div></div></div>`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}
/* ---------- waitlist: who wants the coming-soon services ---------- */
function waitlist() {
  const counts = interestCounts(S.waitlist), max = Math.max(1, ...counts.map((c) => c.count)), rows = waitlistRows(S.waitlist, { interest: S.wi, q: S.wq });
  return `<h1>Waitlist</h1><p class="muted">${S.waitlist.length} ${S.waitlist.length === 1 ? 'person has' : 'people have'} asked to hear about the coming-soon services. One person can pick several. Tap a bar to filter the list.</p>
  <div class="card"><h3>Interest by service</h3><div class="bars">${counts.map((c) => `<button type="button" class="b wl-bar${S.wi === c.id ? ' on' : ''}" data-wi="${c.id}" aria-pressed="${S.wi === c.id}"><span>${esc(c.label)}</span><span class="t"><i style="width:${Math.round((c.count / max) * 100)}%"></i></span><b>${c.count}</b></button>`).join('')}</div></div>
  <div class="toolbar" style="margin-top:14px"><input id="wq" type="search" placeholder="Search name, phone, email or city" value="${esc(S.wq)}" aria-label="Search the waitlist"><button class="btn btn-ghost btn-sm" type="button" data-act="wlCsv">Export CSV</button></div>
  <div class="list">${rows.length ? rows.map((r) => `<button class="row mrow" data-wl="${r.id}"><span><b>${esc(r.name || 'No name')}</b><br><span class="meta">${esc(r.phone || r.email || '')}${r.city ? ' · ' + esc(r.city) : ''}</span></span><span class="meta">${esc((r.interests || []).map(interestLabel).join(', '))}</span><span class="meta">${when(r.created_at)}</span></button>`).join('') : '<p class="muted" style="padding:16px">Nobody here yet.</p>'}</div>`;
}
function openWaitlist(id) {
  const r = S.waitlist.find((x) => x.id === id); if (!r) return;
  S.open = null; S.openCust = null; S.openMech = null; S.openCoupon = null; S.openIssue = null; S.openPin = null; S.openWl = id;
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${esc(r.name || 'Waitlist signup')}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <div class="card" style="margin-top:12px"><dl class="kv"><dt>Mobile</dt><dd>${r.phone ? `<a href="tel:+91${esc(r.phone)}">+91 ${esc(r.phone)}</a> · <a href="https://wa.me/91${esc(r.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : '—'}</dd><dt>Email</dt><dd>${esc(r.email || '—')}</dd><dt>City</dt><dd>${esc(r.city || '—')}</dd><dt>Interested in</dt><dd>${esc((r.interests || []).map(interestLabel).join(', '))}</dd><dt>Note</dt><dd>${esc(r.note || '—')}</dd><dt>Joined</dt><dd>${when(r.created_at)}</dd></dl>
  <div class="card" style="margin-top:12px"><h3>Edit details</h3>
    <label class="label" for="wl-name">Name</label><input id="wl-name" maxlength="60" value="${esc(r.name || '')}">
    <label class="label" for="wl-phone">Mobile number</label><input id="wl-phone" inputmode="numeric" maxlength="10" value="${esc(r.phone || '')}">
    <label class="label" for="wl-email">Email</label><input id="wl-email" type="email" maxlength="120" value="${esc(r.email || '')}">
    <label class="label" for="wl-city">City</label><input id="wl-city" maxlength="40" value="${esc(r.city || '')}">
    <label class="label" for="wl-note">Note</label><textarea id="wl-note" rows="2" maxlength="200">${esc(r.note || '')}</textarea>
    <button class="btn btn-primary" style="margin-top:12px" type="button" id="wl-save">Save details</button></div>
  ${isOwner() ? '<button class="btn btn-ghost" style="margin-top:14px" type="button" data-act="wlDelete">Delete this signup</button>' : ''}</div>`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}
/* ---------- PIN codes we serve ---------- */
function pins() {
  const rows = pinRows(S.pins, S.pq), served = S.pins.filter((p) => p.active).length;
  return `<h1>PIN codes</h1><p class="muted">We serve all of Bengaluru. This list is what the website's PIN check and booking form use, and it updates there straight away. ${served} served, ${S.pins.length - served} paused.</p>
  <div class="toolbar pin-bar"><input id="pq" type="search" placeholder="Search PIN or area" value="${esc(S.pq)}" aria-label="Search PIN codes">${isOwner() ? '<button class="btn btn-primary btn-sm" type="button" data-act="addPin">Add PIN code</button>' : ''}</div>
  <div class="pin-tablewrap" id="pinlist">${rows.length ? `<table class="grid pin-table"><thead><tr><th>PIN code</th><th>Area shown to customers</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr data-pin="${r.pin}" tabindex="0"><td><b class="mono">${esc(r.pin)}</b></td><td>${esc(r.name)}</td><td><span class="pill ${r.active ? 'paid' : 'off'}">${r.status}</span></td><td class="num"><button class="btn btn-ghost btn-sm" type="button" data-pin="${r.pin}">${isOwner() ? 'Edit' : 'View'}</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted" style="padding:16px">No PIN codes match.</p>'}</div>`;
}
function openPin(pin) {
  const p = pin === 'new' ? { pin: '', name: '', active: true } : S.pins.find((x) => x.pin === pin); if (!p) return;
  S.open = null; S.openCust = null; S.openMech = null; S.openCoupon = null; S.openIssue = null; S.openPin = pin;
  const ro = isOwner() ? '' : ' disabled';
  $('#sheetPanel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 id="sheetTitle" style="margin:0">${pin === 'new' ? 'Add a PIN code' : esc(p.pin)}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="close">Close</button></div>
  <div class="card" style="margin-top:12px"><div class="inline-form">
    <label class="label" for="pp">PIN code (6 digits)</label><input id="pp" inputmode="numeric" maxlength="6" value="${esc(p.pin)}"${pin === 'new' ? ro : ' disabled'}>
    <label class="label" for="pn">Area name shown to customers</label><input id="pn" maxlength="60" value="${esc(p.name)}"${ro} placeholder="For example: Anekal">
    <label class="check"><input type="checkbox" id="pa"${p.active ? ' checked' : ''}${ro}><span>We serve this PIN code</span></label>
    ${isOwner() ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-primary" type="button" data-act="savePin">Save</button>' + (pin !== 'new' ? '<button class="btn btn-ghost" type="button" data-act="togglePin">' + (p.active ? 'Pause serving' : 'Serve again') + '</button><button class="btn btn-ghost" type="button" data-act="deletePin">Delete PIN code</button>' : '') + '</div>' : '<p class="tiny muted">Only the owner can change PIN codes.</p>'}</div></div>`;
  $('#sheet').hidden = false; $('#sheetPanel').scrollTop = 0;
}
function homeimgs() {
  const rows = S.homeimgs;
  return `<h1>Home images</h1><p class="muted">These pictures shuffle on the home page. Add up to 12. JPG, PNG or WebP, under 2 MB, wide pictures look best. With none added, the built-in bike pictures show.</p>
  <div class="card"><label class="label" for="hc">Caption (optional, shown on the picture)</label><input id="hc" maxlength="80" placeholder="For example: Doorstep service in HSR Layout">
  <label class="label" for="hf">Choose a picture to upload</label><input id="hf" type="file" accept="image/jpeg,image/png,image/webp"${rows.length >= 12 ? ' disabled' : ''}></div>
  <div class="list" style="margin-top:12px">${rows.length ? rows.map((r, i) => `<div class="row"><img src="${esc(r.url)}" alt="" width="96" height="54" style="object-fit:cover;border-radius:10px;background:#eee"><span><input data-hi-cap="${r.id}" maxlength="80" value="${esc(r.caption || '')}" placeholder="No caption" aria-label="Caption for picture ${i + 1}" style="min-width:180px"><br><span class="meta">${r.active ? 'Showing' : 'Hidden'} · position ${i + 1}</span></span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" type="button" data-act="homeUp" data-id="${r.id}"${i === 0 ? ' disabled' : ''} aria-label="Move earlier">Up</button><button class="btn btn-ghost btn-sm" type="button" data-act="homeDown" data-id="${r.id}"${i === rows.length - 1 ? ' disabled' : ''} aria-label="Move later">Down</button><button class="btn btn-ghost btn-sm" type="button" data-act="homeToggle" data-id="${r.id}">${r.active ? 'Hide' : 'Show'}</button><button class="btn btn-ghost btn-sm" type="button" data-act="homeDelete" data-id="${r.id}">Delete</button></span></div>`).join('') : '<p class="muted" style="padding:16px">No pictures added yet. The built-in bike pictures are showing.</p>'}</div>`;
}

/* ---------- editable invoice items, waitlist signups and home image captions ---------- */
function itemsCard() {
  const rows = S.itemsAll || [];
  return `<h2 style="font-size:24px;margin:28px 0 6px">Invoice items</h2><p class="muted">The quick-add list on invoices. Change a name, code or price, hide an item, or add your own. New items are also learned when an invoice is saved. Prices are before GST.</p>
  <div class="card tbl"><table class="ptable"><thead><tr><th>Item</th><th>Code</th><th>Price ₹</th><th>Used</th><th>Show</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr data-it="${r.id}"><td><input data-itk="name" maxlength="80" value="${esc(r.name)}" aria-label="Item name"></td><td><input data-itk="code" maxlength="20" value="${esc(r.code)}" aria-label="Item code"></td><td><input data-itk="price" inputmode="decimal" maxlength="9" value="${esc(r.price)}" aria-label="Price"></td><td>${r.uses || 0}</td><td><input data-itk="active" type="checkbox"${r.active ? ' checked' : ''} aria-label="Show on invoices"></td><td><button class="btn btn-ghost btn-sm" type="button" data-it-save="${r.id}">Save</button> <button class="btn btn-ghost btn-sm" type="button" data-it-del="${r.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No items yet.</td></tr>'}</tbody></table></div>
  <div class="card" style="margin-top:12px"><h3>Add an item</h3><div class="inv-adjust-row"><input id="ni-name" maxlength="80" placeholder="Item name, for example Chain set" aria-label="New item name"><input id="ni-price" inputmode="decimal" maxlength="9" placeholder="Price ₹" aria-label="New item price"><button class="btn btn-primary" type="button" id="ni-add">Add item</button></div></div>`;
}
async function reloadItems() { const { data } = await sb.from('invoice_items').select('*').order('uses', { ascending: false }).order('name'); S.itemsAll = data ?? []; S.catalog = S.itemsAll.filter((r) => r.active); render(); }
document.addEventListener('click', async (e) => {
  const t = e.target; if (!t || !t.closest) return;
  const sv = t.closest('[data-it-save]'), dl = t.closest('[data-it-del]');
  if (sv) {
    const tr = sv.closest('tr'), g = (k) => tr.querySelector(`[data-itk=${k}]`), name = g('name').value.trim().replace(/\s+/g, ' '), price = Number(g('price').value), code = g('code').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
    if (name.length < 2) return toast('Enter the item name'); if (!(price >= 0 && price <= 1000000)) return toast('Check the price'); if (!code) return toast('Enter a code, for example MXP-CHAINSET');
    const { error } = await sb.from('invoice_items').update({ name, code, price, active: g('active').checked }).eq('id', sv.dataset.itSave);
    if (error) return toast(/duplicate|unique/i.test(error.message) ? 'Another item already has that name' : 'Could not save: ' + error.message);
    await audit('invoice_item_updated', { name }); toast('Saved'); return reloadItems();
  }
  if (dl) {
    const r = (S.itemsAll || []).find((x) => x.id === dl.dataset.itDel); if (!r || !confirm(`Delete "${r.name}" from the item list? Invoices already made keep their lines.`)) return;
    const { error } = await sb.from('invoice_items').delete().eq('id', r.id); if (error) return toast('Could not delete: ' + error.message);
    await audit('invoice_item_deleted', { name: r.name }); toast('Deleted'); return reloadItems();
  }
  if (t.id === 'ni-add') {
    const name = $('#ni-name').value.trim().replace(/\s+/g, ' '), price = Number($('#ni-price').value || 0);
    if (name.length < 2) return toast('Enter the item name'); if (!(price >= 0 && price <= 1000000)) return toast('Check the price');
    const { error } = await sb.from('invoice_items').insert({ name, code: 'MXP-' + name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), price });
    if (error) return toast(/duplicate|unique/i.test(error.message) ? 'That item is already in the list' : 'Could not add: ' + error.message);
    await audit('invoice_item_added', { name }); toast('Added'); return reloadItems();
  }
  if (t.id === 'wl-save') {
    const r = S.waitlist.find((x) => x.id === S.openWl); if (!r) return;
    const v = (id) => $('#' + id).value.trim() || null, phone = v('wl-phone'), email = v('wl-email');
    if (phone && !/^[6-9]\d{9}$/.test(phone)) return toast('Enter a 10 digit mobile number'); if (!phone && !email) return toast('Keep a mobile number or an email');
    const { error } = await sb.from('waitlist').update({ name: v('wl-name'), phone, email, city: v('wl-city'), note: v('wl-note') }).eq('id', r.id);
    if (error) return toast('Could not save: ' + error.message);
    await audit('waitlist_updated', {}); toast('Saved'); await loadWaitlist(); render(); return openWaitlist(r.id);
  }
});
document.addEventListener('change', async (e) => {
  const c = e.target && e.target.dataset && e.target.dataset.hiCap; if (!c) return;
  const { error } = await sb.from('home_images').update({ caption: e.target.value.trim() || null }).eq('id', c);
  if (error) return toast('Could not save the caption: ' + error.message); toast('Caption saved');
  const r = S.homeimgs.find((x) => x.id === c); if (r) r.caption = e.target.value.trim() || null;
});
/* ---------- invoice (with a short "generating" animation) ---------- */
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let companyCache = null;
async function loadCompany() {
  if (companyCache) return companyCache;
  for (const u of ['/company.json', '/src/company.json']) { try { const r = await fetch(u); if (r.ok) { companyCache = await r.json(); return companyCache; } } catch (e) {} }
  return (companyCache = { legalName: 'NOVA VENTURES', brand: 'Mechanix Pro', addressLines: [], city: 'Bengaluru', state: 'Karnataka', pincode: '', gstin: '', tagline: 'Your Roadside First Responders' });
}
function countUp(el, to, ms) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = inr(to); return; }
  let t0 = null; const tick = (t) => { if (t0 === null) t0 = t; const k = Math.min(1, (t - t0) / ms); el.textContent = inr(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
// Common items, from the invoices already made: one tap adds the item with its usual price. New items typed on an invoice are remembered.
const itemPicker = (list = true) => S.catalog.length ? `${list ? `<datalist id="itemList">${S.catalog.map((c) => `<option value="${esc(c.name)}">`).join('')}</datalist>` : ''}<div class="item-picker" role="group" aria-label="Common items"><span class="tiny muted">Common items</span>${S.catalog.slice(0, 14).map((c) => `<button class="chip pick" type="button" data-act="invAddItem" data-name="${esc(c.name)}">${esc(c.name)} · ${rupee(c.price)}</button>`).join('')}</div>` : '';
const catItem = (name) => S.catalog.find((c) => c.name.toLowerCase() === String(name || '').trim().toLowerCase());
async function learnItems(lines) {
  try {
    for (const l of lines) {
      const hit = catItem(l.name);
      if (hit) { await sb.from('invoice_items').update({ uses: (hit.uses || 0) + 1 }).eq('id', hit.id); hit.uses = (hit.uses || 0) + 1; }
      else if (l.name.length >= 2) { const code = 'MXP-' + l.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); const { data } = await sb.from('invoice_items').insert({ name: l.name.slice(0, 80), code, price: l.amount, uses: 1 }).select('*').single(); if (data) S.catalog.push(data); }
    }
  } catch (e) { /* remembering items is a convenience; the invoice is already saved */ }
}
const invEditRow = (name, amount) => `<div class="inv-adjust-row ie-row"><input data-ie="name" list="itemList" autocomplete="off" maxlength="80" placeholder="Start typing: Air filter, Clutch roller…" value="${esc(name)}" aria-label="Item name"><input data-ie="amount" inputmode="decimal" maxlength="9" placeholder="Amount" value="${esc(amount)}" aria-label="Amount"><button class="btn btn-ghost btn-sm" type="button" data-act="invDelRow" aria-label="Remove this item">Remove</button></div>`;

// Save a copy of the invoice when it is printed or emailed. The same figures are never saved twice; a change is saved as a new revision.
// An invoice is saved, printed or emailed only with the customer's name, mobile number and vehicle number.
function detailsOk(lead) {
  const built = buildInvoice(lead, S.services, { customer: S.customers.find((c) => c.id === lead.customer_id) || null, bike: bikeOf(lead) }), miss = missingDetails(built);
  if (!built.lines.length) { const box = document.getElementById('invEditBox'); if (box) { box.hidden = false; box.scrollIntoView({ block: 'center' }); } toast('Add the items first: this booking has no priced item (a car or repair job). Type each item and its amount, then Save invoice.'); return false; }
  if (!miss.length) return true;
  toast('Add the ' + miss.join(', ') + ' first'); const f = document.querySelector('.inv-need'); if (f) { f.classList.add('warn'); f.scrollIntoView({ block: 'center' }); const i = f.querySelector('input:not([value])') || f.querySelector('input'); if (i) i.focus(); }
  return false;
}
// The one save path. `quiet` is for the automatic and bulk callers: they get the reason back instead of a toast. Returns { row, reason }.
async function saveInvoiceCopyEx(lead, via, o = {}) {
  const say = (m) => { if (!o.quiet) toast(m); };
  try {
    S.invNoErr = '';
    if (o.quiet && !S.invNo[lead.id] && feeUnpaid(lead)) return { row: null, reason: 'No invoice number yet: the confirmation fee is unpaid' };
    if (!(await ensureInvNo(lead, { quiet: o.quiet }))) return { row: null, reason: 'No invoice number: ' + (S.invNoErr || 'try again') };
    const customer = S.customers.find((c) => c.id === lead.customer_id) || null;
    const inv = buildInvoice(lead, S.services, { customer, bike: bikeOf(lead) });
    const bad = invoiceProblem({ ...lead, confirm_fee: null }, inv); if (bad) return { row: null, reason: bad };
    const mine = S.invoicesAll.filter((r) => r.lead_id === lead.id && docKey(r) === 'A').sort((a, b) => b.revision - a.revision), live = S.invoices.filter((r) => r.lead_id === lead.id && docKey(r) === 'A').sort((a, b) => b.revision - a.revision);
    const row = snapshotRow({ invoice: inv, lead, customer, mechanic: mechFor(lead), via, basis: basis(), revision: (mine[0]?.revision || 0) + 1, now: new Date().toISOString() });
    if (live[0] && sameFigures(live[0], row)) return { row: live[0], reason: '' };
    const { error } = await sb.from('invoices').insert(row);
    if (error) { say('Could not save the invoice copy: ' + error.message); return { row: null, reason: error.message }; }
    if (o.quiet) { S.invoicesAll.push(row); S.invoices.push(row); } else { await loadInvoices(); if (S.tab === 'invoices') render(); }
    return { row, reason: '' };
  } catch (e) { say('Could not save the invoice copy'); return { row: null, reason: (e && e.message) || 'error' }; }
}
async function saveInvoiceCopy(lead, via) { return (await saveInvoiceCopyEx(lead, via)).row; }
// Completed bookings with no live invoice, the review dialog, and the bulk create. Admin only: the invoices table is admin only.
const missingList = () => ((S.failed || []).includes('invoices') ? [] : missingInvoiceCandidates(S.leads, S.invoicesAll)); // an unreadable invoice table must not make every booking look uninvoiced
const hasLiveInvoice = (id) => S.invoices.some((r) => r.lead_id === id);
async function persistDetails(l, { name, phone, reg, email }) {
  // The customer: the one on the booking, else the one with this mobile number, else a new one. Older bookings may have none.
  let cid = l.customer_id, bid = l.bike_id || bikeOf(l)?.id || null;
  const same = (await sb.from('customers').select('id').eq('phone', phone).maybeSingle()).data;
  if (cid && same && same.id !== cid) cid = same.id; // this number already belongs to another customer record: use that one
  if (cid) { const { error } = await sb.from('customers').update({ name, phone, email: email || null }).eq('id', cid); if (error) throw error; }
  else { const { data, error } = await sb.from('customers').upsert({ phone, name, email: email || null }, { onConflict: 'phone' }).select('id').single(); if (error) throw error; cid = data.id; }
  if (bid && cid !== l.customer_id) { const { data: b0 } = await sb.from('bikes').select('customer_id').eq('id', bid).maybeSingle(); if (b0 && b0.customer_id !== cid) bid = null; }
  if (bid) { const { error } = await sb.from('bikes').update({ reg_no: reg }).eq('id', bid); if (error) throw error; }
  else { const { data, error } = await sb.from('bikes').insert({ customer_id: cid, reg_no: reg }).select('id').single(); if (error) throw error; bid = data.id; }
  const { error } = await sb.from('leads').update({ name, phone, customer_id: cid, bike_id: bid, ...(email ? { email } : {}) }).eq('id', l.id); if (error) throw error;
  await audit('invoice_details_saved', { ref: l.ref });
}
async function planMissing() { const c = missingList(); await Promise.all(c.map((l) => attachQuote(l))); return planCandidates(c, (l) => buildInvoice(l, S.services, { customer: S.customers.find((x) => x.id === l.customer_id) || null, bike: bikeOf(l) })); }
// Automatic invoice after Admin completes a booking. Best effort: the completion is already saved and is never undone.
// Crew cannot write invoices (the table is admin only), so Crew does nothing automatic; the Admin banner "Create missing invoices" picks those bookings up.
async function autoInvoiceFor(id) {
  const lead = S.leads.find((x) => x.id === id); if (!lead || lead.status !== 'completed') return null;
  const r = await autoInvoice(lead, { hasLive: hasLiveInvoice, save: (l) => saveInvoiceCopyEx(l, 'rebuilt', { quiet: true }), toast: (m) => toast(m, m.startsWith('Booking completed') ? 8000 : undefined) });
  if (r.status === 'created') { await loadInvoices(); if (S.tab === 'invoices') render(); }
  return r;
}
// An extra-work invoice, shown from its saved copy. It can be printed or saved as a PDF; payments are tracked on the booking.
async function openExtraInvoice(r) {
  const co = await loadCompany(); $('#inv')?.remove();
  const addr = [...(co.addressLines || []), [co.city, co.state, co.pincode].filter(Boolean).join(' ')].filter(Boolean).map(esc).join('<br>');
  const el = document.createElement('div'); el.id = 'inv'; el.className = 'inv-wrap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Invoice ' + r.number);
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(r.issued_at));
  el.innerHTML = `<div class="inv-paper in">
    <div class="inv-head"><div><img src="/assets/img/logo.svg" alt="" width="40" height="42"><b class="inv-co">${esc(co.brand)}</b>${co.tagline ? `<span class="inv-tag">${esc(co.tagline)}</span>` : ''}<span class="inv-sub">${esc(co.legalName)}<br>${addr}${co.gstin ? '<br>GSTIN ' + esc(co.gstin) : ''}</span></div>
      <div class="inv-meta"><h2>${r.has_gst ? 'TAX INVOICE' : 'INVOICE'}</h2><span>${esc(r.number)}</span><span>${esc(date)}</span><span class="tiny">Extra work on booking ${esc(r.ref)}</span></div></div>
    <p class="inv-to"><span>Billed to</span><b>${esc(r.customer_company || r.customer_name)}</b>${r.customer_company ? ' (' + esc(r.customer_name) + ')' : ''} · ${esc(r.customer_phone || '')}${r.customer_email ? '<br>' + esc(r.customer_email) : ''}${r.vehicle_reg ? '<br>Vehicle <b>' + esc(r.vehicle_reg) + '</b>' : ''}${r.customer_gstin ? '<br>GSTIN ' + esc(r.customer_gstin) : ''}</p>
    <table class="inv-table"><thead><tr><th>Item</th>${S.settings.hsn_code ? '<th>SAC/HSN</th>' : ''}<th class="num">Amount (${r.basis === 'excl' ? 'excl.' : 'incl.'} GST)</th></tr></thead><tbody>${(r.lines || []).map((l) => `<tr class="inv-line"><td>${esc(l.name)}</td>${S.settings.hsn_code ? `<td>${esc(S.settings.hsn_code)}</td>` : ''}<td class="num">${inr(l.amount)}</td></tr>`).join('')}</tbody></table>
    <dl class="inv-tot"><dt>Taxable value</dt><dd>${inr(r.taxable)}</dd>${r.has_gst ? `<dt>CGST @ ${r.gst_rate / 2}%</dt><dd>${inr(r.cgst)}</dd><dt>SGST @ ${r.gst_rate / 2}%</dt><dd>${inr(r.sgst)}</dd>` : ''}<dt class="grand">Total</dt><dd class="grand">${inr(r.total)}</dd></dl>
    ${r.note ? `<p class="small">${esc(r.note)}</p>` : ''}
    <p class="inv-foot">${!r.has_gst ? 'No GST is charged on this invoice.' : r.basis === 'excl' ? `Amounts are before GST. GST is added at ${r.gst_rate}% and shown in the totals.` : `Prices include ${r.gst_rate}% GST.`} Parts are OEM or aftermarket, as labelled on the invoice, and carry a limited warranty on the terms of the part's manufacturer or supplier. Computer-generated invoice.</p>
    <div class="inv-actions"><button class="btn btn-primary btn-sm" type="button" data-act="invExtraPrint">Print or save as PDF</button><button class="btn btn-ghost btn-sm" type="button" data-act="invClose">Close</button></div></div>`;
  document.body.appendChild(el); el.querySelector('[data-act="invExtraPrint"]').focus();
}
// Items typed into the invoice edit boxes but not saved yet must survive a re-draw of the invoice (for example after "Save details").
function keepInvoiceEdits() {
  const rows = (id) => [...document.querySelectorAll('#' + id + ' .ie-row')].map((r) => [r.querySelector('[data-ie=name]').value, r.querySelector('[data-ie=amount]').value]);
  const val = (id) => { const e = document.getElementById(id); return e ? e.value : null; };
  return { ie: rows('ie-rows'), ix: rows('ix-rows'), ieOpen: !!document.querySelector('#invEditBox:not([hidden])'), ixOpen: !!document.querySelector('#invxBox:not([hidden])'), rate: val('ie-rate'), basis: val('ie-basis'), xrate: val('ix-rate'), xbasis: val('ix-basis'), note: val('ix-note') };
}
function restoreInvoiceEdits(k) {
  const fill = (id, list) => { const box = document.getElementById(id); if (!box || !list.length || !list.some((r) => r[0] || r[1])) return; box.innerHTML = list.map((r) => invEditRow(r[0], r[1])).join(''); };
  fill('ie-rows', k.ie); fill('ix-rows', k.ix);
  const set = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.value = v; };
  set('ie-rate', k.rate); set('ie-basis', k.basis); set('ix-rate', k.xrate); set('ix-basis', k.xbasis); set('ix-note', k.note);
  if (k.ieOpen) { const b = document.getElementById('invEditBox'); if (b) b.hidden = false; }
  if (k.ixOpen) { const b = document.getElementById('invxBox'); if (b) b.hidden = false; }
}
async function openInvoice(lead, opts = {}) {
  S.invLead = lead.id;
  await ensureInvNo(lead);
  const co = await loadCompany(), v = buildInvoice(lead, S.services, { customer: S.customers.find((c) => c.id === lead.customer_id), bike: bikeOf(lead) }), need = missingDetails(v), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || opts.quick;
  $('#inv')?.remove();
  const addr = [...(co.addressLines || []), [co.city, co.state, co.pincode].filter(Boolean).join(' ')].filter(Boolean).map(esc).join('<br>');
  const el = document.createElement('div'); el.id = 'inv'; el.className = 'inv-wrap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Invoice ' + v.number);
  el.innerHTML = `<div class="inv-gen" aria-live="polite"><img src="/assets/img/logo.svg" alt="" width="56" height="58"><b>Generating invoice</b>
    <ol><li style="--d:.1s">Collecting booking ${esc(v.ref)}</li><li style="--d:.6s">Adding services and add-ons</li><li style="--d:1.1s">Splitting GST</li></ol><i></i></div>
  <div class="inv-paper" hidden>
    <div class="inv-head"><div><img src="/assets/img/logo.svg" alt="" width="40" height="42"><b class="inv-co">${esc(co.brand)}</b>${co.tagline ? `<span class="inv-tag">${esc(co.tagline)}</span>` : ''}<span class="inv-sub">${esc(co.legalName)}<br>${addr}${co.gstin ? '<br>GSTIN ' + esc(co.gstin) : ''}</span></div>
      <div class="inv-meta"><h2>${v.gstRate ? 'TAX INVOICE' : 'INVOICE'}</h2><span>${esc(v.number)}</span><span>${esc(v.dateLabel)}</span></div></div>
    <p class="inv-to"><span>Billed to</span><b>${esc(v.customer.company || v.customer.name)}</b>${v.customer.company ? ' (' + esc(v.customer.name) + ')' : ''} · ${esc(v.customer.phone)}${v.customer.email ? '<br>' + esc(v.customer.email) : ''}${v.vehicle.reg ? '<br>Vehicle <b>' + esc(v.vehicle.reg) + '</b>' + (v.vehicle.label ? ' · ' + esc(v.vehicle.label) : '') : ''}${v.customer.address ? '<br>' + esc(v.customer.address) : ''}${v.customer.gstin ? '<br>GSTIN ' + esc(v.customer.gstin) : ''}</p>
    <div class="inv-need card${need.length ? ' warn' : ''}"><b>Customer details</b> <span class="tiny muted">${need.length ? 'Add the ' + need.join(', ') + ' before you save, print or email.' : 'These print on the invoice. Email is optional.'}</span>
      <div class="inv-adjust-row"><input id="cdn-name" maxlength="80" placeholder="Customer name" aria-label="Customer name" value="${esc(v.customer.name && !/^customer$/i.test(v.customer.name) ? v.customer.name : '')}"><input id="cdn-phone" inputmode="numeric" maxlength="12" placeholder="Mobile number" aria-label="Mobile number" value="${esc(v.customer.phone || '')}"></div>
      <div class="inv-adjust-row"><input id="cdn-reg" maxlength="14" autocapitalize="characters" placeholder="Vehicle number, for example KA05MQ1234" aria-label="Vehicle number" value="${esc(v.vehicle.reg || '')}"><input id="cdn-email" type="email" maxlength="120" placeholder="Email (optional)" aria-label="Email" value="${esc(v.customer.email || '')}"><button class="btn btn-primary btn-sm" type="button" data-act="invSaveDetails">Save details</button></div></div>
    <table class="inv-table"><thead><tr><th class="sno">S.No</th><th class="code">Item code</th><th>Item</th>${S.settings.hsn_code ? '<th>SAC/HSN</th>' : ''}<th class="num">Amount (${v.basis === 'excl' ? 'excl.' : 'incl.'} GST)</th></tr></thead><tbody>
      ${v.lines.length ? v.lines.map((l, i) => `<tr class="inv-line" style="--i:${i}"><td class="sno">${i + 1}</td><td class="code">${esc(l.code || '')}</td><td>${esc(l.name)}</td>${S.settings.hsn_code ? `<td>${esc(S.settings.hsn_code)}</td>` : ''}<td class="num">${inr(l.amount)}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">No priced item on this booking yet (a car or repair job has no package). Add the items in the Edit invoice box below.</td></tr>'}
      ${v.couponDiscount ? `<tr class="inv-line" style="--i:${v.lines.length}"><td></td><td></td><td>Coupon discount</td><td class="num">− ${inr(v.couponDiscount)}</td></tr>` : ''}${v.extraDiscount ? `<tr class="inv-line" style="--i:${v.lines.length + 1}"><td></td><td></td><td>Special discount${v.extraNote ? ' (' + esc(v.extraNote) + ')' : ''}</td><td class="num">− ${inr(v.extraDiscount)}</td></tr>` : ''}</tbody></table>
    <dl class="inv-tot"><dt>Taxable value</dt><dd data-to="${v.taxable}">${inr(v.taxable)}</dd>${v.gstRate ? `<dt>CGST @ ${v.gstRate / 2}%</dt><dd data-to="${v.cgst}">${inr(v.cgst)}</dd><dt>SGST @ ${v.gstRate / 2}%</dt><dd data-to="${v.sgst}">${inr(v.sgst)}</dd>` : ''}
      <dt class="grand">Total</dt><dd class="grand" data-to="${v.total}">${inr(v.total)}</dd>${v.paid ? `<dt>Paid so far</dt><dd data-to="${v.paid}">${inr(v.paid)}</dd><dt class="grand">Balance due</dt><dd class="grand" data-to="${v.balance}">${inr(v.balance)}</dd>` : ''}${v.refund ? `<dt class="grand">Refund due to customer</dt><dd class="grand" data-to="${v.refund}">${inr(v.refund)}</dd>` : ''}</dl>
    <div class="inv-stamp ${v.balance === 0 && v.total > 0 ? 'paid' : 'due'}" aria-hidden="true">${v.balance === 0 && v.total > 0 ? 'PAID' : 'DUE'}</div>
    <p class="inv-foot">${!v.gstRate ? 'No GST is charged on this invoice.' : v.basis === 'excl' ? `Amounts are before GST. GST is added at ${v.gstRate}% and shown in the totals.` : `Prices include ${v.gstRate}% GST.`} Parts are OEM or aftermarket, as labelled on the invoice, and carry a limited warranty on the terms of the part's manufacturer or supplier. Work is done by Mechanix Pro certified mechanics and every service carries a 30-day service warranty. Computer-generated invoice.</p>
    ${(() => {
      const m = S.mechanics.find((x) => x.id === lead.mechanic_id);
      if (!m) return '<div class="inv-cut card"><b>Partner cut</b> <span class="tiny muted">(private, not printed)</span><p class="small muted" style="margin:6px 0 0">No mechanic is assigned to this booking, so there is no cut. Assign one in the booking above.</p></div>';
      const c = mechanicCut(v, m.payout_rate || 0, basis());
      return `<div class="inv-cut card"><b>Partner cut</b> <span class="tiny muted">(private, not printed)</span>
      <dl class="kv" style="margin-top:8px"><dt>${v.gstRate ? 'GST invoice, ' + v.gstRate + '%' : 'No GST on this invoice'}</dt><dd>${c.basis === 'before_gst' ? 'Cut is on the amount ' + (v.gstRate ? 'before GST' : '(there is no GST)') : 'Cut is on the whole amount'}</dd>
      <dt>Amount the cut is worked out on</dt><dd>${inr(c.base)}</dd><dt>${esc(m.name)} gets (${c.rate}%)</dt><dd><b>${inr(c.cut)}</b></dd><dt>Company keeps</dt><dd><b>${inr(c.company)}</b></dd>${v.gstRate ? `<dt>GST (goes to the government)</dt><dd>${inr(c.gst)}</dd>` : ''}
      <dt>Payable to ${esc(m.name)} now</dt><dd>${inr(c.payableNow)}</dd><dt>Still to pay later</dt><dd>${inr(c.owed)}</dd></dl></div>`;
    })()}
    <div class="inv-adjust"><label for="inv-disc"><b>Last-minute discount</b> <span class="tiny muted">at the customer's request, on top of any coupon</span></label>
      <div class="inv-adjust-row"><select id="inv-disc-kind" aria-label="Discount type"><option value="amt">₹ amount</option><option value="pct">% of the bill</option></select><input id="inv-disc" inputmode="numeric" maxlength="6" placeholder="0" value="${v.extraDiscount || ''}" aria-label="Discount"><input id="inv-disc-note" maxlength="80" placeholder="Reason, for example: regular customer" value="${esc(v.extraNote)}" aria-label="Reason"><button class="btn btn-dark btn-sm" type="button" data-act="invDiscount">Apply</button></div></div>
    <div class="inv-edit card" id="invEditBox"${v.lines.length ? ' hidden' : ''}><b>Edit invoice</b> <span class="tiny muted">Change the items and amounts for this booking. The invoice and the email use what you save.</span>
      <label class="label" for="ie-rate">GST rate on this invoice</label><select id="ie-rate"><option value="18"${v.gstRate === 18 ? ' selected' : ''}>18% GST (CGST 9% + SGST 9%)</option><option value="12"${v.gstRate === 12 ? ' selected' : ''}>12% GST (CGST 6% + SGST 6%)</option><option value="5"${v.gstRate === 5 ? ' selected' : ''}>5% GST (CGST 2.5% + SGST 2.5%)</option><option value="0"${v.gstRate === 0 ? ' selected' : ''}>0%: no GST on this invoice</option></select>
      <label class="label" for="ie-basis">The amounts below are</label><select id="ie-basis"><option value="excl"${v.basis === 'excl' ? ' selected' : ''}>Before GST (GST is added on top)</option><option value="incl"${v.basis === 'incl' ? ' selected' : ''}>Including GST (GST is worked out from the amount)</option></select>
      ${itemPicker()}<div id="ie-rows">${v.lines.length ? v.lines.map((l) => invEditRow(l.name, l.amount)).join('') : invEditRow('', '')}</div>
      <div class="inv-adjust-row"><button class="btn btn-ghost btn-sm" type="button" data-act="invAddRow">Add an item</button><button class="btn btn-primary btn-sm" type="button" data-act="invSaveEdit">Save invoice</button>${lead.invoice_override ? '<button class="btn btn-ghost btn-sm" type="button" data-act="invResetEdit">Back to package prices</button>' : ''}</div></div>
    <div class="inv-edit card" id="invxBox" hidden><b>Separate invoice for extra work</b> <span class="tiny muted">Use this for work added later. It gets its own number (${esc(v.number)}-${nextDocKey(S.invoicesAll.filter((r) => r.lead_id === lead.id)) || '?'}) and its own total. This invoice stays as it is. Sales and payments for the booking add the two together. To fix a mistake on this invoice instead, use "Correct this invoice".</span>
      <label class="label" for="ix-rate">GST rate on the new invoice</label><select id="ix-rate"><option value="18">18% GST</option><option value="12">12% GST</option><option value="5">5% GST</option><option value="0">No GST</option></select>
      <label class="label" for="ix-basis">The amounts below are</label><select id="ix-basis"><option value="excl" selected>Before GST (GST is added on top)</option><option value="incl">Including GST</option></select>
      ${itemPicker(false)}<div id="ix-rows">${invEditRow('', '')}</div>
      <label class="label" for="ix-note">Note (optional)</label><input id="ix-note" maxlength="120" placeholder="For example: brake pads added after inspection">
      <div class="inv-adjust-row"><button class="btn btn-ghost btn-sm" type="button" data-act="invxAddRow">Add an item</button><button class="btn btn-primary btn-sm" type="button" data-act="invxSave">Create invoice</button></div></div>
    <div class="inv-actions"><button class="btn btn-primary btn-sm" type="button" data-act="invPrint">Print or save as PDF</button><button class="btn btn-ghost btn-sm" type="button" data-act="invEdit">Correct this invoice</button><button class="btn btn-ghost btn-sm" type="button" data-act="invxOpen">Separate invoice for extra work</button><button class="btn btn-dark btn-sm" type="button" data-act="invEmail">Email to customer</button><button class="btn btn-ghost btn-sm" type="button" data-act="invClose">Close</button></div>
  </div>`;
  document.body.appendChild(el);
  { // desktop: the printable invoice on the left, the controls (customer details, cut, discount, edit, actions) in a panel on the right
    const paper = el.querySelector('.inv-paper'), sheet = document.createElement('div'), side = document.createElement('aside');
    sheet.className = 'inv-sheet'; side.className = 'inv-side'; side.setAttribute('aria-label', 'Invoice controls');
    [...paper.children].forEach((n) => (n.matches('.inv-head,.inv-to,.inv-table,.inv-tot,.inv-stamp,.inv-foot') ? sheet : side).appendChild(n));
    paper.append(sheet, side); paper.classList.add('inv-split');
    setTimeout(() => { side.scrollTop = 0; }, 0); setTimeout(() => { side.scrollTop = 0; }, 1900);
    side.querySelectorAll(':scope>.inv-need,:scope>.inv-adjust,:scope>.inv-cut').forEach((n) => n.classList.add('inv-sec'));
    const named = !!(v.customer.name && !/^customer$/i.test(v.customer.name)), chk = [[named, 'Customer name'], [!!String(v.customer.phone || '').replace(/\D/g, '').slice(-10).match(/^\d{10}$/), 'Mobile number'], [!!v.vehicle.reg, 'Vehicle number'], [v.lines.length > 0, 'At least one item'], [v.total > 0, 'Total is more than zero']], todo = chk.filter((c) => !c[0]).length;
    side.insertAdjacentHTML('afterbegin', `<div class="inv-banner"><b>Filled from booking ${esc(v.ref)}</b><span>${todo ? todo + ' thing' + (todo > 1 ? 's' : '') + ' to check before you send' : 'Everything is filled in. Ready to print or email.'}</span></div>
      <div class="inv-checks"><b>Checks</b><ul>${chk.map((c) => `<li class="${c[0] ? 'ok' : 'todo'}"><i aria-hidden="true"></i>${c[1]}</li>`).join('')}</ul></div>`);
  }
  const reveal = () => { const g = el.querySelector('.inv-gen'); if (g) g.remove(); const paper = el.querySelector('.inv-paper'); paper.hidden = false; paper.classList.add('in'); el.querySelectorAll('.inv-tot [data-to]').forEach((d) => countUp(d, +d.dataset.to, 900)); el.querySelector('[data-act="invPrint"]').focus(); if (opts.edit) { const box = el.querySelector('#invEditBox'); if (box) { box.hidden = false; box.scrollIntoView({ block: 'center' }); } } };
  if (reduce) reveal(); else setTimeout(reveal, 1900);
}

/* ---------- today board ---------- */
function dispatch() { return '<div class="view-head"><div><h1>Dispatch</h1><p>Paid bookings that are not finished. Unassigned first, then by day and slot.</p></div></div><div id="dpWrap" aria-live="polite">' + LOADING + '</div>'; }
async function loadCustIssues() {
  const w = $('#ciList'); if (!w) return;
  try { const { data, error } = await sb.rpc('crm_open_issues', { p_status: S.ciFilter || 'open', p_limit: 100 }); if (error) throw error; w.innerHTML = flow.issuesHtml(data || []); document.querySelectorAll('[data-ci]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ci === (S.ciFilter || 'open')))); }
  catch (e) { w.innerHTML = errorHtml('Could not load customer issues.', e, 'render'); }
}
async function loadDispatch() {
  const w = $('#dpWrap'); if (!w) return;
  try { const { data, error } = await sb.rpc('crm_dispatch_list', { p_days: 7 }); if (error) throw error; S.dispatchRows = data || []; let seen = {}; try { const r = await sb.rpc('crm_tech_seen', { p_ids: S.dispatchRows.filter((x) => x.mechanic_id).map((x) => x.id) }); seen = r.data || {}; } catch (x) { /* older database: no last seen */ } S.dispatchSeen = seen; S.dispatchTell = await flow.loadTell(S.dispatchRows); w.innerHTML = flow.dispatchHtml(S.dispatchRows, seen, S.dispatchTell); } catch (e) { w.innerHTML = errorHtml('Could not load Dispatch.', e, 'render'); }
}
function board() {
  const onWay = new Set((S.dispatchRows || []).filter((r) => WAY_STAGES.includes(r.visit_stage)).map((r) => r.id));
  const g = stageGroups(S.leads, { onWay }), total = Object.values(g).reduce((t, a) => t + a.length, 0);
  const keys = ['new', 'quoted', 'paid', 'onway', 'done'], pinned = g.paid.filter((l) => paidInfo(l).needsMechanic).length;
  if (!keys.includes(S.bt)) S.bt = pinned ? 'paid' : (keys.find((k) => g[k].length) || 'new');
  if (!S.dispatchRows && !S.boardWay) { S.boardWay = true; sb.rpc('crm_dispatch_list', { p_days: 7 }).then(({ data, error }) => { S.dispatchRows = error ? [] : (data || []); S.boardWayFail = !!error; if (S.tab === 'board') render(); }).catch(() => { S.dispatchRows = []; S.boardWayFail = true; if (S.tab === 'board') render(); }); }
  const sub = total ? (pinned ? pinned + ' paid ' + (pinned === 1 ? 'booking needs' : 'bookings need') + ' a garage. ' : '') + 'Everything that needs you today, by stage.' : 'Nothing needs you right now.';
  return `<div class="view-head"><div><h1>Today board <span class="count">${total}</span></h1><p>${esc(sub)}</p></div></div>${stageBoardHtml(g, { mechanics: S.mechanics, garages: S.garagePick || [], svcName, active: S.bt, shown: S.bshown || {}, routeChip: (l) => routing.chip(l), onWayKnown: !S.boardWayFail })}`;
}
/* ---------- invoice register ---------- */
const IPERIODS = [['today', 'Today'], ['7d', 'Last 7 days'], ['month', 'This month'], ['last', 'Last month'], ['fy', 'This financial year'], ['all', 'All time'], ['custom', 'Pick dates']];
function iPeriod(k, f = {}) {
  const ist = new Date(Date.now() + 330 * 60000), y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = (yy, mm, dd) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);
  if (k === 'month') return { from: d(y, m, 1), to: d(y, m + 1, 0) };
  if (k === 'last') return { from: d(y, m - 1, 1), to: d(y, m, 0) };
  const today = ist.toISOString().slice(0, 10);
  if (k === 'today') return { from: today, to: today };
  if (k === '7d') return { from: d(y, ist.getUTCMonth(), ist.getUTCDate() - 6), to: today };
  if (k === 'fy') { const fy = m >= 3 ? y : y - 1; return { from: d(fy, 3, 1), to: d(fy + 1, 3, 0) }; }   // April to March
  if (k === 'custom') return { from: f.from || undefined, to: f.to || (f.from ? f.from : undefined) };   // one date chosen = that day only
  return {};
}
// Mechanics and garages in one list, so a filter or a name can be either kind of partner.
function partnerOptions(cur) {
  const o = (id, name) => `<option value="${esc(id)}"${String(cur) === String(id) ? ' selected' : ''}>${esc(name)}</option>`;
  const garages = (S.garageList || []).map((g) => o(g.id, g.name)).join('');
  return `<optgroup label="Mechanics">${S.mechanics.filter((m) => !mergedGarageId(m.id)).map((m) => o(m.id, m.name)).join('')}</optgroup>${garages ? `<optgroup label="Garages">${garages}</optgroup>` : ''}`;
}
// A saved invoice names its mechanic; for a garage job the partner is the garage on the booking.
function withPartner(r) {
  const mg = mergedGarageId(r.mechanic_id);
  if (mg) { const g = (S.garageList || []).find((x) => x.id === mg); return { ...r, partner_id: mg, partner_name: g ? g.name : r.mechanic_name }; }
  if (r.mechanic_id) return { ...r, partner_id: r.mechanic_id, partner_name: r.mechanic_name };
  const l = S.leads.find((x) => x.id === r.lead_id);
  return l && l.garage_id ? { ...r, partner_id: l.garage_id, partner_name: l.garage_name || 'Garage' } : r;
}
function registerRows() {
  const f = S.ifl; return filterRegister(S.invoices.map(withPartner), { gst: f.gst, rate: f.rate, mechanic: f.mechanic, q: f.q, ...iPeriod(f.period, f) });
}
function invRegisterTable(rows, t, pill) {
  const W = moneyWhole, pick = (r) => S.isel.has(r.lead_id);
  const cols = [
    ...(S.imode ? [{ k: 'sel', label: 'Pick', w: 52, kind: 'text', sticky: 1, cell: (r) => `<input type="checkbox" data-isel="${r.lead_id}" aria-label="Select ${esc(r.number)}"${pick(r) ? ' checked' : ''}>` }] : []),
    { k: 'no', label: 'Invoice', w: 140, kind: 'inv', sticky: 1, cell: (r) => `<b class="mt-inv">${esc(r.number)}</b>${r.old_number ? `<span class="mt-sub">was ${esc(r.old_number)}</span>` : ''}` },
    { k: 'date', card: 'detail', label: 'Date', w: 156, cell: (r) => esc(when(r.issued_at)) },
    { k: 'cust', label: 'Customer', w: 190, sticky: S.imode ? 0 : 1, cell: (r) => `<span class="mt-name" title="${esc(r.customer_company || r.customer_name || '')}">${esc(r.customer_company || r.customer_name || '–')}</span>${r.customer_gstin ? `<span class="mt-sub">${esc(r.customer_gstin)}</span>` : ''}` },
    { k: 'veh', card: 'detail', label: 'Vehicle', w: 130, cell: (r) => esc(r.vehicle_reg || '–') },
    { k: 'mech', card: 'detail', label: 'Partner', w: 150, cell: (r) => `<span class="mt-name" title="${esc(r.partner_name || r.mechanic_name || '')}">${esc(r.partner_name || r.mechanic_name || 'None')}</span>` },
    { k: 'gst', card: 'detail', label: 'GST', w: 120, cell: (r) => pill(r) },
    { k: 'tx', card: 'detail', label: 'Taxable', w: 104, kind: 'num', cell: (r) => W(r.taxable) },
    { k: 'ga', card: 'detail', label: 'GST amt', w: 96, kind: 'num', cell: (r) => W(r.cgst + r.sgst) },
    { k: 'tot', label: 'Total', w: 108, kind: 'num', cell: (r) => `<b>${W(r.total)}</b>` },
    { k: 'paid', card: 'detail', label: 'Paid', w: 104, kind: 'num', cell: (r) => W(r.paid) },
    { k: 'pct', card: 'detail', label: 'Mech %', w: 80, kind: 'num', cell: (r) => (r.mechanic_name ? r.mechanic_rate + '%' : '') },
    { k: 'cut', card: 'detail', label: 'Partner cut', w: 112, kind: 'num', cell: (r) => `<b>${W(r.mechanic_cut)}</b>` },
    { k: 'co', card: 'detail', label: 'Company', w: 104, kind: 'num', cell: (r) => W(r.company_share) },
    { k: 'pay', card: 'detail', label: 'Payable now', w: 112, kind: 'num', cell: (r) => W(r.payable_now) },
  ];
  const foot = { no: `Total (${t.count})`, tx: `<b>${W(t.taxable)}</b>`, ga: `<b>${W(t.gst)}</b>`, tot: `<b>${W(t.total)}</b>`, paid: `<b>${W(t.paid)}</b>`, cut: `<b>${W(t.cut)}</b>`, co: `<b>${W(t.company)}</b>`, pay: `<b>${W(t.payable)}</b>` };
  const cardHead = (r) => `<div class="mt-ch"><span>${S.imode ? `<input type="checkbox" data-isel="${r.lead_id}" aria-label="Select ${esc(r.number)}"${pick(r) ? ' checked' : ''}> ` : ''}<b class="mt-inv">${esc(r.number)}</b><span class="mt-sub">${esc(when(r.issued_at))}</span></span><span class="mt-ct"><b>${W(r.total)}</b><span class="mt-sub">${r.has_gst ? 'GST ' + r.gst_rate + '%' : 'No GST'}</span></span></div><div class="mt-cn"><span class="mt-name">${esc(r.customer_company || r.customer_name || '–')}</span><span class="mt-sub">${esc(r.mechanic_name || 'No mechanic')}</span></div>`;
  return tableHtml({ cols, rows, foot, cardHead, rowCls: (r) => 'inv-tr' + (pick(r) ? ' picked' : ''), rowAttrs: (r) => `data-lead="${r.lead_id}"` });
}
function invoices() {
  const f = S.ifl, rows = registerRows(), t = registerTotals(rows), mech = byMechanic(rows), gs = gstSummary(rows);
  const opt = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${label}</option>`;
  const pill = (r) => r.has_gst ? `<span class="pill paid">GST ${r.gst_rate}%</span>` : '<span class="pill lost">No GST</span>';
  const cards = rows.map((r) => `<button class="row inv-row${S.isel.has(r.lead_id) ? ' picked' : ''}" data-lead="${r.lead_id}" style="border-radius:12px">${S.imode ? `<input type="checkbox" data-isel="${r.lead_id}" aria-label="Select ${esc(r.number)}"${S.isel.has(r.lead_id) ? ' checked' : ''}>` : ''}<span class="ref">${esc(r.number)}${r.vehicle_reg ? '<br><span class="meta">' + esc(r.vehicle_reg) + '</span>' : ''}</span><span>${esc(r.customer_company || r.customer_name)}<br><span class="meta">${esc(when(r.issued_at))} · ${esc(r.mechanic_name || 'No mechanic')}${r.customer_gstin ? ' · GSTIN ' + esc(r.customer_gstin) : ''}</span></span><span>${pill(r)}<br><b>${rupee(r.total)}</b><br><span class="meta">Cut ${rupee(r.mechanic_cut)}</span></span></button>`).join('');
  const table = rows.length ? invRegisterTable(rows, t, pill) : '<p class="muted">No saved invoices match. An invoice is saved each time you print it or email it from a booking.</p>';
  const W = moneyWhole, mechTable = mech.length ? tableHtml({ rowCls: '', cols: [
    { k: 'm', label: 'Partner', w: 180, sticky: 1, cell: (m) => `<span class="mt-name" title="${esc(m.name || '')}">${esc(m.name || '–')}</span>` },
    { k: 'n', label: 'Invoices', w: 80, kind: 'num', cell: (m) => m.count },
    { k: 'wg', label: 'With GST', w: 140, kind: 'num', cell: (m) => `${m.withGst.count} · ${W(m.withGst.total)}` },
    { k: 'wgc', label: 'Cut on GST invoices', w: 130, kind: 'num', cell: (m) => W(m.withGst.cut) },
    { k: 'ng', label: 'Without GST', w: 140, kind: 'num', cell: (m) => `${m.withoutGst.count} · ${W(m.withoutGst.total)}` },
    { k: 'ngc', label: 'Cut on no-GST invoices', w: 130, kind: 'num', cell: (m) => W(m.withoutGst.cut) },
    { k: 'cut', label: 'Total cut', w: 110, kind: 'num', cell: (m) => `<b>${W(m.cut)}</b>` },
    { k: 'pay', label: 'Payable now', w: 110, kind: 'num', cell: (m) => W(m.payable) },
    { k: 'owed', label: 'Still to pay', w: 110, kind: 'num', cell: (m) => W(m.owed) },
  ], rows: mech }) : '';
  const gstTable = gs.length ? tableHtml({ rowCls: '', cols: [
    { k: 'r', label: 'GST rate', w: 110, sticky: 1, cell: (g) => (g.rate ? g.rate + '%' : 'No GST') },
    { k: 'n', label: 'Invoices', w: 90, kind: 'num', cell: (g) => g.count },
    { k: 'tx', label: 'Taxable value', w: 130, kind: 'num', cell: (g) => W(g.taxable) },
    { k: 'c', label: 'CGST', w: 110, kind: 'num', cell: (g) => W(g.cgst) },
    { k: 's', label: 'SGST', w: 110, kind: 'num', cell: (g) => W(g.sgst) },
    { k: 'g', label: 'Total GST', w: 120, kind: 'num', cell: (g) => W(g.gst) },
    { k: 't', label: 'Invoice total', w: 130, kind: 'num', cell: (g) => W(g.total) },
  ], rows: gs }) : '';
  const basisNote = basis() === 'before_gst' ? 'The partner\'s cut is worked out on the amount <b>before GST</b>. On an invoice with no GST that is the whole amount, so the same percentage gives a different rupee amount.' : 'The partner\'s cut is worked out on the <b>whole amount including GST</b>. You can change this in Settings.';
  return `<h1>Invoices</h1><p class="muted">Every invoice you print or email is saved here, with its GST and the partner's cut (mechanic or garage) as they were on that day.</p>${bannerHtml(missingList().length)}
  <div class="toolbar inv-bar" style="flex-wrap:wrap;gap:8px"><select id="if-period" aria-label="Period">${IPERIODS.map(([k, n]) => opt(k, f.period, n)).join('')}</select>${f.period === 'custom' ? `<input type="date" id="if-from" aria-label="From date" value="${esc(f.from || '')}"><span class="tiny muted">to</span><input type="date" id="if-to" aria-label="To date" value="${esc(f.to || '')}">` : ''}
    <select id="if-gst" aria-label="GST">${opt('', f.gst, 'Any invoice')}${opt('with', f.gst, 'With GST only')}${opt('without', f.gst, 'No GST only')}</select>
    <select id="if-rate" aria-label="GST rate">${opt('', f.rate, 'Any rate')}${[18, 12, 5, 0].map((r) => opt(r, f.rate, r ? r + '%' : '0% (no GST)')).join('')}</select>
    <select id="if-mech" aria-label="Partner">${opt('', f.mechanic, 'All partners')}${partnerOptions(f.mechanic)}${opt('none', f.mechanic, 'No partner')}</select>
    <input id="if-q" type="search" placeholder="Search" value="${esc(f.q)}" aria-label="Search invoices">
    <button class="btn btn-ghost btn-sm" type="button" data-act="invRegisterCsv">Download CSV</button>${isOwner() ? (S.imode ? `<button class="btn btn-ghost btn-sm" type="button" data-act="iselAll">Select all shown</button><button class="btn btn-primary btn-sm" type="button" data-act="iselDelete"${S.isel.size ? '' : ' disabled'}>Delete selected (${S.isel.size})</button><button class="btn btn-ghost btn-sm" type="button" data-act="iselMode">Done</button>` : '<button class="btn btn-ghost btn-sm" type="button" data-act="iselMode">Select invoices</button>') : ''}${isOwner() ? '<button class="btn btn-ghost btn-sm" type="button" data-act="backfillInvoices">Add past invoices</button>' : ''}</div>
  <div class="kpis"><div class="kpi"><b>${t.count}</b><span>Invoices</span></div><div class="kpi"><b>${rupee(t.total)}</b><span>Invoice total</span></div><div class="kpi"><b>${rupee(t.gst)}</b><span>GST in these invoices</span></div><div class="kpi"><b>${rupee(t.cut)}</b><span>Partner cut</span></div><div class="kpi"><b>${rupee(t.company)}</b><span>Company share</span></div><div class="kpi"><b>${rupee(t.cut - t.payable)}</b><span>Partner cut still to pay</span></div></div>
  <div class="card" style="margin-top:14px"><h3>Partner cut, with and without GST</h3><p class="tiny muted" style="margin:0 0 8px">${basisNote}</p>${mech.some((m) => m.cut > 0) ? mechTable : (mech.length ? '<p class="muted">No partner cuts yet. These invoices have no mechanic or garage on them.</p>' : '<p class="muted">No invoices yet.</p>')}</div>
  ${gstTable ? `<div class="card" style="margin-top:14px"><h3>GST summary for your accountant</h3>${gstTable}</div>` : ''}
  <div class="card" style="margin-top:14px"><h3>All invoices</h3>${table}</div>`;
}
/* ---------- sales and collections ---------- */
const rupee2 = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }); };
const FIN_KINDS = { payment: 'Customer payment', refund: 'Refund to customer', write_off: 'Write off a balance', remittance: 'Mechanic paid the company', payout: 'Company paid the mechanic' };
// The invoice a job is judged on: the latest saved copy, or one built from the booking as it stands (not saved until it is printed or emailed).
function invoiceFor(l) {
  const mech = S.mechanics.find((m) => m.id === l.mechanic_id) || null;
  let row = S.invoices.filter((r) => r.lead_id === l.id && docKey(r) === 'A').sort((a, b) => b.revision - a.revision)[0];
  const extras = latestDocs(S.invoices.filter((r) => r.lead_id === l.id && docKey(r) !== 'A'));
  if (!row) {
    const customer = S.customers.find((c) => c.id === l.customer_id) || null, inv = buildInvoice(l, S.services, { customer });
    if (!inv.lines.length) return null;
    row = snapshotRow({ invoice: inv, lead: l, customer, mechanic: mechFor(l), via: 'print', basis: basis(), revision: 1, now: l.completed_at || l.paid_at || l.created_at });
    if (!S.invNo[l.id]) row.number = 'Not issued yet'; // no number until the first invoice is made
  }
  row = combineDocs(row, extras);
  const rate = jobRate(l), gRate = l.garage_id && !l.mechanic_id ? jobRate({ ...l, job_place: 'garage' }).pct : 0;
  const mg = mergedGarageId(l.mechanic_id), mgGarage = mg ? (S.garageList || []).find((g) => g.id === mg) : null;
  row = { ...row, garage_id: l.garage_id && !l.mechanic_id ? l.garage_id : (mg || null), garage_name: l.garage_name || (mgGarage && mgGarage.name) || null, garage_rate: mg ? rate.pct : gRate, mechanic_id: mg ? null : (l.mechanic_id || null), mechanic_name: mg ? null : (mech ? mech.name : null), mechanic_rate: mg ? 0 : (mech ? rate.pct : 0), commission_adjust: Number(l.commission_adjust) || 0, commission_note: l.commission_note || '', job_place: rate.place };
  return row;
}
function salesModel() {
  const by = new Map();
  const led = S.ledger.map((e) => { const g = e.garage_id ? null : mergedGarageId(e.mechanic_id); return g ? { ...e, garage_id: g } : e; });   // a merged mechanic's settlements count for the garage
  for (const l of S.leads) {
    const entries = led.filter((e) => e.lead_id === l.id);
    if (!(l.status === 'completed' || l.paid_amount > 0 || entries.length || S.invoices.some((r) => r.lead_id === l.id))) continue;
    if (S.invoicesAll.some((r) => r.lead_id === l.id && r.voided_at) && !S.invoices.some((r) => r.lead_id === l.id) && !entries.length && !(l.paid_amount > 0)) continue;
    let invoice = null; try { invoice = invoiceFor(l); } catch (e) { console.error('invoiceFor', l.ref, e); }
    if (!invoice) continue;
    const k = invoice.mechanic_id || (invoice.garage_id ? 'garage-' + invoice.garage_id : 'none'); if (!by.has(k)) by.set(k, []); by.get(k).push({ invoice, entries });
  }
  const accounts = [], mechAccts = [];
  for (const [k, jobs] of by) {
    if (k === 'none') {   // no mechanic: a garage job settles against its own remittance and payout entries (they name the booking), a plain job has none
      accounts.push(...jobs.map((j) => jobAccountOwn(j)));
      continue;
    }
    if (k.startsWith('garage-')) {   // a garage is a partner with its own ledger, the same as a mechanic
      const gid = k.slice(7), g = (S.garageList || []).find((x) => x.id === gid) || {}, gm = { id: gid, kind: 'garage', name: g.name || jobs[0].invoice.garage_name || 'Garage', phone: g.mobile || null, area: g.pincode || '', payout_rate: jobs[0].invoice.garage_rate };
      const gacct = mechanicAccount({ mechanic: gm, jobs, entries: led.filter((e) => e.garage_id === gid) });
      mechAccts.push(gacct); accounts.push(...gacct.jobAccounts);
      continue;
    }
    const m = S.mechanics.find((x) => x.id === k) || { id: k, name: jobs[0].invoice.mechanic_name, payout_rate: jobs[0].invoice.mechanic_rate };
    const acct = mechanicAccount({ mechanic: m, jobs, entries: S.ledger.filter((e) => e.mechanic_id === k) });
    mechAccts.push(acct); accounts.push(...acct.jobAccounts);
  }
  return { accounts, mechAccts, cards: summaryCards(accounts, led) };
}
const sfRange = () => (S.sf.from || S.sf.to ? { from: S.sf.from || undefined, to: S.sf.to || undefined } : iPeriod(S.sf.period));
function salesRows() { const f = S.sf; return filterAccounts(salesModel().accounts, { mechanic: f.mechanic, status: f.status, q: f.q, channel: f.channel, gst: f.gst, ...sfRange() }).sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt)); }
const statusPill = (t) => `<span class="pill ${['Fully Paid', 'Settled'].includes(t) ? 'paid' : ['Customer Due', 'Overdue', 'Partner Remittance Due'].includes(t) ? 'lost' : ''}">${esc(t)}</span>`;
const whoRecorded = (e) => (e.source === 'gateway' ? 'System (payment gateway)' : e.source === 'opening' ? 'Opening balance' : e.created_by ? (e.created_by === S.me.user_id ? 'You' : 'Team member') : 'System');
const partnerOf = (leadId) => { const l = S.leads.find((x) => x.id === leadId); return l && l.garage_id && !l.mechanic_id ? 'garage' : 'mechanic'; };
function entryRows(entries, withReverse = true) {
  const gone = new Set(S.ledger.filter((e) => e.entry_type === 'reversal').map((e) => e.reverses_id));
  if (!entries.length) return '<p class="muted small">No money recorded yet.</p>';
  return `<div style="overflow-x:auto"><table class="rtable"><thead><tr><th>Date</th><th>What</th><th>Amount</th><th>Details</th><th>Recorded by</th><th></th></tr></thead><tbody>${entries.map((e) => {
    const cancelled = gone.has(e.id), by = e.entry_type === 'customer_payment' && e.gateway_fee > 0 ? ` · gateway fee ${rupee2(e.gateway_fee)}` : '';
    return `<tr${cancelled || e.entry_type === 'reversal' ? ' style="opacity:.6"' : ''}><td>${esc(e.occurred_on)}</td><td>${esc(entryLabel(e, partnerOf(e.lead_id)))}${cancelled ? ' <span class="tiny muted">(deleted)</span>' : ''}</td><td><b>${e.entry_type === 'refund' ? '−' : ''}${rupee2(e.amount)}</b></td><td class="tiny muted">${esc([e.method, e.reference, e.reason, e.note].filter(Boolean).join(' · '))}${by}${e.settlement_status ? ` · <b>${e.settlement_status === 'settled' ? 'Settled' + (e.settled_on ? ' ' + esc(e.settled_on) : '') : 'Settlement pending'}</b> <button class="btn btn-ghost btn-sm" type="button" data-act="settle" data-id="${e.id}" data-to="${e.settlement_status === 'settled' ? 'no' : 'yes'}">${e.settlement_status === 'settled' ? 'Mark pending' : 'Mark settled'}</button>` : ''}</td><td class="tiny">${esc(whoRecorded(e))}<br><span class="muted">${esc(when(e.created_at))}</span></td><td>${withReverse && isOwner() && !cancelled && e.entry_type !== 'reversal' ? (e.source === 'gateway' ? '<span class="tiny muted">Refund it in the payment gateway dashboard</span>' : `<button class="btn btn-ghost btn-sm" type="button" data-act="finReverse" data-id="${e.id}">Delete</button>`) : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function finPanel(a) {
  const l = S.leads.find((x) => x.id === a.lead_id), k = S.finKind, input = (id, label, attrs = '') => `<label class="label" for="${id}">${label}</label><input id="${id}" ${attrs}>`;
  const gar = a.partnerKind === 'garage', kinds = Object.entries(FIN_KINDS).filter(([key]) => (key !== 'remittance' && key !== 'payout') || a.mechanicId);
  const needsBy = k === 'payment' || k === 'refund', needsReason = k === 'refund' || k === 'write_off';
  const chan = (c, n) => `<option value="${c}">${n}${k === 'refund' ? ' (holds ' + rupee2(a.byChannel[c]) + ')' : ''}</option>`;
  const forms = `<div class="card" style="margin-top:12px"><h3>Record money</h3>
    <label class="label" for="fin-kind">What happened</label><select id="fin-kind">${kinds.map(([key, n]) => `<option value="${key}"${key === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
    ${input('fin-amount', 'Amount (₹)', 'inputmode="decimal" maxlength="10" placeholder="0"')}
    ${needsBy ? `<label class="label" for="fin-by">${k === 'refund' ? 'Refunded from' : 'Who received the money'}</label><select id="fin-by">${chan('company_manual', 'The company (cash, bank or UPI)')}${chan('company_portal', 'The company, online (payment gateway)')}${a.mechanicId ? chan('mechanic', 'The mechanic ' + esc(a.mechanicName || '')) : gar ? chan('mechanic', 'The garage ' + esc(a.mechanicName || '')) : ''}</select>` : ''}
    ${k === 'remittance' || k === 'payout' ? `<p class="tiny muted" style="margin:8px 0 0">This is recorded for ${esc(a.mechanicName || 'the mechanic')} and settles their oldest jobs first.</p>` : ''}
    ${k === 'payment' ? `<div id="fin-portal" hidden>${input('fin-fee', 'Gateway fee (₹)', 'inputmode="decimal" maxlength="8" placeholder="0"')}${input('fin-txn', 'Gateway transaction ID', 'maxlength="80"')}<label class="label" for="fin-settle">Settlement</label><select id="fin-settle"><option value="pending">Pending</option><option value="settled">Settled to the bank</option></select></div>` : ''}
    ${input('fin-method', 'How (cash, UPI, bank transfer)', 'maxlength="40"')}${input('fin-ref', 'Reference or transaction ID (optional)', 'maxlength="80"')}${input('fin-on', 'Date', `type="date" max="${todayIST()}" value="${todayIST()}"`)}
    ${needsReason ? input('fin-reason', 'Reason (required)', 'maxlength="200"') : ''}${input('fin-note', 'Note (optional)', 'maxlength="300"')}
    <button class="btn btn-primary" style="margin-top:12px" type="button" data-act="finSave">Save entry</button></div>`;
  return `<div class="card fin-panel"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h2 style="margin:0">${esc(a.number)} · ${esc(a.customer)}</h2><button class="btn btn-ghost btn-sm" type="button" data-act="finClose">Close</button></div>
    <p style="margin:6px 0">${a.statusLabels.map(statusPill).join(' ')}</p>
    <div class="fin-grid"><dl class="kv"><dt>Service amount</dt><dd>${rupee2(a.service)}</dd><dt>GST${a.hasGst ? ' ' + a.gstRate + '%' : ''}</dt><dd>${a.hasGst ? rupee2(a.gst) : 'No GST charged'}</dd><dt>Invoice total</dt><dd><b>${rupee2(a.total)}</b></dd><dt>Collected by company</dt><dd>${rupee2(a.byChannel.company_manual)}</dd><dt>Collected online</dt><dd>${rupee2(a.byChannel.company_portal)}${a.gatewayFees ? ' <span class="tiny muted">(fee ' + rupee2(a.gatewayFees) + ')</span>' : ''}</dd><dt>Collected by ${gar ? 'garage' : 'mechanic'}</dt><dd>${rupee2(a.byChannel.mechanic)}</dd><dt>Customer balance</dt><dd><b>${rupee2(a.outstanding)}</b>${a.credit ? ' <span class="tiny muted">(customer credit ' + rupee2(a.credit) + ')</span>' : ''}${a.writtenOff ? ' <span class="tiny muted">(written off ' + rupee2(a.writtenOff) + ')</span>' : ''}</dd></dl>
    <dl class="kv">${a.mechanicId || gar ? `<dt>${a.partnerKind === 'garage' ? 'Garage' : 'Mechanic'}</dt><dd>${esc(a.mechanicName)} · ${a.mechanicPct}% of the service amount</dd><dt>${a.partnerKind === 'garage' ? 'Garage' : 'Mechanic'} earnings (full job)</dt><dd>${rupee2(a.earningsTotal)}</dd><dt>Company share (full job)</dt><dd>${rupee2(a.companyShareTotal)}</dd><dt>Earnings kept in hand</dt><dd>${rupee2(a.inHand)}</dd><dt>${a.partnerKind === 'garage' ? 'Garage' : 'Mechanic'} must pay the company</dt><dd><b>${rupee2(a.remitDue)}</b> <span class="tiny muted">of ${rupee2(a.remitObligation)}</span></dd><dt>Company must pay the ${gar ? 'garage' : 'mechanic'}</dt><dd><b>${rupee2(a.payoutDue)}</b> <span class="tiny muted">of ${rupee2(a.payoutObligation)}</span></dd>` : '<dt>Mechanic</dt><dd>None on this job</dd>'}</dl></div>
    <h3 style="margin:14px 0 6px">Money history</h3>${entryRows(S.ledger.filter((e) => e.lead_id === a.lead_id).sort((x, y) => new Date(y.created_at) - new Date(x.created_at)))}
    <div class="row-btns" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-act="openBooking" data-id="${a.lead_id}">Open booking</button></div></div>${forms}`;
}
/* Money tables: one component (admin/money-table.js) for Sales, Mechanic ledgers, Invoices and Reports. Formatting only; every figure still comes from the same model fields. */
function salesTable(rows) {
  const t = totalsRow(rows), sh = (a) => shareCompact(a), mc = moneyCell;
  const cust = (a) => `<span class="mt-name" title="${esc(a.customer || '')}">${esc(a.customer || '–')}</span>${a.phone ? `<span class="mt-sub">${esc(a.phone)}</span>` : ''}`;
  const cols = [
    { k: 'inv', label: 'Invoice', w: 120, kind: 'inv', sticky: 1, card: 'head', cell: (a) => `<b class="mt-inv">${esc(a.number)}</b><span class="mt-sub">${esc(dateText(a.issuedAt))}</span>` },
    { k: 'cust', label: 'Customer', w: 150, kind: 'text', sticky: 1, card: 'head', cell: cust },
    { k: 'mech', label: 'Partner', w: 110, kind: 'text', card: 'detail', cell: (a) => `<span class="mt-name" title="${esc(a.mechanicName || '')}">${esc(a.mechanicName || '–')}</span>` },
    { k: 'share', label: 'Share', w: 84, kind: 'text', card: 'detail', cell: (a) => { const s = sh(a); return `<span class="mt-share" title="${esc(s.title)}">${esc(s.text)}${s.pct == null ? '' : `<i class="mt-bar" style="--p:${s.pct}%"></i>`}</span>`; } },
    { k: 'total', label: 'Total', w: 100, kind: 'num', card: 'head', cell: (a) => `<b>${mc(a.total)}</b>` },
    { k: 'company', label: 'Company', w: 96, kind: 'num', card: 'detail', cell: (a) => mc(a.byChannel.company_manual) },
    { k: 'online', label: 'Online', w: 90, kind: 'num', card: 'detail', cell: (a) => mc(a.byChannel.company_portal) },
    { k: 'mechanic', label: 'Partner', w: 96, kind: 'num', card: 'detail', cell: (a) => mc(a.byChannel.mechanic) },
    { k: 'outstanding', label: 'Customer owes', w: 104, kind: 'num', card: 'head', cell: (a) => mc(a.outstanding) },
    { k: 'remitDue', label: 'Mechanic owes us', w: 104, kind: 'num', card: 'detail', cell: (a) => mc(a.remitDue) },
    { k: 'payoutDue', label: 'We owe mechanic', w: 104, kind: 'num', card: 'detail', cell: (a) => mc(a.payoutDue) },
    { k: 'status', label: 'Status', w: 200, kind: 'chips', card: 'head', cell: (a) => chipsHtml(a.statusLabels) },
  ];
  const foot = { inv: `Total (${t.count})`, total: `<b>${mc(t.total)}</b>`, company: mc(t.company), online: mc(t.online), mechanic: mc(t.mechanic), outstanding: mc(t.outstanding), remitDue: mc(t.remitDue), payoutDue: mc(t.payoutDue) };
  const cardHead = (a) => `<div class="mt-ch"><span><b class="mt-inv">${esc(a.number)}</b><span class="mt-sub">${esc(dateText(a.issuedAt))}</span></span><span class="mt-ct"><b>${mc(a.total)}</b><span class="mt-sub">${Number(a.outstanding) ? "Owes " + mc(a.outstanding) : "Nothing owed"}</span></span></div><div class="mt-cn">${cust(a)}</div><div class="mt-cs">${chipsHtml(a.statusLabels)}</div>`;
  return tableHtml({ cols, rows, foot, cardHead, cls: 'mt-sales', label: 'All jobs', rowAttrs: (a) => `data-lead="${a.lead_id}"` });
}
function sales() {
  const f = S.sf, m = salesModel(), rows = filterAccounts(m.accounts, { mechanic: f.mechanic, status: f.status, q: f.q, channel: f.channel, gst: f.gst, ...sfRange() }).sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt));
  const c = summaryCards(rows, S.ledger), opt = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${label}</option>`;
  const fin = S.finJob && m.accounts.find((a) => a.lead_id === S.finJob);
  const kpi = (v, l) => `<div class="kpi"><b>${rupee2(v)}</b><span>${l}</span></div>`;
  const STAT = ['Unpaid', 'Partially Paid', 'Fully Paid', 'Customer Due', 'Overdue', 'Partner Remittance Due', 'Partner Payout Due', 'Settled'];
  const table = rows.length ? salesTable(rows) : '<p class="muted">No jobs match. Jobs appear here once they are completed or have a payment.</p>';
  return `<h1>Sales and collections</h1><p class="muted">Every invoice, who collected the money, and what the customer, the mechanic and the company each still owe.</p>
  <div id="tgRoot"></div>
  ${isOwner() ? '<details class="ip-det"><summary>Import leads</summary><div id="ipRoot"></div></details>' : ''}
  <div id="spRoot"></div>
  <div class="kpis">${kpi(c.invoiceSales, 'Invoice sales')}${kpi(c.collectedManual, 'Collected by the company')}${kpi(c.collectedPortal, 'Collected online')}${kpi(c.collectedMechanic, 'Collected by partners')}${kpi(c.customerOutstanding, 'Customers still owe')}${kpi(c.gst, 'GST in these invoices')}${kpi(c.mechanicsOweCompany, 'Partners owe the company')}${kpi(c.payoutsPending, 'Company owes partners')}${kpi(c.payoutsPaid, 'Partner payouts paid')}${c.gatewayFees ? kpi(c.gatewayFees, 'Gateway fees paid') : ''}</div>
  ${fin ? finPanel(fin) : ''}
  <div class="mt-filters" role="search"><label class="mt-f"><span>Period</span><select id="sf-period" aria-label="Period">${IPERIODS.map(([k, n]) => opt(k, f.period, n)).join('')}</select></label>
    <label class="mt-f"><span>Partner</span><select id="sf-mech" aria-label="Partner">${opt('', f.mechanic, 'All partners')}${partnerOptions(f.mechanic)}${opt('none', f.mechanic, 'No partner')}</select></label>
    <label class="mt-f"><span>Status</span><select id="sf-status" aria-label="Status">${opt('', f.status, 'Any status')}${STAT.map((x) => opt(x, f.status, x)).join('')}</select></label>
    <label class="mt-f"><span>Collected by</span><select id="sf-channel" aria-label="Collected by">${opt('', f.channel, 'Anyone')}${opt('company_manual', f.channel, 'Company, manual')}${opt('company_portal', f.channel, 'Company, online')}${opt('mechanic', f.channel, 'Mechanic')}</select></label>
    <label class="mt-f"><span>Invoice type</span><select id="sf-gst" aria-label="Invoice type">${opt('', f.gst, 'Any invoice')}${opt('with', f.gst, 'With GST')}${opt('without', f.gst, 'No GST')}</select></label>
    <label class="mt-f mt-f-date"><span>From</span><input id="sf-from" type="date" value="${esc(f.from)}" aria-label="From date"></label>
    <label class="mt-f mt-f-date"><span>To</span><input id="sf-to" type="date" value="${esc(f.to)}" aria-label="To date"></label>
    <label class="mt-f mt-f-q"><span>Search</span><input id="sf-q" type="search" placeholder="Invoice, name, booking" value="${esc(f.q)}" aria-label="Search"></label>
    <div class="mt-f-btns"><button class="btn btn-ghost btn-sm" type="button" data-act="salesCsv">Jobs CSV</button><button class="btn btn-ghost btn-sm" type="button" data-act="ledgerCsv">All transactions CSV</button></div></div>
  <div class="card" style="margin-top:14px"><h3>All jobs (${rows.length})</h3>${table}</div>`;
}
function mlJobsTable(jobs) {
  const M = moneyCell;
  return tableHtml({ rowAttrs: (j) => `data-lead="${j.lead_id}"`, cols: [
    { k: 'no', label: 'Invoice', w: 140, kind: 'inv', sticky: 1, cell: (j) => `<b class="mt-inv">${esc(j.number)}</b><span class="mt-sub">${esc(dateText(j.issuedAt))}</span>` },
    { k: 'tot', label: 'Total', w: 112, kind: 'num', cell: (j) => `<b>${M(j.total)}</b>` },
    { k: 'mc', label: 'Collected by mechanic', w: 140, kind: 'num', cell: (j) => M(j.byChannel.mechanic) },
    { k: 'earn', label: 'Earnings', w: 112, kind: 'num', cell: (j) => M(j.payoutObligation + j.inHand) },
    { k: 'owes', label: 'Owes the company', w: 128, kind: 'num', cell: (j) => M(j.remitDue) },
    { k: 'due', label: 'Company owes', w: 120, kind: 'num', cell: (j) => M(j.payoutDue) },
  ], rows: jobs });
}
function mechledger() {
  const m = salesModel(), list = m.mechAccts.sort((a, b) => (b.remitRemaining + b.payoutRemaining) - (a.remitRemaining + a.payoutRemaining));
  const card = (a) => {
    const id = a.mechanic.id, open = S.mlOpen === id, entries = S.ledger.filter((e) => (e.mechanic_id === id || e.garage_id === id) && ['remittance', 'payout', 'reversal'].includes(e.entry_type)).sort((x, y) => new Date(y.created_at) - new Date(x.created_at));
    const f = (kind, label) => `<div class="card" style="margin-top:10px"><b>${label}</b><label class="label" for="ml-amount-${id}-${kind}">Amount (₹)</label><input id="ml-amount-${id}-${kind}" inputmode="decimal" maxlength="10"><label class="label" for="ml-method-${id}-${kind}">How</label><input id="ml-method-${id}-${kind}" maxlength="40" placeholder="UPI, cash, bank transfer"><label class="label" for="ml-ref-${id}-${kind}">Reference (optional)</label><input id="ml-ref-${id}-${kind}" maxlength="80"><label class="label" for="ml-on-${id}-${kind}">Date</label><input id="ml-on-${id}-${kind}" type="date" max="${todayIST()}" value="${todayIST()}"><button class="btn btn-primary btn-sm" style="margin-top:10px" type="button" data-act="mlSave" data-id="${id}" data-kind="${kind}">Save</button></div>`;
    const jobs = a.jobAccounts.sort((x, y) => new Date(y.issuedAt) - new Date(x.issuedAt));
    return `<div class="card ml-card${open ? ' is-open' : ''}" style="margin-top:12px"><button class="row ml-head" type="button" data-act="mlOpen" data-id="${id}" style="border-radius:12px;width:100%"><span><b>${esc(a.mechanic.name)}</b>${a.kind === 'garage' ? ' <span class="pill p-info">Garage</span>' : ''}<br><span class="meta">${a.mechanic.phone ? '+91 ' + esc(a.mechanic.phone) + ' · ' : ''}${a.mechanic.area ? esc(a.mechanic.area) + ' · ' : ''}${a.jobs} job${a.jobs === 1 ? '' : 's'} · ${a.mechanic.payout_rate || 0}% of the service amount</span></span><span>${statusPill(a.status)}</span><span><b>${a.net === 0 ? '' : rupee2(Math.abs(a.net))}</b><br><span class="meta">${esc(a.netLabel)}</span></span></button>
    <div class="kpis" style="margin-top:10px"><div class="kpi"><b>${rupee2(a.serviceSales)}</b><span>Service sales</span></div><div class="kpi"><b>${rupee2(a.directCollected)}</b><span>Collected directly</span></div><div class="kpi"><b>${rupee2(a.earnings)}</b><span>Earnings</span></div><div class="kpi"><b>${rupee2(a.remitRemaining)}</b><span>Owes the company</span></div><div class="kpi"><b>${rupee2(a.payoutRemaining)}</b><span>Company owes</span></div><div class="kpi"><b>${rupee2(a.remitted)}</b><span>Paid to the company</span></div><div class="kpi"><b>${rupee2(a.paidOut)}</b><span>Paid out to the ${a.kind === 'garage' ? 'garage' : 'mechanic'}</span></div></div>
    ${(() => { const mm = a.kind === 'garage' ? a.mechanic : S.mechanics.find((x) => x.id === id); if (!mm || !mm.phone) return ''; const jobsS = [...a.jobAccounts].sort((x, y) => new Date(y.issuedAt) - new Date(x.issuedAt)); const t = statementShareText({ mechanicName: mm.name, rows: jobsS.map((j) => ({ ref: j.ref, date: new Date(j.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), place: j.jobPlace, earnings: j.earningsTotal })), totals: { earnings: a.earnings, remitDue: a.remitRemaining, payoutDue: a.payoutRemaining, net: a.net, netLabel: a.netLabel } }); return `<p style="margin:10px 0 0"><a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${esc(waLink(mm.phone, t))}">Share statement on WhatsApp</a></p>`; })()}
    ${open ? `<h3 style="margin:14px 0 6px">Jobs</h3>${mlJobsTable(jobs)}
    <h3 style="margin:14px 0 6px">Settlements</h3>${entryRows(entries)}<div class="fin-grid">${f('remittance', esc(a.mechanic.name) + ' paid the company')}${f('payout', 'The company paid ' + esc(a.mechanic.name))}</div>` : '<p class="tiny muted" style="margin:8px 0 0">Tap to see the jobs and record a settlement.</p>'}</div>`;
  };
  const mlAv = (name) => { const n = String(name || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim(), ps = n.split(/\s+/).filter(Boolean), ini = ((ps[0] || '?')[0] + (ps.length > 1 ? ps[ps.length - 1][0] : '')).toUpperCase(); let h = 0; for (const ch of n) h = (h * 31 + ch.codePointAt(0)) % 6; return `<span class="av c${h}" aria-hidden="true">${esc(ini)}</span>`; };
  const mlTable = list.length ? `<div class="ml-tablewrap"><table class="grid ml-table"><thead><tr><th>Partner</th><th>Contact</th><th class="num">Jobs</th><th class="num">Service sales</th><th class="num">Earnings</th><th class="num">Owes us</th><th class="num">We owe</th><th>Status</th><th></th></tr></thead><tbody>${list.map((a) => `<tr class="${S.mlOpen === a.mechanic.id ? 'is-open' : ''}"><td><div class="bk-cell">${mlAv(a.mechanic.name)}<span class="bk-name"><b>${esc(a.mechanic.name)}</b><small><span class="st ${a.kind === 'garage' ? 's-g' : 's-b'}">${a.kind === 'garage' ? 'Garage' : 'Mechanic'}</span></small></span></div></td><td>${a.mechanic.phone ? '+91 ' + esc(a.mechanic.phone) : '–'}<br><span class="meta">${esc(a.mechanic.area || '')}${a.mechanic.payout_rate ? (a.mechanic.area ? ' · ' : '') + a.mechanic.payout_rate + '%' : ''}</span></td><td class="num">${a.jobs}</td><td class="num">${rupee2(a.serviceSales)}</td><td class="num">${rupee2(a.earnings)}</td><td class="num">${rupee2(a.remitRemaining)}</td><td class="num">${rupee2(a.payoutRemaining)}</td><td>${statusPill(a.status)}</td><td class="num"><button class="btn btn-ghost btn-sm" type="button" data-act="mlOpen" data-id="${a.mechanic.id}">${S.mlOpen === a.mechanic.id ? 'Close' : 'Open'}</button></td></tr>`).join('')}</tbody></table></div>` : '';
  const totOwe = list.reduce((t, a) => t + a.remitRemaining, 0), totDue = list.reduce((t, a) => t + a.payoutRemaining, 0), totNet = totDue - totOwe;
  const totals = `<div class="kpis" aria-label="Total outstanding across all partners"><div class="kpi"><b>${rupee2(totOwe + totDue)}</b><span>Total outstanding (both ways)</span></div><div class="kpi"><b>${rupee2(totOwe)}</b><span>Partners owe the company</span></div><div class="kpi"><b>${rupee2(totDue)}</b><span>Company owes partners</span></div><div class="kpi"><b>${rupee2(Math.abs(totNet))}</b><span>${totNet > 0 ? 'Net: the company owes' : totNet < 0 ? 'Net: mechanics owe the company' : 'Net: settled'}</span></div></div>`;
  return `<h1>Partner ledgers</h1><p class="muted">Mechanics and garages in one place: what each partner owes the company, what the company owes them, and the net of the two. The two balances are never mixed.</p>${totals}${mlTable}${list.map(card).join('') || '<p class="muted">No mechanic jobs yet.</p>'}`;
}
/* ---------- customer bookings: everything one customer has booked, billed and paid ---------- */
/* "Customer bookings" is now the same screen as Customers (kept as a tab id so bookmarks and links still work). */
const custbook = () => customers();
function custbookDetail() {
  const c = S.customers.find((x) => x.id === S.cb.id);
  if (!c) return '<div class="card cu-empty"><p class="muted" style="margin:0">Select a customer to see their bookings, invoices and payments.</p></div>';
  const accounts = salesModel().accounts, rows = bookingRows({ customer: c, leads: S.leads, accounts, svcName }), sm = summarize(rows), ids = new Set(rows.map((r) => r.id));
  const bikes = S.bikes.filter((b) => b.customer_id === c.id).map((b) => [b.brand, b.model].filter(Boolean).join(' ')).filter(Boolean);
  const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`, leadById = Object.fromEntries(S.leads.map((x) => [x.id, x]));
  const invs = S.invoicesAll.filter((r) => ids.has(r.lead_id)).sort((a, b) => new Date(b.issued_at) - new Date(a.issued_at));
  const ents = S.ledger.filter((e) => ids.has(e.lead_id)).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const refOf = Object.fromEntries(rows.map((r) => [r.id, r.ref]));
  const gone = new Set(S.ledger.filter((e) => e.entry_type === 'reversal').map((e) => e.reverses_id));
  const bookingTable = rows.length ? `<div class="scroll"><table style="min-width:640px"><thead><tr><th>Booking</th><th>Service</th><th>When</th><th>Status</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Due</th></tr></thead><tbody>${rows.map((r) => `<tr class="inv-tr${paidInfo(leadById[r.id] || {}).paid ? ' is-paid' : ''}" data-lead="${r.id}" tabindex="0"><td><b class="mono">${esc(r.ref)}</b><br><span class="tiny muted">${esc(when(r.createdAt))}</span></td><td>${esc(r.service)}</td><td>${esc(r.when || '—')}</td><td><span class="pill ${r.status}">${esc(LABEL[r.status] || r.status)}</span> ${paidChipHtml(leadById[r.id] || {})}</td><td class="num">${rupee2(r.total)}${r.kind === 'estimate' ? '<br><span class="tiny muted">estimate</span>' : ''}</td><td class="num">${rupee2(r.paid)}</td><td class="num">${r.balance > 0.005 ? '<b>' + rupee2(r.balance) + '</b>' : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">No bookings yet.</p>';
  const invTable = invs.length ? `<div class="scroll"><table style="min-width:520px"><thead><tr><th>Invoice</th><th>Booking</th><th class="num">Total</th><th>GST</th><th>State</th></tr></thead><tbody>${invs.map((r) => `<tr class="inv-tr" data-lead="${r.lead_id}" tabindex="0"${r.voided_at ? ' style="opacity:.6"' : ''}><td><b>${esc(r.number)}</b><br><span class="tiny muted">${esc(when(r.issued_at))}</span></td><td class="mono">${esc(refOf[r.lead_id] || '')}</td><td class="num">${rupee2(r.total)}</td><td>${r.has_gst ? r.gst_rate + '%' : 'None'}</td><td>${r.voided_at ? '<span class="pill p-bad">Deleted</span>' : '<span class="pill p-ok">Active</span>'}</td></tr>`).join('')}</tbody></table></div><p class="tiny muted" style="margin:8px 0 0">Open a booking to delete or restore its invoice.</p>` : '<p class="muted" style="margin:0">No saved invoices. A copy is saved each time an invoice is printed or emailed.</p>';
  return `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:start"><div><h2 style="margin:0">${esc(String(c.name || '').trim() || '(no name)')}</h2><p class="muted" style="margin:4px 0 0">+91 ${esc(normPhone(c.phone) || c.phone)}${c.email ? ' · ' + esc(c.email) : ''}${c.area ? ' · ' + esc(c.area) : ''}</p>${bikes.length ? `<p class="tiny muted" style="margin:4px 0 0">${esc(bikes.join(', '))}</p>` : ''}${c.company_name ? `<p class="tiny muted" style="margin:4px 0 0">${esc(c.company_name)}${c.gstin ? ' · GSTIN ' + esc(c.gstin) : ''}</p>` : ''}</div>
    <div class="row-btns" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" type="button" data-act="cbEdit">Edit customer</button><button class="btn btn-primary btn-sm" type="button" data-act="cbNewBooking">New booking</button></div></div>
    <div class="kpis" style="margin-top:14px">${kpi(sm.bookings, 'Bookings')}${kpi(rupee2(sm.billed), 'Invoiced')}${kpi(rupee2(sm.paid), 'Paid')}${kpi(rupee2(sm.due), 'Still due')}</div></div>
  <div class="card" style="margin-top:12px"><h3>Bookings</h3>${bookingTable}</div>
  <div class="card" style="margin-top:12px"><h3>Invoices</h3>${invTable}</div>
  <div class="card" style="margin-top:12px"><h3>Payments</h3>${ents.length ? `<div class="scroll"><table style="min-width:620px"><thead><tr><th>Date</th><th>Booking</th><th>What</th><th class="num">Amount</th><th>Recorded by</th><th></th></tr></thead><tbody>${ents.map((e) => { const del = gone.has(e.id); return `<tr${del || e.entry_type === 'reversal' ? ' style="opacity:.6"' : ''}><td>${esc(e.occurred_on)}</td><td class="mono">${esc(refOf[e.lead_id] || '')}</td><td>${esc(entryLabel(e))}${del ? ' <span class="tiny muted">(deleted)</span>' : ''}</td><td class="num"><b>${e.entry_type === 'refund' ? '−' : ''}${rupee2(e.amount)}</b></td><td class="tiny">${esc(whoRecorded(e))}</td><td>${isOwner() && !del && e.entry_type !== 'reversal' ? (e.source === 'gateway' ? '<span class="tiny muted">Refund it in the payment gateway dashboard</span>' : `<button class="btn btn-ghost btn-sm" type="button" data-act="finReverse" data-id="${e.id}">Delete</button>`) : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">No payments recorded.</p>'}</div>`;
}
function activity() { return '<h1>Activity</h1><p class="muted">Every admin action, newest first.</p><div class="list" id="act"><p class="muted" style="padding:16px">Loading…</p></div>'; }
async function loadActivity() {
  const { data } = await sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(100);
  const el = $('#act'); if (!el) return;
  el.innerHTML = (data ?? []).map((a) => `<div class="row" style="cursor:default"><span class="meta">${when(a.created_at)}</span><span>${esc(a.action.replace(/_/g, ' '))}<br><span class="meta">${esc(JSON.stringify(a.details))}</span></span><span class="meta">${a.actor ? (a.actor === S.me.user_id ? 'You' : 'Team') : 'System'}</span></div>`).join('') || '<p class="muted" style="padding:16px">No activity yet.</p>';
}

sb.auth.getSession().then(({ data }) => { if (data.session && !recovering) boot(); });

// Phone card twin (design system phase 1): wide tables get data-label attributes so ds.css can show each row as a card under 700px. Attributes only, no behaviour.
{ let queued = false; new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; labelTables(document.body); }); }).observe(document.body, { childList: true, subtree: true }); }

// Service Watch (Today group): stuck or at-risk jobs, urgent first. Same rules and card markup as Crew (admin/watch.js); the amount shows because every admin may see money.
function watchView() { return '<div class="view-head"><div><h1>Service Watch</h1><p>Jobs that are stuck or at risk. Urgent first, then the longest stuck.</p></div></div><div id="swWrap" aria-live="polite">' + LOADING + '</div>'; }
async function loadWatch() {
  const w = $('#swWrap'); if (!w) return;
  try {
    const list = watchList(await adminRpc('crm_service_watch'), true); S.watchRows = list;
    const red = list.filter((x) => x.severity === 'red').length;
    w.innerHTML = list.length ? `<p class="small muted"><b>${red}</b> urgent · ${list.length - red} to watch</p>` + list.map(watchCard).join('') : '<div class="mx-empty" role="status"><b>Nothing is stuck. All jobs are moving.</b></div>';
  } catch (e) { w.innerHTML = '<div class="mx-error" role="alert"><b>Service Watch could not load.</b><p>' + esc(e.message || String(e)) + '</p><button class="btn" type="button" data-w="retry">Try again</button></div>'; }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#swWrap [data-w]'); if (!b) return;
  if (b.dataset.w === 'retry') return loadWatch();
  const i = (S.watchRows || []).find((x) => x.lead_id === b.dataset.id); if (!i) return;
  if (b.dataset.w === 'open') { S.tab = 'leads'; render(); openLead(i.lead_id); }
  if (b.dataset.w === 'reassign') garageDesk.assign({ lead: { id: i.lead_id, booking_id: i.ref, area: i.area }, moveFrom: i.garage_id || undefined }).catch((err) => toast(err.message || String(err), true));
});

// Admin's own dialogs (.modal-box) get the same close button as the shared ones; it presses that dialog's own Close or Cancel button.
new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) { const box = n.nodeType === 1 ? (n.matches('.modal-box') ? n : n.querySelector('.modal-box')) : null; if (!box || box.querySelector(':scope > .dlg-x')) continue;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'dlg-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
  x.addEventListener('click', () => { const b = [...box.querySelectorAll('button')].find((c) => /^(close|cancel|not now|no, keep it)$/i.test(c.textContent.trim())); if (b) b.click(); else (box.closest('.modal-back,.modal') || box).remove(); });
  box.prepend(x); } }).observe(document.body, { childList: true, subtree: true });

document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr.row-link')) e.target.click(); });

// The 'More' menu on a partner row closes when you pick an item or click elsewhere.
document.addEventListener('click', (e) => { document.querySelectorAll('.pv-more[open]').forEach((d) => { if (!d.contains(e.target) || e.target.closest('.pv-menu button')) d.removeAttribute('open'); }); });
