import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the partner can be removed from a booking: button in the shared flow card, one RPC, migration expires the job link', () => {
  const core = read('crm/flow-core.js');
  assert.match(core, /data-flow="garageUnassign">Remove partner/); assert.match(core, /rpc\('crm_unassign_booking'/);
  assert.equal(read('admin/flow-core.js'), core);
  const sql = read('supabase/migrations/20270153000000_unassign_booking.sql');
  assert.match(sql, /function public\.crm_unassign_booking/); assert.match(sql, /update public\.tech_job_links set expires_at = now\(\)/);
  assert.match(sql, /in \('in_work', 'ready'\) then raise exception/);
});
test('Admin and Crew booking sheets carry Share booking details on WhatsApp; Admin also shares the payment link', () => {
  assert.match(read('admin/admin.js'), /Share booking details on WhatsApp/); assert.match(read('admin/admin.js'), /Share payment link on WhatsApp/);
  assert.match(read('crm/crm.js'), /Share booking details on WhatsApp/); assert.match(read('crm/crm.js'), /Share payment link on WhatsApp/);
});
