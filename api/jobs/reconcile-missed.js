import { addDaysToKey, errorJson, formatUtcDate, json } from '../_lib/http.js';
import { verifyJobAuthorization } from '../_lib/qstash.js';
import { invalidateUserDashboardCache } from '../_lib/redis.js';
import { createServiceRoleClient } from '../_lib/supabase.js';

/**
 * Reconciles yesterday's uncompleted tasks across all users as `status = 'missed'`
 * and updates `daily_snapshots` using batched queries (zero N+1).
 *
 * Triggered daily by Vercel Cron (GET) or Upstash QStash (POST).
 */
async function runReconcile(request, rawBody = '') {
  const auth = await verifyJobAuthorization(request, rawBody);
  if (!auth.authorized) {
    return errorJson(auth.reason || 'Unauthorized.', 401);
  }

  try {
    const supabase = createServiceRoleClient();
    const todayUtc = formatUtcDate(new Date());
    const targetDate = addDaysToKey(todayUtc, -1);

    // 1. Fetch all active tasks eligible on targetDate in a single query
    const { data: tasks, error: tasksErr } = await supabase
      .from('tasks')
      .select('id, user_id, category_id, repeat_daily, created_date')
      .eq('is_archived', false)
      .lte('created_date', targetDate);

    if (tasksErr) throw tasksErr;
    const eligibleTasks = (tasks || []).filter(
      (t) => t.repeat_daily || t.created_date === targetDate
    );

    if (eligibleTasks.length === 0) {
      return json({ ok: true, targetDate, missedInserted: 0, snapshotsUpdated: 0, source: auth.source });
    }

    // 2. Fetch ALL logs for targetDate in a single query
    const { data: existingLogs, error: logsErr } = await supabase
      .from('daily_task_logs')
      .select('user_id, task_id, status')
      .eq('log_date', targetDate);

    if (logsErr) throw logsErr;

    const logStatusMap = new Map();
    for (const row of existingLogs || []) {
      logStatusMap.set(`${row.user_id}|${row.task_id}`, row.status);
    }

    // 3. Collect missed rows & aggregate per-user snapshots in memory
    const missedToUpsert = [];
    const userTotals = new Map();

    for (const task of eligibleTasks) {
      const key = `${task.user_id}|${task.id}`;
      const currentStatus = logStatusMap.get(key);

      const agg = userTotals.get(task.user_id) || { total: 0, completed: 0 };
      agg.total += 1;
      if (currentStatus === 'completed') {
        agg.completed += 1;
      } else if (!currentStatus || currentStatus === 'pending') {
        missedToUpsert.push({
          user_id: task.user_id,
          task_id: task.id,
          category_id: task.category_id,
          log_date: targetDate,
          status: 'missed',
          completed_at: null,
        });
      }
      userTotals.set(task.user_id, agg);
    }

    // 4. Batch upsert missed logs (chunked for safety)
    const CHUNK = 500;
    for (let i = 0; i < missedToUpsert.length; i += CHUNK) {
      const slice = missedToUpsert.slice(i, i + CHUNK);
      const { error } = await supabase
        .from('daily_task_logs')
        .upsert(slice, { onConflict: 'user_id,task_id,log_date' });
      if (error) throw error;
    }

    // 5. Batch upsert recalculated daily_snapshots
    const nowIso = new Date().toISOString();
    const snapshots = [...userTotals.entries()].map(([userId, agg]) => ({
      user_id: userId,
      snapshot_date: targetDate,
      total_tasks: agg.total,
      completed_tasks: agg.completed,
      completion_pct: agg.total > 0 ? Number(((agg.completed / agg.total) * 100).toFixed(2)) : 0,
      updated_at: nowIso,
    }));

    for (let i = 0; i < snapshots.length; i += CHUNK) {
      const slice = snapshots.slice(i, i + CHUNK);
      const { error } = await supabase
        .from('daily_snapshots')
        .upsert(slice, { onConflict: 'user_id,snapshot_date' });
      if (error) throw error;
    }

    // 6. Invalidate affected users' dashboard caches
    await Promise.all(
      [...userTotals.keys()].map((userId) => invalidateUserDashboardCache(userId))
    );

    return json({
      ok: true,
      source: auth.source,
      targetDate,
      usersProcessed: userTotals.size,
      missedUpserted: missedToUpsert.length,
      snapshotsUpdated: snapshots.length,
    });
  } catch (err) {
    console.error('reconcile-missed job failed:', err);
    return errorJson('Reconcile missed job failed.', 500);
  }
}

export async function GET(request) {
  return runReconcile(request, '');
}

export async function POST(request) {
  const rawBody = await request.text();
  return runReconcile(request, rawBody);
}
