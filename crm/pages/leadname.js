import { rpc, modal, field, toast } from '../ui.js';

/** A WhatsApp lead starts as "WhatsApp customer" (or the WhatsApp profile name). True when the name still needs setting. */
export const nameMissing = (name) => { const n = String(name || '').trim().toLowerCase(); return !n || n === 'whatsapp customer' || n.length < 2; };

/** Set the customer's name on a lead. Paste the name from WhatsApp: hidden direction marks and extra spaces are removed on the server. done() runs after a save. */
export function nameDialog(lead, done) {
  return modal({ title: 'Customer name', intro: 'Paste or type the name the customer gave. It replaces the name shown on this lead and on the customer record.',
    body: field('Name', 'name', { value: nameMissing(lead.name) ? '' : lead.name, max: 60, required: true, hint: 'Pasted text is cleaned for you.' }), submit: 'Save name',
    onSubmit: async (f, d, close) => { const nm = await rpc('crm_set_lead_name', { p_lead: lead.id, p_name: d.name }); close(); toast('Name saved: ' + nm); if (done) await done(nm); } });
}
