import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PILLS, pillsHtml } from '../admin/booking-pills.js';
import { STATUS_OPTIONS } from '../crm/manage-rules.js';
import { codeCardHtml } from '../crm/booking-head.js';
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('item 8a: "Booked" is one entry in the status dropdown and one pill, and the Bookings list opens on it', () => {
  assert.equal(STATUS_OPTIONS.filter(([, t]) => /^Booked/.test(t)).length, 1);
  assert.equal(PILLS.filter(([, t]) => /^Booked/.test(t)).length, 1);
  assert.equal(PILLS[0][0], 'paid');
  assert.match(pillsHtml({}), /is-on" data-pill="paid"/);   // default pill is Booked, not Open
  assert.match(src('admin/admin.js'), /cb: \{ q: '', id: null \}[^\n]*status: 'paid'/);
  assert.equal(src('admin/manage-rules.js'), src('crm/manage-rules.js'));
});

test('item 4: Crew Web leads opens on every web booking, with a Booked chip, so a paid booking is not hidden', () => {
  const w = src('crm/pages/webleads.js');
  assert.match(w, /filter: 'all'/);
  assert.match(w, /\['booked', 'Booked'/);
});

test('item 6: the Customer code box offers make, show, send on WhatsApp and new code on a booked booking', () => {
  assert.match(codeCardHtml('none', { actions: true }), /data-flow="newDoorCode"/);
  const open = codeCardHtml('open', { actions: true });
  for (const a of ['doorCode', 'sendDoorCode', 'newDoorCode']) assert.match(open, new RegExp('data-flow="' + a + '"'));
  assert.doesNotMatch(codeCardHtml('verified', { actions: true }), /data-flow/);
  assert.doesNotMatch(codeCardHtml('open'), /data-flow/);   // not booked yet: no buttons
  assert.match(src('crm/flow-core.js'), /async sendDoorCode\(/);
  assert.equal(src('admin/flow-core.js'), src('crm/flow-core.js'));
  assert.equal(src('admin/booking-head.js'), src('crm/booking-head.js'));
  assert.match(src('admin/admin.js'), /codeCardHtml\(c && c\.door, \{ actions:/);
  assert.match(src('crm/crm.js'), /codeCardHtml\(c && c\.door, \{ actions:/);
});
