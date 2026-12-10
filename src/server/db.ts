import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AppSettings,
  LRStimulusGroup,
  SpeakingTaskSpec,
  WritingTaskSpec,
  TengQuestion,
  MultiAgentEvaluation,
  SrsMistakeCard,
  WritingQ8Ideas,
} from '../shared/types';
import {
  SEED_LR_GROUPS,
  SEED_SPEAKING_TASKS,
  SEED_WRITING_TASKS,
  SEED_TENG_QUESTIONS,
} from './seedBank';
import { getSpeakingTasksForTest, getSpeakingPracticeTasks } from './banks/speakingPacks';
import { getWritingTasksForTest, getWritingPracticeTasks } from './banks/writingPacks';
import { getTengQuestionsForTest } from './banks/tengPacks';
import {
  hydrateSqliteFromSupabase,
  isSupabaseEnabled,
  syncClearAllProgressTables,
  syncDelete,
  syncUpsert,
} from './supabaseSync';

export { isSupabaseEnabled };

export async function hydrateFromSupabase() {
  return hydrateSqliteFromSupabase(db);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORAGE_DIR = path.resolve(__dirname, '..', '..', 'storage');
export const RECORDINGS_DIR = path.join(STORAGE_DIR, 'recordings');
export const TTS_DIR = path.join(STORAGE_DIR, 'tts');
const DB_PATH = path.join(STORAGE_DIR, 'polimi_toeic.db');

for (const dir of [STORAGE_DIR, RECORDINGS_DIR, TTS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const DEFAULT_SETTINGS_INTERNAL = {
  geminiApiKey: '',
  examinerModel: 'gemini-3.5-flash-lite',
  examinerThinking: 'low',
  auditorModel: 'gemini-4-hydrogen',
  auditorHighThinking: 'medium',
  auditorLowThinking: 'low',
  ultraBudgetMode: false,
  ultraBudgetModel: 'gemini-3.8-flash',
  ultraBudgetThinking: 'low',
  coachModel: 'gemini-3.5-flash-lite',
  coachThinking: 'minimal',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  generatorModel: 'gemini-3.5-flash-lite',
  polimiPreset: 'magistrale',
  customLrTarget: 785,
  customSwTarget: 310,
  theme: 'system',
  examDeadline: '2026-12-11',
} as const;

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lr_groups (
      id TEXT PRIMARY KEY,
      part INTEGER NOT NULL,
      section TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS speaking_tasks (
      id TEXT PRIMARY KEY,
      pack_id TEXT NOT NULL,
      question_number INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS writing_tasks (
      id TEXT PRIMARY KEY,
      pack_id TEXT NOT NULL,
      question_number INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teng_questions (
      id TEXT PRIMARY KEY,
      question_number INTEGER NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id TEXT PRIMARY KEY,
      exam_type TEXT NOT NULL, -- 'lr_drill' | 'lr_mock' | 'speaking' | 'writing' | 'teng'
      part_key TEXT NOT NULL,  -- e.g. 'LR_P5', 'LR_FULL', 'SPK_Q11', 'WRT_Q8', 'TENG'
      raw_score REAL NOT NULL,
      max_raw_score REAL NOT NULL,
      scaled_score INTEGER NOT NULL,
      max_scaled_score INTEGER NOT NULL,
      listening_scaled INTEGER,
      reading_scaled INTEGER,
      metadata_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS part_accuracy_stats (
      bucket_key TEXT PRIMARY KEY, -- 'LR_P1'..'LR_P7', 'SPK_Q1'..'SPK_Q11', 'WRT_Q1'..'WRT_Q8', 'TENG'
      attempts_count INTEGER NOT NULL DEFAULT 0,
      score_sum REAL NOT NULL DEFAULT 0,
      max_sum REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_eval_cache (
      sha256_key TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      modality TEXT NOT NULL,
      question_number INTEGER NOT NULL,
      evaluation_json TEXT NOT NULL,
      hit_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tts_cache (
      sha256_key TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      model_name TEXT NOT NULL,
      accent TEXT NOT NULL,
      byte_size INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS writing_ideas_cache (
      task_id TEXT PRIMARY KEY,
      ideas_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS token_telemetry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      remote_id TEXT,
      purpose TEXT NOT NULL,
      stage TEXT NOT NULL,
      model_name TEXT NOT NULL,
      thinking_level TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      cached_input_tokens INTEGER NOT NULL DEFAULT 0,
      thinking_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      cache_hit INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS srs_mistakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dedup_key TEXT UNIQUE NOT NULL,
      source_type TEXT NOT NULL,
      part_label TEXT NOT NULL,
      front_prompt TEXT NOT NULL,
      user_mistake TEXT NOT NULL,
      correct_target TEXT NOT NULL,
      explanation_it TEXT NOT NULL,
      explanation_en TEXT NOT NULL,
      srs_box INTEGER NOT NULL DEFAULT 0,
      ease_factor REAL NOT NULL DEFAULT 2.5,
      interval_days REAL NOT NULL DEFAULT 0,
      due_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS session_checkpoints (
      session_key TEXT PRIMARY KEY,
      module_kind TEXT NOT NULL,
      label TEXT NOT NULL,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe migration for existing local SQLite databases missing remote_id on token_telemetry
  const telCols = db.prepare('PRAGMA table_info(token_telemetry)').all() as Array<{ name: string }>;
  if (!telCols.some((c) => c.name === 'remote_id')) {
    db.exec('ALTER TABLE token_telemetry ADD COLUMN remote_id TEXT;');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_token_telemetry_remote_id ON token_telemetry(remote_id);');

  // Initialize default settings if missing
  const upsertSetting = db.prepare(`
    INSERT OR IGNORE INTO kv_settings (key, value_json) VALUES (?, ?)
  `);
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS_INTERNAL)) {
    upsertSetting.run(k, JSON.stringify(v));
  }

  seedStarterContent();
}

function seedStarterContent(): void {
  // Always keep starter seed items synced with latest curated bank (preserving user AI-generated items)
  db.exec('BEGIN');
  try {
    const insLr = db.prepare(
      'INSERT OR REPLACE INTO lr_groups (id, part, section, pack_id, payload_json) VALUES (?, ?, ?, ?, ?)'
    );
    for (const g of SEED_LR_GROUPS) {
      insLr.run(g.id, g.part, g.section, g.packId, JSON.stringify(g));
    }

    const insSpk = db.prepare(
      'INSERT OR REPLACE INTO speaking_tasks (id, pack_id, question_number, payload_json) VALUES (?, ?, ?, ?)'
    );
    for (const t of SEED_SPEAKING_TASKS) {
      insSpk.run(t.id, t.packId, t.questionNumber, JSON.stringify(t));
    }

    const insWrt = db.prepare(
      'INSERT OR REPLACE INTO writing_tasks (id, pack_id, question_number, payload_json) VALUES (?, ?, ?, ?)'
    );
    for (const t of SEED_WRITING_TASKS) {
      insWrt.run(t.id, t.packId, t.questionNumber, JSON.stringify(t));
    }

    const insTeng = db.prepare(
      'INSERT OR REPLACE INTO teng_questions (id, question_number, payload_json) VALUES (?, ?, ?)'
    );
    for (const q of SEED_TENG_QUESTIONS) {
      insTeng.run(q.id, q.questionNumber, JSON.stringify(q));
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function readRawSetting<T>(key: string, fallback: T): T {
  const row = db.prepare('SELECT value_json FROM kv_settings WHERE key = ?').get(key) as
    | { value_json: string }
    | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export function getServerGeminiApiKey(): string {
  const fromDb = readRawSetting<string>('geminiApiKey', '').trim();
  if (fromDb) return fromDb;
  return (process.env.GEMINI_API_KEY || '').trim();
}

export function getPublicSettings(): AppSettings {
  const rawKey = getServerGeminiApiKey();
  const masked =
    rawKey.length > 8 ? `${rawKey.slice(0, 4)}••••••••${rawKey.slice(-4)}` : rawKey ? '••••••••' : '';

  return {
    hasApiKey: Boolean(rawKey),
    maskedApiKey: masked,
    examinerModel: readRawSetting('examinerModel', DEFAULT_SETTINGS_INTERNAL.examinerModel),
    examinerThinking: readRawSetting('examinerThinking', DEFAULT_SETTINGS_INTERNAL.examinerThinking),
    auditorModel: readRawSetting('auditorModel', DEFAULT_SETTINGS_INTERNAL.auditorModel),
    auditorHighThinking: readRawSetting('auditorHighThinking', DEFAULT_SETTINGS_INTERNAL.auditorHighThinking),
    auditorLowThinking: readRawSetting('auditorLowThinking', DEFAULT_SETTINGS_INTERNAL.auditorLowThinking),
    ultraBudgetMode: readRawSetting('ultraBudgetMode', DEFAULT_SETTINGS_INTERNAL.ultraBudgetMode),
    ultraBudgetModel: readRawSetting('ultraBudgetModel', DEFAULT_SETTINGS_INTERNAL.ultraBudgetModel),
    ultraBudgetThinking: readRawSetting('ultraBudgetThinking', DEFAULT_SETTINGS_INTERNAL.ultraBudgetThinking),
    coachModel: readRawSetting('coachModel', DEFAULT_SETTINGS_INTERNAL.coachModel),
    coachThinking: readRawSetting('coachThinking', DEFAULT_SETTINGS_INTERNAL.coachThinking),
    ttsModel: readRawSetting('ttsModel', DEFAULT_SETTINGS_INTERNAL.ttsModel),
    generatorModel: readRawSetting('generatorModel', DEFAULT_SETTINGS_INTERNAL.generatorModel),
    polimiPreset: readRawSetting('polimiPreset', DEFAULT_SETTINGS_INTERNAL.polimiPreset),
    customLrTarget: readRawSetting('customLrTarget', DEFAULT_SETTINGS_INTERNAL.customLrTarget),
    customSwTarget: readRawSetting('customSwTarget', DEFAULT_SETTINGS_INTERNAL.customSwTarget),
    theme: readRawSetting('theme', DEFAULT_SETTINGS_INTERNAL.theme),
    examDeadline: readRawSetting('examDeadline', DEFAULT_SETTINGS_INTERNAL.examDeadline),
  };
}

export function updateSettings(patch: Record<string, unknown>): AppSettings {
  const allowedKeys = Object.keys(DEFAULT_SETTINGS_INTERNAL);
  const stmt = db.prepare(`
    INSERT INTO kv_settings (key, value_json)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
  `);

  db.exec('BEGIN');
  const syncedRows: Array<Record<string, unknown>> = [];
  try {
    for (const [k, v] of Object.entries(patch)) {
      if (allowedKeys.includes(k) && v !== undefined) {
        const jsonVal = JSON.stringify(v);
        stmt.run(k, jsonVal);
        if (k !== 'geminiApiKey') {
          syncedRows.push({ key: k, value_json: jsonVal, updated_at: new Date().toISOString() });
        }
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  if (syncedRows.length > 0) {
    syncUpsert('toeic_kv_settings', syncedRows, 'key');
  }
  return getPublicSettings();
}

export function listLrGroups(part?: number): LRStimulusGroup[] {
  const rows = part
    ? (db.prepare('SELECT payload_json FROM lr_groups WHERE part = ? ORDER BY created_at ASC').all(part) as Array<{ payload_json: string }>)
    : (db.prepare('SELECT payload_json FROM lr_groups ORDER BY part ASC, created_at ASC').all() as Array<{ payload_json: string }>);
  return rows.map((r) => JSON.parse(r.payload_json) as LRStimulusGroup);
}

export function saveGeneratedLrGroup(group: LRStimulusGroup): void {
  db.prepare(
    'INSERT OR REPLACE INTO lr_groups (id, part, section, pack_id, payload_json) VALUES (?, ?, ?, ?, ?)'
  ).run(group.id, group.part, group.section, group.packId, JSON.stringify(group));
}

export function listSpeakingTasks(testNumber?: number, mode?: string): SpeakingTaskSpec[] {
  if (mode === 'practice') return getSpeakingPracticeTasks();
  return getSpeakingTasksForTest(testNumber || 1, mode);
}

export function findSpeakingTaskById(taskId: string): SpeakingTaskSpec | undefined {
  if (!taskId) return undefined;
  const fromPractice = getSpeakingPracticeTasks().find((t) => t.id === taskId);
  if (fromPractice) return fromPractice;

  for (let n = 1; n <= 10; n++) {
    const fromMock = getSpeakingTasksForTest(n, 'mock').find((t) => t.id === taskId);
    if (fromMock) return fromMock;
    const fromMini = getSpeakingTasksForTest(n, 'mini').find((t) => t.id === taskId);
    if (fromMini) return fromMini;
  }

  const row = db
    .prepare('SELECT payload_json FROM speaking_tasks WHERE id = ?')
    .get(taskId) as { payload_json: string } | undefined;
  return row ? (JSON.parse(row.payload_json) as SpeakingTaskSpec) : undefined;
}

export function saveGeneratedSpeakingTask(task: SpeakingTaskSpec): void {
  db.prepare(
    'INSERT OR REPLACE INTO speaking_tasks (id, pack_id, question_number, payload_json) VALUES (?, ?, ?, ?)'
  ).run(task.id, task.packId, task.questionNumber, JSON.stringify(task));
}

export function listWritingTasks(testNumber?: number, mode?: string): WritingTaskSpec[] {
  if (mode === 'practice') return getWritingPracticeTasks();
  return getWritingTasksForTest(testNumber || 1, mode);
}

export function findWritingTaskById(taskId: string): WritingTaskSpec | undefined {
  if (!taskId) return undefined;
  const fromPractice = getWritingPracticeTasks().find((t) => t.id === taskId);
  if (fromPractice) return fromPractice;

  for (let n = 1; n <= 10; n++) {
    const fromMock = getWritingTasksForTest(n, 'mock').find((t) => t.id === taskId);
    if (fromMock) return fromMock;
    const fromMini = getWritingTasksForTest(n, 'mini').find((t) => t.id === taskId);
    if (fromMini) return fromMini;
  }

  const row = db
    .prepare('SELECT payload_json FROM writing_tasks WHERE id = ?')
    .get(taskId) as { payload_json: string } | undefined;
  return row ? (JSON.parse(row.payload_json) as WritingTaskSpec) : undefined;
}

export function saveGeneratedWritingTask(task: WritingTaskSpec): void {
  db.prepare(
    'INSERT OR REPLACE INTO writing_tasks (id, pack_id, question_number, payload_json) VALUES (?, ?, ?, ?)'
  ).run(task.id, task.packId, task.questionNumber, JSON.stringify(task));
}

export function listTengQuestions(testNumber?: number): TengQuestion[] {
  return getTengQuestionsForTest(testNumber || 1);
}

export interface TestAttemptSummary {
  partKey: string;
  attemptsCount: number;
  bestScore: number;
  maxScore: number;
  lastScore: number;
  lastTakenAt: string;
  listeningScaled?: number | null;
  readingScaled?: number | null;
  lrScore?: number | null;
  speakingScore?: number | null;
  writingScore?: number | null;
  tengScore?: number | null;
  passed?: boolean;
}

export function getTestAttemptSummaries(): Record<string, TestAttemptSummary> {
  const rows = db
    .prepare(`
      SELECT
        part_key,
        COUNT(*) AS attempts_count,
        MAX(scaled_score) AS best_scaled,
        MAX(raw_score) AS best_raw,
        MAX(max_scaled_score) AS max_scaled,
        MAX(max_raw_score) AS max_raw,
        MAX(created_at) AS last_taken_at
      FROM exam_attempts
      GROUP BY part_key
    `)
    .all() as Array<Record<string, unknown>>;

  const summaries: Record<string, TestAttemptSummary> = {};
  for (const r of rows) {
    const key = String(r.part_key);
    const latest = db
      .prepare(
        'SELECT scaled_score, raw_score, listening_scaled, reading_scaled, metadata_json FROM exam_attempts WHERE part_key = ? ORDER BY created_at DESC LIMIT 1'
      )
      .get(key) as Record<string, unknown> | undefined;

    const isTeng = key.startsWith('TENG');
    const isComplete = key.startsWith('FULL_COMPLETE') || key.startsWith('FULL_MINI30');
    const isSw = key.startsWith('SPK_') || key.startsWith('WRT_');
    const isSingleLrHalf = key.startsWith('LR_LISTEN_') || key.startsWith('LR_READ_');
    const bestScore = isTeng ? Number(r.best_raw || 0) : Number(r.best_scaled || 0);
    const maxScore = isTeng
      ? Number(r.max_raw || 30)
      : isComplete
      ? Number(r.max_scaled || 1390)
      : isSw
      ? 200
      : Number(r.max_scaled || 990);
    const lastScore = isTeng
      ? Number(latest?.raw_score ?? 0)
      : Number(latest?.scaled_score ?? 0);

    let meta: Record<string, unknown> = {};
    if (typeof latest?.metadata_json === 'string' && latest.metadata_json) {
      try {
        meta = JSON.parse(latest.metadata_json) as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }

    summaries[key] = {
      partKey: key,
      attemptsCount: Number(r.attempts_count || 0),
      bestScore,
      maxScore,
      lastScore,
      lastTakenAt: String(r.last_taken_at || ''),
      listeningScaled: latest?.listening_scaled != null ? Number(latest.listening_scaled) : null,
      readingScaled: latest?.reading_scaled != null ? Number(latest.reading_scaled) : null,
      lrScore: meta.lrScore !== undefined ? Number(meta.lrScore) : null,
      speakingScore: meta.speakingScore !== undefined ? Number(meta.speakingScore) : null,
      writingScore: meta.writingScore !== undefined ? Number(meta.writingScore) : null,
      tengScore: meta.tengScore !== undefined ? Number(meta.tengScore) : null,
      passed: isTeng
        ? bestScore >= 24
        : isComplete
        ? bestScore >= 1095
        : isSw
        ? bestScore >= 150
        : isSingleLrHalf
        ? bestScore >= 395
        : bestScore >= 785,
    };
  }
  return summaries;
}

export function getTestSummary(partKey: string): TestAttemptSummary | null {
  const summaries = getTestAttemptSummaries();
  return summaries[partKey] || null;
}

export function recordPartAccuracy(bucketKey: string, score: number, maxScore: number): void {
  db.prepare(`
    INSERT INTO part_accuracy_stats (bucket_key, attempts_count, score_sum, max_sum, updated_at)
    VALUES (?, 1, ?, ?, datetime('now'))
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts_count = attempts_count + 1,
      score_sum = score_sum + excluded.score_sum,
      max_sum = max_sum + excluded.max_sum,
      updated_at = datetime('now')
  `).run(bucketKey, score, maxScore);

  const row = db
    .prepare('SELECT * FROM part_accuracy_stats WHERE bucket_key = ?')
    .get(bucketKey) as Record<string, unknown> | undefined;
  if (row) {
    syncUpsert('toeic_part_accuracy_stats', row, 'bucket_key');
  }
}

export function recordExamAttempt(params: {
  id: string;
  examType: string;
  partKey: string;
  rawScore: number;
  maxRawScore: number;
  scaledScore: number;
  maxScaledScore: number;
  listeningScaled?: number | null;
  readingScaled?: number | null;
  metadata?: unknown;
}): void {
  const createdAt = new Date().toISOString();
  const metaJson = params.metadata ? JSON.stringify(params.metadata) : null;
  db.prepare(`
    INSERT INTO exam_attempts
      (id, exam_type, part_key, raw_score, max_raw_score, scaled_score, max_scaled_score, listening_scaled, reading_scaled, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.id,
    params.examType,
    params.partKey,
    params.rawScore,
    params.maxRawScore,
    params.scaledScore,
    params.maxScaledScore,
    params.listeningScaled ?? null,
    params.readingScaled ?? null,
    metaJson,
    createdAt
  );
  syncUpsert(
    'toeic_exam_attempts',
    {
      id: params.id,
      exam_type: params.examType,
      part_key: params.partKey,
      raw_score: params.rawScore,
      max_raw_score: params.maxRawScore,
      scaled_score: params.scaledScore,
      max_scaled_score: params.maxScaledScore,
      listening_scaled: params.listeningScaled ?? null,
      reading_scaled: params.readingScaled ?? null,
      metadata_json: metaJson,
      created_at: createdAt,
    },
    'id'
  );
}

export function upsertSrsMistake(params: {
  dedupKey: string;
  sourceType: 'lr_question' | 'l1_trap';
  partLabel: string;
  frontPrompt: string;
  userMistake: string;
  correctTarget: string;
  explanationIt: string;
  explanationEn: string;
}): void {
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO srs_mistakes
      (dedup_key, source_type, part_label, front_prompt, user_mistake, correct_target, explanation_it, explanation_en, srs_box, interval_days, due_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
    ON CONFLICT(dedup_key) DO UPDATE SET
      user_mistake = excluded.user_mistake,
      srs_box = 0,
      interval_days = 0,
      due_at = excluded.due_at
  `).run(
    params.dedupKey,
    params.sourceType,
    params.partLabel,
    params.frontPrompt,
    params.userMistake,
    params.correctTarget,
    params.explanationIt,
    params.explanationEn,
    nowIso,
    nowIso
  );
  syncUpsert(
    'toeic_srs_mistakes',
    {
      dedup_key: params.dedupKey,
      source_type: params.sourceType,
      part_label: params.partLabel,
      front_prompt: params.frontPrompt,
      user_mistake: params.userMistake,
      correct_target: params.correctTarget,
      explanation_it: params.explanationIt,
      explanation_en: params.explanationEn,
      srs_box: 0,
      ease_factor: 2.5,
      interval_days: 0,
      due_at: nowIso,
      created_at: nowIso,
    },
    'dedup_key'
  );
}

export function listSrsMistakes(): SrsMistakeCard[] {
  const rows = db
    .prepare('SELECT * FROM srs_mistakes ORDER BY datetime(due_at) ASC, id DESC')
    .all() as Array<Record<string, unknown>>;
  const now = Date.now();
  return rows.map((r) => {
    const dueStr = String(r.due_at || '');
    const dueMs = Date.parse(dueStr.includes('T') ? dueStr : dueStr.replace(' ', 'T') + 'Z');
    return {
      id: Number(r.id),
      sourceType: r.source_type as 'lr_question' | 'l1_trap',
      partLabel: String(r.part_label),
      frontPrompt: String(r.front_prompt),
      userMistake: String(r.user_mistake),
      correctTarget: String(r.correct_target),
      explanationIt: String(r.explanation_it),
      explanationEn: String(r.explanation_en),
      srsBox: Number(r.srs_box || 0),
      intervalDays: Number(r.interval_days || 0),
      dueAt: dueStr,
      isDue: Number.isNaN(dueMs) || dueMs <= now,
    };
  });
}

export function reviewSrsMistake(cardId: number, rating: 'again' | 'hard' | 'good' | 'easy'): void {
  const row = db.prepare('SELECT * FROM srs_mistakes WHERE id = ?').get(cardId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return;

  let box = Number(row.srs_box || 0);
  let ease = Number(row.ease_factor || 2.5);
  let interval = Number(row.interval_days || 0);

  if (rating === 'again') {
    box = 0;
    interval = 0.01; // ~15 minutes
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === 'hard') {
    box = Math.max(1, box);
    interval = Math.max(0.5, interval * 1.2);
    ease = Math.max(1.3, ease - 0.1);
  } else if (rating === 'good') {
    box = Math.min(6, box + 1);
    interval = box === 1 ? 1 : box === 2 ? 3 : Math.round(interval * ease * 10) / 10;
  } else {
    box = Math.min(6, box + 2);
    ease = Math.min(3.0, ease + 0.15);
    interval = box <= 2 ? 4 : Math.round(interval * ease * 1.35 * 10) / 10;
  }

  const nextDue = new Date(Date.now() + interval * 86_400_000).toISOString();
  db.prepare(`
    UPDATE srs_mistakes
    SET srs_box = ?, ease_factor = ?, interval_days = ?, due_at = ?
    WHERE id = ?
  `).run(box, ease, interval, nextDue, cardId);
  syncUpsert(
    'toeic_srs_mistakes',
    {
      dedup_key: String(row.dedup_key),
      source_type: String(row.source_type),
      part_label: String(row.part_label),
      front_prompt: String(row.front_prompt),
      user_mistake: String(row.user_mistake),
      correct_target: String(row.correct_target),
      explanation_it: String(row.explanation_it),
      explanation_en: String(row.explanation_en),
      srs_box: box,
      ease_factor: ease,
      interval_days: interval,
      due_at: nextDue,
      created_at: String(row.created_at || new Date().toISOString()),
    },
    'dedup_key'
  );
}

export function getCachedEvaluation(sha256Key: string): MultiAgentEvaluation | null {
  const row = db
    .prepare('SELECT evaluation_json FROM ai_eval_cache WHERE sha256_key = ?')
    .get(sha256Key) as { evaluation_json: string } | undefined;
  if (!row) return null;

  db.prepare('UPDATE ai_eval_cache SET hit_count = hit_count + 1 WHERE sha256_key = ?').run(
    sha256Key
  );
  logTokenTelemetry({
    purpose: 'sw_evaluation_dedup_hit',
    stage: 'sha256_cache',
    modelName: 'sqlite-cache',
    thinkingLevel: 'minimal',
    inputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    cacheHit: 1,
  });

  const parsed = JSON.parse(row.evaluation_json) as MultiAgentEvaluation;
  return { ...parsed, fromCache: true, totalCostUsd: 0 };
}

export function saveCachedEvaluation(evaluation: MultiAgentEvaluation): void {
  const evalJson = JSON.stringify(evaluation);
  const createdAt = evaluation.createdAt || new Date().toISOString();
  db.prepare(`
    INSERT OR REPLACE INTO ai_eval_cache (sha256_key, task_id, modality, question_number, evaluation_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    evaluation.sha256Key,
    evaluation.taskId,
    evaluation.modality,
    evaluation.questionNumber,
    evalJson,
    createdAt
  );
  syncUpsert(
    'toeic_ai_eval_cache',
    {
      sha256_key: evaluation.sha256Key,
      task_id: evaluation.taskId,
      modality: evaluation.modality,
      question_number: evaluation.questionNumber,
      evaluation_json: evalJson,
      hit_count: 1,
      created_at: createdAt,
    },
    'sha256_key'
  );
}

export function getCachedWritingIdeas(taskId: string): WritingQ8Ideas | null {
  const row = db
    .prepare('SELECT ideas_json FROM writing_ideas_cache WHERE task_id = ?')
    .get(taskId) as { ideas_json: string } | undefined;

  const fallbackRow = !row
    ? (db
        .prepare('SELECT evaluation_json FROM ai_eval_cache WHERE sha256_key = ?')
        .get(`q8_ideas:${taskId}`) as { evaluation_json: string } | undefined)
    : undefined;

  const rawJson = row?.ideas_json || fallbackRow?.evaluation_json;
  if (!rawJson) return null;

  logTokenTelemetry({
    purpose: 'writing_q8_ideas_cache_hit',
    stage: 'ideas_cache',
    modelName: 'sqlite-cache',
    thinkingLevel: 'minimal',
    inputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    cacheHit: 1,
  });

  const parsed = JSON.parse(rawJson) as WritingQ8Ideas;
  return { ...parsed, taskId, fromCache: true };
}

export function saveCachedWritingIdeas(ideas: WritingQ8Ideas): void {
  const payload = JSON.stringify({ ...ideas, fromCache: false });
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT OR REPLACE INTO writing_ideas_cache (task_id, ideas_json, created_at)
    VALUES (?, ?, ?)
  `).run(ideas.taskId, payload, createdAt);

  syncUpsert(
    'toeic_ai_eval_cache',
    {
      sha256_key: `q8_ideas:${ideas.taskId}`,
      task_id: ideas.taskId,
      modality: 'q8_ideas',
      question_number: 8,
      evaluation_json: payload,
      hit_count: 1,
      created_at: createdAt,
    },
    'sha256_key'
  );
}

export function logTokenTelemetry(entry: {
  purpose: string;
  stage: string;
  modelName: string;
  thinkingLevel: string;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  costUsd: number;
  cacheHit?: number;
}): void {
  const createdAt = new Date().toISOString();
  const remoteId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  db.prepare(`
    INSERT INTO token_telemetry
      (remote_id, purpose, stage, model_name, thinking_level, input_tokens, cached_input_tokens, thinking_tokens, output_tokens, cost_usd, cache_hit, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    remoteId,
    entry.purpose,
    entry.stage,
    entry.modelName,
    entry.thinkingLevel,
    entry.inputTokens,
    entry.cachedInputTokens,
    entry.thinkingTokens,
    entry.outputTokens,
    entry.costUsd,
    entry.cacheHit ?? 0,
    createdAt
  );
  syncUpsert(
    'toeic_token_telemetry',
    {
      id: remoteId,
      purpose: entry.purpose,
      stage: entry.stage,
      model_name: entry.modelName,
      thinking_level: entry.thinkingLevel,
      input_tokens: entry.inputTokens,
      cached_input_tokens: entry.cachedInputTokens,
      thinking_tokens: entry.thinkingTokens,
      output_tokens: entry.outputTokens,
      cost_usd: entry.costUsd,
      cache_hit: entry.cacheHit ?? 0,
      created_at: createdAt,
    },
    'id'
  );
}

export function getDashboardAndTelemetry() {
  const recentAttempts = db
    .prepare('SELECT * FROM exam_attempts ORDER BY created_at DESC, id DESC LIMIT 25')
    .all() as Array<Record<string, unknown>>;

  // Rolling scores for Polimi Goal Rings
  const lrRows = db
    .prepare(
      "SELECT scaled_score, listening_scaled, reading_scaled FROM exam_attempts WHERE exam_type IN ('lr_mock', 'lr_drill') ORDER BY created_at DESC LIMIT 5"
    )
    .all() as Array<{
    scaled_score: number;
    listening_scaled: number | null;
    reading_scaled: number | null;
  }>;

  const spkRows = db
    .prepare(
      "SELECT scaled_score FROM exam_attempts WHERE exam_type = 'speaking' ORDER BY created_at DESC LIMIT 5"
    )
    .all() as Array<{ scaled_score: number }>;

  const wrtRows = db
    .prepare(
      "SELECT scaled_score FROM exam_attempts WHERE exam_type = 'writing' ORDER BY created_at DESC LIMIT 5"
    )
    .all() as Array<{ scaled_score: number }>;

  const tengRows = db
    .prepare(
      "SELECT raw_score FROM exam_attempts WHERE exam_type = 'teng' ORDER BY created_at DESC LIMIT 3"
    )
    .all() as Array<{ raw_score: number }>;

  const avg = (arr: number[]) =>
    arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  const rollingListening = avg(
    lrRows.filter((r) => r.listening_scaled != null).map((r) => Number(r.listening_scaled))
  );
  const rollingReading = avg(
    lrRows.filter((r) => r.reading_scaled != null).map((r) => Number(r.reading_scaled))
  );
  const rollingLrTotal =
    rollingListening && rollingReading
      ? rollingListening + rollingReading
      : avg(lrRows.map((r) => r.scaled_score));

  const rollingSpeaking = avg(spkRows.map((r) => r.scaled_score));
  const rollingWriting = avg(wrtRows.map((r) => r.scaled_score));
  const rollingSwTotal = rollingSpeaking + rollingWriting;
  const bestTeng = tengRows.length ? Math.max(...tengRows.map((r) => r.raw_score)) : 0;

  const radarStats = db
    .prepare('SELECT * FROM part_accuracy_stats ORDER BY bucket_key ASC')
    .all() as Array<{
    bucket_key: string;
    attempts_count: number;
    score_sum: number;
    max_sum: number;
  }>;

  // Cost & Cache Telemetry
  const spendAgg = db
    .prepare(`
      SELECT
        COUNT(*) AS total_events,
        SUM(CASE WHEN cache_hit = 1 THEN 1 ELSE 0 END) AS dedup_hits,
        COALESCE(SUM(input_tokens), 0) AS input_tokens,
        COALESCE(SUM(cached_input_tokens), 0) AS cached_input_tokens,
        COALESCE(SUM(thinking_tokens), 0) AS thinking_tokens,
        COALESCE(SUM(output_tokens), 0) AS output_tokens,
        COALESCE(SUM(cost_usd), 0) AS total_cost_usd
      FROM token_telemetry
    `)
    .get() as Record<string, number>;

  const monthAgg = db
    .prepare(`
      SELECT COALESCE(SUM(cost_usd), 0) AS month_cost_usd,
             COUNT(DISTINCT CASE WHEN stage = 'stage1_examiner' THEN id END) AS graded_submissions
      FROM token_telemetry
      WHERE datetime(created_at) >= datetime('now', '-30 days')
    `)
    .get() as { month_cost_usd: number; graded_submissions: number };

  const totalInput = Number(spendAgg.input_tokens || 0);
  const cachedInput = Number(spendAgg.cached_input_tokens || 0);
  const implicitCacheRatePct =
    totalInput > 0 ? Math.round((cachedInput / totalInput) * 1000) / 10 : 0;

  const gradedSubs = Math.max(1, Number(monthAgg.graded_submissions || 0));
  const avgCostPerSubmission =
    Number(monthAgg.graded_submissions || 0) > 0
      ? Number((Number(monthAgg.month_cost_usd || 0) / gradedSubs).toFixed(5))
      : 0;

  const recentTelemetry = db
    .prepare('SELECT * FROM token_telemetry ORDER BY id DESC LIMIT 20')
    .all();

  const recentEvaluations = (
    db
      .prepare(
        "SELECT evaluation_json FROM ai_eval_cache WHERE modality IN ('speaking', 'writing') ORDER BY created_at DESC LIMIT 10"
      )
      .all() as Array<{ evaluation_json: string }>
  ).map((r) => JSON.parse(r.evaluation_json) as MultiAgentEvaluation);

  return {
    rollingScores: {
      lrTotal: rollingLrTotal,
      listening: rollingListening,
      reading: rollingReading,
      swTotal: rollingSwTotal,
      speaking: rollingSpeaking,
      writing: rollingWriting,
      bestTeng,
      totalAttempts: recentAttempts.length,
    },
    radar: radarStats.map((r) => ({
      bucketKey: r.bucket_key,
      attemptsCount: r.attempts_count,
      accuracyPct: r.max_sum > 0 ? Math.round((r.score_sum / r.max_sum) * 100) : 0,
    })),
    costTracker: {
      totalCostUsd: Number(Number(spendAgg.total_cost_usd || 0).toFixed(5)),
      runningMonthlyUsd: Number(Number(monthAgg.month_cost_usd || 0).toFixed(5)),
      avgCostPerGradedTaskUsd: avgCostPerSubmission,
      implicitCacheHitRatePct: implicitCacheRatePct,
      dedupSavesCount: Number(spendAgg.dedup_hits || 0),
      inputTokens: totalInput,
      cachedInputTokens: cachedInput,
      thinkingTokens: Number(spendAgg.thinking_tokens || 0),
      outputTokens: Number(spendAgg.output_tokens || 0),
      recentTelemetry,
    },
    recentAttempts,
    recentEvaluations,
  };
}

export interface SessionCheckpointMeta {
  sessionKey: string;
  moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
  label: string;
  routeMeta: Record<string, unknown>;
  updatedAt: string;
}

export function upsertSessionCheckpoint(params: {
  sessionKey: string;
  moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
  label: string;
  state: Record<string, unknown>;
}): void {
  const updatedAt = new Date().toISOString();
  const stateJson = JSON.stringify(params.state);
  db.prepare(`
    INSERT INTO session_checkpoints (session_key, module_kind, label, state_json, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(session_key) DO UPDATE SET
      module_kind = excluded.module_kind,
      label = excluded.label,
      state_json = excluded.state_json,
      updated_at = excluded.updated_at
  `).run(params.sessionKey, params.moduleKind, params.label, stateJson, updatedAt);
  syncUpsert(
    'toeic_session_checkpoints',
    {
      session_key: params.sessionKey,
      module_kind: params.moduleKind,
      label: params.label,
      state_json: stateJson,
      updated_at: updatedAt,
    },
    'session_key'
  );
}

export function getSessionCheckpoint(sessionKey: string): {
  sessionKey: string;
  moduleKind: string;
  label: string;
  state: Record<string, unknown>;
  updatedAt: string;
} | null {
  const row = db
    .prepare('SELECT * FROM session_checkpoints WHERE session_key = ?')
    .get(sessionKey) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    sessionKey: String(row.session_key),
    moduleKind: String(row.module_kind),
    label: String(row.label),
    state: JSON.parse(String(row.state_json || '{}')),
    updatedAt: String(row.updated_at),
  };
}

export function listActiveCheckpoints(): SessionCheckpointMeta[] {
  const rows = db
    .prepare('SELECT * FROM session_checkpoints ORDER BY datetime(updated_at) DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => {
    const parsed = JSON.parse(String(r.state_json || '{}'));
    return {
      sessionKey: String(r.session_key),
      moduleKind: r.module_kind as SessionCheckpointMeta['moduleKind'],
      label: String(r.label),
      routeMeta: (parsed.routeMeta as Record<string, unknown>) || {},
      updatedAt: String(r.updated_at),
    };
  });
}

export function deleteSessionCheckpoint(sessionKey: string): void {
  db.prepare('DELETE FROM session_checkpoints WHERE session_key = ?').run(sessionKey);
  syncDelete('toeic_session_checkpoints', `session_key=eq.${encodeURIComponent(sessionKey)}`);
}




// Full progress reset: wipes attempts, scores, SRS notebook, saved sessions, graded evaluations and recordings.
// Keeps API key, model settings, TTS audio cache, and token/cost telemetry.
export function resetAllProgress(): { backupPath: string } {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(STORAGE_DIR, `polimi_toeic.backup-${stamp}.db`);
  fs.copyFileSync(DB_PATH, backupPath);

  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM exam_attempts;
      DELETE FROM part_accuracy_stats;
      DELETE FROM srs_mistakes;
      DELETE FROM session_checkpoints;
      DELETE FROM ai_eval_cache WHERE modality NOT IN ('tts', 'q8_ideas');
    `);
    db.prepare(
      `INSERT INTO kv_settings (key, value_json) VALUES ('progressResetEpoch', ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`
    ).run(JSON.stringify(Date.now()));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (fs.existsSync(RECORDINGS_DIR)) {
    for (const f of fs.readdirSync(RECORDINGS_DIR)) {
      fs.rmSync(path.join(RECORDINGS_DIR, f), { force: true });
    }
  }
  syncClearAllProgressTables();
  syncUpsert(
    'toeic_kv_settings',
    {
      key: 'progressResetEpoch',
      value_json: JSON.stringify(getProgressResetEpoch()),
      updated_at: new Date().toISOString(),
    },
    'key'
  );
  return { backupPath };
}

export function getProgressResetEpoch(): number {
  return readRawSetting<number>('progressResetEpoch', 0);
}
