// Shared HTTP, cookie, validation, and timezone-aware date helpers

export const ACCESS_COOKIE = 'ut_access_token';
export const REFRESH_COOKIE = 'ut_refresh_token';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ALLOWED_CATEGORIES = new Set(['mind', 'body', 'career', 'wealth']);

export function json(data, { status = 200, headers = {}, cookies = [] } = {}) {
  const resHeaders = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    ...headers,
  });
  for (const cookie of cookies) {
    if (cookie) resHeaders.append('Set-Cookie', cookie);
  }
  return new Response(JSON.stringify(data), { status, headers: resHeaders });
}

export function errorJson(message, status = 400, extra = {}, headers = {}) {
  return json({ error: message, ...extra }, { status, headers });
}

export async function parseJsonBody(request) {
  const text = await request.text();
  if (!text || !text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return null;
  }
}

export function getClientIp(request) {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

export function parseCookies(request) {
  const header = request.headers.get('cookie') || '';
  const out = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function shouldUseSecureCookies(request) {
  if (process.env.AUTH_COOKIE_SECURE === 'false') return false;
  if (process.env.AUTH_COOKIE_SECURE === 'true') return true;
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return true;
  }
}

export function buildSessionCookies(request, session) {
  if (!session?.access_token) return [];
  const secure = shouldUseSecureCookies(request) ? '; Secure' : '';
  const accessMaxAge = Number(session.expires_in) > 0 ? Number(session.expires_in) : 3600;
  const cookies = [
    `${ACCESS_COOKIE}=${encodeURIComponent(session.access_token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${accessMaxAge}${secure}`,
  ];
  if (session.refresh_token) {
    const refreshMaxAge = 60 * 60 * 24 * 30; // 30 days
    cookies.push(
      `${REFRESH_COOKIE}=${encodeURIComponent(session.refresh_token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${refreshMaxAge}${secure}`
    );
  }
  return cookies;
}

export function buildClearSessionCookies(request) {
  const secure = shouldUseSecureCookies(request) ? '; Secure' : '';
  return [
    `${ACCESS_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`,
    `${REFRESH_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`,
  ];
}

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function formatUtcDate(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(dateKey, delta) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatUtcDate(dt);
}

/**
 * Computes today's YYYY-MM-DD in the user's local timezone using X-Timezone-Offset
 * (matching JS Date.prototype.getTimezoneOffset(), clamped to [-840, 720] minutes).
 */
export function getTodayForRequest(request, fallbackOffset = 0) {
  const raw = request.headers.get('x-timezone-offset');
  let offsetMinutes = fallbackOffset;
  if (raw !== null && raw !== '') {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= -840 && parsed <= 720) {
      offsetMinutes = parsed;
    }
  }
  const localMs = Date.now() - offsetMinutes * 60 * 1000;
  return formatUtcDate(new Date(localMs));
}

export function csvCell(value) {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
