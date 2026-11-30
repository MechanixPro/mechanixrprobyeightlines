import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLS, pillsHtml, maskPhone } from '../admin/booking-pills.js';
const src = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');

test('every pill value is a status the list filter understands', () => {
  const f = src.slice(src.indexOf('function filtered('), src.indexOf('function renderList() {'));
  for (const [v] of PILLS) if (!['open', 'all', 'overdue', 'junk', 'cancelled', 'paid', 'today'].includes(v)) assert.ok(['new', 'contacted', 'quoted', 'payment_sent', 'completed', 'lost'].includes(v), v);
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
