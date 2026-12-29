/* ==========================================================================
   ULTIMATE TRACKER — Production Vanilla JS PWA Client (BFF `/api/*` Layer)
   ZERO Supabase URLs or secrets live in this file.
   ========================================================================== */
(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. THEME COLOR MAPS (Defined at the top before any render functions)
  // -------------------------------------------------------------------------
  const THEME_PRESETS = {
    pink:    { name: 'Pink Rose',     className: 'theme-pink',    hex: '#ec4899', hexDark: '#f472b6', soft: '#fce7f3' },
    amber:   { name: 'Amber Gold',    className: 'theme-amber',   hex: '#f59e0b', hexDark: '#fbbf24', soft: '#fef3c7' },
    emerald: { name: 'Emerald Mint',  className: 'theme-emerald', hex: '#10b981', hexDark: '#34d399', soft: '#d1fae5' },
    purple:  { name: 'Royal Purple',  className: 'theme-purple',  hex: '#a855f7', hexDark: '#c084fc', soft: '#f3e8ff' },
    indigo:  { name: 'Indigo Night',  className: 'theme-indigo',  hex: '#6366f1', hexDark: '#818cf8', soft: '#e0e7ff' },
  };

  const DEFAULT_CATEGORIES = [
    { id: 'mind',   name: 'Mind',            emoji: '🧠', color_theme: 'pink' },
    { id: 'body',   name: 'Body',            emoji: '💪', color_theme: 'amber' },
    { id: 'career', name: 'Career',          emoji: '🚀', color_theme: 'emerald' },
    { id: 'wealth', name: 'Wealth & Skills', emoji: '💰', color_theme: 'purple' },
  ];

  const MILESTONES = [
    { days: 7,   title: '7-Day Starter',      desc: 'Build the initial habit loop', icon: '🌱' },
    { days: 14,  title: '2-Week Momentum',    desc: 'Consistency feels natural',    icon: '🔥' },
    { days: 30,  title: '30-Day Master',      desc: 'Identity-level habit lock-in', icon: '👑' },
    { days: 60,  title: '60-Day Unstoppable', desc: 'Elite top 1% discipline',      icon: '⚡' },
    { days: 100, title: '100-Day Legend',     desc: 'Superhuman consistency',       icon: '🏆' },
  ];

  const API_BASE = String((window.UT_CONFIG && window.UT_CONFIG.API_BASE) || '/api').replace(/\/+$/, '');
  const STORAGE_KEY_DEMO = 'ultimate_tracker_pwa_demo_v2';
  const STORAGE_KEY_THEME = 'ultimate_tracker_theme_v2';
  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LOCAL_USER_ID = '00000000-0000-0000-0000-000000000000';

  // -------------------------------------------------------------------------
  // 2. DATE & UTILITY HELPERS
  // -------------------------------------------------------------------------
  function formatDateKey(dateObj) {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  }
  function getTodayKey() { return formatDateKey(new Date()); }
  function parseDateKey(dk) { const [y, m, d] = String(dk).split('-').map(Number); return new Date(y, m - 1, d); }
  function addDaysToKey(dk, delta) { const dt = parseDateKey(dk); dt.setDate(dt.getDate() + delta); return formatDateKey(dt); }
  function getReadableDate(dk) { return parseDateKey(dk).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function getDayStatus(dk) { const t = getTodayKey(); return dk === t ? 'today' : dk < t ? 'past' : 'future'; }
  function getLastNDates(endDk, count) { const out = []; for (let i = count - 1; i >= 0; i -= 1) out.push(addDaysToKey(endDk, -i)); return out; }
  function getThemePreset(colorTheme) { return THEME_PRESETS[colorTheme] || THEME_PRESETS.indigo; }
  function escapeHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function csvCell(v) { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  // -------------------------------------------------------------------------
  // 3. LOCAL DEMO SEED (Fallback when offline or signed out)
  // -------------------------------------------------------------------------
  function createDemoSeed() {
    const today = getTodayKey();
    const d1 = addDaysToKey(today, -1);
    const d2 = addDaysToKey(today, -2);
    const d3 = addDaysToKey(today, -3);
    const nowIso = new Date().toISOString();

    const tasks = [
      { id: '11111111-1111-4111-8111-000000000001', user_id: LOCAL_USER_ID, category_id: 'mind',   title: 'Meditation (15 min)',   repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000002', user_id: LOCAL_USER_ID, category_id: 'mind',   title: 'Reading (20 pages)',    repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000003', user_id: LOCAL_USER_ID, category_id: 'mind',   title: 'Journaling (1 page)',   repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000004', user_id: LOCAL_USER_ID, category_id: 'mind',   title: 'Focus block (90 min)',  repeat_daily: false, created_date: today, is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000005', user_id: LOCAL_USER_ID, category_id: 'body',   title: 'Gym / Workout',         repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000006', user_id: LOCAL_USER_ID, category_id: 'body',   title: '3L Water',              repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000007', user_id: LOCAL_USER_ID, category_id: 'body',   title: '7h Sleep',              repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000008', user_id: LOCAL_USER_ID, category_id: 'body',   title: 'Clean Diet',            repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000009', user_id: LOCAL_USER_ID, category_id: 'career', title: 'Deep Work (3 hrs)',     repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000010', user_id: LOCAL_USER_ID, category_id: 'career', title: 'Skills / Coding',       repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000011', user_id: LOCAL_USER_ID, category_id: 'wealth', title: 'Budget check',          repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000012', user_id: LOCAL_USER_ID, category_id: 'wealth', title: 'AI learning (45 min)',  repeat_daily: true,  created_date: d3,    is_archived: false, archived_at: null, created_at: nowIso },
      { id: '11111111-1111-4111-8111-000000000013', user_id: LOCAL_USER_ID, category_id: 'wealth', title: 'Finance chapter',       repeat_daily: false, created_date: today, is_archived: false, archived_at: null, created_at: nowIso },
    ];

    const doneMap = {
      [today]: new Set(['01', '02', '03', '05', '06', '07', '09', '10', '11', '12']),
      [d1]:    new Set(['01', '02', '05', '06', '07', '09', '10', '11']),
      [d2]:    new Set(['01', '02', '03', '05', '06', '07', '08', '09', '10', '11', '12']),
      [d3]:    new Set(['01', '02', '03', '05', '07', '08', '09', '10', '12']),
    };

    const daily_task_logs = [];
    const daily_snapshots = [];

    for (const dk of [d3, d2, d1, today]) {
      const done = doneMap[dk];
      const scheduled = tasks.filter((t) => t.repeat_daily || t.created_date === dk);
      let completedCount = 0;
      for (const t of scheduled) {
        const isDone = done.has(t.id.slice(-2));
        if (isDone) completedCount += 1;
        daily_task_logs.push({
          id: generateUuid(),
          user_id: LOCAL_USER_ID,
          task_id: t.id,
          category_id: t.category_id,
          log_date: dk,
          status: isDone ? 'completed' : dk < today ? 'missed' : 'pending',
          completed_at: isDone ? `${dk}T12:00:00.000Z` : null,
          created_at: nowIso,
        });
      }
      const totalCount = scheduled.length;
      daily_snapshots.push({
        user_id: LOCAL_USER_ID,
        snapshot_date: dk,
        total_tasks: totalCount,
        completed_tasks: completedCount,
        completion_pct: totalCount > 0 ? Number(((completedCount / totalCount) * 100).toFixed(2)) : 0,
        updated_at: nowIso,
      });
    }

    return {
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, created_at: nowIso })),
      tasks,
      daily_task_logs,
      daily_snapshots,
    };
  }

  // -------------------------------------------------------------------------
  // 4. STATE
  // -------------------------------------------------------------------------
  const state = {
    backendConfigured: false,
    backendConnected: false,
    apiHealthDb: 'unknown', // 'connected' | 'disconnected' | 'unreachable' | 'unknown'
    redisStatus: 'unknown',
    cacheStatus: null, // 'HIT' | 'MISS'
    user: null,
    mode: 'local', // 'local' | 'api'
    authMode: 'signin',

    loadingInitial: true,
    loadingDashboard: false,
    activeRequests: 0,
    lastSyncedAt: null,

    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    tasks: [],
    logs: [],
    snapshots: [],
    logsByDateTask: new Map(),
    snapshotsByDate: new Map(),
    serverStreaks: null,

    nav: 'dashboard',
    timeframe: 'weekly',
    selectedDate: getTodayKey(),
    theme: (() => { try { return localStorage.getItem(STORAGE_KEY_THEME) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } })(),
    activeModalCatId: null,
    editingTaskId: null,
    filters: { search: '', category: 'all', repeat: 'all', status: 'all' },
  };

  function rebuildIndexes() {
    state.logsByDateTask = new Map();
    for (const l of state.logs) state.logsByDateTask.set(`${l.log_date}|${l.task_id}`, l);
    state.snapshotsByDate = new Map();
    for (const s of state.snapshots) state.snapshotsByDate.set(s.snapshot_date, s);
  }

  function saveLocalDemo() {
    if (state.mode !== 'local') return;
    try {
      localStorage.setItem(STORAGE_KEY_DEMO, JSON.stringify({
        categories: state.categories,
        tasks: state.tasks,
        daily_task_logs: state.logs,
        daily_snapshots: state.snapshots,
      }));
    } catch { /* ignore quota errors */ }
  }

  function loadLocalDemoState() {
    let data = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DEMO);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.daily_task_logs)) data = parsed;
      }
    } catch { /* fallback to seed */ }
    if (!data) data = createDemoSeed();
    state.mode = 'local';
    state.categories = Array.isArray(data.categories) && data.categories.length ? data.categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    state.tasks = data.tasks;
    state.logs = data.daily_task_logs;
    state.snapshots = Array.isArray(data.daily_snapshots) ? data.daily_snapshots : [];
    state.serverStreaks = null;
    state.cacheStatus = null;
    rebuildIndexes();
    recalcLocalSnapshot(getTodayKey());
    saveLocalDemo();
  }

  function applyTheme() {
    const isDark = state.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try { localStorage.setItem(STORAGE_KEY_THEME, state.theme); } catch { /* ignore */ }
    const btn = document.getElementById('theme-quick-btn');
    if (btn) btn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="icon-xs"></i>`;
  }

  // -------------------------------------------------------------------------
  // 5. BFF API CLIENT (Handles 429 Rate Limits & Errors Gracefully)
  // -------------------------------------------------------------------------
  async function apiFetch(path, options = {}) {
    const headers = {
      'X-Timezone-Offset': String(new Date().getTimezoneOffset()),
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    };

    const res = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (options.raw) {
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const err = new Error(errData.error || `Request failed (${res.status})`);
        err.status = res.status;
        err.retryAfter = Number(res.headers.get('Retry-After')) || errData.retryAfter || 0;
        throw err;
      }
      return res;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.retryAfter = Number(res.headers.get('Retry-After')) || data.retryAfter || 0;
      throw err;
    }

    return { data, headers: res.headers, status: res.status };
  }

  function showApiError(err, fallback = 'Request failed. Please try again.') {
    if (err && err.status === 429) {
      const wait = err.retryAfter ? ` Try again in ${err.retryAfter}s.` : ' Please slow down a moment.';
      showToast(`Rate limit reached (429).${wait}`, '⏳', 'error');
      return;
    }
    showToast((err && err.message) || fallback, '⚠️', 'error');
  }

  // -------------------------------------------------------------------------
  // 6. TOAST, SPINNER, MODALS & ICONS
  // -------------------------------------------------------------------------
  let toastTimer = null;
  let confirmCallback = null;

  function showToast(msg, icon = '✨', variant = 'default') {
    const el = document.getElementById('toast');
    const ic = document.getElementById('toast-icon');
    const tx = document.getElementById('toast-text');
    if (!el || !ic || !tx) return;
    ic.textContent = icon;
    tx.textContent = msg;
    el.classList.toggle('toast-error', variant === 'error');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function showLockedToast(status) {
    showToast(
      status === 'past'
        ? 'Past days are locked. Tasks can only be completed on their actual day.'
        : 'Future days are locked until that day arrives.',
      '🔒'
    );
  }

  function beginLoading(text = 'Syncing...') {
    state.activeRequests += 1;
    const pill = document.getElementById('loading-pill');
    const tx = document.getElementById('loading-text');
    const btn = document.getElementById('sync-btn');
    if (tx) tx.textContent = text;
    if (pill) pill.classList.remove('hidden');
    if (btn) btn.classList.add('spinning');
  }

  function endLoading() {
    state.activeRequests = Math.max(0, state.activeRequests - 1);
    if (state.activeRequests === 0) {
      const pill = document.getElementById('loading-pill');
      const btn = document.getElementById('sync-btn');
      if (pill) pill.classList.add('hidden');
      if (btn) btn.classList.remove('spinning');
    }
  }

  function openConfirmModal(title, message, onConfirm, label = 'Confirm') {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    document.getElementById('confirm-action-btn').textContent = label;
    confirmCallback = onConfirm;
    document.getElementById('confirm-modal').classList.remove('hidden');
  }
  function closeConfirmModal() {
    document.getElementById('confirm-modal').classList.add('hidden');
    confirmCallback = null;
  }

  function openAuthModal(mode = 'signin') {
    state.authMode = mode;
    const errEl = document.getElementById('auth-error');
    if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
    syncAuthTabs();
    document.getElementById('auth-modal').classList.remove('hidden');
    refreshIcons();
  }
  function closeAuthModal() { document.getElementById('auth-modal').classList.add('hidden'); }
  function syncAuthTabs() {
    document.querySelectorAll('.auth-tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === state.authMode));
    const btn = document.getElementById('auth-submit-btn');
    const pw = document.getElementById('auth-password');
    if (btn) btn.textContent = state.authMode === 'signup' ? 'Create Account' : 'Sign In';
    if (pw) pw.autocomplete = state.authMode === 'signup' ? 'new-password' : 'current-password';
  }
  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
  }

  // -------------------------------------------------------------------------
  // 7. SHIMMER SKELETON LOADERS
  // -------------------------------------------------------------------------
  function renderSkeletonDashboard() {
    return `
      <div class="view-stack" aria-busy="true" aria-label="Loading dashboard">
        <section class="card card-hero skeleton-hero">
          <div style="display:flex;justify-content:space-between;">
            <div class="skeleton skeleton-line" style="width:96px;"></div>
            <div class="skeleton skeleton-line" style="width:72px;"></div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="skeleton skeleton-title"></div>
            <div class="skeleton skeleton-pill"></div>
          </div>
          <div class="skeleton skeleton-bar"></div>
          <div class="skeleton skeleton-line" style="width:65%;"></div>
        </section>

        <section>
          <div class="skeleton skeleton-line" style="width:170px;margin-bottom:10px;"></div>
          <div class="categories-grid">
            ${Array.from({ length: 4 }, () => `
              <div class="skeleton-cat-card">
                <div style="display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;">
                    <div class="skeleton skeleton-line" style="width:62%;"></div>
                    <div class="skeleton skeleton-line" style="width:22%;"></div>
                  </div>
                  <div class="skeleton skeleton-line-sm" style="width:48%;"></div>
                  <div style="display:flex;gap:5px;margin-top:4px;">
                    ${Array.from({ length: 4 }, () => `<div class="skeleton" style="width:10px;height:10px;border-radius:999px;"></div>`).join('')}
                  </div>
                </div>
                <div class="skeleton" style="height:36px;width:100%;"></div>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="card">
          <div class="skeleton skeleton-line" style="width:140px;margin-bottom:12px;"></div>
          <div class="skeleton skeleton-chart"></div>
        </section>
      </div>
    `;
  }

  function renderSkeletonHabits() {
    return `
      <div class="view-stack" aria-busy="true" aria-label="Loading habits">
        <div class="skeleton skeleton-line" style="width:130px;height:22px;"></div>
        <div class="card" style="display:flex;flex-direction:column;gap:10px;">
          <div class="skeleton" style="height:36px;width:100%;"></div>
          <div style="display:flex;gap:6px;">
            ${Array.from({ length: 4 }, () => `<div class="skeleton skeleton-pill" style="width:74px;"></div>`).join('')}
          </div>
        </div>
        ${Array.from({ length: 2 }, () => `
          <section class="card" style="display:flex;flex-direction:column;gap:10px;">
            <div class="skeleton skeleton-line" style="width:120px;height:18px;"></div>
            <div class="skeleton skeleton-task-row"></div>
            <div class="skeleton skeleton-task-row"></div>
            <div class="skeleton skeleton-task-row"></div>
          </section>
        `).join('')}
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // 8. METRICS & SELECTORS
  // -------------------------------------------------------------------------
  function getCategory(catId) { return state.categories.find((c) => c.id === catId) || DEFAULT_CATEGORIES[0]; }
  function getActiveTasks() { return state.tasks.filter((t) => !t.is_archived); }
  function getTasksForDate(dk, catId = null) {
    return getActiveTasks().filter((t) => (!catId || t.category_id === catId) && (t.repeat_daily || t.created_date === dk));
  }
  function getLogEntry(taskId, dk) { return state.logsByDateTask.get(`${dk}|${taskId}`) || null; }
  function isTaskDone(taskId, dk) { const e = getLogEntry(taskId, dk); return Boolean(e && e.status === 'completed'); }
  function getCategoryStats(catId, dk = state.selectedDate) {
    const tasks = getTasksForDate(dk, catId);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskDone(t.id, dk)).length;
    return { tasks, done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }
  function computeDayStats(dk) {
    const snap = state.snapshotsByDate.get(dk);
    if (dk < getTodayKey() && snap) {
      return { done: Number(snap.completed_tasks) || 0, total: Number(snap.total_tasks) || 0, pct: Math.round(Number(snap.completion_pct) || 0) };
    }
    const tasks = getTasksForDate(dk);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskDone(t.id, dk)).length;
    return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }
  function getRollingStats(endDk, numDays) {
    let done = 0; let total = 0;
    for (let i = numDays - 1; i >= 0; i -= 1) {
      const ds = computeDayStats(addDaysToKey(endDk, -i));
      done += ds.done; total += ds.total;
    }
    return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }
  function computeLocalStreaks() {
    const today = getTodayKey();
    const dates = new Set();
    for (const l of state.logs) if (l.status === 'completed' && l.log_date <= today) dates.add(l.log_date);
    for (const s of state.snapshots) if (Number(s.completed_tasks) > 0 && s.snapshot_date <= today) dates.add(s.snapshot_date);
    const sorted = [...dates].sort();
    if (!sorted.length) return { current: 0, longest: 0 };
    let current = 0;
    let cursor = dates.has(today) ? today : addDaysToKey(today, -1);
    while (dates.has(cursor)) { current += 1; cursor = addDaysToKey(cursor, -1); }
    let longest = 0; let run = 0; let prev = null;
    for (const dk of sorted) { run = prev && addDaysToKey(prev, 1) === dk ? run + 1 : 1; if (run > longest) longest = run; prev = dk; }
    return { current, longest: Math.max(longest, current) };
  }
  function getStreaks() { return state.serverStreaks || computeLocalStreaks(); }
  function recalcLocalSnapshot(dk) {
    const tasks = getTasksForDate(dk);
    const total = tasks.length;
    const completed = tasks.filter((t) => isTaskDone(t.id, dk)).length;
    const snap = {
      user_id: state.user ? state.user.id : LOCAL_USER_ID,
      snapshot_date: dk,
      total_tasks: total,
      completed_tasks: completed,
      completion_pct: total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0,
      updated_at: new Date().toISOString(),
    };
    const idx = state.snapshots.findIndex((s) => s.snapshot_date === dk);
    if (idx !== -1) state.snapshots[idx] = snap; else state.snapshots.push(snap);
    state.snapshotsByDate.set(dk, snap);
  }
  function heatLevel(pct) { return pct >= 90 ? 3 : pct >= 55 ? 2 : pct > 0 ? 1 : 0; }

  // -------------------------------------------------------------------------
  // 9. DATA LOADING VIA BFF (`/api/dashboard`)
  // -------------------------------------------------------------------------
  async function loadDashboardFromApi({ silent = false } = {}) {
    if (state.mode !== 'api' || !state.user) return;
    if (!silent) {
      state.loadingDashboard = true;
      renderMain();
    }
    beginLoading('Loading dashboard...');
    try {
      const qs = `?date=${encodeURIComponent(state.selectedDate)}&range=${encodeURIComponent(state.timeframe)}`;
      const { data, headers } = await apiFetch(`/dashboard${qs}`);
      state.cacheStatus = headers.get('X-Cache') || null;
      state.categories = Array.isArray(data.categories) && data.categories.length ? data.categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.tasks = Array.isArray(data.tasks) ? data.tasks : [];
      state.logs = Array.isArray(data.daily_task_logs) ? data.daily_task_logs : [];
      state.snapshots = Array.isArray(data.daily_snapshots) ? data.daily_snapshots : [];
      state.serverStreaks = data.streaks || null;
      state.lastSyncedAt = new Date().toISOString();
      rebuildIndexes();
      if (!silent) showToast(state.cacheStatus === 'HIT' ? 'Loaded instantly from Redis cache' : 'Synced with Supabase', state.cacheStatus === 'HIT' ? '⚡' : '☁️');
    } catch (err) {
      if (err.status === 401) {
        state.user = null;
        loadLocalDemoState();
        openAuthModal('signin');
      } else {
        showApiError(err, 'Failed to fetch dashboard.');
      }
    } finally {
      state.loadingDashboard = false;
      endLoading();
      renderAll();
    }
  }

  // -------------------------------------------------------------------------
  // 10. SVG CHART & TASK ROW RENDERERS
  // -------------------------------------------------------------------------
  function buildWeeklyPulseSVG(endDk) {
    const dates = getLastNDates(endDk, 7);
    const pts = dates.map((dk) => ({ dk, label: DAY_LABELS[parseDateKey(dk).getDay()], val: computeDayStats(dk).pct }));
    const w = 360, h = 114, pl = 34, pr = 14, pt = 14, pb = 22, cw = w - pl - pr, ch = h - pt - pb;
    const coords = pts.map((p, i) => ({ ...p, x: pl + (i / (pts.length - 1)) * cw, y: pt + ch - (Math.min(100, Math.max(0, p.val)) / 100) * ch }));
    let lineD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i += 1) {
      const cx = ((coords[i].x + coords[i + 1].x) / 2).toFixed(1);
      lineD += ` C ${cx} ${coords[i].y.toFixed(1)}, ${cx} ${coords[i + 1].y.toFixed(1)}, ${coords[i + 1].x.toFixed(1)} ${coords[i + 1].y.toFixed(1)}`;
    }
    const base = pt + ch;
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${base} L ${coords[0].x.toFixed(1)} ${base} Z`;
    const grid = [100, 50, 0].map((v) => {
      const y = pt + ch - (v / 100) * ch;
      return `<line x1="${pl}" y1="${y}" x2="${w - pr}" y2="${y}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3 3"/><text x="${pl - 6}" y="${y + 3}" text-anchor="end" font-size="8.5" fill="currentColor" opacity="0.65" font-weight="600">${v}%</text>`;
    }).join('');
    const labels = coords.map((c, i) => `<text x="${c.x.toFixed(1)}" y="${h - 5}" text-anchor="middle" font-size="8.5" fill="currentColor" opacity="${i === 6 ? 1 : 0.6}" font-weight="${i === 6 ? 800 : 600}">${c.label}</text>`).join('');
    const dots = coords.map((c, i) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${i === 6 ? 3.5 : 2.2}" fill="#6366f1" stroke="var(--bg-card)" stroke-width="1.5"><title>${c.dk}: ${c.val}%</title></circle>`).join('');
    const last = coords[coords.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" class="pulse-svg" role="img" aria-label="Weekly completion trend"><defs><linearGradient id="pulseAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6366f1" stop-opacity="0.32"/><stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.02"/></linearGradient></defs>${grid}<path d="${areaD}" fill="url(#pulseAreaGrad)"/><path d="${lineD}" fill="none" stroke="#6366f1" stroke-width="2.4" stroke-linecap="round"/><circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="6" fill="#6366f1" fill-opacity="0.2"/>${dots}${labels}</svg>`;
  }

  function renderTaskRow(task, dk, { allowEdit = false } = {}) {
    const cat = getCategory(task.category_id);
    const theme = getThemePreset(cat.color_theme);
    const dayStatus = getDayStatus(dk);
    const locked = dayStatus !== 'today';
    const done = isTaskDone(task.id, dk);

    if (allowEdit && state.editingTaskId === task.id) {
      return `
        <form class="edit-task-form" data-form="edit-task" data-task-id="${escapeHtml(task.id)}">
          <input type="text" class="input" name="title" value="${escapeHtml(task.title)}" maxlength="120" required autofocus />
          <div class="edit-task-actions">
            <label class="checkbox-label"><input type="checkbox" name="repeat_daily" ${task.repeat_daily ? 'checked' : ''} /><span>Repeat Daily</span></label>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-action="cancel-edit">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save</button>
            </div>
          </div>
        </form>
      `;
    }

    const badge = dayStatus === 'past'
      ? (done ? `<span class="task-badge badge-done">Done</span>` : `<span class="task-badge badge-missed">🔒 Missed</span>`)
      : dayStatus === 'future'
        ? `<span class="task-badge badge-scheduled">🔒 Scheduled</span>`
        : '';

    return `
      <div class="task-row ${theme.className} ${locked && !done ? 'is-locked-incomplete' : ''}">
        <button type="button" class="task-check-btn" data-action="toggle-task" data-task-id="${escapeHtml(task.id)}">
          <span class="check-box ${done ? 'checked' : locked ? 'locked' : ''}">
            ${done ? `<i data-lucide="check" class="icon-xs"></i>` : locked ? `<i data-lucide="lock" class="icon-xxs"></i>` : ''}
          </span>
          <span class="task-content">
            <span class="task-title-row">
              <span class="task-title ${done ? 'done' : ''}">${escapeHtml(task.title)}</span>${badge}
            </span>
            <span class="task-meta">${task.repeat_daily ? 'Repeats daily' : `Once • ${escapeHtml(task.created_date)}`}</span>
          </span>
        </button>
        <div class="task-controls">
          <button type="button" class="repeat-toggle ${task.repeat_daily ? 'is-daily' : ''}" data-action="toggle-repeat" data-task-id="${escapeHtml(task.id)}">
            <i data-lucide="repeat" class="icon-xxs"></i><span>${task.repeat_daily ? 'Daily' : 'Once'}</span>
          </button>
          ${allowEdit ? `<button type="button" class="task-icon-btn" data-action="start-edit" data-task-id="${escapeHtml(task.id)}" aria-label="Edit"><i data-lucide="pencil" class="icon-xs"></i></button>` : ''}
          <button type="button" class="task-icon-btn danger" data-action="archive-task" data-task-id="${escapeHtml(task.id)}" aria-label="Archive"><i data-lucide="archive" class="icon-xs"></i></button>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // 11. VIEWS
  // -------------------------------------------------------------------------
  function renderDashboardView() {
    if (state.loadingInitial || state.loadingDashboard) return renderSkeletonDashboard();
    const dk = state.selectedDate;
    const dayStatus = getDayStatus(dk);
    const day = computeDayStats(dk);
    const week = getRollingStats(dk, 7);
    const prevWeek = getRollingStats(addDaysToKey(dk, -7), 7);
    const month = getRollingStats(dk, 30);
    const year = getRollingStats(dk, 365);
    const streaks = getStreaks();

    let done = day.done, total = day.total, pct = day.pct, delta = day.pct - computeDayStats(addDaysToKey(dk, -1)).pct, cmp = 'vs yesterday', label = dayStatus === 'today' ? 'habits completed today' : `habits completed on ${getReadableDate(dk)}`;
    if (state.timeframe === 'weekly') { done = week.done; total = week.total; pct = week.pct; delta = prevWeek.total ? week.pct - prevWeek.pct : week.pct; cmp = 'vs prior 7d'; label = 'habits completed in the last 7 days'; }
    else if (state.timeframe === 'monthly') { done = month.done; total = month.total; pct = month.pct; delta = month.pct; cmp = '30-day rate'; label = 'habits completed in the last 30 days'; }
    else if (state.timeframe === 'yearly') { done = year.done; total = year.total; pct = year.pct; delta = year.pct; cmp = '365-day rate'; label = 'habits completed in the last 365 days'; }

    const badge = pct >= 100 && total > 0 ? { text: 'SUPERHUMAN', icon: '⚡', cls: 'superhuman' } : pct >= 70 ? { text: 'ON TRACK', icon: '🎯', cls: 'ontrack' } : { text: 'NEEDS FOCUS', icon: '🌱', cls: 'focus' };
    const nextMs = streaks.longest < 30 ? 30 : Math.ceil((streaks.longest + 1) / 30) * 30;
    const weekDates = getLastNDates(dk, 7);
    const heatDates = getLastNDates(dk, 25);

    const cards = state.categories.map((cat) => {
      const th = getThemePreset(cat.color_theme);
      const cs = getCategoryStats(cat.id, dk);
      const dots = cs.tasks.slice(0, 6).map((t) => `<span class="cat-dot ${isTaskDone(t.id, dk) ? 'done' : dayStatus === 'past' ? 'missed' : ''}"></span>`).join('') + (cs.tasks.length > 6 ? `<span class="cat-dot-more">+${cs.tasks.length - 6}</span>` : '');
      const preview = cs.tasks.slice(0, 4).map((t) => `<span class="cat-preview-item ${isTaskDone(t.id, dk) ? 'done' : ''}"><span class="cat-preview-dot"></span><span class="cat-preview-text">${escapeHtml(t.title)}</span></span>`).join('');
      const bars = weekDates.map((d, i) => `<div class="mini-bar-col"><div class="mini-bar-track"><div class="mini-bar-fill ${i === 6 ? 'today' : ''}" style="height:${Math.max(10, getCategoryStats(cat.id, d).pct)}%"></div></div><span class="mini-bar-day">${DAY_SHORT[parseDateKey(d).getDay()]}</span></div>`).join('');
      const heat = heatDates.map((d) => `<span class="heat-cell lvl-${heatLevel(getCategoryStats(cat.id, d).pct)}" title="${d}"></span>`).join('');
      return `<article class="category-card ${th.className}" role="button" tabindex="0" data-action="open-category" data-cat-id="${escapeHtml(cat.id)}"><div><div class="cat-top"><div class="cat-title-wrap"><span class="cat-emoji">${cat.emoji}</span><h3 class="cat-name">${escapeHtml(cat.name.toUpperCase())}</h3></div><span class="cat-pct">${cs.pct}%</span></div><div class="cat-meta-row"><span class="cat-fraction">${cs.done} / ${cs.total} ${dayStatus === 'today' ? 'today' : dayStatus === 'past' ? 'done' : 'sched.'}</span><span class="cat-action-chip">${dayStatus === 'past' ? '🔒 View' : '+ Manage'}</span></div><div class="cat-dots">${dots || `<span class="cat-fraction">No tasks</span>`}</div><div class="cat-task-preview">${preview}</div></div><div class="cat-charts-row"><div class="mini-bars">${bars}</div><div class="mini-heat-grid">${heat}</div></div></article>`;
    }).join('');

    return `
      <div class="view-stack">
        <section class="card card-hero">
          <div class="hero-top">
            <span class="section-label">Overall Score</span>
            <div style="display:flex;align-items:center;gap:6px;">
              ${state.cacheStatus ? `<span class="cache-badge ${state.cacheStatus === 'HIT' ? 'hit' : ''}">Cache: ${state.cacheStatus}</span>` : ''}
              <span class="section-label" style="text-transform:capitalize;">${escapeHtml(state.timeframe)}</span>
            </div>
          </div>
          <div class="hero-score-row">
            <span class="hero-score-value">${pct}%</span>
            <span class="status-badge ${badge.cls}"><span>${badge.icon}</span><span>${badge.text}</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill progress-fill-hero" style="width:${Math.min(100, Math.max(pct > 0 ? 4 : 0, pct))}%"></div></div>
          <p class="hero-summary"><strong>${done} / ${total}</strong> ${escapeHtml(label)}</p>
          <div class="hero-meta"><span class="${delta >= 0 ? 'text-positive' : 'text-negative'}">${delta >= 0 ? '+' : ''}${delta}% ${cmp}</span><span class="text-muted-sep">•</span><span>${streaks.current}-day streak 🔥</span></div>
        </section>
        <section>
          <div class="section-header-row"><h2 class="section-label">Life Pillars — Tap any card to manage</h2></div>
          <div class="categories-grid">${cards}</div>
        </section>
        <section class="card">
          <div class="section-header-row" style="margin-bottom:8px;"><h3 class="section-label" style="color:var(--text-primary);">Weekly Pulse & Trends</h3><span class="live-pill">Live</span></div>
          ${buildWeeklyPulseSVG(dk)}
        </section>
        <section class="card card-interactive" role="button" tabindex="0" data-action="nav" data-nav="streaks">
          <div class="section-header-row" style="margin-bottom:2px;"><h3 class="section-label" style="color:var(--text-primary);">Streak Progress</h3><span class="section-label">View all →</span></div>
          <div class="streak-stats-row"><span class="streak-strong">🔥 ${streaks.current} Current • ${streaks.longest} Best</span><span class="streak-next">Next: ${nextMs} Days</span></div>
          <div class="progress-track progress-track-sm"><div class="progress-fill progress-fill-streak" style="width:${Math.min(100, Math.round((streaks.longest / nextMs) * 100))}%"></div></div>
        </section>
      </div>
    `;
  }

  function renderHabitsFilteredHtml() {
    const dk = state.selectedDate;
    const dayStatus = getDayStatus(dk);
    const q = state.filters.search.trim().toLowerCase();
    const { category, repeat, status } = state.filters;
    const cats = category === 'all' ? state.categories : state.categories.filter((c) => c.id === category);

    const blocks = cats.map((cat) => {
      const th = getThemePreset(cat.color_theme);
      const list = getTasksForDate(dk, cat.id).filter((t) => {
        if (q && !`${t.title} ${cat.name}`.toLowerCase().includes(q)) return false;
        if (repeat === 'daily' && !t.repeat_daily) return false;
        if (repeat === 'once' && t.repeat_daily) return false;
        const done = isTaskDone(t.id, dk);
        if (status === 'done' && !done) return false;
        if (status === 'pending' && done) return false;
        return true;
      });
      if ((q || repeat !== 'all' || status !== 'all') && list.length === 0) return '';
      const cs = getCategoryStats(cat.id, dk);
      return `
        <section class="card ${th.className}">
          <div class="cat-card-header">
            <div class="cat-card-title-group"><span class="cat-avatar">${cat.emoji}</span><div><h3 style="font-size:13.5px;font-weight:800;">${escapeHtml(cat.name.toUpperCase())}</h3><p style="font-size:10.5px;font-weight:600;color:var(--text-muted);">${cs.done} / ${cs.total} (${cs.pct}%)</p></div></div>
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-category" data-cat-id="${escapeHtml(cat.id)}">Manage</button>
          </div>
          <div class="task-list">${list.length ? list.map((t) => renderTaskRow(t, dk, { allowEdit: true })).join('') : `<p class="empty-state" style="padding:12px;">No habits scheduled for this day.</p>`}</div>
          ${dayStatus !== 'past'
            ? `<form class="quick-add-form" data-form="add-task" data-cat-id="${escapeHtml(cat.id)}"><div class="quick-add-row"><input type="text" class="input" name="title" placeholder="Quick add..." maxlength="120" required /><label class="quick-add-daily"><input type="checkbox" name="repeat_daily" checked /><span>Daily</span></label><button type="submit" class="btn btn-cat btn-sm" style="width:auto;padding-inline:12px;">+ Add</button></div></form>`
            : `<p class="locked-note"><i data-lucide="lock" class="icon-xxs"></i><span>Past day is read-only.</span></p>`}
        </section>
      `;
    }).filter(Boolean).join('');

    return blocks || `<div class="card empty-state">No habits match your filters.</div>`;
  }

  function renderHabitsView() {
    if (state.loadingInitial || state.loadingDashboard) return renderSkeletonHabits();
    const chips = [{ id: 'all', label: 'All Pillars' }, ...state.categories.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}` }))]
      .map((c) => `<button type="button" class="filter-chip ${state.filters.category === c.id ? 'active' : ''}" data-action="filter-cat" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>`).join('');
    return `
      <div class="view-stack">
        <div><h2 class="page-heading">Habits</h2><p class="page-subtitle">Soft-delete archiving keeps all historical completions intact.</p></div>
        <div class="card" style="padding:12px;display:flex;flex-direction:column;gap:10px;">
          <div class="search-wrap"><i data-lucide="search" class="icon-xs search-icon"></i><input type="search" id="habits-search-input" class="input search-input" placeholder="Search habits..." value="${escapeHtml(state.filters.search)}" /></div>
          <div class="filter-scroll">${chips}</div>
          <div class="filter-select-row">
            <select id="habits-repeat-filter" class="select"><option value="all" ${state.filters.repeat === 'all' ? 'selected' : ''}>All Frequencies</option><option value="daily" ${state.filters.repeat === 'daily' ? 'selected' : ''}>Daily Only</option><option value="once" ${state.filters.repeat === 'once' ? 'selected' : ''}>One-Time Only</option></select>
            <select id="habits-status-filter" class="select"><option value="all" ${state.filters.status === 'all' ? 'selected' : ''}>All Statuses</option><option value="done" ${state.filters.status === 'done' ? 'selected' : ''}>Completed</option><option value="pending" ${state.filters.status === 'pending' ? 'selected' : ''}>Pending</option></select>
          </div>
        </div>
        <div id="habits-list-container" style="display:flex;flex-direction:column;gap:14px;">${renderHabitsFilteredHtml()}</div>
      </div>
    `;
  }

  function renderAnalyticsView() {
    if (state.loadingInitial || state.loadingDashboard) return renderSkeletonDashboard();
    const dk = state.selectedDate;
    const day = computeDayStats(dk);
    const week = getRollingStats(dk, 7);
    const month = getRollingStats(dk, 30);
    const archivedCount = state.tasks.filter((t) => t.is_archived).length;
    const bars = state.categories.map((cat) => {
      const p = getThemePreset(cat.color_theme);
      const cs = getCategoryStats(cat.id, dk);
      return `<div><div class="breakdown-top"><span>${cat.emoji} ${escapeHtml(cat.name)}</span><span style="color:${p.hex};">${cs.pct}% (${cs.done}/${cs.total})</span></div><div class="progress-track progress-track-sm" style="height:10px;margin-top:0;"><div class="progress-fill" style="width:${Math.max(cs.pct > 0 ? 4 : 0, cs.pct)}%;background:${p.hex};"></div></div></div>`;
    }).join('');
    return `
      <div class="view-stack">
        <div><h2 class="page-heading">Historical Analytics</h2><p class="page-subtitle">Single-RPC aggregation via PostgreSQL + Upstash Redis cache.</p></div>
        <div class="stats-grid-2">
          <div class="card"><span class="section-label">Selected Day</span><p class="stat-value">${day.pct}%</p><p class="stat-hint text-positive">${day.done}/${day.total} done</p></div>
          <div class="card"><span class="section-label">7-Day Average</span><p class="stat-value">${week.pct}%</p><p class="stat-hint">${week.done}/${week.total} logged</p></div>
          <div class="card"><span class="section-label">30-Day Rate</span><p class="stat-value">${month.pct}%</p><p class="stat-hint">${state.snapshots.length} snapshots</p></div>
          <div class="card"><span class="section-label">Preserved Logs</span><p class="stat-value">${state.logs.length}</p><p class="stat-hint">${archivedCount} archived tasks</p></div>
        </div>
        <section class="card"><h3 class="section-label" style="color:var(--text-primary);margin-bottom:14px;">Category Breakdown</h3><div class="breakdown-list">${bars}</div></section>
        <section class="card"><div class="section-header-row" style="margin-bottom:8px;"><h3 class="section-label" style="color:var(--text-primary);">7-Day Completion Trend</h3><span class="live-pill">RPC + Cache</span></div>${buildWeeklyPulseSVG(dk)}</section>
      </div>
    `;
  }

  function renderStreaksView() {
    const streaks = getStreaks();
    const today = getTodayKey();
    const calDates = getLastNDates(today, 35);
    const spacers = Array.from({ length: parseDateKey(calDates[0]).getDay() }, () => `<span></span>`).join('');
    const cells = calDates.map((d) => {
      const ds = computeDayStats(d);
      return `<button type="button" class="cal-cell lvl-${heatLevel(ds.pct)} ${d === today ? 'is-today' : ''}" data-action="select-date" data-date="${d}" title="${d}: ${ds.done}/${ds.total}">${parseDateKey(d).getDate()}</button>`;
    }).join('');
    const msCards = MILESTONES.map((m) => {
      const ok = streaks.longest >= m.days;
      const pct = Math.min(100, Math.round((streaks.longest / m.days) * 100));
      return `<div class="card milestone-card ${ok ? 'unlocked' : ''}"><div class="milestone-icon">${m.icon}</div><div class="milestone-body"><div class="milestone-top"><span class="milestone-title">${escapeHtml(m.title)}</span><span class="task-badge ${ok ? 'badge-done' : ''}" style="${ok ? '' : 'background:var(--bg-subtle);color:var(--text-muted);'}">${ok ? 'UNLOCKED' : `${pct}%`}</span></div><p class="milestone-desc">${escapeHtml(m.desc)}</p><div class="progress-track progress-track-sm"><div class="progress-fill" style="width:${pct}%;background:${ok ? 'var(--success)' : 'var(--accent)'};"></div></div></div></div>`;
    }).join('');
    return `
      <div class="view-stack">
        <section class="card streak-hero"><span class="streak-hero-kicker">Active Consistency Streak</span><div class="streak-hero-row"><div><p class="streak-hero-val">${streaks.current} Days 🔥</p><p class="streak-hero-sub">Best streak: <strong>${streaks.longest} days</strong></p></div><span class="streak-hero-pill">${state.snapshots.length} snapshots</span></div></section>
        <section class="card"><div class="section-header-row" style="margin-bottom:4px;"><h3 class="section-label" style="color:var(--text-primary);">35-Day Streak Calendar</h3><span class="section-label">Tap any day</span></div><div class="calendar-heat-grid">${DAY_SHORT.map((d) => `<span class="cal-day-header">${d}</span>`).join('')}${spacers}${cells}</div></section>
        <section style="display:flex;flex-direction:column;gap:10px;"><h3 class="section-label">Milestones</h3>${msCards}</section>
      </div>
    `;
  }

  function renderSettingsView() {
    const isDark = state.theme === 'dark';
    const isApi = state.mode === 'api' && Boolean(state.user);
    const dbConnected = state.apiHealthDb === 'connected';
    const badge = dbConnected
      ? `<span class="day-badge badge-today">Connected to Supabase (Server API)</span>`
      : `<span class="day-badge badge-future">Local Demo Mode</span>`;
    const desc = isApi
      ? `Signed in as ${escapeHtml(state.user.email || state.user.id)}. All requests run through /api/*.`
      : dbConnected
        ? 'Server API is connected to Supabase PostgreSQL. Sign in or sign up to sync your account.'
        : 'Server /api/health is unreachable. Running offline in localStorage Demo Mode.';
    return `
      <div class="view-stack">
        <div><h2 class="page-heading">Settings</h2><p class="page-subtitle">Theme, server security status, backups, and PWA controls.</p></div>
        <section class="card">
          <div class="settings-row"><div><h3 class="settings-title">Dark Mode</h3><p class="settings-desc">Cream light or midnight dark appearance.</p></div><button type="button" class="switch-btn ${isDark ? 'on' : ''}" data-action="toggle-theme" role="switch" aria-checked="${isDark}"><span class="switch-thumb"></span></button></div>
        </section>
        <section class="card">
          <div class="settings-row"><div><h3 class="settings-title">Backend BFF Status</h3><p class="settings-desc">${desc}</p></div>${badge}</div>
          <div class="mono-box">DB: ${escapeHtml(state.apiHealthDb)} • Redis: ${escapeHtml(state.redisStatus)} • Cache: ${escapeHtml(state.cacheStatus || 'N/A')}${state.lastSyncedAt ? ` • Synced: ${new Date(state.lastSyncedAt).toLocaleTimeString()}` : ''}</div>
          <div class="settings-btn-row">
            ${isApi ? `<button type="button" class="btn btn-secondary btn-sm" data-action="sign-out">Sign Out</button>` : dbConnected ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-auth">Sign In / Sign Up</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-action="sync"><i data-lucide="refresh-cw" class="icon-xxs"></i><span>Refresh</span></button>
          </div>
        </section>
        <section class="card lock-banner">
          <div class="settings-row"><div><h3 class="settings-title">🔒 Strict Server Day-Lock</h3><p class="settings-desc">Enforced server-side in <code>/api/logs/toggle</code> (HTTP 403) using your timezone offset.</p></div><span class="day-badge" style="background:var(--accent);color:#fff;">ON</span></div>
        </section>
        <section class="card">
          <h3 class="settings-title">Export Full History (CSV / JSON)</h3>
          <p class="settings-desc">Streams all tasks (including archived), logs, and snapshots via <code>/api/export</code>.</p>
          <div class="settings-btn-row">
            <button type="button" class="btn btn-primary btn-sm" data-action="export-csv"><i data-lucide="file-spreadsheet" class="icon-xxs"></i><span>Export CSV</span></button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-json"><i data-lucide="download" class="icon-xxs"></i><span>Export JSON</span></button>
          </div>
        </section>
        ${state.mode === 'local' ? `<section class="card danger-card"><h3 class="settings-title" style="color:var(--danger-text);">Reset Demo Data</h3><p class="settings-desc" style="color:var(--danger-text);opacity:0.88;">Restore 3 days of pre-seeded local demo history.</p><div class="settings-btn-row"><button type="button" class="btn btn-danger btn-sm" data-action="reset-demo">Reset Demo Data</button></div></section>` : ''}
      </div>
    `;
  }

  function renderCategoryModal() {
    const modal = document.getElementById('category-modal');
    const card = document.getElementById('category-modal-card');
    if (!modal || !card) return;
    if (!state.activeModalCatId) { modal.classList.add('hidden'); return; }
    const cat = getCategory(state.activeModalCatId);
    const th = getThemePreset(cat.color_theme);
    const dk = state.selectedDate;
    const dayStatus = getDayStatus(dk);
    const cs = getCategoryStats(cat.id, dk);
    card.className = `modal-drawer ${th.className}`;
    card.innerHTML = `
      <div class="drawer-header">
        <div class="drawer-header-top">
          <div class="drawer-title-wrap"><span class="drawer-emoji-box">${cat.emoji}</span><div><h2 id="category-modal-title" class="drawer-title">${escapeHtml(cat.name)}</h2><p class="drawer-subtitle">${cs.done} / ${cs.total} completed • ${cs.pct}%</p></div></div>
          <button type="button" class="drawer-close-btn" data-action="close-modal" aria-label="Close"><i data-lucide="x" class="icon-xs"></i></button>
        </div>
        <div class="progress-track progress-track-sm" style="background:rgba(255,255,255,0.45);margin-top:12px;"><div class="progress-fill" style="width:${cs.pct}%;background:var(--cat-accent);"></div></div>
      </div>
      <div class="drawer-body"><div class="task-list">${cs.tasks.length ? cs.tasks.map((t) => renderTaskRow(t, dk, { allowEdit: true })).join('') : `<div class="empty-state">No active tasks for this day.</div>`}</div></div>
      ${dayStatus !== 'past'
        ? `<form class="drawer-footer" data-form="add-task" data-cat-id="${escapeHtml(cat.id)}"><input type="text" class="input" name="title" placeholder="New habit..." maxlength="120" required /><label class="checkbox-label"><input type="checkbox" name="repeat_daily" checked /><span>Repeat Daily</span></label><button type="submit" class="btn btn-cat">+ Add Task to ${escapeHtml(cat.name)}</button></form>`
        : `<div class="drawer-footer" style="text-align:center;"><p style="font-size:12px;font-weight:700;color:var(--text-muted);">🔒 Past days are locked.</p></div>`}
    `;
    modal.classList.remove('hidden');
    refreshIcons();
  }

  function renderHeader() {
    const dot = document.getElementById('conn-dot');
    const lbl = document.getElementById('conn-label');
    if (dot && lbl) {
      dot.className = 'status-dot';
      if (state.mode === 'api' && state.user) { dot.classList.add('dot-online'); lbl.textContent = 'Live • BFF'; }
      else if (state.apiHealthDb === 'connected') { dot.classList.add('dot-online'); lbl.textContent = 'Server API'; }
      else { dot.classList.add('dot-local'); lbl.textContent = 'Local Demo Mode'; }
    }
    document.getElementById('timeframe-tabs')?.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'analytics'));
    document.querySelectorAll('.tf-btn').forEach((b) => b.classList.toggle('active', b.dataset.tf === state.timeframe));
    document.getElementById('date-bar')?.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'habits'));
    const status = getDayStatus(state.selectedDate);
    document.getElementById('selected-date-label').textContent = getReadableDate(state.selectedDate);
    const badge = document.getElementById('selected-date-badge');
    badge.className = `day-badge ${status === 'today' ? 'badge-today' : status === 'past' ? 'badge-past' : 'badge-future'}`;
    badge.textContent = status === 'today' ? 'TODAY' : status === 'past' ? 'PAST DAY (LOCKED)' : 'FUTURE DAY';
    document.getElementById('jump-today-btn')?.classList.toggle('hidden', status === 'today');
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.nav === state.nav));
  }

  function renderMain() {
    const main = document.getElementById('main-content');
    if (!main) return;
    if (state.nav === 'dashboard') main.innerHTML = renderDashboardView();
    else if (state.nav === 'habits') main.innerHTML = renderHabitsView();
    else if (state.nav === 'analytics') main.innerHTML = renderAnalyticsView();
    else if (state.nav === 'streaks') main.innerHTML = renderStreaksView();
    else if (state.nav === 'settings') main.innerHTML = renderSettingsView();
  }

  function renderAll() {
    applyTheme();
    renderHeader();
    renderMain();
    if (state.activeModalCatId) renderCategoryModal();
    refreshIcons();
  }

  // -------------------------------------------------------------------------
  // 12. OPTIMISTIC MUTATIONS (Roll back cleanly on error or HTTP 429)
  // -------------------------------------------------------------------------
  async function toggleTask(taskId) {
    const dk = state.selectedDate;
    const status = getDayStatus(dk);
    if (status !== 'today') { showLockedToast(status); return; }
    const task = state.tasks.find((t) => t.id === taskId && !t.is_archived);
    if (!task) return;

    const existing = getLogEntry(taskId, dk);
    const prevLog = existing ? { ...existing } : null;
    const nextDone = !(existing && existing.status === 'completed');
    const nextRow = {
      id: existing ? existing.id : generateUuid(),
      user_id: state.user ? state.user.id : LOCAL_USER_ID,
      task_id: task.id,
      category_id: task.category_id,
      log_date: dk,
      status: nextDone ? 'completed' : 'pending',
      completed_at: nextDone ? new Date().toISOString() : null,
      created_at: existing ? existing.created_at : new Date().toISOString(),
    };

    const idx = state.logs.findIndex((l) => l.log_date === dk && l.task_id === task.id);
    if (idx !== -1) state.logs[idx] = nextRow; else state.logs.push(nextRow);
    rebuildIndexes();
    recalcLocalSnapshot(dk);
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'api') {
      showToast(nextDone ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextDone ? '✅' : '↩️');
      return;
    }

    try {
      const { data } = await apiFetch('/logs/toggle', {
        method: 'POST',
        body: { task_id: task.id, log_date: dk, completed: nextDone },
      });
      if (data.log) {
        const i = state.logs.findIndex((l) => l.log_date === dk && l.task_id === task.id);
        if (i !== -1) state.logs[i] = data.log;
      }
      if (data.snapshot) {
        const si = state.snapshots.findIndex((s) => s.snapshot_date === dk);
        if (si !== -1) state.snapshots[si] = data.snapshot; else state.snapshots.push(data.snapshot);
      }
      state.serverStreaks = null;
      rebuildIndexes();
      renderAll();
      showToast(nextDone ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextDone ? '✅' : '↩️');
    } catch (err) {
      // Roll back optimistic toggle on any error or 429
      const ri = state.logs.findIndex((l) => l.log_date === dk && l.task_id === task.id);
      if (prevLog && ri !== -1) state.logs[ri] = prevLog;
      else if (ri !== -1) state.logs.splice(ri, 1);
      rebuildIndexes();
      recalcLocalSnapshot(dk);
      renderAll();
      showApiError(err, 'Could not update task.');
    }
  }

  async function addTask({ categoryId, title, repeatDaily }) {
    const clean = String(title || '').trim();
    if (!clean) return;
    const dk = state.selectedDate;
    if (getDayStatus(dk) === 'past') { showLockedToast('past'); return; }
    const temp = {
      id: generateUuid(),
      user_id: state.user ? state.user.id : LOCAL_USER_ID,
      category_id: categoryId,
      title: clean,
      repeat_daily: Boolean(repeatDaily),
      created_date: dk,
      is_archived: false,
      archived_at: null,
      created_at: new Date().toISOString(),
    };
    state.tasks.push(temp);
    recalcLocalSnapshot(dk);
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'api') { showToast(`Added "${clean}"`, '🎉'); return; }

    try {
      const { data } = await apiFetch('/tasks', {
        method: 'POST',
        body: { id: temp.id, category_id: temp.category_id, title: temp.title, repeat_daily: temp.repeat_daily, created_date: dk },
      });
      if (data.task) {
        const i = state.tasks.findIndex((t) => t.id === temp.id);
        if (i !== -1) state.tasks[i] = data.task;
      }
      if (data.snapshot) {
        const si = state.snapshots.findIndex((s) => s.snapshot_date === data.snapshot.snapshot_date);
        if (si !== -1) state.snapshots[si] = data.snapshot; else state.snapshots.push(data.snapshot);
        rebuildIndexes();
      }
      renderAll();
      showToast(`Added "${clean}"`, '🎉');
    } catch (err) {
      state.tasks = state.tasks.filter((t) => t.id !== temp.id);
      recalcLocalSnapshot(dk);
      renderAll();
      showApiError(err, 'Could not add task.');
    }
  }

  async function updateTask(taskId, patch) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const prev = { ...state.tasks[idx] };
    state.tasks[idx] = { ...prev, ...patch };
    recalcLocalSnapshot(getTodayKey());
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'api') return;

    try {
      const { data } = await apiFetch('/tasks', { method: 'PUT', body: { id: taskId, ...patch } });
      if (data.task) { const i = state.tasks.findIndex((t) => t.id === taskId); if (i !== -1) state.tasks[i] = data.task; }
      if (data.snapshot) {
        const si = state.snapshots.findIndex((s) => s.snapshot_date === data.snapshot.snapshot_date);
        if (si !== -1) state.snapshots[si] = data.snapshot;
        rebuildIndexes();
      }
      renderAll();
    } catch (err) {
      const i = state.tasks.findIndex((t) => t.id === taskId);
      if (i !== -1) state.tasks[i] = prev;
      recalcLocalSnapshot(getTodayKey());
      renderAll();
      showApiError(err, 'Could not update task.');
    }
  }

  async function archiveTask(taskId) {
    const task = state.tasks.find((t) => t.id === taskId && !t.is_archived);
    if (!task) return;
    const prev = { ...task };
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    state.tasks[idx] = { ...prev, is_archived: true, archived_at: new Date().toISOString() };
    recalcLocalSnapshot(getTodayKey());
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'api') { showToast(`Archived "${task.title}"`, '📦'); return; }

    try {
      const { data } = await apiFetch('/tasks', { method: 'PATCH', body: { id: taskId, is_archived: true } });
      if (data.task) { const i = state.tasks.findIndex((t) => t.id === taskId); if (i !== -1) state.tasks[i] = data.task; }
      if (data.snapshot) {
        const si = state.snapshots.findIndex((s) => s.snapshot_date === data.snapshot.snapshot_date);
        if (si !== -1) state.snapshots[si] = data.snapshot;
        rebuildIndexes();
      }
      renderAll();
      showToast(`Archived "${task.title}" (history kept)`, '📦');
    } catch (err) {
      const i = state.tasks.findIndex((t) => t.id === taskId);
      if (i !== -1) state.tasks[i] = prev;
      recalcLocalSnapshot(getTodayKey());
      renderAll();
      showApiError(err, 'Could not archive task.');
    }
  }

  // -------------------------------------------------------------------------
  // 13. EXPORT (BFF `/api/export` or Local Fallback)
  // -------------------------------------------------------------------------
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleExport(format) {
    if (state.mode === 'api' && state.user) {
      beginLoading(`Exporting ${format.toUpperCase()}...`);
      try {
        const res = await apiFetch('/export', { method: 'POST', body: { format }, raw: true });
        const blob = await res.blob();
        downloadBlob(blob, `ultimate-tracker-history-${getTodayKey()}.${format}`);
        showToast(`Exported full history (${format.toUpperCase()})`, '📥');
      } catch (err) {
        showApiError(err, 'Export failed.');
      } finally {
        endLoading();
      }
      return;
    }

    if (format === 'json') {
      downloadBlob(
        new Blob([JSON.stringify({ app: 'ULTIMATE TRACKER', exported_at: new Date().toISOString(), categories: state.categories, tasks: state.tasks, daily_task_logs: state.logs, daily_snapshots: state.snapshots }, null, 2)], { type: 'application/json' }),
        `ultimate-tracker-history-${getTodayKey()}.json`
      );
    } else {
      const lines = [
        'record_type,id,user_id,date,category_id,task_id,title,repeat_daily,is_archived,archived_at,status,completed_at,total_tasks,completed_tasks,completion_pct,timestamp',
        ...state.tasks.map((t) => ['task', t.id, t.user_id, t.created_date, t.category_id, t.id, t.title, t.repeat_daily, t.is_archived, t.archived_at || '', '', '', '', '', '', t.created_at].map(csvCell).join(',')),
        ...state.logs.map((l) => ['daily_task_log', l.id, l.user_id, l.log_date, l.category_id, l.task_id, '', '', '', '', l.status, l.completed_at || '', '', '', '', l.created_at].map(csvCell).join(',')),
        ...state.snapshots.map((s) => ['daily_snapshot', '', s.user_id, s.snapshot_date, '', '', '', '', '', '', '', '', s.total_tasks, s.completed_tasks, s.completion_pct, s.updated_at].map(csvCell).join(',')),
      ];
      downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }), `ultimate-tracker-history-${getTodayKey()}.csv`);
    }
    showToast(`Exported local demo (${format.toUpperCase()})`, '📥');
  }

  // -------------------------------------------------------------------------
  // 14. AUTH HANDLERS (Via `/api/auth/*` HttpOnly Cookies)
  // -------------------------------------------------------------------------
  async function handleAuthSubmit(form) {
    const email = String(form.email.value || '').trim();
    const password = String(form.password.value || '');
    const errEl = document.getElementById('auth-error');
    const btn = document.getElementById('auth-submit-btn');
    if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
    if (btn) btn.disabled = true;

    try {
      const endpoint = state.authMode === 'signup' ? '/auth/signup' : '/auth/login';
      const { data } = await apiFetch(endpoint, { method: 'POST', body: { email, password } });
      if (state.authMode === 'signup' && data.requiresEmailConfirmation) {
        showToast('Check your email to confirm your account!', '📧');
        closeAuthModal();
        return;
      }
      state.user = data.user;
      state.mode = 'api';
      closeAuthModal();
      form.reset();
      await loadDashboardFromApi();
    } catch (err) {
      if (errEl) { errEl.textContent = err.message || 'Authentication failed.'; errEl.classList.remove('hidden'); }
      if (err.status === 429) showApiError(err);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleSignOut() {
    beginLoading('Signing out...');
    try {
      await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
      state.user = null;
      loadLocalDemoState();
      renderAll();
      showToast('Signed out — switched to Local Demo Mode.', '👋');
    } finally {
      endLoading();
    }
  }

  // -------------------------------------------------------------------------
  // 15. EVENT DELEGATION & BOOT
  // -------------------------------------------------------------------------
  function handleClick(e) {
    if (e.target.id === 'category-modal') { state.activeModalCatId = null; state.editingTaskId = null; renderCategoryModal(); return; }
    if (e.target.id === 'confirm-modal') { closeConfirmModal(); return; }
    if (e.target.id === 'auth-modal') { closeAuthModal(); return; }
    const trigger = e.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.dataset.action;

    switch (action) {
      case 'nav': state.nav = trigger.dataset.nav || 'dashboard'; renderAll(); break;
      case 'timeframe':
        state.timeframe = trigger.dataset.tf || 'weekly';
        if (state.mode === 'api' && state.user) loadDashboardFromApi(); else renderAll();
        break;
      case 'shift-date':
        state.selectedDate = addDaysToKey(state.selectedDate, Number.parseInt(trigger.dataset.delta || '0', 10));
        if (state.mode === 'api' && state.user) loadDashboardFromApi(); else renderAll();
        break;
      case 'jump-today':
        state.selectedDate = getTodayKey();
        if (state.mode === 'api' && state.user) loadDashboardFromApi(); else renderAll();
        break;
      case 'select-date':
        if (trigger.dataset.date) {
          state.selectedDate = trigger.dataset.date;
          state.nav = 'dashboard';
          if (state.mode === 'api' && state.user) loadDashboardFromApi(); else renderAll();
        }
        break;
      case 'open-category': state.activeModalCatId = trigger.dataset.catId; state.editingTaskId = null; renderCategoryModal(); break;
      case 'close-modal': state.activeModalCatId = null; state.editingTaskId = null; renderCategoryModal(); break;
      case 'toggle-task': toggleTask(trigger.dataset.taskId); break;
      case 'toggle-repeat': {
        const t = state.tasks.find((x) => x.id === trigger.dataset.taskId && !x.is_archived);
        if (t) { updateTask(t.id, { repeat_daily: !t.repeat_daily }); showToast(!t.repeat_daily ? `"${t.title}" repeats daily` : `"${t.title}" set to once`, '🔁'); }
        break;
      }
      case 'start-edit': state.editingTaskId = trigger.dataset.taskId; renderAll(); break;
      case 'cancel-edit': state.editingTaskId = null; renderAll(); break;
      case 'archive-task': archiveTask(trigger.dataset.taskId); break;
      case 'filter-cat': state.filters.category = trigger.dataset.cat || 'all'; renderAll(); break;
      case 'toggle-theme': state.theme = state.theme === 'dark' ? 'light' : 'dark'; renderAll(); break;
      case 'sync':
        if (state.mode === 'api' && state.user) loadDashboardFromApi();
        else checkBackendAndSession({ promptAuth: true });
        break;
      case 'export-csv': handleExport('csv'); break;
      case 'export-json': handleExport('json'); break;
      case 'open-auth': openAuthModal('signin'); break;
      case 'close-auth': closeAuthModal(); break;
      case 'auth-mode': state.authMode = trigger.dataset.mode === 'signup' ? 'signup' : 'signin'; syncAuthTabs(); break;
      case 'use-demo-mode': closeAuthModal(); loadLocalDemoState(); renderAll(); showToast('Using Local Demo Mode', '💾'); break;
      case 'sign-out': handleSignOut(); break;
      case 'reset-demo':
        openConfirmModal('Reset Demo Data', 'Restore 3 days of pre-seeded demo history?', () => {
          localStorage.removeItem(STORAGE_KEY_DEMO);
          loadLocalDemoState();
          state.selectedDate = getTodayKey();
          renderAll();
          showToast('Demo data restored', '🔄');
        }, 'Reset');
        break;
      case 'close-confirm': closeConfirmModal(); break;
      default: break;
    }
  }

  function handleSubmit(e) {
    const form = e.target;
    if (!form?.dataset?.form) return;
    e.preventDefault();
    if (form.dataset.form === 'add-task') {
      addTask({ categoryId: form.dataset.catId, title: form.title?.value || '', repeatDaily: form.repeat_daily ? form.repeat_daily.checked : true });
      form.reset();
      if (form.repeat_daily) form.repeat_daily.checked = true;
    } else if (form.dataset.form === 'edit-task') {
      const title = form.title?.value.trim() || '';
      if (!title) return;
      state.editingTaskId = null;
      updateTask(form.dataset.taskId, { title, repeat_daily: Boolean(form.repeat_daily?.checked) });
      showToast('Task updated', '✏️');
    } else if (form.dataset.form === 'auth') {
      handleAuthSubmit(form);
    }
  }

  function handleInput(e) {
    if (e.target.id === 'habits-search-input') {
      state.filters.search = e.target.value;
      const box = document.getElementById('habits-list-container');
      if (box) { box.innerHTML = renderHabitsFilteredHtml(); refreshIcons(); }
    }
  }

  function handleChange(e) {
    if (e.target.id === 'habits-repeat-filter' || e.target.id === 'habits-status-filter') {
      if (e.target.id === 'habits-repeat-filter') state.filters.repeat = e.target.value;
      else state.filters.status = e.target.value;
      const box = document.getElementById('habits-list-container');
      if (box) { box.innerHTML = renderHabitsFilteredHtml(); refreshIcons(); }
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('/sw.js?v=2.1.0').then((reg) => {
        if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      }).catch(() => {});
    }
  }

  async function checkBackendAndSession({ promptAuth = false } = {}) {
    if (location.protocol === 'file:') {
      state.backendConnected = false;
      state.backendConfigured = false;
      state.apiHealthDb = 'unreachable';
      state.redisStatus = 'unknown';
      loadLocalDemoState();
      state.loadingInitial = false;
      renderAll();
      return;
    }

    try {
      const { data: health } = await apiFetch('/health');
      const dbConnected = health && health.db === 'connected';
      state.apiHealthDb = health?.db || 'disconnected';
      state.redisStatus = health?.redis || 'unknown';
      state.backendConnected = dbConnected;
      state.backendConfigured = dbConnected;

      if (!dbConnected) {
        loadLocalDemoState();
        state.loadingInitial = false;
        renderAll();
        return;
      }

      // Server API is healthy and connected to Supabase — check HttpOnly session cookie
      const { data: me } = await apiFetch('/auth/me');
      if (me && me.redis) state.redisStatus = me.redis;

      if (me && me.authenticated && me.user) {
        state.user = me.user;
        state.mode = 'api';
        state.loadingInitial = false;
        await loadDashboardFromApi({ silent: true });
        return;
      }

      // Healthy API, not signed in yet — keep ready for /api/* auth without fallback error
      loadLocalDemoState();
      state.loadingInitial = false;
      renderAll();
      if (promptAuth) openAuthModal('signin');
    } catch {
      // /api/health unreachable (offline or static local file server)
      state.backendConnected = false;
      state.backendConfigured = false;
      state.apiHealthDb = 'unreachable';
      state.redisStatus = 'unknown';
      loadLocalDemoState();
      state.loadingInitial = false;
      renderAll();
    }
  }

  async function initSession() {
    const viewParam = new URLSearchParams(location.search).get('view');
    if (viewParam && ['dashboard', 'habits', 'analytics', 'streaks', 'settings'].includes(viewParam)) {
      state.nav = viewParam;
    }
    renderAll();
    await checkBackendAndSession({ promptAuth: true });
  }

  function boot() {
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('input', handleInput);
    document.addEventListener('change', handleChange);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { state.activeModalCatId = null; state.editingTaskId = null; renderCategoryModal(); closeConfirmModal(); closeAuthModal(); }
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-action]')) { e.preventDefault(); e.target.click(); }
    });
    document.getElementById('confirm-action-btn')?.addEventListener('click', () => {
      const fn = confirmCallback; closeConfirmModal(); if (typeof fn === 'function') fn();
    });

    registerServiceWorker();
    initSession();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
