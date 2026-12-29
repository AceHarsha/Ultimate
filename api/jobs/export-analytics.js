import { csvCell, errorJson, isValidUuid, json } from '../_lib/http.js';
import { verifyJobAuthorization } from '../_lib/qstash.js';
import { setExportJobResult } from '../_lib/redis.js';
import { createServiceRoleClient } from '../_lib/supabase.js';

/**
 * Async background export worker invoked by Upstash QStash.
 * Compiles a user's full historical dataset (tasks + logs + snapshots) and caches
 * the ready payload in Redis with a 1-hour TTL.
 */
export async function POST(request) {
  const rawBody = await request.text();
  const auth = await verifyJobAuthorization(request, rawBody);
  if (!auth.authorized) {
    return errorJson(auth.reason || 'Unauthorized.', 401);
  }

  let body;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return errorJson('Invalid JSON payload.', 400);
  }

  const jobId = String(body.jobId || '').trim();
  const userId = String(body.userId || '').trim();
  const format = String(body.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';

  if (!jobId || !isValidUuid(userId)) {
    return errorJson('Valid jobId and userId (UUID) are required.', 400);
  }

  try {
    const supabase = createServiceRoleClient();
    const [tasksRes, logsRes, snapsRes] = await Promise.all([
      supabase.from('tasks').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      supabase.from('daily_task_logs').select('*').eq('user_id', userId).order('log_date', { ascending: true }),
      supabase.from('daily_snapshots').select('*').eq('user_id', userId).order('snapshot_date', { ascending: true }),
    ]);

    const firstErr = tasksRes.error || logsRes.error || snapsRes.error;
    if (firstErr) throw firstErr;

    const tasks = tasksRes.data || [];
    const logs = logsRes.data || [];
    const snapshots = snapsRes.data || [];

    let dataPayload;
    if (format === 'csv') {
      const lines = [
        'record_type,id,user_id,date,category_id,task_id,title,repeat_daily,is_archived,archived_at,status,completed_at,total_tasks,completed_tasks,completion_pct,timestamp',
        ...tasks.map((t) =>
          ['task', t.id, t.user_id, t.created_date, t.category_id, t.id, t.title, t.repeat_daily, t.is_archived, t.archived_at || '', '', '', '', '', '', t.created_at].map(csvCell).join(',')
        ),
        ...logs.map((l) =>
          ['daily_task_log', l.id, l.user_id, l.log_date, l.category_id, l.task_id, '', '', '', '', l.status, l.completed_at || '', '', '', '', l.created_at].map(csvCell).join(',')
        ),
        ...snapshots.map((s) =>
          ['daily_snapshot', '', s.user_id, s.snapshot_date, '', '', '', '', '', '', '', '', s.total_tasks, s.completed_tasks, s.completion_pct, s.updated_at].map(csvCell).join(',')
        ),
      ];
      dataPayload = lines.join('\n');
    } else {
      dataPayload = { tasks, daily_task_logs: logs, daily_snapshots: snapshots };
    }

    await setExportJobResult(jobId, {
      status: 'completed',
      format,
      generatedAt: new Date().toISOString(),
      counts: {
        tasks: tasks.length,
        daily_task_logs: logs.length,
        daily_snapshots: snapshots.length,
      },
      data: dataPayload,
    });

    return json({ ok: true, jobId, format, counts: { tasks: tasks.length, logs: logs.length, snapshots: snapshots.length } });
  } catch (err) {
    console.error('export-analytics job failed:', err);
    return errorJson('Export job failed.', 500);
  }
}
