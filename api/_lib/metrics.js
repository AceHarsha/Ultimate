import { addDaysToKey } from './http.js';

/**
 * Computes active/longest consistency streaks in-memory from batched logs & snapshots.
 */
export function computeStreaks(logs = [], snapshots = [], todayKey) {
  const activeDates = new Set();

  for (const l of logs) {
    if (l.status === 'completed' && l.log_date <= todayKey) {
      activeDates.add(l.log_date);
    }
  }
  for (const s of snapshots) {
    if (Number(s.completed_tasks) > 0 && s.snapshot_date <= todayKey) {
      activeDates.add(s.snapshot_date);
    }
  }

  const sorted = [...activeDates].sort();
  if (sorted.length === 0) return { current: 0, longest: 0 };

  let current = 0;
  let cursor = activeDates.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);
  while (activeDates.has(cursor)) {
    current += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let prev = null;
  for (const dk of sorted) {
    run = prev && addDaysToKey(prev, 1) === dk ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = dk;
  }

  return { current, longest: Math.max(longest, current) };
}

/**
 * Recalculates and upserts daily_snapshots for a single user + date using 2 flat batched queries (zero N+1).
 */
export async function recalculateSnapshot(supabase, userId, dateKey) {
  const [tasksRes, logsRes] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, repeat_daily, created_date, is_archived')
      .eq('user_id', userId)
      .eq('is_archived', false),
    supabase
      .from('daily_task_logs')
      .select('task_id, status')
      .eq('user_id', userId)
      .eq('log_date', dateKey),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (logsRes.error) throw logsRes.error;

  const scheduled = (tasksRes.data || []).filter(
    (t) => t.repeat_daily || t.created_date === dateKey
  );
  const completedIds = new Set(
    (logsRes.data || [])
      .filter((l) => l.status === 'completed')
      .map((l) => l.task_id)
  );

  const totalTasks = scheduled.length;
  const completedTasks = scheduled.filter((t) => completedIds.has(t.id)).length;
  const completionPct =
    totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(2)) : 0;

  const snapshot = {
    user_id: userId,
    snapshot_date: dateKey,
    total_tasks: totalTasks,
    completed_tasks: completedTasks,
    completion_pct: completionPct,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('daily_snapshots')
    .upsert(snapshot, { onConflict: 'user_id,snapshot_date' })
    .select()
    .single();

  if (error) throw error;
  return data || snapshot;
}
