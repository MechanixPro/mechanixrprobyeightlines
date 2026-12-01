// Crew Desk screens inside the Admin: Call now, Follow-ups, Playbooks, Web leads, RSA Cases, Tickets, Garage Visits, Knowledge, Team.
// The pages are the SAME files Crew uses (copied to /crew/ by scripts/build_admin.sh) and every call still goes through the database's own permission checks.
// Crew styles are scoped under .crewhost (generated at build time) so they cannot change how the rest of the Admin looks.
export const CREW_TABS = ['cancellations', 'callnow', 'followups', 'playbooks', 'webleads', 'rsa', 'tickets', 'visits', 'knowledge', 'team'];
export const isCrewTab = (t) => CREW_TABS.includes(t);
export const crewView = (title) => `<div class="view-head"><div><h1>${title}</h1></div></div><div class="crewhost" id="crewRoot" aria-live="polite"><p class="muted">Loading…</p></div>`;

let loaded = null;
/** deps: { sb, me, openLead(id) }. Loads the Crew page once, then draws it; the page calls ctx.reload() to draw itself again. */
export async function mountCrew(tab, root, deps) {
  if (!isCrewTab(tab) || !root) return;
  try {
    loaded = loaded || { ui: await import('/crew/ui.js') };
    loaded.ui.setClient(deps.sb);
    const mod = await import(`/crew/pages/${tab}.js`);
    let me = deps.me || {}; try { const m = await loaded.ui.rpc('crm_me'); if (m) me = { ...me, ...m }; } catch (e) { /* keep the Admin's own details */ }
    const ctx = {
      me, can: () => true, page: () => true,
      reload: () => mountCrew(tab, root, deps), go: () => {},
      openLead: (id) => deps.openLead && deps.openLead(id),
      openRefund: deps.openRefund,
      users: async () => { try { return await loaded.ui.rpc('crm_users_list'); } catch (e) { return []; } },
      showPlaybook: async (id) => { const k = await import('/crew/pages/knowledge.js'); return k.showPlaybook && k.showPlaybook(id); },
    };
    const holder = document.createElement('div'); holder.style.display = 'contents';
    await mod.render(holder, ctx); root.replaceChildren(holder);
    // The shell already shows this screen's title above the tabs, so the page's own title text is hidden (a count beside it stays).
    if (document.querySelector('#view > .view-head h1, #view > h1')) { const inner = holder.querySelector('.view-head h1'); if (inner) [...inner.childNodes].forEach((n) => { if (n.nodeType === 3) { const sp = document.createElement('span'); sp.className = 'crew-dup'; sp.textContent = n.textContent; n.replaceWith(sp); } }); }
  } catch (e) {
    console.error('crew screen', tab, e);
    root.innerHTML = '<div class="empty"><p><b>This screen could not be shown.</b></p><p class="muted small">' + String((e && e.message) || e).replace(/[<>&]/g, '') + '</p><button class="btn btn-ghost" type="button" id="crewRetry">Try again</button></div>';
    const b = root.querySelector('#crewRetry'); if (b) b.addEventListener('click', () => mountCrew(tab, root, deps));
  }
}
