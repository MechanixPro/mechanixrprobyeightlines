// What a garage owes Mechanix Pro, and what Mechanix Pro owes the garage, on one job. The same rules as the Admin ledger (admin/ledger.js jobAccount):
// the garage's share is a percentage of the service amount before GST (plus any adjustment), money the garage held less what it keeps is remitted, GST is never part of earnings.
// Pure maths (no Deno APIs) so node --test can check it against the Admin ledger; garageDues() loads the booking's data and calls it.
const r2 = (n: number) => Math.round(n * 100) / 100;
const clampPct = (n: unknown) => Math.min(100, Math.max(0, Math.round(Number(n) || 0)));

export type Channels = { company_manual: number; company_portal: number; mechanic: number };
export type Dues = {
  total: number; service: number; gst: number; pct: number; earnings: number; company: number; adjust: number; collected: number; byChannel: Channels;
  remitObligation: number; payoutObligation: number; remitDue: number; payoutDue: number; setOff: number; netDue: number;
};

/** byChannel: customer payments less refunds per channel (already floored at 0). allocated: remittances and payouts that name this booking. */
export function jobDues({ total, taxable, byChannel, pct, adjust = 0, allocated = { remit: 0, payout: 0 } }: { total: number; taxable: number; byChannel: Channels; pct: number; adjust?: number; allocated?: { remit: number; payout: number } }): Dues {
  const t = r2(total), service = r2(taxable), p = clampPct(pct), adj = Number(adjust) || 0;
  const collected = r2(byChannel.company_manual + byChannel.company_portal + byChannel.mechanic);
  const earnings = r2(Math.min(service, Math.max(0, (service * p) / 100 + adj))), company = r2(service - earnings);
  const denom = Math.max(t, collected);
  const fc = denom > 0 ? (byChannel.company_manual + byChannel.company_portal) / denom : 0, fm = denom > 0 ? byChannel.mechanic / denom : 0;
  const payoutObligation = r2(earnings * fc), inHand = r2(earnings * fm), remitObligation = r2(Math.max(0, byChannel.mechanic - inHand));
  const remitDue = r2(Math.max(0, remitObligation - (allocated.remit || 0))), payoutDue = r2(Math.max(0, payoutObligation - (allocated.payout || 0)));
  const setOff = r2(Math.min(payoutDue, remitDue));
  return { total: t, service, gst: r2(t - service), pct: p, earnings, company, adjust: r2(adj), collected, byChannel, remitObligation, payoutObligation, remitDue, payoutDue, setOff, netDue: r2(remitDue - setOff) };
}

/** Customer payments less refunds per channel, remittances and payouts, from a booking's ledger entries (reversed and reversal rows left out). */
export function sumEntries(entries: any[]): { byChannel: Channels; allocated: { remit: number; payout: number }; writtenOff: number } {
  const reversed = new Set(entries.filter((e) => e.entry_type === 'reversal' && e.reverses_id).map((e) => e.reverses_id));
  const act = entries.filter((e) => e.entry_type !== 'reversal' && !reversed.has(e.id));
  const by: Channels = { company_manual: 0, company_portal: 0, mechanic: 0 };
  let remit = 0, payout = 0, wo = 0;
  for (const e of act) {
    const ch = (['company_manual', 'company_portal', 'mechanic'].includes(e.collected_by) ? e.collected_by : 'company_manual') as keyof Channels, amt = Number(e.amount) || 0;
    if (e.entry_type === 'customer_payment') by[ch] += amt; else if (e.entry_type === 'refund') by[ch] -= amt;
    else if (e.entry_type === 'remittance') remit += amt; else if (e.entry_type === 'payout') payout += amt; else if (e.entry_type === 'write_off') wo += amt;
  }
  for (const k of Object.keys(by) as (keyof Channels)[]) by[k] = r2(Math.max(0, by[k]));
  return { byChannel: by, allocated: { remit: r2(remit), payout: r2(payout) }, writtenOff: r2(wo) };
}

/** The garage's percent: the booking's own, then this garage's own rate, then the standard garage rate (Settings), then 30. Same order as Admin. */
export function garagePct({ lead, garage, standard }: { lead: any; garage: any; standard: unknown }): number {
  const c = lead?.commission_pct;
  if (c !== null && c !== undefined && c !== '' && Number.isFinite(Number(c))) return clampPct(c);
  if (garage && Number(garage.payout_rate) > 0) return clampPct(garage.payout_rate);
  return clampPct(standard ?? 30);
}
