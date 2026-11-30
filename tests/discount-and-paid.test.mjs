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
  assert.match(src('crm/crm.js'), /!flowPaid\(l\)\s*&&\s*!\['lost', 'junk'\]\.includes\(l\.status\) \? '<button class="btn ghost" type="button" data-act="payLink"/);
  assert.equal(src('admin/flow-rules.js'), src('crm/flow-rules.js'));
});
