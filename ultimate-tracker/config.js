/**
 * Deprecated direct-browser config placeholder.
 * All Supabase credentials now live strictly server-side in Vercel Environment Variables
 * and are accessed through the `/api/*` BFF layer (see `/public/config.js` and `.env.example`).
 */
const SUPABASE_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_PUBLISHABLE_KEY: '',
};

window.SUPABASE_CONFIG = SUPABASE_CONFIG;
