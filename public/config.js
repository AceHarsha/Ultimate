/**
 * ULTIMATE TRACKER — Browser Runtime Configuration
 *
 * ZERO secrets, ZERO Supabase URLs, and ZERO API keys live in browser code.
 * All database, auth, caching, rate-limiting, and job requests go strictly
 * through the same-origin Vercel Serverless BFF layer (`/api/*`).
 */
window.UT_CONFIG = Object.freeze({
  API_BASE: '/api',
  APP_VERSION: '2.0.0',
});
