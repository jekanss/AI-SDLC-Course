// Sample data shared by the three mockups, so their figures match.
// "Today" is Thursday 26 November 2026. The figures add up the way spec.md says:
// open deals 44 = 14 + 12 + 10 + 8, worth $2,033,500 with $835,325 expected;
// 30 won ($1,086,200) and 15 lost ($389,000) over the last 12 months.

window.MOCK = (() => {
  const stages = {
    new:         { name: 'New',         color: '#118AB2', tint: '#D6ECF4', text: '#0B6E8F', prob: 10 },
    qualified:   { name: 'Qualified',   color: '#FFC145', tint: '#FFF1D1', text: '#8A5A00', prob: 25 },
    proposal:    { name: 'Proposal',    color: '#F78C6B', tint: '#FDE3DA', text: '#A33F22', prob: 50 },
    negotiation: { name: 'Negotiation', color: '#073B4C', tint: '#073B4C', text: '#FFFFFF', prob: 75 },
    won:         { name: 'Won',         color: '#06D6A0', tint: '#D7F8EF', text: '#05785A', prob: 100 },
    lost:        { name: 'Lost',        color: '#9AAEB4', tint: '#E6EDEF', text: '#4A6670', prob: 0 },
  };
  const order = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  const openOrder = ['new', 'qualified', 'proposal', 'negotiation'];

  // Column totals (all deals, not only the cards drawn on screen).
  const totals = {
    new:         { count: 14, value: 412000,  expected: 41200 },
    qualified:   { count: 12, value: 538500,  expected: 134625 },
    proposal:    { count: 10, value: 611000,  expected: 305500 },
    negotiation: { count: 8,  value: 472000,  expected: 354000 },
    won:         { count: 30, value: 1086200, expected: 1086200 },
    lost:        { count: 15, value: 389000,  expected: 0 },
  };
  const open = { count: 44, value: 2033500, expected: 835325 };

  const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const monthsLong = ['December 2025', 'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026',
    'June 2026', 'July 2026', 'August 2026', 'September 2026', 'October 2026', 'November 2026'];
  const revenueWon = [48500, 62000, 41200, 87400, 73900, 96300, 81000, 112600, 94800, 128400, 141700, 118400];
  const dealsWon = [2, 2, 1, 3, 2, 3, 2, 3, 3, 3, 3, 3];
  const dealsLost = [1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1];

  // Deals created in the last 12 months reaching each stage (decision 8).
  const funnel = [
    { stage: 'new',         value: 3508700, count: 89 },
    { stage: 'qualified',   value: 3035700, count: 72 },
    { stage: 'proposal',    value: 2400200, count: 56 },
    { stage: 'negotiation', value: 1647200, count: 41 },
    { stage: 'won',         value: 1086200, count: 30 },
  ];

  const tiles = [
    { label: 'Open pipeline',    short: '$2.0M', full: '$2,033,500', note: '44 open deals' },
    { label: 'Expected revenue', short: '$835K', full: '$835,325',   note: 'Weighted by probability' },
    { label: 'Won this month',   short: '$118K', full: '$118,400',   note: '3 deals · down 16% on October', trend: 'down' },
    { label: 'Won in 12 months', short: '$1.1M', full: '$1,086,200', note: 'Win rate 67%' },
  ];

  const followUps = {
    overdue: [
      { type: 'call',  text: 'Confirm pallet volumes for the Q1 contract', record: 'Daniel Brennan', sub: 'Halvorsen Freight', date: 'Nov 19', rel: '7 days overdue' },
      { type: 'email', text: 'Send the revised SLA wording', record: 'Priya Natarajan', sub: 'Corvid Health', date: 'Nov 23', rel: '3 days overdue' },
      { type: 'note',  text: 'Check whether procurement has signed off', record: 'Claims portal build', sub: 'Deal', date: 'Nov 24', rel: '2 days overdue' },
      { type: 'call',  text: 'Follow up on the pilot feedback', record: 'Marta Okonkwo', sub: 'Tidewell Logistics', date: 'Nov 25', rel: 'Yesterday' },
    ],
    upcoming: [
      { type: 'email', text: 'Send the updated quote', record: 'POS upgrade, 40 stores', sub: 'Deal', date: 'Nov 26', rel: 'Today' },
      { type: 'call',  text: 'Intro call with their CFO', record: 'Tomás Herrera', sub: 'Vellmar Precision', date: 'Nov 27', rel: 'Tomorrow' },
      { type: 'note',  text: 'Prepare the demo environment', record: 'Clinic scheduling suite', sub: 'Deal', date: 'Nov 30', rel: 'Monday' },
      { type: 'call',  text: 'Renewal check-in', record: 'Grace Whitfield', sub: 'Brightwater Clinics', date: 'Dec 2', rel: 'Wednesday' },
    ],
  };

  const recent = [
    { type: 'stage', from: 'proposal', to: 'negotiation', record: 'POS upgrade, 40 stores', when: '2 hours ago' },
    { type: 'call',  text: 'Went through the rollout plan. They want a pilot at two clinics first.', record: 'Priya Natarajan', when: '3 hours ago' },
    { type: 'stage', from: 'negotiation', to: 'won', record: 'Robotic cell retrofit', when: 'Yesterday' },
    { type: 'email', text: 'Sent the revised freight rates for January.', record: 'Daniel Brennan', when: 'Yesterday' },
    { type: 'note',  text: 'Budget approved for 2027. Decision expected mid-December.', record: 'Clinic scheduling suite', when: '2 days ago' },
    { type: 'call',  text: 'Asked for references from two other plants.', record: 'Hannah Kowalski', when: '3 days ago' },
    { type: 'stage', from: 'qualified', to: 'lost', record: 'Supplier portal', when: '4 days ago' },
    { type: 'email', text: 'Shared the answers to their security questionnaire.', record: 'Samuel Adeyemi', when: '5 days ago' },
    { type: 'stage', from: 'new', to: 'qualified', record: 'Cold-chain monitoring', when: '6 days ago' },
    { type: 'note',  text: 'Met at the logistics expo. Interested in route planning.', record: 'Jonas Lindqvist', when: 'Nov 19' },
  ];

  // The cards drawn on the board. Each column scrolls, so only the top ones show.
  const board = {
    new: [
      { name: 'Payroll module', org: 'Granite Peak Insurance', value: 18000, date: 'Oct 30', who: 'RS', late: true },
      { name: 'Field service app', org: 'Copperline Manufacturing', value: 46500, date: 'Jan 15, 2027', who: 'HK' },
      { name: 'Data warehouse migration', org: 'Solent Data Systems', value: 72000, date: 'Feb 10, 2027', who: 'JL' },
      { name: 'Lab inventory system', org: 'Mosswood Labs', value: 24800, date: 'Jan 28, 2027', who: 'FH' },
      { name: 'Compliance training licences', org: 'Pemberton & Hale', value: 9600, date: 'Dec 18', who: 'OG' },
      { name: 'Store analytics trial', org: 'Larkspur Outfitters', value: 12000, date: 'Mar 3, 2027', who: 'LF' },
      { name: 'Quality audit tooling', org: 'Ironbridge Components', value: 21500, date: 'Feb 2, 2027', who: 'MZ' },
    ],
    qualified: [
      { name: 'Loyalty app relaunch', org: 'Fernhollow Retail', value: 58000, date: 'Nov 3', who: 'AR', late: true },
      { name: 'Cold-chain monitoring', org: 'Saltmarsh Foods', value: 83000, date: 'Jan 20, 2027', who: 'MZ' },
      { name: 'Analytics seats expansion', org: 'Bluefin Analytics', value: 31500, date: 'Dec 12', who: 'SA' },
      { name: 'Parts catalogue sync', org: 'Ironbridge Components', value: 64000, date: 'Feb 4, 2027', who: 'JL' },
      { name: 'Fleet telematics rollout', org: 'Kestrel Bay Logistics', value: 97000, date: 'Mar 15, 2027', who: 'DB' },
      { name: 'Patient portal refresh', org: 'Marrowfield Health', value: 44000, date: 'Jan 8, 2027', who: 'FH' },
    ],
    proposal: [
      { name: 'Warehouse sensor pilot', org: 'Tidewell Logistics', value: 42000, date: 'Nov 20', who: 'MO', late: true },
      { name: 'Clinic scheduling suite', org: 'Brightwater Clinics', value: 128000, date: 'Dec 15', who: 'GW' },
      { name: 'ERP integration, phase 2', org: 'Vellmar Precision', value: 86500, date: 'Jan 9, 2027', who: 'TH' },
      { name: 'Annual support renewal', org: 'Quillfeather Software', value: 22000, date: 'Dec 31', who: 'OG' },
      { name: 'Claims workflow audit', org: 'Granite Peak Insurance', value: 35000, date: 'Jan 22, 2027', who: 'RS' },
      { name: 'Route planning add-on', org: 'Kestrel Bay Logistics', value: 27500, date: 'Feb 12, 2027', who: 'JL' },
    ],
    negotiation: [
      { name: 'Claims portal build', org: 'Corvid Health', value: 112000, date: 'Nov 14', who: 'PN', late: true },
      { name: 'POS upgrade, 40 stores', org: 'Larkspur Outfitters', value: 94000, date: 'Dec 10', who: 'LF' },
      { name: 'Q1 freight contract', org: 'Halvorsen Freight', value: 68000, date: 'Dec 20', who: 'DB' },
      { name: 'Robot arm service plan', org: 'Arclight Robotics', value: 51000, date: 'Dec 5', who: 'JA' },
      { name: 'Data residency upgrade', org: 'Solent Data Systems', value: 39500, date: 'Jan 12, 2027', who: 'HK' },
    ],
    won: [
      { name: 'Robotic cell retrofit', org: 'Arclight Robotics', value: 64000, date: 'Nov 25', who: 'JA' },
      { name: 'Dispatch scheduling', org: 'Kestrel Bay Logistics', value: 38400, date: 'Nov 18', who: 'DB' },
      { name: 'Patient intake forms', org: 'Brightwater Clinics', value: 16000, date: 'Nov 9', who: 'GW' },
      { name: 'Inventory sync', org: 'Saltmarsh Foods', value: 52500, date: 'Oct 28', who: 'MZ' },
      { name: 'Treasury reporting', org: 'Pemberton & Hale', value: 47000, date: 'Oct 21', who: 'OG' },
    ],
    lost: [
      { name: 'Supplier portal', org: 'Ironbridge Components', value: 41000, date: 'Nov 22', who: 'JL' },
      { name: 'Kiosk refresh', org: 'Fernhollow Retail', value: 19500, date: 'Nov 2', who: 'AR' },
      { name: 'Risk dashboard', org: 'Pemberton & Hale', value: 36000, date: 'Oct 14', who: 'OG' },
      { name: 'Shift planning tool', org: 'Copperline Manufacturing', value: 28000, date: 'Sep 30', who: 'HK' },
    ],
  };

  const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const shortUsd = (n) => n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'K' : usd(n);

  // Icons drawn from lucide (ISC licence), the set the app will use through lucide-react.
  const paths = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    pipeline: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    collapse: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
    expand: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    move: '<path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="M12 2v20"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    trendDown: '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    percent: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  };
  const icon = (name, size = 18, stroke = 2) =>
    `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;

  // The wordmark's small Sea Green mark: a rounded square holding a tick.
  const mark = (size = 26) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 26 26" aria-hidden="true"><rect width="26" height="26" rx="8" fill="#06D6A0"/><path d="M7.5 13.5l3.6 3.6 7.4-8" fill="none" stroke="#073B4C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const badge = (key) => {
    const s = stages[key];
    return `<span class="badge" style="background:${s.tint};color:${s.text}">${s.name}</span>`;
  };

  return { stages, order, openOrder, totals, open, months, monthsLong, revenueWon, dealsWon, dealsLost,
    funnel, tiles, followUps, recent, board, usd, shortUsd, icon, mark, badge };
})();
