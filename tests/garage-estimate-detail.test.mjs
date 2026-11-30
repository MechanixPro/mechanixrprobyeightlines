import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { teamGarageMessage, garageQuoteView } from '../supabase/functions/_shared/garage.ts';
import { estimatePdf, base64 } from '../supabase/functions/_shared/estimate-pdf.ts';
import { estimateDocFrom } from '../supabase/functions/_shared/estimate-doc.ts';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const detail = { lines: [{ kind: 'parts', name: 'Front brake pads', amount: 800, part_type: 'genuine' }, { kind: 'labour', name: 'Fitting', amount: 200 }], subtotal: 1000, gst: 180, total: 1180, hours: 6, day: null, notes: 'Disc has wear' };

test('the team email lists every line, the GST, the hours and the note, and says the PDF is attached', () => {
  const m = teamGarageMessage('estimate', { bookingId: 'MP-1', vehicle: 'Honda', garageName: 'Raju', total: 1180, deskUrl: 'https://x.test', detail });
  for (const t of ['Front brake pads', 'Fitting', 'GST', 'Total', '6 hours', 'Disc has wear', 'attached as a PDF']) assert.ok(m.text.includes(t), t);
  assert.ok(m.html.includes('Front brake pads') && m.html.includes('<table'));
});
test('without detail the team email stays the short total-only message', () => {
  const m = teamGarageMessage('estimate', { bookingId: 'MP-1', vehicle: 'Honda', garageName: 'Raju', total: 1180, deskUrl: 'https://x.test' });
  assert.ok(!m.text.includes('attached as a PDF'));
});
test('the estimate PDF is a real PDF with the lines in it', () => {
  const doc = estimateDocFrom({ lead: { name: 'Test', booking_id: 'MP-1' }, q: { lines: detail.lines, subtotal: 1000, gst: 180, total: 1180, version: 1, created_at: new Date().toISOString() }, vehicle: 'Honda', service: null, garage: 'Raju' });
  const u = estimatePdf(doc), head = String.fromCharCode(...u.slice(0, 5));
  assert.equal(head, '%PDF-'); assert.ok(base64(u).length > 200);
  assert.ok(Buffer.from(u).toString('latin1').includes('Front brake pads'));
});
test('the garage sees the quote as the team changed it, and a draft only says it is being updated', () => {
  const v = garageQuoteView([{ version: 2, status: 'draft', lines: [{ kind: 'other', name: 'Secret', amount: 1 }] }, { version: 1, status: 'approved', lines: detail.lines, subtotal: 1000, gst: 180, total: 1180 }]);
  assert.equal(v.status, 'approved'); assert.equal(v.team_updating, true); assert.equal(v.lines.length, 2); assert.ok(!JSON.stringify(v).includes('Secret'));
  assert.equal(garageQuoteView([]), null);
});
test('garage app: edit after approval, the team changes, the PDF button and the pending amount are wired', () => {
  const g = read('assets/js/garage.js'), f = read('supabase/functions/garage-app/index.ts');
  assert.match(g, /Edit estimate or add a new issue/); assert.match(g, /Changed by Mechanix Pro/); assert.match(g, /Download estimate PDF/); assert.match(g, /Pending amount/); assert.match(g, /Pending from customer/);
  assert.match(f, /action === 'estimate_pdf'/); assert.match(f, /pendingFor/); assert.match(f, /quote_view: quoteView/); assert.ok(!/innerHTML/.test(g.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => /innerHTML\s*=/.test(l)).join('')));
});
import { buildEmailPayload } from '../supabase/functions/_shared/resend.ts';
test('email payload carries bcc and attachments only when given', () => {
  const base = { to: 'a@example.invalid', subject: 's', html: '<p>x</p>', text: 'x' };
  const plain = buildEmailPayload(base); assert.ok(!('bcc' in plain) && !('attachments' in plain));
  const rich = buildEmailPayload({ ...base, bcc: ['t@example.invalid'], attachments: [{ filename: 'e.pdf', content: 'AAAA' }] });
  assert.deepEqual(rich.bcc, ['t@example.invalid']); assert.equal(rich.attachments[0].filename, 'e.pdf');
});
