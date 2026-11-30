import { rpc, esc, head, chips, empty, when, tag, vehicleTag, stepper, STAGE } from '../ui.js';
import { sourceName, vehicleOf, VEHICLE_LABEL } from '../crm-rules.js';

const st = { filter: 'all', q: '', vehicle: '' };

export async function render(root, ctx) {
  const raw = await rpc('crm_web_leads', { p_filter: st.filter === 'booked' ? 'all' : st.filter, p_search: st.q || null, p_vehicle: st.vehicle || null });
  const all = Array.isArray(raw) ? raw : [];
  // Booked = paid, scheduled or done (or has a booking ID). The Open chip is only enquiries; All shows every web booking, newest first, so a paid one is never hidden.
  const rows = st.filter === 'booked' ? all.filter((r) => ['paid', 'scheduled', 'completed'].includes(r.status) || r.booking_id) : all;
  root.innerHTML = `${head('Web leads', 'Bookings made on mechanixpro.in. They are kept apart from the desk numbers. Open one to call, take it or log what happened.',
    `<input id="wq" type="search" placeholder="Search name, mobile or ref" value="${esc(st.q)}" aria-label="Search web leads"><select id="wv" aria-label="Vehicle"><option value="">All vehicles</option>${['bike', 'car', 'parts'].map((v) => `<option value="${v}"${v === st.vehicle ? ' selected' : ''}>${VEHICLE_LABEL[v]}</option>`).join('')}</select>`)}
    ${chips([['all', 'All', null], ['booked', 'Booked', null], ['open', 'Open enquiries', null]], st.filter)}
    ${rows.length ? `<div class="table-wrap"><table class="webl"><thead><tr><th>Ref</th><th>Name</th><th>Mobile</th><th>Service</th><th>Area</th><th>Status</th><th>Owner</th><th>Booked</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="row-open" data-id="${r.id}"><td>${esc(r.booking_id || 'Lead')}</td><td><b>${esc(r.name)}</b>${vehicleTag(vehicleOf(r))}</td><td>${esc(r.phone)}</td><td>${esc(r.service || '')}</td><td>${esc(r.area || '')}</td><td>${tag(STAGE[r.status] || r.status)}${stepper(r, true)}</td><td>${esc(r.owner || 'Unassigned')}</td><td>${when(r.created_at)}</td></tr>`).join('')}</tbody></table></div>` : empty('No web leads here.')}`;
  root.querySelectorAll('[data-f]').forEach((c) => c.addEventListener('click', () => { st.filter = c.dataset.f; ctx.reload(); }));
  root.querySelectorAll('tr.row-open').forEach((r) => r.addEventListener('click', () => ctx.openLead(r.dataset.id)));
  const wv = root.querySelector('#wv'); wv.addEventListener('change', () => { st.vehicle = wv.value; ctx.reload(); });
  const q = root.querySelector('#wq');
  q.addEventListener('change', () => { st.q = q.value.trim(); ctx.reload(); });
}
