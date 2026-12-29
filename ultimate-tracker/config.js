/**
 * ULTIMATE TRACKER — Supabase Configuration
 *
 * Connected to your Supabase project using the public Publishable (anon) key.
 * NEVER put your service_role / secret key in frontend code!
 * All database access is protected by Row Level Security (RLS) with auth.uid() = user_id.
 */
const SUPABASE_CONFIG = {
  SUPABASE_URL: 'https://woygsnlhtyvsqhxxjcxv.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_w-QW2iQvZrutM3lQu9pUAA_i1fXIgYr',
};

window.SUPABASE_CONFIG = SUPABASE_CONFIG;
