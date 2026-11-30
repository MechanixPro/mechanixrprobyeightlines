// A one-or-more page PDF of an estimate, written by hand (no library, no Deno APIs), so node --test can check it. Standard fonts only (Helvetica for words, Courier for amounts so they line up),
// so text is turned into plain Latin-1: the rupee sign becomes "Rs", other symbols become a simple look-alike or "?".
export type EstimateLine = { name: string; kind?: string; amount: number; hours?: number | null };
export type EstimateDoc = {
  company: { name: string; lines: string[] }; ref: string; version?: number; date: string; customer?: string; vehicle?: string; garage?: string; service?: string; eta?: string | null; notes?: string | null;
  lines: EstimateLine[]; subtotal: number; discount?: number; gst: number; total: number; feeCredit?: number; balance?: number;
};
const A4 = { w: 595.28, h: 841.89 };
const KIND: Record<string, string> = { parts: 'Parts', labour: 'Labour', other: 'Other' };

export function latin1(s: unknown): string {
  return String(s ?? '').replace(/₹/g, 'Rs ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/ /g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const money = (n: number) => 'Rs ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function wrap(text: string, max: number): string[] {
  const words = latin1(text).split(/\s+/).filter(Boolean), out: string[] = []; let line = '';
  for (const w of words) { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line); return out.length ? out : [''];
}

export function estimatePdf(d: EstimateDoc): Uint8Array {
  const pages: string[] = []; let y = 0, cur: string[] = [];
  const M = 48, right = A4.w - M;
  const newPage = () => { if (cur.length) pages.push(cur.join('\n')); cur = []; y = A4.h - 54; };
  const t = (font: 'F1' | 'F2' | 'F3', size: number, x: number, text: string, gray = 0) => cur.push(`BT /${font} ${size} Tf ${gray} g 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${esc(latin1(text))}) Tj ET`);
  const rt = (size: number, text: string, bold = false) => { const s = latin1(text); t('F3', size, right - s.length * size * 0.6, s); void bold; };   // Courier is 0.6 em wide: right aligned exactly
  const need = (h: number) => { if (y - h < 60) newPage(); };
  const rule = (gray = 0.8) => cur.push(`${gray} G 0.6 w ${M} ${(y + 4).toFixed(2)} m ${right.toFixed(2)} ${(y + 4).toFixed(2)} l S`);
  newPage();
  t('F2', 20, M, d.company.name); y -= 16; for (const l of d.company.lines) { t('F1', 9, M, l, 0.35); y -= 12; }
  y -= 8; t('F2', 16, M, 'ESTIMATE' + (d.version && d.version > 1 ? ' (revised, version ' + d.version + ')' : '')); y -= 20;
  const meta: [string, string | undefined][] = [['Booking', d.ref], ['Date', d.date], ['Customer', d.customer], ['Vehicle', d.vehicle], ['Garage', d.garage], ['Service', d.service], ['Estimated delivery', d.eta ?? undefined]];
  for (const [k, v] of meta) if (v) { need(16); t('F2', 10, M, k + ':'); t('F1', 10, M + 118, v); y -= 15; }
  y -= 8; need(30); rule(0.2); y -= 6; t('F2', 10, M, 'Item'); t('F2', 10, M + 300, 'Type'); const hx = right - 'Amount'.length * 10 * 0.6; t('F3', 10, hx, 'Amount'); y -= 8; rule(0.2); y -= 14;
  for (const l of d.lines) {
    const rows = wrap(l.name, 52); need(rows.length * 14 + 6);
    rows.forEach((r, i) => { t('F1', 10.5, M, r); if (i === 0) { t('F1', 9.5, M + 300, (KIND[String(l.kind)] ?? (l.kind ? String(l.kind) : '')) + (l.hours ? ' ' + l.hours + ' h' : ''), 0.35); rt(10.5, money(l.amount)); } y -= 14; });
    y -= 2;
  }
  y -= 4; rule(0.6); y -= 14;
  const sum = (k: string, v: number, bold = false, minus = false) => { need(18); t(bold ? 'F2' : 'F1', bold ? 12 : 10.5, M + 262, k); rt(bold ? 12 : 10.5, (minus ? '- ' : '') + money(v), bold); y -= bold ? 20 : 16; };
  sum('Subtotal (before GST)', d.subtotal); if (d.discount) sum('Discount', d.discount, false, true); sum('GST', d.gst); rule(0.2); y -= 12; sum('Total', d.total, true);
  if (d.feeCredit) { sum('Confirmation fee paid', d.feeCredit, false, true); sum('Balance to pay', d.balance ?? Math.max(0, d.total - d.feeCredit), true); }
  if (d.notes) { y -= 6; need(30); t('F2', 10, M, 'Notes'); y -= 14; for (const r of wrap(d.notes, 95)) { need(14); t('F1', 10, M, r); y -= 13; } }
  y -= 10; need(40);
  for (const r of wrap('This estimate is a quote for the work listed. Nothing starts until the customer approves it. Amounts include any discount shown; GST is shown separately.', 100)) { t('F1', 8.5, M, r, 0.4); y -= 11; }
  if (cur.length) pages.push(cur.join('\n'));

  // Objects: 1 catalog, 2 pages, 3-5 fonts, then per page: page object and its content stream.
  const objs: string[] = [];
  const kids = pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ');
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>'; objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'; objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'; objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>';
  pages.forEach((c, i) => {
    objs[6 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${7 + i * 2} 0 R >>`;
    objs[7 + i * 2] = `<< /Length ${c.length} >>\nstream\n${c}\nendstream`;
  });
  let out = '%PDF-1.4\n'; const offs: number[] = [];
  for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const x = out.length; out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255; return bytes;
}
export const base64 = (u: Uint8Array): string => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
