import type {
  AppSettings,
  MultiAgentEvaluation,
  SrsMistakeCard,
  WritingQ8Ideas,
} from '../shared/types';

export interface WorkerEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_ACCESS_PIN?: string;
}

export interface SessionCheckpointMeta {
  sessionKey: string;
  moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
  label: string;
  routeMeta: Record<string, unknown>;
  updatedAt: string;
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

export function isSupabaseConfigured(env: WorkerEnv): boolean {
  const url = (env.SUPABASE_URL || '').trim();
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY || '').trim();
  return Boolean(url && key);
}

function getSbConfig(env: WorkerEnv): { url: string; headers: Record<string, string> } | null {
  const url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
  };
  // New sb_publishable_ / sb_secret_ keys authenticate via apikey header only;
  // legacy JWT keys (eyJ...) also accept Authorization: Bearer.
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return { url, headers };
}

async function sbFetch<T>(
  env: WorkerEnv,
  table: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    query?: string;
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  const cfg = getSbConfig(env);
  if (!cfg) {
    throw new Error('Supabase is not configured (missing SUPABASE_URL or SUPABASE_ANON_KEY).');
  }
  const qs = options.query ? `?${options.query}` : '';
  const headers = { ...cfg.headers };
  if (options.prefer) headers.Prefer = options.prefer;

  const res = await fetch(`${cfg.url}/rest/v1/${table}${qs}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase ${options.method || 'GET'} ${table} failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const text = await res.text();
  if (!text) return [] as unknown as T;
  return JSON.parse(text) as T;
}

async function getKvMap(env: WorkerEnv): Promise<Map<string, unknown>> {
  const map = new Map<string, unknown>();
  if (!isSupabaseConfigured(env)) return map;
  const rows = await sbFetch<Array<{ key: string; value_json: string }>>(env, 'toeic_kv_settings', {
    query: 'select=key,value_json',
  });
  for (const r of rows) {
    try {
      map.set(r.key, JSON.parse(r.value_json));
    } catch {
      map.set(r.key, r.value_json);
    }
  }
  return map;
}

export async function getEffectiveGeminiApiKey(env: WorkerEnv): Promise<string> {
  const kv = await getKvMap(env).catch(() => new Map<string, unknown>());
  const dbKey = typeof kv.get('geminiApiKey') === 'string' ? String(kv.get('geminiApiKey')).trim() : '';
  if (dbKey) return dbKey;
  return (env.GEMINI_API_KEY || '').trim();
}

export async function getPublicSettings(env: WorkerEnv): Promise<AppSettings> {
  const kv = await getKvMap(env).catch(() => new Map<string, unknown>());
  const dbKey = typeof kv.get('geminiApiKey') === 'string' ? String(kv.get('geminiApiKey')).trim() : '';
  const rawKey = dbKey || (env.GEMINI_API_KEY || '').trim();
  const masked =
    rawKey.length > 8 ? `${rawKey.slice(0, 4)}••••••••${rawKey.slice(-4)}` : rawKey ? '••••••••' : '';

  const read = <K extends keyof typeof DEFAULT_SETTINGS_INTERNAL>(key: K) => {
    const v = kv.get(key);
    return (v !== undefined ? v : DEFAULT_SETTINGS_INTERNAL[key]) as (typeof DEFAULT_SETTINGS_INTERNAL)[K];
  };

  return {
    hasApiKey: Boolean(rawKey),
    maskedApiKey: masked,
    examinerModel: read('examinerModel'),
    examinerThinking: read('examinerThinking'),
    auditorModel: read('auditorModel'),
    auditorHighThinking: read('auditorHighThinking'),
    auditorLowThinking: read('auditorLowThinking'),
    ultraBudgetMode: read('ultraBudgetMode'),
    ultraBudgetModel: read('ultraBudgetModel'),
    ultraBudgetThinking: read('ultraBudgetThinking'),
    coachModel: read('coachModel'),
    coachThinking: read('coachThinking'),
    ttsModel: read('ttsModel'),
    generatorModel: read('generatorModel'),
    polimiPreset: read('polimiPreset'),
    customLrTarget: read('customLrTarget'),
    customSwTarget: read('customSwTarget'),
    theme: read('theme'),
    examDeadline: read('examDeadline'),
  };
}

export async function updateSettings(
  env: WorkerEnv,
  patch: Record<string, unknown>
): Promise<AppSettings> {
  const allowedKeys = Object.keys(DEFAULT_SETTINGS_INTERNAL);
  const rows: Array<{ key: string; value_json: string }> = [];
  for (const [k, v] of Object.entries(patch)) {
    if (allowedKeys.includes(k) && v !== undefined) {
      // Never persist empty geminiApiKey over env secret unless user explicitly enters a new key
      if (k === 'geminiApiKey' && !String(v).trim()) continue;
      rows.push({ key: k, value_json: JSON.stringify(v) });
    }
  }
  if (rows.length > 0 && isSupabaseConfigured(env)) {
    await sbFetch(env, 'toeic_kv_settings', {
      method: 'POST',
      query: 'on_conflict=key',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: rows,
    });
  }
  return getPublicSettings(env);
}

export async function getProgressResetEpoch(env: WorkerEnv): Promise<number> {
  const kv = await getKvMap(env).catch(() => new Map<string, unknown>());
  const v = kv.get('progressResetEpoch');
  return typeof v === 'number' ? v : Number(v || 0) || 0;
}

export async function resetAllProgress(env: WorkerEnv): Promise<{ backupPath: string }> {
  if (isSupabaseConfigured(env)) {
    await Promise.all([
      sbFetch(env, 'toeic_exam_attempts', { method: 'DELETE', query: 'id=not.is.null' }),
      sbFetch(env, 'toeic_part_accuracy_stats', { method: 'DELETE', query: 'bucket_key=not.is.null' }),
      sbFetch(env, 'toeic_srs_mistakes', { method: 'DELETE', query: 'dedup_key=not.is.null' }),
      sbFetch(env, 'toeic_session_checkpoints', { method: 'DELETE', query: 'session_key=not.is.null' }),
      sbFetch(env, 'toeic_ai_eval_cache', { method: 'DELETE', query: 'modality=in.(speaking,writing)' }),
    ]);
    await sbFetch(env, 'toeic_kv_settings', {
      method: 'POST',
      query: 'on_conflict=key',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: [{ key: 'progressResetEpoch', value_json: JSON.stringify(Date.now()) }],
    });
  }
  return { backupPath: 'supabase-cloud' };
}

export async function recordPartAccuracy(
  env: WorkerEnv,
  bucketKey: string,
  score: number,
  maxScore: number
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  const existing = await sbFetch<
    Array<{ bucket_key: string; attempts_count: number; score_sum: number; max_sum: number }>
  >(env, 'toeic_part_accuracy_stats', {
    query: `bucket_key=eq.${encodeURIComponent(bucketKey)}&select=bucket_key,attempts_count,score_sum,max_sum`,
  });
  const cur = existing[0];
  await sbFetch(env, 'toeic_part_accuracy_stats', {
    method: 'POST',
    query: 'on_conflict=bucket_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      bucket_key: bucketKey,
      attempts_count: (cur?.attempts_count || 0) + 1,
      score_sum: Number(cur?.score_sum || 0) + Number(score),
      max_sum: Number(cur?.max_sum || 0) + Number(maxScore),
      updated_at: new Date().toISOString(),
    },
  });
}

export async function recordExamAttempt(
  env: WorkerEnv,
  params: {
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
  }
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_exam_attempts', {
    method: 'POST',
    query: 'on_conflict=id',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      id: params.id,
      exam_type: params.examType,
      part_key: params.partKey,
      raw_score: params.rawScore,
      max_raw_score: params.maxRawScore,
      scaled_score: params.scaledScore,
      max_scaled_score: params.maxScaledScore,
      listening_scaled: params.listeningScaled ?? null,
      reading_scaled: params.readingScaled ?? null,
      metadata_json: params.metadata ? JSON.stringify(params.metadata) : null,
      created_at: new Date().toISOString(),
    },
  });
}

function dedupKeyToCardId(dedupKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dedupKey.length; i++) {
    h ^= dedupKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 2_000_000_000) + 1;
}

export async function upsertSrsMistake(
  env: WorkerEnv,
  params: {
    dedupKey: string;
    sourceType: 'lr_question' | 'l1_trap';
    partLabel: string;
    frontPrompt: string;
    userMistake: string;
    correctTarget: string;
    explanationIt: string;
    explanationEn: string;
  }
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  const nowIso = new Date().toISOString();
  await sbFetch(env, 'toeic_srs_mistakes', {
    method: 'POST',
    query: 'on_conflict=dedup_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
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
  });
}

export async function listSrsMistakes(env: WorkerEnv): Promise<SrsMistakeCard[]> {
  if (!isSupabaseConfigured(env)) return [];
  const rows = await sbFetch<Array<Record<string, unknown>>>(env, 'toeic_srs_mistakes', {
    query: 'select=*&order=due_at.asc,created_at.desc',
  });
  const now = Date.now();
  return rows.map((r) => {
    const dueStr = String(r.due_at || '');
    const dueMs = Date.parse(dueStr.includes('T') ? dueStr : dueStr.replace(' ', 'T') + 'Z');
    return {
      id: dedupKeyToCardId(String(r.dedup_key || '')),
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

export async function reviewSrsMistake(
  env: WorkerEnv,
  cardId: number,
  rating: 'again' | 'hard' | 'good' | 'easy'
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  const rows = await sbFetch<Array<Record<string, unknown>>>(env, 'toeic_srs_mistakes', {
    query: 'select=dedup_key,srs_box,ease_factor,interval_days',
  });
  const row = rows.find((r) => dedupKeyToCardId(String(r.dedup_key || '')) === cardId);
  if (!row) return;

  let box = Number(row.srs_box || 0);
  let ease = Number(row.ease_factor || 2.5);
  let interval = Number(row.interval_days || 0);

  if (rating === 'again') {
    box = 0;
    interval = 0.01;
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
  await sbFetch(env, 'toeic_srs_mistakes', {
    method: 'PATCH',
    query: `dedup_key=eq.${encodeURIComponent(String(row.dedup_key))}`,
    prefer: 'return=minimal',
    body: {
      srs_box: box,
      ease_factor: ease,
      interval_days: interval,
      due_at: nextDue,
    },
  });
}

export async function getCachedEvaluation(
  env: WorkerEnv,
  sha256Key: string
): Promise<MultiAgentEvaluation | null> {
  if (!isSupabaseConfigured(env)) return null;
  const rows = await sbFetch<Array<{ evaluation_json: string; hit_count: number }>>(
    env,
    'toeic_ai_eval_cache',
    {
      query: `sha256_key=eq.${encodeURIComponent(sha256Key)}&select=evaluation_json,hit_count`,
    }
  );
  const row = rows[0];
  if (!row) return null;

  await sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'PATCH',
    query: `sha256_key=eq.${encodeURIComponent(sha256Key)}`,
    prefer: 'return=minimal',
    body: { hit_count: Number(row.hit_count || 0) + 1 },
  }).catch(() => {});

  await logTokenTelemetry(env, {
    purpose: 'sw_evaluation_dedup_hit',
    stage: 'sha256_cache',
    modelName: 'supabase-cache',
    thinkingLevel: 'minimal',
    inputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    cacheHit: 1,
  }).catch(() => {});

  const parsed = JSON.parse(row.evaluation_json) as MultiAgentEvaluation;
  return { ...parsed, fromCache: true, totalCostUsd: 0 };
}

export async function saveCachedEvaluation(
  env: WorkerEnv,
  evaluation: MultiAgentEvaluation
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'POST',
    query: 'on_conflict=sha256_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      sha256_key: evaluation.sha256Key,
      task_id: evaluation.taskId,
      modality: evaluation.modality,
      question_number: evaluation.questionNumber,
      evaluation_json: JSON.stringify(evaluation),
      hit_count: 0,
      created_at: new Date().toISOString(),
    },
  });
}

export async function getCachedWritingIdeas(
  env: WorkerEnv,
  taskId: string
): Promise<WritingQ8Ideas | null> {
  if (!isSupabaseConfigured(env)) return null;
  const dbKey = `q8_ideas:${taskId}`;
  const rows = await sbFetch<Array<{ evaluation_json: string; hit_count: number }>>(
    env,
    'toeic_ai_eval_cache',
    {
      query: `sha256_key=eq.${encodeURIComponent(dbKey)}&select=evaluation_json,hit_count`,
    }
  ).catch(() => []);
  const row = rows[0];
  if (!row) return null;

  await sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'PATCH',
    query: `sha256_key=eq.${encodeURIComponent(dbKey)}`,
    prefer: 'return=minimal',
    body: { hit_count: Number(row.hit_count || 0) + 1 },
  }).catch(() => {});

  await logTokenTelemetry(env, {
    purpose: 'writing_q8_ideas_cache_hit',
    stage: 'ideas_cache',
    modelName: 'supabase-cache',
    thinkingLevel: 'minimal',
    inputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    cacheHit: 1,
  }).catch(() => {});

  const parsed = JSON.parse(row.evaluation_json) as WritingQ8Ideas;
  return { ...parsed, taskId, fromCache: true };
}

export async function saveCachedWritingIdeas(
  env: WorkerEnv,
  ideas: WritingQ8Ideas
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'POST',
    query: 'on_conflict=sha256_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      sha256_key: `q8_ideas:${ideas.taskId}`,
      task_id: ideas.taskId,
      modality: 'q8_ideas',
      question_number: 8,
      evaluation_json: JSON.stringify({ ...ideas, fromCache: false }),
      hit_count: 1,
      created_at: new Date().toISOString(),
    },
  });
}

export async function getCachedTtsAudio(
  env: WorkerEnv,
  rawKey: string
): Promise<string | null> {
  if (!isSupabaseConfigured(env)) return null;
  const dbKey = rawKey.startsWith('tts:') ? rawKey : `tts:${rawKey}`;
  const rows = await sbFetch<Array<{ evaluation_json: string; hit_count: number }>>(
    env,
    'toeic_ai_eval_cache',
    {
      query: `sha256_key=eq.${encodeURIComponent(dbKey)}&modality=eq.tts&select=evaluation_json,hit_count`,
    }
  ).catch(() => []);
  const row = rows[0];
  if (!row) return null;

  sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'PATCH',
    query: `sha256_key=eq.${encodeURIComponent(dbKey)}`,
    prefer: 'return=minimal',
    body: { hit_count: Number(row.hit_count || 0) + 1 },
  }).catch(() => {});

  try {
    const parsed = JSON.parse(row.evaluation_json) as { audioUrl?: string };
    if (parsed?.audioUrl && parsed.audioUrl.startsWith('data:audio/')) {
      return parsed.audioUrl;
    }
  } catch {
    // ignore malformed row
  }
  return null;
}

export async function saveCachedTtsAudio(
  env: WorkerEnv,
  params: { rawKey: string; accent: string; modelName: string; dataUrl: string }
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  const dbKey = params.rawKey.startsWith('tts:') ? params.rawKey : `tts:${params.rawKey}`;
  await sbFetch(env, 'toeic_ai_eval_cache', {
    method: 'POST',
    query: 'on_conflict=sha256_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      sha256_key: dbKey,
      task_id: `tts:${params.accent}`,
      modality: 'tts',
      question_number: 0,
      evaluation_json: JSON.stringify({
        audioUrl: params.dataUrl,
        accent: params.accent,
        modelName: params.modelName,
      }),
      hit_count: 1,
      created_at: new Date().toISOString(),
    },
  }).catch(() => {});
}

export async function logTokenTelemetry(
  env: WorkerEnv,
  entry: {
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
  }
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_token_telemetry', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      id: crypto.randomUUID(),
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
      created_at: new Date().toISOString(),
    },
  });
}

export async function upsertSessionCheckpoint(
  env: WorkerEnv,
  params: {
    sessionKey: string;
    moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
    label: string;
    state: Record<string, unknown>;
  }
): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_session_checkpoints', {
    method: 'POST',
    query: 'on_conflict=session_key',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      session_key: params.sessionKey,
      module_kind: params.moduleKind,
      label: params.label,
      state_json: JSON.stringify(params.state),
      updated_at: new Date().toISOString(),
    },
  });
}

export async function getSessionCheckpoint(
  env: WorkerEnv,
  sessionKey: string
): Promise<{
  sessionKey: string;
  moduleKind: string;
  label: string;
  state: Record<string, unknown>;
  updatedAt: string;
} | null> {
  if (!isSupabaseConfigured(env)) return null;
  const rows = await sbFetch<Array<Record<string, unknown>>>(env, 'toeic_session_checkpoints', {
    query: `session_key=eq.${encodeURIComponent(sessionKey)}&select=*`,
  });
  const row = rows[0];
  if (!row) return null;
  return {
    sessionKey: String(row.session_key),
    moduleKind: String(row.module_kind),
    label: String(row.label),
    state: JSON.parse(String(row.state_json || '{}')),
    updatedAt: String(row.updated_at),
  };
}

export async function listActiveCheckpoints(env: WorkerEnv): Promise<SessionCheckpointMeta[]> {
  if (!isSupabaseConfigured(env)) return [];
  const rows = await sbFetch<Array<Record<string, unknown>>>(env, 'toeic_session_checkpoints', {
    query: 'select=*&order=updated_at.desc',
  });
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

export async function deleteSessionCheckpoint(env: WorkerEnv, sessionKey: string): Promise<void> {
  if (!isSupabaseConfigured(env)) return;
  await sbFetch(env, 'toeic_session_checkpoints', {
    method: 'DELETE',
    query: `session_key=eq.${encodeURIComponent(sessionKey)}`,
  });
}

export function buildTestAttemptSummariesFromRows(
  attempts: Array<Record<string, unknown>>
): Record<string, TestAttemptSummary> {
  const byKey = new Map<string, Array<Record<string, unknown>>>();
  for (const row of attempts) {
    const key = String(row.part_key || '');
    if (!key) continue;
    const arr = byKey.get(key) || [];
    arr.push(row);
    byKey.set(key, arr);
  }

  const summaries: Record<string, TestAttemptSummary> = {};
  for (const [key, list] of byKey.entries()) {
    // Sort newest first by created_at
    list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    const latest = list[0];
    const isTeng = key.startsWith('TENG');
    const isComplete = key.startsWith('FULL_COMPLETE') || key.startsWith('FULL_MINI30');
    const isSw = key.startsWith('SPK_') || key.startsWith('WRT_');
    const isSingleLrHalf = key.startsWith('LR_LISTEN_') || key.startsWith('LR_READ_');

    const bestScaled = Math.max(...list.map((r) => Number(r.scaled_score || 0)));
    const bestRaw = Math.max(...list.map((r) => Number(r.raw_score || 0)));
    const maxScaled = Math.max(...list.map((r) => Number(r.max_scaled_score || 0)));
    const maxRaw = Math.max(...list.map((r) => Number(r.max_raw_score || 0)));

    const bestScore = isTeng ? bestRaw : bestScaled;
    const maxScore = isTeng
      ? maxRaw || 30
      : isComplete
      ? maxScaled || 1390
      : isSw
      ? 200
      : maxScaled || 990;
    const lastScore = isTeng ? Number(latest?.raw_score ?? 0) : Number(latest?.scaled_score ?? 0);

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
      attemptsCount: list.length,
      bestScore,
      maxScore,
      lastScore,
      lastTakenAt: String(latest?.created_at || ''),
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

export async function getTestAttemptSummaries(
  env: WorkerEnv
): Promise<Record<string, TestAttemptSummary>> {
  if (!isSupabaseConfigured(env)) return {};
  const attempts = await sbFetch<Array<Record<string, unknown>>>(env, 'toeic_exam_attempts', {
    query: 'select=*&order=created_at.desc&limit=500',
  });
  return buildTestAttemptSummariesFromRows(attempts);
}

export async function getDashboardAndTelemetry(env: WorkerEnv) {
  if (!isSupabaseConfigured(env)) {
    return {
      rollingScores: {
        lrTotal: 0,
        listening: 0,
        reading: 0,
        swTotal: 0,
        speaking: 0,
        writing: 0,
        bestTeng: 0,
        totalAttempts: 0,
      },
      radar: [],
      costTracker: {
        totalCostUsd: 0,
        runningMonthlyUsd: 0,
        avgCostPerGradedTaskUsd: 0,
        implicitCacheHitRatePct: 0,
        dedupSavesCount: 0,
        inputTokens: 0,
        cachedInputTokens: 0,
        thinkingTokens: 0,
        outputTokens: 0,
        recentTelemetry: [],
      },
      recentAttempts: [],
      recentEvaluations: [],
      allAttemptsForSummaries: [] as Array<Record<string, unknown>>,
    };
  }

  const [allAttempts, radarStats, allTelemetry, evalRows] = await Promise.all([
    sbFetch<Array<Record<string, unknown>>>(env, 'toeic_exam_attempts', {
      query: 'select=*&order=created_at.desc&limit=500',
    }),
    sbFetch<Array<{ bucket_key: string; attempts_count: number; score_sum: number; max_sum: number }>>(
      env,
      'toeic_part_accuracy_stats',
      { query: 'select=*&order=bucket_key.asc' }
    ),
    sbFetch<Array<Record<string, unknown>>>(env, 'toeic_token_telemetry', {
      query: 'select=*&order=created_at.desc&limit=1000',
    }),
    sbFetch<Array<{ evaluation_json: string }>>(env, 'toeic_ai_eval_cache', {
      query: 'select=evaluation_json&modality=in.(speaking,writing)&order=created_at.desc&limit=10',
    }),
  ]);

  const recentAttempts = allAttempts.slice(0, 25);
  const lrRows = allAttempts
    .filter((r) => r.exam_type === 'lr_mock' || r.exam_type === 'lr_drill')
    .slice(0, 5);
  const spkRows = allAttempts.filter((r) => r.exam_type === 'speaking').slice(0, 5);
  const wrtRows = allAttempts.filter((r) => r.exam_type === 'writing').slice(0, 5);
  const tengRows = allAttempts.filter((r) => r.exam_type === 'teng').slice(0, 3);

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
      : avg(lrRows.map((r) => Number(r.scaled_score || 0)));

  const rollingSpeaking = avg(spkRows.map((r) => Number(r.scaled_score || 0)));
  const rollingWriting = avg(wrtRows.map((r) => Number(r.scaled_score || 0)));
  const rollingSwTotal = rollingSpeaking + rollingWriting;
  const bestTeng = tengRows.length ? Math.max(...tengRows.map((r) => Number(r.raw_score || 0))) : 0;

  const cutoff30d = Date.now() - 30 * 86_400_000;
  let totalInput = 0;
  let cachedInput = 0;
  let thinkingTokens = 0;
  let outputTokens = 0;
  let totalCostUsd = 0;
  let dedupHits = 0;
  let monthCostUsd = 0;
  let monthGradedSubs = 0;

  for (const t of allTelemetry) {
    const inp = Number(t.input_tokens || 0);
    const cinp = Number(t.cached_input_tokens || 0);
    const th = Number(t.thinking_tokens || 0);
    const out = Number(t.output_tokens || 0);
    const cost = Number(t.cost_usd || 0);
    totalInput += inp;
    cachedInput += cinp;
    thinkingTokens += th;
    outputTokens += out;
    totalCostUsd += cost;
    if (Number(t.cache_hit || 0) === 1) dedupHits++;

    const ts = Date.parse(String(t.created_at || ''));
    if (!Number.isNaN(ts) && ts >= cutoff30d) {
      monthCostUsd += cost;
      if (t.stage === 'stage1_examiner') monthGradedSubs++;
    }
  }

  const implicitCacheRatePct =
    totalInput > 0 ? Math.round((cachedInput / totalInput) * 1000) / 10 : 0;
  const avgCostPerSubmission =
    monthGradedSubs > 0 ? Number((monthCostUsd / monthGradedSubs).toFixed(5)) : 0;

  const recentEvaluations = evalRows
    .map((r) => {
      try {
        return JSON.parse(r.evaluation_json) as MultiAgentEvaluation;
      } catch {
        return null;
      }
    })
    .filter(Boolean) as MultiAgentEvaluation[];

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
      attemptsCount: Number(r.attempts_count || 0),
      accuracyPct: Number(r.max_sum) > 0 ? Math.round((Number(r.score_sum) / Number(r.max_sum)) * 100) : 0,
    })),
    costTracker: {
      totalCostUsd: Number(totalCostUsd.toFixed(5)),
      runningMonthlyUsd: Number(monthCostUsd.toFixed(5)),
      avgCostPerGradedTaskUsd: avgCostPerSubmission,
      implicitCacheHitRatePct: implicitCacheRatePct,
      dedupSavesCount: dedupHits,
      inputTokens: totalInput,
      cachedInputTokens: cachedInput,
      thinkingTokens,
      outputTokens,
      recentTelemetry: allTelemetry.slice(0, 20),
    },
    recentAttempts,
    recentEvaluations,
    allAttemptsForSummaries: allAttempts,
  };
}
