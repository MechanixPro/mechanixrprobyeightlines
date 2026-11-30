import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { effectiveRate } from '../admin/commission.js';
import { mechanicAccount } from '../admin/ledger.js';
import { partnerLine } from '../admin/garages-view.js';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('a garage with its own rate uses it on garage jobs; a job rate still wins; no rate falls back to the standard garage rate', () => {
  const settings = { garage_pct: 30, doorstep_pct: 40 };
  assert.deepEqual(effectiveRate({ lead: { job_place: 'garage' }, settings, garage: { payout_rate: 75 } }), { place: 'garage', pct: 75, source: 'garage rate' });
  assert.equal(effectiveRate({ lead: { job_place: 'garage', commission_pct: 60 }, settings, garage: { payout_rate: 75 } }).pct, 60);
  assert.equal(effectiveRate({ lead: { job_place: 'garage' }, settings, garage: { payout_rate: null } }).source, 'garage default');
  assert.equal(effectiveRate({ lead: { job_place: 'doorstep' }, settings, garage: { payout_rate: 75 } }).pct, 40);   // a doorstep job ignores the garage rate
});

test('a garage has a partner ledger account like a mechanic: its jobs, what it owes and what is owed to it, by its own payments', () => {
  const inv = { lead_id: 'L1', ref: 'MP-26-27-0152', number: 'INV', issued_at: '2026-11-28T10:00:00Z', taxable: 11169, cgst: 1005.21, sgst: 1005.21, total: 13179.42, gst_rate: 18, has_gst: true, garage_id: 'G1', garage_name: 'SSK BIKE POINT', garage_rate: 75, mechanic_id: null, customer_name: 'X' };
  const E = (o) => ({ id: Math.random().toString(36), created_at: '2026-11-28T11:00:00Z', occurred_on: '2026-11-28', lead_id: 'L1', ...o });
  const jobEntries = [E({ entry_type: 'customer_payment', collected_by: 'company_portal', amount: 49 }), E({ entry_type: 'customer_payment', collected_by: 'mechanic', amount: 13321 })];
  const g = { id: 'G1', kind: 'garage', name: 'SSK BIKE POINT', payout_rate: 75 };
  const now = Date.parse('2026-11-30T08:00:00Z');
  const before = mechanicAccount({ mechanic: g, jobs: [{ invoice: inv, entries: jobEntries }], entries: [], now });
  assert.equal(before.kind, 'garage'); assert.equal(before.remitRemaining, 4974.95); assert.equal(before.payoutRemaining, 30.7); assert.match(before.netLabel, /Garage owes Mechanix Pro/);
  assert.equal(before.jobAccounts[0].partnerKind, 'garage');
  const paid = [E({ entry_type: 'remittance', garage_id: 'G1', mechanic_id: null, amount: 4944.25 }), E({ entry_type: 'remittance', garage_id: 'G1', mechanic_id: null, amount: 30.7 }), E({ entry_type: 'payout', garage_id: 'G1', mechanic_id: null, amount: 30.7 })];
  const after = mechanicAccount({ mechanic: g, jobs: [{ invoice: inv, entries: jobEntries }], entries: paid, now });
  assert.equal(after.remitRemaining, 0); assert.equal(after.payoutRemaining, 0); assert.equal(after.netLabel, 'Settled');
});

test('the Garages list shows the same details as the Mechanics list, and the Partner ledgers screen takes garages and mechanics', () => {
  const h = partnerLine({ open: 2, done: 5, rate: 75, custom: true, earned: 8376.75, owes: 4974.95, weowe: 30.7 });
  assert.match(h, /2 open · 5 done · Earned ₹8,376\.75 · Garage 75% · Company 25%/); assert.match(h, /Owes us ₹4,974\.95/); assert.match(h, /We owe ₹30\.7/); assert.match(h, /class="splitbar"/);
  assert.match(partnerLine({ open: 0, done: 0, rate: 30, custom: false, earned: 0, owes: 0, weowe: 0 }), /\(standard rate\)/);
  const v = src('admin/garages-view.js'); assert.match(v, /data-split=/); assert.match(v, /data-ledger=/); assert.match(v, /admin_garage_rate_set/);
  const a = src('admin/admin.js');
  assert.match(a, /'garage-' \+ invoice\.garage_id/); assert.match(a, /kind: 'garage', name: g\.name/); assert.match(a, /r\.entry\.garage_id = mid/); assert.match(a, /<h1>Partner ledgers<\/h1>/);
  assert.match(src('admin/nav.js'), /\['mechledger', 'Partner ledgers'\]/);
  const m = src('supabase/migrations/20270159000000_garage_partner_split.sql'); assert.match(m, /add column if not exists payout_rate/); assert.match(m, /function public\.admin_garage_partners/); assert.match(m, /function public\.admin_garage_rate_set/);
});

test('the revenue split dialog names the standard rate (not the garage\'s own) and the ledger says garage for a garage', () => {
  const v = src('admin/garages-view.js'), a = src('admin/admin.js');
  assert.match(v, /standardRate \? standardRate\(\) : null/); assert.match(a, /standardRate: \(\) => Math\.round\(Number\(S\.settings\.garage_pct\) \|\| 30\)/);
  assert.match(a, /Paid out to the \$\{a\.kind === 'garage' \? 'garage' : 'mechanic'\}/);
});

test('a mechanic who became a garage (same phone number) counts as that garage: invoices, ledger and job counts', () => {
  const a = src('admin/admin.js');
  assert.match(a, /const mergedGarageId = \(mechId\) =>/); assert.match(a, /m\.converted_to_garage && list\.some/); assert.match(a, /tenDigits\(x\.mobile\) === n/);
  assert.match(a, /garage_id: l\.garage_id && !l\.mechanic_id \? l\.garage_id : \(mg \|\| null\)/); assert.match(a, /mechanic_id: mg \? null : \(l\.mechanic_id \|\| null\)/);
  assert.match(a, /const led = S\.ledger\.map\(\(e\) => \{ const g = e\.garage_id \? null : mergedGarageId\(e\.mechanic_id\)/); assert.match(a, /entries: led\.filter\(\(e\) => e\.garage_id === gid\)/);
  assert.match(a, /\|\| mergedGarageId\(l\.mechanic_id\) === g\.id/); assert.match(a, /Merged into the garage/);
  assert.match(a, /S\.mechanics\.filter\(\(m\) => !mergedGarageId\(m\.id\)\)/);
  assert.match(src('admin/ledger.js'), /\(mechanic && mechanic\.kind === 'garage'\) \? mechanic\.id : \(invoice\.mechanic_id/);
});

test('Partners is one list of garages and mechanics, with a type filter, search and the same figures', async () => {
  const { listHtml, mechanicRowHtml } = await import('../admin/garages-view.js');
  const g = [{ id: 'g1', name: 'SSK Bike Point', code: 'GR-1', owner_name: 'Owner', mobile: '9000000001', pincode: '560102', status: 'live' }];
  const m = [{ id: 'm1', name: 'Ravi Kumar', phone: '9000000002', city: 'HSR Layout', years: 4, certified: true, active: true, rate: 40, open: 1, completed: 6, earned: 4200, owes: 300, weowe: 0 }];
  const all = listHtml(g, [], null, m, 'all', '');
  assert.match(all, /SSK Bike Point[\s\S]*Garage<\/span>/); assert.match(all, /Ravi Kumar[\s\S]*Mechanic<\/span>/); assert.match(all, /data-pf="all"[^>]*>All \(2\)/); assert.match(all, /data-pf="garage"[^>]*>Garages \(1\)/); assert.match(all, /data-pf="mechanic"[^>]*>Mechanics \(1\)/);
  assert.match(all, /data-addmech/); assert.match(all, /data-add>Add garage/);
  assert.doesNotMatch(listHtml(g, [], null, m, 'garage', ''), /Ravi Kumar/); assert.doesNotMatch(listHtml(g, [], null, m, 'mechanic', ''), /SSK Bike Point/);
  assert.doesNotMatch(listHtml(g, [], null, m, 'all', 'ravi'), /SSK Bike Point/); assert.match(listHtml(g, [], null, m, 'all', '9000000001'), /SSK Bike Point/);
  assert.match(mechanicRowHtml(m[0]), /1 open · 6 done · Earned ₹4,200 · Mechanic 40% · Company 60% · Owes us ₹300/); assert.match(mechanicRowHtml(m[0]), /data-mech="m1"/); assert.match(mechanicRowHtml(m[0]), /data-mledger="m1"/);
  const a = src('admin/admin.js'); assert.match(a, /function partnerMechanics\(\)/); assert.match(a, /filter\(\(m\) => !mergedGarageId\(m\.id\)\)/); assert.match(a, /if \(S\.tab === 'mechanics'\) S\.tab = 'garages'/);
  assert.doesNotMatch(src('admin/index.html'), /data-tab="mechanics"/);
});
