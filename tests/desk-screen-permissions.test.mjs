import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('every desk screen has its own permission box, saved by the database, and nobody loses access', () => {
  const sql = read('supabase/migrations/20270165000000_desk_screen_permissions.sql'), team = read('crm/pages/team.js'), crm = read('crm/crm.js');
  for (const k of ['callnow', 'followups', 'playbooks', 'dispatch', 'watch', 'issues', 'cancellations', 'dupes', 'webleads', 'garageapp']) {
    assert.ok(sql.includes(`'${k}'`), 'sql ' + k); assert.match(team, new RegExp(`${k}: '`)); }
  assert.match(sql, /coalesce\(base -> 'pages' -> 'leads'/);
  assert.match(sql, /collect_garage_dues/); assert.match(team, /collect_garage_dues/);
  assert.match(crm, /id: 'followups', title: 'Follow-ups', page: 'followups'/); assert.match(crm, /id: 'web', title: 'Web leads', page: 'webleads'/);
});
