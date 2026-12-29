import {
  addDaysToKey,
  errorJson,
  getClientIp,
  getTodayForRequest,
  isValidDateKey,
  json,
} from './_lib/http.js';
import { computeStreaks } from './_lib/metrics.js';
import {
  checkRateLimit,
  getCachedDashboard,
  setCachedDashboard,
} from './_lib/redis.js';
import { verifySession } from './_lib/supabase.js';

const RANGE_DAYS = {
  daily: 35,   // keeps 5x5 heatmaps & 35-day streak calendar populated
  weekly: 35,
  monthly: 60,
  yearly: 365,
};

export async function GET(request) {
  const ip = getClientIp(request);
  const session = await verifySession(request);
  if (!session?.user) {
    return errorJson('Authentication required.', 401, {}, {}, );
  }

  // Rate limit per authenticated user AND IP
  const rl = await checkRateLimit('read', `user:${session.user.id}:${ip}`);
  if (!rl.allowed) return rl.response;

  const url = new URL(request.url);
  const today = getTodayForRequest(request);
  const requestedDate = url.searchParams.get('date') || today;
  const dateKey = isValidDateKey(requestedDate) ? requestedDate : today;
  const requestedRange = (url.searchParams.get('range') || 'weekly').toLowerCase();
  const range = Object.prototype.hasOwnProperty.call(RANGE_DAYS, requestedRange)
    ? requestedRange
    : 'weekly';

  // 1. Check Upstash Redis cache first (TTL: 5 minutes)
  const cached = await getCachedDashboard(session.user.id, dateKey, range);
  if (cached) {
    return json(cached, {
      status: 200,
      headers: { ...rl.headers, 'X-Cache': 'HIT' },
      cookies: session.cookies,
    });
  }

  const lookbackDays = RANGE_DAYS[range];
  const startDate = addDaysToKey(dateKey, -(lookbackDays - 1));
  const endDate = dateKey > today ? dateKey : today;

  try {
    // 2. Single round-trip PostgreSQL RPC (eliminates all N+1 queries)
    const { data, error } = await session.supabase.rpc('get_user_dashboard', {
      p_user_id: session.user.id,
      p_start_date: startDate,
      p_end_date: endDate,
    });

    if (error) {
      console.error('get_user_dashboard RPC error:', error);
      return errorJson(error.message || 'Failed to load dashboard.', 500, {}, rl.headers);
    }

    const categories = Array.isArray(data?.categories) ? data.categories : [];
    const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
    const daily_task_logs = Array.isArray(data?.daily_task_logs) ? data.daily_task_logs : [];
    const daily_snapshots = Array.isArray(data?.daily_snapshots) ? data.daily_snapshots : [];
    const streaks = computeStreaks(daily_task_logs, daily_snapshots, today);

    const payload = {
      serverToday: today,
      date: dateKey,
      range,
      startDate,
      endDate,
      categories,
      tasks,
      daily_task_logs,
      daily_snapshots,
      streaks,
    };

    await setCachedDashboard(session.user.id, dateKey, range, payload);

    return json(payload, {
      status: 200,
      headers: { ...rl.headers, 'X-Cache': 'MISS' },
      cookies: session.cookies,
    });
  } catch (err) {
    console.error('Dashboard GET error:', err);
    return errorJson('Internal server error loading dashboard.', 500, {}, rl.headers);
  }
}
