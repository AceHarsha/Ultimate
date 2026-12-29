-- =============================================================================
-- ULTIMATE TRACKER — Supabase PostgreSQL Schema (Permanent Historical Retention)
-- =============================================================================
-- Copy and paste this entire script into the Supabase SQL Editor and click Run.
-- Safe to re-run: uses IF NOT EXISTS, ON CONFLICT, and DROP POLICY IF EXISTS.
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() (usually already enabled in Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. CATEGORIES (Public reference table — pre-seeded)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  emoji       TEXT NOT NULL,
  color_theme TEXT NOT NULL CHECK (color_theme IN ('pink', 'amber', 'emerald', 'purple', 'indigo')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.categories (id, name, emoji, color_theme) VALUES
  ('mind',   'Mind',            '🧠', 'pink'),
  ('body',   'Body',            '💪', 'amber'),
  ('career', 'Career',          '🚀', 'emerald'),
  ('wealth', 'Wealth & Skills', '💰', 'purple')
ON CONFLICT (id) DO UPDATE SET
  name        = EXCLUDED.name,
  emoji       = EXCLUDED.emoji,
  color_theme = EXCLUDED.color_theme;

-- -----------------------------------------------------------------------------
-- 2. TASKS (Soft deletes ONLY: is_archived = true, archived_at = now())
--    Never run hard DELETE on tasks so historical completions remain intact.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tasks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id  TEXT NOT NULL REFERENCES public.categories(id),
  title        TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  repeat_daily BOOLEAN NOT NULL DEFAULT true,
  created_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_archived  BOOLEAN NOT NULL DEFAULT false,
  archived_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tasks_archive_consistency CHECK (
    (is_archived = false AND archived_at IS NULL)
    OR (is_archived = true AND archived_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS tasks_user_id_idx
  ON public.tasks (user_id);

CREATE INDEX IF NOT EXISTS tasks_user_active_idx
  ON public.tasks (user_id, category_id)
  WHERE is_archived = false;

CREATE INDEX IF NOT EXISTS tasks_category_id_idx
  ON public.tasks (category_id);

-- -----------------------------------------------------------------------------
-- 3. DAILY TASK LOGS (Permanent per-day task history)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_task_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id      UUID NOT NULL REFERENCES public.tasks(id),
  category_id  TEXT NOT NULL REFERENCES public.categories(id),
  log_date     DATE NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('completed', 'missed', 'pending')),
  completed_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_task_logs_unique UNIQUE (user_id, task_id, log_date)
);

CREATE INDEX IF NOT EXISTS daily_task_logs_user_date_idx
  ON public.daily_task_logs (user_id, log_date DESC);

CREATE INDEX IF NOT EXISTS daily_task_logs_task_id_idx
  ON public.daily_task_logs (task_id);

CREATE INDEX IF NOT EXISTS daily_task_logs_category_id_idx
  ON public.daily_task_logs (category_id);

-- -----------------------------------------------------------------------------
-- 4. DAILY SNAPSHOTS (Pre-aggregated daily scores for fast analytics)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_snapshots (
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_date   DATE NOT NULL,
  total_tasks     INT NOT NULL DEFAULT 0 CHECK (total_tasks >= 0),
  completed_tasks INT NOT NULL DEFAULT 0 CHECK (completed_tasks >= 0),
  completion_pct  NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (completion_pct >= 0 AND completion_pct <= 100),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS daily_snapshots_user_date_desc_idx
  ON public.daily_snapshots (user_id, snapshot_date DESC);

-- -----------------------------------------------------------------------------
-- 5. TABLE GRANTS (Works even when Data API auto-exposure is disabled)
--    Notice: DELETE is intentionally NOT granted on tasks/logs/snapshots to
--    reinforce permanent retention and soft-delete-only behavior.
-- -----------------------------------------------------------------------------
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.daily_task_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.daily_snapshots TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
--    - (select auth.uid()) is wrapped in a scalar subquery for query caching
--    - Explicit TO clauses avoid deprecated auth.role()
--    - UPDATE policies specify both USING and WITH CHECK
-- -----------------------------------------------------------------------------
ALTER TABLE public.categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_task_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_snapshots ENABLE ROW LEVEL SECURITY;

-- categories: public read-only
DROP POLICY IF EXISTS "categories_select_public" ON public.categories;
CREATE POLICY "categories_select_public"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

-- tasks: owner read/insert/update (soft-delete via UPDATE is_archived = true)
DROP POLICY IF EXISTS "tasks_select_own" ON public.tasks;
CREATE POLICY "tasks_select_own"
  ON public.tasks FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "tasks_insert_own" ON public.tasks;
CREATE POLICY "tasks_insert_own"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "tasks_update_own" ON public.tasks;
CREATE POLICY "tasks_update_own"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- daily_task_logs: owner read/insert/update
DROP POLICY IF EXISTS "logs_select_own" ON public.daily_task_logs;
CREATE POLICY "logs_select_own"
  ON public.daily_task_logs FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "logs_insert_own" ON public.daily_task_logs;
CREATE POLICY "logs_insert_own"
  ON public.daily_task_logs FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "logs_update_own" ON public.daily_task_logs;
CREATE POLICY "logs_update_own"
  ON public.daily_task_logs FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- daily_snapshots: owner read/insert/update
DROP POLICY IF EXISTS "snapshots_select_own" ON public.daily_snapshots;
CREATE POLICY "snapshots_select_own"
  ON public.daily_snapshots FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "snapshots_insert_own" ON public.daily_snapshots;
CREATE POLICY "snapshots_insert_own"
  ON public.daily_snapshots FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "snapshots_update_own" ON public.daily_snapshots;
CREATE POLICY "snapshots_update_own"
  ON public.daily_snapshots FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
