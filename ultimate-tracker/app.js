/* ==========================================================================
   ULTIMATE TRACKER — Vanilla JS + Supabase (PostgreSQL & Auth)
   ========================================================================== */
(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. THEME COLOR MAPS (Defined at the top before any render functions)
  // -------------------------------------------------------------------------
  const THEME_PRESETS = {
    pink: {
      name: 'Pink Rose',
      className: 'theme-pink',
      hex: '#ec4899',
      hexDark: '#f472b6',
      soft: '#fce7f3',
    },
    amber: {
      name: 'Amber Gold',
      className: 'theme-amber',
      hex: '#f59e0b',
      hexDark: '#fbbf24',
      soft: '#fef3c7',
    },
    emerald: {
      name: 'Emerald Mint',
      className: 'theme-emerald',
      hex: '#10b981',
      hexDark: '#34d399',
      soft: '#d1fae5',
    },
    purple: {
      name: 'Royal Purple',
      className: 'theme-purple',
      hex: '#a855f7',
      hexDark: '#c084fc',
      soft: '#f3e8ff',
    },
    indigo: {
      name: 'Indigo Night',
      className: 'theme-indigo',
      hex: '#6366f1',
      hexDark: '#818cf8',
      soft: '#e0e7ff',
    },
  };

  const DEFAULT_CATEGORIES = [
    { id: 'mind',   name: 'Mind',            emoji: '🧠', color_theme: 'pink' },
    { id: 'body',   name: 'Body',            emoji: '💪', color_theme: 'amber' },
    { id: 'career', name: 'Career',          emoji: '🚀', color_theme: 'emerald' },
    { id: 'wealth', name: 'Wealth & Skills', emoji: '💰', color_theme: 'purple' },
  ];

  const MILESTONES = [
    { days: 7,   title: '7-Day Starter',      desc: 'Build the initial habit loop',  icon: '🌱' },
    { days: 14,  title: '2-Week Momentum',    desc: 'Consistency feels natural',     icon: '🔥' },
    { days: 30,  title: '30-Day Master',      desc: 'Identity-level habit lock-in',  icon: '👑' },
    { days: 60,  title: '60-Day Unstoppable', desc: 'Elite top 1% discipline',       icon: '⚡' },
    { days: 100, title: '100-Day Legend',     desc: 'Superhuman consistency',        icon: '🏆' },
  ];

  const STORAGE_KEY_DEMO = 'ultimate_tracker_supabase_demo_v1';
  const STORAGE_KEY_THEME = 'ultimate_tracker_theme_v1';
  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LOCAL_USER_ID = '00000000-0000-0000-0000-000000000000';

  // -------------------------------------------------------------------------
  // 2. DATE & STRING HELPERS
  // -------------------------------------------------------------------------
  function formatDateKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayKey() {
    return formatDateKey(new Date());
  }

  function parseDateKey(dateKey) {
    const [y, m, d] = String(dateKey).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysToKey(dateKey, delta) {
    const dt = parseDateKey(dateKey);
    dt.setDate(dt.getDate() + delta);
    return formatDateKey(dt);
  }

  function getReadableDate(dateKey) {
    return parseDateKey(dateKey).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  function getDayStatus(dateKey) {
    const today = getTodayKey();
    if (dateKey === today) return 'today';
    return dateKey < today ? 'past' : 'future';
  }

  function getLastNDates(endDateKey, count) {
    const out = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      out.push(addDaysToKey(endDateKey, -i));
    }
    return out;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function csvCell(val) {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function isPlaceholder(val) {
    const s = String(val || '').trim();
    if (!s) return true;
    return /YOUR_|REPLACE_ME|example\.supabase/i.test(s);
  }

  function getThemePreset(colorTheme) {
    return THEME_PRESETS[colorTheme] || THEME_PRESETS.indigo;
  }

  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  // -------------------------------------------------------------------------
  // 3. DEMO SEED DATA (Today + 3 Days Completion History)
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

    const completedMap = {
      [today]: new Set(['01', '02', '03', '05', '06', '07', '09', '10', '11', '12']),
      [d1]:    new Set(['01', '02', '05', '06', '07', '09', '10', '11']), // deliberate missed items
      [d2]:    new Set(['01', '02', '03', '05', '06', '07', '08', '09', '10', '11', '12']),
      [d3]:    new Set(['01', '02', '03', '05', '07', '08', '09', '10', '12']),
    };

    const daily_task_logs = [];
    const daily_snapshots = [];

    for (const dateKey of [d3, d2, d1, today]) {
      const doneSuffixes = completedMap[dateKey];
      const scheduled = tasks.filter((t) => t.repeat_daily || t.created_date === dateKey);
      let completedCount = 0;

      for (const task of scheduled) {
        const suffix = task.id.slice(-2);
        const isDone = doneSuffixes.has(suffix);
        if (isDone) completedCount += 1;
        const status = isDone ? 'completed' : dateKey < today ? 'missed' : 'pending';
        daily_task_logs.push({
          id: generateUuid(),
          user_id: LOCAL_USER_ID,
          task_id: task.id,
          category_id: task.category_id,
          log_date: dateKey,
          status,
          completed_at: isDone ? `${dateKey}T12:00:00.000Z` : null,
          created_at: nowIso,
        });
      }

      const totalCount = scheduled.length;
      const pct = totalCount > 0 ? Number(((completedCount / totalCount) * 100).toFixed(2)) : 0;
      daily_snapshots.push({
        user_id: LOCAL_USER_ID,
        snapshot_date: dateKey,
        total_tasks: totalCount,
        completed_tasks: completedCount,
        completion_pct: pct,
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
  // 4. APPLICATION STATE
  // -------------------------------------------------------------------------
  function loadSavedTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function loadLocalDemo() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DEMO);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.daily_task_logs)) {
          return {
            categories: Array.isArray(parsed.categories) && parsed.categories.length
              ? parsed.categories
              : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
            tasks: parsed.tasks,
            daily_task_logs: parsed.daily_task_logs,
            daily_snapshots: Array.isArray(parsed.daily_snapshots) ? parsed.daily_snapshots : [],
          };
        }
      }
    } catch (err) {
      console.warn('Could not load local demo cache:', err);
    }
    return createDemoSeed();
  }

  const state = {
    supabase: null,
    isSupabaseConfigured: false,
    supabaseConnected: false,
    supabaseSchemaMissing: false,
    supabaseNotice: '',
    user: null,
    mode: 'local', // 'local' | 'supabase'
    authMode: 'signin',

    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    tasks: [],
    logs: [],
    snapshots: [],
    logsByDateTask: new Map(), // `${date}|${taskId}` -> log row
    snapshotsByDate: new Map(), // `${date}` -> snapshot row

    nav: 'dashboard',
    timeframe: 'weekly',
    selectedDate: getTodayKey(),
    theme: loadSavedTheme(),
    activeModalCatId: null,
    editingTaskId: null,
    filters: { search: '', category: 'all', repeat: 'all', status: 'all' },
    activeRequests: 0,
    lastSyncedAt: null,
  };

  function rebuildIndexes() {
    state.logsByDateTask = new Map();
    for (const log of state.logs) {
      state.logsByDateTask.set(`${log.log_date}|${log.task_id}`, log);
    }
    state.snapshotsByDate = new Map();
    for (const snap of state.snapshots) {
      state.snapshotsByDate.set(snap.snapshot_date, snap);
    }
  }

  function saveLocalDemo() {
    if (state.mode !== 'local') return;
    try {
      localStorage.setItem(
        STORAGE_KEY_DEMO,
        JSON.stringify({
          categories: state.categories,
          tasks: state.tasks,
          daily_task_logs: state.logs,
          daily_snapshots: state.snapshots,
        })
      );
    } catch (err) {
      console.warn('Failed saving local demo data:', err);
    }
  }

  function hydrateDemoState() {
    const data = loadLocalDemo();
    state.mode = 'local';
    state.categories = data.categories;
    state.tasks = data.tasks;
    state.logs = data.daily_task_logs;
    state.snapshots = data.daily_snapshots;
    rebuildIndexes();
    ensureLocalSnapshot(getTodayKey());
    saveLocalDemo();
  }

  function applyTheme() {
    const isDark = state.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, state.theme);
    } catch {
      // Ignore storage quota errors
    }
    const btn = document.getElementById('theme-quick-btn');
    if (btn) {
      btn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="icon-xs"></i>`;
    }
  }

  // -------------------------------------------------------------------------
  // 5. TOAST, SPINNER & MODALS
  // -------------------------------------------------------------------------
  let toastTimer = null;
  let confirmCallback = null;

  function showToast(message, icon = '✨', variant = 'default') {
    const el = document.getElementById('toast');
    const iconEl = document.getElementById('toast-icon');
    const textEl = document.getElementById('toast-text');
    if (!el || !iconEl || !textEl) return;

    iconEl.textContent = icon;
    textEl.textContent = message;
    el.classList.toggle('toast-error', variant === 'error');
    el.classList.add('show');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2700);
  }

  function showLockedToast(status) {
    if (status === 'past') {
      showToast('Past days are locked. Tasks can only be completed on their actual day.', '🔒');
    } else {
      showToast('Future days are locked. Tasks can only be completed on their actual day.', '🔒');
    }
  }

  function beginLoading(label = 'Syncing...') {
    state.activeRequests += 1;
    const pill = document.getElementById('loading-pill');
    const text = document.getElementById('loading-text');
    const syncBtn = document.getElementById('sync-btn');
    if (text) text.textContent = label;
    if (pill) pill.classList.remove('hidden');
    if (syncBtn) syncBtn.classList.add('spinning');
  }

  function endLoading() {
    state.activeRequests = Math.max(0, state.activeRequests - 1);
    if (state.activeRequests === 0) {
      const pill = document.getElementById('loading-pill');
      const syncBtn = document.getElementById('sync-btn');
      if (pill) pill.classList.add('hidden');
      if (syncBtn) syncBtn.classList.remove('spinning');
    }
  }

  function openConfirmModal(title, message, onConfirm, confirmLabel = 'Confirm') {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    const btnEl = document.getElementById('confirm-action-btn');
    if (!modal || !titleEl || !msgEl || !btnEl) return;
    titleEl.textContent = title;
    msgEl.textContent = message;
    btnEl.textContent = confirmLabel;
    confirmCallback = onConfirm;
    modal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.add('hidden');
    confirmCallback = null;
  }

  function openAuthModal(mode = 'signin') {
    state.authMode = mode;
    const modal = document.getElementById('auth-modal');
    const errEl = document.getElementById('auth-error');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    syncAuthTabs();
    if (modal) modal.classList.remove('hidden');
    refreshIcons();
  }

  function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('hidden');
  }

  function syncAuthTabs() {
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.mode === state.authMode);
    });
    const submitBtn = document.getElementById('auth-submit-btn');
    const pwInput = document.getElementById('auth-password');
    if (submitBtn) {
      submitBtn.textContent = state.authMode === 'signup' ? 'Create Account' : 'Sign In';
    }
    if (pwInput) {
      pwInput.autocomplete = state.authMode === 'signup' ? 'new-password' : 'current-password';
    }
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // -------------------------------------------------------------------------
  // 6. CORE SELECTORS & CALCULATIONS
  // -------------------------------------------------------------------------
  function getCategory(catId) {
    return state.categories.find((c) => c.id === catId) || DEFAULT_CATEGORIES[0];
  }

  function getActiveTasks() {
    return state.tasks.filter((t) => !t.is_archived);
  }

  function getTasksForDate(dateKey, categoryId = null) {
    return getActiveTasks().filter((task) => {
      if (categoryId && task.category_id !== categoryId) return false;
      return task.repeat_daily || task.created_date === dateKey;
    });
  }

  function getLogEntry(taskId, dateKey) {
    return state.logsByDateTask.get(`${dateKey}|${taskId}`) || null;
  }

  function isTaskCompletedOnDate(taskId, dateKey) {
    const entry = getLogEntry(taskId, dateKey);
    return entry ? entry.status === 'completed' : false;
  }

  function getCategoryStats(categoryId, dateKey = state.selectedDate) {
    const tasks = getTasksForDate(dateKey, categoryId);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskCompletedOnDate(t.id, dateKey)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { tasks, done, total, pct };
  }

  function computeDayStats(dateKey) {
    const snap = state.snapshotsByDate.get(dateKey);
    if (dateKey < getTodayKey() && snap) {
      return {
        done: Number(snap.completed_tasks) || 0,
        total: Number(snap.total_tasks) || 0,
        pct: Math.round(Number(snap.completion_pct) || 0),
      };
    }
    const tasks = getTasksForDate(dateKey);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskCompletedOnDate(t.id, dateKey)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }

  function getRollingStats(endDateKey, numDays) {
    let done = 0;
    let total = 0;
    for (let i = numDays - 1; i >= 0; i -= 1) {
      const ds = computeDayStats(addDaysToKey(endDateKey, -i));
      done += ds.done;
      total += ds.total;
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }

  function getStreakMetrics() {
    const today = getTodayKey();
    const activeDatesSet = new Set();

    for (const log of state.logs) {
      if (log.status === 'completed' && log.log_date <= today) {
        activeDatesSet.add(log.log_date);
      }
    }
    for (const snap of state.snapshots) {
      if (Number(snap.completed_tasks) > 0 && snap.snapshot_date <= today) {
        activeDatesSet.add(snap.snapshot_date);
      }
    }

    const sortedDates = [...activeDatesSet].sort();
    if (sortedDates.length === 0) return { current: 0, longest: 0 };

    let current = 0;
    let cursor = activeDatesSet.has(today) ? today : addDaysToKey(today, -1);
    while (activeDatesSet.has(cursor)) {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    }

    let longest = 0;
    let run = 0;
    let prev = null;
    for (const dk of sortedDates) {
      run = prev && addDaysToKey(prev, 1) === dk ? run + 1 : 1;
      if (run > longest) longest = run;
      prev = dk;
    }

    return { current, longest: Math.max(longest, current) };
  }

  function getHeroStats(dateKey = state.selectedDate) {
    const day = computeDayStats(dateKey);
    const week = getRollingStats(dateKey, 7);
    const prevWeek = getRollingStats(addDaysToKey(dateKey, -7), 7);
    const month = getRollingStats(dateKey, 30);
    const prevMonth = getRollingStats(addDaysToKey(dateKey, -30), 30);
    const year = getRollingStats(dateKey, 365);
    const streaks = getStreakMetrics();
    const dayStatus = getDayStatus(dateKey);

    let done = day.done;
    let total = day.total;
    let pct = day.pct;
    let delta = day.pct - computeDayStats(addDaysToKey(dateKey, -1)).pct;
    let compareLabel = 'vs yesterday';
    let summaryLabel = dayStatus === 'today' ? 'habits completed today' : `habits completed on ${getReadableDate(dateKey)}`;

    if (state.timeframe === 'weekly') {
      done = week.done;
      total = week.total;
      pct = week.pct;
      delta = prevWeek.total > 0 ? week.pct - prevWeek.pct : week.pct;
      compareLabel = 'vs prior 7 days';
      summaryLabel = 'habits completed in the last 7 days';
    } else if (state.timeframe === 'monthly') {
      done = month.done;
      total = month.total;
      pct = month.pct;
      delta = prevMonth.total > 0 ? month.pct - prevMonth.pct : month.pct;
      compareLabel = 'vs prior 30 days';
      summaryLabel = 'habits completed in the last 30 days';
    } else if (state.timeframe === 'yearly') {
      done = year.done;
      total = year.total;
      pct = year.pct;
      delta = year.pct;
      compareLabel = 'all-time rate';
      summaryLabel = 'habits completed in the last 365 days';
    }

    let badge = { text: 'NEEDS FOCUS', icon: '🌱', cls: 'focus' };
    if (pct >= 100 && total > 0) {
      badge = { text: 'SUPERHUMAN', icon: '⚡', cls: 'superhuman' };
    } else if (pct >= 70) {
      badge = { text: 'ON TRACK', icon: '🎯', cls: 'ontrack' };
    }

    return { day, week, month, year, streaks, done, total, pct, delta, compareLabel, summaryLabel, badge };
  }

  function heatLevel(pct) {
    if (pct >= 90) return 3;
    if (pct >= 55) return 2;
    if (pct > 0) return 1;
    return 0;
  }

  // -------------------------------------------------------------------------
  // 7. SNAPSHOT UPSERT & SUPABASE SYNC
  // -------------------------------------------------------------------------
  function buildSnapshotPayload(dateKey, userId) {
    const tasks = getTasksForDate(dateKey);
    const total = tasks.length;
    const completed = tasks.filter((t) => isTaskCompletedOnDate(t.id, dateKey)).length;
    const pct = total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0;
    return {
      user_id: userId,
      snapshot_date: dateKey,
      total_tasks: total,
      completed_tasks: completed,
      completion_pct: pct,
      updated_at: new Date().toISOString(),
    };
  }

  function ensureLocalSnapshot(dateKey) {
    const snap = buildSnapshotPayload(dateKey, LOCAL_USER_ID);
    const idx = state.snapshots.findIndex((s) => s.snapshot_date === dateKey);
    if (idx !== -1) state.snapshots[idx] = snap;
    else state.snapshots.push(snap);
    state.snapshotsByDate.set(dateKey, snap);
  }

  async function upsertSnapshotToSupabase(dateKey) {
    if (state.mode !== 'supabase' || !state.supabase || !state.user) return;
    const snap = buildSnapshotPayload(dateKey, state.user.id);
    const idx = state.snapshots.findIndex((s) => s.snapshot_date === dateKey);
    if (idx !== -1) state.snapshots[idx] = snap;
    else state.snapshots.push(snap);
    state.snapshotsByDate.set(dateKey, snap);

    const { error } = await state.supabase
      .from('daily_snapshots')
      .upsert(snap, { onConflict: 'user_id,snapshot_date' });

    if (error) {
      console.warn('Snapshot upsert failed:', error.message);
    }
  }

  async function recordMissedPastDays() {
    if (state.mode !== 'supabase' || !state.supabase || !state.user) return;
    const today = getTodayKey();
    const activeTasks = getActiveTasks();
    if (activeTasks.length === 0) return;

    const earliestCreated = activeTasks.reduce(
      (min, t) => (t.created_date && t.created_date < min ? t.created_date : min),
      today
    );
    const lookbackStart = addDaysToKey(today, -14);
    const startDate = earliestCreated > lookbackStart ? earliestCreated : lookbackStart;

    const missedRows = [];
    const pastDatesToSnapshot = new Set();
    let cursor = startDate;

    while (cursor < today) {
      const scheduled = getTasksForDate(cursor).filter((t) => t.created_date <= cursor);
      for (const task of scheduled) {
        const existing = getLogEntry(task.id, cursor);
        if (!existing || existing.status === 'pending') {
          missedRows.push({
            user_id: state.user.id,
            task_id: task.id,
            category_id: task.category_id,
            log_date: cursor,
            status: 'missed',
            completed_at: null,
          });
          pastDatesToSnapshot.add(cursor);
        }
      }
      if (scheduled.length > 0 && !state.snapshotsByDate.has(cursor)) {
        pastDatesToSnapshot.add(cursor);
      }
      cursor = addDaysToKey(cursor, 1);
    }

    if (missedRows.length > 0) {
      const { data, error } = await state.supabase
        .from('daily_task_logs')
        .upsert(missedRows, { onConflict: 'user_id,task_id,log_date' })
        .select();

      if (error) {
        console.warn('Missed-day sync error:', error.message);
      } else if (Array.isArray(data)) {
        for (const row of data) {
          const idx = state.logs.findIndex(
            (l) => l.log_date === row.log_date && l.task_id === row.task_id
          );
          if (idx !== -1) state.logs[idx] = row;
          else state.logs.push(row);
        }
        rebuildIndexes();
      }
    }

    for (const dk of pastDatesToSnapshot) {
      await upsertSnapshotToSupabase(dk);
    }
  }

  async function syncFromSupabase({ silent = false } = {}) {
    if (!state.supabase || !state.user) {
      if (!silent) showToast('Running in Local Demo Mode.', '💾');
      return;
    }

    beginLoading('Syncing with Supabase...');
    try {
      const [catRes, taskRes, logRes, snapRes] = await Promise.all([
        state.supabase.from('categories').select('*').order('created_at', { ascending: true }),
        state.supabase.from('tasks').select('*').order('created_at', { ascending: true }),
        state.supabase.from('daily_task_logs').select('*').order('log_date', { ascending: true }),
        state.supabase.from('daily_snapshots').select('*').order('snapshot_date', { ascending: true }),
      ]);

      const firstErr = catRes.error || taskRes.error || logRes.error || snapRes.error;
      if (firstErr) {
        if (firstErr.code === 'PGRST205') {
          state.supabaseConnected = true;
          state.supabaseSchemaMissing = true;
          state.supabaseNotice = 'Connected to project API; run supabase_schema.sql in SQL Editor.';
          renderAll();
          showToast('Run supabase_schema.sql in Supabase SQL Editor first.', '⚠️', 'error');
        } else {
          showToast(`Supabase error: ${firstErr.message}`, '⚠️', 'error');
        }
        return;
      }

      state.supabaseConnected = true;
      state.supabaseSchemaMissing = false;
      state.supabaseNotice = '';
      state.mode = 'supabase';
      state.categories = Array.isArray(catRes.data) && catRes.data.length
        ? catRes.data
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.tasks = Array.isArray(taskRes.data) ? taskRes.data : [];
      state.logs = Array.isArray(logRes.data) ? logRes.data : [];
      state.snapshots = Array.isArray(snapRes.data) ? snapRes.data : [];
      rebuildIndexes();

      await recordMissedPastDays();
      await upsertSnapshotToSupabase(getTodayKey());

      state.lastSyncedAt = new Date().toISOString();
      renderAll();
      if (!silent) showToast('Synced with Supabase PostgreSQL', '☁️');
    } catch (err) {
      console.warn('Sync error:', err);
      showToast('Failed to sync with Supabase.', '⚠️', 'error');
    } finally {
      endLoading();
    }
  }

  // -------------------------------------------------------------------------
  // 8. SVG CHART BUILDER (Weekly Pulse & Trends)
  // -------------------------------------------------------------------------
  function buildWeeklyPulseSVG(endDateKey) {
    const dates = getLastNDates(endDateKey, 7);
    const points = dates.map((dk) => ({
      dateKey: dk,
      label: DAY_LABELS[parseDateKey(dk).getDay()],
      val: computeDayStats(dk).pct,
    }));

    const width = 360;
    const height = 114;
    const padLeft = 34;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 22;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const coords = points.map((pt, idx) => ({
      ...pt,
      x: padLeft + (idx / (points.length - 1)) * chartW,
      y: padTop + chartH - (Math.min(100, Math.max(0, pt.val)) / 100) * chartH,
    }));

    let lineD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i += 1) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      lineD += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }

    const baseLine = padTop + chartH;
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${baseLine} L ${coords[0].x.toFixed(1)} ${baseLine} Z`;

    const gridLines = [100, 50, 0]
      .map((tick) => {
        const y = padTop + chartH - (tick / 100) * chartH;
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}"
                stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3 3" />
          <text x="${padLeft - 6}" y="${y + 3}" text-anchor="end"
                font-size="8.5" fill="currentColor" opacity="0.65" font-weight="600">${tick}%</text>
        `;
      })
      .join('');

    const dayLabels = coords
      .map(
        (c, i) => `
        <text x="${c.x.toFixed(1)}" y="${height - 5}" text-anchor="middle"
              font-size="8.5" fill="currentColor"
              opacity="${i === coords.length - 1 ? '1' : '0.6'}"
              font-weight="${i === coords.length - 1 ? '800' : '600'}">${c.label}</text>
      `
      )
      .join('');

    const dots = coords
      .map(
        (c, i) => `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}"
                r="${i === coords.length - 1 ? '3.5' : '2.2'}"
                fill="#6366f1" stroke="var(--bg-card)" stroke-width="1.5">
          <title>${c.dateKey}: ${c.val}%</title>
        </circle>
      `
      )
      .join('');

    const last = coords[coords.length - 1];

    return `
      <svg viewBox="0 0 ${width} ${height}" class="pulse-svg" role="img" aria-label="Weekly completion trend chart">
        <defs>
          <linearGradient id="pulseAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaD}" fill="url(#pulseAreaGrad)" />
        <path d="${lineD}" fill="none" stroke="#6366f1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="6" fill="#6366f1" fill-opacity="0.2" />
        ${dots}
        ${dayLabels}
      </svg>
    `;
  }

  // -------------------------------------------------------------------------
  // 9. TASK ROW RENDERER
  // -------------------------------------------------------------------------
  function renderStatusBadge(dayStatus, done) {
    if (dayStatus === 'past') {
      return done
        ? `<span class="task-badge badge-done">Done</span>`
        : `<span class="task-badge badge-missed">🔒 Missed</span>`;
    }
    if (dayStatus === 'future') {
      return `<span class="task-badge badge-scheduled">🔒 Scheduled</span>`;
    }
    return '';
  }

  function renderTaskRow(task, dateKey, { allowEdit = false } = {}) {
    const cat = getCategory(task.category_id);
    const theme = getThemePreset(cat.color_theme);
    const dayStatus = getDayStatus(dateKey);
    const isLocked = dayStatus !== 'today';
    const done = isTaskCompletedOnDate(task.id, dateKey);

    if (allowEdit && state.editingTaskId === task.id) {
      return `
        <form class="edit-task-form" data-form="edit-task" data-task-id="${escapeHtml(task.id)}">
          <input type="text" class="input" name="title" value="${escapeHtml(task.title)}" maxlength="120" required autofocus placeholder="Task title" />
          <div class="edit-task-actions">
            <label class="checkbox-label">
              <input type="checkbox" name="repeat_daily" ${task.repeat_daily ? 'checked' : ''} />
              <span>Repeat Daily</span>
            </label>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-action="cancel-edit">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save</button>
            </div>
          </div>
        </form>
      `;
    }

    const icon = done
      ? `<i data-lucide="check" class="icon-xs"></i>`
      : isLocked
        ? `<i data-lucide="lock" class="icon-xxs"></i>`
        : '';

    return `
      <div class="task-row ${theme.className} ${isLocked && !done ? 'is-locked-incomplete' : ''}">
        <button type="button" class="task-check-btn" data-action="toggle-task" data-task-id="${escapeHtml(task.id)}" aria-label="Toggle ${escapeHtml(task.title)}">
          <span class="check-box ${done ? 'checked' : isLocked ? 'locked' : ''}">${icon}</span>
          <span class="task-content">
            <span class="task-title-row">
              <span class="task-title ${done ? 'done' : ''}">${escapeHtml(task.title)}</span>
              ${renderStatusBadge(dayStatus, done)}
            </span>
            <span class="task-meta">
              <span>${task.repeat_daily ? 'Repeats daily' : `Once • ${escapeHtml(task.created_date)}`}</span>
            </span>
          </span>
        </button>

        <div class="task-controls">
          <button type="button" class="repeat-toggle ${task.repeat_daily ? 'is-daily' : ''}"
                  data-action="toggle-repeat" data-task-id="${escapeHtml(task.id)}"
                  title="Toggle Daily / Once">
            <i data-lucide="repeat" class="icon-xxs"></i>
            <span>${task.repeat_daily ? 'Daily' : 'Once'}</span>
          </button>

          ${allowEdit
            ? `<button type="button" class="task-icon-btn" data-action="start-edit" data-task-id="${escapeHtml(task.id)}" title="Edit task" aria-label="Edit task">
                 <i data-lucide="pencil" class="icon-xs"></i>
               </button>`
            : ''
          }

          <button type="button" class="task-icon-btn danger" data-action="archive-task" data-task-id="${escapeHtml(task.id)}" title="Archive task (soft delete)" aria-label="Archive task">
            <i data-lucide="archive" class="icon-xs"></i>
          </button>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // 10. VIEW RENDERERS
  // -------------------------------------------------------------------------
  function renderDashboardView() {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);
    const hero = getHeroStats(dateKey);
    const barPct = Math.min(100, Math.max(hero.pct > 0 ? 4 : 0, hero.pct));
    const nextMilestone = hero.streaks.longest < 30 ? 30 : Math.ceil((hero.streaks.longest + 1) / 30) * 30;
    const streakPct = Math.min(100, Math.round((hero.streaks.longest / nextMilestone) * 100));

    const weekDates = getLastNDates(dateKey, 7);
    const heatDates = getLastNDates(dateKey, 25);

    const cardsHtml = state.categories
      .map((cat) => {
        const theme = getThemePreset(cat.color_theme);
        const cs = getCategoryStats(cat.id, dateKey);

        const dotsHtml =
          cs.tasks
            .slice(0, 6)
            .map((t) => {
              const done = isTaskCompletedOnDate(t.id, dateKey);
              return `<span class="cat-dot ${done ? 'done' : dayStatus === 'past' ? 'missed' : ''}"></span>`;
            })
            .join('') +
          (cs.tasks.length > 6 ? `<span class="cat-dot-more">+${cs.tasks.length - 6}</span>` : '');

        const previewHtml = cs.tasks
          .slice(0, 4)
          .map((t) => {
            const done = isTaskCompletedOnDate(t.id, dateKey);
            return `
              <span class="cat-preview-item ${done ? 'done' : ''}">
                <span class="cat-preview-dot"></span>
                <span class="cat-preview-text">${escapeHtml(t.title)}</span>
              </span>
            `;
          })
          .join('');

        const barsHtml = weekDates
          .map((dk, idx) => {
            const ds = getCategoryStats(cat.id, dk);
            const h = ds.pct > 0 ? Math.max(16, ds.pct) : 10;
            return `
              <div class="mini-bar-col">
                <div class="mini-bar-track">
                  <div class="mini-bar-fill ${idx === 6 ? 'today' : ''}" style="height:${h}%"></div>
                </div>
                <span class="mini-bar-day">${DAY_SHORT[parseDateKey(dk).getDay()]}</span>
              </div>
            `;
          })
          .join('');

        const heatHtml = heatDates
          .map((dk) => `<span class="heat-cell lvl-${heatLevel(getCategoryStats(cat.id, dk).pct)}" title="${dk}"></span>`)
          .join('');

        return `
          <article class="category-card ${theme.className}" role="button" tabindex="0"
                   data-action="open-category" data-cat-id="${escapeHtml(cat.id)}"
                   aria-label="Open ${escapeHtml(cat.name)}">
            <div>
              <div class="cat-top">
                <div class="cat-title-wrap">
                  <span class="cat-emoji">${cat.emoji}</span>
                  <h3 class="cat-name">${escapeHtml(cat.name.toUpperCase())}</h3>
                </div>
                <span class="cat-pct">${cs.pct}%</span>
              </div>
              <div class="cat-meta-row">
                <span class="cat-fraction">${cs.done} / ${cs.total} ${dayStatus === 'today' ? 'today' : dayStatus === 'past' ? 'done' : 'sched.'}</span>
                <span class="cat-action-chip">${dayStatus === 'past' ? '🔒 View' : '+ Manage'}</span>
              </div>
              <div class="cat-dots">${dotsHtml || `<span class="cat-fraction">No tasks</span>`}</div>
              <div class="cat-task-preview">${previewHtml}</div>
            </div>
            <div class="cat-charts-row">
              <div class="mini-bars">${barsHtml}</div>
              <div class="mini-heat-grid" aria-hidden="true">${heatHtml}</div>
            </div>
          </article>
        `;
      })
      .join('');

    const deltaSign = hero.delta >= 0 ? '+' : '';
    const deltaCls = hero.delta >= 0 ? 'text-positive' : 'text-negative';

    return `
      <div class="view-stack">
        <section class="card card-hero">
          <div class="hero-top">
            <span class="section-label">Overall Score</span>
            <span class="section-label" style="text-transform:capitalize;">${escapeHtml(state.timeframe)} View</span>
          </div>
          <div class="hero-score-row">
            <span class="hero-score-value">${hero.pct}%</span>
            <span class="status-badge ${hero.badge.cls}">
              <span>${hero.badge.icon}</span>
              <span>${hero.badge.text}</span>
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill progress-fill-hero" style="width:${barPct}%"></div>
          </div>
          <p class="hero-summary">
            <strong>${hero.done} / ${hero.total}</strong> ${escapeHtml(hero.summaryLabel)}
          </p>
          <div class="hero-meta">
            <span class="${deltaCls}">${deltaSign}${hero.delta}% ${hero.compareLabel}</span>
            <span class="text-muted-sep">•</span>
            <span>${hero.streaks.current}-day streak 🔥</span>
          </div>
        </section>

        <section>
          <div class="section-header-row">
            <h2 class="section-label">Life Pillars — Tap any card to manage</h2>
          </div>
          <div class="categories-grid">${cardsHtml}</div>
        </section>

        <section class="card">
          <div class="section-header-row" style="margin-bottom:8px;">
            <h3 class="section-label" style="color:var(--text-primary);">Weekly Pulse & Trends</h3>
            <span class="live-pill">Live</span>
          </div>
          ${buildWeeklyPulseSVG(dateKey)}
        </section>

        <section class="card card-interactive" role="button" tabindex="0" data-action="nav" data-nav="streaks">
          <div class="section-header-row" style="margin-bottom:2px;">
            <h3 class="section-label" style="color:var(--text-primary);">Streak Progress</h3>
            <span class="section-label">View all →</span>
          </div>
          <div class="streak-stats-row">
            <span class="streak-strong">🔥 ${hero.streaks.current} Current • ${hero.streaks.longest} Best</span>
            <span class="streak-next">Next: ${nextMilestone} Days</span>
          </div>
          <div class="progress-track progress-track-sm">
            <div class="progress-fill progress-fill-streak" style="width:${streakPct}%"></div>
          </div>
        </section>
      </div>
    `;
  }

  function renderHabitsFilteredHtml() {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);
    const query = state.filters.search.trim().toLowerCase();
    const { category, repeat, status } = state.filters;

    const visibleCats = category === 'all' ? state.categories : state.categories.filter((c) => c.id === category);

    const blocks = visibleCats
      .map((cat) => {
        const theme = getThemePreset(cat.color_theme);
        const filteredTasks = getTasksForDate(dateKey, cat.id).filter((t) => {
          if (query && !`${t.title} ${cat.name}`.toLowerCase().includes(query)) return false;
          if (repeat === 'daily' && !t.repeat_daily) return false;
          if (repeat === 'once' && t.repeat_daily) return false;
          const done = isTaskCompletedOnDate(t.id, dateKey);
          if (status === 'done' && !done) return false;
          if (status === 'pending' && done) return false;
          return true;
        });

        const hasFilter = query || repeat !== 'all' || status !== 'all';
        if (hasFilter && filteredTasks.length === 0) return '';

        const cs = getCategoryStats(cat.id, dateKey);
        const rowsHtml = filteredTasks.length
          ? filteredTasks.map((t) => renderTaskRow(t, dateKey, { allowEdit: true })).join('')
          : `<p class="empty-state" style="padding:14px 8px;">No active habits scheduled for this day.</p>`;

        const addForm =
          dayStatus !== 'past'
            ? `
              <form class="quick-add-form" data-form="add-task" data-cat-id="${escapeHtml(cat.id)}">
                <div class="quick-add-row">
                  <input type="text" class="input" name="title" placeholder="Quick add to ${escapeHtml(cat.name)}..." maxlength="120" required />
                  <label class="quick-add-daily" title="Repeat every day">
                    <input type="checkbox" name="repeat_daily" checked />
                    <span>Daily</span>
                  </label>
                  <button type="submit" class="btn btn-cat btn-sm" style="width:auto;padding-inline:12px;">+ Add</button>
                </div>
              </form>
            `
            : `
              <p class="locked-note">
                <i data-lucide="lock" class="icon-xxs"></i>
                <span>Past day is read-only. Switch to Today to add or complete tasks.</span>
              </p>
            `;

        return `
          <section class="card ${theme.className}">
            <div class="cat-card-header">
              <div class="cat-card-title-group">
                <span class="cat-avatar">${cat.emoji}</span>
                <div>
                  <h3 style="font-size:13.5px;font-weight:800;">${escapeHtml(cat.name.toUpperCase())}</h3>
                  <p style="font-size:10.5px;font-weight:600;color:var(--text-muted);">${cs.done} / ${cs.total} completed (${cs.pct}%)</p>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-category" data-cat-id="${escapeHtml(cat.id)}">Manage</button>
            </div>
            <div class="task-list">${rowsHtml}</div>
            ${addForm}
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    return blocks || `<div class="card empty-state">No habits match your current search or filters.</div>`;
  }

  function renderHabitsView() {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);

    const chips = [
      { id: 'all', label: 'All Pillars' },
      ...state.categories.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}` })),
    ]
      .map(
        (c) => `
        <button type="button" class="filter-chip ${state.filters.category === c.id ? 'active' : ''}"
                data-action="filter-cat" data-cat="${escapeHtml(c.id)}">
          ${escapeHtml(c.label)}
        </button>
      `
      )
      .join('');

    return `
      <div class="view-stack">
        <div class="section-header-row" style="margin-bottom:0;">
          <div>
            <h2 class="page-heading">${dayStatus === 'today' ? 'Habits' : getReadableDate(dateKey)}</h2>
            <p class="page-subtitle">Active tasks only — archived items stay preserved in history.</p>
          </div>
          ${dayStatus !== 'today'
            ? `<span class="day-badge ${dayStatus === 'past' ? 'badge-past' : 'badge-future'}">🔒 Locked</span>`
            : ''
          }
        </div>

        <div class="card" style="padding:12px;display:flex;flex-direction:column;gap:10px;">
          <div class="search-wrap">
            <i data-lucide="search" class="icon-xs search-icon"></i>
            <input type="search" id="habits-search-input" class="input search-input"
                   placeholder="Search habits..." value="${escapeHtml(state.filters.search)}" />
          </div>
          <div class="filter-scroll">${chips}</div>
          <div class="filter-select-row">
            <select id="habits-repeat-filter" class="select" aria-label="Filter by frequency">
              <option value="all" ${state.filters.repeat === 'all' ? 'selected' : ''}>All Frequencies</option>
              <option value="daily" ${state.filters.repeat === 'daily' ? 'selected' : ''}>Daily Only</option>
              <option value="once" ${state.filters.repeat === 'once' ? 'selected' : ''}>One-Time Only</option>
            </select>
            <select id="habits-status-filter" class="select" aria-label="Filter by status">
              <option value="all" ${state.filters.status === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="done" ${state.filters.status === 'done' ? 'selected' : ''}>Completed</option>
              <option value="pending" ${state.filters.status === 'pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
        </div>

        <div id="habits-list-container" style="display:flex;flex-direction:column;gap:14px;">
          ${renderHabitsFilteredHtml()}
        </div>
      </div>
    `;
  }

  function renderAnalyticsView() {
    const dateKey = state.selectedDate;
    const day = computeDayStats(dateKey);
    const week = getRollingStats(dateKey, 7);
    const month = getRollingStats(dateKey, 30);
    const archivedCount = state.tasks.filter((t) => t.is_archived).length;

    const breakdownHtml = state.categories
      .map((cat) => {
        const preset = getThemePreset(cat.color_theme);
        const cs = getCategoryStats(cat.id, dateKey);
        const logs7 = getLastNDates(dateKey, 7).reduce(
          (acc, dk) => {
            const s = getCategoryStats(cat.id, dk);
            acc.done += s.done;
            acc.total += s.total;
            return acc;
          },
          { done: 0, total: 0 }
        );
        const pct7 = logs7.total > 0 ? Math.round((logs7.done / logs7.total) * 100) : 0;

        return `
          <div>
            <div class="breakdown-top">
              <span>${cat.emoji} ${escapeHtml(cat.name)}</span>
              <span style="color:${preset.hex};">${cs.pct}% today • ${pct7}% 7d</span>
            </div>
            <div class="progress-track progress-track-sm" style="height:10px;margin-top:0;">
              <div class="progress-fill" style="width:${Math.max(cs.pct > 0 ? 4 : 0, cs.pct)}%;background:${preset.hex};"></div>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="view-stack">
        <div>
          <h2 class="page-heading">Historical Analytics</h2>
          <p class="page-subtitle">Powered by permanent daily_snapshots and daily_task_logs.</p>
        </div>

        <div class="stats-grid-2">
          <div class="card">
            <span class="section-label">Selected Day</span>
            <p class="stat-value">${day.pct}%</p>
            <p class="stat-hint text-positive">${day.done} / ${day.total} done</p>
          </div>
          <div class="card">
            <span class="section-label">7-Day Average</span>
            <p class="stat-value">${week.pct}%</p>
            <p class="stat-hint" style="color:var(--accent-text);">${week.done} / ${week.total} logged</p>
          </div>
          <div class="card">
            <span class="section-label">30-Day Rate</span>
            <p class="stat-value">${month.pct}%</p>
            <p class="stat-hint">${state.snapshots.length} snapshots</p>
          </div>
          <div class="card">
            <span class="section-label">Preserved Logs</span>
            <p class="stat-value">${state.logs.length}</p>
            <p class="stat-hint">${archivedCount} archived tasks</p>
          </div>
        </div>

        <section class="card">
          <h3 class="section-label" style="color:var(--text-primary);margin-bottom:14px;">Category Breakdown</h3>
          <div class="breakdown-list">${breakdownHtml}</div>
        </section>

        <section class="card">
          <div class="section-header-row" style="margin-bottom:8px;">
            <h3 class="section-label" style="color:var(--text-primary);">7-Day Completion Trend</h3>
            <span class="live-pill">Snapshots</span>
          </div>
          ${buildWeeklyPulseSVG(dateKey)}
        </section>
      </div>
    `;
  }

  function renderStreaksView() {
    const streaks = getStreakMetrics();
    const today = getTodayKey();
    const calDates = getLastNDates(today, 35);
    const firstWeekday = parseDateKey(calDates[0]).getDay();
    const dayHeaders = DAY_SHORT.map((d) => `<span class="cal-day-header">${d}</span>`).join('');
    const spacers = Array.from({ length: firstWeekday }, () => `<span></span>`).join('');

    const cells = calDates
      .map((dk) => {
        const ds = computeDayStats(dk);
        const lvl = heatLevel(ds.pct);
        return `
          <button type="button" class="cal-cell lvl-${lvl} ${dk === today ? 'is-today' : ''}"
                  data-action="select-date" data-date="${dk}"
                  title="${dk}: ${ds.done}/${ds.total} (${ds.pct}%)">
            ${parseDateKey(dk).getDate()}
          </button>
        `;
      })
      .join('');

    const milestoneCards = MILESTONES.map((m) => {
      const unlocked = streaks.longest >= m.days;
      const pct = Math.min(100, Math.round((streaks.longest / m.days) * 100));
      return `
        <div class="card milestone-card ${unlocked ? 'unlocked' : ''}">
          <div class="milestone-icon">${m.icon}</div>
          <div class="milestone-body">
            <div class="milestone-top">
              <span class="milestone-title">${escapeHtml(m.title)}</span>
              <span class="task-badge ${unlocked ? 'badge-done' : ''}" style="${unlocked ? '' : 'background:var(--bg-subtle);color:var(--text-muted);'}">
                ${unlocked ? 'UNLOCKED' : `${pct}%`}
              </span>
            </div>
            <p class="milestone-desc">${escapeHtml(m.desc)}</p>
            <div class="progress-track progress-track-sm">
              <div class="progress-fill" style="width:${pct}%;background:${unlocked ? 'var(--success)' : 'var(--accent)'};"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="view-stack">
        <section class="card streak-hero">
          <span class="streak-hero-kicker">Active Consistency Streak</span>
          <div class="streak-hero-row">
            <div>
              <p class="streak-hero-val">${streaks.current} Days 🔥</p>
              <p class="streak-hero-sub">Best streak: <strong>${streaks.longest} days</strong></p>
            </div>
            <span class="streak-hero-pill">${state.snapshots.length} snapshots</span>
          </div>
        </section>

        <section class="card">
          <div class="section-header-row" style="margin-bottom:4px;">
            <h3 class="section-label" style="color:var(--text-primary);">35-Day Streak Calendar</h3>
            <span class="section-label">Tap any day</span>
          </div>
          <div class="calendar-heat-grid">
            ${dayHeaders}${spacers}${cells}
          </div>
        </section>

        <section style="display:flex;flex-direction:column;gap:10px;">
          <h3 class="section-label">Milestone Badges</h3>
          ${milestoneCards}
        </section>
      </div>
    `;
  }

  function renderSettingsView() {
    const isDark = state.theme === 'dark';
    const isCloud = state.mode === 'supabase' && Boolean(state.user);
    const isConnected = state.supabaseConnected;

    const statusBadge = isConnected
      ? `<span class="day-badge badge-today">Connected to Supabase</span>`
      : `<span class="day-badge badge-future">Local Demo Mode</span>`;

    const connDesc = isCloud
      ? `Signed in as ${state.user.email || state.user.id}`
      : isConnected
        ? 'Connected to Supabase. Sign in or sign up to sync permanent PostgreSQL history.'
        : state.isSupabaseConfigured
          ? 'Could not verify live Supabase response — showing localStorage demo mode.'
          : 'Add valid SUPABASE_URL (https://...) and SUPABASE_PUBLISHABLE_KEY in config.js to enable cloud sync.';

    const demoBanner = !state.isSupabaseConfigured
      ? `<div class="mono-box" style="background:var(--warning-bg);color:var(--warning-text);border:1px solid rgba(245,158,11,0.35);">
           Using <strong>Local Demo Mode</strong> (localStorage). Configure <code>config.js</code> with your Supabase Project URL and Publishable Key to sync permanently.
         </div>`
      : state.supabaseSchemaMissing
        ? `<div class="mono-box" style="background:var(--warning-bg);color:var(--warning-text);border:1px solid rgba(245,158,11,0.35);">
             Supabase connected, but database tables were not found (<code>PGRST205</code>). Run <code>supabase_schema.sql</code> in your Supabase SQL Editor to create <code>categories</code>, <code>tasks</code>, <code>daily_task_logs</code>, and <code>daily_snapshots</code>.
           </div>`
        : '';

    const authButtons = state.isSupabaseConfigured
      ? isCloud
        ? `<button type="button" class="btn btn-secondary btn-sm" data-action="sign-out">Sign Out</button>`
        : `<button type="button" class="btn btn-primary btn-sm" data-action="open-auth">Sign In / Sign Up</button>`
      : '';

    return `
      <div class="view-stack">
        <div>
          <h2 class="page-heading">Settings</h2>
          <p class="page-subtitle">Theme, Supabase connection, account, and full data export.</p>
        </div>

        <section class="card">
          <div class="settings-row">
            <div>
              <h3 class="settings-title">Dark Mode</h3>
              <p class="settings-desc">Switch between warm cream light and midnight dark theme.</p>
            </div>
            <button type="button" class="switch-btn ${isDark ? 'on' : ''}"
                    data-action="toggle-theme" role="switch" aria-checked="${isDark}" aria-label="Toggle dark mode">
              <span class="switch-thumb"></span>
            </button>
          </div>
        </section>

        <section class="card">
          <div class="settings-row">
            <div>
              <h3 class="settings-title">Supabase Connection</h3>
              <p class="settings-desc">${escapeHtml(connDesc)}</p>
            </div>
            ${statusBadge}
          </div>
          ${demoBanner}
          <div class="mono-box">
            Mode: ${isCloud ? 'PostgreSQL + RLS (Live)' : isConnected ? 'Supabase Ready (Sign in to sync)' : 'localStorage Fallback (3-Day Demo Seed)'}
            ${state.lastSyncedAt ? ` • Last sync: ${new Date(state.lastSyncedAt).toLocaleTimeString()}` : ''}
          </div>
          ${state.supabaseNotice ? `<p style="font-size:11px;color:var(--text-muted);margin-top:8px;">${escapeHtml(state.supabaseNotice)}</p>` : ''}
          <div class="settings-btn-row">
            ${authButtons}
            <button type="button" class="btn btn-secondary btn-sm" data-action="sync">
              <i data-lucide="refresh-cw" class="icon-xxs"></i>
              <span>Sync Now</span>
            </button>
          </div>
        </section>

        <section class="card lock-banner">
          <div class="settings-row">
            <div>
              <h3 class="settings-title">🔒 Strict Day-Lock Active</h3>
              <p class="settings-desc">
                Only today can be edited. Past undone tasks are locked as Missed and future tasks stay Scheduled.
              </p>
            </div>
            <span class="day-badge" style="background:var(--accent);color:#fff;">ON</span>
          </div>
        </section>

        <section class="card">
          <h3 class="settings-title">Export Full History (CSV / JSON)</h3>
          <p class="settings-desc">
            Downloads all tasks (including archived), daily_task_logs, and daily_snapshots for Excel, Python, or Power BI.
          </p>
          <div class="settings-btn-row">
            <button type="button" class="btn btn-primary btn-sm" data-action="export-csv">
              <i data-lucide="file-spreadsheet" class="icon-xxs"></i>
              <span>Export Full History (CSV)</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-json">
              <i data-lucide="download" class="icon-xxs"></i>
              <span>Export Full History (JSON)</span>
            </button>
          </div>
        </section>

        ${state.mode === 'local'
          ? `
            <section class="card danger-card">
              <h3 class="settings-title" style="color:var(--danger-text);">Reset Demo Data</h3>
              <p class="settings-desc" style="color:var(--danger-text);opacity:0.88;">
                Restore default categories, tasks, and 3 days of pre-seeded completion history.
              </p>
              <div class="settings-btn-row">
                <button type="button" class="btn btn-danger btn-sm" data-action="reset-demo">Reset Demo Data</button>
              </div>
            </section>
          `
          : ''
        }
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // 11. CATEGORY SLIDE-UP DRAWER
  // -------------------------------------------------------------------------
  function renderCategoryModal() {
    const modal = document.getElementById('category-modal');
    const card = document.getElementById('category-modal-card');
    if (!modal || !card) return;

    if (!state.activeModalCatId) {
      modal.classList.add('hidden');
      return;
    }

    const cat = getCategory(state.activeModalCatId);
    const theme = getThemePreset(cat.color_theme);
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);
    const cs = getCategoryStats(cat.id, dateKey);

    const tasksHtml = cs.tasks.length
      ? cs.tasks.map((t) => renderTaskRow(t, dateKey, { allowEdit: true })).join('')
      : `<div class="empty-state">No active tasks scheduled for this day.</div>`;

    const footerHtml =
      dayStatus !== 'past'
        ? `
          <form class="drawer-footer" data-form="add-task" data-cat-id="${escapeHtml(cat.id)}">
            <input type="text" class="input" name="title" placeholder="New habit (e.g. Evening walk)" maxlength="120" required />
            <label class="checkbox-label">
              <input type="checkbox" name="repeat_daily" checked />
              <span>Repeat Daily (appears every day)</span>
            </label>
            <button type="submit" class="btn btn-cat">+ Add Task to ${escapeHtml(cat.name)}</button>
          </form>
        `
        : `
          <div class="drawer-footer" style="text-align:center;">
            <p style="font-size:12px;font-weight:700;color:var(--text-muted);">
              🔒 Past days are locked. Undone tasks cannot be completed retroactively.
            </p>
          </div>
        `;

    card.className = `modal-drawer ${theme.className}`;
    card.innerHTML = `
      <div class="drawer-header">
        <div class="drawer-header-top">
          <div class="drawer-title-wrap">
            <span class="drawer-emoji-box">${cat.emoji}</span>
            <div>
              <h2 id="category-modal-title" class="drawer-title">${escapeHtml(cat.name)}</h2>
              <p class="drawer-subtitle">
                ${cs.done} / ${cs.total} completed • ${cs.pct}% ${dayStatus !== 'today' ? '• 🔒 Locked' : ''}
              </p>
            </div>
          </div>
          <button type="button" class="drawer-close-btn" data-action="close-modal" aria-label="Close drawer">
            <i data-lucide="x" class="icon-xs"></i>
          </button>
        </div>
        <div class="progress-track progress-track-sm" style="background:rgba(255,255,255,0.45);margin-top:12px;">
          <div class="progress-fill" style="width:${cs.pct}%;background:var(--cat-accent);"></div>
        </div>
      </div>

      <div class="drawer-body">
        <div class="section-header-row" style="margin-bottom:2px;">
          <span class="section-label">Tasks for ${dayStatus === 'today' ? 'Today' : getReadableDate(dateKey)}</span>
          ${dayStatus !== 'today'
            ? `<span class="day-badge ${dayStatus === 'past' ? 'badge-past' : 'badge-future'}">🔒 Locked</span>`
            : `<span class="section-label">${cs.tasks.length} active</span>`
          }
        </div>
        <div class="task-list">${tasksHtml}</div>
      </div>

      ${footerHtml}
    `;

    modal.classList.remove('hidden');
    refreshIcons();
  }

  // -------------------------------------------------------------------------
  // 12. RENDER HEADER & MAIN
  // -------------------------------------------------------------------------
  function renderHeader() {
    const dot = document.getElementById('conn-dot');
    const label = document.getElementById('conn-label');
    if (dot && label) {
      dot.className = 'status-dot';
      if (state.mode === 'supabase' && state.user) {
        dot.classList.add('dot-online');
        label.textContent = 'Connected to Supabase';
      } else if (state.supabaseConnected) {
        dot.classList.add('dot-online');
        label.textContent = 'Supabase Ready';
      } else if (state.isSupabaseConfigured) {
        dot.classList.add('dot-offline');
        label.textContent = 'Offline / Demo';
      } else {
        dot.classList.add('dot-local');
        label.textContent = 'Local Demo Mode';
      }
    }

    const tfTabs = document.getElementById('timeframe-tabs');
    if (tfTabs) tfTabs.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'analytics'));
    document.querySelectorAll('.tf-btn').forEach((btn) => {
      const active = btn.dataset.tf === state.timeframe;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const dateBar = document.getElementById('date-bar');
    if (dateBar) dateBar.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'habits'));

    const dayStatus = getDayStatus(state.selectedDate);
    const labelEl = document.getElementById('selected-date-label');
    const badgeEl = document.getElementById('selected-date-badge');
    const jumpBtn = document.getElementById('jump-today-btn');

    if (labelEl) labelEl.textContent = getReadableDate(state.selectedDate);
    if (badgeEl) {
      badgeEl.className = 'day-badge';
      if (dayStatus === 'today') {
        badgeEl.textContent = 'TODAY';
        badgeEl.classList.add('badge-today');
      } else if (dayStatus === 'past') {
        badgeEl.textContent = 'PAST DAY (LOCKED)';
        badgeEl.classList.add('badge-past');
      } else {
        badgeEl.textContent = 'FUTURE DAY';
        badgeEl.classList.add('badge-future');
      }
    }
    if (jumpBtn) jumpBtn.classList.toggle('hidden', dayStatus === 'today');

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === state.nav);
    });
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
  // 13. MUTATIONS (Soft Deletes Only + Automatic daily_snapshots Upsert)
  // -------------------------------------------------------------------------
  async function toggleTask(taskId) {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);

    if (dayStatus !== 'today') {
      showLockedToast(dayStatus);
      return;
    }

    const task = state.tasks.find((t) => t.id === taskId && !t.is_archived);
    if (!task) return;

    const existing = getLogEntry(taskId, dateKey);
    const nextCompleted = !(existing && existing.status === 'completed');
    const nextStatus = nextCompleted ? 'completed' : 'pending';
    const completedAt = nextCompleted ? new Date().toISOString() : null;
    const userId = state.mode === 'supabase' && state.user ? state.user.id : LOCAL_USER_ID;

    const prevLog = existing ? { ...existing } : null;
    const updatedRow = {
      id: existing ? existing.id : generateUuid(),
      user_id: userId,
      task_id: task.id,
      category_id: task.category_id,
      log_date: dateKey,
      status: nextStatus,
      completed_at: completedAt,
      created_at: existing ? existing.created_at : new Date().toISOString(),
    };

    const idx = state.logs.findIndex((l) => l.log_date === dateKey && l.task_id === task.id);
    if (idx !== -1) state.logs[idx] = updatedRow;
    else state.logs.push(updatedRow);
    rebuildIndexes();
    ensureLocalSnapshot(dateKey);
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'supabase' || !state.supabase || !state.user) {
      showToast(nextCompleted ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextCompleted ? '✅' : '↩️');
      return;
    }

    const { data, error } = await state.supabase
      .from('daily_task_logs')
      .upsert(
        {
          user_id: userId,
          task_id: task.id,
          category_id: task.category_id,
          log_date: dateKey,
          status: nextStatus,
          completed_at: completedAt,
        },
        { onConflict: 'user_id,task_id,log_date' }
      )
      .select()
      .single();

    if (error) {
      // Rollback optimistic update on failure
      const rollbackIdx = state.logs.findIndex((l) => l.log_date === dateKey && l.task_id === task.id);
      if (prevLog && rollbackIdx !== -1) state.logs[rollbackIdx] = prevLog;
      else if (rollbackIdx !== -1) state.logs.splice(rollbackIdx, 1);
      rebuildIndexes();
      renderAll();
      showToast(`Could not save log: ${error.message}`, '⚠️', 'error');
      return;
    }

    if (data) {
      const saveIdx = state.logs.findIndex((l) => l.log_date === dateKey && l.task_id === task.id);
      if (saveIdx !== -1) state.logs[saveIdx] = data;
      rebuildIndexes();
    }

    await upsertSnapshotToSupabase(dateKey);
    renderAll();
    showToast(nextCompleted ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextCompleted ? '✅' : '↩️');
  }

  async function addTask({ categoryId, title, repeatDaily }) {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return;
    const dateKey = state.selectedDate;
    if (getDayStatus(dateKey) === 'past') {
      showLockedToast('past');
      return;
    }

    const userId = state.mode === 'supabase' && state.user ? state.user.id : LOCAL_USER_ID;
    const newTask = {
      id: generateUuid(),
      user_id: userId,
      category_id: categoryId,
      title: cleanTitle,
      repeat_daily: Boolean(repeatDaily),
      created_date: dateKey,
      is_archived: false,
      archived_at: null,
      created_at: new Date().toISOString(),
    };

    state.tasks.push(newTask);
    ensureLocalSnapshot(dateKey);
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'supabase' || !state.supabase || !state.user) {
      showToast(`Added "${cleanTitle}" (${newTask.repeat_daily ? 'Daily' : 'Once'})`, '🎉');
      return;
    }

    beginLoading('Adding habit...');
    try {
      const { data, error } = await state.supabase
        .from('tasks')
        .insert({
          id: newTask.id,
          user_id: userId,
          category_id: newTask.category_id,
          title: newTask.title,
          repeat_daily: newTask.repeat_daily,
          created_date: newTask.created_date,
          is_archived: false,
          archived_at: null,
        })
        .select()
        .single();

      if (error) {
        state.tasks = state.tasks.filter((t) => t.id !== newTask.id);
        renderAll();
        showToast(`Failed to add task: ${error.message}`, '⚠️', 'error');
        return;
      }

      if (data) {
        const idx = state.tasks.findIndex((t) => t.id === newTask.id);
        if (idx !== -1) state.tasks[idx] = data;
      }
      if (dateKey === getTodayKey()) {
        await upsertSnapshotToSupabase(dateKey);
      }
      renderAll();
      showToast(`Added "${cleanTitle}"`, '🎉');
    } finally {
      endLoading();
    }
  }

  async function updateTask(taskId, patch) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const prev = { ...state.tasks[idx] };
    state.tasks[idx] = { ...prev, ...patch };
    ensureLocalSnapshot(getTodayKey());
    saveLocalDemo();
    renderAll();

    if (state.mode !== 'supabase' || !state.supabase || !state.user) return;

    const { data, error } = await state.supabase
      .from('tasks')
      .update(patch)
      .eq('id', taskId)
      .select()
      .single();

    if (error) {
      const rIdx = state.tasks.findIndex((t) => t.id === taskId);
      if (rIdx !== -1) state.tasks[rIdx] = prev;
      renderAll();
      showToast(`Update failed: ${error.message}`, '⚠️', 'error');
      return;
    }
    if (data) {
      const sIdx = state.tasks.findIndex((t) => t.id === taskId);
      if (sIdx !== -1) state.tasks[sIdx] = data;
    }
    await upsertSnapshotToSupabase(getTodayKey());
    renderAll();
  }

  // Soft delete ONLY: never runs DELETE on public.tasks
  async function archiveTask(taskId) {
    const task = state.tasks.find((t) => t.id === taskId && !t.is_archived);
    if (!task) return;
    const archivedAt = new Date().toISOString();
    await updateTask(taskId, { is_archived: true, archived_at: archivedAt });
    showToast(`Archived "${task.title}" (history kept)`, '📦');
  }

  async function toggleRepeatDaily(taskId) {
    const task = state.tasks.find((t) => t.id === taskId && !t.is_archived);
    if (!task) return;
    const nextRepeat = !task.repeat_daily;
    await updateTask(taskId, { repeat_daily: nextRepeat });
    showToast(nextRepeat ? `"${task.title}" repeats daily` : `"${task.title}" set to once`, '🔁');
  }

  // -------------------------------------------------------------------------
  // 14. FULL HISTORY EXPORT (CSV & JSON)
  // -------------------------------------------------------------------------
  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function exportFullHistoryJson() {
    const payload = {
      app: 'ULTIMATE TRACKER',
      exported_at: new Date().toISOString(),
      source: state.mode,
      categories: state.categories,
      tasks: state.tasks,
      daily_task_logs: state.logs,
      daily_snapshots: state.snapshots,
    };
    downloadTextFile(
      `ultimate-tracker-history-${getTodayKey()}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    showToast('Full history exported (JSON)', '📥');
  }

  function exportFullHistoryCsv() {
    const headers = [
      'record_type',
      'id',
      'user_id',
      'date',
      'category_id',
      'task_id',
      'title',
      'repeat_daily',
      'is_archived',
      'archived_at',
      'status',
      'completed_at',
      'total_tasks',
      'completed_tasks',
      'completion_pct',
      'timestamp',
    ];
    const rows = [headers.join(',')];

    for (const t of state.tasks) {
      rows.push(
        [
          'task', t.id, t.user_id, t.created_date, t.category_id, t.id, t.title,
          t.repeat_daily, t.is_archived, t.archived_at || '', '', '', '', '', '', t.created_at,
        ].map(csvCell).join(',')
      );
    }

    for (const l of state.logs) {
      rows.push(
        [
          'daily_task_log', l.id, l.user_id, l.log_date, l.category_id, l.task_id, '',
          '', '', '', l.status, l.completed_at || '', '', '', '', l.created_at,
        ].map(csvCell).join(',')
      );
    }

    for (const s of state.snapshots) {
      rows.push(
        [
          'daily_snapshot', '', s.user_id, s.snapshot_date, '', '', '',
          '', '', '', '', '', s.total_tasks, s.completed_tasks, s.completion_pct, s.updated_at,
        ].map(csvCell).join(',')
      );
    }

    downloadTextFile(
      `ultimate-tracker-history-${getTodayKey()}.csv`,
      rows.join('\n'),
      'text/csv;charset=utf-8'
    );
    showToast('Full history exported (CSV)', '📊');
  }

  // -------------------------------------------------------------------------
  // 15. SUPABASE AUTH HANDLERS
  // -------------------------------------------------------------------------
  async function handleAuthSubmit(form) {
    if (!state.supabase) return;
    const email = String(form.email.value || '').trim();
    const password = String(form.password.value || '');
    const errEl = document.getElementById('auth-error');
    const submitBtn = document.getElementById('auth-submit-btn');

    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    if (submitBtn) submitBtn.disabled = true;

    try {
      const result =
        state.authMode === 'signup'
          ? await state.supabase.auth.signUp({ email, password })
          : await state.supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        if (errEl) {
          errEl.textContent = result.error.message;
          errEl.classList.remove('hidden');
        }
        return;
      }

      if (state.authMode === 'signup' && !result.data.session) {
        showToast('Check your email to confirm your account!', '📧');
        closeAuthModal();
        return;
      }

      state.user = result.data.user || (result.data.session ? result.data.session.user : null);
      closeAuthModal();
      form.reset();
      await syncFromSupabase({ silent: false });
    } catch (err) {
      if (errEl) {
        errEl.textContent = err && err.message ? err.message : 'Authentication failed.';
        errEl.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function handleSignOut() {
    if (!state.supabase) return;
    beginLoading('Signing out...');
    try {
      const { error } = await state.supabase.auth.signOut();
      if (error) {
        showToast(`Sign out error: ${error.message}`, '⚠️', 'error');
        return;
      }
      state.user = null;
      hydrateDemoState();
      renderAll();
      showToast('Signed out — switched to Local Demo Mode.', '👋');
    } finally {
      endLoading();
    }
  }

  // -------------------------------------------------------------------------
  // 16. EVENT DELEGATION & BOOTSTRAP
  // -------------------------------------------------------------------------
  function handleClick(event) {
    if (event.target.id === 'category-modal') {
      state.activeModalCatId = null;
      state.editingTaskId = null;
      renderCategoryModal();
      return;
    }
    if (event.target.id === 'confirm-modal') {
      closeConfirmModal();
      return;
    }
    if (event.target.id === 'auth-modal') {
      closeAuthModal();
      return;
    }

    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.dataset.action;

    switch (action) {
      case 'nav':
        state.nav = trigger.dataset.nav || 'dashboard';
        renderAll();
        break;
      case 'timeframe':
        state.timeframe = trigger.dataset.tf || 'weekly';
        renderAll();
        break;
      case 'shift-date':
        state.selectedDate = addDaysToKey(state.selectedDate, Number.parseInt(trigger.dataset.delta || '0', 10));
        renderAll();
        break;
      case 'jump-today':
        state.selectedDate = getTodayKey();
        renderAll();
        break;
      case 'select-date':
        if (trigger.dataset.date) {
          state.selectedDate = trigger.dataset.date;
          state.nav = 'dashboard';
          renderAll();
        }
        break;
      case 'open-category':
        state.activeModalCatId = trigger.dataset.catId;
        state.editingTaskId = null;
        renderCategoryModal();
        break;
      case 'close-modal':
        state.activeModalCatId = null;
        state.editingTaskId = null;
        renderCategoryModal();
        break;
      case 'toggle-task':
        toggleTask(trigger.dataset.taskId);
        break;
      case 'toggle-repeat':
        toggleRepeatDaily(trigger.dataset.taskId);
        break;
      case 'start-edit':
        state.editingTaskId = trigger.dataset.taskId;
        renderAll();
        break;
      case 'cancel-edit':
        state.editingTaskId = null;
        renderAll();
        break;
      case 'archive-task':
        archiveTask(trigger.dataset.taskId);
        break;
      case 'filter-cat':
        state.filters.category = trigger.dataset.cat || 'all';
        renderAll();
        break;
      case 'toggle-theme':
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        renderAll();
        break;
      case 'sync':
        if (state.mode === 'supabase' && state.user) {
          syncFromSupabase({ silent: false });
        } else if (state.isSupabaseConfigured) {
          openAuthModal('signin');
        } else {
          showToast('Local Demo Mode — add Supabase keys in config.js to sync.', '💾');
        }
        break;
      case 'export-csv':
        exportFullHistoryCsv();
        break;
      case 'export-json':
        exportFullHistoryJson();
        break;
      case 'open-auth':
        openAuthModal('signin');
        break;
      case 'close-auth':
        closeAuthModal();
        break;
      case 'auth-mode':
        state.authMode = trigger.dataset.mode === 'signup' ? 'signup' : 'signin';
        syncAuthTabs();
        break;
      case 'use-demo-mode':
        closeAuthModal();
        hydrateDemoState();
        renderAll();
        showToast('Using Local Demo Mode', '💾');
        break;
      case 'sign-out':
        handleSignOut();
        break;
      case 'reset-demo':
        openConfirmModal(
          'Reset Demo Data',
          'Restore all default categories, tasks, and 3 days of pre-seeded completion history?',
          () => {
            localStorage.removeItem(STORAGE_KEY_DEMO);
            hydrateDemoState();
            state.selectedDate = getTodayKey();
            renderAll();
            showToast('Demo data restored', '🔄');
          },
          'Reset'
        );
        break;
      case 'close-confirm':
        closeConfirmModal();
        break;
      default:
        break;
    }
  }

  function handleSubmit(event) {
    const form = event.target;
    if (!form || !form.dataset || !form.dataset.form) return;
    event.preventDefault();

    const kind = form.dataset.form;
    if (kind === 'add-task') {
      const catId = form.dataset.catId;
      const title = form.title ? form.title.value : '';
      const repeatDaily = form.repeat_daily ? form.repeat_daily.checked : true;
      addTask({ categoryId: catId, title, repeatDaily });
      form.reset();
      if (form.repeat_daily) form.repeat_daily.checked = true;
    } else if (kind === 'edit-task') {
      const taskId = form.dataset.taskId;
      const title = form.title ? form.title.value.trim() : '';
      const repeatDaily = form.repeat_daily ? form.repeat_daily.checked : true;
      if (!title) return;
      state.editingTaskId = null;
      updateTask(taskId, { title, repeat_daily: repeatDaily });
      showToast('Task updated', '✏️');
    } else if (kind === 'auth') {
      handleAuthSubmit(form);
    }
  }

  function handleInput(event) {
    if (event.target.id === 'habits-search-input') {
      state.filters.search = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredHtml();
        refreshIcons();
      }
    }
  }

  function handleChange(event) {
    if (event.target.id === 'habits-repeat-filter') {
      state.filters.repeat = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredHtml();
        refreshIcons();
      }
    } else if (event.target.id === 'habits-status-filter') {
      state.filters.status = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredHtml();
        refreshIcons();
      }
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      state.activeModalCatId = null;
      state.editingTaskId = null;
      renderCategoryModal();
      closeConfirmModal();
      closeAuthModal();
    } else if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[role="button"][data-action]')) {
      event.preventDefault();
      event.target.click();
    }
  }

  async function initSupabaseOrFallback() {
    const cfg = window.SUPABASE_CONFIG || (typeof SUPABASE_CONFIG !== 'undefined' ? SUPABASE_CONFIG : {}) || {};
    const url = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(cfg.SUPABASE_PUBLISHABLE_KEY || '').trim();
    const hasValidUrl = url.startsWith('https://') && !isPlaceholder(url);
    const hasValidKey = key.length > 0 && !isPlaceholder(key);

    // Stay in localStorage demo mode if credentials are missing/invalid or CDN failed to load
    if (!hasValidUrl || !hasValidKey) {
      state.isSupabaseConfigured = false;
      state.supabaseConnected = false;
      state.supabaseSchemaMissing = false;
      state.supabaseNotice = '';
      hydrateDemoState();
      renderAll();
      return;
    }

    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      state.isSupabaseConfigured = false;
      state.supabaseConnected = false;
      state.supabaseNotice = 'Supabase JS CDN (@supabase/supabase-js@2) failed to load.';
      hydrateDemoState();
      renderAll();
      showToast('Supabase CDN not loaded — using Local Demo Mode.', '⚠️', 'error');
      return;
    }

    try {
      state.supabase = window.supabase.createClient(url, key);
      state.isSupabaseConfigured = true;
      state.supabaseSchemaMissing = false;
      state.supabaseNotice = '';

      // Lightweight connectivity ping against public.categories (or Auth session fallback)
      const ping = await state.supabase.from('categories').select('id').limit(1);
      if (ping.error) {
        if (ping.error.code === 'PGRST205') {
          // Project endpoint responded, but tables haven't been created via supabase_schema.sql yet
          state.supabaseConnected = true;
          state.supabaseSchemaMissing = true;
          state.supabaseNotice = 'Connected to project API; run supabase_schema.sql in SQL Editor.';
        } else {
          state.supabaseConnected = false;
          state.supabaseNotice = ping.error.message || 'Supabase ping failed.';
        }
      } else {
        state.supabaseConnected = true;
      }

      const { data, error } = await state.supabase.auth.getSession();
      if (error) {
        state.supabaseNotice = `Auth check failed: ${error.message}`;
        showToast(`Auth session check failed: ${error.message}`, '⚠️', 'error');
        hydrateDemoState();
        renderAll();
        return;
      }

      if (data && data.session && data.session.user && !state.supabaseSchemaMissing) {
        state.user = data.session.user;
        await syncFromSupabase({ silent: true });
      } else {
        hydrateDemoState();
        renderAll();
        if (!state.supabaseSchemaMissing && (!data || !data.session)) {
          openAuthModal('signin');
        }
      }

      state.supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && session && session.user && (!state.user || state.user.id !== session.user.id)) {
          state.user = session.user;
          if (!state.supabaseSchemaMissing) {
            syncFromSupabase({ silent: true });
          } else {
            renderAll();
          }
        } else if (event === 'SIGNED_OUT') {
          state.user = null;
          hydrateDemoState();
          renderAll();
        }
      });
    } catch (err) {
      console.warn('Supabase initialization failed:', err);
      state.isSupabaseConfigured = true;
      state.supabaseConnected = false;
      state.supabaseNotice = err && err.message ? err.message : 'Connection failed.';
      hydrateDemoState();
      renderAll();
      showToast('Could not connect to Supabase — using Local Demo Mode.', '⚠️', 'error');
    }
  }

  function boot() {
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('input', handleInput);
    document.addEventListener('change', handleChange);
    document.addEventListener('keydown', handleKeyDown);

    const confirmBtn = document.getElementById('confirm-action-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const fn = confirmCallback;
        closeConfirmModal();
        if (typeof fn === 'function') fn();
      });
    }

    // Immediate paint, then connect to Supabase if configured
    hydrateDemoState();
    renderAll();
    initSupabaseOrFallback();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
