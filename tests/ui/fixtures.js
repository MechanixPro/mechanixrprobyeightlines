// UI harness fixtures. PLACEHOLDERS ONLY: no real customer, phone, email or vehicle data. Phone numbers are obviously synthetic (90000 000NN).
// Used by supabase-stub.js (served in place of the Supabase client) so the real Crew and Admin pages render with no network.
const NOW = Date.now();
const ago = (min) => new Date(NOW - min * 60e3).toISOString();
const ahead = (min) => new Date(NOW + min * 60e3).toISOString();
const ph = (n) => '90000' + String(n).padStart(5, '0');

const PAGES = { dashboard: 1, inbox: 1, leads: 1, rsa: 1, tickets: 1, garage_visits: 1, garages: 1, mechanics: 1, knowledge: 1, team: 1 };
const ACTIONS = { take_leads: 1, assign_leads: 1, edit_leads: 1, view_all_leads: 1, create_bookings: 1, add_leads: 1, send_payment_link: 1, manage_technicians: 1, export: 1, create_tickets: 1, delete_leads: 1, manage_garages: 1 };

const lead = (i, o = {}) => ({ id: 'lead-' + i, name: '[Customer Name ' + i + ']', phone: ph(i), bike: '[Vehicle ' + i + ']', service_name: 'Basic service', area: ['Indiranagar', 'HSR Layout', 'Whitefield', 'Jayanagar'][i % 4], pincode: '5600' + (10 + i), status: 'new', source: 'website', utm_source: 'google', campaign: 'search-doorstep', created_at: ago(12 + i * 40), crm_owner: 'me-1', owner_name: 'Care Buddy Demo', crm_first_contact_at: null, crm_next_action_at: null, overdue: false, is_late: false, booking_id: null, vehicle: 'bike', ...o });

const crewMe = { user_id: 'me-1', name: '[Staff Name]', role: 'supervisor', is_admin: true, sla_minutes: 15, booked_today: 3, daily_target: 8, pending_advance: 2, contacts_today: 14, permissions: { pages: PAGES, actions: ACTIONS } };

const queue = [
  lead(1, { status: 'new', is_late: true, created_at: ago(95) }),
  lead(2, { status: 'contacted', crm_first_contact_at: ago(60), crm_next_action_at: ago(30), overdue: true }),
  lead(3, { status: 'quoted', crm_first_contact_at: ago(300), crm_next_action_at: ahead(90) }),
  lead(4, { status: 'payment_sent', crm_first_contact_at: ago(500), confirm_fee: 99 }),
  lead(5, { status: 'paid', booking_id: 'MP-2611-0005', confirm_fee: 49, confirm_paid_at: ago(100), mechanic_name: '[Mechanic Name]', mechanic_id: 'mech-1' }),
];
const callRows = [lead(11, { crm_owner: null, owner_name: null, created_at: ago(5) }), lead(12, { created_at: ago(70) }), lead(13, { crm_owner: null, owner_name: null, created_at: ago(300) }), lead(14, { created_at: ago(2000) })];
const missedCalls = [lead(21, { name: '[Caller 21]', source: 'phone', page: 'ivr', notes: 'Missed call to the IVR number.', service_name: null, bike: null, area: null, created_at: ago(8) }), lead(22, { name: '[Caller 22]', source: 'phone', page: 'ivr', notes: 'Missed call to the IVR number.', service_name: null, bike: null, area: null, created_at: ago(75) }), lead(23, { name: '[Caller 23]', source: 'phone', page: 'ivr', notes: 'Missed call to the IVR number.', service_name: null, bike: null, area: null, created_at: ago(190) })];
const leadRows = queue.map((l, i) => ({ id: l.id, lead: l.name, mobile: l.phone, platform: l.utm_source, source: l.source, stage: l.status, owner_name: l.owner_name, mechanic_id: l.mechanic_id || null, mechanic_name: l.mechanic_name || null, disposition: i % 2 ? 'Interested' : null, sub_disposition: null, follow_up: l.crm_next_action_at, created_at: l.created_at, last_activity: ago(10 + i), booking_id: l.booking_id, bike: l.bike, area: l.area, is_late: l.is_late, overdue: l.overdue, crm_first_contact_at: l.crm_first_contact_at, confirm_fee: l.confirm_fee, confirm_paid_at: l.confirm_paid_at }));
const ist = (plus) => new Date(Date.now() + plus * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });   // today and tomorrow, so the Tell mechanic chip shows whatever day the shots run
const dispatch = [
  { id: 'lead-5', booking_id: 'MP-2611-0005', vehicle: 'bike', confirm_fee: 49, review: false, first_name: '[Customer Name 5]', area: 'Indiranagar', pincode: '560038', preferred_date: '2026-11-06', preferred_slot: 'morning', bike: '[Vehicle 5]', service_name: 'Basic service', mechanic_id: null, mechanic_name: null, visit_stage: null },
  { id: 'lead-6', booking_id: 'MP-2611-0006', vehicle: 'car', confirm_fee: 99, review: true, first_name: '[Customer Name 6]', area: 'HSR Layout', pincode: '560102', preferred_date: ist(0), preferred_slot: 'afternoon', bike: '[Vehicle 6]', service_name: 'Brake pads', mechanic_id: 'mech-1', mechanic_name: '[Mechanic Name]', visit_stage: 'on_the_way' },
  { id: 'lead-7', booking_id: 'MP-2611-0007', vehicle: 'bike', confirm_fee: 49, review: false, first_name: '[Customer Name 7]', area: 'Whitefield', pincode: '560066', preferred_date: ist(1), preferred_slot: 'asap', bike: '[Vehicle 7]', service_name: 'Chain set', mechanic_id: 'mech-2', mechanic_name: '[Mechanic Name 2]', visit_stage: 'ready' },
  { id: 'lead-8', booking_id: 'MP-2611-0008', vehicle: 'bike', confirm_fee: 69, review: false, first_name: '[Customer Name 8]', area: 'Koramangala', pincode: '560034', preferred_date: ist(1), preferred_slot: 'morning', bike: '[Vehicle 8]', service_name: 'Major repair', mechanic_id: null, mechanic_name: null, visit_stage: null, created_at: ago(120), garage_id: 'garage-1', garage_name: '[Garage Name]', garage_assigned_at: ago(100), garage_seen_at: null, garage_status: 'sent' },
];
const issues = [
  { id: 'iss-1', lead_id: 'lead-6', booking_id: 'MP-2611-0006', status: 'open', category: 'late', first_name: '[Customer Name 6]', area: 'HSR Layout', body: '[Customer message about the delay]', created_at: ago(45) },
  { id: 'iss-2', lead_id: 'lead-5', booking_id: 'MP-2611-0005', status: 'open', category: 'payment', first_name: '[Customer Name 5]', area: 'Indiranagar', body: '[Customer message about a payment]', created_at: ago(200) },
  { id: 'iss-3', lead_id: 'lead-7', booking_id: 'MP-2611-0007', status: 'resolved', category: 'other', first_name: '[Customer Name 7]', area: 'Whitefield', body: '[Customer message]', created_at: ago(3000), resolved_by: '[Staff Name]', resolved_at: ago(2900), note: 'Called and sorted' },
];
const num = (d, t, m, mt) => ({ daily_done: d, daily_target: t, monthly_done: m, monthly_target: mt });
const dashboard = { range: { from: new Date(NOW - 6 * 864e5).toISOString() }, leads: { total: 64, won: 18, won_pct: 28, lost: 12, lost_pct: 19 }, unassigned: 4, chats: { unreplied: 2, total: 9 },
  targets: { team: num(11, 30, 140, 600), me: num(3, 8, 31, 160) }, attribution: [{ platform: 'google', leads: 30, share: 47, booked: 9 }, { platform: 'instagram', leads: 18, share: 28, booked: 5 }, { platform: 'website', leads: 16, share: 25, booked: 4 }],
  agents: [{ user_id: 'u1', name: '[Care Buddy 1]', designation: 'Care Buddy', assigned: 22, won: 8, won_pct: 36, lost: 3, lost_pct: 14, daily_done: 3, daily_target: 8, monthly_done: 31, monthly_target: 160 }, { user_id: 'u2', name: '[Care Buddy 2]', designation: 'Care Buddy', assigned: 18, won: 6, won_pct: 33, lost: 4, lost_pct: 22, daily_done: 2, daily_target: 8, monthly_done: 22, monthly_target: 160 }] };
const convRows = queue.concat(callRows).map((l) => ({ ...l, platform: l.utm_source }));

const fullLead = (l) => ({ lead: { ...l, address: null, notes: '[Internal note about the customer]', est_total: 1499, mechanic_phone: null, coupon_code: null, vehicle_source: null, crm_won_at: null }, activities: [{ kind: 'call', actor: '[Staff Name]', created_at: ago(30), body: '[Call note]' }, { kind: 'note', actor: '[Staff Name]', created_at: ago(300), body: '[Earlier note]' }] });

// Dispatch shots: lead-6 has a mechanic with a phone and no Mechanic told note (red chip); lead-7 was told at 14:05 IST (green chip).
const tellLead = (id) => {
  if (id !== 'lead-6' && id !== 'lead-7') return null;
  const d = dispatch.find((x) => x.id === id), told = id === 'lead-7';
  return { lead: { id, mechanic_id: d.mechanic_id, mechanic_name: d.mechanic_name, mechanic_phone: '9845012345' }, activities: told ? [{ kind: 'note', actor: '[Staff Name]', created_at: ist(0) + 'T14:05:00+05:30', body: 'Mechanic told on WhatsApp · [Mechanic' }] : [] };
};
const crewHandlers = {
  crm_me: () => crewMe,
  crm_targets_progress: () => ({ now_ist: '2027-01-12T15:00:00', can_see_all: true, people: [
    { user_id: 'me-1', name: '[Staff Name]', role: 'supervisor', day: { target: { calls: 20, quotes_sent: 5, paid_bookings: 2 }, actual: { calls: 14, quotes_sent: 1, paid_bookings: 0 } }, week: { target: { calls: 100, quotes_sent: 25, paid_bookings: 10 }, actual: { calls: 52, quotes_sent: 12, paid_bookings: 10 } } },
    { user_id: 'u1', name: '[Care Buddy 1]', role: 'sales', day: { target: { calls: 20, quotes_sent: 5, paid_bookings: 2 }, actual: { calls: 8, quotes_sent: 4, paid_bookings: 2 } }, week: { target: { calls: 100, quotes_sent: 25, paid_bookings: 10 }, actual: { calls: 60, quotes_sent: 11, paid_bookings: 4 } } },
    { user_id: 'u2', name: '[Care Buddy 2]', role: 'sales', day: { target: null, actual: { calls: 3, quotes_sent: 0, paid_bookings: 0 } }, week: { target: null, actual: { calls: 9, quotes_sent: 1, paid_bookings: 0 } } }] }),
  crm_targets_set: () => null,
  crm_queue: (a, ui) => (a.p_view === 'unassigned' ? queue.slice(0, 1).map((l) => ({ ...l, crm_owner: null, owner_name: null })) : (ui && ui.extra ? queue.concat(extraLeads) : ui && ui.missed ? queue.concat(missedCalls) : queue)),
  crm_call_queue: () => callRows,
  crm_my_leads: () => leadRows,
  crm_leads_list: () => leadRows,
  crm_leads_summary: () => ({ all: 64, new: 12, followups: 7, converted: 18, won: 14, lost: 12, junk: 3, unassigned: 4, pct: { converted: 28, won: 22, lost: 19, followups: 11 }, by_vehicle: { bike: { leads: 50, converted: 15 }, car: { leads: 10, converted: 3 }, parts: { leads: 4, converted: 0 } } }),
  crm_dashboard: () => dashboard,
  crm_rating_summary: () => ({ count: 6, avg: 4.5, low: 0 }),
  crm_followup_capacity: () => ({ overdue: 3, today: 5, upcoming: 9, none: 1, contacts: 41, agents: [] }),
  crm_on_duty: () => ({ on: ['[Care Buddy 1]', '[Care Buddy 2]'], off: [] }),
  crm_conversion_rows: () => convRows,
  crm_quote_counts: () => ({ quotes_sent: 8, approved: 5, declined: 1, work_started: 4, delivered: 3 }),
  crm_dispatch_list: () => dispatch,
  crm_cancellations_list: () => ({
    requests: [{ lead_id: 'lead-5', booking_id: 'MP-2611-0005', first_name: '[Customer Name 5]', area: 'Indiranagar', date: '2026-12-06', slot: 'morning', paid: 49, body: '[Customer message asking to cancel]' }],
    cancelled: [
      { lead_id: 'lead-6', booking_id: 'MP-2611-0006', first_name: '[Customer Name 6]', kind: 'customer', reason: '[Reason]', refund_due: 99, refund_outstanding: 99 },
      { lead_id: 'lead-7', booking_id: 'MP-2611-0007', first_name: '[Customer Name 7]', kind: 'company', reason: '[Reason]', refund_due: 49, refund_outstanding: 0 },
    ],
  }),
  crm_service_watch: () => [
    { rule: 'not_accepted', severity: 'red', lead_id: 'lead-6', ref: 'L-A1B2C3', name: '[Customer Name 1]', phone: '9000000011', area: 'HSR Layout', vehicle_service: 'bike Basic service', slot: '2027-01-12 morning', minutes: 42, detail: 'Sent to the garage, not opened yet', mechanic_name: null, garage_name: '[Garage Name 1]', garage_id: 'g1', technician_phone: null, garage_phone: '9000000021', amount: 1180, paid: false, payment_requested: false },
    { rule: 'no_eta', severity: 'red', lead_id: 'lead-5', ref: 'L-D4E5F6', name: '[Customer Name 2]', phone: '9000000012', area: 'Indiranagar', vehicle_service: 'car Brake repair', slot: '2027-01-11 asap', minutes: 300, detail: 'Vehicle at the garage, no estimated completion date', mechanic_name: '[Mechanic 1]', garage_name: '[Garage Name 2]', technician_phone: '9000000031', garage_phone: '9000000022', amount: 4200, paid: false, payment_requested: false },
    { rule: 'late_for_slot', severity: 'amber', lead_id: 'lead-4', ref: 'L-G7H8I9', name: '[Customer Name 3]', phone: '9000000013', area: 'Koramangala', vehicle_service: 'bike General check', slot: '2027-01-12 morning', minutes: 35, detail: 'Slot started', mechanic_name: '[Mechanic 2]', garage_name: null, technician_phone: '9000000032', garage_phone: null, amount: null, paid: false, payment_requested: false },
    { rule: 'quote_waiting', severity: 'amber', lead_id: 'lead-3', ref: 'L-J1K2L3', name: '[Customer Name 4]', phone: '9000000014', area: 'Whitefield', vehicle_service: 'car AC service', slot: '2027-01-12 afternoon', minutes: 190, detail: 'Quote sent', mechanic_name: '[Mechanic 1]', garage_name: null, technician_phone: '9000000031', garage_phone: null, amount: 2750, paid: false, payment_requested: false },
    { rule: 'ready_not_requested', severity: 'amber', lead_id: 'lead-2', ref: 'L-M4N5O6', name: '[Customer Name 5]', phone: '9000000015', area: 'Jayanagar', vehicle_service: 'bike Chain set', slot: '2027-01-11 evening', minutes: 75, detail: 'Ready', mechanic_name: null, garage_name: '[Garage Name 1]', technician_phone: null, garage_phone: '9000000021', amount: 1900, paid: false, payment_requested: false },
  ],
  crm_tech_seen: () => ({ 'lead-6': { seen: true, age_s: 140, lat: 12.9, lng: 77.6 } }),
  crm_duplicate_customers: () => [
    { group_key: '9000000011', customer_id: 'cu-d1', name: '[Customer Name 1]', phone: '9000000011', email: null, bookings: 3, paid_total: 2450, created_at: '2026-01-10T05:00:00Z', has_booking_id: true },
    { group_key: '9000000011', customer_id: 'cu-d2', name: '[Customer Name 1] (second)', phone: '+91 90000 00011', email: null, bookings: 1, paid_total: 0, created_at: '2026-03-02T05:00:00Z', has_booking_id: false },
    { group_key: '9000000022', customer_id: 'cu-d3', name: '', phone: '9000000022', email: null, bookings: 0, paid_total: 0, created_at: '2026-02-01T05:00:00Z', has_booking_id: false },
    { group_key: '9000000022', customer_id: 'cu-d4', name: '[Customer Name With A Very Long Name That Should Wrap Nicely]', phone: '9000000022', email: null, bookings: 2, paid_total: 98, created_at: '2026-04-01T05:00:00Z', has_booking_id: true },
  ],
  crm_customer_summary: (a) => [{ customer_id: a.p_customer, name: '[Customer Name]', phone: '9000000011', bookings: a.p_customer === 'cu-d1' ? 3 : 1, confirmed_bookings: a.p_customer === 'cu-d1' ? 3 : 0, paid_total: 0, last_booking_date: '2026-10-12', duplicate_customers: 1 }],
  crm_open_issues: (a) => issues.filter((i) => a.p_status === 'all' || i.status === a.p_status),
  crm_quotes_waiting: (a, ui) => (ui && ui.quotes ? [{ id: 'lead-1', ref: 'L-1001', name: '[Customer Name 1]', phone: '[Phone]', sent_at: ago(60 * 30), total: 4720 }, { id: 'lead-2', ref: 'L-1002', name: '[Customer Name 2]', phone: '[Phone]', sent_at: ago(60 * 5), total: 1890 }, { id: 'lead-3', ref: 'L-1003', name: '[Customer Name 3]', phone: '[Phone]', sent_at: ago(60 * 2.5), total: 960 }] : []),
  crm_unpaid_bookings: (a, ui) => (ui && ui.unpaid ? [{ id: 'lead-1', ref: 'L-1001', name: '[Customer Name 1]', phone: '[Phone]', vehicle: 'bike', service: 'Bike service', created_at: ago(20), confirm_fee: 49 }, { id: 'lead-2', ref: 'L-1002', name: '[Customer Name 2]', phone: '[Phone]', vehicle: 'car', service: 'Car service', created_at: ago(60 * 5), confirm_fee: 99 }, { id: 'lead-3', ref: 'L-1003', name: '[Customer Name 3]', phone: '[Phone]', vehicle: 'bike', service: 'Brake pads', created_at: ago(60 * 30), confirm_fee: 69 }] : []),
  crm_replies_waiting: () => [{ id: 'lead-2', name: '[Customer Name 2]', wrote_at: ago(8) }],
  crm_dispositions_list: () => [{ disposition: 'Interested', sub_disposition: 'Call later' }],
  crm_users_list: () => [{ user_id: 'u1', name: '[Care Buddy 1]', role: 'sales', designation: 'sales', active: true, daily_target: 8, monthly_target: 160, custom_permissions: false }, { user_id: 'u2', name: '[Care Buddy 2]', role: 'support', designation: 'support', active: true, daily_target: 6, monthly_target: 120, custom_permissions: true }],
  crm_unstaffed_jobs: () => [],
  crm_tech_board: () => ({ techs: [{ name: '[Mechanic Name]', area: 'HSR Layout', jobs: [{ id: 'lead-6', booking_id: 'MP-2611-0006', slot: 'afternoon', area: 'HSR Layout', status: 'paid' }] }, { name: '[Mechanic Name 2]', area: 'Whitefield', jobs: [] }], unassigned: [{ id: 'lead-5', booking_id: 'MP-2611-0005', slot: 'morning', area: 'Indiranagar', status: 'paid' }] }),
  crm_mechanic_picker: () => [{ id: 'mech-1', name: '[Mechanic Name]', area: 'HSR Layout' }, { id: 'mech-2', name: '[Mechanic Name 2]', area: 'Whitefield' }],
  crm_paid_badges: (a) => Object.fromEntries((a.p_ids || []).filter((id) => id === 'lead-5').map((id) => [id, { fee: 49, paid: true, stage: null, quote: null, review: false }])),
  crm_lead: (a) => tellLead(a.p_id) || fullLead(queue.concat(extraLeads).find((l) => l.id === a.p_id) || queue[4]),
  crm_lead_rating: () => null, crm_lead_money: () => null, crm_handovers: () => null, crm_wa_links: () => null,
  crm_chat: () => ({ messages: [{ direction: 'in', sender: 'customer', body: '[Customer message]', created_at: ago(20) }, { direction: 'out', sender: 'agent', body: '[Reply from the desk]', created_at: ago(10) }], last_customer_msg_at: ago(20), window_open: true, opted_out: false }),
  crm_confirmation: (a) => (a.p_lead === 'lead-5' || a.p_lead === 'lead-4' ? { fee: a.p_lead === 'lead-5' ? 49 : 99, paid: a.p_lead === 'lead-5', paid_at: ago(100), stage: a.p_lead === 'lead-5' ? 'started' : null, door: a.p_lead === 'lead-5' ? 'open' : 'none', review: false, link_sent_at: ago(50), nudge_minutes: 15, quote: null } : null),
  crm_notifications: () => [{ kind: 'confirmation', status: 'sent', at: ago(90) }, { kind: 'mechanic_job', status: 'failed', at: ago(80), error: 'Template not approved' }, { kind: 'reminder', status: 'skipped', at: ago(60) }],
  crm_quote_get: (a) => (a && (a.p_lead === 'lead-4' || a.p_lead === 'lead-5') ? { ref: 'L-DEMO4', booking_id: 'MP-26-27-0042', versions: [{ version: 1, quote_no: 'Q-MP-26-27-0042-1', status: 'sent' }], latest: { version: 1, quote_no: 'Q-MP-26-27-0042-1', status: 'sent', expired: false, valid_until: new Date(NOW + 2 * 864e5).toISOString(), sent_at: new Date(NOW - 36e5).toISOString(), terms: 'Valid for 3 days. Work starts only after you approve. GST is included in the total.', gst_rate: 18, fee_credit: 49,
    lines: [{ kind: 'parts', name: 'Front brake pad set', amount: 640 }, { kind: 'parts', name: 'Engine oil 1L', amount: 420 }, { kind: 'labour', name: 'Brake service labour', amount: 300 }], subtotal: 1360, gst: 244.8, total: 1604.8, balance: 1555.8, eta_text: 'Ready in about 4 hours' } } : { latest: null, versions: [] }),
  crm_quote_link: () => 'a'.repeat(32),
  funnel_targets: () => ({ claim_minutes: 15, quote_hours: 2, valid_days: 3 }),
  crm_funnel_options: () => ({ sources: ['google', 'instagram', 'website', 'whatsapp'], campaigns: ['brake-service-oct', 'doorstep-launch'], owners: [{ id: 'me-1', name: '[Staff Name]' }, { id: 'u-2', name: '[Care Buddy 1]' }] }),
  crm_funnel: () => ({ money: true, invoiced_total: 41200, targets: { claim_minutes: 15, quote_hours: 2, valid_days: 3 },
    stages: [['lead', 'Lead', 214, null], ['contacted', 'Contacted', 188, 0.3], ['quote_sent', 'Quote sent', 96, 1.4], ['quote_approved', 'Quote approved', 61, 3.2], ['paid', 'Paid and booked', 52, 0.6], ['completed', 'Completed', 44, 27], ['invoiced', 'Invoiced', 41, 6.5]].map(([key, label, n, m]) => ({ key, label, n, median_hours: m })),
    lost: [{ reason: 'Price too high', n: 14 }, { reason: 'No answer (after 3 tries)', n: 9 }, { reason: 'Bought elsewhere', n: 5 }, { reason: 'No reason recorded', n: 3 }], quote_outcomes: { sent: 96, approved: 61, declined: 12, changes: 5, expired: 8 },
    overdue_claim: [{ id: 'lead-1', ref: 'L-DEMO0', vehicle: 'bike', age_min: 42 }, { id: 'lead-2', ref: 'L-DEMO1', vehicle: 'car', age_min: 95 }], overdue_quote: [{ id: 'lead-3', ref: 'L-DEMO2', vehicle: 'bike', age_hours: 3.4 }] }),
  crm_booking_updates: () => ({ details: { landmark: '[Landmark]', reg_no: '[Vehicle Registration No]', kms: 12000 }, photo_count: 0, photos: [], issues: [{ id: 'iss-1', status: 'open', category: 'late', body: '[Customer message]', created_at: ago(45) }] }),
  crm_tech_location: () => ({ seen: false }),
};

// Admin: tables read with sb.from(table).select(...). Rows are filtered by nothing; the stub just returns them.
const adminLeadsBase = queue.concat(callRows.slice(0, 2)).map((l, i) => ({ ...l, id: 'lead-' + (i + 1), ref: 'L-DEMO' + i, bike_id: null, customer_id: 'cust-' + (i + 1), est_total: 1200 + i * 150, paid_amount: l.status === 'paid' ? 49 : null, paid_at: l.status === 'paid' ? ago(100) : null, deleted_at: null, utm: { utm_source: l.utm_source }, preferred_date: '2026-11-06', preferred_slot: 'morning', service_id: 'svc-1', mechanic_id: l.mechanic_id || null, vehicle: 'bike' }));
// Completed bookings for the Invoices page: 21 and 22 are ready to invoice (22 has only a voided invoice), 23 already has one, 24 has an unpaid confirmation fee, 25 has no priced item.
const doneLead = (i, o = {}) => ({ ...lead(i, { status: 'completed', booking_id: 'MP-2611-00' + i, name: 'Demo Customer ' + i }), id: 'lead-' + i, ref: 'L-DONE' + i, bike_id: 'bike-' + i, customer_id: 'cust-' + i, est_total: 899, paid_amount: 899, paid_at: ago(300), completed_at: ago(200 + i), deleted_at: null, preferred_date: '2026-11-04', preferred_slot: 'morning', service_id: 'svc-1', mechanic_id: null, vehicle: 'bike', addons: [], ...o });
const adminLeads = adminLeadsBase.concat([doneLead(21), doneLead(22, { service_id: 'svc-2' }), doneLead(23), doneLead(24, { confirm_fee: 49, confirm_paid_at: null, booking_id: null }), doneLead(25, { service_id: null }), doneLead(26, { status: 'cancelled', confirm_fee: 49, confirm_paid_at: ago(500), paid_amount: 49, completed_at: null })]);
// Dense data for the Admin density shots (placeholders only): 70 more bookings across every Today-board column, paid and unpaid, assigned and not; 90 more customers with
// blank names and duplicate phones (one shared number written as +91 with spaces, one with a leading 0).
const istToday = new Date(NOW + 330 * 60e3).toISOString().slice(0, 10);
const BULK_KINDS = ['new', 'contacted', 'quoted', 'payment_sent', 'paid', 'scheduled', 'completed'];
const bulkLeads = Array.from({ length: 70 }, (_, k) => {
  const i = 100 + k, st = BULK_KINDS[k % BULK_KINDS.length], paid = st === 'paid' || st === 'scheduled' || st === 'completed';
  return { ...lead(i, { status: st }), id: 'lead-' + i, ref: 'L-BULK' + i, booking_id: 'MP-2611-0' + i, bike_id: null, customer_id: k % 9 === 8 ? null : 'cust-' + i, phone: k % 9 === 8 ? '+91 ' + ph(i).slice(0, 5) + ' ' + ph(i).slice(5) : ph(i),
    name: k % 13 === 12 ? '' : '[Customer Name ' + i + ']', created_at: ago(st === 'new' ? 90 + k : 600 + k * 20), updated_at: ago(300 + k), completed_at: st === 'completed' ? ago(120 + k) : null, est_total: 599 + (k % 5) * 150,
    paid_amount: paid ? (st === 'completed' ? 599 + (k % 5) * 150 : 49) : null, paid_at: paid ? ago(200) : null, confirm_fee: paid ? 49 : null, confirm_paid_at: paid ? ago(200) : null, deleted_at: null, utm: { utm_source: 'google' },
    preferred_date: st === 'paid' || st === 'scheduled' ? (k % 2 ? istToday : '2026-11-09') : istToday, preferred_slot: ['morning', 'afternoon', 'evening', 'asap'][k % 4], service_id: k % 2 ? 'svc-2' : 'svc-1', mechanic_id: st === 'scheduled' || (st === 'paid' && k % 3 === 0) ? 'mech-1' : null, vehicle: 'bike' };
});
const bulkCustomers = Array.from({ length: 90 }, (_, k) => { const i = 100 + k; return { id: 'cust-' + i, name: k % 7 === 6 ? '' : '[Customer Name ' + i + ']', phone: k % 11 === 10 ? (k % 22 === 10 ? ph(i - 1) : '0' + ph(i - 1)) : ph(i), email: null, created_at: ago(900 + k * 30) }; });
const bulkBikes = bulkCustomers.filter((_, k) => k % 3 !== 2).map((c, k) => ({ id: 'bike-' + c.id, customer_id: c.id, brand: ['Honda', 'TVS', 'Royal Enfield'][k % 3], model: ['Activa', 'Jupiter', 'Classic 350'][k % 3], reg_no: 'KA01AB' + (1000 + k), engine_class: null, big_bike: false }));
const doneInvoice = (leadId, no, o = {}) => ({ id: 'inv-' + leadId, lead_id: leadId, ref: 'L-' + leadId, number: no, revision: 1, doc_key: 'A', issued_at: ago(150), via: 'print', customer_name: 'Demo Customer', customer_phone: '9000000023', vehicle_reg: 'KA01AB0023', has_gst: true, gst_rate: 18, basis: 'excl', taxable: 499, cgst: 44.91, sgst: 44.91, discount: 0, total: 588.82, paid: 588.82, balance: 0, mechanic_id: null, mechanic_name: null, mechanic_rate: 0, mechanic_cut: 0, company_share: 588.82, payable_now: 0, voided_at: null, lines: [{ name: 'Basic service', amount: 499 }], ...o });
const adminTables = {
  admins: [{ user_id: 'me-1', name: '[Staff Name]', role: 'owner' }],
  leads: adminLeads,
  services: [{ id: 'svc-1', name: 'Basic service', price: 499, sort: 1, active: true, kind: 'service' }, { id: 'svc-2', name: 'Full service', price: 899, sort: 2, active: true, kind: 'service' }],
  settings: [{ key: 'auto_assign_garage', value: { enabled: true, max_open_jobs: 3, radius_km: 15 } }], customers: [{ id: 'cust-1', name: '[Customer Name 1]', phone: ph(1), email: null, created_at: ago(900) }], bikes: [21, 22, 23, 24, 25].map((i) => ({ id: 'bike-' + i, customer_id: 'cust-' + i, brand: 'Honda', model: 'Activa', reg_no: 'KA01AB00' + i, engine_class: null, big_bike: false })), mechanics: [{ id: 'mech-1', converted_to_garage: 'g-1', name: '[Mechanic Name]', area: 'HSR Layout', phone: ph(91), active: true, onboarding_status: 'live', created_at: ago(5000) }, { id: 'mech-2', name: '[Mechanic Name 2]', area: 'Whitefield', phone: ph(92), active: true, onboarding_status: 'live', payout_rate: 40, created_at: ago(4000) }],
  coupons: [], home_images: [], issues: [{ id: 'iss-1', kind: 'issue', status: 'open', title: '[Issue title]', created_at: ago(120), lead_id: 'lead-2' }], service_pincodes: [{ pin: '560038', name: 'Indiranagar', active: true }],
  waitlist: [], invoices: [doneInvoice('lead-23', 'MP-2611-0023'), doneInvoice('lead-22', 'MP-2611-0022', { id: 'inv-void-22', voided_at: ago(100) })], invoice_numbers: [{ lead_id: 'lead-23', number: 'MP-2611-0023' }], invoice_items: [],
  ledger_entries: [{ id: 'le-1', lead_id: 'lead-5', kind: 'payment', amount: 49, created_at: ago(100), by: 'customer', note: null }, { id: 'le-2', lead_id: 'lead-5', kind: 'payment', amount: 800, created_at: ago(50), by: 'mechanic', note: null }],
  messages: [], audit_log: [], email_log: [],
};
adminTables.dense = { leads: adminLeads.concat(bulkLeads), customers: adminTables.customers.concat(bulkCustomers), bikes: adminTables.bikes.concat(bulkBikes) };   // used by the 'dense' scenario in the stub
const adminRpc = {
  crm_import_leads_csv: (a) => ({ added: ((a && a.p_rows) || []).length, skipped: 0 }),
  crm_duplicate_customers: crewHandlers.crm_duplicate_customers, crm_customer_summary: crewHandlers.crm_customer_summary,
  crm_lead: crewHandlers.crm_lead, crm_dispatch_list: crewHandlers.crm_dispatch_list, crm_service_watch: crewHandlers.crm_service_watch, crm_cancellations_list: crewHandlers.crm_cancellations_list, crm_tech_seen: crewHandlers.crm_tech_seen, crm_open_issues: crewHandlers.crm_open_issues, crm_mechanic_picker: crewHandlers.crm_mechanic_picker,
  crm_targets_progress: crewHandlers.crm_targets_progress, crm_targets_set: crewHandlers.crm_targets_set, crm_paid_badges: crewHandlers.crm_paid_badges, crm_confirmation: crewHandlers.crm_confirmation, crm_notifications: crewHandlers.crm_notifications, crm_quote_get: crewHandlers.crm_quote_get, crm_booking_updates: crewHandlers.crm_booking_updates, crm_tech_location: crewHandlers.crm_tech_location,
};


// Partner garage app (garage-desk): placeholders only. No customer phone, address or email appears in any of these rows.
const gAccess = [{ id: 'acc-1', garage_id: 'g-1', garage: '[Garage Name]', label: 'Owner', active: true, revoked_at: null, locked_until: null, last_login_at: ago(120), created_at: ago(9000) }];
const gAssign = [{ id: 'as-1', lead_id: 'lead-6', booking_id: 'MP-2611-0006', garage_id: 'g-1', garage: '[Garage Name]', status: 'ready', eta: ahead(300), notes: '[Work needed]', assigned_at: ago(600), progress: [{ event: 'ready', at: ago(30), photos: [], note: null }], settlement: null }];
const gEstimates = [{ id: 'es-1', assignment_id: 'as-1', lead_id: 'lead-6', booking_id: 'MP-2611-0006', garage: '[Garage Name]', status: 'submitted', lines: [{ kind: 'parts', name: '[Part]', amount: 800 }, { kind: 'labour', name: '[Labour]', amount: 400 }], notes: null, hours: 6, return_day: null, subtotal: 1200, gst: 216, submitted_at: ago(40), reviewed_at: null, review_note: null, converted_quote_id: null }];
Object.assign(crewHandlers, {
  crm_garage_access_list: () => gAccess, crm_garage_assignments_list: (a) => (a.p_lead ? gAssign.filter((x) => x.lead_id === a.p_lead) : gAssign), crm_garage_estimates_inbox: (a) => gEstimates.filter((e) => !a.p_status || e.status === a.p_status),
});
// Admin Partners > Garages (placeholders only): two garages, one with its own split, one job done at a garage, so the list shows its figures.
const aGarageRows = [{ id: 'g-1', code: 'G-0001', name: '[Garage Name One]', owner_name: '[Owner Name]', mobile: ph(81), pincode: '560102', address: '[Address]', status: 'live', tier: 'bronze', payout_rate: 75 }, { id: 'g-2', code: 'G-0002', name: '[Garage Name Two]', owner_name: '[Owner Name]', mobile: ph(82), pincode: '560103', address: '[Address]', status: 'live', tier: 'bronze', payout_rate: null }];
Object.assign(adminRpc, { admin_garage_list: () => aGarageRows, admin_garage_deleted_list: () => [], admin_garage_partners: () => aGarageRows, admin_garage_job_map: () => [{ lead_id: 'lead-21', garage_id: 'g-1', garage: '[Garage Name One]' }], admin_garage_rate_set: (a) => { const g = aGarageRows.find((x) => x.id === a.p_id); if (g) g.payout_rate = a.p_rate; return null; } });

Object.assign(adminRpc, { crm_garage_picker: () => [{ id: 'g-1', name: '[Garage Name]', code: 'G-0001', pincode: '560102', status: 'live' }], crm_garage_access_list: crewHandlers.crm_garage_access_list, crm_garage_assignments_list: crewHandlers.crm_garage_assignments_list, crm_garage_estimates_inbox: crewHandlers.crm_garage_estimates_inbox });

// Crew screens that read their own list RPCs (Inbox, Web leads, RSA, Tickets, Visits, Garages, Garage app, Mechanics, Knowledge, Follow-ups). Placeholders only.
const waRow = (i, o = {}) => ({ phone: ph(i), name: '[Customer Name ' + i + ']', last_message_at: ago(5 + i * 50), last_preview: '[Message preview ' + i + ']', unread: 0, status: 'open', paid: false, booking_id: null, assigned_name: 'Care Buddy Demo', waiting: false, window_open: true, ...o });
const hubs = [{ id: 1, name: '[Hub 1]', direction: 'East', ring: 'Inner', live: 1, garages: 2 }, { id: 2, name: '[Hub 2]', direction: 'South', ring: 'Inner', live: 0, garages: 1 }, { id: 3, name: '[Hub 3]', direction: 'North', ring: 'Outer', live: 0, garages: 0 }];
const gList = [
  { id: 'g-1', name: '[Garage Name 1]', code: 'G-0001', mobile: ph(21), pincode: '560102', owner_name: '[Host Name 1]', hub: '[Hub 1]', status: 'live', open_now: true, score: 86, tier: 'silver', next_visit: null, mechanics: 3 },
  { id: 'g-2', name: '[Garage Name 2]', code: 'G-0002', mobile: ph(22), pincode: '560034', owner_name: '[Host Name 2]', hub: '[Hub 2]', status: 'pilot', open_now: true, score: 74, tier: null, next_visit: ahead(1500), mechanics: 2 },
  { id: 'g-3', name: '[Garage Name 3]', code: 'G-0003', mobile: ph(23), pincode: '560103', owner_name: '[Host Name 3]', hub: '[Hub 1]', status: 'applied', open_now: false, score: null, tier: null, next_visit: ahead(3000), mechanics: 0 },
];
const mechs = [
  { id: 'm-1', name: '[Mechanic Name 1]', phone: ph(31), area: 'Indiranagar', status: 'live', skills: ['two-wheeler', 'scooter'], pincodes: ['560038', '560008'], garage: '[Garage Name 1]', docs_done: 5 },
  { id: 'm-2', name: '[Mechanic Name 2]', phone: ph(32), area: 'HSR Layout', status: 'trained', skills: ['electric', 'battery'], pincodes: ['560102'], garage: null, docs_done: 4 },
  { id: 'm-3', name: '[Mechanic Name 3]', phone: ph(33), area: 'Whitefield', status: 'applied', skills: [], pincodes: [], garage: null, docs_done: 1 },
];
Object.assign(crewHandlers, {
  crm_wa_inbox: () => ({ rows: [waRow(1, { unread: 2, waiting: true, assigned_name: null }), waRow(2, { booking_id: 'MP-2611-0002', paid: true }), waRow(3, { window_open: false }), waRow(4, { status: 'closed' })], counts: { unread: 1, waiting: 1, mine: 3, all: 4 } }),
  crm_web_leads: () => [
    { id: 'lead-1', booking_id: 'MP-2611-0001', name: '[Customer Name 1]', phone: ph(1), service: 'Basic service', area: 'Indiranagar', status: 'new', owner: null, created_at: ago(30), vehicle: 'bike' },
    { id: 'lead-2', booking_id: null, name: '[Customer Name 2]', phone: ph(2), service: 'Brake check', area: 'HSR Layout', status: 'contacted', owner: 'Care Buddy Demo', created_at: ago(200), vehicle: 'bike' },
    { id: 'lead-3', booking_id: 'MP-2611-0003', name: '[Customer Name 3]', phone: ph(3), service: 'Car AC check', area: 'Whitefield', status: 'quoted', owner: 'Care Buddy Demo', created_at: ago(700), vehicle: 'car' }],
  crm_rsa_list: () => [
    { id: 'rsa-1', code: 'RSA-0001', customer_name: '[Customer Name 1]', problem: 'puncture', brand: '[Brand]', model: '[Model]', status: 'new', priority: 'high', injured: false, rider_safe: true, eta_minutes: null, mechanic: null, address: '[Landmark], Indiranagar', created_at: ago(8) },
    { id: 'rsa-2', code: 'RSA-0002', customer_name: '[Customer Name 2]', problem: 'battery', brand: null, model: null, status: 'dispatched', priority: 'normal', injured: false, rider_safe: true, eta_minutes: 25, mechanic: '[Mechanic Name 1]', address: null, created_at: ago(40) },
    { id: 'rsa-3', code: 'RSA-0003', customer_name: '[Customer Name 3]', problem: 'accident', brand: '[Brand]', model: '[Model]', status: 'guiding', priority: 'critical', injured: true, rider_safe: false, eta_minutes: 15, mechanic: null, address: '[Landmark], Hebbal', created_at: ago(3) }],
  crm_tickets_list: () => [
    { id: 't-1', code: 'TK-0001', title: '[Ticket title 1]', category: 'booking_issue', status: 'open', priority: 'high', legal: false, owner: 'Care Buddy Demo', created_at: ago(90), lead: '[Customer Name 1]', garage: null },
    { id: 't-2', code: 'TK-0002', title: '[Ticket title 2]', category: 'garage_issue', status: 'in_progress', priority: 'normal', legal: false, owner: null, created_at: ago(600), lead: null, garage: '[Garage Name 1]' },
    { id: 't-3', code: 'TK-0003', title: '[Ticket title 3]', category: 'legal_accident', status: 'waiting', priority: 'critical', legal: true, owner: '[Staff Name]', created_at: ago(1500), lead: null, garage: null }],
  crm_visits_list: () => [
    { id: 'v-1', scheduled_at: ahead(1200), garage: '[Garage Name 3]', garage_code: 'G-0003', mobile: ph(23), kind: 'onboarding', inspector: '[Staff Name]', inspector_id: 'me-1', status: 'scheduled', score: null, notes: null },
    { id: 'v-2', scheduled_at: ahead(3000), garage: '[Garage Name 2]', garage_code: 'G-0002', mobile: ph(22), kind: 'inspection', inspector: null, inspector_id: null, status: 'scheduled', score: null, notes: null }],
  crm_garage_list: () => gList,
  crm_garage_hub_summary: () => hubs,
  crm_garage_load: () => [{ id: 'g-1', ops_state: 'active', dispatchable: true, full: false, capacity: 4, today: 2 }, { id: 'g-2', ops_state: 'active', dispatchable: false, full: true, capacity: 2, today: 2 }],
  crm_garage_requests_list: () => [
    { id: 'rq-1', type: 'hours', status: 'pending', garage: '[Garage Name 1]', ref: null, reason: '[Reason]', details: { open_days: 'Mon-Sat', open_time: '10:00', close_time: '18:00' }, created_at: ago(120) },
    { id: 'rq-2', type: 'cancel', status: 'approved', garage: '[Garage Name 2]', ref: 'MP-2611-0006', reason: '[Reason]', details: null, created_at: ago(2000) }],
  crm_announcement_list: () => [{ id: 'an-1', title: '[Announcement title]', kind: 'info', body: '[Announcement text]', active: true, read: 1, created_at: ago(1000) }],
  crm_mechanic_list: () => mechs,
  crm_mechanic_performance: () => [{ id: 'm-1', assigned: 12, completion_pct: 92, avg_hours: 2.4, rating: 4.6, rated: 8 }, { id: 'm-2', assigned: 4, completion_pct: 75, avg_hours: 3.1, rating: null, rated: 0 }],
  crm_playbooks_list: () => [
    { id: 'pb-1', title: '[Playbook title 1]', symptom: '[Symptom]', status: 'published', version: 2, reviewed_by: '[Staff Name]', safety_critical: false, open_flags: 0 },
    { id: 'pb-2', title: '[Playbook title 2]', symptom: '[Symptom]', status: 'draft', version: 1, reviewed_by: null, safety_critical: true, open_flags: 1 }],
  crm_redo_list: () => [{ id: 'rd-1', lead_id: 'lead-1', status: 'open', name: '[Customer Name 1]', phone: ph(1), ref: 'MP-2611-0001', area: 'Indiranagar', reason: '[Reason]', decision_note: null, created_at: ago(300) }],
  crm_shield_list: () => [{ id: 'sh-1', lead_id: 'lead-2', status: 'open', name: '[Customer Name 2]', phone: ph(2), ref: 'MP-2611-0002', area: 'HSR Layout', description: '[Damage description]', amount: 1200, recover_from: null, decision_note: null, created_at: ago(500) }],
  crm_shield_month: () => ({ cap: 20000, used: 4500 }),
});

// ---- Click-through harness additions (personas, extra leads, write results, Edge Function replies). Placeholders only. ----
const PERSONA = (o) => ({ ...crewMe, ...o });
const personas = {
  owner: crewMe,
  agent: PERSONA({ name: '[Agent Name]', role: 'sales', designation: 'sales', is_admin: false, permissions: { pages: { dashboard: 1, inbox: 1, leads: 1, tickets: 1, knowledge: 1 }, actions: { take_leads: 1, add_leads: 1, edit_leads: 1, create_bookings: 1, create_tickets: 1, send_payment_link: 1, close_chats: 1 } } }),
  techlead: PERSONA({ name: '[Technician Lead]', role: 'sales', designation: 'tech_lead', is_admin: false, permissions: { pages: { dashboard: 1, leads: 1, mechanics: 1, garages: 1 }, actions: { view_all_leads: 1, edit_leads: 1, manage_mechanics: 1, manage_technicians: 1 } } }),
};
const extraLeads = [
  lead(8, { status: 'junk', junk_reason: '[spam]', crm_owner: 'me-1' }),
  lead(9, { status: 'scheduled', booking_id: 'MP-2611-0009', confirm_fee: 49, confirm_paid_at: ago(300), mechanic_name: '[Mechanic Name]', mechanic_id: 'mech-1', mechanic_phone: ph(91), crm_first_contact_at: ago(400) }),
  lead(10, { status: 'completed', booking_id: 'MP-2611-0010', confirm_fee: 49, confirm_paid_at: ago(900), mechanic_name: '[Mechanic Name]', mechanic_id: 'mech-1', mechanic_phone: ph(91), crm_first_contact_at: ago(1000) }),
  lead(15, { status: 'new', crm_owner: null, owner_name: null }),
];
const ok = (v) => () => v;
const bookingCatalog = { tiers: { mid: {}, big: {} }, services: [{ id: 'svc-1', name: 'Basic service', price: 499, vehicle: 'bike', kind: 'service' }], addons: [], coupons: [], areas: [{ pin: '560038', name: 'Indiranagar' }], mechanics: [] };

const writeResults = {
  crm_claim: ok(null), crm_assign: ok(null), crm_log: ok(null), crm_set_outcome: ok(null), crm_mark_done: ok(null), confirm_booking: ok('MP-2611-0099'), mark_lead_junk: ok(null), restore_lead_junk: ok('contacted'), set_lead_vehicle: (a) => a.p_vehicle,
  crm_confirm_booking: ok({ ok: true, already: false, mechanic_name: '[Mechanic Name]' }), crm_assign_technician: ok({ ok: true, changed: true, mechanic_name: '[Mechanic Name]' }),
  crm_add_lead: ok({ id: 'lead-1', duplicate: false }), crm_import_leads: ok({ created: 1, duplicates: 0, invalid: 0 }), crm_handover_code: ok({ code: '123456' }), crm_tech_link: ok('https://example.invalid/job/abc'), crm_door_code: ok('123456'),
  crm_visit_mark: ok({ ok: true }), crm_job_check: ok({ results: {}, complete: false }), crm_issue_resolve: ok(null), crm_quote_save: ok({ ok: true }), crm_quote_phone_approve: ok({ ok: true }),
  crm_create_booking: ok({ id: 'lead-1' }), crm_update_booking: ok({ ok: true }), crm_booking_catalog: ok(bookingCatalog), crm_garage_picker: ok([{ id: 'g-1', name: '[Garage Name]', area: 'HSR Layout' }]), crm_log_export: ok([]), crm_set_user_active: ok(null), crm_set_permissions: ok(null), crm_reset_permissions: ok(null), crm_set_targets: ok(null),
  crm_mechanic_save: ok({ id: 'mech-1' }), crm_mechanic_set_status: ok(null), crm_garage_save: ok({ id: 'g-1' }), crm_garage_set_status: ok(null), crm_garage_set_availability: ok(null), crm_garage_ops_set: ok(null), crm_garage_bank_set: ok(null), crm_garage_import: ok({ created: 0 }),
  crm_garage_access_create: ok({ access_id: 'acc-2', garage: '[Garage Name]', link: 'https://example.invalid/garage/?g=PLACEHOLDER' }), crm_garage_link_new: ok({ link: 'https://example.invalid/garage/?g=PLACEHOLDER' }), crm_garage_pin_reset: ok({ ok: true }), crm_garage_revoke: ok({ ok: true, active: false }), crm_garage_enable: ok({ ok: true, active: true }),
  crm_garage_assign: ok({ assignment_id: 'as-2', status: 'sent', garage: '[Garage Name]' }), crm_garage_estimate_review: ok({ ok: true, status: 'converted', quote: { version: 1 } }), crm_garage_settlement_set: ok({ ok: true }),
  crm_rsa_create: ok({ id: 'rsa-1' }), crm_rsa_update: ok(null), crm_ticket_create: ok({ id: 't-1', code: 'T-0001', legal: false }), crm_ticket_set: ok(null), crm_ticket_note: ok(null), crm_visit_schedule: ok(null), crm_visit_update: ok(null), crm_visit_complete: ok(null),
  crm_playbook_save: ok({ id: 'p-1' }), crm_playbook_publish: ok(null), crm_playbook_flag: ok(null), crm_fitment_save: ok(null), crm_sop_save: ok(null), crm_delete_leads: ok(null), crm_assign_many: ok(null), crm_bulk_assign: ok({ done: 3, skipped: 0 }), crm_bulk_status: ok({ done: 3, skipped: 0 }), crm_bulk_snooze: ok({ done: 3, skipped: 0 }), crm_roster_set: ok(null), crm_automation_set: ok(null),
};
const KYC_LIST = [
  { kind: 'garage', id: '11111111-1111-4111-8111-111111111111', name: '[Garage Name]', phone: '[Phone]', status: 'applied', decision: 'pending', submitted: true, submitted_at: '2027-01-12T09:00:00Z', docs: 11 },
  { kind: 'mechanic', id: '22222222-2222-4222-8222-222222222222', name: '[Mechanic Name]', phone: '[Phone]', status: 'visited', decision: 'pending', submitted: false, submitted_at: null, docs: 2 },
  { kind: 'mechanic', id: '33333333-3333-4333-8333-333333333333', name: '[Mechanic Name 2]', phone: '[Phone]', status: 'kyc_done', decision: 'approved', submitted: true, submitted_at: '2027-01-10T09:00:00Z', docs: 5 },
  { kind: 'garage', id: '44444444-4444-4444-8444-444444444444', name: '[Garage Name 2]', phone: '[Phone]', status: 'applied', decision: 'rejected', submitted: true, submitted_at: '2027-01-09T09:00:00Z', docs: 4 },
];
const kycDoc = (n, t, status, why) => ({ id: 'd-' + n, doc_type: t, status, uploaded_at: '2027-01-12T09:00:00Z', reject_reason: why || null });
const KYC_DETAIL = { kind: 'garage', id: KYC_LIST[0].id, name: '[Garage Name]', owner_name: '[Host Name]', phone: '[Phone]', status: 'applied', decision: 'pending', decision_reason: null, submitted_at: '2027-01-12T09:00:00Z',
  docs: [kycDoc(1, 'aadhaar_front', 'accepted'), kycDoc(2, 'aadhaar_back', 'accepted'), kycDoc(3, 'pan', 'rejected', 'The photo is blurred. Upload it again.'), kycDoc(4, 'garage_photo', 'pending'), kycDoc(5, 'garage_photo', 'accepted'), kycDoc(6, 'garage_photo', 'accepted'), kycDoc(7, 'mechanic_photo', 'pending'), kycDoc(8, 'signed_agreement', 'pending')] };
adminRpc.kyc_review_list = () => KYC_LIST;
adminRpc.kyc_review_detail = (a) => ({ ...KYC_DETAIL, kind: a.p_kind || 'garage', id: a.p_id || KYC_DETAIL.id });
const functionReply = (fn, body) => {
  if (fn === 'kyc-admin' && body && body.action === 'link') return { ok: true, url: 'https://example.invalid/onboard/?t=PLACEHOLDER', message: 'Hi', wa: 'https://wa.me/910000000000?text=Hi' };
  if (fn === 'kyc-admin' && body && body.action === 'view') return { ok: true, url: 'https://example.invalid/doc', expires_in: 60 };
  if (fn === 'desk-chat-sync') return { ok: false };
  if (fn === 'desk-payment-link' || fn === 'payment-link') return { ok: true, url: 'https://example.invalid/pay/abc', amount: 49, suggested: 49, whatsapp_sent: false, whatsapp_note: 'not_connected', whatsapp_text: 'Hi, pay here https://example.invalid/pay/abc', has_email: true, review: false, nudge_minutes: 15 };
  if (fn === 'booking-notify') return { ok: true, result: 'sent', version: 2, changed: true };
  if (fn === 'desk-reply' || fn === 'desk-template') return { ok: true };
  if (fn === 'confirm-booking') return { ok: true };
  return { ok: true };
};

export const fixtures = { personas, extraLeads, writeResults, functionReply,  crewHandlers, adminTables, adminRpc, crewMe };
