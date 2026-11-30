// The estimate as a document, from a booking and its quote. Pure: used for the PDF attached to the customer's email and the PDF the garage downloads.
import { COMPANY } from './company.ts';
import type { EstimateDoc } from './estimate-pdf.ts';
const inDate = (d: unknown) => new Date(String(d ?? '')).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
export function estimateDocFrom({ lead, q, vehicle, service, garage, now = new Date() }: { lead: any; q: any; vehicle?: string | null; service?: string | null; garage?: string | null; now?: Date }): EstimateDoc {
  const lines = (Array.isArray(q?.lines) ? q.lines : []).map((l: any) => ({ name: String(l.name ?? ''), kind: l.kind ? String(l.kind) : undefined, amount: Number(l.amount) || 0, hours: l.hours != null ? Number(l.hours) || null : null }));
  return {
    company: { name: COMPANY.brand, lines: [`${COMPANY.legalName}, ${COMPANY.addressLines.join(', ')}, ${COMPANY.city} ${COMPANY.pincode}`, `GSTIN ${COMPANY.gstin}`] },
    ref: String(lead?.booking_id ?? lead?.ref ?? ''), version: Number(q?.version) || 1, date: inDate(q?.sent_at ?? q?.created_at ?? now), customer: lead?.name ? String(lead.name) : undefined,
    vehicle: vehicle || undefined, garage: garage || undefined, service: service || undefined, eta: q?.eta_text ?? null, notes: q?.notes ? String(q.notes) : null,
    lines, subtotal: Number(q?.subtotal) || 0, discount: Number(q?.discount) || 0, gst: Number(q?.gst) || 0, total: Number(q?.total) || 0,
    feeCredit: Number(q?.fee_credit) || 0, balance: q?.balance != null ? Number(q.balance) : undefined,
  };
}
