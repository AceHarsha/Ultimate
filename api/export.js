import {
  csvCell,
  errorJson,
  getClientIp,
  getTodayForRequest,
  json,
  parseJsonBody,
} from './_lib/http.js';
import { getQStashClient, isQStashConfigured } from './_lib/qstash.js';
import { checkRateLimit } from './_lib/redis.js';
import { verifySession } from './_lib/supabase.js';

function buildCsvPayload(tasks, logs, snapshots) {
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
  const lines = [headers.join(',')];

  for (const t of tasks) {
    lines.push(
      [
        'task', t.id, t.user_id, t.created_date, t.category_id, t.id, t.title,
        t.repeat_daily, t.is_archived, t.archived_at || '', '', '', '', '', '', t.created_at,
      ].map(csvCell).join(',')
    );
  }
  for (const l of logs) {
    lines.push(
      [
        'daily_task_log', l.id, l.user_id, l.log_date, l.category_id, l.task_id, '',
        '', '', '', l.status, l.completed_at || '', '', '', '', l.created_at,
      ].map(csvCell).join(',')
    );
  }
  for (const s of snapshots) {
    lines.push(
      [
        'daily_snapshot', '', s.user_id, s.snapshot_date, '', '', '',
        '', '', '', '', '', s.total_tasks, s.completed_tasks, s.completion_pct, s.updated_at,
      ].map(csvCell).join(',')
    );
  }

  return lines.join('\n');
}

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

  const format = String(body.format || 'json').toLowerCase() === 'csv' ? 'csv' : 'json';
  const useQueue = Boolean(body.async) && isQStashConfigured();

  // Optional async offload to Upstash QStash for very large histories
  if (useQueue) {
    try {
      const origin = process.env.APP_URL || new URL(request.url).origin;
      const qstash = getQStashClient();
      const jobId = `exp_${session.user.id.slice(0, 8)}_${Date.now()}`;
      const result = await qstash.publishJSON({
        url: `${origin.replace(/\/+$/, '')}/api/jobs/export-analytics`,
        body: { jobId, userId: session.user.id, format },
      });
      return json(
        { queued: true, jobId, messageId: result.messageId, format },
        { status: 202, headers: rl.headers, cookies: session.cookies }
      );
    } catch (err) {
      console.error('QStash enqueue error (falling back to direct stream):', err);
    }
  }

  try {
    // Batched parallel fetches — zero N+1 queries
    const [catRes, taskRes, logRes, snapRes] = await Promise.all([
      session.supabase.from('categories').select('*').order('created_at', { ascending: true }),
      session.supabase.from('tasks').select('*').eq('user_id', session.user.id).order('created_at', { ascending: true }),
      session.supabase.from('daily_task_logs').select('*').eq('user_id', session.user.id).order('log_date', { ascending: true }),
      session.supabase.from('daily_snapshots').select('*').eq('user_id', session.user.id).order('snapshot_date', { ascending: true }),
    ]);

    const firstErr = catRes.error || taskRes.error || logRes.error || snapRes.error;
    if (firstErr) {
      console.error('Export query error:', firstErr);
      return errorJson(firstErr.message, 500, {}, rl.headers);
    }

    const today = getTodayForRequest(request);
    const categories = catRes.data || [];
    const tasks = taskRes.data || [];
    const logs = logRes.data || [];
    const snapshots = snapRes.data || [];

    if (format === 'csv') {
      const csv = buildCsvPayload(tasks, logs, snapshots);
      return new Response(csv, {
        status: 200,
        headers: {
          ...rl.headers,
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="ultimate-tracker-history-${today}.csv"`,
          'Cache-Control': 'no-store, max-age=0',
        },
      });
    }

    const payload = JSON.stringify(
      {
        app: 'ULTIMATE TRACKER',
        exported_at: new Date().toISOString(),
        user_id: session.user.id,
        categories,
        tasks,
        daily_task_logs: logs,
        daily_snapshots: snapshots,
      },
      null,
      2
    );

    return new Response(payload, {
      status: 200,
      headers: {
        ...rl.headers,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="ultimate-tracker-history-${today}.json"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err) {
    console.error('Export exception:', err);
    return errorJson('Failed to export history.', 500, {}, rl.headers);
  }
}
