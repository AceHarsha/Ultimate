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
  if (!email || !email.includes('@')) {
    return errorJson('Please enter a valid email address.', 400, {}, rl.headers);
  }
  if (password.length < 6) {
    return errorJson('Password must be at least 6 characters.', 400, {}, rl.headers);
  }

  try {
    const supabase = createAnonClient();
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      return errorJson(error.message, 400, {}, rl.headers);
    }

    const requiresEmailConfirmation = !data?.session;
    const cookies = data?.session ? buildSessionCookies(request, data.session) : [];

    return json(
      {
        user: data?.user ? { id: data.user.id, email: data.user.email } : null,
        requiresEmailConfirmation,
      },
      { status: 201, headers: rl.headers, cookies }
    );
  } catch (err) {
    console.error('Auth signup error:', err);
    return errorJson('Signup service error.', 500, {}, rl.headers);
  }
}
