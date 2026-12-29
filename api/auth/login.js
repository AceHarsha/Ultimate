import { buildSessionCookies, errorJson, getClientIp, json, parseJsonBody } from '../_lib/http.js';
import { checkRateLimit } from '../_lib/redis.js';
import { createAnonClient, isSupabaseConfigured } from '../_lib/supabase.js';

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit('auth', `ip:${ip}`);
  if (!rl.allowed) return rl.response;

  if (!isSupabaseConfigured()) {
    return errorJson('Supabase is not configured on the server.', 503, {}, rl.headers);
  }

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON body.', 400, {}, rl.headers);

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) {
    return errorJson('Email and password are required.', 400, {}, rl.headers);
  }

  try {
    const supabase = createAnonClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data?.session || !data?.user) {
      return errorJson(error?.message || 'Invalid email or password.', 401, {}, rl.headers);
    }

    const cookies = buildSessionCookies(request, data.session);
    return json(
      {
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      },
      { status: 200, headers: rl.headers, cookies }
    );
  } catch (err) {
    console.error('Auth login error:', err);
    return errorJson('Authentication service error.', 500, {}, rl.headers);
  }
}
