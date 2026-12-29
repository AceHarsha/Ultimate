-- =============================================================================
-- ULTIMATE TRACKER — Production Supabase PostgreSQL Schema
-- =============================================================================
-- Features:
--   1. Permanent historical retention (soft deletes only on tasks)
--   2. Composite indexes tuned for dashboard, analytics & background jobs
--   3. Single round-trip RPC: public.get_user_dashboard(p_user_id, p_start_date, p_end_date)
--   4. Strict RLS with (select auth.uid()) = user_id & explicit GRANTs
--
-- Safe to re-run inside Supabase SQL Editor.
-- =============================================================================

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

-- Composite index required for dashboard/category filtering
CREATE INDEX IF NOT EXISTS tasks_user_archived_cat_idx
  ON public.tasks (user_id, is_archived, category_id);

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

-- Composite index required for date-range & task lookups
CREATE INDEX IF NOT EXISTS daily_task_logs_user_date_task_idx
  ON public.daily_task_logs (user_id, log_date, task_id);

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
-- 5. SINGLE ROUND-TRIP DASHBOARD RPC (Eliminates N+1 queries)
--    SECURITY INVOKER so RLS is always enforced on the calling user's JWT.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_user_dashboard(
  p_user_id    UUID,
  p_start_date DATE,
  p_end_date   DATE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := (SELECT auth.uid());
  v_result    JSONB;
BEGIN
  IF v_caller_id IS NULL OR p_user_id IS DISTINCT FROM v_caller_id THEN
    RAISE EXCEPTION 'Forbidden: user mismatch' USING ERRCODE = '42501';
  END IF;

  IF p_start_date > p_end_date THEN
    RAISE EXCEPTION 'Invalid date range: start_date must be <= end_date' USING ERRCODE = '22007';
  END IF;

  SELECT jsonb_build_object(
    'categories', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',          c.id,
          'name',        c.name,
          'emoji',       c.emoji,
          'color_theme', c.color_theme,
          'created_at',  c.created_at
        )
        ORDER BY c.created_at ASC
      )
      FROM public.categories c
    ), '[]'::jsonb),

    'tasks', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',           t.id,
          'user_id',      t.user_id,
          'category_id',  t.category_id,
          'title',        t.title,
          'repeat_daily', t.repeat_daily,
          'created_date', t.created_date,
          'is_archived',  t.is_archived,
          'archived_at',  t.archived_at,
          'created_at',   t.created_at
        )
        ORDER BY t.created_at ASC
      )
      FROM public.tasks t
      WHERE t.user_id = p_user_id
        AND (
          t.is_archived = false
          OR EXISTS (
            SELECT 1
            FROM public.daily_task_logs l
            WHERE l.user_id = p_user_id
              AND l.task_id = t.id
              AND l.log_date BETWEEN p_start_date AND p_end_date
          )
        )
    ), '[]'::jsonb),

    'daily_task_logs', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',           l.id,
          'user_id',      l.user_id,
          'task_id',      l.task_id,
          'category_id',  l.category_id,
          'log_date',     l.log_date,
          'status',       l.status,
          'completed_at', l.completed_at,
          'created_at',   l.created_at
        )
        ORDER BY l.log_date ASC, l.created_at ASC
      )
      FROM public.daily_task_logs l
      WHERE l.user_id = p_user_id
        AND l.log_date BETWEEN p_start_date AND p_end_date
    ), '[]'::jsonb),

    'daily_snapshots', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'user_id',         s.user_id,
          'snapshot_date',   s.snapshot_date,
          'total_tasks',     s.total_tasks,
          'completed_tasks', s.completed_tasks,
          'completion_pct',  s.completion_pct,
          'updated_at',      s.updated_at
        )
        ORDER BY s.snapshot_date DESC
      )
      FROM public.daily_snapshots s
      WHERE s.user_id = p_user_id
        AND s.snapshot_date BETWEEN p_start_date AND p_end_date
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_user_dashboard(UUID, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_dashboard(UUID, DATE, DATE) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. TABLE GRANTS (No DELETE grant — enforces soft-delete-only retention)
-- -----------------------------------------------------------------------------
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.daily_task_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.daily_snapshots TO authenticated;

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- -----------------------------------------------------------------------------
ALTER TABLE public.categories      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_task_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_select_public" ON public.categories;
CREATE POLICY "categories_select_public"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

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

NOTIFY pgrst, 'reload schema';
