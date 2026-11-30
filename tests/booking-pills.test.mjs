import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLS, pillsHtml, maskPhone } from '../admin/booking-pills.js';
const src = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');

test('every pill value is a status the list filter understands', () => {
  const f = src.slice(src.indexOf('function filtered('), src.indexOf('function renderList() {'));
  for (const [v] of PILLS) if (!['open', 'all', 'overdue', 'junk', 'cancelled', 'paid', 'today', 'enq_done'].includes(v)) assert.ok(['new', 'contacted', 'quoted', 'payment_sent', 'completed', 'lost'].includes(v), v);
  assert.match(f, /'open'/); assert.match(f, /'overdue'/); assert.match(f, /'junk'/); assert.match(f, /ST === 'today'/);
});
test('pills show counts, mark the active one, hide empty rare ones', () => {
  const h = pillsHtml({ open: 14, new: 3, paid: 5 }, 'open');
  assert.match(h, /data-pill="open" aria-pressed="true">Open <span class="pill-n">14/);
  assert.match(h, /data-pill="paid" aria-pressed="false">Booked <span class="pill-n">5/);
  assert.doesNotMatch(h, /data-pill="junk"/); assert.doesNotMatch(h, /data-pill="overdue"/);
  assert.match(pillsHtml({ junk: 2 }, 'open'), /data-pill="junk"/);
  assert.match(pillsHtml({}, 'junk'), /data-pill="junk"/);
});
test('phone mask keeps two digits at each end and never shows the middle', () => {
  assert.equal(maskPhone('9000000001'), '90•••••01');
  assert.equal(maskPhone('+91 90000 00001'), '90•••••01');
  assert.equal(maskPhone('123'), '•••••••'); assert.equal(maskPhone(null), '•••••••');
});

test("the Today pill and the two Today cards open the Bookings and Enquiries lists for today", () => {
  const a = src;
  assert.match(a, /data-kpi="bookedToday"/); assert.match(a, /data-kpi="enqToday"/);
  assert.match(a, /S\.tab = kb\.dataset\.kpi === 'bookedToday' \? 'leads' : 'enquiries'; S\.status = 'today'/);
  assert.match(a, /madeToday\(l\) && isBookedLead\(l\)/); assert.match(a, /enquiredToday\(l\)/);
  assert.ok(PILLS.some(([v]) => v === 'today'));
});

test('Enquiries fills its list, and Follow-ups reach every team member and the phone bar', async () => {
  const fs = await import('node:fs');
  const a = fs.readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
  assert.match(a, /if \(S\.tab === 'leads' \|\| S\.tab === 'enquiries'\) renderList\(\)/);   // the list was empty on the Enquiries tab
  const f = fs.readFileSync(new URL('../crm/pages/followups.js', import.meta.url), 'utf8');
  assert.match(f, /p_view: 'unassigned'/); assert.match(f, /Everyone on the team sees follow-ups/);
  assert.match(fs.readFileSync(new URL('../crm/crm.js', import.meta.url), 'utf8'), /ids = \['mine', 'followups', 'callnow'/);
});

test('a paid and confirmed booking is not a follow-up: not in the queue, the lists or the automatic reminders', async () => {
  const fs = await import('node:fs');
  const { followUpQueue } = await import('../crm/speed.js');
  const rows = [{ id: 'a', status: 'contacted', booking_id: null, crm_next_action_at: '2020-01-01T00:00:00Z' }, { id: 'b', status: 'payment_sent', booking_id: 'MP-26-27-0001', crm_next_action_at: '2020-01-01T00:00:00Z' }];
  assert.deepEqual(followUpQueue(rows).map((r) => r.id), ['a']);
  const m = fs.readFileSync(new URL('../supabase/migrations/20270158000000_booked_not_follow_up.sql', import.meta.url), 'utf8');
  assert.ok((m.match(/l\.booking_id is null/g) || []).length >= 5);   // crm_queue (3) and crm_leads_list (2)
  assert.match(m, /new\.crm_next_action_at := null; new\.next_followup_at := null/);
  assert.match(fs.readFileSync(new URL('../supabase/functions/follow-up/index.ts', import.meta.url), 'utf8'), /\.is\('booking_id', null\)/);
});

test('the follow-ups page still loads when the database refuses the whole queue ("supervisors only"), by falling back to own plus unowned', async () => {
  const fs = await import('node:fs');
  const f = fs.readFileSync(new URL('../crm/pages/followups.js', import.meta.url), 'utf8');
  assert.match(f, /try \{ raw = await rpc\('crm_queue', \{ p_view: 'all', p_search: null \}\); \} catch \(e\) \{ raw = null; \}/);
  assert.match(f, /if \(!raw\) \{ const \[mine, free\]/);
});

test('every Crew dialog (New booking, Edit booking, ...) has Cancel at the top and the buttons pinned at the bottom', async () => {
  const fs = await import('node:fs');
  const u = fs.readFileSync(new URL('../crm/ui.js', import.meta.url), 'utf8'), c = fs.readFileSync(new URL('../crm/crm.css', import.meta.url), 'utf8');
  assert.match(u, /<div class="modal-head"><h2>\$\{esc\(title\)\}<\/h2>\$\{cancel \? `<button class="btn ghost" type="button" data-close/);
  assert.match(c, /\.modal-back>\.modal \.modal-head\{[^}]*position:sticky/); assert.match(c, /\.modal-back>\.modal \.row\.end\{[^}]*position:sticky;bottom:/);
});

test('Today counts only confirmed bookings; Service Watch ignores closed bookings; any admin can delete a booking in every situation', async () => {
  const fs = await import('node:fs');
  const a = fs.readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
  assert.match(a, /week\.filter\(isBookedLead\)\.length\}<\/b><span>Confirmed bookings: \$\{rl\}/); assert.doesNotMatch(a, /<b>\$\{week\.length\}<\/b><span>Bookings:/);
  assert.match(a, /sb\.rpc\('admin_remove_bookings'/); assert.match(a, /const canDelete = \(\) => \['owner', 'admin'\]\.includes\(S\.me\?\.role\)/); assert.match(a, /const P_DEL = canDelete\(\)/);
  const m = fs.readFileSync(new URL('../supabase/migrations/20270161000000_service_watch_closed_remove_bookings.sql', import.meta.url), 'utf8');
  assert.match(m, /l\.status in \('paid','scheduled'\) and l\.created_at/); assert.doesNotMatch(m, /l\.status in \('paid','scheduled','completed'\) and l\.created_at/);
  assert.match(m, /exception when foreign_key_violation then held := true/); assert.match(m, /invoice_numbers n where n\.lead_id = i/); assert.match(m, /if not public\.is_admin\(\) then raise exception/);
});

test('Enquiries has a Done filter for leads that collected any amount; Call now hands leads out in turn and a name can be set; Web leads has a summary and one bar per lead', async () => {
  const fs = await import('node:fs');
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const { PILLS_FOR } = await import('../admin/booking-pills.js');
  assert.ok(PILLS_FOR.enquiries.includes('enq_done')); assert.ok(!PILLS_FOR.leads.includes('enq_done'));
  assert.match(read('admin/admin.js'), /ST === 'enq_done' \? \(isBookedLead\(l\) \|\| Number\(l\.paid_amount\) > 0 \|\| !!l\.confirm_paid_at\)/);
  const m = read('supabase/migrations/20270162000000_call_now_round_robin_and_names.sql');
  assert.match(m, /order by cu\.last_assigned_at nulls first/); assert.match(m, /cu\.role = 'sales'/); assert.match(m, /r\.status in \('off', 'leave'\)/); assert.match(m, /created_at > now\(\) - interval '48 hours'/);
  assert.match(m, /coalesce\(source, ''\) <> 'website'/); assert.match(m, /desk_auto_assign/); assert.match(m, /cron\.schedule\('desk-auto-assign', '\* \* \* \* \*'/);
  assert.match(m, /function public\.crm_set_lead_name/); assert.match(m, /200B-\\u200F/);
  assert.match(read('crm/pages/team.js'), /row\('auto_assign'/); assert.match(read('crm/pages/callnow.js'), /data-cq="name"/); assert.match(read('crm/crm.js'), /act === 'editName'/);
  const { nameMissing } = await import('../crm/pages/leadname.js');
  assert.ok(nameMissing('WhatsApp customer')); assert.ok(nameMissing('  ')); assert.ok(!nameMissing('Rahul Kumar'));
  const w = read('crm/pages/webleads.js'); assert.match(w, /wl-stats/); assert.match(w, /stepper\(r, true\)/); assert.match(w, /p_filter: 'all'/);
});

test('a cancelled booking shows in red in the Bookings list and never counts as paid and waiting for a garage', async () => {
  const fs = await import('node:fs');
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.match(read('admin/admin.js'), /l\.status === 'cancelled' \? ' is-cancelled' : paidInfo\(l\)\.paid \? ' is-paid' : ''/);
  assert.match(read('admin/admin.css'), /\.row\.is-cancelled\{border-left:4px solid var\(--bad\);background:var\(--bad-bg\)\}/);
  const { paidInfo } = await import('../admin/board.js');
  assert.equal(paidInfo({ status: 'cancelled', confirm_fee: 49, confirm_paid_at: 'x', paid_amount: 49 }).needsMechanic, false);
});

test('Money tab: leads are numbered L-0001 in order, invoices can be found by custom dates and by partner, and Mechanic reads Partner', async () => {
  const fs = await import('node:fs');
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const m = read('supabase/migrations/20270163000000_lead_numbers.sql');
  assert.match(m, /row_number\(\) over \(order by created_at, id\)/); assert.match(m, /alter column lead_no set default nextval/); assert.match(m, /create unique index if not exists leads_lead_no_uq/);
  assert.match(m, /'lead_no', \(select x\.lead_no from public\.leads x where x\.id = s\.id\)/);
  const a = read('admin/admin.js');
  assert.match(a, /const leadNo = \(l\) => \(l && l\.lead_no \? 'L-' \+ String\(l\.lead_no\)\.padStart\(4, '0'\) : 'Lead'\)/);
  assert.match(a, /\['custom', 'Pick dates'\]/); assert.match(a, /id="if-from"/); assert.match(a, /if \(k === 'custom'\)/); assert.match(a, /\['fy', 'This financial year'\]/);
  assert.match(a, /function partnerOptions/); assert.match(a, /function withPartner/); assert.match(a, /'All partners'/); assert.doesNotMatch(a, /'All mechanics'/);
  assert.match(read('admin/invoice-register.js'), /const pid = r\.partner_id \|\| r\.mechanic_id/);
  assert.match(read('admin/speed-panel.js'), /'L-' \+ String\(l\.lead_no\)\.padStart\(4, '0'\)/);
  assert.match(read('crm/funnel.js'), /x\.lead_no \? 'L-' \+ String\(x\.lead_no\)\.padStart\(4, '0'\)/); assert.equal(read('crm/funnel.js'), read('admin/funnel.js'));
  const { idOr, leadNo } = await import('../crm/crm-rules.js');
  assert.equal(leadNo({ lead_no: 7 }), 'L-0007'); assert.equal(idOr({ lead_no: 12 }), 'L-0012'); assert.equal(idOr({ booking_id: 'MP-26-27-0001', lead_no: 12 }), 'MP-26-27-0001'); assert.equal(idOr({ ref: 'L-ABC234' }), 'Lead');
});
