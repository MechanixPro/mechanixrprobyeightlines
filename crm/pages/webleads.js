import { rpc, esc, head, chips, empty, tag, vehicleTag, stepper, STAGE } from '../ui.js';
import { vehicleOf, VEHICLE_LABEL, leadNo } from '../crm-rules.js';

const st = { filter: 'all', q: '', vehicle: '' };
const BOOKED = ['paid', 'scheduled', 'completed'];
const isBooked = (r) => BOOKED.includes(r.status) || !!r.booking_id;
const TONE = { new: '', contacted: '', quoted: '', payment_sent: 'late', paid: 'good', scheduled: 'good', completed: 'good', lost: 'bad', cancelled: 'bad' };
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const clock = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
const rs = (n) => (Number(n) > 0 ? '₹' + Number(n).toLocaleString('en-IN') : '');

export async function render(root, ctx) {
  // Always load all of them: the summary counts and the chips are worked out here, so every number matches the list.
  const raw = await rpc('crm_web_leads', { p_filter: 'all', p_search: st.q || null, p_vehicle: st.vehicle || null });
  const all = Array.isArray(raw) ? raw : [];
  const open = all.filter((r) => !isBooked(r) && !['lost', 'cancelled'].includes(r.status)), booked = all.filter(isBooked), unowned = open.filter((r) => !r.owner);
  const rows = st.filter === 'booked' ? booked : st.filter === 'open' ? open : all;
  const card = (n, label, hint) => `<div class="wl-stat"><b>${n}</b><span>${esc(label)}</span>${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
  const line = (r) => {
    return `<tr class="row-open wl-row" data-id="${r.id}">
      <td class="wl-ref" data-label="Reference">${r.booking_id ? `<b>${esc(r.booking_id)}</b>` : `<span class="muted">${esc(leadNo(r) || 'Enquiry')}</span>`}</td>
      <td data-label="Customer"><b>${esc(r.name)}</b>${vehicleTag(vehicleOf(r))}<small class="wl-sub">${esc(r.phone)}</small></td>
      <td data-label="Service">${esc(r.service || '—')}<small class="wl-sub">${esc([r.area, r.when].filter(Boolean).join(' · '))}</small></td>
      <td data-label="Stage">${tag(STAGE[r.status] || r.status, TONE[r.status] || '')}${stepper(r, true)}</td>
      <td data-label="Owner">${r.owner ? esc(r.owner) : '<span class="badtxt">Unassigned</span>'}</td>
      <td class="wl-when" data-label="Received">${esc(day(r.created_at))}<small class="wl-sub">${esc(clock(r.created_at))}${rs(r.est_total) ? ' · ' + esc(rs(r.est_total)) : ''}</small></td></tr>`;
  };
  root.innerHTML = `${head('Web leads', 'Bookings and enquiries from mechanixpro.in, kept apart from the desk numbers. Open one to call, take it or log what happened.',
    `<input id="wq" type="search" placeholder="Search name, mobile or ref" value="${esc(st.q)}" aria-label="Search web leads"><select id="wv" aria-label="Vehicle"><option value="">All vehicles</option>${['bike', 'car', 'parts'].map((v) => `<option value="${v}"${v === st.vehicle ? ' selected' : ''}>${VEHICLE_LABEL[v]}</option>`).join('')}</select>`)}
    <div class="wl-stats" role="group" aria-label="Web leads at a glance">${card(all.length, 'Total', 'newest first')}${card(booked.length, 'Booked', 'paid, scheduled or done')}${card(open.length, 'Open enquiries', 'not booked yet')}${card(unowned.length, 'Unassigned', unowned.length ? 'needs an owner' : 'all have an owner')}</div>
    ${chips([['all', `All (${all.length})`, null], ['booked', `Booked (${booked.length})`, null], ['open', `Open enquiries (${open.length})`, null]], st.filter)}
    ${rows.length ? `<div class="table-wrap"><table class="webl wl-table"><thead><tr><th>Reference</th><th>Customer</th><th>Service</th><th>Stage</th><th>Owner</th><th>Received</th></tr></thead><tbody>${rows.map(line).join('')}</tbody></table></div>` : empty('No web leads here.')}`;
  root.querySelectorAll('[data-f]').forEach((c) => c.addEventListener('click', () => { st.filter = c.dataset.f; ctx.reload(); }));
  root.querySelectorAll('tr.row-open').forEach((r) => r.addEventListener('click', () => ctx.openLead(r.dataset.id)));
  const wv = root.querySelector('#wv'); wv.addEventListener('change', () => { st.vehicle = wv.value; ctx.reload(); });
  const q = root.querySelector('#wq');
  q.addEventListener('change', () => { st.q = q.value.trim(); ctx.reload(); });
}
