// admin/nav.js — how the admin pages are grouped (no DOM, no Supabase), so it can be tested in Node.
// Five sections instead of fifteen tabs: the daily work comes first and the rarely used pages sit under More.
export const GROUPS = [
  { id: 'today', label: 'Today', tabs: [['dash', 'Dashboard'], ['watch', 'Service Watch']] },
  // Enquiries are leads that are not yet a booking; Bookings holds confirmed and scheduled ones (the client's design, 2026-11-30).
  { id: 'enquiries', label: 'Enquiries', tabs: [['enquiries', 'Enquiries'], ['webleads', 'Web leads'], ['whatsapp', 'WhatsApp'], ['callnow', 'Call now'], ['followups', 'Follow-ups'], ['playbooks', 'Playbooks']] },
  { id: 'bookings', label: 'Bookings', tabs: [['board', 'Today board'], ['dispatch', 'Dispatch'], ['leads', 'Bookings'], ['customers', 'Customers'], ['custbook', 'Customer bookings'], ['issues', 'Issues'], ['cancellations', 'Cancellations']] },
  { id: 'money', label: 'Money', tabs: [['sales', 'Sales and collections'], ['mechledger', 'Mechanic ledgers'], ['invoices', 'Invoices'], ['conversion', 'Conversion'], ['reports', 'Reports'], ['coupons', 'Coupons'], ['prices', 'Prices']] },
  { id: 'team', label: 'Partners', tabs: [['mechanics', 'Mechanics'], ['garages', 'Garages'], ['garageapp', 'Garage app'], ['kyc', 'Partner KYC'], ['pins', 'PIN codes'], ['rsa', 'RSA cases'], ['tickets', 'Tickets'], ['visits', 'Garage visits']] },
  { id: 'more', label: 'Settings', tabs: [['offers', 'Offers'], ['waitlist', 'Waitlist'], ['homeimgs', 'Home images'], ['settings', 'Settings'], ['activity', 'Activity'], ['knowledge', 'Knowledge'], ['team', 'Team']] },
];
export const ALL_TABS = GROUPS.flatMap((g) => g.tabs.map((t) => t[0]));
export const groupOf = (tab) => (GROUPS.find((g) => g.tabs.some((t) => t[0] === tab)) || GROUPS[0]).id;
export const tabsOf = (group) => (GROUPS.find((g) => g.id === group) || GROUPS[0]).tabs;
export const firstTab = (group) => (GROUPS.find((g) => g.id === group) || GROUPS[0]).tabs[0][0];

// Small numbers on a section when something needs the client: new bookings, open issues, and payments being waited on.
export function navBadges({ leads = [], issues = [] } = {}) {
  const n = (rows, f) => rows.filter(f).length;
  return { today: 0, enquiries: n(leads, (l) => l.status === 'new'), bookings: n(issues, (i) => i.status !== 'resolved'), money: n(leads, (l) => l.status === 'payment_sent'), team: 0, more: 0 };
}
