import {
  ALLOWED_CATEGORIES,
  errorJson,
  getClientIp,
  getTodayForRequest,
  isValidDateKey,
  isValidUuid,
  json,
  parseJsonBody,
} from './_lib/http.js';
import { recalculateSnapshot } from './_lib/metrics.js';
import { checkRateLimit, invalidateUserDashboardCache } from './_lib/redis.js';
import { verifySession } from './_lib/supabase.js';

async function authorizeWrite(request) {
  const session = await verifySession(request);
  if (!session?.user) {
    return { errorResponse: errorJson('Authentication required.', 401) };
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit('write', `user:${session.user.id}:${ip}`);
  if (!rl.allowed) return { errorResponse: rl.response };
  return { session, rl };
}

// Create a new task
export async function POST(request) {
  const auth = await authorizeWrite(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { session, rl } = auth;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON body.', 400, {}, rl.headers);

  const title = String(body.title || '').trim();
  const categoryId = String(body.category_id || '').trim().toLowerCase();
  const repeatDaily = body.repeat_daily !== undefined ? Boolean(body.repeat_daily) : true;
  const today = getTodayForRequest(request);
  const createdDate = body.created_date ? String(body.created_date).trim() : today;

  if (!title || title.length > 120) {
    return errorJson('Title is required and must be 120 characters or fewer.', 400, {}, rl.headers);
  }
  if (!ALLOWED_CATEGORIES.has(categoryId)) {
    return errorJson('Invalid category_id.', 400, {}, rl.headers);
  }
  if (!isValidDateKey(createdDate)) {
    return errorJson('Invalid created_date format (expected YYYY-MM-DD).', 400, {}, rl.headers);
  }
  if (createdDate < today) {
    return errorJson('Past days are locked. Cannot create tasks on past dates.', 403, {}, rl.headers);
  }

  try {
    const insertRow = {
      user_id: session.user.id,
      category_id: categoryId,
      title,
      repeat_daily: repeatDaily,
      created_date: createdDate,
      is_archived: false,
      archived_at: null,
    };
    if (body.id && isValidUuid(String(body.id))) {
      insertRow.id = String(body.id);
    }

    const { data: task, error } = await session.supabase
      .from('tasks')
      .insert(insertRow)
      .select()
      .single();

    if (error) {
      console.error('Task POST error:', error);
      return errorJson(error.message, 400, {}, rl.headers);
    }

    let snapshot = null;
    if (createdDate === today || repeatDaily) {
      snapshot = await recalculateSnapshot(session.supabase, session.user.id, today);
    }
    await invalidateUserDashboardCache(session.user.id);

    return json(
      { task, snapshot },
      { status: 201, headers: rl.headers, cookies: session.cookies }
    );
  } catch (err) {
    console.error('Task POST exception:', err);
    return errorJson('Failed to create task.', 500, {}, rl.headers);
  }
}

// Edit task title, category, or repeat_daily flag
export async function PUT(request) {
  const auth = await authorizeWrite(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { session, rl } = auth;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON body.', 400, {}, rl.headers);

  const taskId = String(body.id || '').trim();
  if (!isValidUuid(taskId)) {
    return errorJson('Valid task id (UUID) is required.', 400, {}, rl.headers);
  }

  const patch = {};
  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title || title.length > 120) {
      return errorJson('Title must be between 1 and 120 characters.', 400, {}, rl.headers);
    }
    patch.title = title;
  }
  if (body.category_id !== undefined) {
    const cat = String(body.category_id).trim().toLowerCase();
    if (!ALLOWED_CATEGORIES.has(cat)) {
      return errorJson('Invalid category_id.', 400, {}, rl.headers);
    }
    patch.category_id = cat;
  }
  if (body.repeat_daily !== undefined) {
    patch.repeat_daily = Boolean(body.repeat_daily);
  }

  if (Object.keys(patch).length === 0) {
    return errorJson('No valid fields supplied to update.', 400, {}, rl.headers);
  }

  try {
    const { data: task, error } = await session.supabase
      .from('tasks')
      .update(patch)
      .eq('id', taskId)
      .eq('user_id', session.user.id)
      .select()
      .single();

    if (error || !task) {
      return errorJson(error?.message || 'Task not found.', error ? 400 : 404, {}, rl.headers);
    }

    const today = getTodayForRequest(request);
    const snapshot = await recalculateSnapshot(session.supabase, session.user.id, today);
    await invalidateUserDashboardCache(session.user.id);

    return json(
      { task, snapshot },
      { status: 200, headers: rl.headers, cookies: session.cookies }
    );
  } catch (err) {
    console.error('Task PUT exception:', err);
    return errorJson('Failed to update task.', 500, {}, rl.headers);
  }
}

// Soft-delete / archive task (never runs hard DELETE)
export async function PATCH(request) {
  const auth = await authorizeWrite(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { session, rl } = auth;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON body.', 400, {}, rl.headers);

  const taskId = String(body.id || '').trim();
  if (!isValidUuid(taskId)) {
    return errorJson('Valid task id (UUID) is required.', 400, {}, rl.headers);
  }

  const archived = body.is_archived !== undefined ? Boolean(body.is_archived) : true;
  const patch = archived
    ? { is_archived: true, archived_at: new Date().toISOString() }
    : { is_archived: false, archived_at: null };

  try {
    const { data: task, error } = await session.supabase
      .from('tasks')
      .update(patch)
      .eq('id', taskId)
      .eq('user_id', session.user.id)
      .select()
      .single();

    if (error || !task) {
      return errorJson(error?.message || 'Task not found.', error ? 400 : 404, {}, rl.headers);
    }

    const today = getTodayForRequest(request);
    const snapshot = await recalculateSnapshot(session.supabase, session.user.id, today);
    await invalidateUserDashboardCache(session.user.id);

    return json(
      { task, snapshot },
      { status: 200, headers: rl.headers, cookies: session.cookies }
    );
  } catch (err) {
    console.error('Task PATCH exception:', err);
    return errorJson('Failed to archive task.', 500, {}, rl.headers);
  }
}
