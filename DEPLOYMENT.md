# ULTIMATE TRACKER — Production Deployment Guide (Vercel + Supabase + Upstash)

## Architecture
- **Frontend PWA (`/public`):** Plain HTML, CSS, vanilla JS, shimmer skeleton loaders, `manifest.json`, `sw.js` (zero secrets or Supabase keys in browser code). Served globally via Vercel Edge CDN.
- **Serverless BFF (`/api/*`):** Vercel Node.js Functions managing Supabase Auth (`HttpOnly; Secure; SameSite=Lax` cookies), single-RPC dashboard reads (`get_user_dashboard`), strict server-side day-locking (`/api/logs/toggle`), soft-delete archiving (`/api/tasks`), and streaming CSV/JSON exports (`/api/export`).
- **Cache & Rate Limiting:** Upstash Redis (`@upstash/redis` + `@upstash/ratelimit`) with 5-minute dashboard caching, O(k) set-based invalidation, and sliding-window limits (60/m reads, 20/m writes, 5/m auth → HTTP `429` + `Retry-After`).
- **Background Jobs:** Vercel Cron / Upstash QStash calling `/api/jobs/reconcile-missed` (daily missed-task reconciliation + snapshot recalculation) and `/api/jobs/export-analytics`.
- **Reliability:** GitHub Actions daily `pg_dump` backups (`.github/workflows/daily-backup.yml`) and post-deploy health check + automatic Vercel rollback (`.github/workflows/deploy-verify.yml`).

---

## 1. Run the Upgraded Database Schema
Run [supabase_schema.sql](supabase_schema.sql) in **Supabase Dashboard → SQL Editor**. It adds:
- Composite indexes on `tasks(user_id, is_archived, category_id)`, `daily_task_logs(user_id, log_date, task_id)`, and `daily_snapshots(user_id, snapshot_date DESC)`.
- Single round-trip RPC `public.get_user_dashboard(p_user_id UUID, p_start_date DATE, p_end_date DATE)` (`SECURITY INVOKER`, enforces `auth.uid() = p_user_id`).

---

## 2. Vercel Environment Variables
Add these under **Vercel Project → Settings → Environment Variables** (Production & Preview):

| Variable | Required | Where to get it |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Supabase → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase → Project Settings → API Keys → Publishable / anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | For cron/jobs | Supabase → Project Settings → API Keys → Secret / service_role key (server-side only!) |
| `UPSTASH_REDIS_REST_URL` | Recommended | Upstash Console → Redis Database → REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Upstash Console → Redis Database → REST Token |
| `QSTASH_TOKEN` | Optional | Upstash Console → QStash → Token |
| `QSTASH_CURRENT_SIGNING_KEY` | Optional | Upstash Console → QStash → Signing Keys |
| `QSTASH_NEXT_SIGNING_KEY` | Optional | Upstash Console → QStash → Signing Keys |
| `CRON_SECRET` | Yes | Long random string (`openssl rand -hex 32`) used by Vercel Cron |
| `APP_URL` | Recommended | Your deployed Vercel URL, e.g. `https://ultimate-tracker.vercel.app` |

> **Never** expose `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `QSTASH_TOKEN`, or `CRON_SECRET` in `public/*`.

---

## 3. GitHub Repository Secrets (Backups & Auto-Rollback)
Add under **GitHub Repo → Settings → Secrets and variables → Actions**:

| Secret | Used By | Value |
| --- | --- | --- |
| `SUPABASE_DB_URL` | `daily-backup.yml` | Supabase Postgres connection string (Direct/Pooler URI) |
| `PRODUCTION_URL` | `deploy-verify.yml` | `https://your-app.vercel.app` |
| `VERCEL_TOKEN` | `deploy-verify.yml` | Vercel Account → Tokens (enables automatic rollback) |
| `VERCEL_ORG_ID` | `deploy-verify.yml` | From `.vercel/project.json` or Vercel Team Settings |
| `VERCEL_PROJECT_ID` | `deploy-verify.yml` | From `.vercel/project.json` or Vercel Project Settings |

---

## 4. Deploy & Verify
1. Import `https://github.com/AceHarsha/Ultimate` in **Vercel** (Framework Preset: **Other**; `vercel.json` sets `outputDirectory: "public"`).
2. Add the environment variables above and deploy.
3. Verify health endpoint:
   ```bash
   curl -s https://your-app.vercel.app/api/health
   # Expected: {"status":"ok","db":"connected","redis":"connected",...}
   ```
4. Open the URL on Android Chrome / iOS Safari → tap **Add to Home Screen** to install the PWA.
5. Note on timezone for daily cron: `vercel.json` schedules `/api/jobs/reconcile-missed` at `0 0 * * *` (00:00 UTC). To target midnight IST instead, change it to `30 18 * * *`.
