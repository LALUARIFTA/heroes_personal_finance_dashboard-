import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/inter';
import './styles/main.css';
import Chart from 'chart.js/auto';
import { DEFAULT_STATE, FALLBACK_AVATAR_SVG, FALLBACK_IMAGE_SVG } from './data/demo.js';
import { renderIcons } from './icons.js';

const STORAGE_KEY = 'heroes_finance_v1';

Chart.defaults.font.family = '"Plus Jakarta Sans Variable", system-ui, sans-serif';

/* =========================================================================
   2. GLOBAL STATE & LOCALSTORAGE PERSISTENCE
   ========================================================================= */
let state = loadState();
let chartInstances = {};

// Ephemeral table UI state per module
const tableUI = {
  dashboardTx: { search: '', sortCol: 'date', sortDir: 'desc', page: 1, perPage: 5, selected: new Set() },
  transactions: { search: '', account: 'All', type: 'All', category: 'All', status: 'All', sortCol: 'date', sortDir: 'desc', page: 1, perPage: 5, selected: new Set() },
  wallets: { search: '', type: 'All', sortCol: 'balance', sortDir: 'desc', page: 1, perPage: 5, selected: new Set() },
  goals: { search: '', category: 'All', sortCol: 'saved', sortDir: 'desc', page: 1, perPage: 5, selected: new Set() },
  budgets: { search: '', status: 'All', sortCol: 'spent', sortDir: 'desc', page: 1, perPage: 6, selected: new Set() },
  analytics: { search: '', sortCol: 'net', sortDir: 'desc', page: 1, perPage: 7 },
  tickets: { search: '', status: 'All', sortCol: 'created', sortDir: 'desc', page: 1, perPage: 5, selected: new Set() }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      user: { ...DEFAULT_STATE.user, ...(parsed.user || {}) },
      widgets: { ...DEFAULT_STATE.widgets, ...(parsed.widgets || {}) }
    };
  } catch (e) {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('localStorage save failed:', e);
  }
}

/* =========================================================================
   3. FORMATTING & UTILITY HELPERS
   ========================================================================= */
function formatCurrencyParts(value) {
  const abs = Math.abs(Number(value) || 0);
  const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const [whole, cents] = formatted.split('.');
  const sign = value < 0 ? '-' : '';
  return { sign, whole, cents };
}

function formatCurrency(value, showSign = false) {
  const num = Number(value) || 0;
  const abs = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (num < 0) return `- $${abs}`;
  return showSign && num > 0 ? `+ $${abs}` : `$${abs}`;
}

function formatCompactMoney(value) {
  const num = Number(value) || 0;
  return '$' + Math.round(num).toLocaleString('en-US');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getMerchantBadge(name) {
  const lower = (name || '').toLowerCase();
  if (lower.includes('youtube')) {
    return `<span class="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M10 15l5.19-3L10 9v6zm11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/></svg>
    </span>`;
  }
  if (lower.includes('reserved')) {
    return `<span class="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[9px] font-extrabold tracking-tighter flex items-center justify-center shrink-0">RSV</span>`;
  }
  if (lower.includes('yaposhka')) {
    return `<span class="w-7 h-7 rounded-lg bg-pink-500 text-white text-[11px] font-bold flex items-center justify-center shrink-0">Y</span>`;
  }
  if (lower.includes('stripe') || lower.includes('figma')) {
    return `<span class="w-7 h-7 rounded-lg bg-[#059669] text-white text-[11px] font-bold flex items-center justify-center shrink-0">$</span>`;
  }
  if (lower.includes('whole foods') || lower.includes('trader')) {
    return `<span class="w-7 h-7 rounded-lg bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">WF</span>`;
  }
  const initials = (name || 'TX').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="w-7 h-7 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/70 text-[#059669] dark:text-emerald-300 border border-[#D1FAE5] dark:border-emerald-800/60 text-[10px] font-bold flex items-center justify-center shrink-0">${escapeHtml(initials)}</span>`;
}

function computeKPIs() {
  const periodMult = {
    'This month': 1,
    'Last month': 0.91,
    'This quarter': 2.85,
    'This year': 6.4
  }[state.dashboardPeriod] || 1;

  const totalWalletBalance = state.wallets
    .filter(w => w.type !== 'Savings')
    .reduce((sum, w) => sum + Number(w.balance || 0), 0);

  const totalSavings = state.goals.reduce((sum, g) => sum + Number(g.saved || 0), 0);

  const txIncome = state.transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0);

  const txExpense = state.transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Math.abs(Number(t.amount || 0)), 0);

  // Anchor baseline to match screenshot proportions while staying 100% reactive to CRUD
  const income = Math.round((8500 + (txIncome - 10900)) * periodMult * 100) / 100;
  const expense = Math.round((6222 + (txExpense - 3294.5)) * periodMult * 100) / 100;

  return {
    totalBalance: Math.max(0, totalWalletBalance),
    income: Math.max(0, income),
    expense: Math.max(0, expense),
    totalSavings: Math.max(0, totalSavings)
  };
}

/* =========================================================================
   4. TOAST NOTIFICATIONS & THEME / SIDEBAR CONTROLS
   ========================================================================= */
function showToast(message, type = 'success') {
  const stack = document.getElementById('toastStack');
  const id = uid('toast');
  const palette = {
    success: 'bg-white dark:bg-[#11181C] border-emerald-200 dark:border-emerald-800/70 text-slate-800 dark:text-slate-100',
    error: 'bg-white dark:bg-[#11181C] border-rose-200 dark:border-rose-800/70 text-slate-800 dark:text-slate-100',
    info: 'bg-white dark:bg-[#11181C] border-amber-200 dark:border-amber-800/70 text-slate-800 dark:text-slate-100'
  }[type] || '';
  const iconColor = type === 'success' ? 'text-[#059669]' : type === 'error' ? 'text-rose-500' : 'text-[#F59E0B]';
  const iconName = type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : 'info';

  const el = document.createElement('div');
  el.id = id;
  el.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-lg ${palette} animate-stagger`;
  el.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 shrink-0 ${iconColor}"></i>
    <span class="text-[13px] font-medium flex-1">${escapeHtml(message)}</span>
    <button aria-label="Dismiss notification" onclick="document.getElementById('${id}')?.remove()" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
      <i data-lucide="x" class="w-3.5 h-3.5"></i>
    </button>
  `;
  stack.appendChild(el);
  renderIcons();
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function setTheme(mode) {
  state.theme = mode;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  updateThemeButtons();
  saveState();
  // Re-render charts so gridlines/text adapt cleanly
  if (['dashboard', 'transactions', 'wallet', 'goals', 'budget', 'analytics'].includes(state.currentPage)) {
    renderCurrentPage(false);
  }
}

function updateThemeButtons() {
  const lightBtn = document.getElementById('themeLightBtn');
  const darkBtn = document.getElementById('themeDarkBtn');
  if (!lightBtn || !darkBtn) return;
  if (state.theme === 'light') {
    lightBtn.className = 'w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer bg-[#059669] text-white shadow-xs';
    darkBtn.className = 'w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer text-slate-500 hover:text-slate-800';
  } else {
    lightBtn.className = 'w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer text-slate-400 hover:text-white';
    darkBtn.className = 'w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer bg-[#059669] text-white shadow-xs';
  }
}

function toggleSidebarCollapse() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  applySidebarState();
  saveState();
}

function applySidebarState() {
  const sb = document.getElementById('sidebar');
  const icon = document.getElementById('collapseChevronIcon');
  if (state.sidebarCollapsed) {
    sb.classList.add('collapsed');
    sb.style.width = '76px';
    if (icon) icon.setAttribute('data-lucide', 'chevron-right');
  } else {
    sb.classList.remove('collapsed');
    sb.style.width = '228px';
    if (icon) icon.setAttribute('data-lucide', 'chevron-left');
  }
  renderIcons();
}

function openMobileSidebar() {
  document.getElementById('sidebar').classList.remove('-translate-x-full');
  document.getElementById('mobileBackdrop').classList.remove('hidden');
}

function closeMobileSidebar() {
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('mobileBackdrop').classList.add('hidden');
}

/* =========================================================================
   5. NAVIGATION & TOPBAR SYNC
   ========================================================================= */
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'layout-grid' },
  { id: 'transactions', label: 'Transactions', icon: 'arrow-left-right' },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'goals', label: 'Goals', icon: 'target' },
  { id: 'budget', label: 'Budget', icon: 'circle-dollar-sign' },
  { id: 'analytics', label: 'Analytics', icon: 'bar-chart-3' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];

function renderSidebarNav() {
  const nav = document.getElementById('sidebarMainNav');
  nav.innerHTML = NAV_ITEMS.map(item => {
    const active = state.currentPage === item.id;
    const activeCls = active
      ? 'bg-[#059669] text-white shadow-pill-btn font-semibold'
      : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-100/60 dark:hover:bg-slate-800/70 font-medium';
    return `
      <button onclick="navigateTo('${item.id}')" title="${item.label}"
        class="sidebar-nav-btn w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-[13.5px] transition-all cursor-pointer ${activeCls}">
        <i data-lucide="${item.icon}" class="w-[18px] h-[18px] shrink-0"></i>
        <span class="sidebar-label">${item.label}</span>
      </button>
    `;
  }).join('');

  // Sync Help button active state
  const helpBtn = document.querySelector('[data-nav="help"]');
  if (helpBtn) {
    if (state.currentPage === 'help') {
      helpBtn.className = 'sidebar-nav-btn w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-[13.5px] font-semibold bg-[#059669] text-white shadow-pill-btn transition-all cursor-pointer';
    } else {
      helpBtn.className = 'sidebar-nav-btn w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-[13.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-emerald-100/60 dark:hover:bg-slate-800/70 transition-all cursor-pointer';
    }
  }
  renderIcons();
}

function syncTopbarProfile() {
  const firstName = (state.user.name || 'Elena').split(' ')[0];
  const titles = {
    dashboard: [`Welcome back, ${firstName}!`, 'Interactive demo · Sample financial data'],
    transactions: ['Transactions', 'Track, filter, and manage every incoming and outgoing payment'],
    wallet: ['Wallet & Accounts', 'Manage your cards, balances, and instant internal transfers'],
    goals: ['Saving Goals', 'Track your milestones and contribute directly toward your targets'],
    budget: ['Monthly Budget', 'Control category limits and monitor real-time spending'],
    analytics: ['Financial Analytics', 'Deep insights into cashflow trends, savings rate, and categories'],
    settings: ['Settings', 'Customize your Heroes profile, appearance, and data preferences'],
    help: ['Help & Support', 'Browse quick answers or manage sample support tickets']
  };
  const [t, sub] = titles[state.currentPage] || titles.dashboard;
  document.getElementById('headerTitle').textContent = t;
  document.getElementById('headerSubtitle').textContent = sub;

  const avatar = document.getElementById('topbarAvatar');
  avatar.src = state.user.avatar || FALLBACK_AVATAR_SVG;
  avatar.onerror = () => { avatar.src = FALLBACK_AVATAR_SVG; };
  document.getElementById('topbarName').textContent = state.user.name;
  document.getElementById('topbarEmail').textContent = state.user.email;

  // Notifications badge
  const unread = state.notifications.filter(n => !n.read).length;
  const badge = document.getElementById('notifBadge');
  badge.textContent = unread;
  badge.classList.toggle('hidden', unread === 0);
  renderNotificationsList();
}

function navigateTo(page) {
  state.currentPage = page;
  saveState();
  closeMobileSidebar();
  renderSidebarNav();
  syncTopbarProfile();
  renderCurrentPage(true);
}

function destroyAllCharts() {
  Object.values(chartInstances).forEach(ch => {
    try { ch.destroy(); } catch (_) {}
  });
  chartInstances = {};
}

function renderCurrentPage(animateCountUp = true) {
  destroyAllCharts();
  const main = document.getElementById('mainContent');
  main.scrollTop = 0;

  switch (state.currentPage) {
    case 'dashboard': renderDashboardView(main, animateCountUp); break;
    case 'transactions': renderTransactionsView(main); break;
    case 'wallet': renderWalletView(main); break;
    case 'goals': renderGoalsView(main); break;
    case 'budget': renderBudgetView(main); break;
    case 'analytics': renderAnalyticsView(main); break;
    case 'settings': renderSettingsView(main); break;
    case 'help': renderHelpView(main); break;
    default: renderDashboardView(main, animateCountUp);
  }
  renderIcons();
}

/* =========================================================================
   6. NOTIFICATIONS & GLOBAL SEARCH
   ========================================================================= */
function toggleNotifications() {
  document.getElementById('notifPopover').classList.toggle('hidden');
}

function renderNotificationsList() {
  const list = document.getElementById('notifList');
  if (!list) return;
  if (!state.notifications.length) {
    list.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">No notifications right now.</div>`;
    return;
  }
  list.innerHTML = state.notifications.map(n => `
    <div onclick="markNotificationRead('${n.id}')" class="px-4 py-3 hover:bg-[#F3FAF7] dark:hover:bg-slate-800/50 cursor-pointer flex items-start gap-3 transition-colors ${n.read ? 'opacity-65' : ''}">
      <span class="mt-1 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-slate-300 dark:bg-slate-600' : 'bg-[#059669]'}"></span>
      <div class="min-w-0 flex-1">
        <p class="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(n.title)}</p>
        <p class="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(n.desc)}</p>
        <span class="text-[10.5px] text-slate-400 mt-1 inline-block">${escapeHtml(n.time)}</span>
      </div>
    </div>
  `).join('');
}

function markNotificationRead(id) {
  const n = state.notifications.find(x => x.id === id);
  if (n) n.read = true;
  saveState();
  syncTopbarProfile();
}

function markAllNotificationsRead() {
  state.notifications.forEach(n => n.read = true);
  saveState();
  syncTopbarProfile();
  showToast('All notifications marked as read', 'info');
}

function openGlobalSearch() {
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center gap-3">
      <i data-lucide="search" class="w-5 h-5 text-[#059669]"></i>
      <input id="globalSearchInput" type="text" placeholder="Search transactions, goals, budgets, wallets..."
        oninput="runGlobalSearch(this.value)"
        class="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400" autofocus />
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer">
        <i data-lucide="x" class="w-4 h-4"></i>
      </button>
    </div>
    <div id="globalSearchResults" class="p-4 max-h-80 overflow-y-auto space-y-2">
      <p class="text-xs text-slate-400 text-center py-6">Start typing to search across your Heroes workspace...</p>
    </div>
  `);
  setTimeout(() => document.getElementById('globalSearchInput')?.focus(), 50);
}

function runGlobalSearch(q) {
  const box = document.getElementById('globalSearchResults');
  const term = (q || '').trim().toLowerCase();
  if (!term) {
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">Start typing to search across your Heroes workspace...</p>`;
    return;
  }
  const results = [];
  state.transactions.forEach(t => {
    if (t.name.toLowerCase().includes(term) || t.category.toLowerCase().includes(term) || t.method.toLowerCase().includes(term)) {
      results.push({ type: 'Transaction', title: t.name, sub: `${t.category} • ${t.displayDate}`, right: formatCurrency(t.amount), action: () => { closeModal(); openTransactionDrawer(t.id); } });
    }
  });
  state.goals.forEach(g => {
    if (g.name.toLowerCase().includes(term)) {
      results.push({ type: 'Goal', title: g.name, sub: `Target ${formatCompactMoney(g.target)}`, right: `${Math.round((g.saved/g.target)*100)}%`, action: () => { closeModal(); navigateTo('goals'); } });
    }
  });
  state.budgets.forEach(b => {
    if (b.category.toLowerCase().includes(term)) {
      results.push({ type: 'Budget', title: b.category, sub: `Limit ${formatCompactMoney(b.limit)}`, right: formatCompactMoney(b.spent), action: () => { closeModal(); navigateTo('budget'); } });
    }
  });

  if (!results.length) {
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">No matches found for "${escapeHtml(term)}".</p>`;
    return;
  }
  window._searchActions = results.map(r => r.action);
  box.innerHTML = results.slice(0, 8).map((r, i) => `
    <button onclick="window._searchActions[${i}]()" class="w-full flex items-center justify-between p-3 rounded-xl hover:bg-[#F3FAF7] dark:hover:bg-slate-800/60 transition-colors text-left cursor-pointer">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-[#059669]">${r.type}</span>
        <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(r.title)}</p>
        <p class="text-xs text-slate-400">${escapeHtml(r.sub)}</p>
      </div>
      <span class="text-sm font-bold text-slate-700 dark:text-slate-200">${escapeHtml(r.right)}</span>
    </button>
  `).join('');
}

/* =========================================================================
   7. MODAL, DRAWER & CONFIRMATION HELPERS
   ========================================================================= */
function openModal(html, maxWidth = 'max-w-lg') {
  const backdrop = document.getElementById('modalBackdrop');
  const content = document.getElementById('modalContent');
  content.className = `w-full ${maxWidth} rounded-[24px] bg-white dark:bg-[#11181C] border border-[#E4EFEA] dark:border-[#1F2D33] shadow-2xl overflow-hidden modal-panel max-h-[90vh] flex flex-col`;
  content.innerHTML = html;
  backdrop.classList.remove('hidden');
  backdrop.classList.add('flex');
  renderIcons();
}

function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  backdrop.classList.add('hidden');
  backdrop.classList.remove('flex');
}

function openDrawer(html) {
  const drawer = document.getElementById('detailDrawer');
  drawer.innerHTML = html;
  document.getElementById('drawerBackdrop').classList.remove('hidden');
  requestAnimationFrame(() => drawer.classList.remove('translate-x-full'));
  renderIcons();
}

function closeDrawer() {
  document.getElementById('detailDrawer').classList.add('translate-x-full');
  document.getElementById('drawerBackdrop').classList.add('hidden');
}

function openConfirmDialog(title, message, onConfirm, confirmLabel = 'Delete', danger = true) {
  window._pendingConfirm = onConfirm;
  openModal(`
    <div class="p-6">
      <div class="w-11 h-11 rounded-2xl ${danger ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600' : 'bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669]'} flex items-center justify-center mb-4">
        <i data-lucide="${danger ? 'trash-2' : 'alert-circle'}" class="w-5 h-5"></i>
      </div>
      <h3 class="text-lg font-bold text-slate-900 dark:text-white">${escapeHtml(title)}</h3>
      <p class="text-sm text-slate-500 dark:text-slate-400 mt-1.5">${escapeHtml(message)}</p>
      <div class="mt-6 flex items-center justify-end gap-2.5">
        <button onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
        <button onclick="closeModal(); window._pendingConfirm && window._pendingConfirm();" class="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#059669] hover:bg-[#047857]'}">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>
  `, 'max-w-sm');
}

function confirmPauseDemo() {
  openConfirmDialog(
    'Pause this demo?',
    'Pick up where you left off at any time. Your changes stay in this browser.',
    () => {
      document.getElementById('lockAvatar').src = state.user.avatar || FALLBACK_AVATAR_SVG;
      document.getElementById('lockAvatar').onerror = function() { this.src = FALLBACK_AVATAR_SVG; };
      document.getElementById('lockUserName').textContent = state.user.name;
      document.getElementById('lockUserEmail').textContent = state.user.email;
      const ov = document.getElementById('sessionLockOverlay');
      ov.classList.remove('hidden');
      ov.classList.add('flex');
      renderIcons();
    },
    'Pause demo',
    false
  );
}

function resumeDemo() {
  const ov = document.getElementById('sessionLockOverlay');
  ov.classList.add('hidden');
  ov.classList.remove('flex');
  showToast(`Welcome back, ${state.user.name}!`, 'success');
}

/* =========================================================================
   8. COUNT-UP ANIMATION FOR KPI CARDS
   ========================================================================= */
function runCountUp(el, targetVal) {
  const duration = 650;
  const start = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    const current = targetVal * eased;
    const { sign, whole, cents } = formatCurrencyParts(current);
    el.innerHTML = `${sign}$${whole}<span class="text-slate-300 dark:text-slate-600">.${cents}</span>`;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* =========================================================================
   9. VIEW 1: DASHBOARD (EXACT 1:1 PIXEL-PERFECT CLONE)
   ========================================================================= */
function renderDashboardView(container, animateCountUp = true) {
  const kpis = computeKPIs();
  const totalBudgetSpent = state.budgets.reduce((s, b) => s + Number(b.spent || 0), 0);
  const budgetParts = formatCurrencyParts(totalBudgetSpent);

  const drillChip = state.drilldownFilter
    ? `<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#A7F3D0] dark:border-emerald-800 text-xs font-semibold text-[#059669] dark:text-emerald-300">
        <span>Filtered by ${state.drilldownFilter.type}: <strong>${escapeHtml(state.drilldownFilter.value)}</strong></span>
        <button aria-label="Clear drilldown filter" onclick="clearDrilldown()" class="hover:text-rose-500 cursor-pointer"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
      </div>`
    : '';

  container.innerHTML = `
    <!-- Toolbar Row -->
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5 animate-stagger">
      <div class="flex items-center gap-2.5 flex-wrap">
        <button onclick="cycleDashboardPeriod()" title="Cycle Time Period"
          class="w-10 h-10 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#059669] hover:text-[#059669] transition-all cursor-pointer">
          <i data-lucide="calendar" class="w-[17px] h-[17px]"></i>
        </button>
        <div class="relative">
          <select onchange="state.dashboardPeriod = this.value; saveState(); renderCurrentPage(true);"
            class="appearance-none h-10 pl-4 pr-9 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#059669] focus:outline-none cursor-pointer">
            ${['This month', 'Last month', 'This quarter', 'This year'].map(p => `<option value="${p}" ${state.dashboardPeriod === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
          <i data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
        </div>
        ${drillChip}
      </div>

      <div class="flex items-center gap-2.5">
        <button onclick="openManageWidgetsModal()"
          class="h-10 px-4 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#059669] hover:text-[#059669] transition-all flex items-center gap-2 cursor-pointer">
          <i data-lucide="layout-grid" class="w-4 h-4"></i>
          <span>Manage widgets</span>
        </button>
        <button onclick="openQuickActionModal()"
          class="h-10 px-5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-[13px] font-semibold shadow-pill-btn transition-all flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>Add new widget</span>
        </button>
      </div>
    </div>

    <!-- ROW 1: 4 KPI Stat Cards -->
    ${state.widgets.kpis ? `
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
      ${renderKpiCard('Total balance', kpis.totalBalance, '12.1%', true, 'wallet', 'kpi-bal', 'stagger-1')}
      ${renderKpiCard('Income', kpis.income, '6.3%', true, 'analytics', 'kpi-inc', 'stagger-2')}
      ${renderKpiCard('Expense', kpis.expense, '2.4%', false, 'transactions', 'kpi-exp', 'stagger-3')}
      ${renderKpiCard('Total savings', kpis.totalSavings, '12.1%', true, 'goals', 'kpi-sav', 'stagger-4')}
    </div>` : ''}

    <!-- ROW 2: Money Flow (8 cols) & Budget Donut (4 cols) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-4">
      ${state.widgets.moneyFlow ? `
      <section class="lg:col-span-8 heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-3">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 class="text-[16px] font-bold text-slate-900 dark:text-white">Money flow</h2>
          <div class="flex flex-wrap items-center gap-3">
            <!-- Interactive Clickable Legend -->
            <div class="flex items-center gap-4 text-[12.5px] font-medium">
              <button id="legendIncomeBtn" onclick="toggleMoneyFlowDataset(0)" class="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer">
                <span class="w-2.5 h-2.5 rounded-full bg-[#059669]"></span>
                <span>Income</span>
              </button>
              <button id="legendExpenseBtn" onclick="toggleMoneyFlowDataset(1)" class="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer">
                <span class="w-2.5 h-2.5 rounded-full bg-[#A7F3D0] dark:bg-emerald-300/70"></span>
                <span>Expense</span>
              </button>
            </div>
            <!-- Pill Dropdowns -->
            <div class="flex items-center gap-2">
              <div class="relative">
                <select onchange="state.moneyFlowAccount = this.value; saveState(); initMoneyFlowChart();"
                  class="appearance-none h-8 pl-3.5 pr-7 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-[12px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer">
                  <option value="All accounts" ${state.moneyFlowAccount === 'All accounts' ? 'selected' : ''}>All accounts</option>
                  ${state.wallets.map(w => `<option value="${escapeHtml(w.method)}" ${state.moneyFlowAccount === w.method ? 'selected' : ''}>${escapeHtml(w.method)}</option>`).join('')}
                </select>
                <i data-lucide="chevron-down" class="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
              </div>
              <div class="relative">
                <select onchange="state.moneyFlowPeriod = this.value; saveState(); initMoneyFlowChart();"
                  class="appearance-none h-8 pl-3.5 pr-7 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-[12px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer">
                  ${['This year', 'Last 6 months', 'Q1–Q2'].map(p => `<option value="${p}" ${state.moneyFlowPeriod === p ? 'selected' : ''}>${p}</option>`).join('')}
                </select>
                <i data-lucide="chevron-down" class="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
              </div>
            </div>
          </div>
        </div>
        <div class="relative h-[225px] w-full">
          <canvas id="moneyFlowCanvas"></canvas>
        </div>
      </section>` : ''}

      ${state.widgets.budget ? `
      <section class="lg:col-span-4 heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 flex flex-col justify-between animate-stagger stagger-4">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-[16px] font-bold text-slate-900 dark:text-white">Budget</h2>
          <button onclick="navigateTo('budget')" title="View Budget"
            class="w-8 h-8 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#059669] hover:text-[#059669] transition-all cursor-pointer">
            <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
          </button>
        </div>
        <div class="grid grid-cols-12 items-center gap-2 flex-1">
          <!-- Left Vertical Interactive Legend -->
          <div id="budgetLegendList" class="col-span-5 space-y-2.5">
            ${state.budgets.map((b, idx) => `
              <button onclick="toggleBudgetSlice(${idx})" id="budgetLeg_${idx}"
                class="w-full flex items-center gap-2 text-left text-[11.5px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#059669] transition-opacity cursor-pointer truncate">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${b.color}"></span>
                <span class="truncate">${escapeHtml(b.category)}</span>
              </button>
            `).join('')}
          </div>
          <!-- Right Segmented Donut Chart -->
          <div class="col-span-7 relative h-[195px] flex items-center justify-center">
            <canvas id="budgetDonutCanvas"></canvas>
            <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2">
              <span class="text-[10.5px] font-medium text-slate-400">Total for month</span>
              <span class="text-[17px] font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
                $${budgetParts.whole}<span class="text-slate-300 dark:text-slate-600 text-[14px]">.${budgetParts.cents}</span>
              </span>
            </div>
          </div>
        </div>
      </section>` : ''}
    </div>

    <!-- ROW 3: Recent Transactions (8 cols) & Saving Goals (4 cols) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      ${state.widgets.recentTransactions ? `
      <section class="lg:col-span-8 heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 class="text-[16px] font-bold text-slate-900 dark:text-white">Recent transactions</h2>
          <div class="flex flex-wrap items-center gap-2">
            <!-- Inline Quick Search -->
            <div class="relative">
              <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input type="text" value="${escapeHtml(tableUI.dashboardTx.search)}" placeholder="Search..."
                oninput="tableUI.dashboardTx.search = this.value; tableUI.dashboardTx.page = 1; renderDashboardTxTable();"
                class="h-8 w-36 sm:w-44 pl-8 pr-3 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-[#F3FAF7]/60 dark:bg-[#0B1114] text-[12px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#059669]" />
            </div>
            <!-- Account Filter -->
            <div class="relative">
              <select onchange="state.recentTxAccount = this.value; tableUI.dashboardTx.page = 1; saveState(); renderDashboardTxTable();"
                class="appearance-none h-8 pl-3.5 pr-7 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-[12px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer">
                <option value="All accounts" ${state.recentTxAccount === 'All accounts' ? 'selected' : ''}>All accounts</option>
                ${state.wallets.map(w => `<option value="${escapeHtml(w.method)}" ${state.recentTxAccount === w.method ? 'selected' : ''}>${escapeHtml(w.method)}</option>`).join('')}
              </select>
              <i data-lucide="chevron-down" class="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            </div>
            <button onclick="navigateTo('transactions')"
              class="h-8 px-3.5 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-[12px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#059669] hover:text-[#059669] transition-all flex items-center gap-1 cursor-pointer">
              <span>See all</span>
              <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
        <div id="dashboardTxContainer"></div>
      </section>` : ''}

      ${state.widgets.savingGoals ? `
      <section class="lg:col-span-4 heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 flex flex-col justify-between animate-stagger stagger-6">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-[16px] font-bold text-slate-900 dark:text-white">Saving goals</h2>
          <button onclick="navigateTo('goals')" title="View All Goals"
            class="w-8 h-8 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#059669] hover:text-[#059669] transition-all cursor-pointer">
            <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
          </button>
        </div>
        <div class="space-y-4 flex-1">
          ${state.goals.slice(0, 3).map(g => {
            const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
            const showInside = pct >= 14;
            return `
              <div onclick="openGoalQuickFundModal('${g.id}')" class="group cursor-pointer">
                <div class="flex items-center justify-between text-[13px] mb-1.5">
                  <span class="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-[#059669] transition-colors">${escapeHtml(g.name)}</span>
                  <span class="font-bold text-[#059669] dark:text-emerald-400">${formatCompactMoney(g.target)}</span>
                </div>
                <div class="relative w-full h-5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 overflow-hidden flex items-center">
                  <div class="h-full rounded-full bg-[#059669] transition-all duration-500 flex items-center justify-center" style="width: ${Math.max(pct, 5)}%">
                    ${showInside ? `<span class="text-[10.5px] font-bold text-white px-2">${pct}%</span>` : ''}
                  </div>
                  ${!showInside ? `<span class="text-[10.5px] font-bold text-[#059669] dark:text-emerald-300 ml-2">${pct}%</span>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <button onclick="openGoalFormModal()" class="mt-4 w-full py-2 rounded-full border border-dashed border-[#A7F3D0] dark:border-emerald-800 text-[12px] font-semibold text-[#059669] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/40 transition-colors cursor-pointer">
          + Add Saving Goal
        </button>
      </section>` : ''}
    </div>
  `;

  // Animate KPIs
  if (state.widgets.kpis) {
    const targets = [
      ['kpi-bal', kpis.totalBalance],
      ['kpi-inc', kpis.income],
      ['kpi-exp', kpis.expense],
      ['kpi-sav', kpis.totalSavings]
    ];
    targets.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (animateCountUp) {
        runCountUp(el, val);
      } else {
        const { sign, whole, cents } = formatCurrencyParts(val);
        el.innerHTML = `${sign}$${whole}<span class="text-slate-300 dark:text-slate-600">.${cents}</span>`;
      }
    });
  }

  if (state.widgets.moneyFlow) initMoneyFlowChart();
  if (state.widgets.budget) initBudgetDonutChart();
  if (state.widgets.recentTransactions) renderDashboardTxTable();
}

function renderKpiCard(title, value, trend, isPositive, targetPage, valueId, staggerCls) {
  const pillCls = isPositive
    ? 'bg-[#DCFCE7] text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400'
    : 'bg-[#FEE2E2] text-[#DC2626] dark:bg-rose-950/70 dark:text-rose-400';
  return `
    <div class="heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 flex flex-col justify-between animate-stagger ${staggerCls}">
      <div class="flex items-center justify-between mb-3">
        <span class="text-[14px] font-semibold text-slate-800 dark:text-slate-200">${title}</span>
        <button onclick="navigateTo('${targetPage}')" title="Open ${title}"
          class="w-8 h-8 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#059669] hover:text-[#059669] transition-all cursor-pointer">
          <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
        </button>
      </div>
      <div id="${valueId}" class="text-[26px] xl:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-none mb-3.5">
        $0<span class="text-slate-300 dark:text-slate-600">.00</span>
      </div>
      <div class="flex items-center gap-2">
        <span class="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold ${pillCls}">
          ↑ ${trend}
        </span>
        <span class="text-[11.5px] text-slate-400">vs last month</span>
      </div>
    </div>
  `;
}

function cycleDashboardPeriod() {
  const periods = ['This month', 'Last month', 'This quarter', 'This year'];
  const idx = periods.indexOf(state.dashboardPeriod);
  state.dashboardPeriod = periods[(idx + 1) % periods.length];
  saveState();
  renderCurrentPage(true);
}

function clearDrilldown() {
  state.drilldownFilter = null;
  renderCurrentPage(false);
}

/* =========================================================================
   10. INTERACTIVE CHART.JS CHARTS (WITH CROSSHAIR & DRILL-DOWN)
   ========================================================================= */
const verticalCrosshairPlugin = {
  id: 'verticalCrosshair',
  afterDraw(chart) {
    if (chart.tooltip?._active?.length) {
      const ctx = chart.ctx;
      const x = chart.tooltip._active[0].element.x;
      const topY = chart.scales.y.top;
      const bottomY = chart.scales.y.bottom;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(5, 150, 105, 0.45)';
      ctx.stroke();
      ctx.restore();
    }
  }
};

function initMoneyFlowChart() {
  const canvas = document.getElementById('moneyFlowCanvas');
  if (!canvas) return;
  if (chartInstances.moneyFlow) chartInstances.moneyFlow.destroy();

  const isDark = state.theme === 'dark';
  const accMult = state.moneyFlowAccount === 'All accounts' ? 1 : state.moneyFlowAccount.includes('3254') ? 0.62 : 0.38;
  let labels = [...state.monthlySeries.labels];
  let incomeData = state.monthlySeries.income.map(v => Math.round(v * accMult));
  let expenseData = state.monthlySeries.expense.map(v => Math.round(v * accMult));

  if (state.moneyFlowPeriod === 'Last 6 months') {
    labels = labels.slice(1);
    incomeData = incomeData.slice(1);
    expenseData = expenseData.slice(1);
  } else if (state.moneyFlowPeriod === 'Q1–Q2') {
    labels = labels.slice(0, 6);
    incomeData = incomeData.slice(0, 6);
    expenseData = expenseData.slice(0, 6);
  }

  chartInstances.moneyFlow = new Chart(canvas, {
    type: 'bar',
    plugins: [verticalCrosshairPlugin],
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: incomeData,
          backgroundColor: '#059669',
          hoverBackgroundColor: '#047857',
          borderRadius: { topLeft: 10, topRight: 10, bottomLeft: 4, bottomRight: 4 },
          borderSkipped: false,
          barPercentage: 0.72,
          categoryPercentage: 0.48
        },
        {
          label: 'Expense',
          data: expenseData,
          backgroundColor: isDark ? 'rgba(167, 243, 208, 0.55)' : '#A7F3D0',
          hoverBackgroundColor: '#F59E0B',
          borderRadius: { topLeft: 10, topRight: 10, bottomLeft: 4, bottomRight: 4 },
          borderSkipped: false,
          barPercentage: 0.72,
          categoryPercentage: 0.48
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      onClick: (evt, elements) => {
        if (elements.length) {
          const month = labels[elements[0].index];
          state.drilldownFilter = { type: 'month', value: month };
          tableUI.dashboardTx.page = 1;
          renderCurrentPage(false);
          showToast(`Filtered transactions for ${month}`, 'info');
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#192328' : '#FFFFFF',
          titleColor: isDark ? '#F8FAFC' : '#0F172A',
          bodyColor: isDark ? '#CBD5E1' : '#334155',
          borderColor: isDark ? '#2A3B43' : '#DCEAE4',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 14,
          displayColors: true,
          boxPadding: 4,
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString('en-US')}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { size: 11.5 } }
        },
        y: {
          min: 0,
          suggestedMax: 15000,
          border: { display: false },
          grid: {
            color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15, 23, 42, 0.06)',
            borderDash: [4, 4]
          },
          ticks: {
            stepSize: 5000,
            color: isDark ? '#94A3B8' : '#64748B',
            font: { size: 11 },
            callback: v => v === 0 ? '$0' : '$' + v.toLocaleString('en-US')
          }
        }
      }
    }
  });
}

function toggleMoneyFlowDataset(idx) {
  const ch = chartInstances.moneyFlow;
  if (!ch) return;
  const visible = ch.isDatasetVisible(idx);
  ch.setDatasetVisibility(idx, !visible);
  ch.update();
  const btn = document.getElementById(idx === 0 ? 'legendIncomeBtn' : 'legendExpenseBtn');
  if (btn) btn.classList.toggle('opacity-40', visible);
}

function initBudgetDonutChart() {
  const canvas = document.getElementById('budgetDonutCanvas');
  if (!canvas) return;
  if (chartInstances.budgetDonut) chartInstances.budgetDonut.destroy();

  const isDark = state.theme === 'dark';
  const total = state.budgets.reduce((s, b) => s + Number(b.spent || 0), 0) || 1;

  chartInstances.budgetDonut = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: state.budgets.map(b => b.category),
      datasets: [{
        data: state.budgets.map(b => b.spent),
        backgroundColor: state.budgets.map(b => b.color),
        borderColor: isDark ? '#11181C' : '#FFFFFF',
        borderWidth: 4,
        borderRadius: 8,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '74%',
      onClick: (evt, elements) => {
        if (elements.length) {
          const cat = state.budgets[elements[0].index].category;
          state.drilldownFilter = { type: 'category', value: cat };
          tableUI.dashboardTx.page = 1;
          renderCurrentPage(false);
          showToast(`Filtered transactions by ${cat}`, 'info');
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#192328' : '#FFFFFF',
          titleColor: isDark ? '#F8FAFC' : '#0F172A',
          bodyColor: isDark ? '#CBD5E1' : '#334155',
          borderColor: isDark ? '#2A3B43' : '#DCEAE4',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 12,
          callbacks: {
            label: ctx => {
              const val = ctx.parsed;
              const pct = Math.round((val / total) * 100);
              return ` ${pct}%  •  $${val.toLocaleString('en-US')}`;
            }
          }
        }
      }
    }
  });
}

function toggleBudgetSlice(idx) {
  const ch = chartInstances.budgetDonut;
  if (!ch) return;
  ch.toggleDataVisibility(idx);
  ch.update();
  const el = document.getElementById(`budgetLeg_${idx}`);
  if (el) el.classList.toggle('opacity-40', !ch.getDataVisibility(idx));
}

/* =========================================================================
   11. DASHBOARD RECENT TRANSACTIONS TABLE (INTERACTIVE)
   ========================================================================= */
function renderDashboardTxTable() {
  const box = document.getElementById('dashboardTxContainer');
  if (!box) return;
  const ui = tableUI.dashboardTx;

  let rows = [...state.transactions];
  if (state.recentTxAccount !== 'All accounts') {
    rows = rows.filter(t => t.method === state.recentTxAccount);
  }
  if (state.drilldownFilter) {
    if (state.drilldownFilter.type === 'month') rows = rows.filter(t => t.month === state.drilldownFilter.value);
    if (state.drilldownFilter.type === 'category') rows = rows.filter(t => t.category === state.drilldownFilter.value);
  }
  if (ui.search.trim()) {
    const q = ui.search.trim().toLowerCase();
    rows = rows.filter(t =>
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.method.toLowerCase().includes(q)
    );
  }

  rows.sort((a, b) => {
    const dir = ui.sortDir === 'asc' ? 1 : -1;
    if (ui.sortCol === 'amount') return (a.amount - b.amount) * dir;
    return String(a[ui.sortCol] || '').localeCompare(String(b[ui.sortCol] || '')) * dir;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / ui.perPage));
  ui.page = Math.min(ui.page, totalPages);
  const startIdx = (ui.page - 1) * ui.perPage;
  const pageRows = rows.slice(startIdx, startIdx + ui.perPage);

  if (!total) {
    box.innerHTML = `
      <div class="py-10 text-center">
        <div class="w-11 h-11 mx-auto rounded-2xl bg-[#F3FAF7] dark:bg-emerald-950/40 text-[#059669] flex items-center justify-center mb-3">
          <i data-lucide="search-x" class="w-5 h-5"></i>
        </div>
        <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">No matching transactions</p>
        <p class="text-xs text-slate-400 mt-1">Try adjusting your search or active filters.</p>
        <button onclick="tableUI.dashboardTx.search=''; state.recentTxAccount='All accounts'; state.drilldownFilter=null; renderCurrentPage(false);"
          class="mt-3 px-4 py-1.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300 text-xs font-semibold cursor-pointer">
          Reset Filter
        </button>
      </div>
    `;
    renderIcons();
    return;
  }

  const sortIcon = col => ui.sortCol === col ? (ui.sortDir === 'asc' ? '↑' : '↓') : '';

  box.innerHTML = `
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse min-w-[580px]">
        <thead>
          <tr class="bg-[#F1FAF6] dark:bg-[#172227] text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
            <th class="py-2.5 pl-3.5 pr-2 rounded-l-xl cursor-pointer" onclick="sortTable('dashboardTx','date')">DATE ${sortIcon('date')}</th>
            <th class="py-2.5 px-2 cursor-pointer" onclick="sortTable('dashboardTx','amount')">AMOUNT ${sortIcon('amount')}</th>
            <th class="py-2.5 px-2 cursor-pointer" onclick="sortTable('dashboardTx','name')">PAYMENT NAME ${sortIcon('name')}</th>
            <th class="py-2.5 px-2 cursor-pointer" onclick="sortTable('dashboardTx','method')">METHOD ${sortIcon('method')}</th>
            <th class="py-2.5 px-2 cursor-pointer" onclick="sortTable('dashboardTx','category')">CATEGORY ${sortIcon('category')}</th>
            <th class="py-2.5 pl-2 pr-3.5 rounded-r-xl text-right">ACTION</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#E4EFEA]/70 dark:divide-[#1F2D33] text-[13px]">
          ${pageRows.map(t => `
            <tr onclick="openTransactionDrawer('${t.id}')" class="hover:bg-[#F3FAF7]/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group">
              <td class="py-3 pl-3.5 pr-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">${escapeHtml(t.displayDate)}</td>
              <td class="py-3 px-2 font-bold whitespace-nowrap ${t.amount >= 0 ? 'text-[#059669]' : 'text-slate-800 dark:text-slate-100'}">${formatCurrency(t.amount, true)}</td>
              <td class="py-3 px-2">
                <div class="flex items-center gap-2.5">
                  ${getMerchantBadge(t.name)}
                  <span class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(t.name)}</span>
                </div>
              </td>
              <td class="py-3 px-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">${escapeHtml(t.method)}</td>
              <td class="py-3 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">${escapeHtml(t.category)}</td>
              <td class="py-3 pl-2 pr-3.5 text-right whitespace-nowrap" onclick="event.stopPropagation()">
                <button onclick="openTransactionModal('${t.id}')" title="Edit" class="p-1.5 rounded-lg text-slate-400 hover:text-[#059669] hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/50 cursor-pointer"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                <button onclick="deleteTransaction('${t.id}')" title="Delete" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="mt-3 pt-3 border-t border-[#E4EFEA]/70 dark:border-[#1F2D33] flex items-center justify-between text-xs text-slate-500">
      <span>Showing ${startIdx + 1}–${Math.min(startIdx + ui.perPage, total)} of ${total}</span>
      <div class="flex items-center gap-1.5">
        <button ${ui.page <= 1 ? 'disabled' : ''} onclick="tableUI.dashboardTx.page--; renderDashboardTxTable();"
          class="px-2.5 py-1 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] disabled:opacity-40 hover:border-[#059669] cursor-pointer">Prev</button>
        <span class="px-2 font-semibold text-slate-700 dark:text-slate-200">${ui.page} / ${totalPages}</span>
        <button ${ui.page >= totalPages ? 'disabled' : ''} onclick="tableUI.dashboardTx.page++; renderDashboardTxTable();"
          class="px-2.5 py-1 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] disabled:opacity-40 hover:border-[#059669] cursor-pointer">Next</button>
      </div>
    </div>
  `;
  renderIcons();
}

function sortTable(key, col) {
  const ui = tableUI[key];
  if (ui.sortCol === col) {
    ui.sortDir = ui.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    ui.sortCol = col;
    ui.sortDir = 'asc';
  }
  if (key === 'dashboardTx') renderDashboardTxTable();
  else renderCurrentPage(false);
}

/* =========================================================================
   12. DASHBOARD WIDGET MODALS
   ========================================================================= */
function openManageWidgetsModal() {
  const items = [
    ['kpis', 'KPI Summary Cards', 'Total balance, Income, Expense & Savings'],
    ['moneyFlow', 'Money Flow Chart', 'Monthly grouped income vs expense bars'],
    ['budget', 'Budget Donut Chart', 'Category spending distribution'],
    ['recentTransactions', 'Recent Transactions', 'Interactive payment history table'],
    ['savingGoals', 'Saving Goals', 'Progress bars toward active targets']
  ];
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold text-slate-900 dark:text-white">Manage Dashboard Widgets</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="p-5 space-y-3 overflow-y-auto">
      ${items.map(([key, label, desc]) => `
        <label class="flex items-center justify-between p-3.5 rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] hover:bg-[#F3FAF7] dark:hover:bg-slate-800/40 cursor-pointer">
          <div>
            <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">${label}</p>
            <p class="text-xs text-slate-400">${desc}</p>
          </div>
          <input type="checkbox" class="heroes-check" ${state.widgets[key] ? 'checked' : ''} onchange="state.widgets['${key}'] = this.checked; saveState(); renderCurrentPage(false);" />
        </label>
      `).join('')}
    </div>
    <div class="p-4 border-t border-[#E4EFEA] dark:border-[#1F2D33] flex justify-end">
      <button onclick="closeModal()" class="px-5 py-2 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer">Done</button>
    </div>
  `);
}

function openQuickActionModal() {
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold text-slate-900 dark:text-white">Quick Add to Heroes</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button onclick="closeModal(); openTransactionModal();" class="p-4 rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] hover:border-[#059669] hover:bg-[#F3FAF7] dark:hover:bg-emerald-950/30 text-left transition-all cursor-pointer">
        <div class="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950 text-[#059669] flex items-center justify-center mb-2.5"><i data-lucide="arrow-left-right" class="w-4 h-4"></i></div>
        <p class="text-sm font-bold text-slate-900 dark:text-white">New Transaction</p>
        <p class="text-xs text-slate-400 mt-0.5">Log an income or expense</p>
      </button>
      <button onclick="closeModal(); openGoalFormModal();" class="p-4 rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] hover:border-[#059669] hover:bg-[#F3FAF7] dark:hover:bg-emerald-950/30 text-left transition-all cursor-pointer">
        <div class="w-9 h-9 rounded-xl bg-[#FEF3C7] dark:bg-amber-950 text-[#D97706] flex items-center justify-center mb-2.5"><i data-lucide="target" class="w-4 h-4"></i></div>
        <p class="text-sm font-bold text-slate-900 dark:text-white">New Saving Goal</p>
        <p class="text-xs text-slate-400 mt-0.5">Set a target & track progress</p>
      </button>
      <button onclick="closeModal(); openBudgetFormModal();" class="p-4 rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] hover:border-[#059669] hover:bg-[#F3FAF7] dark:hover:bg-emerald-950/30 text-left transition-all cursor-pointer">
        <div class="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 flex items-center justify-center mb-2.5"><i data-lucide="pie-chart" class="w-4 h-4"></i></div>
        <p class="text-sm font-bold text-slate-900 dark:text-white">New Budget Category</p>
        <p class="text-xs text-slate-400 mt-0.5">Add a monthly spending limit</p>
      </button>
      <button onclick="closeModal(); openManageWidgetsModal();" class="p-4 rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] hover:border-[#059669] hover:bg-[#F3FAF7] dark:hover:bg-emerald-950/30 text-left transition-all cursor-pointer">
        <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mb-2.5"><i data-lucide="sliders-horizontal" class="w-4 h-4"></i></div>
        <p class="text-sm font-bold text-slate-900 dark:text-white">Customize Widgets</p>
        <p class="text-xs text-slate-400 mt-0.5">Show or hide dashboard cards</p>
      </button>
    </div>
  `);
}

/* =========================================================================
   13. VIEW 2: TRANSACTIONS (FULL CRUD, BULK ACTIONS, FILTERS, DRAWER)
   ========================================================================= */
function renderTransactionsView(container) {
  const ui = tableUI.transactions;
  const categories = ['All', ...new Set(state.transactions.map(t => t.category))];
  const accounts = ['All', ...state.wallets.map(w => w.method)];

  let rows = [...state.transactions];
  if (ui.search.trim()) {
    const q = ui.search.trim().toLowerCase();
    rows = rows.filter(t => t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.method.toLowerCase().includes(q));
  }
  if (ui.account !== 'All') rows = rows.filter(t => t.method === ui.account);
  if (ui.type !== 'All') rows = rows.filter(t => t.type === ui.type);
  if (ui.category !== 'All') rows = rows.filter(t => t.category === ui.category);
  if (ui.status !== 'All') rows = rows.filter(t => t.status === ui.status);

  rows.sort((a, b) => {
    const dir = ui.sortDir === 'asc' ? 1 : -1;
    if (ui.sortCol === 'amount') return (a.amount - b.amount) * dir;
    return String(a[ui.sortCol] || '').localeCompare(String(b[ui.sortCol] || '')) * dir;
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / ui.perPage));
  ui.page = Math.min(ui.page, totalPages);
  const startIdx = (ui.page - 1) * ui.perPage;
  const pageRows = rows.slice(startIdx, startIdx + ui.perPage);

  const totalIn = state.transactions.filter(t => t.type === 'income').reduce((s, t) => s + Math.abs(t.amount), 0);
  const totalOut = state.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Math.abs(t.amount), 0);
  const allPageSelected = pageRows.length > 0 && pageRows.every(r => ui.selected.has(r.id));
  const sortIcon = col => ui.sortCol === col ? (ui.sortDir === 'asc' ? '↑' : '↓') : '';

  container.innerHTML = `
    <!-- Summary KPI Row -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 animate-stagger">
      <div class="heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5">
        <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Transactions</span>
        <p class="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">${state.transactions.length}</p>
      </div>
      <div class="heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5">
        <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Inflow</span>
        <p class="text-2xl font-extrabold text-[#059669] mt-1.5">${formatCurrency(totalIn, true)}</p>
      </div>
      <div class="heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5">
        <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Outflow</span>
        <p class="text-2xl font-extrabold text-rose-600 mt-1.5">${formatCurrency(-totalOut)}</p>
      </div>
    </div>

    <!-- Main Transactions Card -->
    <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-2">
      <!-- Filter & Action Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
            <input type="text" value="${escapeHtml(ui.search)}" placeholder="Search merchant, category..."
              oninput="tableUI.transactions.search = this.value; tableUI.transactions.page = 1; renderCurrentPage(false);"
              class="h-9 w-56 pl-9 pr-3 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-[#F3FAF7]/60 dark:bg-[#0B1114] text-xs focus:outline-none focus:border-[#059669]" />
          </div>
          <select onchange="tableUI.transactions.type = this.value; tableUI.transactions.page = 1; renderCurrentPage(false);"
            class="h-9 px-3 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-xs font-medium cursor-pointer">
            <option value="All" ${ui.type === 'All' ? 'selected' : ''}>All Types</option>
            <option value="income" ${ui.type === 'income' ? 'selected' : ''}>Income</option>
            <option value="expense" ${ui.type === 'expense' ? 'selected' : ''}>Expense</option>
          </select>
          <select onchange="tableUI.transactions.account = this.value; tableUI.transactions.page = 1; renderCurrentPage(false);"
            class="h-9 px-3 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-xs font-medium cursor-pointer">
            ${accounts.map(a => `<option value="${escapeHtml(a)}" ${ui.account === a ? 'selected' : ''}>${escapeHtml(a)}</option>`).join('')}
          </select>
          <select onchange="tableUI.transactions.status = this.value; tableUI.transactions.page = 1; renderCurrentPage(false);"
            class="h-9 px-3 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-xs font-medium cursor-pointer">
            <option value="All" ${ui.status === 'All' ? 'selected' : ''}>All Status</option>
            <option value="Completed" ${ui.status === 'Completed' ? 'selected' : ''}>Completed</option>
            <option value="Pending" ${ui.status === 'Pending' ? 'selected' : ''}>Pending</option>
          </select>
        </div>
        <button onclick="openTransactionModal()" class="h-9 px-4 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-pill-btn flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="plus" class="w-4 h-4"></i> Add Transaction
        </button>
      </div>

      <!-- Bulk Actions Bar -->
      ${ui.selected.size > 0 ? `
      <div class="mb-4 px-4 py-2.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/60 border border-[#A7F3D0] dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-bold text-[#059669] dark:text-emerald-300">${ui.selected.size} transaction(s) selected</span>
        <div class="flex items-center gap-2">
          <button onclick="bulkUpdateTxStatus('Completed')" class="px-3 py-1 rounded-full bg-white dark:bg-[#11181C] text-xs font-semibold text-[#059669] border border-emerald-200 cursor-pointer">Mark Completed</button>
          <button onclick="bulkUpdateTxStatus('Pending')" class="px-3 py-1 rounded-full bg-white dark:bg-[#11181C] text-xs font-semibold text-amber-600 border border-amber-200 cursor-pointer">Mark Pending</button>
          <button onclick="bulkDeleteTx()" class="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer">Delete Selected</button>
        </div>
      </div>` : ''}

      <!-- Table -->
      ${total === 0 ? `
        <div class="py-12 text-center">
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">No transactions match your filters</p>
          <button onclick="tableUI.transactions.search=''; tableUI.transactions.account='All'; tableUI.transactions.type='All'; tableUI.transactions.status='All'; renderCurrentPage(false);"
            class="mt-3 px-4 py-1.5 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-semibold cursor-pointer">Reset Filters</button>
        </div>
      ` : `
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[740px]">
          <thead>
            <tr class="bg-[#F1FAF6] dark:bg-[#172227] text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
              <th class="py-3 pl-3.5 pr-2 rounded-l-xl w-9">
                <input aria-label="Select all transactions on this page" type="checkbox" class="heroes-check" ${allPageSelected ? 'checked' : ''} onchange="toggleSelectAllTx(this.checked, [${pageRows.map(r => `'${r.id}'`).join(',')}])" />
              </th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','date')">Date ${sortIcon('date')}</th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','name')">Merchant ${sortIcon('name')}</th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','category')">Category ${sortIcon('category')}</th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','method')">Method ${sortIcon('method')}</th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','status')">Status ${sortIcon('status')}</th>
              <th class="py-3 px-2 cursor-pointer" onclick="sortTable('transactions','amount')">Amount ${sortIcon('amount')}</th>
              <th class="py-3 pl-2 pr-3.5 rounded-r-xl text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#E4EFEA]/70 dark:divide-[#1F2D33] text-[13px]">
            ${pageRows.map(t => `
              <tr onclick="openTransactionDrawer('${t.id}')" class="hover:bg-[#F3FAF7]/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors">
                <td class="py-3 pl-3.5 pr-2" onclick="event.stopPropagation()">
                  <input aria-label="Select transaction ${escapeHtml(t.name)} on ${escapeHtml(t.displayDate)}" type="checkbox" class="heroes-check" ${ui.selected.has(t.id) ? 'checked' : ''} onchange="toggleSelectTx('${t.id}', this.checked)" />
                </td>
                <td class="py-3 px-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">${escapeHtml(t.displayDate)}</td>
                <td class="py-3 px-2">
                  <div class="flex items-center gap-2.5">
                    ${getMerchantBadge(t.name)}
                    <span class="font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(t.name)}</span>
                  </div>
                </td>
                <td class="py-3 px-2 text-slate-600 dark:text-slate-300">${escapeHtml(t.category)}</td>
                <td class="py-3 px-2 text-slate-500 dark:text-slate-400">${escapeHtml(t.method)}</td>
                <td class="py-3 px-2" onclick="event.stopPropagation()">
                  <button onclick="toggleTxStatus('${t.id}')" title="Click to toggle status"
                    class="px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${t.status === 'Completed' ? 'bg-[#DCFCE7] text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400' : 'bg-[#FEF3C7] text-[#D97706] dark:bg-amber-950/70 dark:text-amber-400'}">
                    ${escapeHtml(t.status)}
                  </button>
                </td>
                <td class="py-3 px-2 font-bold whitespace-nowrap ${t.amount >= 0 ? 'text-[#059669]' : 'text-slate-800 dark:text-slate-100'}">${formatCurrency(t.amount, true)}</td>
                <td class="py-3 pl-2 pr-3.5 text-right whitespace-nowrap" onclick="event.stopPropagation()">
                  <button onclick="openTransactionModal('${t.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-[#059669] cursor-pointer"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                  <button onclick="deleteTransaction('${t.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <!-- Pagination -->
      <div class="mt-4 pt-3 border-t border-[#E4EFEA]/70 dark:border-[#1F2D33] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div class="flex items-center gap-2">
          <span>Rows:</span>
          <select onchange="tableUI.transactions.perPage = Number(this.value); tableUI.transactions.page = 1; renderCurrentPage(false);"
            class="px-2 py-1 rounded-lg border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] cursor-pointer">
            ${[5, 10, 20].map(n => `<option value="${n}" ${ui.perPage === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
          <span>Showing ${startIdx + 1}–${Math.min(startIdx + ui.perPage, total)} of ${total}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button ${ui.page <= 1 ? 'disabled' : ''} onclick="tableUI.transactions.page--; renderCurrentPage(false);" class="px-3 py-1 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] disabled:opacity-40 cursor-pointer">Prev</button>
          <span class="px-2 font-semibold">${ui.page} / ${totalPages}</span>
          <button ${ui.page >= totalPages ? 'disabled' : ''} onclick="tableUI.transactions.page++; renderCurrentPage(false);" class="px-3 py-1 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] disabled:opacity-40 cursor-pointer">Next</button>
        </div>
      </div>`}
    </div>
  `;
}

function toggleSelectTx(id, checked) {
  if (checked) tableUI.transactions.selected.add(id);
  else tableUI.transactions.selected.delete(id);
  renderCurrentPage(false);
}

function toggleSelectAllTx(checked, ids) {
  ids.forEach(id => checked ? tableUI.transactions.selected.add(id) : tableUI.transactions.selected.delete(id));
  renderCurrentPage(false);
}

function toggleTxStatus(id) {
  const tx = state.transactions.find(t => t.id === id);
  if (!tx) return;
  tx.status = tx.status === 'Completed' ? 'Pending' : 'Completed';
  saveState();
  renderCurrentPage(false);
  showToast(`Transaction marked as ${tx.status}`, 'info');
}

function bulkUpdateTxStatus(status) {
  state.transactions.forEach(t => {
    if (tableUI.transactions.selected.has(t.id)) t.status = status;
  });
  tableUI.transactions.selected.clear();
  saveState();
  renderCurrentPage(false);
  showToast(`Selected transactions marked as ${status}`, 'success');
}

function bulkDeleteTx() {
  const count = tableUI.transactions.selected.size;
  openConfirmDialog('Delete Selected Transactions?', `This will permanently remove ${count} selected transaction(s).`, () => {
    state.transactions = state.transactions.filter(t => !tableUI.transactions.selected.has(t.id));
    tableUI.transactions.selected.clear();
    saveState();
    renderCurrentPage(false);
    showToast(`${count} transaction(s) deleted`, 'success');
  });
}

function openTransactionDrawer(id) {
  const t = state.transactions.find(x => x.id === id);
  if (!t) return;
  openDrawer(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold text-slate-900 dark:text-white">Transaction Details</h3>
      <button aria-label="Close transaction details" onclick="closeDrawer()" class="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="p-6 flex-1 overflow-y-auto space-y-5">
      <div class="flex items-center gap-3.5">
        ${getMerchantBadge(t.name)}
        <div>
          <h4 class="text-lg font-bold text-slate-900 dark:text-white">${escapeHtml(t.name)}</h4>
          <p class="text-xs text-slate-400">${escapeHtml(t.displayDate)}</p>
        </div>
      </div>
      <div class="p-4 rounded-2xl bg-[#F3FAF7] dark:bg-[#0B1114] border border-[#E4EFEA] dark:border-[#1F2D33]">
        <span class="text-xs text-slate-400">Amount</span>
        <p class="text-3xl font-extrabold mt-1 ${t.amount >= 0 ? 'text-[#059669]' : 'text-slate-900 dark:text-white'}">${formatCurrency(t.amount, true)}</p>
      </div>
      <div class="space-y-3 text-sm">
        <div class="flex justify-between py-2 border-b border-[#E4EFEA]/70 dark:border-[#1F2D33]"><span class="text-slate-400">Status</span><span class="font-semibold">${escapeHtml(t.status)}</span></div>
        <div class="flex justify-between py-2 border-b border-[#E4EFEA]/70 dark:border-[#1F2D33]"><span class="text-slate-400">Category</span><span class="font-semibold">${escapeHtml(t.category)}</span></div>
        <div class="flex justify-between py-2 border-b border-[#E4EFEA]/70 dark:border-[#1F2D33]"><span class="text-slate-400">Payment Method</span><span class="font-semibold">${escapeHtml(t.method)}</span></div>
        <div class="pt-2"><span class="text-slate-400 block mb-1">Notes</span><p class="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">${escapeHtml(t.notes || 'No additional notes.')}</p></div>
      </div>
    </div>
    <div class="p-4 border-t border-[#E4EFEA] dark:border-[#1F2D33] flex items-center gap-2.5">
      <button onclick="closeDrawer(); openTransactionModal('${t.id}');" class="flex-1 py-2.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer">Edit</button>
      <button onclick="closeDrawer(); deleteTransaction('${t.id}');" class="px-5 py-2.5 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-semibold cursor-pointer">Delete</button>
    </div>
  `);
}

function openTransactionModal(editId = null) {
  const tx = editId ? state.transactions.find(t => t.id === editId) : null;
  const cats = ['Cafe & Restaurants', 'Entertainment', 'Investments', 'Food & Groceries', 'Health & Beauty', 'Traveling', 'Subscription', 'Shopping', 'Salary & Income'];
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold text-slate-900 dark:text-white">${tx ? 'Edit Transaction' : 'Add Transaction'}</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveTransactionForm(event, '${editId || ''}')" class="p-5 space-y-4 overflow-y-auto">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Type</label>
          <select id="txType" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
            <option value="expense" ${!tx || tx.type === 'expense' ? 'selected' : ''}>Expense</option>
            <option value="income" ${tx && tx.type === 'income' ? 'selected' : ''}>Income</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Amount ($)</label>
          <input id="txAmount" type="number" step="0.01" min="0.01" required value="${tx ? Math.abs(tx.amount) : ''}" placeholder="125.00"
            class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Merchant / Payment Name</label>
        <input id="txName" type="text" required value="${tx ? escapeHtml(tx.name) : ''}" placeholder="e.g., Apple Store, Stripe Payout"
          class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Category</label>
          <select id="txCategory" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
            ${cats.map(c => `<option value="${c}" ${tx && tx.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Method</label>
          <select id="txMethod" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
            ${state.wallets.map(w => `<option value="${escapeHtml(w.method)}" ${tx && tx.method === w.method ? 'selected' : ''}>${escapeHtml(w.method)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Notes</label>
        <textarea id="txNotes" rows="2" placeholder="Optional details..." class="w-full p-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">${tx ? escapeHtml(tx.notes || '') : ''}</textarea>
      </div>
      <div class="pt-2 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer">${tx ? 'Save Changes' : 'Add Transaction'}</button>
      </div>
    </form>
  `);
}

function saveTransactionForm(e, editId) {
  e.preventDefault();
  const type = document.getElementById('txType').value;
  const rawAmt = Math.abs(parseFloat(document.getElementById('txAmount').value) || 0);
  const amount = type === 'expense' ? -rawAmt : rawAmt;
  const name = document.getElementById('txName').value.trim();
  const category = document.getElementById('txCategory').value;
  const method = document.getElementById('txMethod').value;
  const notes = document.getElementById('txNotes').value.trim();

  if (editId) {
    const idx = state.transactions.findIndex(t => t.id === editId);
    if (idx !== -1) {
      state.transactions[idx] = { ...state.transactions[idx], type, amount, name, category, method, notes };
    }
    showToast('Transaction updated', 'success');
  } else {
    const now = new Date();
    const displayDate = `${now.getDate()} Jul ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    state.transactions.unshift({
      id: uid('tx'),
      date: now.toISOString().slice(0, 16).replace('T', ' '),
      displayDate,
      month: 'Jul',
      amount, type, name, method, category, status: 'Completed', notes
    });
    // Sync budget spent if matching category
    if (type === 'expense') {
      const b = state.budgets.find(x => x.category === category);
      if (b) b.spent += rawAmt;
    }
    showToast('Transaction added & charts synced', 'success');
  }
  saveState();
  closeModal();
  renderCurrentPage(false);
}

function deleteTransaction(id) {
  openConfirmDialog('Delete Transaction?', 'This transaction will be permanently removed and KPIs will recalculate.', () => {
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderCurrentPage(false);
    showToast('Transaction deleted', 'success');
  });
}

/* =========================================================================
   14. VIEW 3: WALLET (CARDS, TRANSFER MODAL, ACCOUNTS TABLE CRUD)
   ========================================================================= */
function renderWalletView(container) {
  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5 animate-stagger">
      <p class="text-sm text-slate-500">Total Liquidity: <strong class="text-slate-900 dark:text-white">${formatCurrency(state.wallets.reduce((s,w)=>s+w.balance,0))}</strong></p>
      <div class="flex items-center gap-2.5">
        <button onclick="openTransferModal()" class="h-9 px-4 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] text-xs font-semibold hover:border-[#059669] hover:text-[#059669] flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="repeat" class="w-3.5 h-3.5"></i> Transfer Funds
        </button>
        <button onclick="openWalletModal()" class="h-9 px-4 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-pill-btn flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="plus" class="w-4 h-4"></i> Add Account
        </button>
      </div>
    </div>

    <!-- Visual Cards Grid -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      ${state.wallets.map((w, i) => `
        <div class="rounded-[22px] p-5 text-white bg-gradient-to-br ${w.color} shadow-lg relative overflow-hidden animate-stagger stagger-${i+1}">
          <div class="flex items-center justify-between mb-6">
            <span class="text-xs font-semibold uppercase tracking-wider opacity-85">${escapeHtml(w.type)}</span>
            <span class="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">${escapeHtml(w.status)}</span>
          </div>
          <p class="text-xs opacity-80">${escapeHtml(w.name)}</p>
          <p class="text-2xl font-extrabold tracking-tight mt-1">${formatCurrency(w.balance)}</p>
          <div class="mt-6 flex items-center justify-between text-xs opacity-90">
            <span class="font-mono tracking-wider">${escapeHtml(w.method)}</span>
            <span>EXP ${escapeHtml(w.expiry)}</span>
          </div>
        </div>
      `).join('')}
    </div>

    <!-- Accounts Table -->
    <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-4">
      <h3 class="text-base font-bold text-slate-900 dark:text-white mb-4">Connected Accounts</h3>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr class="bg-[#F1FAF6] dark:bg-[#172227] text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
              <th class="py-3 pl-4 rounded-l-xl">Account Name</th>
              <th class="py-3 px-2">Method</th>
              <th class="py-3 px-2">Type</th>
              <th class="py-3 px-2">Balance</th>
              <th class="py-3 px-2">Status</th>
              <th class="py-3 pr-4 rounded-r-xl text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#E4EFEA]/70 dark:divide-[#1F2D33] text-[13px]">
            ${state.wallets.map(w => `
              <tr class="hover:bg-[#F3FAF7]/60 dark:hover:bg-slate-800/40">
                <td class="py-3 pl-4 font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(w.name)}</td>
                <td class="py-3 px-2 text-slate-500">${escapeHtml(w.method)}</td>
                <td class="py-3 px-2">${escapeHtml(w.type)}</td>
                <td class="py-3 px-2 font-bold text-[#059669]">${formatCurrency(w.balance)}</td>
                <td class="py-3 px-2"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#059669]">${escapeHtml(w.status)}</span></td>
                <td class="py-3 pr-4 text-right">
                  <button onclick="openWalletModal('${w.id}')" class="p-1.5 text-slate-400 hover:text-[#059669] cursor-pointer"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                  <button onclick="deleteWallet('${w.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openWalletModal(editId = null) {
  const w = editId ? state.wallets.find(x => x.id === editId) : null;
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">${w ? 'Edit Account' : 'Add New Account'}</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveWalletForm(event, '${editId || ''}')" class="p-5 space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">Account Name</label>
        <input id="wName" required value="${w ? escapeHtml(w.name) : ''}" placeholder="e.g., Heroes Travel Card" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Card / Method Label</label>
          <input id="wMethod" required value="${w ? escapeHtml(w.method) : ''}" placeholder="VISA **9012" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Type</label>
          <select id="wType" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
            ${['Checking', 'Credit', 'Savings'].map(t => `<option value="${t}" ${w && w.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Current Balance ($)</label>
        <input id="wBalance" type="number" step="0.01" required value="${w ? w.balance : ''}" placeholder="2500.00" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="pt-2 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Save Account</button>
      </div>
    </form>
  `);
}

function saveWalletForm(e, editId) {
  e.preventDefault();
  const name = document.getElementById('wName').value.trim();
  const method = document.getElementById('wMethod').value.trim();
  const type = document.getElementById('wType').value;
  const balance = parseFloat(document.getElementById('wBalance').value) || 0;
  if (editId) {
    const idx = state.wallets.findIndex(w => w.id === editId);
    if (idx !== -1) state.wallets[idx] = { ...state.wallets[idx], name, method, type, balance };
    showToast('Account updated', 'success');
  } else {
    state.wallets.push({ id: uid('w'), name, method, type, balance, limit: 20000, status: 'Active', color: 'from-[#065F46] via-[#059669] to-[#10B981]', holder: state.user.name, expiry: '12/29' });
    showToast('New account added', 'success');
  }
  saveState();
  closeModal();
  renderCurrentPage(false);
}

function deleteWallet(id) {
  if (state.wallets.length <= 1) return showToast('At least one account is required', 'error');
  openConfirmDialog('Remove Account?', 'This account will be removed from your Wallet.', () => {
    state.wallets = state.wallets.filter(w => w.id !== id);
    saveState();
    renderCurrentPage(false);
    showToast('Account removed', 'success');
  });
}

function openTransferModal() {
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">Transfer Between Accounts</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="executeTransfer(event)" class="p-5 space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">From Account</label>
        <select id="trFrom" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
          ${state.wallets.map(w => `<option value="${w.id}">${escapeHtml(w.name)} (${formatCurrency(w.balance)})</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">To Account</label>
        <select id="trTo" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
          ${state.wallets.map((w, i) => `<option value="${w.id}" ${i === 1 ? 'selected' : ''}>${escapeHtml(w.name)} (${formatCurrency(w.balance)})</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Amount ($)</label>
        <input id="trAmt" type="number" step="0.01" min="1" required placeholder="500.00" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="pt-2 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Transfer Now</button>
      </div>
    </form>
  `);
}

function executeTransfer(e) {
  e.preventDefault();
  const fromId = document.getElementById('trFrom').value;
  const toId = document.getElementById('trTo').value;
  const amt = parseFloat(document.getElementById('trAmt').value) || 0;
  if (fromId === toId) return showToast('Select two different accounts', 'error');
  const fromW = state.wallets.find(w => w.id === fromId);
  const toW = state.wallets.find(w => w.id === toId);
  if (fromW.balance < amt) return showToast('Insufficient balance in source account', 'error');
  fromW.balance -= amt;
  toW.balance += amt;
  state.transactions.unshift({
    id: uid('tx'), date: new Date().toISOString().slice(0,16).replace('T',' '), displayDate: 'Just now', month: 'Jul',
    amount: -amt, type: 'expense', name: `Transfer to ${toW.name}`, method: fromW.method, category: 'Investments', status: 'Completed', notes: 'Internal Heroes wallet transfer.'
  });
  saveState();
  closeModal();
  renderCurrentPage(false);
  showToast(`Transferred ${formatCurrency(amt)} successfully`, 'success');
}

/* =========================================================================
   15. VIEW 4: GOALS (HD PHOTOS, QUICK CONTRIBUTE, CRUD)
   ========================================================================= */
function renderGoalsView(container) {
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5 animate-stagger">
      <p class="text-sm text-slate-500">Total Saved: <strong class="text-[#059669]">${formatCurrency(totalSaved)}</strong> of ${formatCurrency(totalTarget)}</p>
      <button onclick="openGoalFormModal()" class="h-9 px-4 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-pill-btn flex items-center gap-1.5 cursor-pointer">
        <i data-lucide="plus" class="w-4 h-4"></i> New Saving Goal
      </button>
    </div>

    <!-- Visual Goal Cards with Real HD Images -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      ${state.goals.map((g, idx) => {
        const pct = Math.min(100, Math.round((g.saved / Math.max(1, g.target)) * 100));
        return `
          <div class="heroes-card rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] overflow-hidden flex flex-col animate-stagger stagger-${(idx % 4) + 1}">
            <div class="h-36 w-full relative overflow-hidden bg-[#ECFDF5]">
              <img src="${escapeHtml(g.image || FALLBACK_IMAGE_SVG)}" onerror="this.src='${FALLBACK_IMAGE_SVG}'" alt="${escapeHtml(g.name)}" class="w-full h-full object-cover" />
              <span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/85 text-[11px] font-bold text-slate-800 dark:text-white">${escapeHtml(g.category)}</span>
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between">
                  <h4 class="font-bold text-slate-900 dark:text-white">${escapeHtml(g.name)}</h4>
                  <span class="text-xs font-bold text-[#059669]">${pct}%</span>
                </div>
                <p class="text-xs text-slate-400 mt-0.5">${formatCompactMoney(g.saved)} saved of ${formatCompactMoney(g.target)}</p>
                <div class="w-full h-2.5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 mt-3 overflow-hidden">
                  <div class="h-full rounded-full bg-[#059669]" style="width:${pct}%"></div>
                </div>
              </div>
              <div class="mt-4 pt-3 border-t border-[#E4EFEA]/70 dark:border-[#1F2D33] flex items-center justify-between gap-2">
                <button onclick="openGoalQuickFundModal('${g.id}')" class="flex-1 py-1.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-300 text-xs font-bold hover:bg-[#059669] hover:text-white transition-colors cursor-pointer">+ Contribute</button>
                <button onclick="openGoalFormModal('${g.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-[#059669] cursor-pointer"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                <button onclick="deleteGoal('${g.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function openGoalQuickFundModal(id) {
  const g = state.goals.find(x => x.id === id);
  if (!g) return;
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">Contribute to ${escapeHtml(g.name)}</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="addGoalFunds(event, '${g.id}')" class="p-5 space-y-4">
      <p class="text-xs text-slate-500">Current progress: <strong>${formatCompactMoney(g.saved)}</strong> / ${formatCompactMoney(g.target)}</p>
      <div>
        <label class="block text-xs font-semibold mb-1">Contribution Amount ($)</label>
        <input id="contribAmt" type="number" step="1" min="1" required placeholder="250" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Add Funds</button>
      </div>
    </form>
  `, 'max-w-sm');
}

function addGoalFunds(e, id) {
  e.preventDefault();
  const amt = parseFloat(document.getElementById('contribAmt').value) || 0;
  const g = state.goals.find(x => x.id === id);
  if (g) g.saved += amt;
  saveState();
  closeModal();
  renderCurrentPage(false);
  showToast(`Added ${formatCompactMoney(amt)} to ${g.name}!`, 'success');
}

function openGoalFormModal(editId = null) {
  const g = editId ? state.goals.find(x => x.id === editId) : null;
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">${g ? 'Edit Saving Goal' : 'New Saving Goal'}</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveGoalForm(event, '${editId || ''}')" class="p-5 space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">Goal Name</label>
        <input id="gName" required value="${g ? escapeHtml(g.name) : ''}" placeholder="e.g., Emergency Fund" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Target ($)</label>
          <input id="gTarget" type="number" min="1" required value="${g ? g.target : ''}" placeholder="5000" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Saved So Far ($)</label>
          <input id="gSaved" type="number" min="0" required value="${g ? g.saved : 0}" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Image URL (optional)</label>
        <input id="gImage" type="url" value="${g ? escapeHtml(g.image || '') : ''}" placeholder="https://images.unsplash.com/..." class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Save Goal</button>
      </div>
    </form>
  `);
}

function saveGoalForm(e, editId) {
  e.preventDefault();
  const name = document.getElementById('gName').value.trim();
  const target = parseFloat(document.getElementById('gTarget').value) || 100;
  const saved = parseFloat(document.getElementById('gSaved').value) || 0;
  const image = document.getElementById('gImage').value.trim() || 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?auto=format&fit=crop&w=400&q=80';
  if (editId) {
    const idx = state.goals.findIndex(x => x.id === editId);
    if (idx !== -1) state.goals[idx] = { ...state.goals[idx], name, target, saved, image };
    showToast('Goal updated', 'success');
  } else {
    state.goals.push({ id: uid('g'), name, target, saved, deadline: '2027-01-01', category: 'Personal', image });
    showToast('New saving goal created', 'success');
  }
  saveState();
  closeModal();
  renderCurrentPage(false);
}

function deleteGoal(id) {
  openConfirmDialog('Delete Saving Goal?', 'This goal will be removed from your dashboard and savings total.', () => {
    state.goals = state.goals.filter(g => g.id !== id);
    saveState();
    renderCurrentPage(false);
    showToast('Saving goal deleted', 'success');
  });
}

/* =========================================================================
   16. VIEW 5: BUDGET (CHART + FULL CRUD TABLE)
   ========================================================================= */
function renderBudgetView(container) {
  const totalLimit = state.budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = state.budgets.reduce((s, b) => s + b.spent, 0);

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5 animate-stagger">
      <p class="text-sm text-slate-500">Spent <strong class="text-slate-900 dark:text-white">${formatCurrency(totalSpent)}</strong> of ${formatCurrency(totalLimit)} monthly limit</p>
      <button onclick="openBudgetFormModal()" class="h-9 px-4 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-pill-btn flex items-center gap-1.5 cursor-pointer">
        <i data-lucide="plus" class="w-4 h-4"></i> Add Budget Category
      </button>
    </div>

    <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 mb-5 animate-stagger stagger-2">
      <h3 class="text-base font-bold mb-3">Budget Limit vs Actual Spending</h3>
      <div class="h-[220px] w-full"><canvas id="budgetCompareCanvas"></canvas></div>
    </div>

    <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-3">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[620px]">
          <thead>
            <tr class="bg-[#F1FAF6] dark:bg-[#172227] text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
              <th class="py-3 pl-4 rounded-l-xl">Category</th>
              <th class="py-3 px-2">Monthly Limit</th>
              <th class="py-3 px-2">Spent</th>
              <th class="py-3 px-2">Remaining</th>
              <th class="py-3 px-2">Usage</th>
              <th class="py-3 pr-4 rounded-r-xl text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#E4EFEA]/70 dark:divide-[#1F2D33] text-[13px]">
            ${state.budgets.map(b => {
              const rem = b.limit - b.spent;
              const pct = Math.min(100, Math.round((b.spent / Math.max(1, b.limit)) * 100));
              return `
                <tr class="hover:bg-[#F3FAF7]/60 dark:hover:bg-slate-800/40">
                  <td class="py-3 pl-4 font-semibold flex items-center gap-2.5">
                    <span class="w-3 h-3 rounded-full" style="background:${b.color}"></span>
                    ${escapeHtml(b.category)}
                  </td>
                  <td class="py-3 px-2">${formatCurrency(b.limit)}</td>
                  <td class="py-3 px-2 font-bold">${formatCurrency(b.spent)}</td>
                  <td class="py-3 px-2 font-semibold ${rem < 0 ? 'text-rose-600' : 'text-[#059669]'}">${formatCurrency(rem)}</td>
                  <td class="py-3 px-2 w-40">
                    <div class="flex items-center gap-2">
                      <div class="flex-1 h-2 rounded-full bg-[#E6F7F0] dark:bg-emerald-950 overflow-hidden">
                        <div class="h-full rounded-full ${pct > 90 ? 'bg-rose-500' : 'bg-[#059669]'}" style="width:${pct}%"></div>
                      </div>
                      <span class="text-xs font-bold w-9">${pct}%</span>
                    </div>
                  </td>
                  <td class="py-3 pr-4 text-right">
                    <button onclick="openBudgetFormModal('${b.id}')" class="p-1.5 text-slate-400 hover:text-[#059669] cursor-pointer"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                    <button onclick="deleteBudget('${b.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const ctx = document.getElementById('budgetCompareCanvas');
  if (ctx) {
    chartInstances.budgetCompare = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: state.budgets.map(b => b.category),
        datasets: [
          { label: 'Limit', data: state.budgets.map(b => b.limit), backgroundColor: '#A7F3D0', borderRadius: 8 },
          { label: 'Spent', data: state.budgets.map(b => b.spent), backgroundColor: '#059669', borderRadius: 8 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } }, scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(15,23,42,0.06)' } } } }
    });
  }
}

function openBudgetFormModal(editId = null) {
  const b = editId ? state.budgets.find(x => x.id === editId) : null;
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">${b ? 'Edit Budget Category' : 'Add Budget Category'}</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveBudgetForm(event, '${editId || ''}')" class="p-5 space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">Category Name</label>
        <input id="bCat" required value="${b ? escapeHtml(b.category) : ''}" placeholder="e.g., Fitness & Wellness" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Monthly Limit ($)</label>
          <input id="bLimit" type="number" min="1" required value="${b ? b.limit : ''}" placeholder="800" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Spent ($)</label>
          <input id="bSpent" type="number" min="0" required value="${b ? b.spent : 0}" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Save Budget</button>
      </div>
    </form>
  `);
}

function saveBudgetForm(e, editId) {
  e.preventDefault();
  const category = document.getElementById('bCat').value.trim();
  const limit = parseFloat(document.getElementById('bLimit').value) || 100;
  const spent = parseFloat(document.getElementById('bSpent').value) || 0;
  if (editId) {
    const idx = state.budgets.findIndex(x => x.id === editId);
    if (idx !== -1) state.budgets[idx] = { ...state.budgets[idx], category, limit, spent };
    showToast('Budget updated', 'success');
  } else {
    const palette = ['#059669', '#F59E0B', '#0D9488', '#34D399', '#064E3B'];
    state.budgets.push({ id: uid('b'), category, limit, spent, color: palette[state.budgets.length % palette.length] });
    showToast('Budget category added', 'success');
  }
  saveState();
  closeModal();
  renderCurrentPage(false);
}

function deleteBudget(id) {
  openConfirmDialog('Delete Budget Category?', 'This category will be removed from your Budget and Dashboard donut.', () => {
    state.budgets = state.budgets.filter(b => b.id !== id);
    saveState();
    renderCurrentPage(false);
    showToast('Budget category deleted', 'success');
  });
}

/* =========================================================================
   17. VIEW 6: ANALYTICS (AREA CHART, SAVINGS RATE, EXPORT CSV)
   ========================================================================= */
function renderAnalyticsView(container) {
  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5 animate-stagger">
      <div class="inline-flex p-1 rounded-full bg-[#F3FAF7] dark:bg-[#11181C] border border-[#E4EFEA] dark:border-[#1F2D33]">
        ${['7D', '30D', '6M', '1Y'].map(r => `
          <button onclick="state.analyticsRange='${r}'; renderCurrentPage(false);"
            class="px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${state.analyticsRange === r ? 'bg-[#059669] text-white' : 'text-slate-500 hover:text-slate-800'}">${r}</button>
        `).join('')}
      </div>
      <button onclick="exportAnalyticsCSV()" class="h-9 px-4 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] text-xs font-semibold hover:border-[#059669] hover:text-[#059669] flex items-center gap-1.5 cursor-pointer">
        <i data-lucide="download" class="w-3.5 h-3.5"></i> Export CSV
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5">
      <div class="lg:col-span-8 rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-2">
        <h3 class="text-base font-bold mb-3">Cashflow Trend (${state.analyticsRange})</h3>
        <div class="h-[240px] w-full"><canvas id="analyticsLineCanvas"></canvas></div>
      </div>
      <div class="lg:col-span-4 rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 animate-stagger stagger-3">
        <h3 class="text-base font-bold mb-3">Monthly Savings Rate (%)</h3>
        <div class="h-[240px] w-full"><canvas id="analyticsRateCanvas"></canvas></div>
      </div>
    </div>
  `;

  const mult = { '7D': 0.25, '30D': 0.5, '6M': 0.85, '1Y': 1 }[state.analyticsRange] || 1;
  const inc = state.monthlySeries.income.map(v => Math.round(v * mult));
  const exp = state.monthlySeries.expense.map(v => Math.round(v * mult));
  const rates = inc.map((v, i) => Math.max(0, Math.round(((v - exp[i]) / Math.max(1, v)) * 100)));

  const lineCtx = document.getElementById('analyticsLineCanvas');
  if (lineCtx) {
    chartInstances.analyticsLine = new Chart(lineCtx, {
      type: 'line',
      plugins: [verticalCrosshairPlugin],
      data: {
        labels: state.monthlySeries.labels,
        datasets: [
          { label: 'Income', data: inc, borderColor: '#059669', backgroundColor: 'rgba(5,150,105,0.12)', fill: true, tension: 0.4, pointRadius: 4 },
          { label: 'Expense', data: exp, borderColor: '#F59E0B', backgroundColor: 'rgba(245,158,11,0.08)', fill: true, tension: 0.4, pointRadius: 4 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(15,23,42,0.06)' } } } }
    });
  }

  const rateCtx = document.getElementById('analyticsRateCanvas');
  if (rateCtx) {
    chartInstances.analyticsRate = new Chart(rateCtx, {
      type: 'bar',
      data: {
        labels: state.monthlySeries.labels,
        datasets: [{ label: 'Savings %', data: rates, backgroundColor: '#059669', borderRadius: 8 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { max: 50 } } }
    });
  }
}

function exportAnalyticsCSV() {
  const lines = ['Month,Income,Expense,Net'];
  state.monthlySeries.labels.forEach((m, i) => {
    const inc = state.monthlySeries.income[i];
    const exp = state.monthlySeries.expense[i];
    lines.push(`${m},${inc},${exp},${inc - exp}`);
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'heroes_analytics.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported heroes_analytics.csv', 'success');
}

/* =========================================================================
   18. VIEW 7: SETTINGS (PROFILE, THEME, RESET DEFAULT, JSON BACKUP)
   ========================================================================= */
function renderSettingsView(container) {
  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-stagger">
      <form onsubmit="saveProfileSettings(event)" class="lg:col-span-7 rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-6 space-y-4">
        <h3 class="text-base font-bold text-slate-900 dark:text-white">Profile Information</h3>
        <div class="flex items-center gap-4">
          <img id="settingsAvatarPreview" src="${escapeHtml(state.user.avatar || FALLBACK_AVATAR_SVG)}" onerror="this.src='${FALLBACK_AVATAR_SVG}'" class="w-16 h-16 rounded-full object-cover border-2 border-[#059669]" />
          <div class="flex-1">
            <label class="block text-xs font-semibold mb-1">Avatar Image URL</label>
            <input id="setAvatar" type="url" value="${escapeHtml(state.user.avatar)}" oninput="document.getElementById('settingsAvatarPreview').src = this.value || '${FALLBACK_AVATAR_SVG}'"
              class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold mb-1">Full Name</label>
            <input id="setName" required value="${escapeHtml(state.user.name)}" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Email Address</label>
            <input id="setEmail" type="email" required value="${escapeHtml(state.user.email)}" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
          </div>
        </div>
        <div class="pt-2 flex justify-end">
          <button type="submit" class="px-5 py-2.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-pill-btn cursor-pointer">Save Profile</button>
        </div>
      </form>

      <div class="lg:col-span-5 space-y-4">
        <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-6">
          <h3 class="text-base font-bold mb-3">Appearance</h3>
          <div class="flex items-center gap-3">
            <button onclick="setTheme('light')" class="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${state.theme === 'light' ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]' : 'border-[#E4EFEA] dark:border-[#1F2D33]'}">Light Mode</button>
            <button onclick="setTheme('dark')" class="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${state.theme === 'dark' ? 'border-[#059669] bg-emerald-950/60 text-emerald-400' : 'border-[#E4EFEA] dark:border-[#1F2D33]'}">Obsidian Dark</button>
          </div>
        </div>

        <div class="rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-6 space-y-3">
          <h3 class="text-base font-bold">Data Persistence</h3>
          <p class="text-xs text-slate-400">All your Heroes transactions, budgets, and goals are automatically saved in your browser's localStorage.</p>
          <div class="flex flex-wrap gap-2.5 pt-1">
            <button onclick="exportJsonBackup()" class="px-4 py-2 rounded-full border border-[#E4EFEA] dark:border-[#1F2D33] text-xs font-semibold hover:border-[#059669] cursor-pointer">Export JSON Backup</button>
            <button onclick="resetDefaultData()" class="px-4 py-2 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-semibold hover:bg-rose-100 cursor-pointer">Reset Data Default</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function saveProfileSettings(e) {
  e.preventDefault();
  state.user.name = document.getElementById('setName').value.trim();
  state.user.email = document.getElementById('setEmail').value.trim();
  state.user.avatar = document.getElementById('setAvatar').value.trim();
  saveState();
  syncTopbarProfile();
  showToast('Profile settings saved', 'success');
}

function exportJsonBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'heroes_backup.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup downloaded', 'success');
}

function resetDefaultData() {
  openConfirmDialog('Reset All Data to Default?', 'This will restore the original Heroes demo dataset and clear your local edits.', () => {
    localStorage.removeItem(STORAGE_KEY);
    state = structuredClone(DEFAULT_STATE);
    setTheme(state.theme);
    syncTopbarProfile();
    renderCurrentPage(true);
    showToast('Default data restored', 'info');
  }, 'Reset Data', true);
}

/* =========================================================================
   19. VIEW 8: HELP & SUPPORT (FAQ ACCORDION + TICKETS CRUD)
   ========================================================================= */
function renderHelpView(container) {
  const faqs = [
    ['How do charts stay synced with my transactions?', 'Every time you add, edit, or delete a transaction, budget, or saving goal, Heroes recalculates your KPIs and re-renders all charts in real time.'],
    ['Can I click on chart bars or donut slices?', 'Yes! Clicking any month bar in Money Flow or any category slice in the Budget donut filters your Recent Transactions table automatically.'],
    ['Where is my financial data stored?', 'Your data is persisted locally in your browser using localStorage (heroes_finance_v1). You can export a JSON backup or reset to defaults anytime in Settings.']
  ];

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-stagger">
      <div class="lg:col-span-5 rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5 space-y-3">
        <h3 class="text-base font-bold mb-2">Frequently Asked Questions</h3>
        ${faqs.map(([q, a]) => `
          <details class="group rounded-2xl border border-[#E4EFEA] dark:border-[#1F2D33] p-3.5">
            <summary class="text-sm font-semibold cursor-pointer list-none flex items-center justify-between">
              <span>${q}</span>
              <i data-lucide="chevron-down" class="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform"></i>
            </summary>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">${a}</p>
          </details>
        `).join('')}
      </div>

      <div class="lg:col-span-7 rounded-[22px] border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#11181C] p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-bold">Support Tickets</h3>
          <button onclick="openTicketModal()" class="h-8 px-3.5 rounded-full bg-[#059669] text-white text-xs font-semibold cursor-pointer">+ New Ticket</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse min-w-[480px]">
            <thead>
              <tr class="bg-[#F1FAF6] dark:bg-[#172227] text-[11px] font-bold uppercase text-[#059669] dark:text-emerald-400">
                <th class="py-2.5 pl-3.5 rounded-l-xl">Subject</th>
                <th class="py-2.5 px-2">Category</th>
                <th class="py-2.5 px-2">Status</th>
                <th class="py-2.5 pr-3.5 rounded-r-xl text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E4EFEA]/70 dark:divide-[#1F2D33] text-[13px]">
              ${state.tickets.map(tk => `
                <tr>
                  <td class="py-3 pl-3.5 font-semibold">${escapeHtml(tk.subject)}</td>
                  <td class="py-3 px-2 text-slate-500">${escapeHtml(tk.category)}</td>
                  <td class="py-3 px-2">
                    <button onclick="toggleTicketStatus('${tk.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${tk.status === 'Resolved' ? 'bg-[#DCFCE7] text-[#059669]' : 'bg-[#FEF3C7] text-[#D97706]'}">${tk.status}</button>
                  </td>
                  <td class="py-3 pr-3.5 text-right">
                    <button onclick="deleteTicket('${tk.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function openTicketModal() {
  openModal(`
    <div class="p-5 border-b border-[#E4EFEA] dark:border-[#1F2D33] flex items-center justify-between">
      <h3 class="text-base font-bold">Create Sample Ticket</h3>
      <button aria-label="Close dialog" onclick="closeModal()" class="p-1.5 rounded-full text-slate-400 cursor-pointer"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveTicketForm(event)" class="p-5 space-y-4">
      <div>
        <label class="block text-xs font-semibold mb-1">Subject</label>
        <input id="tkSubj" required placeholder="Briefly describe your request" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Category</label>
        <select id="tkCat" class="w-full h-10 px-3 rounded-xl border border-[#E4EFEA] dark:border-[#1F2D33] bg-white dark:bg-[#0B1114] text-sm">
          <option>Cards & Wallets</option><option>Budgeting</option><option>Analytics</option><option>Account</option>
        </select>
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-full border border-[#E4EFEA] text-sm font-semibold cursor-pointer">Cancel</button>
        <button type="submit" class="px-5 py-2 rounded-full bg-[#059669] text-white text-sm font-semibold cursor-pointer">Save Ticket</button>
      </div>
    </form>
  `);
}

function saveTicketForm(e) {
  e.preventDefault();
  state.tickets.unshift({
    id: uid('tk'),
    subject: document.getElementById('tkSubj').value.trim(),
    category: document.getElementById('tkCat').value,
    status: 'Open',
    priority: 'Medium',
    created: new Date().toISOString().slice(0, 10)
  });
  saveState();
  closeModal();
  renderCurrentPage(false);
  showToast('Sample ticket saved in this browser', 'success');
}

function toggleTicketStatus(id) {
  const tk = state.tickets.find(x => x.id === id);
  if (tk) tk.status = tk.status === 'Open' ? 'Resolved' : 'Open';
  saveState();
  renderCurrentPage(false);
}

function deleteTicket(id) {
  state.tickets = state.tickets.filter(x => x.id !== id);
  saveState();
  renderCurrentPage(false);
  showToast('Ticket deleted', 'success');
}

/* =========================================================================
   20. INITIALIZATION & GLOBAL LISTENERS
   ========================================================================= */
document.addEventListener('click', e => {
  const pop = document.getElementById('notifPopover');
  const btn = document.getElementById('notifBtn');
  if (pop && !pop.classList.contains('hidden') && !pop.contains(e.target) && !btn.contains(e.target)) {
    pop.classList.add('hidden');
  }
});

document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openGlobalSearch();
  } else if (e.key === 'Escape') {
    closeModal();
    closeDrawer();
  }
});

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.toggle('dark', state.theme === 'dark');
  updateThemeButtons();
  applySidebarState();
  renderSidebarNav();
  syncTopbarProfile();
  renderCurrentPage(true);
});

// Existing inline handlers in the app shell and view templates call this bridge.
Object.defineProperty(window, 'state', { get: () => state });
Object.assign(window, {
  addGoalFunds, bulkDeleteTx, bulkUpdateTxStatus, clearDrilldown, closeDrawer,
  closeMobileSidebar, closeModal, confirmPauseDemo, cycleDashboardPeriod, deleteBudget,
  deleteGoal, deleteTicket, deleteTransaction, deleteWallet, executeTransfer,
  exportAnalyticsCSV, exportJsonBackup, initMoneyFlowChart, markAllNotificationsRead,
  markNotificationRead, navigateTo, openBudgetFormModal, openGlobalSearch, openGoalFormModal,
  openGoalQuickFundModal, openManageWidgetsModal, openMobileSidebar, openQuickActionModal,
  openTicketModal, openTransactionDrawer, openTransactionModal, openTransferModal,
  openWalletModal, renderCurrentPage, renderDashboardTxTable, resetDefaultData,
  runGlobalSearch, saveBudgetForm, saveGoalForm, saveProfileSettings, saveState,
  saveTicketForm, saveTransactionForm, saveWalletForm, setTheme, sortTable, toggleBudgetSlice,
  toggleMoneyFlowDataset, toggleNotifications, toggleSelectAllTx, toggleSelectTx,
  toggleSidebarCollapse, toggleTicketStatus, toggleTxStatus, resumeDemo, tableUI,
});
