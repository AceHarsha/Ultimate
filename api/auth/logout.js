import { buildClearSessionCookies, json } from '../_lib/http.js';
import { invalidateUserDashboardCache } from '../_lib/redis.js';
import { verifySession } from '../_lib/supabase.js';

export async function POST(request) {
  try {
    const session = await verifySession(request);
    if (session?.user?.id) {
      await invalidateUserDashboardCache(session.user.id);
    }
    if (session?.supabase) {
      await session.supabase.auth.signOut().catch(() => {});
    }
  } catch (err) {
    console.error('Logout cleanup error:', err);
  }

  return json(
    { ok: true },
    { status: 200, cookies: buildClearSessionCookies(request) }
  );
}
