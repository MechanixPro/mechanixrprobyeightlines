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

const NAVY: [number, number, number] = [0.078, 0.161, 0.353], EMBER: [number, number, number] = [0.949, 0.502, 0.122];
export function estimatePdf(d: EstimateDoc): Uint8Array {
  const pages: string[] = []; let y = 0, cur: string[] = [];
  const M = 48, right = A4.w - M;
  const newPage = () => { if (cur.length) pages.push(cur.join('\n')); cur = []; y = A4.h - 54; };
  const col = (c: number | [number, number, number]) => (Array.isArray(c) ? `${c[0]} ${c[1]} ${c[2]} rg` : `${c} g`);
  const t = (font: 'F1' | 'F2' | 'F3', size: number, x: number, text: string, c: number | [number, number, number] = 0) => cur.push(`BT /${font} ${size} Tf ${col(c)} 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${esc(latin1(text))}) Tj ET`);
  const rt = (size: number, text: string, c: number | [number, number, number] = 0, edge = right) => { const s = latin1(text); t('F3', size, edge - s.length * size * 0.6, s, c); };   // Courier is 0.6 em wide: right aligned exactly
  const rect = (x: number, yy: number, w: number, h: number, c: number | [number, number, number]) => cur.push(`${col(c)} ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const need = (h: number) => { if (y - h < 60) newPage(); };
  const rule = (gray = 0.88) => cur.push(`${gray} G 0.5 w ${M} ${(y + 4).toFixed(2)} m ${right.toFixed(2)} ${(y + 4).toFixed(2)} l S`);
  newPage();
  // Header band: brand on the left, the word ESTIMATE on the right, an ember stripe under it
  rect(0, A4.h - 96, A4.w, 96, NAVY); rect(0, A4.h - 99, A4.w, 3, EMBER);
  y = A4.h - 44; t('F2', 20, M, d.company.name, 1);
  const title = 'ESTIMATE'; t('F2', 15, right - title.length * 15 * 0.62, title, EMBER);
  y -= 16; for (const l of d.company.lines) { t('F1', 8, M, l, 0.82); y -= 11; }
  if (d.version && d.version > 1) { y = A4.h - 62; const v = 'Revised, version ' + d.version; t('F1', 9, right - v.length * 9 * 0.5, v, 0.85); }
  y = A4.h - 128;
  // Details: label above value, two columns
  const meta: [string, string | undefined][] = [['BOOKING', d.ref], ['DATE', d.date], ['CUSTOMER', d.customer], ['VEHICLE', d.vehicle], ['GARAGE', d.garage], ['SERVICE', d.service], ['ESTIMATED DELIVERY', d.eta ?? undefined]];
  const shown = meta.filter(([, v]) => v);
  for (let i = 0; i < shown.length; i += 2) {
    need(34);
    for (let j = 0; j < 2; j++) { const m = shown[i + j]; if (!m) continue; const x = M + j * 250; t('F1', 7.5, x, m[0], 0.5); y -= 12; t('F2', 10.5, x, wrap(m[1] as string, 40)[0], NAVY); y += 12; }
    y -= 32;
  }
  y -= 4; need(40);
  rect(M, y - 6, right - M, 22, 0.945); t('F2', 9, M + 8, 'ITEM', NAVY); t('F2', 9, M + 300, 'TYPE', NAVY); const hx = right - 8 - 'AMOUNT'.length * 9 * 0.6; t('F3', 9, hx, 'AMOUNT', NAVY); y -= 26;
  for (const l of d.lines) {
    const rows = wrap(l.name, 52); need(rows.length * 14 + 10);
    rows.forEach((r, i) => { t('F1', 10.5, M + 8, r); if (i === 0) { t('F1', 9.5, M + 300, (KIND[String(l.kind)] ?? (l.kind ? String(l.kind) : '')) + (l.hours ? ' ' + l.hours + ' h' : ''), 0.4); rt(10.5, money(l.amount), 0, right - 8); } y -= 14; });
    y -= 4; rule(0.9); y -= 8;
  }
  y -= 4;
  const lab = M + 270;
  const sum = (k: string, v: number, minus = false) => { need(18); t('F1', 10.5, lab, k, 0.3); rt(10.5, (minus ? '- ' : '') + money(v), 0, right - 8); y -= 17; };
  const bar = (k: string, v: number, c: [number, number, number]) => { need(34); rect(lab - 10, y - 8, right - lab + 10, 26, c); t('F2', 11.5, lab, k, 1); rt(11.5, money(v), 1, right - 8); y -= 34; };
  sum('Subtotal (before GST)', d.subtotal); if (d.discount) sum('Discount', d.discount, true); sum('GST', d.gst); y -= 4;
  bar('Total', d.total, NAVY);
  if (d.feeCredit) { sum('Confirmation fee paid', d.feeCredit, true); y -= 8; bar('Balance to pay', d.balance ?? Math.max(0, d.total - d.feeCredit), EMBER); }
  if (d.notes) { y -= 6; need(30); t('F2', 9, M, 'NOTES', NAVY); y -= 14; for (const r of wrap(d.notes, 95)) { need(14); t('F1', 10, M, r, 0.2); y -= 13; } }
  y -= 12; need(40); rule(0.88); y -= 8;
  for (const r of wrap('This estimate is a quote for the work listed. Nothing starts until the customer approves it. Amounts include any discount shown; GST is shown separately.', 100)) { t('F1', 8.5, M, r, 0.45); y -= 11; }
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
