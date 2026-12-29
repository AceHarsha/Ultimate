import { getClientIp, json } from '../_lib/http.js';
import { checkRateLimit, pingRedis } from '../_lib/redis.js';
import { isSupabaseConfigured, verifySession } from '../_lib/supabase.js';

export async function GET(request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit('read', `ip:${ip}`);
  if (!rl.allowed) return rl.response;

  try {
    const configured = isSupabaseConfigured();
    const session = configured ? await verifySession(request) : { user: null, cookies: [] };
    const redis = await pingRedis();

    return json(
      {
        configured,
        authenticated: Boolean(session?.user),
        user: session?.user ? { id: session.user.id, email: session.user.email } : null,
        redis,
      },
      { status: 200, headers: rl.headers, cookies: session?.cookies || [] }
    );
  } catch (err) {
    console.error('Auth /me error:', err);
    return json(
      { configured: false, authenticated: false, user: null, redis: 'unknown' },
      { status: 200, headers: rl.headers }
    );
  }
}
