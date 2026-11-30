// The top of a booking, the same in Admin and Crew (new design, Stage 1). Pure functions: no page, no database, so Node can test them.
// ONE file: crm/booking-head.js is the source; admin/booking-head.js is a copy (scripts/shared-files.txt).
// It shows only what is already stored. A step that cannot be told from the data stays "to do" rather than guessing "done".
import { esc } from './ds.js';

export const PROGRESS = [['confirmed', 'Confirmed'], ['assigned', 'Assigned'], ['code', 'Customer code'], ['quote', 'Quote approved'], ['work', 'Work'], ['final', 'Final payment'], ['invoice', 'Invoice']];
const STAGE_ORDER = ['on_the_way', 'arrived', 'started', 'repair_doorstep', 'picked_up', 'ready', 'returned'];
const stageAtLeast = (stage, min) => STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(min) && STAGE_ORDER.indexOf(stage) >= 0;

/** Seven steps, each done, current or todo. in: { confirmed, assigned, stage, quoteStatus, completed, balance, hasInvoice, closed } */
export function progressSteps(i = {}) {
  const q = String(i.quoteStatus || '');
  const done = {
    confirmed: !!i.confirmed,
    assigned: !!i.assigned,
    code: stageAtLeast(i.stage, 'started'),
    quote: q === 'approved_self' || q === 'approved_admin' || q === 'approved',
    work: !!i.completed || stageAtLeast(i.stage, 'ready'),
    final: !!i.completed && i.balance != null && Number(i.balance) <= 0.005,
    invoice: !!i.hasInvoice,
  };
  let seenCurrent = false;
  const steps = PROGRESS.map(([key, label]) => {
    let state = done[key] ? 'done' : 'todo';
    if (state === 'todo' && !seenCurrent && !i.closed) { state = 'current'; seenCurrent = true; }
    return { key, label, state };
  });
  return steps;
}

/** Total, paid and balance from the invoice figures. Missing total -> null (shown as a dash), never a made-up zero. */
export function moneyTriple({ total, paid } = {}) {
  const t = total == null || total === '' ? null : Number(total), p = Number(paid) || 0;
  if (t == null || Number.isNaN(t)) return { total: null, paid: p, balance: null };
  return { total: t, paid: p, balance: Math.max(0, Math.round((t - p) * 100) / 100) };
}

const inr = (n) => (n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));

/** The progress line as HTML. Accessible: one sentence for screen readers, the dots are decoration. */
export function progressHtml(steps) {
  const cur = steps.find((s) => s.state === 'current'), doneN = steps.filter((s) => s.state === 'done').length;
  const say = doneN === steps.length ? 'All seven steps done.' : `${doneN} of ${steps.length} steps done${cur ? '. Next: ' + cur.label : ''}.`;
  return `<ol class="mx-prog" aria-label="${esc(say)}">${steps.map((s) => `<li class="mx-prog__s mx-prog__s--${s.state}"${s.state === 'current' ? ' aria-current="step"' : ''}><span class="mx-prog__dot" aria-hidden="true"></span><span class="mx-prog__l">${esc(s.label)}</span></li>`).join('')}</ol>`;
}

/** Invoice total, Paid, Balance. A balance above zero is amber, zero is green. */
export function moneyHtml(m) {
  const tone = m.balance == null ? '' : m.balance > 0.005 ? ' mx-money3__v--due' : ' mx-money3__v--ok';
  return `<dl class="mx-money3"><div><dt>Invoice total</dt><dd class="mx-money3__v">${inr(m.total)}</dd></div><div><dt>Paid</dt><dd class="mx-money3__v">${inr(m.paid)}</dd></div><div><dt>Balance</dt><dd class="mx-money3__v${tone}">${inr(m.balance)}</dd></div></dl>`;
}

const DOOR = { none: 'No code yet', open: 'Code ready, not used yet', locked: 'Locked after 5 wrong tries', expired: 'Code expired', verified: 'Verified at the door' };
const DOOR_TONE = { verified: 'good', open: 'warn', none: '', locked: 'bad', expired: 'bad' };
/** Customer code card: shows only the state, never the code itself. door: none | open | locked | expired | verified (or missing = not loaded). */
export function codeCardHtml(door, { actions = false } = {}) {
  const known = Object.prototype.hasOwnProperty.call(DOOR, door);
  const tone = known ? DOOR_TONE[door] : '';
  // A booked booking (made online or by hand) can make, show, send and renew the code from this box. The code itself is only shown in the dialog.
  const btn = (act, text, primary) => `<button class="mx-btn mx-btn--${primary ? 'primary' : 'ghost'}" type="button" data-flow="${act}">${text}</button>`;
  const row = actions && door !== 'verified' ? `<div class="mx-card3__a">${known && door !== 'none' ? btn('doorCode', 'Show code') + btn('sendDoorCode', 'Send on WhatsApp') + btn('newDoorCode', 'New code') : btn('newDoorCode', 'Make customer code', true)}</div>` : '';
  return `<div class="mx-card3"><h3>Customer code</h3><p class="mx-card3__v${tone ? ' mx-card3__v--' + tone : ''}">${esc(known ? DOOR[door] : 'Not loaded yet')}</p><p class="mx-card3__s">The customer shares a 4-digit code before the bike leaves. It is never shown here.</p>${row}</div>`;
}
/** Partner card: who the job is assigned to. p: { name, kind: 'garage'|'technician', phone }. Phone is shown in full to staff who can already see it. */
export function partnerCardHtml(p) {
  if (!p || !p.name) return '<div class="mx-card3"><h3>Partner</h3><p class="mx-card3__v">Not assigned yet</p></div>';
  const kind = p.kind === 'garage' ? 'Partner garage' : 'Technician';
  return `<div class="mx-card3"><h3>Partner</h3><p class="mx-card3__v">${esc(p.name)}</p><p class="mx-card3__s">${kind}${p.phone ? ' · ' + esc(p.phone) : ''}</p></div>`;
}
