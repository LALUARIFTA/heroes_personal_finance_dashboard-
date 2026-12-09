export const FALLBACK_AVATAR_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <rect width="120" height="120" rx="60" fill="#064E3B"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="700" font-size="42">EV</text>
  </svg>`
);

export const FALLBACK_IMAGE_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
    <rect width="400" height="240" fill="#ECFDF5"/>
    <circle cx="200" cy="105" r="32" fill="#059669" fill-opacity="0.18"/>
    <path d="M188 105L197 114L214 96" stroke="#059669" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <text x="50%" y="165" text-anchor="middle" fill="#047857" font-family="sans-serif" font-weight="600" font-size="14">Heroes Financial Asset</text>
  </svg>`
);

export const DEFAULT_STATE = {
  theme: 'dark',
  currentPage: 'dashboard',
  sidebarCollapsed: false,
  dashboardPeriod: 'This month',
  moneyFlowAccount: 'All accounts',
  moneyFlowPeriod: 'This year',
  recentTxAccount: 'All accounts',
  drilldownFilter: null, // { type: 'month' | 'category', value: '...' }
  analyticsRange: '1Y',
  widgets: {
    kpis: true,
    moneyFlow: true,
    budget: true,
    recentTransactions: true,
    savingGoals: true
  },
  user: {
    name: 'Elena Vance',
    email: 'elena.vance@example.com',
    role: 'Principal Product Designer',
    currency: 'USD',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80',
    notifications: {
      budgetAlerts: true,
      largeTransactions: true,
      weeklyDigest: false,
      goalMilestones: true
    }
  },
  notifications: [
    { id: 'n1', title: 'Budget Alert: Food & Groceries', desc: 'You reached 84% of your monthly Food & Groceries budget.', time: '12m ago', read: false, type: 'warning' },
    { id: 'n2', title: 'Salary Payout Received', desc: '+$8,500.00 deposited to VISA **3254.', time: '2h ago', read: false, type: 'success' },
    { id: 'n3', title: 'New Goal Milestone!', desc: 'New Car savings reached 42% ($25,200 / $60,000).', time: '1d ago', read: false, type: 'info' }
  ],
  wallets: [
    { id: 'w1', name: 'Heroes Platinum Checking', method: 'VISA **3254', type: 'Checking', balance: 9450.00, limit: 15000, status: 'Active', color: 'from-[#064E3B] via-[#047857] to-[#059669]', holder: 'Elena Vance', expiry: '09/28' },
    { id: 'w2', name: 'Heroes Everyday Card', method: 'Mastercard **2154', type: 'Credit', balance: 6250.00, limit: 12000, status: 'Active', color: 'from-[#0F172A] via-[#1E293B] to-[#0D9488]', holder: 'Elena Vance', expiry: '11/27' },
    { id: 'w3', name: 'Heroes High-Yield Vault', method: 'Vault **8801', type: 'Savings', balance: 32913.00, limit: 100000, status: 'Active', color: 'from-[#B45309] via-[#D97706] to-[#F59E0B]', holder: 'Elena Vance', expiry: 'No Expiry' }
  ],
  transactions: [
    { id: 't1', date: '2026-07-25 12:30', displayDate: '25 Jul 12:30', month: 'Jul', amount: -10.00, type: 'expense', name: 'YouTube', method: 'VISA **3254', category: 'Subscription', status: 'Completed', notes: 'YouTube Premium monthly family subscription.' },
    { id: 't2', date: '2026-07-26 15:00', displayDate: '26 Jul 15:00', month: 'Jul', amount: -150.00, type: 'expense', name: 'Reserved', method: 'Mastercard **2154', category: 'Shopping', status: 'Completed', notes: 'Summer linen blazer and essentials.' },
    { id: 't3', date: '2026-07-27 09:00', displayDate: '27 Jul 9:00', month: 'Jul', amount: -80.00, type: 'expense', name: 'Yaposhka', method: 'Mastercard **2154', category: 'Cafe & Restaurants', status: 'Completed', notes: 'Team lunch & matcha lattes.' },
    { id: 't4', date: '2026-07-20 08:15', displayDate: '20 Jul 8:15', month: 'Jul', amount: 8500.00, type: 'income', name: 'Stripe Payout', method: 'VISA **3254', category: 'Salary & Income', status: 'Completed', notes: 'Monthly design retainer & consulting payout.' },
    { id: 't5', date: '2026-07-18 18:45', displayDate: '18 Jul 18:45', month: 'Jul', amount: -245.50, type: 'expense', name: 'Whole Foods', method: 'Mastercard **2154', category: 'Food & Groceries', status: 'Completed', notes: 'Weekly organic groceries and fresh produce.' },
    { id: 't6', date: '2026-07-15 11:20', displayDate: '15 Jul 11:20', month: 'Jul', amount: -1200.00, type: 'expense', name: 'Vanguard ETF', method: 'VISA **3254', category: 'Investments', status: 'Completed', notes: 'Automated monthly S&P 500 index contribution.' },
    { id: 't7', date: '2026-06-28 20:10', displayDate: '28 Jun 20:10', month: 'Jun', amount: -64.00, type: 'expense', name: 'Spotify & Apple', method: 'VISA **3254', category: 'Entertainment', status: 'Completed', notes: 'Streaming bundle and cloud storage.' },
    { id: 't8', date: '2026-06-22 14:30', displayDate: '22 Jun 14:30', month: 'Jun', amount: -420.00, type: 'expense', name: 'Delta Airlines', method: 'Mastercard **2154', category: 'Traveling', status: 'Pending', notes: 'Round-trip regional flight booking.' },
    { id: 't9', date: '2026-05-19 10:05', displayDate: '19 May 10:05', month: 'May', amount: -185.00, type: 'expense', name: 'Equinox Spa', method: 'VISA **3254', category: 'Health & Beauty', status: 'Completed', notes: 'Monthly wellness & gym membership.' },
    { id: 't10', date: '2026-04-14 16:40', displayDate: '14 Apr 16:40', month: 'Apr', amount: 2400.00, type: 'income', name: 'Figma Royalties', method: 'VISA **3254', category: 'Salary & Income', status: 'Completed', notes: 'UI Kit marketplace quarterly payout.' },
    { id: 't11', date: '2026-03-11 13:15', displayDate: '11 Mar 13:15', month: 'Mar', amount: -320.00, type: 'expense', name: 'Blue Bottle Cafe', method: 'Mastercard **2154', category: 'Cafe & Restaurants', status: 'Completed', notes: 'Client coffee meetings and catering.' },
    { id: 't12', date: '2026-02-09 09:50', displayDate: '09 Feb 9:50', month: 'Feb', amount: -540.00, type: 'expense', name: 'Trader Joes', method: 'VISA **3254', category: 'Food & Groceries', status: 'Completed', notes: 'Monthly pantry restock.' }
  ],
  budgets: [
    { id: 'b1', category: 'Cafe & Restaurants', limit: 600, spent: 400, color: '#059669' },
    { id: 'b2', category: 'Entertainment', limit: 850, spent: 620, color: '#34D399' },
    { id: 'b3', category: 'Investments', limit: 1800, spent: 1650, color: '#A7F3D0' },
    { id: 'b4', category: 'Food & Groceries', limit: 2100, spent: 1780, color: '#064E3B' },
    { id: 'b5', category: 'Health & Beauty', limit: 900, spent: 720, color: '#F59E0B' },
    { id: 'b6', category: 'Traveling', limit: 1100, spent: 780, color: '#0D9488' }
  ],
  goals: [
    { id: 'g1', name: 'MacBook Pro', target: 1650, saved: 413, deadline: '2026-10-15', category: 'Tech', image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=400&q=80' },
    { id: 'g2', name: 'New car', target: 60000, saved: 25200, deadline: '2027-06-01', category: 'Vehicle', image: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=400&q=80' },
    { id: 'g3', name: 'New house', target: 150000, saved: 4500, deadline: '2029-12-31', category: 'Real Estate', image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=400&q=80' },
    { id: 'g4', name: 'Kyoto Autumn Trip', target: 4800, saved: 2800, deadline: '2026-11-10', category: 'Travel', image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=400&q=80' }
  ],
  tickets: [
    { id: 'tk1', subject: 'Syncing international VISA card transactions', category: 'Cards & Wallets', status: 'Open', priority: 'High', created: '2026-07-24', message: 'Transactions in EUR take ~2 hours to appear in Recent Transactions.' },
    { id: 'tk2', subject: 'Export annual tax summary in CSV format', category: 'Analytics', status: 'Resolved', priority: 'Medium', created: '2026-07-15', message: 'Successfully exported 2025 summary via Analytics export tool.' },
    { id: 'tk3', subject: 'Update monthly budget rollover rule', category: 'Budgeting', status: 'Open', priority: 'Low', created: '2026-07-10', message: 'Requesting automatic rollover for unused Traveling budget.' }
  ],
  monthlySeries: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
    income: [9600, 10800, 10900, 13800, 12600, 7400, 8500],
    expense: [8400, 12700, 10000, 12600, 12100, 5600, 6222]
  }
};
