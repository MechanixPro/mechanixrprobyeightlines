// admin/board.js — which bookings belong on the Today board, and what the next honest step is (no DOM, no Supabase), so it can be tested in Node.
const SLOT_ORDER = { asap: 0, morning: 1, afternoon: 2, evening: 3 };
const istDay = (v) => new Date(new Date(v).getTime() + 330 * 60000).toISOString().slice(0, 10);

export function boardGroups(leads, { now = Date.now() } = {}) {
  const today = istDay(now), late = now - 30 * 60000, week = now - 7 * 864e5;
  const g = { needsReply: [], quotePay: [], visits: [], done: [] };
  for (const l of leads) {
    if (l.status === 'new' && new Date(l.created_at).getTime() < late && new Date(l.created_at).getTime() > week) g.needsReply.push(l);
    else if (['contacted', 'quoted', 'payment_sent'].includes(l.status)) g.quotePay.push(l);
    else if (['scheduled', 'paid'].includes(l.status) && l.preferred_date === today) g.visits.push(l);
    else if (l.status === 'completed' && l.completed_at && istDay(l.completed_at) === today) g.done.push(l);
  }
  const bySlot = (a, b) => (SLOT_ORDER[a.preferred_slot] ?? 9) - (SLOT_ORDER[b.preferred_slot] ?? 9) || String(a.preferred_time || '').localeCompare(String(b.preferred_time || ''));
  g.visits.sort(bySlot);
  g.needsReply.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  g.quotePay.sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
  return g;
}

// One tap moves a booking a single step. Steps that need a decision (confirming a quote, taking payment) open the full booking instead.
const NEXT = { new: ['Mark contacted', 'contacted'], contacted: ['Mark quoted', 'quoted'], paid: ['Confirm visit', 'scheduled'], scheduled: ['Mark done', 'completed'] };
export function nextStep(status) { const n = NEXT[status]; return n ? { label: n[0], to: n[1] } : null; }

// Paid bookings must stand out. "Paid" = a confirmation fee or payment was received. "Needs a garage" = paid, still open, no garage (or earlier mechanic) assigned.
export function paidInfo(l) {
  const fee = l.confirm_paid_at && l.confirm_fee != null ? Number(l.confirm_fee) : 0, amount = Math.max(fee, Number(l.paid_amount) || 0);   // the total paid so far; the fee alone only until more comes in
  const paid = amount > 0 && !!(l.confirm_paid_at || Number(l.paid_amount) > 0);
  const open = !['completed', 'lost', 'junk', 'cancelled'].includes(l.status);   // a cancelled booking never needs a mechanic
  return { paid, amount, open, needsMechanic: paid && open && !l.mechanic_id && !l.garage_id };
}
export const paidNeedsMechanic = (leads) => leads.filter((l) => !l.deleted_at && paidInfo(l).needsMechanic);

// The five stage cards of the Today board: New, Quoted, Paid, On the way, Done. Same bookings and rules as boardGroups; only the grouping is by stage.
// onWay = the ids of bookings whose mechanic is on the way, arrived or working at the door (from the Dispatch list). A booking shows in ONE column.
export const WAY_STAGES = ['on_the_way', 'arrived', 'started', 'repair_doorstep', 'picked_up'];
export function stageGroups(leads, { now = Date.now(), onWay = new Set() } = {}) {
  const today = istDay(now), week = now - 7 * 864e5;
  const g = { new: [], quoted: [], paid: [], onway: [], done: [] };
  for (const l of leads) {
    if (l.deleted_at) continue;
    const t = new Date(l.created_at).getTime();
    if (l.status === 'new' && t > week) g.new.push(l);
    else if (['contacted', 'quoted', 'payment_sent'].includes(l.status)) g.quoted.push(l);
    else if (['paid', 'scheduled'].includes(l.status) && onWay.has(l.id)) g.onway.push(l);
    else if (['paid', 'scheduled'].includes(l.status) && (paidInfo(l).paid || l.preferred_date === today)) g.paid.push(l);
    else if (l.status === 'completed' && l.completed_at && istDay(l.completed_at) === today) g.done.push(l);
  }
  const bySlot = (a, b) => (SLOT_ORDER[a.preferred_slot] ?? 9) - (SLOT_ORDER[b.preferred_slot] ?? 9) || String(a.preferred_time || '').localeCompare(String(b.preferred_time || ''));
  g.paid.sort((a, b) => Number(paidInfo(b).needsMechanic) - Number(paidInfo(a).needsMechanic) || bySlot(a, b));   // paid with no mechanic first
  g.new.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  g.quoted.sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
  g.onway.sort(bySlot);
  return g;
}
