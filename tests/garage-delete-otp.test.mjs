import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { otpMail, maskEmail, newCode } from '../supabase/functions/_shared/otp-mail.ts';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the code email carries the code in the body only, says what it confirms and that it lasts 10 minutes, and escapes names', () => {
  const m = otpMail({ code: '123456', what: 'deleting the garage <b>X</b>' });
  assert.ok(!m.subject.includes('123456')); assert.match(m.text, /123456/); assert.match(m.text, /10 minutes/); assert.match(m.html, /&lt;b&gt;X&lt;\/b&gt;/); assert.match(m.html, /123456/);
});
test('codes are six digits and the address is masked', () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^\d{6}$/);
  assert.equal(maskEmail('admin@ziyam.in'), 'a•••@ziyam.in');
});
test('deleting a garage: the open-job check ignores deleted and finished bookings, the code is checked in the database, and the one-argument delete is gone', () => {
  const m = read('supabase/migrations/20270164000000_garage_delete_otp.sql');
  assert.match(m, /join public\.leads l on l\.id = ga\.lead_id[\s\S]*l\.deleted_at is null and l\.status in \('paid', 'scheduled'\)/);
  assert.match(m, /perform public\.admin_otp_use\('garage_delete', p_id::text, p_otp\)/); assert.match(m, /drop function if exists public\.admin_garage_delete\(uuid\)/);
  assert.match(m, /attempts >= 5/); assert.match(m, /interval '10 minutes'/); assert.match(m, /used_at = now\(\) where id = o\.id/); assert.match(m, /grant execute on function public\.admin_otp_store\(uuid, text, text, text\) to service_role/);
  assert.match(m, /revoke all on table public\.admin_otps from anon, authenticated/); assert.match(m, /enable row level security/);
});
test('the code function is for admins, sends only to the signed-in admin, and is limited to one a minute', () => {
  const f = read('supabase/functions/admin-otp/index.ts');
  assert.match(f, /from\('admins'\)/); assert.match(f, /to: user\.email/); assert.match(f, /60_000/); assert.match(f, /purpose !== 'garage_delete'/);
});
test('Admin asks for the code, then deletes with it', () => {
  const v = read('admin/garages-view.js');
  assert.match(v, /invoke\('admin-otp', \{ purpose: 'garage_delete', target: id \}\)/); assert.match(v, /rpc\('admin_garage_delete', \{ p_id: id, p_otp: code \}\)/); assert.match(v, /Email me the code/);
  assert.match(read('admin/admin.js'), /invoke: \(name, body\) => sb\.functions\.invoke\(name, \{ body \}\)/);
});
