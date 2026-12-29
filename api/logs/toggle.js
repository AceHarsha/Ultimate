import {
  errorJson,
  getClientIp,
  getTodayForRequest,
  isValidDateKey,
  isValidUuid,
  json,
  parseJsonBody,
} from '../_lib/http.js';
import { recalculateSnapshot } from '../_lib/metrics.js';
import { checkRateLimit, invalidateUserDashboardCache } from '../_lib/redis.js';
import { verifySession } from '../_lib/supabase.js';

export async function POST(request) {
  const session = await verifySession(request);
  if (!session?.user) {
    return errorJson('Authentication required.', 401);
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit('write', `user:${session.user.id}:${ip}`);
  if (!rl.allowed) return rl.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON body.', 400, {}, rl.headers);

  const taskId = String(body.task_id || '').trim();
  const logDate = String(body.log_date || '').trim();
  if (!isValidUuid(taskId)) {
    return errorJson('Valid task_id (UUID) is required.', 400, {}, rl.headers);
  }
  if (!isValidDateKey(logDate)) {
    return errorJson('Valid log_date (YYYY-MM-DD) is required.', 400, {}, rl.headers);
  }

  // CRITICAL: Strict server-side day-locking enforced using the user's timezone offset
  const serverToday = getTodayForRequest(request);
  if (logDate !== serverToday) {
    return errorJson(
      'Past and future days are locked. Tasks can only be completed on their actual day.',
      403,
      { requestedDate: logDate, serverToday },
      rl.headers
    );
  }

  try {
    // Verify the task belongs to this authenticated user and fetch its category_id
    const { data: task, error: taskErr } = await session.supabase
      .from('tasks')
      .select('id, category_id, is_archived')
      .eq('id', taskId)
      .eq('user_id', session.user.id)
      .single();

    if (taskErr || !task) {
      return errorJson('Task not found.', 404, {}, rl.headers);
    }
    if (task.is_archived) {
      return errorJson('Archived tasks cannot be toggled.', 409, {}, rl.headers);
    }

    const completed = Boolean(body.completed);
    const status = completed ? 'completed' : 'pending';
    const completedAt = completed ? new Date().toISOString() : null;

    const { data: log, error: logErr } = await session.supabase
      .from('daily_task_logs')
      .upsert(
        {
          user_id: session.user.id,
          task_id: task.id,
          category_id: task.category_id,
          log_date: serverToday,
          status,
          completed_at: completedAt,
        },
        { onConflict: 'user_id,task_id,log_date' }
      )
      .select()
      .single();

    if (logErr) {
      console.error('Log toggle upsert error:', logErr);
      return errorJson(logErr.message, 400, {}, rl.headers);
    }

    const snapshot = await recalculateSnapshot(session.supabase, session.user.id, serverToday);
    await invalidateUserDashboardCache(session.user.id);

    return json(
      { log, snapshot, serverToday },
      { status: 200, headers: rl.headers, cookies: session.cookies }
    );
  } catch (err) {
    console.error('Log toggle exception:', err);
    return errorJson('Failed to toggle task completion.', 500, {}, rl.headers);
  }
}
