// The email that carries a one-time code to an admin (to confirm a risky action). Pure: values in, mail out. The code is only in the body, never the subject.
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export const maskEmail = (e: string): string => { const [u = '', d = ''] = String(e).split('@'); return u ? u[0] + '•••@' + d : ''; };
export const newCode = (): string => { const b = new Uint32Array(1); crypto.getRandomValues(b); return String(b[0] % 1000000).padStart(6, '0'); };
export function otpMail({ code, what, minutes = 10 }: { code: string; what: string; minutes?: number }) {
  const subject = 'Your Mechanix Pro confirmation code';
  const text = `Your confirmation code is ${code}.\n\nIt confirms: ${what}.\nIt works once and expires in ${minutes} minutes. If you did not ask for it, ignore this email: nothing is changed without the code.\n\nMechanix Pro`;
  const html = `<div style="font:15px/1.5 system-ui,sans-serif;color:#14295A;max-width:480px"><p>Your confirmation code is</p><p style="font:700 32px/1.1 ui-monospace,monospace;letter-spacing:6px;margin:8px 0 16px">${esc(code)}</p><p>It confirms: <b>${esc(what)}</b>.</p><p style="color:#5b6577">It works once and expires in ${minutes} minutes. If you did not ask for it, ignore this email: nothing is changed without the code.</p><p>Mechanix Pro</p></div>`;
  return { subject, text, html };
}
