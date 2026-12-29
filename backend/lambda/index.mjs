import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  QueryCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'node:crypto';

// =============================================================================
// Configuration
// =============================================================================
const TABLE_NAME = process.env.TABLE_NAME || 'UltimateTracker';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID || 'demo-user';
const ALLOWED_CATEGORIES = new Set(['mind', 'body', 'career', 'wealth']);
const ALLOWED_THEMES = new Set(['light', 'dark']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const ddbClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertEmptyValues: false,
  },
});

// =============================================================================
// Response & CORS Helpers
// =============================================================================
const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Timezone-Offset,X-User-Id',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Max-Age': '86400',
};

function respond(statusCode, payload) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(payload),
  };
}

function getHeader(event, name) {
  const headers = event?.headers || {};
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) return value;
  }
  return undefined;
}

function parseBody(event) {
  if (!event?.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf-8')
    : event.body;
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw new HttpError(400, 'Invalid JSON request body.');
  }
}

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

// =============================================================================
// User & Date Utilities
// =============================================================================
function resolveUserId(event) {
  // Prefer verified Cognito JWT sub claim when API Gateway JWT authorizer is enabled.
  const jwtSub = event?.requestContext?.authorizer?.jwt?.claims?.sub;
  if (typeof jwtSub === 'string' && jwtSub.trim()) {
    return jwtSub.trim();
  }
  // Fallback to REST API authorizer shape if present.
  const restSub = event?.requestContext?.authorizer?.claims?.sub;
  if (typeof restSub === 'string' && restSub.trim()) {
    return restSub.trim();
  }
  // Development / demo fallback (only safe before auth is enforced).
  const headerUser = getHeader(event, 'x-user-id');
  if (process.env.ALLOW_DEMO_USER !== 'false' && typeof headerUser === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(headerUser.trim())) {
    return headerUser.trim();
  }
  return DEFAULT_USER_ID;
}

function formatUtcDateKey(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns today's YYYY-MM-DD in the user's timezone using X-Timezone-Offset.
 * JavaScript's Date.prototype.getTimezoneOffset() returns (UTC - local) in minutes:
 * e.g. IST (UTC+05:30) => -330, EST (UTC-05:00) => +300.
 * Clamped to valid real-world timezone range [-840, 720] (UTC+14 to UTC-12).
 */
function getTodayForUser(event) {
  const rawOffset = getHeader(event, 'x-timezone-offset');
  let offsetMinutes = 0;
  if (rawOffset !== undefined && rawOffset !== '') {
    const parsed = Number.parseInt(String(rawOffset), 10);
    if (Number.isFinite(parsed) && parsed >= -840 && parsed <= 720) {
      offsetMinutes = parsed;
    }
  }
  const localNowMs = Date.now() - offsetMinutes * 60 * 1000;
  return formatUtcDateKey(new Date(localNowMs));
}

function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDateKey(dt);
}

function extractMethodAndPath(event) {
  const method = (
    event?.requestContext?.http?.method ||
    event?.httpMethod ||
    'GET'
  ).toUpperCase();

  let path = event?.rawPath || event?.path || '/';
  // Strip stage prefix if present (e.g., /prod/state -> /state)
  const stage = event?.requestContext?.stage;
  if (stage && stage !== '$default' && path.startsWith(`/${stage}/`)) {
    path = path.slice(stage.length + 1);
  } else if (stage && stage !== '$default' && path === `/${stage}`) {
    path = '/';
  }
  // Normalize trailing slash (except root)
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return { method, path };
}

// =============================================================================
// Data Formatting Helpers
// =============================================================================
function serializeTask(item) {
  const taskId = item.taskId || String(item.sk).replace(/^TASK#/, '');
  return {
    id: taskId,
    taskId,
    categoryId: item.categoryId,
    title: item.title,
    target: item.target || '',
    repeatDaily: Boolean(item.repeatDaily),
    createdDate: item.createdDate,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
  };
}

function serializeLog(item) {
  const date = item.date || String(item.sk).replace(/^LOG#/, '');
  const ids = Array.isArray(item.completedTaskIds)
    ? [...new Set(item.completedTaskIds.map(String))]
    : [];
  return {
    date,
    completedTaskIds: ids,
    updatedAt: item.updatedAt,
  };
}

// =============================================================================
// Route Handlers
// =============================================================================
async function handleGetState(userId, event) {
  const qs = event?.queryStringParameters || {};
  const requestedDays = Number.parseInt(qs.days || '90', 10);
  const days = Number.isFinite(requestedDays)
    ? Math.min(Math.max(requestedDays, 1), 365)
    : 90;

  const today = getTodayForUser(event);
  const minLogDate = shiftDateKey(today, -(days - 1));

  // Query all items for this user (handle pagination safely)
  const allItems = [];
  let exclusiveStartKey;
  do {
    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'userId = :uid',
        ExpressionAttributeValues: { ':uid': userId },
        ExclusiveStartKey: exclusiveStartKey,
      })
    );
    if (Array.isArray(result.Items)) {
      allItems.push(...result.Items);
    }
    exclusiveStartKey = result.LastEvaluatedKey;
  } while (exclusiveStartKey);

  const tasks = [];
  const logs = {};
  let settings = { theme: 'light', weeklyTarget: 28 };

  for (const item of allItems) {
    const sk = String(item.sk || '');
    if (sk.startsWith('TASK#')) {
      tasks.push(serializeTask(item));
    } else if (sk.startsWith('LOG#')) {
      const log = serializeLog(item);
      if (log.date >= minLogDate) {
        logs[log.date] = log.completedTaskIds;
      }
    } else if (sk === 'SETTINGS') {
      settings = {
        theme: ALLOWED_THEMES.has(item.theme) ? item.theme : 'light',
        weeklyTarget:
          Number.isFinite(Number(item.weeklyTarget)) && Number(item.weeklyTarget) > 0
            ? Number(item.weeklyTarget)
            : 28,
        updatedAt: item.updatedAt,
      };
    }
  }

  // Sort tasks deterministically by creation time
  tasks.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  return respond(200, {
    userId,
    serverToday: today,
    tasks,
    logs,
    settings,
  });
}

async function handleCreateTask(userId, event) {
  const body = parseBody(event);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim().toLowerCase() : '';
  const target = typeof body.target === 'string' ? body.target.trim().slice(0, 60) : '';
  const repeatDaily = body.repeatDaily !== undefined ? Boolean(body.repeatDaily) : true;
  const today = getTodayForUser(event);
  const createdDate = body.createdDate !== undefined ? String(body.createdDate).trim() : today;

  if (!title || title.length > 120) {
    throw new HttpError(400, 'Task title is required and must be 120 characters or fewer.');
  }
  if (!ALLOWED_CATEGORIES.has(categoryId)) {
    throw new HttpError(400, 'Invalid categoryId. Must be one of: mind, body, career, wealth.');
  }
  if (!isValidDateKey(createdDate)) {
    throw new HttpError(400, 'createdDate must be a valid YYYY-MM-DD date.');
  }
  if (createdDate < today) {
    throw new HttpError(403, 'Past days are locked. Cannot create tasks on past dates.');
  }

  const taskId = body.taskId && /^[a-zA-Z0-9_-]{4,64}$/.test(String(body.taskId))
    ? String(body.taskId)
    : `t_${randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();

  const item = {
    userId,
    sk: `TASK#${taskId}`,
    entityType: 'TASK',
    taskId,
    categoryId,
    title,
    target,
    repeatDaily,
    createdDate,
    createdAt: now,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
      ConditionExpression: 'attribute_not_exists(sk)',
    })
  );

  return respond(201, { task: serializeTask(item) });
}

async function handleUpdateTask(userId, taskId, event) {
  if (!taskId || !/^[a-zA-Z0-9_-]{1,80}$/.test(taskId)) {
    throw new HttpError(400, 'Invalid taskId.');
  }

  const body = parseBody(event);
  const updates = [];
  const names = {};
  const values = { ':updatedAt': new Date().toISOString() };
  updates.push('#updatedAt = :updatedAt');
  names['#updatedAt'] = 'updatedAt';

  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (!title || title.length > 120) {
      throw new HttpError(400, 'Task title must be 1 to 120 characters.');
    }
    names['#title'] = 'title';
    values[':title'] = title;
    updates.push('#title = :title');
  }

  if (body.categoryId !== undefined) {
    const categoryId = String(body.categoryId).trim().toLowerCase();
    if (!ALLOWED_CATEGORIES.has(categoryId)) {
      throw new HttpError(400, 'Invalid categoryId. Must be one of: mind, body, career, wealth.');
    }
    names['#categoryId'] = 'categoryId';
    values[':categoryId'] = categoryId;
    updates.push('#categoryId = :categoryId');
  }

  if (body.target !== undefined) {
    const target = String(body.target).trim().slice(0, 60);
    names['#target'] = 'target';
    values[':target'] = target;
    updates.push('#target = :target');
  }

  if (body.repeatDaily !== undefined) {
    names['#repeatDaily'] = 'repeatDaily';
    values[':repeatDaily'] = Boolean(body.repeatDaily);
    updates.push('#repeatDaily = :repeatDaily');
  }

  if (body.createdDate !== undefined) {
    const createdDate = String(body.createdDate).trim();
    if (!isValidDateKey(createdDate)) {
      throw new HttpError(400, 'createdDate must be a valid YYYY-MM-DD date.');
    }
    names['#createdDate'] = 'createdDate';
    values[':createdDate'] = createdDate;
    updates.push('#createdDate = :createdDate');
  }

  if (updates.length === 1) {
    throw new HttpError(400, 'No valid fields provided to update.');
  }

  try {
    const result = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId, sk: `TASK#${taskId}` },
        UpdateExpression: `SET ${updates.join(', ')}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ConditionExpression: 'attribute_exists(sk)',
        ReturnValues: 'ALL_NEW',
      })
    );
    return respond(200, { task: serializeTask(result.Attributes) });
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      throw new HttpError(404, 'Task not found.');
    }
    throw err;
  }
}

async function handleDeleteTask(userId, taskId) {
  if (!taskId || !/^[a-zA-Z0-9_-]{1,80}$/.test(taskId)) {
    throw new HttpError(400, 'Invalid taskId.');
  }

  try {
    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { userId, sk: `TASK#${taskId}` },
        ConditionExpression: 'attribute_exists(sk)',
      })
    );
    return respond(200, { deleted: true, taskId });
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      throw new HttpError(404, 'Task not found.');
    }
    throw err;
  }
}

async function handleToggleLog(userId, date, event) {
  if (!isValidDateKey(date)) {
    throw new HttpError(400, 'Date must be a valid YYYY-MM-DD string.');
  }

  // CRITICAL: Strict server-side day-locking enforcement
  const todayForUser = getTodayForUser(event);
  if (date !== todayForUser) {
    return respond(403, {
      error: 'Past and future days are locked.',
      requestedDate: date,
      serverToday: todayForUser,
    });
  }

  const body = parseBody(event);
  const now = new Date().toISOString();
  const sk = `LOG#${date}`;

  // Fetch existing log item for today
  const existing = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { userId, sk },
    })
  );

  const currentIds = new Set(
    Array.isArray(existing.Item?.completedTaskIds)
      ? existing.Item.completedTaskIds.map(String)
      : []
  );

  let taskId;
  let completed;

  // Support bulk reset via completedTaskIds array (e.g., Reset Today button)
  if (Array.isArray(body.completedTaskIds)) {
    const nextIds = [...new Set(body.completedTaskIds.map((id) => String(id).trim()).filter(Boolean))];
    const item = {
      userId,
      sk,
      entityType: 'LOG',
      date,
      completedTaskIds: nextIds,
      updatedAt: now,
    };
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    return respond(200, { date, completedTaskIds: nextIds, updatedAt: now });
  }

  taskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
  if (!taskId) {
    throw new HttpError(400, 'taskId is required.');
  }

  if (body.completed === undefined) {
    completed = !currentIds.has(taskId);
  } else {
    completed = Boolean(body.completed);
  }

  if (completed) {
    currentIds.add(taskId);
  } else {
    currentIds.delete(taskId);
  }

  const completedTaskIds = [...currentIds];
  const item = {
    userId,
    sk,
    entityType: 'LOG',
    date,
    completedTaskIds,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
    })
  );

  return respond(200, {
    date,
    taskId,
    completed,
    completedTaskIds,
    updatedAt: now,
  });
}

async function handleUpdateSettings(userId, event) {
  const body = parseBody(event);
  const existing = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { userId, sk: 'SETTINGS' },
    })
  );

  const prevTheme = ALLOWED_THEMES.has(existing.Item?.theme) ? existing.Item.theme : 'light';
  const prevTarget =
    Number.isFinite(Number(existing.Item?.weeklyTarget)) && Number(existing.Item.weeklyTarget) > 0
      ? Number(existing.Item.weeklyTarget)
      : 28;

  const theme = body.theme !== undefined ? String(body.theme).toLowerCase() : prevTheme;
  if (!ALLOWED_THEMES.has(theme)) {
    throw new HttpError(400, 'theme must be "light" or "dark".');
  }

  const weeklyTarget =
    body.weeklyTarget !== undefined ? Number.parseInt(String(body.weeklyTarget), 10) : prevTarget;
  if (!Number.isFinite(weeklyTarget) || weeklyTarget < 1 || weeklyTarget > 500) {
    throw new HttpError(400, 'weeklyTarget must be an integer between 1 and 500.');
  }

  const now = new Date().toISOString();
  const item = {
    userId,
    sk: 'SETTINGS',
    entityType: 'SETTINGS',
    theme,
    weeklyTarget,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
    })
  );

  return respond(200, {
    settings: { theme, weeklyTarget, updatedAt: now },
  });
}

// =============================================================================
// Main Lambda Handler (Node.js 20+ ESM)
// =============================================================================
export async function handler(event) {
  const { method, path } = extractMethodAndPath(event);

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: '',
    };
  }

  try {
    const userId = resolveUserId(event);

    // GET /state
    if (method === 'GET' && path === '/state') {
      return await handleGetState(userId, event);
    }

    // POST /tasks
    if (method === 'POST' && path === '/tasks') {
      return await handleCreateTask(userId, event);
    }

    // PUT /tasks/{taskId}
    const taskMatch = path.match(/^\/tasks\/([^/]+)$/);
    if (taskMatch) {
      const taskId = decodeURIComponent(event?.pathParameters?.taskId || taskMatch[1]);
      if (method === 'PUT') {
        return await handleUpdateTask(userId, taskId, event);
      }
      if (method === 'DELETE') {
        return await handleDeleteTask(userId, taskId);
      }
    }

    // PUT /logs/{date}
    const logMatch = path.match(/^\/logs\/([^/]+)$/);
    if (logMatch && method === 'PUT') {
      const date = decodeURIComponent(event?.pathParameters?.date || logMatch[1]);
      return await handleToggleLog(userId, date, event);
    }

    // PUT /settings (sync theme & weekly target)
    if (method === 'PUT' && path === '/settings') {
      return await handleUpdateSettings(userId, event);
    }

    // Health check
    if (method === 'GET' && (path === '/' || path === '/health')) {
      return respond(200, { status: 'ok', service: 'ultimate-tracker-api' });
    }

    return respond(404, { error: `Route not found: ${method} ${path}` });
  } catch (err) {
    if (err instanceof HttpError) {
      return respond(err.statusCode, { error: err.message });
    }
    if (err.name === 'ConditionalCheckFailedException') {
      return respond(409, { error: 'Item already exists or condition check failed.' });
    }
    console.error('Unhandled Lambda error:', err);
    return respond(500, { error: 'Internal server error.' });
  }
}
