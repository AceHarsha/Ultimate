import { createClient } from '@supabase/supabase-js';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  buildSessionCookies,
  parseCookies,
} from './http.js';

function getSupabaseEnv() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = String(process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables.');
  }
  return { url, anonKey };
}

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
}

export function createAnonClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createUserClient(accessToken) {
  const { url, anonKey } = getSupabaseEnv();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Service-role client — strictly for server-side background jobs ONLY.
 * Never import or call this from browser-facing CRUD routes where user JWT + RLS apply.
 */
export function createServiceRoleClient() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for background job.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function extractBearerToken(request) {
  const auth = request.headers.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    return token || null;
  }
  return null;
}

/**
 * Validates the user session via Authorization Bearer JWT or HttpOnly session cookies.
 * Automatically refreshes using the HttpOnly refresh token cookie when expired.
 */
export async function verifySession(request) {
  if (!isSupabaseConfigured()) {
    return { user: null, accessToken: null, cookies: [], error: 'Supabase not configured' };
  }

  const cookies = parseCookies(request);
  const bearer = extractBearerToken(request);
  const accessToken = bearer || cookies[ACCESS_COOKIE] || null;
  const refreshToken = cookies[REFRESH_COOKIE] || null;

  const anon = createAnonClient();

  if (accessToken) {
    const { data, error } = await anon.auth.getUser(accessToken);
    if (!error && data?.user) {
      return {
        user: data.user,
        accessToken,
        cookies: [],
        supabase: createUserClient(accessToken),
      };
    }
  }

  // Attempt transparent refresh via HttpOnly refresh token cookie
  if (!bearer && refreshToken) {
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (!error && data?.session?.access_token && data?.user) {
      return {
        user: data.user,
        accessToken: data.session.access_token,
        cookies: buildSessionCookies(request, data.session),
        supabase: createUserClient(data.session.access_token),
      };
    }
  }

  return { user: null, accessToken: null, cookies: [], supabase: null };
}
