-- Polimi TOEIC 4-Skills Studio — Supabase Persistence Schema
-- All tables are prefixed with `toeic_` so they safely coexist in an existing
-- Supabase project (e.g. quotapay.me) with ZERO collisions.
-- Run this once in the Supabase Dashboard -> SQL Editor.

CREATE TABLE IF NOT EXISTS public.toeic_kv_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.toeic_exam_attempts (
  id TEXT PRIMARY KEY,
  exam_type TEXT NOT NULL,
  part_key TEXT NOT NULL,
  raw_score DOUBLE PRECISION NOT NULL,
  max_raw_score DOUBLE PRECISION NOT NULL,
  scaled_score INTEGER NOT NULL,
  max_scaled_score INTEGER NOT NULL,
  listening_scaled INTEGER,
  reading_scaled INTEGER,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.toeic_part_accuracy_stats (
  bucket_key TEXT PRIMARY KEY,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  score_sum DOUBLE PRECISION NOT NULL DEFAULT 0,
  max_sum DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.toeic_srs_mistakes (
  dedup_key TEXT PRIMARY KEY,
  source_type TEXT NOT NULL,
  part_label TEXT NOT NULL,
  front_prompt TEXT NOT NULL,
  user_mistake TEXT NOT NULL,
  correct_target TEXT NOT NULL,
  explanation_it TEXT NOT NULL,
  explanation_en TEXT NOT NULL,
  srs_box INTEGER NOT NULL DEFAULT 0,
  ease_factor DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  interval_days DOUBLE PRECISION NOT NULL DEFAULT 0,
  due_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.toeic_session_checkpoints (
  session_key TEXT PRIMARY KEY,
  module_kind TEXT NOT NULL,
  label TEXT NOT NULL,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.toeic_ai_eval_cache (
  sha256_key TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  modality TEXT NOT NULL,
  question_number INTEGER NOT NULL,
  evaluation_json TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.toeic_token_telemetry (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  stage TEXT NOT NULL,
  model_name TEXT NOT NULL,
  thinking_level TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cached_input_tokens INTEGER NOT NULL DEFAULT 0,
  thinking_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  cache_hit INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- =====================================================================
-- CLEANUP (Run only when removing Polimi TOEIC Studio temporarily later):
-- DROP TABLE IF EXISTS public.toeic_token_telemetry;
-- DROP TABLE IF EXISTS public.toeic_ai_eval_cache;
-- DROP TABLE IF EXISTS public.toeic_session_checkpoints;
-- DROP TABLE IF EXISTS public.toeic_srs_mistakes;
-- DROP TABLE IF EXISTS public.toeic_part_accuracy_stats;
-- DROP TABLE IF EXISTS public.toeic_exam_attempts;
-- DROP TABLE IF EXISTS public.toeic_kv_settings;
-- =====================================================================
