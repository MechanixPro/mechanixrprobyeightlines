import test from 'node:test';
import assert from 'node:assert/strict';
import { jobDues, sumEntries, garagePct } from '../supabase/functions/_shared/garage-dues.ts';
import { jobAccount } from '../admin/ledger.js';

const NOW = Date.parse('2026-11-30T08:00:00Z');
const inv = (o = {}) => ({ lead_id: 'L1', ref: 'R', number: 'N', issued_at: '2026-11-28T10:00:00Z', taxable: 11169, cgst: 1005.21, sgst: 1005.21, total: 13179.42, gst_rate: 18, has_gst: true, garage_id: 'G1', garage_name: 'SSK', garage_rate: 75, mechanic_id: null, customer_name: 'X', ...o });
let n = 0;
const E = (o) => ({ id: 'e' + ++n, created_at: '2026-11-28T11:00:00Z', occurred_on: '2026-11-28', lead_id: 'L1', ...o });
const pay = (amount, by) => E({ entry_type: 'customer_payment', collected_by: by, amount });

// The server's maths must give exactly what the Admin ledger gives for the same job.
const cases = [
  ['MP-26-27-0152: garage held 13,321, 49 online', 13179.42, 11169, 75, 0, [pay(49, 'company_portal'), pay(13321, 'mechanic')]],
  ['all collected by the garage', 1180, 1000, 40, 0, [pay(1180, 'mechanic')]],
  ['all collected by the company', 1180, 1000, 40, 0, [pay(1180, 'company_manual')]],
  ['half and half with an adjustment', 2360, 2000, 60, -50, [pay(1000, 'company_portal'), pay(1360, 'mechanic')]],
  ['nothing collected yet', 1180, 1000, 40, 0, []],
];
for (const [name, total, taxable, pct, adjust, entries] of cases) {
  test('server dues equal the Admin ledger: ' + name, () => {
    const a = jobAccount({ invoice: inv({ total, taxable, garage_rate: pct, commission_adjust: adjust }), entries, now: NOW });
    const s = sumEntries(entries), d = jobDues({ total, taxable, byChannel: s.byChannel, pct, adjust, allocated: s.allocated });
    for (const [x, y] of [['remitObligation', 'remitObligation'], ['payoutObligation', 'payoutObligation'], ['remitDue', 'remitDue'], ['payoutDue', 'payoutDue'], ['earnings', 'earningsTotal'], ['company', 'companyShareTotal'], ['collected', 'collected']]) assert.equal(d[x], a[y], x);
  });
}

test('the net amount asked of a garage is what it owes less what Mechanix Pro owes it (MP-26-27-0152: 4,974.95 less 30.70)', () => {
  const entries = [pay(49, 'company_portal'), pay(13321, 'mechanic')], s = sumEntries(entries);
  const d = jobDues({ total: 13179.42, taxable: 11169, byChannel: s.byChannel, pct: 75, allocated: s.allocated });
  assert.equal(d.remitDue, 4974.95); assert.equal(d.payoutDue, 30.7); assert.equal(d.setOff, 30.7); assert.equal(d.netDue, 4944.25);
  const after = sumEntries([...entries, E({ entry_type: 'remittance', amount: 4944.25 }), E({ entry_type: 'remittance', amount: 30.7 }), E({ entry_type: 'payout', amount: 30.7 })]);
  const done = jobDues({ total: 13179.42, taxable: 11169, byChannel: after.byChannel, pct: 75, allocated: after.allocated });
  assert.equal(done.remitDue, 0); assert.equal(done.payoutDue, 0); assert.equal(done.netDue, 0);
});

test('reversed entries do not count, and the garage percent follows the booking, the garage, then the standard rate', () => {
  const p = pay(500, 'mechanic'), rev = E({ entry_type: 'reversal', reverses_id: p.id, amount: 500 });
  assert.equal(sumEntries([p, rev]).byChannel.mechanic, 0);
  assert.equal(garagePct({ lead: { commission_pct: 60 }, garage: { payout_rate: 75 }, standard: 30 }), 60);
  assert.equal(garagePct({ lead: { commission_pct: null }, garage: { payout_rate: 75 }, standard: 30 }), 75);
  assert.equal(garagePct({ lead: {}, garage: { payout_rate: null }, standard: 30 }), 30);
  assert.equal(garagePct({ lead: {}, garage: null, standard: undefined }), 30);
});

import { readFileSync } from 'node:fs';
test('Crew has the garage link: dues from the server, the net button, the fixed message, and nothing sent without a link', () => {
  const c = readFileSync(new URL('../crm/crm.js', import.meta.url), 'utf8');
  assert.match(c, /garage-pay-link', \{ body: \{ lead_id: l\.id, dry: true \}/); assert.match(c, /data-act="garagePay"/); assert.match(c, /act === 'garagePay'/);
  assert.match(c, /garageRequestMessage\(\{ garageName/); assert.match(c, /Nothing was sent to the garage/); assert.match(c, /\|\| !data\.url\)/);
  assert.equal(readFileSync(new URL('../crm/commission.js', import.meta.url), 'utf8'), readFileSync(new URL('../admin/commission.js', import.meta.url), 'utf8'));
  const f = readFileSync(new URL('../supabase/functions/garage-pay-link/index.ts', import.meta.url), 'utf8');
  assert.match(f, /crm_garage_gate/); assert.match(f, /if \(b\.dry\) return json/); assert.match(f, /else if \(dues\) \{ amount = dues\.netDue; offset = dues\.setOff; \}/);   // a team member never sends the amount
  const m = readFileSync(new URL('../supabase/migrations/20270160000000_crm_garage_dues.sql', import.meta.url), 'utf8');
  assert.match(m, /view_all_leads/); assert.match(m, /manage_technicians/); assert.match(m, /crm_can_see/);
});

import { packagePriceFor, packageMatrix } from '../admin/package-price.js';
test('package prices follow the engine size: Full service 1299 up to 149cc, its own price for 150 to 250cc, and 250cc plus the surcharge above', () => {
  const S = [{ id: 'full', kind: 'service', name: 'Full service', price: 1299 }, { id: 'full250', kind: 'service', name: 'Full service 150-250cc', price: 1799 }, { id: 'basic', kind: 'service', name: 'Basic', price: 599 }, { id: 'bigbike', kind: 'addon', name: 'Big bike surcharge', price: 300 }, { id: 'repair', kind: 'service', name: 'Repair', price: 799 }];
  assert.equal(packagePriceFor(S, 'full', 'std'), 1299); assert.equal(packagePriceFor(S, 'full', 'mid'), 1799); assert.equal(packagePriceFor(S, 'full', 'big'), 2099);
  assert.equal(packagePriceFor(S, 'basic', 'mid'), 599, 'no 150-250cc row: the base price'); assert.equal(packagePriceFor(S, 'repair', 'big'), 799, 'only packages change with the size');
  assert.equal(packagePriceFor([...S, { id: 'full500', kind: 'service', name: 'Full 251-500', price: 2199 }], 'full', 'big'), 2199, 'its own 251-500cc price, no surcharge');
  assert.equal(packagePriceFor(S, 'nope', 'std'), null);
  assert.deepEqual(packageMatrix(S).map((r) => [r.id, !!r.mid, !!r.big]), [['basic', false, false], ['full', true, false]]);
  const a = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8'), b = readFileSync(new URL('../crm/pages/booking.js', import.meta.url), 'utf8');
  assert.match(a, /function refreshPackagePrices\(prefix\)/); assert.match(a, /id="nb-quote"/); assert.match(a, /function tierMatrixCard\(\)/); assert.match(a, /async saveTierPrices\(\)/); assert.match(a, /data-act="saveTierPrices"/);
  assert.match(b, /const labels = \(\) =>/); assert.match(b, /packagePrice\(cat, sv, eng\)/);
});
