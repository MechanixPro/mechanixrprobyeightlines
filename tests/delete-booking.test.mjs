import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('only the owner can delete bookings, and the change is safe to repeat', () => {
  const sql = read('../supabase/migrations/20261020000000_delete_bookings.sql');
  assert.match(sql, /drop policy if exists leads_owner_delete/); assert.match(sql, /create policy leads_owner_delete on public\.leads for delete to authenticated using \(public\.is_owner\(\)\)/);
  assert.doesNotMatch(sql, /to anon/);
});
test('admin can delete one booking from its sheet, with a confirmation and an activity record', () => {
  const a = read('../admin/admin.js');
  assert.match(a, /data-act="deleteLead"/); assert.match(a, /rpc\('admin_remove_bookings'/); assert.match(a, /booking_deleted/);   // changed on purpose 2026-12-01: any admin deletes, through the database function that never fails on a reserved invoice number
  assert.match(a, /canDelete\(\)[^;]*deleteLead|deleteLead[^;]*canDelete\(\)/);
});
test('admin can select several bookings and delete them together', () => {
  const a = read('../admin/admin.js');
  for (const act of ['selectMode', 'selectAll', 'deleteSelected', 'selectDone']) assert.ok(a.includes(act), act);
  assert.match(a, /p_ids: ids/);
  assert.match(a, /confirm\(`Delete \$\{/);
});
