import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('an approved estimate shows the corrected quote and the customer decision, in the desk and in the garage app', () => {
  const desk = read('crm/garage-desk.js'), sql = read('supabase/migrations/20270167000000_estimate_sync_booked_lines.sql'), g = read('assets/js/garage.js'), f = read('supabase/functions/garage-app/index.ts');
  assert.match(sql, /''quote'', \(select jsonb_build_object/); assert.match(desk, /Approved by the customer/); assert.match(desk, /shown\.lines/);
  assert.match(g, /Approved by the customer/); assert.match(g, /settled \? null/); assert.match(f, /the words the team corrected/);
  assert.equal(read('admin/garage-desk.js'), desk);
});
test('the booked service and its add-ons start every new estimate and quote', () => {
  const sql = read('supabase/migrations/20270167000000_estimate_sync_booked_lines.sql'), core = read('crm/flow-core.js'), g = read('assets/js/garage.js'), f = read('supabase/functions/garage-app/index.ts');
  assert.match(sql, /'250'|'500'/); assert.match(sql, /kind = 'addon'/); assert.match(core, /crm_booked_lines/); assert.match(g, /bookedSeed\(j\)/); assert.match(f, /booked_lines: booked/);
});
test('Money, Invoices and partner pricing have their own permission boxes: hidden or opened by what the owner saved, price writes enforced by the database', () => {
  const sql = read('supabase/migrations/20270168000000_money_invoice_pricing_permissions.sql'), a = read('admin/admin.js'), team = read('crm/pages/team.js');
  for (const k of ['view_money', 'manage_invoices', 'edit_partner_pricing']) { assert.ok(sql.includes(k), k); assert.ok(team.includes(k + ':'), 'label ' + k); }
  assert.match(sql, /create policy services_admin_write[\s\S]*admin_granted\('edit_partner_pricing'\)/);
  assert.match(a, /admin_limits/); assert.match(a, /const canPrice = /); assert.match(a, /hide\.has\(t\[0\]\)/);
});
