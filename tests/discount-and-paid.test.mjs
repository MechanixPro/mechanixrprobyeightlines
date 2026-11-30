import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { discountedQuote } from '../supabase/functions/_shared/collect-payment.ts';
import { flowPaid, balanceOpen } from '../crm/flow-rules.js';
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Item 1: the discount comes off every bill figure the customer or staff sees, not only the invoice and the collect screen.
const q = { total: 1180, subtotal: 1000, gst: 180, fee_credit: 99, balance: 1081, gst_rate: 18, lines: [{ kind: 'parts', name: 'Parts', amount: 1000 }] };
test('a quote shown with a booking discount: discount line, GST on the discounted amount, balance after the fee paid', () => {
  const none = discountedQuote(q, {});
  assert.equal(none.total, 1180); assert.equal(none.balance, 1081); assert.equal(none.discount, 0);
  const d = discountedQuote(q, { coupon_discount: 50, extra_discount: 50 });
  assert.equal(d.discount, 100); assert.equal(d.subtotal, 1000); assert.equal(d.gst, 162); assert.equal(d.total, 1062); assert.equal(d.balance, 963);
  assert.equal(discountedQuote(null, { extra_discount: 10 }), null);
});
test('the customer track page, the mechanic job page and the quote email use the discounted quote', () => {
  assert.match(src('supabase/functions/track-booking/index.ts'), /discountedQuote\(/);
  assert.match(src('supabase/functions/track-booking/index.ts'), /coupon_discount,extra_discount/);
  assert.match(src('supabase/functions/tech-job/index.ts'), /discountedQuote\(/);
  assert.match(src('supabase/functions/_shared/after-payment.ts'), /discountedQuote\(/);
  assert.match(src('assets/js/track.js'), /z\.discount/);
  assert.match(src('assets/js/job.js'), /z\.discount/);
});

// Item 2: a booking the desk made and marked paid does not ask for a payment link again, unless money is genuinely still owed.
test('balanceOpen: paid by the desk with nothing recorded is settled; a partial amount still owes the rest', () => {
  assert.equal(balanceOpen({ confirm_fee: null, status: 'paid', paid_amount: 0 }, 1180), false);
  assert.equal(balanceOpen({ confirm_fee: null, status: 'paid', paid_amount: 500 }, 1180), true);
  assert.equal(balanceOpen({ confirm_fee: null, status: 'paid', paid_amount: 1180 }, 1180), false);
  assert.equal(balanceOpen({ confirm_fee: null, status: 'contacted', paid_amount: 0 }, 1180), true);
  assert.equal(balanceOpen({ confirm_fee: 99, confirm_paid_at: null, status: 'payment_sent' }, 1180), true);
  assert.equal(flowPaid({ confirm_fee: null, status: 'paid' }), true);
});
test('Admin "Take a payment" and the Crew "Custom amount link" respect it', () => {
  assert.match(src('admin/admin.js'), /balanceOpen\(l, /);
  assert.match(src('crm/crm.js'), /!flowPaid\(l\)\s*&&\s*!\['lost', 'junk'\]\.includes\(l\.status\) \? '<button class="btn wa" type="button" data-act="payLink"/);
  assert.equal(src('admin/flow-rules.js'), src('crm/flow-rules.js'));
});

test('the Paid badge shows the total received once it is more than the confirmation fee', async () => {
  const { paidBadge } = await import('../admin/flow-rules.js');
  assert.equal(paidBadge({ confirm_fee: 49, confirm_paid_at: 'x', paid_amount: 13370 }).text, 'Paid ₹13,370');
  assert.equal(paidBadge({ confirm_fee: 49, confirm_paid_at: 'x', paid_amount: 49 }).text, 'Paid ₹49');
  assert.equal(paidBadge({ confirm_fee: 49, confirm_paid_at: null, paid_amount: 0 }).text, 'Unpaid ₹49');
  assert.equal(paidBadge({ confirm_fee: 49 }).tone, 'warn');
});

test('partnerDetailsMessage tells the mechanic or garage the job and the balance, with no customer phone or street address', async () => {
  const { partnerDetailsMessage } = await import('../admin/tell-mechanic.js');
  const m = partnerDetailsMessage({ name: 'Ravi Kumar', bookingId: 'MP-26-27-0001', service: 'General service', bike: 'Honda Activa', area: 'HSR Layout', date: '2026-11-29', total: 1299, paid: 49, left: 1250 });
  assert.match(m, /^Hi Ravi,/); assert.match(m, /MP-26-27-0001/); assert.match(m, /Balance to collect: ₹1,250/); assert.match(m, /paid: ₹49/);
  assert.doesNotMatch(m, /\b\d{10}\b/);
  assert.doesNotMatch(partnerDetailsMessage({ name: 'Ravi', left: 0, total: 500, paid: 500 }), /Balance to collect/);
});
test('the Done booking has the partner share and the Ask for payment button', () => {
  const a = src('admin/admin.js');
  assert.match(a, /data-share="partner"/); assert.match(a, /data-act="askPay"/); assert.match(a, /async askPay\(btn\)/);
  assert.equal(src('admin/tell-mechanic.js'), src('crm/tell-mechanic.js'));
});

test('Crew has the same Done buttons: share with the technician and Ask for payment', () => {
  const c = src('crm/crm.js');
  assert.match(c, /data-share="partner"/); assert.match(c, /data-act="askPay"/); assert.match(c, /act === 'askPay'/); assert.match(c, /doneShares\(l\)/);
  assert.match(c, /desk-payment-link', \{ body: \{ lead_id: l\.id, amount, send_whatsapp: false/);
});

test('the Paid badge also says what is still due when the invoice total is known', async () => {
  const { paidBadge } = await import('../crm/flow-rules.js');
  const b = paidBadge({ confirm_fee: 69, confirm_paid_at: 'x', paid_amount: 69, invoice_total: 1299 });
  assert.equal(b.text, 'Paid ₹69 · Due ₹1,230'); assert.equal(b.tone, 'warn');
  assert.equal(paidBadge({ confirm_fee: 69, confirm_paid_at: 'x', paid_amount: 1299, invoice_total: 1299 }).text, 'Paid ₹1,299');
  assert.match(src('crm/crm.js'), /S\.detail\.lead\.paid_amount = Number\(S\.money\.paid\)/);
});

test('the Done booking sends the payment link to the mechanic or garage for the company share, and to the customer only when the company must collect', () => {
  const a = src('admin/admin.js');
  assert.match(a, /data-act="mechPayLink" data-amt="\$\{owes\}" data-offset=/);
  assert.match(a, /const ask = !owes && l\.status === 'completed' && left > 0\.5/);
  assert.match(a, /garage-pay-link/);
  const f = src('supabase/functions/mechanic-pay-link/index.ts');
  assert.match(f, /createCollectLink/); assert.doesNotMatch(f, /createPaymentLink\(/);   // the collect gateway, where the remittance is recorded
});

test('Dispatch has All, Today and Overdue, in Admin and Crew', () => {
  for (const d of ['admin', 'crm']) {
    const f = src(d + '/flow-core.js');
    assert.match(f, /data-dfilter/); assert.match(f, /fbtn\('today', 'Today'/); assert.match(f, /r\.preferred_date === day/);
    assert.match(f, /const df = e\.target\.closest\('\[data-dfilter\]'\)/);
  }
  assert.equal(src('admin/flow-core.js'), src('crm/flow-core.js'));
});

test('a garage can pay the company share through a Cashfree link, and it is recorded against the garage', () => {
  const f = src('supabase/functions/garage-pay-link/index.ts');
  assert.match(f, /createCashfreeOrder/); assert.match(f, /hostedCheckoutUrl/); assert.doesNotMatch(f, /createCashfreeLink/);   // an order on the hosted page: no Payment Links API needed
  assert.match(f, /purpose: 'remittance', garage_id: g\.id/); assert.match(f, /from\('admins'\)/);
  assert.match(src('supabase/functions/_shared/cashfree-settle.ts'), /purpose === 'remittance' \? await applyRemittance\(db, \{ \.\.\.p, mechanicId, garageId, offset \}\)/);   // never falls through to "booking paid"
  assert.match(src('supabase/functions/_shared/payment-effects.ts'), /garage_id: p\.garageId \|\| null/);
  const m = src('supabase/migrations/20270156000000_garage_remittance.sql');
  assert.match(m, /add column if not exists garage_id/); assert.match(m, /mechanic_id is not null or garage_id is not null/);
});

test('the payment link message carries the full commission details, and the card can make a PDF and send the link', () => {
  const a = src('admin/admin.js');
  assert.match(a, /function partnerStatement\(l\)/); assert.match(a, /function statementPdf\(l\)/);
  assert.match(a, /const stG = partnerStatement\(l\);/);
  assert.match(a, /data-act="statementPdf"/); assert.match(a, /Send payment link, \$\{rupee2\(net\)\}/);
  assert.match(a, /l\.garage_mobile, shareHref/);   // the garage details go straight to the garage, not to a blank WhatsApp
});

test('an address changed in Crew reaches the customer record Admin reads, and admins can read a garage number', () => {
  const m = src('supabase/migrations/20270157000000_address_sync_garage_phones.sql');
  assert.match(m, /update public\.customers set\s+address = case when p \? 'address'/); assert.match(m, /function public\.admin_garage_phones/); assert.match(m, /public\.is_admin\(\) or public\.is_owner\(\)/);
  const a = src('admin/admin.js');
  assert.match(a, /sb\.rpc\('admin_garage_phones'/); assert.doesNotMatch(a, /from\('garages'\)\.select\('id,mobile'\)/);
  assert.match(a, /loadPeople\(\)\.catch/);
});

test('the garage message follows one pattern with the link in it, the amount is net, and nothing is sent when the link fails', async () => {
  const { garageRequestMessage } = await import('../admin/commission.js');
  const job = { ref: 'MP-26-27-0152', date: '28 Nov 2026', place: 'garage', service: 11169, gst: 2010.42, total: 13179.42, pct: 75, earnings: 8376.75, company: 2792.25, adjust: 0, byChannel: { company_manual: 0, company_portal: 49, mechanic: 13321 }, remitDue: 4974.95, payoutDue: 30.7 };
  const m = garageRequestMessage({ garageName: 'SSK BIKE POINT', job, net: 4944.25, url: 'https://payments.cashfree.com/links/x1' });
  const heads = m.split('\n').filter((l) => /^\*[^*]+\*$/.test(l));
  assert.deepEqual(heads, ['*Mechanix Pro · Payment request*', '*Pay here (valid for 3 days)*', '*How this amount is worked out*', '*Money received*', '*Settlement*', '*Amount to pay now: ₹4,944.25*']);
  assert.match(m, /Please pay \*₹4,944\.25\* for booking MP-26-27-0152\./);
  assert.ok(m.indexOf('https://payments.cashfree.com/links/x1') < m.indexOf('How this amount is worked out'), 'the ask and the link come before the working');
  assert.match(m, /Garage owes Mechanix Pro: ₹4,974\.95/); assert.match(m, /Mechanix Pro owes the garage: −₹30\.70 \(taken off\)/); assert.match(m, /\nhttps:\/\/payments\.cashfree\.com\/links\/x1\n/);
  const a = src('admin/admin.js');
  assert.match(a, /Nothing was sent to the garage/); assert.match(a, /!data\.url/); assert.match(a, /data-offset=/); assert.match(a, /Math\.min\(a\.payoutDue, a\.remitDue\)/);
  assert.match(src('supabase/functions/garage-pay-link/index.ts'), /offset: String\(offset\)/);
});
