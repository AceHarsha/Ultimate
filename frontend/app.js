/* ==========================================================================
   ULTIMATE TRACKER — Vanilla JS Application & AWS API Client
   ========================================================================== */
(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. THEME COLOR MAPS & STATIC METADATA (Defined at top of app.js)
  // -------------------------------------------------------------------------
  const STORAGE_KEY = 'ultimate_tracker_cache_v1';
  const API_TIMEOUT_MS = 10000;

  const THEME_COLORS = {
    pink: {
      themeClass: 'theme-pink',
      label: 'Pink Rose',
      hex: '#ec4899',
      hexDark: '#f472b6',
      softHex: '#fce7f3',
    },
    amber: {
      themeClass: 'theme-amber',
      label: 'Amber Gold',
      hex: '#f59e0b',
      hexDark: '#fbbf24',
      softHex: '#fef3c7',
    },
    emerald: {
      themeClass: 'theme-emerald',
      label: 'Emerald Mint',
      hex: '#10b981',
      hexDark: '#34d399',
      softHex: '#d1fae5',
    },
    purple: {
      themeClass: 'theme-purple',
      label: 'Royal Purple',
      hex: '#a855f7',
      hexDark: '#c084fc',
      softHex: '#f3e8ff',
    },
  };

  const CATEGORIES = [
    { id: 'mind',   name: 'MIND',            emoji: '🧠', colorKey: 'pink' },
    { id: 'body',   name: 'BODY',            emoji: '💪', colorKey: 'amber' },
    { id: 'career', name: 'CAREER',          emoji: '🚀', colorKey: 'emerald' },
    { id: 'wealth', name: 'WEALTH & SKILLS', emoji: '💰', colorKey: 'purple' },
  ];

  const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

  const MILESTONES = [
    { days: 7,   title: '7-Day Starter',      desc: 'Build the initial habit loop',       icon: '🌱' },
    { days: 14,  title: '2-Week Momentum',    desc: 'Consistency feels natural',          icon: '🔥' },
    { days: 30,  title: '30-Day Master',      desc: 'Identity-level habit lock-in',       icon: '👑' },
    { days: 60,  title: '60-Day Unstoppable', desc: 'Elite top 1% discipline',            icon: '⚡' },
    { days: 100, title: '100-Day Legend',     desc: 'Superhuman consistency',             icon: '🏆' },
  ];

  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // -------------------------------------------------------------------------
  // 2. CONFIG & DATE UTILITIES
  // -------------------------------------------------------------------------
  function getConfig() {
    const raw = window.APP_CONFIG || {};
    const baseUrl = String(raw.API_BASE_URL || '').trim().replace(/\/+$/, '');
    return {
      apiBaseUrl: baseUrl,
      isCloudConfigured: baseUrl.length > 0,
      demoUserId: String(raw.DEMO_USER_ID || 'demo-user').trim(),
      historyDays: Number(raw.HISTORY_DAYS) > 0 ? Number(raw.HISTORY_DAYS) : 90,
      cognito: raw.COGNITO || {},
    };
  }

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

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isValidDateKey(val) {
    return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
  }

  // -------------------------------------------------------------------------
  // 3. DEFAULT SEED DATA (Today + 3 Days Demo History)
  // -------------------------------------------------------------------------
  function createDemoSeed() {
    const today = getTodayKey();
    const d1 = addDaysToKey(today, -1);
    const d2 = addDaysToKey(today, -2);
    const d3 = addDaysToKey(today, -3);
    const nowIso = new Date().toISOString();

    const tasks = [
      // Mind
      { id: 'm1', categoryId: 'mind', title: 'Meditation',    target: '15 min',   repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'm2', categoryId: 'mind', title: 'Reading',       target: '20 pages', repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'm3', categoryId: 'mind', title: 'Journaling',    target: '1 page',   repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'm4', categoryId: 'mind', title: 'Focus block',   target: '90 min',   repeatDaily: false, createdDate: today, createdAt: nowIso },
      // Body
      { id: 'b1', categoryId: 'body', title: 'Gym / Workout', target: '60 min',   repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'b2', categoryId: 'body', title: '3L Water',      target: '3 Liters', repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'b3', categoryId: 'body', title: '7h Sleep',      target: '7+ hrs',   repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'b4', categoryId: 'body', title: 'Clean Diet',    target: 'No sugar', repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      // Career
      { id: 'c1', categoryId: 'career', title: 'Deep Work 3h',    target: '3 hrs', repeatDaily: true, createdDate: d3, createdAt: nowIso },
      { id: 'c2', categoryId: 'career', title: 'Skills / Coding', target: '1 hr',  repeatDaily: true, createdDate: d3, createdAt: nowIso },
      // Wealth & Skills
      { id: 'w1', categoryId: 'wealth', title: 'Budget check',    target: 'Daily',   repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'w2', categoryId: 'wealth', title: 'AI learning',     target: '45 min',  repeatDaily: true,  createdDate: d3,    createdAt: nowIso },
      { id: 'w3', categoryId: 'wealth', title: 'Finance reading', target: 'Chapter', repeatDaily: false, createdDate: today, createdAt: nowIso },
    ];

    // Today + 3 prior days (yesterday has deliberate missed tasks to showcase Strict Day-Locking)
    const logs = {
      [today]: ['m1', 'm2', 'm3', 'b1', 'b2', 'b3', 'c1', 'c2', 'w1', 'w2'],
      [d1]:    ['m1', 'm2', 'b1', 'b2', 'b3', 'c1', 'c2', 'w1'],
      [d2]:    ['m1', 'm2', 'm3', 'b1', 'b2', 'b3', 'b4', 'c1', 'c2', 'w1', 'w2'],
      [d3]:    ['m1', 'm2', 'm3', 'b1', 'b3', 'b4', 'c1', 'c2', 'w2'],
    };

    return {
      tasks,
      logs,
      settings: {
        theme: 'light',
        weeklyTarget: 28,
      },
    };
  }

  // -------------------------------------------------------------------------
  // 4. APPLICATION STATE & CACHE PERSISTENCE
  // -------------------------------------------------------------------------
  function loadCachedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tasks) && parsed.logs && typeof parsed.logs === 'object') {
          return {
            tasks: parsed.tasks,
            logs: parsed.logs,
            settings: {
              theme: parsed.settings?.theme === 'dark' ? 'dark' : 'light',
              weeklyTarget: Number(parsed.settings?.weeklyTarget) > 0 ? Number(parsed.settings.weeklyTarget) : 28,
            },
            lastSyncedAt: parsed.lastSyncedAt || null,
          };
        }
      }
    } catch (err) {
      console.warn('Could not read local cache:', err);
    }
    return { ...createDemoSeed(), lastSyncedAt: null };
  }

  const initialCache = loadCachedState();

  const state = {
    tasks: initialCache.tasks,
    logs: initialCache.logs,
    settings: initialCache.settings,
    lastSyncedAt: initialCache.lastSyncedAt,

    // Navigation & UI state
    nav: 'dashboard',
    timeframe: 'weekly',
    selectedDate: getTodayKey(),
    activeModalCatId: null,
    editingTaskId: null,

    // Habits master list filters
    filters: {
      search: '',
      category: 'all',
      repeat: 'all',
      status: 'all',
    },

    // Network / sync status
    syncMode: getConfig().isCloudConfigured ? 'offline' : 'local', // 'local' | 'online' | 'offline'
    lastError: null,
    activeRequests: 0,
  };

  function saveCache() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          tasks: state.tasks,
          logs: state.logs,
          settings: state.settings,
          lastSyncedAt: state.lastSyncedAt,
        })
      );
    } catch (err) {
      console.warn('Failed to save cache to localStorage:', err);
    }
  }

  function applyTheme() {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const themeBtn = document.getElementById('theme-quick-btn');
    if (themeBtn) {
      themeBtn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="icon-xs"></i>`;
    }
  }

  // -------------------------------------------------------------------------
  // 5. TOAST, LOADING SPINNER & CONFIRM MODAL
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
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2600);
  }

  function showLockedToast(status) {
    if (status === 'past') {
      showToast('Past days are locked. Undone tasks cannot be completed later.', '🔒');
    } else {
      showToast('Future days are locked until that day arrives.', '🔒');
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

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // -------------------------------------------------------------------------
  // 6. AWS API CLIENT (with timeout, headers & offline fallback)
  // -------------------------------------------------------------------------
  function buildAuthHeaders() {
    const cfg = getConfig();
    const headers = {
      'Content-Type': 'application/json',
      'X-Timezone-Offset': String(new Date().getTimezoneOffset()),
    };

    if (cfg.cognito && cfg.cognito.ENABLED) {
      const tokenKey = cfg.cognito.ID_TOKEN_STORAGE_KEY || 'ultimate_tracker_id_token';
      const token = localStorage.getItem(tokenKey);
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } else if (cfg.demoUserId) {
      headers['X-User-Id'] = cfg.demoUserId;
    }

    return headers;
  }

  async function apiRequest(path, options = {}) {
    const cfg = getConfig();
    if (!cfg.isCloudConfigured) {
      return { skipped: true, ok: true };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
      const response = await fetch(`${cfg.apiBaseUrl}${path}`, {
        method: options.method || 'GET',
        headers: { ...buildAuthHeaders(), ...(options.headers || {}) },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const err = new Error(data.error || `Request failed (${response.status})`);
        err.status = response.status;
        err.isHttpError = true;
        err.payload = data;
        throw err;
      }

      state.syncMode = 'online';
      state.lastError = null;
      state.lastSyncedAt = new Date().toISOString();
      updateHeaderStatus();
      return { ok: true, status: response.status, data };
    } catch (err) {
      clearTimeout(timer);
      if (err.isHttpError) {
        // Server responded (e.g. 400/403/404/500) — keep online state
        state.lastError = err.message;
        throw err;
      }
      // Network failure / timeout / CORS block
      state.syncMode = 'offline';
      state.lastError = err.name === 'AbortError' ? 'Request timed out' : 'Network unavailable';
      updateHeaderStatus();
      throw err;
    }
  }

  async function syncFromCloud({ silent = false } = {}) {
    const cfg = getConfig();
    if (!cfg.isCloudConfigured) {
      state.syncMode = 'local';
      updateHeaderStatus();
      if (!silent) {
        showToast('Running in Local Demo Mode (no API URL configured).', '💾');
      }
      return;
    }

    beginLoading('Syncing with AWS...');
    try {
      const res = await apiRequest(`/state?days=${cfg.historyDays}`);
      if (res.data) {
        if (Array.isArray(res.data.tasks)) {
          state.tasks = res.data.tasks.map((t) => ({
            id: t.id || t.taskId,
            categoryId: CATEGORY_MAP[t.categoryId] ? t.categoryId : 'mind',
            title: String(t.title || ''),
            target: String(t.target || ''),
            repeatDaily: Boolean(t.repeatDaily),
            createdDate: isValidDateKey(t.createdDate) ? t.createdDate : getTodayKey(),
            createdAt: t.createdAt || new Date().toISOString(),
          }));
        }
        if (res.data.logs && typeof res.data.logs === 'object') {
          state.logs = {};
          for (const [dateKey, ids] of Object.entries(res.data.logs)) {
            if (isValidDateKey(dateKey) && Array.isArray(ids)) {
              state.logs[dateKey] = [...new Set(ids.map(String))];
            }
          }
        }
        if (res.data.settings && typeof res.data.settings === 'object') {
          if (res.data.settings.theme === 'dark' || res.data.settings.theme === 'light') {
            state.settings.theme = res.data.settings.theme;
          }
          if (Number(res.data.settings.weeklyTarget) > 0) {
            state.settings.weeklyTarget = Number(res.data.settings.weeklyTarget);
          }
        }
        saveCache();
        applyTheme();
        renderAll();
        if (!silent) showToast('Synced with AWS DynamoDB', '☁️');
      }
    } catch (err) {
      const msg = err.isHttpError
        ? err.message
        : 'AWS unreachable — showing cached offline data.';
      showToast(msg, '⚠️', 'error');
      renderAll();
    } finally {
      endLoading();
    }
  }

  // -------------------------------------------------------------------------
  // 7. ANALYTICS, LOGS & STREAK CALCULATIONS
  // -------------------------------------------------------------------------
  function getTasksForDate(dateKey, categoryId = null) {
    return state.tasks.filter((task) => {
      if (categoryId && task.categoryId !== categoryId) return false;
      return task.repeatDaily || task.createdDate === dateKey;
    });
  }

  function getCompletedSet(dateKey) {
    const arr = state.logs[dateKey];
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function isTaskCompleted(taskId, dateKey) {
    return getCompletedSet(dateKey).has(taskId);
  }

  function setTaskCompletedInMemory(taskId, dateKey, completed) {
    const set = getCompletedSet(dateKey);
    if (completed) set.add(taskId);
    else set.delete(taskId);
    state.logs[dateKey] = [...set];
  }

  function getCategoryStats(categoryId, dateKey = state.selectedDate) {
    const tasks = getTasksForDate(dateKey, categoryId);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskCompleted(t.id, dateKey)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { tasks, done, total, pct };
  }

  function getDayOverallStats(dateKey) {
    const tasks = getTasksForDate(dateKey);
    const total = tasks.length;
    const done = tasks.filter((t) => isTaskCompleted(t.id, dateKey)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { tasks, done, total, pct };
  }

  function getRollingStats(endDateKey, numDays) {
    let done = 0;
    let total = 0;
    for (let i = numDays - 1; i >= 0; i -= 1) {
      const dk = addDaysToKey(endDateKey, -i);
      const ds = getDayOverallStats(dk);
      done += ds.done;
      total += ds.total;
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }

  function getStreakMetrics() {
    const today = getTodayKey();

    // Collect all dates that have at least 1 completed task
    const activeDates = Object.keys(state.logs)
      .filter((dk) => isValidDateKey(dk) && Array.isArray(state.logs[dk]) && state.logs[dk].length > 0 && dk <= today)
      .sort();

    if (activeDates.length === 0) {
      return { current: 0, longest: 0 };
    }

    // Current streak: count backwards starting from today (or yesterday if today not started yet)
    let current = 0;
    let cursor = activeDates.includes(today) ? today : addDaysToKey(today, -1);
    const activeSet = new Set(activeDates);
    while (activeSet.has(cursor)) {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    }

    // Longest streak across all logged dates
    let longest = 0;
    let run = 0;
    let prev = null;
    for (const dk of activeDates) {
      if (prev && addDaysToKey(prev, 1) === dk) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longest) longest = run;
      prev = dk;
    }

    return { current, longest: Math.max(longest, current) };
  }

  function getLastNDates(endDateKey, count) {
    const dates = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      dates.push(addDaysToKey(endDateKey, -i));
    }
    return dates;
  }

  function getGlobalDisplayStats(dateKey = state.selectedDate) {
    const day = getDayOverallStats(dateKey);
    const week = getRollingStats(dateKey, 7);
    const prevWeek = getRollingStats(addDaysToKey(dateKey, -7), 7);
    const month = getRollingStats(dateKey, 30);
    const year = getRollingStats(dateKey, 90);
    const streaks = getStreakMetrics();
    const dayStatus = getDayStatus(dateKey);

    let displayDone = day.done;
    let displayTotal = day.total;
    let displayPct = day.pct;
    let label =
      dayStatus === 'today'
        ? 'habits completed today'
        : `habits completed on ${getReadableDate(dateKey)}`;

    if (state.timeframe === 'weekly') {
      const target = Math.max(1, state.settings.weeklyTarget || Math.max(1, day.total) * 7);
      displayDone = week.done;
      displayTotal = target;
      displayPct = Math.round((week.done / target) * 100);
      label = `habits completed last 7 days (${displayPct}% of target)`;
    } else if (state.timeframe === 'monthly') {
      displayDone = month.done;
      displayTotal = Math.max(1, month.total);
      displayPct = month.pct;
      label = 'habits completed in the last 30 days';
    } else if (state.timeframe === 'yearly') {
      displayDone = year.done;
      displayTotal = Math.max(1, year.total);
      displayPct = year.pct;
      label = 'habits completed in logged 90-day window';
    }

    let badge = { text: 'BUILDING MOMENTUM', icon: '🌱', cls: 'building' };
    if (displayPct >= 100) {
      badge = { text: 'SUPERHUMAN', icon: '⚡', cls: 'superhuman' };
    } else if (displayPct >= 70) {
      badge = { text: 'ON TRACK', icon: '🎯', cls: 'ontrack' };
    }

    const delta = prevWeek.total > 0 ? week.pct - prevWeek.pct : week.pct;

    return {
      day,
      week,
      streaks,
      delta,
      displayDone,
      displayTotal,
      displayPct,
      label,
      badge,
    };
  }

  function heatLevel(pct) {
    if (pct >= 90) return 3;
    if (pct >= 55) return 2;
    if (pct > 0) return 1;
    return 0;
  }

  // -------------------------------------------------------------------------
  // 8. SVG CHART GENERATOR (Weekly Pulse Smooth Area Line)
  // -------------------------------------------------------------------------
  function buildWeeklyPulseSVG(endDateKey) {
    const dates = getLastNDates(endDateKey, 7);
    const points = dates.map((dk) => ({
      dateKey: dk,
      label: DAY_LABELS[parseDateKey(dk).getDay()],
      val: getDayOverallStats(dk).pct,
    }));

    const width = 360;
    const height = 114;
    const padLeft = 34;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 22;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const coords = points.map((pt, idx) => {
      const x = padLeft + (idx / (points.length - 1)) * chartW;
      const y = padTop + chartH - (Math.min(100, Math.max(0, pt.val)) / 100) * chartH;
      return { ...pt, x, y };
    });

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
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${i === coords.length - 1 ? '3.5' : '2.2'}"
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
  // 9. SHARED TASK ROW RENDERER
  // -------------------------------------------------------------------------
  function renderTaskStatusBadge(dayStatus, done) {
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

  function renderTaskRowHtml(task, dateKey, { showCategory = false, allowEdit = false } = {}) {
    const cat = CATEGORY_MAP[task.categoryId] || CATEGORIES[0];
    const themeClass = THEME_COLORS[cat.colorKey].themeClass;
    const dayStatus = getDayStatus(dateKey);
    const isLocked = dayStatus !== 'today';
    const done = isTaskCompleted(task.id, dateKey);

    if (allowEdit && state.editingTaskId === task.id) {
      const catOptions = CATEGORIES.map(
        (c) => `<option value="${c.id}" ${c.id === task.categoryId ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.name)}</option>`
      ).join('');

      return `
        <form class="edit-task-form" data-form="edit-task" data-task-id="${escapeHtml(task.id)}">
          <input type="text" class="input" name="title" value="${escapeHtml(task.title)}" maxlength="120" required autofocus placeholder="Task title" />
          <div class="edit-task-grid">
            <input type="text" class="input" name="target" value="${escapeHtml(task.target)}" maxlength="60" placeholder="Target (optional)" />
            <select class="select" name="categoryId">${catOptions}</select>
          </div>
          <div class="edit-task-actions">
            <label class="checkbox-label">
              <input type="checkbox" name="repeatDaily" ${task.repeatDaily ? 'checked' : ''} />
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

    const checkIcon = done
      ? `<i data-lucide="check" class="icon-xs"></i>`
      : isLocked
        ? `<i data-lucide="lock" class="icon-xxs"></i>`
        : '';

    return `
      <div class="task-row ${themeClass} ${isLocked && !done ? 'is-locked-incomplete' : ''}">
        <button type="button" class="task-check-btn" data-action="toggle-task" data-task-id="${escapeHtml(task.id)}" aria-label="Toggle ${escapeHtml(task.title)}">
          <span class="check-box ${done ? 'checked' : isLocked ? 'locked' : ''}">
            ${checkIcon}
          </span>
          <span class="task-content">
            <span class="task-title-row">
              <span class="task-title ${done ? 'done' : ''}">${escapeHtml(task.title)}</span>
              ${renderTaskStatusBadge(dayStatus, done)}
            </span>
            <span class="task-meta">
              ${showCategory ? `<span>${cat.emoji} ${escapeHtml(cat.name)}</span>` : ''}
              ${task.target ? `<span>${escapeHtml(task.target)}</span>` : ''}
              ${!task.repeatDaily ? `<span>• ${escapeHtml(task.createdDate)}</span>` : ''}
            </span>
          </span>
        </button>

        <div class="task-controls">
          <button type="button" class="repeat-toggle ${task.repeatDaily ? 'is-daily' : ''}"
                  data-action="toggle-repeat" data-task-id="${escapeHtml(task.id)}"
                  title="Switch between Daily and Once">
            <i data-lucide="repeat" class="icon-xxs"></i>
            <span>${task.repeatDaily ? 'Daily' : 'Once'}</span>
          </button>

          ${allowEdit
            ? `<button type="button" class="task-icon-btn" data-action="start-edit" data-task-id="${escapeHtml(task.id)}" title="Edit task" aria-label="Edit task">
                 <i data-lucide="pencil" class="icon-xs"></i>
               </button>`
            : ''
          }

          <button type="button" class="task-icon-btn danger" data-action="delete-task" data-task-id="${escapeHtml(task.id)}" title="Delete task" aria-label="Delete task">
            <i data-lucide="trash-2" class="icon-xs"></i>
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
    const stats = getGlobalDisplayStats(dateKey);
    const barPct = Math.min(100, Math.max(stats.displayPct > 0 ? 4 : 0, stats.displayPct));

    const nextMilestone =
      stats.streaks.longest < 30
        ? 30
        : Math.ceil((stats.streaks.longest + 1) / 30) * 30;
    const streakBarPct = Math.min(100, Math.round((stats.streaks.longest / nextMilestone) * 100));

    const weekDates = getLastNDates(dateKey, 7);
    const heatDates = getLastNDates(dateKey, 25);

    const cardsHtml = CATEGORIES.map((cat) => {
      const themeClass = THEME_COLORS[cat.colorKey].themeClass;
      const cs = getCategoryStats(cat.id, dateKey);

      const dotsHtml =
        cs.tasks
          .slice(0, 6)
          .map((t) => {
            const done = isTaskCompleted(t.id, dateKey);
            const cls = done ? 'done' : dayStatus === 'past' ? 'missed' : '';
            return `<span class="cat-dot ${cls}"></span>`;
          })
          .join('') +
        (cs.tasks.length > 6 ? `<span class="cat-dot-more">+${cs.tasks.length - 6}</span>` : '');

      const previewHtml = cs.tasks
        .slice(0, 4)
        .map((t) => {
          const done = isTaskCompleted(t.id, dateKey);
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
          const dStats = getCategoryStats(cat.id, dk);
          const height = dStats.pct > 0 ? Math.max(16, dStats.pct) : 10;
          const label = DAY_SHORT[parseDateKey(dk).getDay()];
          return `
            <div class="mini-bar-col">
              <div class="mini-bar-track">
                <div class="mini-bar-fill ${idx === 6 ? 'today' : ''}" style="height:${height}%"></div>
              </div>
              <span class="mini-bar-day">${label}</span>
            </div>
          `;
        })
        .join('');

      const heatHtml = heatDates
        .map((dk) => {
          const lvl = heatLevel(getCategoryStats(cat.id, dk).pct);
          return `<span class="heat-cell lvl-${lvl}" title="${dk}"></span>`;
        })
        .join('');

      const fractionLabel =
        dayStatus === 'today' ? 'today' : dayStatus === 'past' ? 'done' : 'sched.';

      return `
        <article class="category-card ${themeClass}" role="button" tabindex="0"
                 data-action="open-category" data-cat-id="${cat.id}"
                 aria-label="Open ${escapeHtml(cat.name)} category">
          <div>
            <div class="cat-top">
              <div class="cat-title-wrap">
                <span class="cat-emoji">${cat.emoji}</span>
                <h3 class="cat-name">${escapeHtml(cat.name)}</h3>
              </div>
              <span class="cat-pct">${cs.pct}%</span>
            </div>

            <div class="cat-meta-row">
              <span class="cat-fraction">${cs.done} / ${cs.total} ${fractionLabel}</span>
              <span class="cat-action-chip">${dayStatus === 'past' ? '🔒 View' : '+ Manage'}</span>
            </div>

            <div class="cat-dots">
              ${dotsHtml || `<span class="cat-fraction">No tasks</span>`}
            </div>

            <div class="cat-task-preview">
              ${previewHtml}
            </div>
          </div>

          <div class="cat-charts-row">
            <div class="mini-bars">${barsHtml}</div>
            <div class="mini-heat-grid" aria-hidden="true">${heatHtml}</div>
          </div>
        </article>
      `;
    }).join('');

    const deltaText =
      stats.delta >= 0 ? `+${stats.delta}% vs prior 7d` : `${stats.delta}% vs prior 7d`;

    return `
      <div class="view-enter" style="display:flex;flex-direction:column;gap:16px;">
        <section class="card card-hero">
          <div class="hero-top">
            <span class="section-label">Overall Score</span>
            <span class="section-label" style="text-transform:capitalize;">${escapeHtml(state.timeframe)} View</span>
          </div>

          <div class="hero-score-row">
            <span class="hero-score-value">${stats.displayPct}%</span>
            <span class="status-badge ${stats.badge.cls}">
              <span>${stats.badge.icon}</span>
              <span>${stats.badge.text}</span>
            </span>
          </div>

          <div class="progress-track">
            <div class="progress-fill progress-fill-hero" style="width:${barPct}%"></div>
          </div>

          <p class="hero-summary">
            <strong>${stats.displayDone} / ${stats.displayTotal}</strong> ${escapeHtml(stats.label)}
          </p>

          <div class="hero-meta">
            <span class="${stats.delta >= 0 ? 'text-positive' : ''}">${deltaText}</span>
            <span class="text-muted-sep">•</span>
            <span>${stats.streaks.current}-day streak 🔥</span>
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
            <span class="streak-strong">🔥 ${stats.streaks.longest} Days Best</span>
            <span class="streak-next">Next Milestone: ${nextMilestone} Days</span>
          </div>
          <div class="progress-track progress-track-sm">
            <div class="progress-fill progress-fill-streak" style="width:${streakBarPct}%"></div>
          </div>
        </section>
      </div>
    `;
  }

  function renderHabitsFilteredListHtml() {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);
    const query = state.filters.search.trim().toLowerCase();
    const { category, repeat, status } = state.filters;

    const visibleCategories =
      category === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.id === category);

    const blocks = visibleCategories
      .map((cat) => {
        const themeClass = THEME_COLORS[cat.colorKey].themeClass;
        const catTasks = getTasksForDate(dateKey, cat.id).filter((task) => {
          if (query) {
            const hay = `${task.title} ${task.target} ${cat.name}`.toLowerCase();
            if (!hay.includes(query)) return false;
          }
          if (repeat === 'daily' && !task.repeatDaily) return false;
          if (repeat === 'once' && task.repeatDaily) return false;
          const done = isTaskCompleted(task.id, dateKey);
          if (status === 'done' && !done) return false;
          if (status === 'pending' && done) return false;
          return true;
        });

        // Hide empty category cards only when an active filter/search is narrowing results
        const hasFilter = query || repeat !== 'all' || status !== 'all';
        if (hasFilter && catTasks.length === 0) return '';

        const cs = getCategoryStats(cat.id, dateKey);
        const rowsHtml = catTasks.length
          ? catTasks.map((t) => renderTaskRowHtml(t, dateKey, { allowEdit: false })).join('')
          : `<p class="empty-state" style="padding:14px 8px;">No habits scheduled for this day.</p>`;

        const addFormHtml =
          dayStatus !== 'past'
            ? `
              <form class="quick-add-form" data-form="add-task" data-cat-id="${cat.id}">
                <div class="quick-add-row">
                  <input type="text" class="input" name="title" placeholder="Quick add to ${escapeHtml(cat.name)}..." maxlength="120" required />
                  <label class="quick-add-daily" title="Repeat every day">
                    <input type="checkbox" name="repeatDaily" checked />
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
          <section class="card ${themeClass}">
            <div class="cat-card-header">
              <div class="cat-card-title-group">
                <span class="cat-avatar">${cat.emoji}</span>
                <div>
                  <h3 style="font-size:13.5px;font-weight:800;">${escapeHtml(cat.name)}</h3>
                  <p style="font-size:10.5px;font-weight:600;color:var(--text-muted);">${cs.done} / ${cs.total} completed (${cs.pct}%)</p>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-category" data-cat-id="${cat.id}">
                Manage
              </button>
            </div>
            <div class="task-list">${rowsHtml}</div>
            ${addFormHtml}
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    return (
      blocks ||
      `<div class="card empty-state">No habits match your current search or filters.</div>`
    );
  }

  function renderHabitsView() {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);

    const catChips = [
      { id: 'all', label: 'All Pillars' },
      ...CATEGORIES.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}` })),
    ]
      .map(
        (chip) => `
        <button type="button" class="filter-chip ${state.filters.category === chip.id ? 'active' : ''}"
                data-action="filter-cat" data-cat="${chip.id}">
          ${escapeHtml(chip.label)}
        </button>
      `
      )
      .join('');

    return `
      <div class="view-enter" style="display:flex;flex-direction:column;gap:14px;">
        <div class="section-header-row" style="margin-bottom:0;">
          <div>
            <h2 class="page-heading">${dayStatus === 'today' ? 'Habits Master List' : getReadableDate(dateKey)}</h2>
            <p class="page-subtitle">Search, filter, toggle Daily/Once, and check off today's habits.</p>
          </div>
          ${dayStatus === 'today'
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="reset-today">Reset Today</button>`
            : `<span class="day-badge ${dayStatus === 'past' ? 'badge-past' : 'badge-future'}">🔒 Locked</span>`
          }
        </div>

        <div class="card" style="padding:12px;display:flex;flex-direction:column;gap:10px;">
          <div class="search-wrap">
            <i data-lucide="search" class="icon-xs search-icon"></i>
            <input type="search" id="habits-search-input" class="input search-input"
                   placeholder="Search habits or targets..."
                   value="${escapeHtml(state.filters.search)}" />
          </div>

          <div class="filter-scroll">${catChips}</div>

          <div class="filter-select-row">
            <select id="habits-repeat-filter" class="select" aria-label="Filter by repeat type">
              <option value="all" ${state.filters.repeat === 'all' ? 'selected' : ''}>All Frequencies</option>
              <option value="daily" ${state.filters.repeat === 'daily' ? 'selected' : ''}>Daily Only</option>
              <option value="once" ${state.filters.repeat === 'once' ? 'selected' : ''}>One-Time Only</option>
            </select>
            <select id="habits-status-filter" class="select" aria-label="Filter by completion status">
              <option value="all" ${state.filters.status === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="done" ${state.filters.status === 'done' ? 'selected' : ''}>Completed</option>
              <option value="pending" ${state.filters.status === 'pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
        </div>

        <div id="habits-list-container" style="display:flex;flex-direction:column;gap:14px;">
          ${renderHabitsFilteredListHtml()}
        </div>
      </div>
    `;
  }

  function renderAnalyticsView() {
    const dateKey = state.selectedDate;
    const dayStats = getDayOverallStats(dateKey);
    const weekStats = getRollingStats(dateKey, 7);
    const dailyCount = state.tasks.filter((t) => t.repeatDaily).length;
    const onceCount = state.tasks.length - dailyCount;

    const breakdownHtml = CATEGORIES.map((cat) => {
      const color = THEME_COLORS[cat.colorKey];
      const cs = getCategoryStats(cat.id, dateKey);
      const weekCat = getLastNDates(dateKey, 7).reduce(
        (acc, dk) => {
          const s = getCategoryStats(cat.id, dk);
          acc.done += s.done;
          acc.total += s.total;
          return acc;
        },
        { done: 0, total: 0 }
      );
      const weekPct = weekCat.total > 0 ? Math.round((weekCat.done / weekCat.total) * 100) : 0;

      return `
        <div>
          <div class="breakdown-top">
            <span>${cat.emoji} ${escapeHtml(cat.name)}</span>
            <span style="color:${color.hex};">${cs.pct}% today • ${weekPct}% 7d</span>
          </div>
          <div class="progress-track progress-track-sm" style="height:10px;margin-top:0;">
            <div class="progress-fill" style="width:${Math.max(cs.pct > 0 ? 4 : 0, cs.pct)}%;background:${color.hex};"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="view-enter" style="display:flex;flex-direction:column;gap:14px;">
        <div>
          <h2 class="page-heading">Performance Analytics</h2>
          <p class="page-subtitle">Live breakdown computed from your logged completions.</p>
        </div>

        <div class="stats-grid-2">
          <div class="card">
            <span class="section-label">Selected Day</span>
            <p class="stat-value">${dayStats.pct}%</p>
            <p class="stat-hint text-positive">${dayStats.done} of ${dayStats.total} done</p>
          </div>
          <div class="card">
            <span class="section-label">7-Day Rate</span>
            <p class="stat-value">${weekStats.pct}%</p>
            <p class="stat-hint" style="color:var(--accent-text);">${weekStats.done} / ${weekStats.total} logged</p>
          </div>
          <div class="card">
            <span class="section-label">Daily Habits</span>
            <p class="stat-value">${dailyCount}</p>
            <p class="stat-hint">Recurring every day</p>
          </div>
          <div class="card">
            <span class="section-label">One-Time Tasks</span>
            <p class="stat-value">${onceCount}</p>
            <p class="stat-hint">Date-specific items</p>
          </div>
        </div>

        <section class="card">
          <h3 class="section-label" style="color:var(--text-primary);margin-bottom:14px;">Category Breakdown</h3>
          <div class="breakdown-list">${breakdownHtml}</div>
        </section>

        <section class="card">
          <div class="section-header-row" style="margin-bottom:8px;">
            <h3 class="section-label" style="color:var(--text-primary);">7-Day Trend Curve</h3>
            <span class="live-pill">Dynamic</span>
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

    const dayHeaders = DAY_SHORT.map((d) => `<span class="cal-day-header">${d}</span>`).join('');
    const firstWeekday = parseDateKey(calDates[0]).getDay();
    const spacerCells = Array.from({ length: firstWeekday }, () => `<span></span>`).join('');

    const calCells = calDates
      .map((dk) => {
        const ds = getDayOverallStats(dk);
        const lvl = heatLevel(ds.pct);
        const dayNum = parseDateKey(dk).getDate();
        const isToday = dk === today;
        return `
          <button type="button" class="cal-cell lvl-${lvl} ${isToday ? 'is-today' : ''}"
                  data-action="select-date" data-date="${dk}"
                  title="${dk}: ${ds.done}/${ds.total} (${ds.pct}%)">
            ${dayNum}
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
      <div class="view-enter" style="display:flex;flex-direction:column;gap:14px;">
        <section class="card streak-hero">
          <span class="streak-hero-kicker">Active Consistency Streak</span>
          <div class="streak-hero-row">
            <div>
              <p class="streak-hero-val">${streaks.current} Days 🔥</p>
              <p class="streak-hero-sub">Best streak: <strong>${streaks.longest} days</strong></p>
            </div>
            <span class="streak-hero-pill">${Object.keys(state.logs).length} logged days</span>
          </div>
        </section>

        <section class="card">
          <div class="section-header-row" style="margin-bottom:4px;">
            <h3 class="section-label" style="color:var(--text-primary);">35-Day Activity Calendar</h3>
            <span class="section-label">Tap a day</span>
          </div>
          <div class="calendar-heat-grid">
            ${dayHeaders}
            ${spacerCells}
            ${calCells}
          </div>
        </section>

        <section style="display:flex;flex-direction:column;gap:10px;">
          <h3 class="section-label">Milestones</h3>
          ${milestoneCards}
        </section>
      </div>
    `;
  }

  function renderSettingsView() {
    const cfg = getConfig();
    const isDark = state.settings.theme === 'dark';

    const statusBadge =
      state.syncMode === 'online'
        ? `<span class="day-badge badge-today">Connected</span>`
        : state.syncMode === 'offline'
          ? `<span class="day-badge badge-past">Offline Fallback</span>`
          : `<span class="day-badge badge-future">Local Demo</span>`;

    const syncedText = state.lastSyncedAt
      ? `Last synced: ${new Date(state.lastSyncedAt).toLocaleString()}`
      : cfg.isCloudConfigured
        ? 'Not yet synced with AWS in this session.'
        : 'Set API_BASE_URL in frontend/config.js to connect AWS.';

    return `
      <div class="view-enter" style="display:flex;flex-direction:column;gap:14px;">
        <div>
          <h2 class="page-heading">Settings</h2>
          <p class="page-subtitle">Appearance, AWS cloud sync, backups, and day-locking.</p>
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
              <h3 class="settings-title">AWS Backend Status</h3>
              <p class="settings-desc">${escapeHtml(syncedText)}</p>
            </div>
            ${statusBadge}
          </div>
          <div class="api-url-box">
            API_BASE_URL: ${escapeHtml(cfg.apiBaseUrl || '(not configured — using localStorage cache)')}
          </div>
          ${state.lastError ? `<p style="font-size:11px;color:var(--danger-text);margin-top:8px;font-weight:600;">Last error: ${escapeHtml(state.lastError)}</p>` : ''}
          <div class="settings-btn-row">
            <button type="button" class="btn btn-primary btn-sm" data-action="sync">
              <i data-lucide="refresh-cw" class="icon-xxs"></i>
              <span>Sync Now</span>
            </button>
          </div>
        </section>

        <section class="card">
          <h3 class="settings-title">Weekly Habit Target</h3>
          <p class="settings-desc">Used to calculate the Weekly Overall Score percentage.</p>
          <form data-form="weekly-target" style="display:flex;gap:8px;margin-top:10px;">
            <input type="number" class="input" name="weeklyTarget" min="1" max="500"
                   value="${state.settings.weeklyTarget}" required />
            <button type="submit" class="btn btn-primary btn-sm" style="flex-shrink:0;">Save Target</button>
          </form>
        </section>

        <section class="card lock-banner">
          <div class="settings-row">
            <div>
              <h3 class="settings-title">🔒 Strict Day-Lock: Active</h3>
              <p class="settings-desc">
                Enforced on both UI and AWS Lambda (HTTP 403). Past undone tasks remain Missed and future tasks stay Scheduled.
              </p>
            </div>
            <span class="day-badge" style="background:var(--accent);color:#fff;">ENFORCED</span>
          </div>
        </section>

        <section class="card">
          <h3 class="settings-title">Backup & Restore (JSON)</h3>
          <p class="settings-desc">Export your tasks, completion logs, and settings as JSON or import a backup.</p>
          <div class="settings-btn-row">
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-json">
              <i data-lucide="download" class="icon-xxs"></i>
              <span>Export JSON</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="trigger-import">
              <i data-lucide="upload" class="icon-xxs"></i>
              <span>Import JSON</span>
            </button>
          </div>
        </section>

        <section class="card danger-card">
          <h3 class="settings-title" style="color:var(--danger-text);">Reset Local Demo Data</h3>
          <p class="settings-desc" style="color:var(--danger-text);opacity:0.85;">
            Restore default sample tasks and 3 days of pre-seeded demo history in local storage.
          </p>
          <div class="settings-btn-row">
            <button type="button" class="btn btn-danger btn-sm" data-action="reset-demo">
              Reset Demo Data
            </button>
          </div>
        </section>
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

    const cat = CATEGORY_MAP[state.activeModalCatId];
    if (!cat) {
      modal.classList.add('hidden');
      return;
    }

    const themeClass = THEME_COLORS[cat.colorKey].themeClass;
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);
    const cs = getCategoryStats(cat.id, dateKey);

    const tasksHtml = cs.tasks.length
      ? cs.tasks.map((t) => renderTaskRowHtml(t, dateKey, { allowEdit: true })).join('')
      : `<div class="empty-state">No tasks scheduled for this day in ${escapeHtml(cat.name)}.</div>`;

    const footerHtml =
      dayStatus !== 'past'
        ? `
          <form class="drawer-footer" data-form="add-task" data-cat-id="${cat.id}">
            <div class="drawer-add-row">
              <input type="text" class="input" name="title" placeholder="New habit (e.g. Evening walk)" maxlength="120" required />
              <input type="text" class="input" name="target" placeholder="Target" maxlength="60" />
            </div>
            <label class="checkbox-label">
              <input type="checkbox" name="repeatDaily" checked />
              <span>Repeat Daily (appears every day)</span>
            </label>
            <button type="submit" class="btn btn-cat">
              + Add Task to ${escapeHtml(cat.name)}
            </button>
          </form>
        `
        : `
          <div class="drawer-footer" style="text-align:center;">
            <p style="font-size:12px;font-weight:700;color:var(--text-muted);">
              🔒 Past days are locked. Undone tasks cannot be completed later.
            </p>
          </div>
        `;

    card.className = `modal-drawer ${themeClass}`;
    card.innerHTML = `
      <div class="drawer-header">
        <div class="drawer-header-top">
          <div class="drawer-title-wrap">
            <span class="drawer-emoji-box">${cat.emoji}</span>
            <div>
              <h2 id="category-modal-title" class="drawer-title">${escapeHtml(cat.name)}</h2>
              <p class="drawer-subtitle">
                ${cs.done} / ${cs.total} completed • ${cs.pct}% ${dayStatus !== 'today' ? '• 🔒 Read-only' : ''}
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
          ${dayStatus === 'today'
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="reset-category" data-cat-id="${cat.id}">Reset Check-ins</button>`
            : `<span class="day-badge ${dayStatus === 'past' ? 'badge-past' : 'badge-future'}">🔒 Locked</span>`
          }
        </div>
        <div class="task-list">${tasksHtml}</div>
      </div>

      ${footerHtml}
    `;

    modal.classList.remove('hidden');
    refreshIcons();
  }

  function openCategoryModal(catId) {
    state.activeModalCatId = catId;
    state.editingTaskId = null;
    renderCategoryModal();
  }

  function closeCategoryModal() {
    state.activeModalCatId = null;
    state.editingTaskId = null;
    const modal = document.getElementById('category-modal');
    if (modal) modal.classList.add('hidden');
  }

  // -------------------------------------------------------------------------
  // 12. HEADER & FULL RENDER
  // -------------------------------------------------------------------------
  function updateHeaderStatus() {
    const dot = document.getElementById('header-sync-dot');
    const text = document.getElementById('header-sync-text');
    if (!dot || !text) return;

    dot.className = 'status-dot';
    if (state.syncMode === 'online') {
      dot.classList.add('dot-online');
      text.textContent = 'AWS Synced';
    } else if (state.syncMode === 'offline') {
      dot.classList.add('dot-offline');
      text.textContent = 'Offline Cache';
    } else {
      dot.classList.add('dot-local');
      text.textContent = 'Local Demo';
    }
  }

  function renderHeader() {
    updateHeaderStatus();

    const tfTabs = document.getElementById('timeframe-tabs');
    if (tfTabs) {
      tfTabs.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'analytics'));
    }

    document.querySelectorAll('.tf-btn').forEach((btn) => {
      const active = btn.dataset.tf === state.timeframe;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const dateBar = document.getElementById('date-bar');
    if (dateBar) {
      dateBar.classList.toggle('hidden', !(state.nav === 'dashboard' || state.nav === 'habits'));
    }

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
    if (jumpBtn) {
      jumpBtn.classList.toggle('hidden', dayStatus === 'today');
    }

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
    if (state.activeModalCatId) {
      renderCategoryModal();
    }
    refreshIcons();
  }

  // -------------------------------------------------------------------------
  // 13. MUTATIONS (Optimistic UI Updates + Rollback on 4xx/Server Rejection)
  // -------------------------------------------------------------------------
  async function toggleTask(taskId) {
    const dateKey = state.selectedDate;
    const dayStatus = getDayStatus(dateKey);

    if (dayStatus !== 'today') {
      showLockedToast(dayStatus);
      return;
    }

    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const prevDone = isTaskCompleted(taskId, dateKey);
    const nextDone = !prevDone;

    // Optimistic update
    setTaskCompletedInMemory(taskId, dateKey, nextDone);
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) {
      showToast(nextDone ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextDone ? '✅' : '↩️');
      return;
    }

    try {
      const res = await apiRequest(`/logs/${encodeURIComponent(dateKey)}`, {
        method: 'PUT',
        body: { taskId, completed: nextDone },
      });
      if (res.data && Array.isArray(res.data.completedTaskIds)) {
        state.logs[dateKey] = res.data.completedTaskIds;
        saveCache();
        renderAll();
      }
      showToast(nextDone ? `Completed: ${task.title}` : `Unchecked: ${task.title}`, nextDone ? '✅' : '↩️');
    } catch (err) {
      if (err.isHttpError) {
        // Server rejected (e.g., HTTP 403 strict day-lock) — rollback
        setTaskCompletedInMemory(taskId, dateKey, prevDone);
        saveCache();
        renderAll();
        showToast(err.message, '🔒', 'error');
      } else {
        showToast('Offline — saved locally. Sync when reconnected.', '⚠️');
      }
    }
  }

  async function createTask({ categoryId, title, target = '', repeatDaily = true }) {
    const cleanTitle = String(title || '').trim();
    const cleanTarget = String(target || '').trim();
    if (!cleanTitle) return;

    const dateKey = state.selectedDate;
    if (getDayStatus(dateKey) === 'past') {
      showLockedToast('past');
      return;
    }

    const tempId = `t_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newTask = {
      id: tempId,
      categoryId: CATEGORY_MAP[categoryId] ? categoryId : 'mind',
      title: cleanTitle,
      target: cleanTarget,
      repeatDaily: Boolean(repeatDaily),
      createdDate: dateKey,
      createdAt: new Date().toISOString(),
    };

    // Optimistic insert
    state.tasks.push(newTask);
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) {
      showToast(`Added "${cleanTitle}" (${newTask.repeatDaily ? 'Daily' : 'Once'})`, '🎉');
      return;
    }

    beginLoading('Saving task...');
    try {
      const res = await apiRequest('/tasks', {
        method: 'POST',
        body: {
          categoryId: newTask.categoryId,
          title: newTask.title,
          target: newTask.target,
          repeatDaily: newTask.repeatDaily,
          createdDate: newTask.createdDate,
        },
      });
      if (res.data && res.data.task) {
        const serverTask = res.data.task;
        const idx = state.tasks.findIndex((t) => t.id === tempId);
        if (idx !== -1) {
          state.tasks[idx] = {
            ...newTask,
            id: serverTask.id || serverTask.taskId || tempId,
            createdAt: serverTask.createdAt || newTask.createdAt,
          };
        }
        saveCache();
        renderAll();
      }
      showToast(`Added "${cleanTitle}"`, '🎉');
    } catch (err) {
      if (err.isHttpError) {
        state.tasks = state.tasks.filter((t) => t.id !== tempId);
        saveCache();
        renderAll();
        showToast(err.message, '⚠️', 'error');
      } else {
        showToast('Offline — task saved locally.', '⚠️');
      }
    } finally {
      endLoading();
    }
  }

  async function updateTask(taskId, patch) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;

    const prev = { ...state.tasks[idx] };
    const next = { ...prev, ...patch };
    state.tasks[idx] = next;
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) {
      return;
    }

    try {
      const res = await apiRequest(`/tasks/${encodeURIComponent(taskId)}`, {
        method: 'PUT',
        body: patch,
      });
      if (res.data && res.data.task) {
        const targetIdx = state.tasks.findIndex((t) => t.id === taskId);
        if (targetIdx !== -1) {
          state.tasks[targetIdx] = { ...next, ...res.data.task, id: taskId };
          saveCache();
          renderAll();
        }
      }
    } catch (err) {
      if (err.isHttpError) {
        const rollbackIdx = state.tasks.findIndex((t) => t.id === taskId);
        if (rollbackIdx !== -1) state.tasks[rollbackIdx] = prev;
        saveCache();
        renderAll();
        showToast(err.message, '⚠️', 'error');
      } else {
        showToast('Offline — update cached locally.', '⚠️');
      }
    }
  }

  async function toggleRepeatDaily(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextRepeat = !task.repeatDaily;
    await updateTask(taskId, {
      repeatDaily: nextRepeat,
      createdDate: task.createdDate || getTodayKey(),
    });
    showToast(
      nextRepeat ? `"${task.title}" repeats daily` : `"${task.title}" set to once`,
      '🔁'
    );
  }

  async function deleteTask(taskId) {
    const idx = state.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return;
    const removed = state.tasks[idx];

    state.tasks.splice(idx, 1);
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) {
      showToast(`Deleted "${removed.title}"`, '🗑️');
      return;
    }

    try {
      await apiRequest(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' });
      showToast(`Deleted "${removed.title}"`, '🗑️');
    } catch (err) {
      if (err.isHttpError) {
        state.tasks.splice(idx, 0, removed);
        saveCache();
        renderAll();
        showToast(err.message, '⚠️', 'error');
      } else {
        showToast('Offline — deletion cached locally.', '⚠️');
      }
    }
  }

  async function resetLogIdsForToday(keepIds, label) {
    const today = getTodayKey();
    if (state.selectedDate !== today) {
      showLockedToast(getDayStatus(state.selectedDate));
      return;
    }

    const prevIds = [...getCompletedSet(today)];
    state.logs[today] = keepIds;
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) {
      showToast(label, '🔄');
      return;
    }

    try {
      await apiRequest(`/logs/${encodeURIComponent(today)}`, {
        method: 'PUT',
        body: { completedTaskIds: keepIds },
      });
      showToast(label, '🔄');
    } catch (err) {
      if (err.isHttpError) {
        state.logs[today] = prevIds;
        saveCache();
        renderAll();
        showToast(err.message, '🔒', 'error');
      } else {
        showToast('Offline — reset saved locally.', '⚠️');
      }
    }
  }

  async function updateSettings(patch) {
    const prev = { ...state.settings };
    state.settings = { ...prev, ...patch };
    saveCache();
    renderAll();

    if (!getConfig().isCloudConfigured) return;

    try {
      await apiRequest('/settings', { method: 'PUT', body: patch });
    } catch (err) {
      if (err.isHttpError) {
        state.settings = prev;
        saveCache();
        renderAll();
        showToast(err.message, '⚠️', 'error');
      }
    }
  }

  // -------------------------------------------------------------------------
  // 14. JSON EXPORT / IMPORT
  // -------------------------------------------------------------------------
  function exportDataJson() {
    const payload = {
      app: 'ULTIMATE TRACKER',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks: state.tasks,
      logs: state.logs,
      settings: state.settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ultimate-tracker-backup-${getTodayKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Backup exported as JSON', '📥');
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !Array.isArray(parsed.tasks) || typeof parsed.logs !== 'object') {
          showToast('Invalid backup file format.', '⚠️', 'error');
          return;
        }
        openConfirmModal(
          'Import Backup JSON',
          `Import ${parsed.tasks.length} tasks and ${Object.keys(parsed.logs).length} daily logs? This replaces your local cached state.`,
          () => {
            state.tasks = parsed.tasks.map((t) => ({
              id: String(t.id || t.taskId || `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
              categoryId: CATEGORY_MAP[t.categoryId] ? t.categoryId : 'mind',
              title: String(t.title || 'Untitled'),
              target: String(t.target || ''),
              repeatDaily: Boolean(t.repeatDaily),
              createdDate: isValidDateKey(t.createdDate) ? t.createdDate : getTodayKey(),
              createdAt: t.createdAt || new Date().toISOString(),
            }));
            state.logs = {};
            for (const [dk, ids] of Object.entries(parsed.logs || {})) {
              if (isValidDateKey(dk) && Array.isArray(ids)) {
                state.logs[dk] = [...new Set(ids.map(String))];
              }
            }
            if (parsed.settings && typeof parsed.settings === 'object') {
              state.settings = {
                theme: parsed.settings.theme === 'dark' ? 'dark' : 'light',
                weeklyTarget: Number(parsed.settings.weeklyTarget) > 0 ? Number(parsed.settings.weeklyTarget) : 28,
              };
            }
            saveCache();
            renderAll();
            showToast('Backup imported successfully', '📤');
          },
          'Import'
        );
      } catch {
        showToast('Could not parse JSON backup file.', '⚠️', 'error');
      }
    };
    reader.readAsText(file);
  }

  // -------------------------------------------------------------------------
  // 15. EVENT DELEGATION & BOOTSTRAP
  // -------------------------------------------------------------------------
  function handleClick(event) {
    // Backdrop clicks
    if (event.target.id === 'category-modal') {
      closeCategoryModal();
      return;
    }
    if (event.target.id === 'confirm-modal') {
      closeConfirmModal();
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

      case 'shift-date': {
        const delta = Number.parseInt(trigger.dataset.delta || '0', 10);
        state.selectedDate = addDaysToKey(state.selectedDate, delta);
        renderAll();
        break;
      }

      case 'jump-today':
        state.selectedDate = getTodayKey();
        renderAll();
        break;

      case 'select-date': {
        const dk = trigger.dataset.date;
        if (isValidDateKey(dk)) {
          state.selectedDate = dk;
          state.nav = 'dashboard';
          renderAll();
        }
        break;
      }

      case 'open-category':
        openCategoryModal(trigger.dataset.catId);
        break;

      case 'close-modal':
        closeCategoryModal();
        break;

      case 'toggle-task':
        toggleTask(trigger.dataset.taskId);
        break;

      case 'toggle-repeat':
        toggleRepeatDaily(trigger.dataset.taskId);
        break;

      case 'start-edit':
        state.editingTaskId = trigger.dataset.taskId;
        renderCategoryModal();
        break;

      case 'cancel-edit':
        state.editingTaskId = null;
        renderCategoryModal();
        break;

      case 'delete-task':
        deleteTask(trigger.dataset.taskId);
        break;

      case 'reset-category': {
        const catId = trigger.dataset.catId;
        const cat = CATEGORY_MAP[catId];
        if (!cat) break;
        const catTaskIds = new Set(state.tasks.filter((t) => t.categoryId === catId).map((t) => t.id));
        const keep = [...getCompletedSet(getTodayKey())].filter((id) => !catTaskIds.has(id));
        resetLogIdsForToday(keep, `${cat.name} check-ins reset`);
        break;
      }

      case 'reset-today':
        openConfirmModal(
          "Reset Today's Check-ins",
          'Uncheck every habit across all pillars for today?',
          () => resetLogIdsForToday([], 'All check-ins reset for today'),
          'Reset'
        );
        break;

      case 'toggle-theme':
        updateSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' });
        break;

      case 'sync':
        syncFromCloud({ silent: false });
        break;

      case 'filter-cat':
        state.filters.category = trigger.dataset.cat || 'all';
        renderAll();
        break;

      case 'export-json':
        exportDataJson();
        break;

      case 'trigger-import': {
        const input = document.getElementById('import-file-input');
        if (input) {
          input.value = '';
          input.click();
        }
        break;
      }

      case 'reset-demo':
        openConfirmModal(
          'Reset Demo Data',
          'Restore all default tasks and 3 days of pre-seeded demo history in local storage?',
          () => {
            const seed = createDemoSeed();
            state.tasks = seed.tasks;
            state.logs = seed.logs;
            state.settings = seed.settings;
            state.selectedDate = getTodayKey();
            state.lastSyncedAt = null;
            saveCache();
            renderAll();
            showToast('Demo data restored', '🔄');
          },
          'Restore Demo'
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
      const target = form.target ? form.target.value : '';
      const repeatDaily = form.repeatDaily ? form.repeatDaily.checked : true;
      createTask({ categoryId: catId, title, target, repeatDaily });
      form.reset();
      if (form.repeatDaily) form.repeatDaily.checked = true;
    } else if (kind === 'edit-task') {
      const taskId = form.dataset.taskId;
      const title = form.title ? form.title.value.trim() : '';
      const target = form.target ? form.target.value.trim() : '';
      const categoryId = form.categoryId ? form.categoryId.value : undefined;
      const repeatDaily = form.repeatDaily ? form.repeatDaily.checked : undefined;
      if (!title) return;
      state.editingTaskId = null;
      updateTask(taskId, { title, target, categoryId, repeatDaily });
      showToast('Task updated', '✏️');
    } else if (kind === 'weekly-target') {
      const val = Number.parseInt(form.weeklyTarget.value, 10);
      if (Number.isFinite(val) && val >= 1 && val <= 500) {
        updateSettings({ weeklyTarget: val });
        showToast(`Weekly target updated to ${val}`, '🎯');
      } else {
        showToast('Enter a target between 1 and 500.', '⚠️', 'error');
      }
    }
  }

  function handleInput(event) {
    if (event.target.id === 'habits-search-input') {
      state.filters.search = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredListHtml();
        refreshIcons();
      }
    }
  }

  function handleChange(event) {
    if (event.target.id === 'habits-repeat-filter') {
      state.filters.repeat = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredListHtml();
        refreshIcons();
      }
    } else if (event.target.id === 'habits-status-filter') {
      state.filters.status = event.target.value;
      const container = document.getElementById('habits-list-container');
      if (container) {
        container.innerHTML = renderHabitsFilteredListHtml();
        refreshIcons();
      }
    } else if (event.target.id === 'import-file-input') {
      const file = event.target.files && event.target.files[0];
      handleImportFile(file);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      if (state.activeModalCatId) closeCategoryModal();
      closeConfirmModal();
    } else if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[role="button"][data-action]')) {
      event.preventDefault();
      event.target.click();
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

    // Immediate offline-first paint from cache / pre-seeded demo
    renderAll();

    // If AWS API_BASE_URL is configured, hydrate latest state from cloud
    if (getConfig().isCloudConfigured) {
      syncFromCloud({ silent: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
