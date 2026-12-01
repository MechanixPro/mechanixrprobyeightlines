// Admin > Garages: add a garage by hand, edit it, delete it (soft delete, can be brought back). Owner and admin only.
// The save uses the same checks as Crew (crm_garage_errors): name, owner mobile, address, a PIN code in the service area,
// GPS near Bengaluru, at least one category, working days and hours, repair bays. Delete is admin_garage_delete (refused while the garage has an open job).
import { parseLatLng, COORD_HELP } from './geo-parse.js';
import { esc } from './kyc-rules.js';
import { skeleton, errorState, emptyState } from './ds.js';
import { agreementHtml, TIERS } from './agreement.js';
import { createAgreementTerms } from './agreement-terms.js';

export const CATS = [['2-wheeler', 'Two-wheeler'], ['4-wheeler', 'Four-wheeler'], ['heavy', 'Heavy vehicles'], ['ev', 'Electric'], ['bodywork', 'Bodywork']];
const STAGE = { applied: 'Applied', visited: 'Visited', kyc_done: 'KYC done', trained: 'Trained', pilot: 'Pilot', live: 'Live', paused: 'Paused' };

/** The form values to the object the save function wants, or { error }. Pure so it can be tested. */
export function garageFromForm(v, id) {
  const geo = parseLatLng(v.lat, v.lng);
  if (!geo) return { error: COORD_HELP };
  const cats = (v.categories || []).filter((c) => CATS.some((x) => x[0] === c));
  return { value: { id: id || undefined, name: String(v.name || '').trim(), owner_name: String(v.owner_name || '').trim(), mobile: String(v.mobile || '').trim(), address: String(v.address || '').trim(),
    landmark: String(v.landmark || '').trim(), pincode: String(v.pincode || '').trim(), lat: geo.lat, lng: geo.lng, categories: cats, open_days: String(v.open_days || '').trim(),
    open_time: String(v.open_time || '').trim(), close_time: String(v.close_time || '').trim(), bays: Number(v.bays) || null, notes: String(v.notes || '').trim() } };
}

/** One line of figures per garage, the same ones a mechanic row shows: jobs, earnings, the split and what is owed. info = { open, done, rate, custom, earned, owes, weowe }. */
export function partnerLine(i) {
  if (!i) return '';
  const r = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `<span class="kv-sub">${i.open} open · ${i.done} done · Earned ${r(i.earned)} · Garage ${i.rate}% · Company ${100 - i.rate}%${i.custom ? '' : ' (standard rate)'}${i.owes > 0.005 ? ' · Owes us ' + r(i.owes) : ''}${i.weowe > 0.005 ? ' · We owe ' + r(i.weowe) : ''}</span><span class="splitbar" role="img" aria-label="Garage ${i.rate} percent, company ${100 - i.rate} percent"><i style="width:${i.rate}%"></i></span>`;
}

/** One mechanic row, in the same style as a garage row: kind label, details, the same figures, and its own buttons. m: { id, name, phone, city, years, certified, active, rate, open, completed, earned, owes, weowe }. */
export function mechanicRowHtml(m) {
  const r = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `<li class="kv-row" data-kind="mechanic" data-q="${esc((m.name + ' ' + (m.phone || '') + ' ' + (m.city || '')).toLowerCase())}"><div class="kv-open"><span class="kv-name">${esc(m.name)} <span class="pill p-info">Mechanic</span>${m.active ? '' : ' <span class="pill off">Inactive</span>'}${m.certified ? ' <span class="pill paid">Certified</span>' : ''}</span>
      <span class="kv-sub">${esc(m.phone || 'No number')} · ${esc(m.city || 'No area')}${m.years ? ' · ' + esc(m.years) + ' yr' : ''}</span>
      <span class="kv-sub">${m.open} open · ${m.completed} done · Earned ${r(m.earned)} · Mechanic ${m.rate}% · Company ${100 - m.rate}%${m.owes > 0.005 ? ' · Owes us ' + r(m.owes) : ''}${m.weowe > 0.005 ? ' · We owe ' + r(m.weowe) : ''}</span><span class="splitbar" role="img" aria-label="Mechanic ${m.rate} percent, company ${100 - m.rate} percent"><i style="width:${m.rate}%"></i></span></div>
      <div class="kv-big-row"><button type="button" class="btn btn-ghost" data-mech="${esc(m.id)}">Open</button><button type="button" class="btn btn-ghost" data-mledger="${esc(m.id)}">Ledger</button></div></li>`;
}

/** The same partners as a table (desktop): one row each, figures in columns, the main buttons on the row and the rest under More. Same data-* buttons as the cards. */
const pvAvatar = (name) => { const n = String(name || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim(), parts = n.split(/\s+/).filter(Boolean), ini = ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase(); let h = 0; for (const ch of n) h = (h * 31 + ch.codePointAt(0)) % 6; return `<span class="av c${h}" aria-hidden="true">${esc(ini)}</span>`; };
export function partnersTableHtml(garages, mechs, extra) {
  const r = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const money = (i) => (i ? (i.owes > 0.005 ? `<span class="st s-w">Owes us ${r(i.owes)}</span>` : '') + (i.weowe > 0.005 ? `<span class="st s-b">We owe ${r(i.weowe)}</span>` : '') || '<span class="muted">Settled</span>' : '–');
  const split = (pct, who) => `<span class="pv-split"><span class="splitbar" role="img" aria-label="${who} ${pct} percent, company ${100 - pct} percent"><i style="width:${pct}%"></i></span><small>${who} ${pct}% · Company ${100 - pct}%</small></span>`;
  const g = (x) => { const i = extra && extra(x); return `<tr class="pv-row" data-kind="garage"><td><div class="bk-cell">${pvAvatar(x.name)}<span class="bk-name"><b>${esc(x.name)}</b><small>${esc(x.code || '')} <span class="st s-g">Garage</span></small></span></div></td><td>${esc(x.owner_name || 'No owner name')}<small class="bk-sub">${esc(x.mobile || '')}</small></td><td>${esc(x.pincode || '–')}<small class="bk-sub">${esc(STAGE[x.status] || x.status || '')}</small></td><td>${i ? i.open + ' open · ' + i.done + ' done' : '–'}</td><td>${i ? r(i.earned) : '–'}</td><td>${i ? split(i.rate, 'Garage') : '–'}</td><td>${money(i)}</td>
      <td class="bk-act"><div class="rowact"><button type="button" class="mini" data-edit="${esc(x.id)}">Edit</button><button type="button" class="mini" data-ledger="${esc(x.id)}">Ledger</button><details class="pv-more"><summary class="mini">More</summary><div class="pv-menu"><button type="button" data-agree="${esc(x.id)}">Agreement</button><button type="button" data-hist="${esc(x.id)}">History</button><button type="button" data-split="${esc(x.id)}" data-name="${esc(x.name)}">Revenue split</button><button type="button" data-pts="${esc(x.id)}" data-name="${esc(x.name)}">Points</button><button type="button" class="pv-del" data-del="${esc(x.id)}" data-name="${esc(x.name)}">Delete</button></div></details></div></td></tr>`; };
  const m = (x) => `<tr class="pv-row" data-kind="mechanic"><td><div class="bk-cell">${pvAvatar(x.name)}<span class="bk-name"><b>${esc(x.name)}</b><small><span class="st s-b">Mechanic</span>${x.certified ? ' <span class="st s-g">Certified</span>' : ''}${x.active ? '' : ' <span class="st s-n">Inactive</span>'}</small></span></div></td><td>${esc(x.phone || 'No number')}<small class="bk-sub">${x.years ? esc(x.years) + ' yr' : ''}</small></td><td>${esc(x.city || 'No area')}<small class="bk-sub"></small></td><td>${x.open} open · ${x.completed} done</td><td>${r(x.earned)}</td><td>${split(x.rate, 'Mechanic')}</td><td>${money({ owes: x.owes, weowe: x.weowe })}</td>
      <td class="bk-act"><div class="rowact"><button type="button" class="mini" data-mech="${esc(x.id)}">Open</button><button type="button" class="mini" data-mledger="${esc(x.id)}">Ledger</button></div></td></tr>`;
  return `<table class="grid bk-table pv-table"><thead><tr><th>Partner</th><th>Contact</th><th>Area</th><th>Jobs</th><th>Earned</th><th>Revenue split</th><th>Balance</th><th></th></tr></thead><tbody>${garages.map(g).join('')}${mechs.map(m).join('')}</tbody></table>`;
}

/** The Partners list: garages and mechanics together, one style. kind: all | garage | mechanic. */
export function listHtml(rows, gone, extra, mechanics, kind = 'all', query = '') {
  const garages = (rows || []), mechs = mechanics || [], q = String(query || '').trim().toLowerCase();
  const showG = kind !== 'mechanic', showM = kind !== 'garage';
  const gMatch = (g) => !q || [g.name, g.code, g.owner_name, g.mobile, g.pincode].some((v) => String(v || '').toLowerCase().includes(q));
  const gRow = (g) => `<li class="kv-row" data-kind="garage"><div class="kv-open"><span class="kv-name">${esc(g.name)} <span class="pill paid">Garage</span></span>
      <span class="kv-sub">${esc(g.code || '')} · ${esc(g.owner_name || 'No owner name')} · ${esc(g.mobile || '')} · ${esc(g.pincode || '')} · ${esc(STAGE[g.status] || g.status || '')}</span>${partnerLine(extra && extra(g))}</div>
      <div class="kv-big-row"><button type="button" class="btn btn-ghost" data-edit="${esc(g.id)}">Edit</button><button type="button" class="btn btn-ghost" data-agree="${esc(g.id)}">Agreement</button><button type="button" class="btn btn-ghost" data-hist="${esc(g.id)}">History</button><button type="button" class="btn btn-ghost" data-split="${esc(g.id)}" data-name="${esc(g.name)}">Revenue split</button><button type="button" class="btn btn-ghost" data-ledger="${esc(g.id)}">Ledger</button><button type="button" class="btn btn-ghost" data-pts="${esc(g.id)}" data-name="${esc(g.name)}">Points</button><button type="button" class="btn danger" data-del="${esc(g.id)}" data-name="${esc(g.name)}">Delete</button></div></li>`;
  const items = [...(showG ? garages.filter(gMatch).map(gRow) : []), ...(showM ? mechs.filter((m) => !q || (m.name + ' ' + (m.phone || '') + ' ' + (m.city || '')).toLowerCase().includes(q)).map(mechanicRowHtml) : [])];
  const tGar = showG ? garages.filter(gMatch) : [], tMech = showM ? mechs.filter((m) => !q || (m.name + ' ' + (m.phone || '') + ' ' + (m.city || '')).toLowerCase().includes(q)) : [];
  const body = items.length ? `<div class="pv-cards"><ul class="kv-list">${items.join('')}</ul></div><div class="pv-tablewrap">${partnersTableHtml(tGar, tMech, extra)}</div>` : emptyState({ title: q ? 'Nothing matches.' : 'No partners yet.', text: q ? 'Try another name or number.' : 'Tap Add garage to enter one by hand.' });
  const back = (gone || []).length && showG ? `<details class="gv-gone"><summary>Deleted garages (${gone.length})</summary><ul class="kv-list">${gone.map((g) => `<li class="kv-row"><div class="kv-open"><span class="kv-name">${esc(g.name)}</span><span class="kv-sub">${esc(g.code || '')} · ${esc(g.mobile || '')}</span></div><button type="button" class="btn btn-ghost" data-restore="${esc(g.id)}">Bring back</button></li>`).join('')}</ul></details>` : '';
  const chip = (k, t, n) => `<button type="button" class="btn ${kind === k ? 'primary' : 'btn-ghost'}" data-pf="${k}" aria-pressed="${kind === k}">${t} (${n})</button>`;
  return `<div class="kv-tabs"><button type="button" class="btn primary" data-add>Add garage</button><button type="button" class="btn btn-ghost" data-addmech>Add mechanic</button><button type="button" class="btn btn-ghost" data-terms>Agreement terms</button><button type="button" class="btn btn-ghost" data-qrmake>Make spare QR codes</button></div>
  <div class="kv-tabs pv-filter" role="group" aria-label="Show">${chip('all', 'All', garages.length + mechs.length)}${chip('garage', 'Garages', garages.length)}${chip('mechanic', 'Mechanics', mechs.length)}<input type="search" id="pv-q" placeholder="Search name, number or code" value="${esc(query || '')}" aria-label="Search partners"></div>${body}${back}`;
}

const formBody = (g = {}) => {
  const cats = new Set(g.categories || ['2-wheeler']);
  const f = (id, label, val, extra = '') => `<label class="flow-f"><span>${label}</span><input name="${id}" value="${esc(val ?? '')}" ${extra}></label>`;
  return `${f('name', 'Garage name', g.name, 'required maxlength="80"')}${f('owner_name', 'Owner name', g.owner_name, 'maxlength="80"')}${f('mobile', 'Owner mobile (10 digits)', g.mobile, 'required inputmode="numeric" maxlength="14"')}
    ${f('address', 'Full address', g.address, 'required maxlength="300"')}${f('landmark', 'Landmark', g.landmark, 'maxlength="120"')}${f('pincode', 'PIN code', g.pincode, 'required inputmode="numeric" maxlength="6"')}
    ${f('lat', 'Location (paste latitude, or the Google Maps link)', g.lat ?? '', 'required')}${f('lng', 'Longitude (leave empty if you pasted a link)', g.lng ?? '')}<p class="flow-muted">${esc(COORD_HELP)}</p>
    <fieldset class="flow-f"><legend>What they repair</legend>${CATS.map(([k, t]) => `<label class="flow-check"><input type="checkbox" name="categories" value="${k}"${cats.has(k) ? ' checked' : ''}> ${t}</label>`).join(' ')}</fieldset>
    ${f('open_days', 'Working days', g.open_days || 'Mon-Sat', 'required maxlength="60"')}${f('open_time', 'Opens (HH:MM)', g.open_time || '09:00', 'required maxlength="5"')}${f('close_time', 'Closes (HH:MM)', g.close_time || '19:00', 'required maxlength="5"')}
    ${f('bays', 'Repair bays (1 to 60)', g.bays ?? 2, 'required inputmode="numeric" maxlength="2"')}${f('notes', 'Notes (no Aadhaar, PAN or bank numbers)', g.notes, 'maxlength="1000"')}`;
};
const readForm = (f) => ({ ...Object.fromEntries(['name', 'owner_name', 'mobile', 'address', 'landmark', 'pincode', 'lat', 'lng', 'open_days', 'open_time', 'close_time', 'bays', 'notes'].map((k) => [k, f.querySelector(`[name=${k}]`).value])),
  categories: [...f.querySelectorAll('[name=categories]:checked')].map((x) => x.value) });

export function createGaragesView({ rpc, dialog, toast, openBooking, extra, refresh, openLedger, standardRate, mechanics, openMechanic, newMechanic, invoke }) {
  let root = null, rowsCache = [], goneCache = [], kind = 'all', query = '';
  const terms = createAgreementTerms({ rpc, dialog, toast });
  const msg = (e) => String((e && e.message) || e || 'Something went wrong. Try again.');
  async function load() {
    root.innerHTML = skeleton(3, 'Loading garages');
    try { const [rows, gone] = await Promise.all([rpc('admin_garage_list'), rpc('admin_garage_deleted_list').catch(() => [])]); rowsCache = rows || []; goneCache = gone || []; paint(); }
    catch (e) { root.innerHTML = errorState({ title: 'Garages could not load.', detail: msg(e) }); root.querySelector('[data-retry]')?.addEventListener('click', load); }
  }
  // Draws the list from what is loaded, so the filter chips and the search answer at once.
  function paint() { if (!root) return; const keep = root.querySelector('#pv-q'), had = keep && document.activeElement === keep; root.innerHTML = listHtml(rowsCache, goneCache, extra, mechanics ? mechanics() : [], kind, query); if (had) { const q = root.querySelector('#pv-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } } }
  async function save(f, id, close) {
    const r = garageFromForm(readForm(f), id); if (r.error) throw new Error(r.error);
    const res = await rpc('admin_garage_save', { p: r.value, p_commit: true });
    if (!res || res.ok === false) throw new Error(((res && res.errors) || ['Could not save.']).join('. '));
    close(); toast(id ? 'Garage saved.' : 'Garage added. Send the onboarding link from Partner KYC.'); load();
  }
  function form(g) { dialog({ title: g && g.id ? 'Edit garage' : 'Add garage', intro: 'Enter what you know. A garage added here can be sent the onboarding link from Partner KYC.', body: formBody(g || {}), submit: 'Save', onSubmit: async (f, d) => { await save(f, g && g.id, d.close); } }); }
  async function edit(id) { try { const r = await rpc('admin_garage_get', { p_id: id }); form(r.garage); } catch (e) { toast(msg(e), true); } }
  // The printable agreement, filled from the garage record. Asks only for what is not stored: the plan to print, the Bronze rate, and who signs for the Company.
  async function agreement(id) {
    let garage, plans, tdoc, signed;
    try { const [r, p, t, sg] = await Promise.all([rpc('admin_garage_get', { p_id: id }), rpc('partner_plans_list'), rpc('agreement_terms_get'), rpc('admin_agreement_signed', { p_garage: id })]); garage = r.garage; plans = p || []; tdoc = t || {}; signed = sg || null; } catch (e) { return toast(msg(e), true); }
    if (signed) {   // already signed online: print exactly what was signed (the stored terms and numbers), never today's edits
      return dialog({ title: 'Signed agreement: ' + (garage.name || ''), intro: `Signed online by <b>${esc(signed.name)}</b> on ${esc(new Date(signed.at).toLocaleDateString('en-GB'))}. Plan ${esc(signed.tier)}, commission ${esc(signed.rate)}%, terms version ${esc(signed.terms_version)}. The signed copy prints with the wording and numbers that were shown when it was signed.`, submit: 'Open signed copy',
        onSubmit: async (f, d) => { const w = window.open('', '_blank'); if (!w) throw new Error('Allow pop-ups for this site, then try again.');
          w.document.open(); w.document.write(agreementHtml({ tier: signed.tier, garage: { ...signed.garage, gstin: signed.garage.gstin || garage.gstin }, plan: signed.plan, rate: signed.rate, terms: signed.terms, signer: { name: 'Mohammed Ruwaid', designation: 'Founder' }, now: new Date(signed.at), esign: { name: signed.name, at: signed.at } })); w.document.close(); d.close(); } });
    }
    const opts = Object.entries(TIERS).map(([k, t]) => `<option value="${k}"${k === (garage.plan || 'bronze') ? ' selected' : ''}>${t.name}</option>`).join('');
    dialog({ title: 'Agreement for ' + (garage.name || 'this garage'), intro: 'Opens a printable agreement filled with this garage’s details. The garage can also sign it online from its onboarding link, once its plan is set and, for Bronze, the rate is saved here.',
      body: `<label class="flow-f"><span>Plan</span><select name="tier">${opts}</select></label><label class="flow-f"><span>Agreed commission % (Bronze; blank uses the plan rate)</span><input name="rate" inputmode="decimal" maxlength="5" placeholder="e.g. 35" value="${esc(garage.agreed_rate ?? '')}"></label>
        <label class="flow-f"><span>Signing for the Company: name</span><input name="sname" value="Mohammed Ruwaid" maxlength="80"></label><label class="flow-f"><span>Designation</span><input name="sdes" value="Founder" maxlength="60"></label>`,
      submit: 'Open agreement',
      onSubmit: async (f, d) => {
        const tier = f.querySelector('[name=tier]').value, plan = plans.find((x) => x.plan === tier) || {};
        const rate = tier === 'bronze' ? Number(f.querySelector('[name=rate]').value || plan.commission_pct) : plan.commission_pct;
        if (!(rate > 0 && rate <= 100)) throw new Error('Enter the agreed commission, between 1 and 100.');
        if (tier === 'bronze' && rate !== Number(garage.agreed_rate)) await rpc('garage_agreed_rate_set', { p_id: id, p_rate: rate });   // saved, so the garage's own sign screen shows it
        const w = window.open('', '_blank'); if (!w) throw new Error('Allow pop-ups for this site, then try again.');
        w.document.open(); w.document.write(agreementHtml({ tier, garage, plan, rate, terms: tdoc.doc, signer: { name: f.querySelector('[name=sname]').value, designation: f.querySelector('[name=sdes]').value }, now: new Date() })); w.document.close();
        rpc('agreement_issued', { p_garage: id, p_tier: tier, p_rate: rate, p_version: tdoc.version || 0 }).catch(() => {});
        d.close();
      } });
  }
  // Deleting a garage needs a code emailed to the admin who is deleting it. The database checks the code, so it cannot be skipped.
  async function fnError(error, data) { return (data && data.error) || (error && error.context && error.context.json ? ((await error.context.json().catch(() => null)) || {}).error : '') || (error && error.message) || 'Try again.'; }
  async function sendCode(id) {
    if (!invoke) throw new Error('Codes are not available here.');
    const r = await invoke('admin-otp', { purpose: 'garage_delete', target: id });
    if (r.error || !r.data || r.data.error) throw new Error(await fnError(r.error, r.data));
    return r.data;
  }
  function codeStep(id, name, to) {
    dialog({ title: 'Enter the code to delete ' + name, intro: `We emailed a 6-digit code to ${to}. Only you receive it. It works once and lasts 10 minutes.`,
      body: `<label class="flow-label" for="gd-code">Code</label><input id="gd-code" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6 digits"><p class="flow-muted"><button type="button" class="btn btn-ghost" data-resend>Send a new code</button> <span id="gd-note" role="status"></span></p>`, submit: 'Delete garage',
      onOpen: (f) => { f.querySelector('[data-resend]').addEventListener('click', async (ev) => { const note = f.querySelector('#gd-note'); ev.target.disabled = true; try { const r = await sendCode(id); note.textContent = 'A new code was sent to ' + r.sent_to + '.'; } catch (e) { note.textContent = msg(e); } setTimeout(() => { ev.target.disabled = false; }, 60000); }); },
      onSubmit: async (f, d) => {
        const code = String(f.code.value).replace(/\s/g, ''); if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code from the email.');
        await rpc('admin_garage_delete', { p_id: id, p_otp: code }); d.close(); toast('Garage deleted.'); load();
      } });
  }
  function del(id, name) {
    dialog({ title: 'Delete ' + name + '?', intro: 'The garage disappears from every list and its app access is switched off. Its past jobs and records are kept, and you can bring it back. A garage with a booking still in progress cannot be deleted. To confirm, we email a code to your address.', submit: 'Email me the code',
      onSubmit: async (f, d) => { const r = await sendCode(id); d.close(); codeStep(id, name, r.sent_to); } });
  }
  // Every booking ID in a garage's history opens the full booking sheet (by the booking ID shown here, or the lead id when the database sends it).
  const jobRows = (rows) => (rows && rows.length ? `<ul class="flow-list">${rows.map((j) => `<li>${j.ref && openBooking ? `<button type="button" class="btn btn-ghost btn-sm" data-booking="${esc(j.ref)}" data-lead="${esc(j.lead_id || '')}" aria-label="Open booking ${esc(j.ref)}">${esc(j.ref)}</button>` : esc(j.ref || 'Booking')} · ${esc(j.date || '')} · ${esc(String(j.status || '').replace(/_/g, ' '))}${j.area ? ' · ' + esc(j.area) : ''}</li>`).join('')}</ul>` : '<p class="flow-muted">None.</p>');
  async function history(id) {
    try {
      const h = await rpc('admin_garage_history', { p_garage: id });
      const m = h.mechanic, since = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB') : '');
      const dlg = dialog({ title: 'History: ' + esc(h.garage.name), intro: m ? `Converted from mechanic <b>${esc(m.name)}</b> (with Mechanix Pro since ${esc(since(m.since))}${m.converted_at ? ', converted ' + esc(since(m.converted_at)) : ''}). Amounts stay in Mechanic ledgers.` : 'Garage jobs. This garage was not converted from a mechanic.',
        body: `<h4>Garage jobs (${(h.garage_jobs || []).length})</h4>${jobRows(h.garage_jobs)}${m ? `<h4>Earlier jobs as a mechanic (${(h.mechanic_jobs || []).length})</h4>${jobRows(h.mechanic_jobs)}` : ''}` });
      if (dlg && dlg.form && openBooking) dlg.form.addEventListener('click', (ev) => {
        const b = ev.target.closest && ev.target.closest('[data-booking]'); if (!b) return; ev.preventDefault();
        dlg.close();   // the sheet opens over the Garages page, so the page keeps its place; Back reopens this history
        openBooking({ ref: b.dataset.booking, leadId: b.dataset.lead || null, back: () => history(id) });
      });
    } catch (e) { toast(msg(e), true); }
  }
  async function points(id, name) {
    try {
      const p = await rpc('admin_garage_points', { p_garage: id });
      dialog({ title: 'Spare part points: ' + esc(name), intro: `Balance <b>${esc(p.balance)}</b> points (1 point = Rs 1). Earned in total ${esc(p.earned)}. Pay the balance with the garage's payout, then record it here.`,
        body: `<label class="flow-label" for="gp-n">Record a payout (points)</label><input id="gp-n" name="n" inputmode="numeric" maxlength="6" autocomplete="off"><label class="flow-label" for="gp-note">Note (optional)</label><input id="gp-note" name="note" maxlength="200" autocomplete="off">
          <h4>Recent</h4>${(p.recent || []).length ? `<ul class="flow-list">${p.recent.map((r) => `<li>${esc(new Date(r.at).toLocaleDateString('en-GB'))} · ${r.kind === 'scan' ? '+' : ''}${esc(r.points)} · ${esc(r.kind === 'scan' ? 'scan' + (r.note ? ' ' + r.note : '') : 'payout' + (r.note ? ' ' + r.note : ''))}</li>`).join('')}</ul>` : '<p class="flow-muted">No scans yet.</p>'}`,
        submit: 'Record payout', onSubmit: async (f, d) => {
          const n = parseInt(f.n.value, 10); if (!(n >= 1)) throw new Error('Enter the points paid.');
          const r = await rpc('admin_garage_points_pay', { p_garage: id, p_points: n, p_note: f.note.value.trim() || null }); d.close(); toast('Recorded. Balance ' + r.balance + ' points.');
        } });
    } catch (e) { toast(msg(e), true); }
  }
  // The garage's own revenue split: its share of the service amount before GST. Empty means the standard garage rate. Saved with the audit log.
  async function split(id, name) {
    const g = (rowsCache || []).find((x) => x.id === id) || {}, std = standardRate ? standardRate() : null, cur = g.payout_rate > 0 ? g.payout_rate : '';
    dialog({ title: 'Revenue split: ' + esc(name), intro: 'The garage gets this share of the service amount before GST. The rest is the company\'s. GST is never part of either share. Empty uses the standard garage rate' + (std ? ' (' + std + '%).' : '.') + ' A single job can still be changed from its own Commission card.',
      body: `<label class="flow-label" for="gs-r">Garage share (%)</label><input id="gs-r" name="rate" inputmode="numeric" maxlength="3" value="${esc(cur)}" placeholder="Standard rate" autocomplete="off"><p class="flow-muted" id="gs-s"></p>`,
      submit: 'Save', onOpen: (f) => { const show = () => { const n = parseInt(f.rate.value, 10), sp = f.querySelector('#gs-s'); if (sp) sp.textContent = Number.isFinite(n) && n >= 0 && n <= 100 ? `On a ₹1,000 job: the garage gets ₹${(10 * n).toLocaleString('en-IN')} and the company keeps ₹${(10 * (100 - n)).toLocaleString('en-IN')} (before GST).` : ''; }; f.rate.addEventListener('input', show); show(); },
      onSubmit: async (f, d) => {
        const raw = String(f.rate.value).trim(), n = raw === '' ? null : parseInt(raw, 10);
        if (n !== null && !(n >= 1 && n <= 100)) throw new Error('Enter a share from 1 to 100, or leave it empty for the standard rate.');
        await rpc('admin_garage_rate_set', { p_id: id, p_rate: n }); d.close(); toast(n === null ? 'The standard garage rate applies.' : 'Saved. The garage gets ' + n + '% of the service amount.');
        if (refresh) await refresh(); load();
      } });
  }
  function qrMake() {
    dialog({ title: 'Make spare QR codes', intro: 'Each code works once. It is a link the garage opens with the phone camera. Print the code under the QR too. Points are paid with the garage payout, so set them with care. 0 points means the scan earns nothing.',
      body: `<label class="flow-label" for="qm-c">How many codes (1 to 500)</label><input id="qm-c" name="count" inputmode="numeric" maxlength="3" value="10" autocomplete="off"><label class="flow-label" for="qm-p">Points per scan (1 point = Rs 1)</label><input id="qm-p" name="points" inputmode="numeric" maxlength="4" value="0" autocomplete="off"><label class="flow-label" for="qm-t">Part name (optional)</label><input id="qm-t" name="part" maxlength="80" autocomplete="off">`,
      submit: 'Make and download list', onSubmit: async (f, d) => {
        const count = parseInt(f.count.value, 10), points = parseInt(f.points.value, 10);
        if (!(count >= 1 && count <= 500)) throw new Error('Enter 1 to 500 codes.'); if (!(points >= 0 && points <= 5000)) throw new Error('Points must be 0 to 5000.');
        const r = await rpc('admin_spare_qr_make', { p_count: count, p_points: points, p_part: f.part.value.trim() || null });
        const csv = 'code,link,points,part\n' + r.codes.map((c) => [c, 'https://mechanixpro.in/garage/?qr=' + c, points, '"' + (f.part.value || '').replace(/"/g, '""') + '"'].join(',')).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'spare-qr-codes.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        d.close(); toast(count + ' codes made. The list was downloaded.');
      } });
  }
  function wire() {
    root.addEventListener('input', (ev) => { if (ev.target && ev.target.id === 'pv-q') { query = ev.target.value; paint(); } });
    root.addEventListener('click', async (ev) => {
      const t = ev.target.closest('button'); if (!t || t.disabled) return;
      if (t.dataset.pf) { kind = t.dataset.pf; return paint(); }
      if (t.hasAttribute('data-addmech')) { if (newMechanic) newMechanic(); return; }
      if (t.dataset.mech) { if (openMechanic) openMechanic(t.dataset.mech); return; }
      if (t.dataset.mledger) { if (openLedger) openLedger(t.dataset.mledger); return; }
      if (t.hasAttribute('data-add')) return form(null);
      if (t.dataset.edit) return edit(t.dataset.edit);
      if (t.dataset.agree) return agreement(t.dataset.agree);
      if (t.dataset.hist) return history(t.dataset.hist);
      if (t.dataset.split) return split(t.dataset.split, t.dataset.name || 'this garage');
      if (t.dataset.ledger) { if (openLedger) openLedger(t.dataset.ledger); return; }
      if (t.dataset.pts) return points(t.dataset.pts, t.dataset.name || 'this garage');
      if (t.hasAttribute('data-qrmake')) return qrMake();
      if (t.hasAttribute('data-terms')) return terms.open();
      if (t.dataset.del) return del(t.dataset.del, t.dataset.name || 'this garage');
      if (t.dataset.restore) { try { await rpc('admin_garage_restore', { p_id: t.dataset.restore }); toast('Garage is back.'); load(); } catch (e) { toast(msg(e), true); } }
    });
  }
  let wired = false;
  return { mount(el) { if (!el) return; root = el; if (!wired || !root.dataset.gv) { root.dataset.gv = '1'; wire(); wired = true; } load(); } };
}
