import { json } from './_lib/http.js';
import { pingRedis } from './_lib/redis.js';
import { createAnonClient, isSupabaseConfigured } from './_lib/supabase.js';

export async function GET() {
  let dbStatus = 'not_configured';
  if (isSupabaseConfigured()) {
    try {
      const supabase = createAnonClient();
      const { error } = await supabase.from('categories').select('id').limit(1);
      dbStatus = error ? 'disconnected' : 'connected';
      if (error) console.error('Health check DB error:', error.message);
    } catch (err) {
      console.error('Health check DB exception:', err);
      dbStatus = 'disconnected';
    }
  }

  const redisStatus = await pingRedis();
  const isHealthy = dbStatus === 'connected';

  return json(
    {
      status: isHealthy ? 'ok' : 'degraded',
      db: dbStatus,
      redis: redisStatus,
      timestamp: new Date().toISOString(),
    },
    { status: isHealthy ? 200 : 503 }
  );
}
