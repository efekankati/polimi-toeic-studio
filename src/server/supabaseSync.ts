import type { DatabaseSync } from 'node:sqlite';

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_API_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseEnabled(): boolean {
  return getSupabaseConfig() !== null;
}

function buildHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
    ...extra,
  };
  // Legacy Supabase JWT keys (eyJ...) require Authorization: Bearer; new sb_publishable_/sb_secret_ keys use apikey only
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchTable<T>(table: string, query = 'select=*'): Promise<T[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];

  const pageSize = 1000;
  const allRows: T[] = [];
  let offset = 0;

  while (true) {
    const sep = query.includes('?') ? '&' : '';
    const pagedQuery = `${query}${sep ? '' : '&'}limit=${pageSize}&offset=${offset}`;
    const res = await fetch(`${cfg.url}/rest/v1/${table}?${pagedQuery}`, {
      headers: buildHeaders(cfg.key),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`Supabase GET ${table} failed (${res.status}): ${await res.text()}`);
    }
    const page = (await res.json()) as T[];
    allRows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return allRows;
}

export async function fetchCachedTtsFromSupabase(rawKey: string): Promise<string | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const dbKey = rawKey.startsWith('tts:') ? rawKey : `tts:${rawKey}`;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/toeic_ai_eval_cache?sha256_key=eq.${encodeURIComponent(
        dbKey
      )}&modality=eq.tts&select=evaluation_json,hit_count`,
      {
        headers: buildHeaders(cfg.key),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ evaluation_json: string; hit_count: number }>;
    const row = rows[0];
    if (!row) return null;
    const parsed = JSON.parse(row.evaluation_json) as { audioUrl?: string };
    if (parsed?.audioUrl && parsed.audioUrl.startsWith('data:audio/')) {
      return parsed.audioUrl;
    }
  } catch {
    // ignore network errors
  }
  return null;
}

export function syncSaveTtsToSupabase(params: {
  rawKey: string;
  accent: string;
  modelName: string;
  dataUrl: string;
}): void {
  const dbKey = params.rawKey.startsWith('tts:') ? params.rawKey : `tts:${params.rawKey}`;
  syncUpsert(
    'toeic_ai_eval_cache',
    {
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
    'sha256_key'
  );
}

export function syncUpsert(
  table: string,
  rows: Record<string, unknown> | Array<Record<string, unknown>>,
  onConflict?: string
): void {
  const cfg = getSupabaseConfig();
  if (!cfg) return;
  const payload = Array.isArray(rows) ? rows : [rows];
  if (!payload.length) return;
  const q = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
  fetch(`${cfg.url}/rest/v1/${table}${q}`, {
    method: 'POST',
    headers: buildHeaders(cfg.key, {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  })
    .then(async (res) => {
      if (!res.ok) {
        console.warn(`[supabase] upsert ${table} failed (${res.status}): ${await res.text()}`);
      }
    })
    .catch((err) => {
      console.warn(`[supabase] upsert ${table} error:`, err instanceof Error ? err.message : String(err));
    });
}

export function syncDelete(table: string, filterQuery: string): void {
  const cfg = getSupabaseConfig();
  if (!cfg) return;
  fetch(`${cfg.url}/rest/v1/${table}?${filterQuery}`, {
    method: 'DELETE',
    headers: buildHeaders(cfg.key, { Prefer: 'return=minimal' }),
    signal: AbortSignal.timeout(10_000),
  })
    .then(async (res) => {
      if (!res.ok) {
        console.warn(`[supabase] delete ${table} failed (${res.status}): ${await res.text()}`);
      }
    })
    .catch((err) => {
      console.warn(`[supabase] delete ${table} error:`, err instanceof Error ? err.message : String(err));
    });
}

export function syncClearAllProgressTables(): void {
  if (!isSupabaseEnabled()) return;
  syncDelete('toeic_exam_attempts', 'id=neq.__none__');
  syncDelete('toeic_part_accuracy_stats', 'bucket_key=neq.__none__');
  syncDelete('toeic_srs_mistakes', 'dedup_key=neq.__none__');
  syncDelete('toeic_session_checkpoints', 'session_key=neq.__none__');
  syncDelete('toeic_ai_eval_cache', 'modality=neq.tts');
}

/**
 * Hydrates local SQLite from Supabase on startup so ephemeral cloud containers
 * (Render / Railway / Fly.io) restore 100% of progress, checkpoints, SRS cards,
 * settings, and cost telemetry automatically while keeping reads 0ms synchronous.
 */
export async function hydrateSqliteFromSupabase(
  db: DatabaseSync
): Promise<{ hydrated: boolean; counts: Record<string, number> }> {
  const counts: Record<string, number> = {};
  if (!isSupabaseEnabled()) {
    return { hydrated: false, counts };
  }

  try {
    const [settings, attempts, partStats, srsCards, checkpoints, evalCache, telemetry] =
      await Promise.all([
        fetchTable<{ key: string; value_json: string }>('toeic_kv_settings'),
        fetchTable<Record<string, unknown>>('toeic_exam_attempts'),
        fetchTable<Record<string, unknown>>('toeic_part_accuracy_stats'),
        fetchTable<Record<string, unknown>>('toeic_srs_mistakes'),
        fetchTable<Record<string, unknown>>('toeic_session_checkpoints'),
        fetchTable<Record<string, unknown>>('toeic_ai_eval_cache', 'select=*&modality=neq.tts'),
        fetchTable<Record<string, unknown>>('toeic_token_telemetry'),
      ]);

    db.exec('BEGIN');
    try {
      const insSetting = db.prepare(
        'INSERT INTO kv_settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json'
      );
      for (const s of settings) {
        if (s.key === 'geminiApiKey') continue; // Never overwrite server env key from remote DB
        insSetting.run(s.key, s.value_json);
      }
      counts.settings = settings.length;

      const insAttempt = db.prepare(`
        INSERT OR REPLACE INTO exam_attempts
          (id, exam_type, part_key, raw_score, max_raw_score, scaled_score, max_scaled_score, listening_scaled, reading_scaled, metadata_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const a of attempts) {
        insAttempt.run(
          String(a.id),
          String(a.exam_type),
          String(a.part_key),
          Number(a.raw_score),
          Number(a.max_raw_score),
          Number(a.scaled_score),
          Number(a.max_scaled_score),
          a.listening_scaled != null ? Number(a.listening_scaled) : null,
          a.reading_scaled != null ? Number(a.reading_scaled) : null,
          a.metadata_json != null ? String(a.metadata_json) : null,
          String(a.created_at || new Date().toISOString())
        );
      }
      counts.attempts = attempts.length;

      const insPart = db.prepare(`
        INSERT INTO part_accuracy_stats
          (bucket_key, attempts_count, score_sum, max_sum, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(bucket_key) DO UPDATE SET
          attempts_count = CASE WHEN excluded.attempts_count >= part_accuracy_stats.attempts_count THEN excluded.attempts_count ELSE part_accuracy_stats.attempts_count END,
          score_sum = CASE WHEN excluded.attempts_count >= part_accuracy_stats.attempts_count THEN excluded.score_sum ELSE part_accuracy_stats.score_sum END,
          max_sum = CASE WHEN excluded.attempts_count >= part_accuracy_stats.attempts_count THEN excluded.max_sum ELSE part_accuracy_stats.max_sum END,
          updated_at = CASE WHEN excluded.attempts_count >= part_accuracy_stats.attempts_count THEN excluded.updated_at ELSE part_accuracy_stats.updated_at END
      `);
      for (const p of partStats) {
        insPart.run(
          String(p.bucket_key),
          Number(p.attempts_count || 0),
          Number(p.score_sum || 0),
          Number(p.max_sum || 0),
          String(p.updated_at || new Date().toISOString())
        );
      }
      counts.partStats = partStats.length;

      const insSrs = db.prepare(`
        INSERT INTO srs_mistakes
          (dedup_key, source_type, part_label, front_prompt, user_mistake, correct_target, explanation_it, explanation_en, srs_box, ease_factor, interval_days, due_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(dedup_key) DO UPDATE SET
          user_mistake = excluded.user_mistake,
          srs_box = excluded.srs_box,
          ease_factor = excluded.ease_factor,
          interval_days = excluded.interval_days,
          due_at = excluded.due_at
      `);
      for (const c of srsCards) {
        insSrs.run(
          String(c.dedup_key),
          String(c.source_type),
          String(c.part_label),
          String(c.front_prompt),
          String(c.user_mistake),
          String(c.correct_target),
          String(c.explanation_it),
          String(c.explanation_en),
          Number(c.srs_box || 0),
          Number(c.ease_factor || 2.5),
          Number(c.interval_days || 0),
          String(c.due_at || new Date().toISOString()),
          String(c.created_at || new Date().toISOString())
        );
      }
      counts.srsCards = srsCards.length;

      const insCp = db.prepare(`
        INSERT OR REPLACE INTO session_checkpoints
          (session_key, module_kind, label, state_json, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const cp of checkpoints) {
        insCp.run(
          String(cp.session_key),
          String(cp.module_kind),
          String(cp.label),
          String(cp.state_json),
          String(cp.updated_at || new Date().toISOString())
        );
      }
      counts.checkpoints = checkpoints.length;

      const insCache = db.prepare(`
        INSERT OR REPLACE INTO ai_eval_cache
          (sha256_key, task_id, modality, question_number, evaluation_json, hit_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const insIdeas = db.prepare(`
        INSERT OR REPLACE INTO writing_ideas_cache
          (task_id, ideas_json, created_at)
        VALUES (?, ?, ?)
      `);
      for (const e of evalCache) {
        insCache.run(
          String(e.sha256_key),
          String(e.task_id),
          String(e.modality),
          Number(e.question_number),
          String(e.evaluation_json),
          Number(e.hit_count || 1),
          String(e.created_at || new Date().toISOString())
        );
        if (String(e.modality) === 'q8_ideas') {
          insIdeas.run(
            String(e.task_id),
            String(e.evaluation_json),
            String(e.created_at || new Date().toISOString())
          );
        }
      }
      counts.evalCache = evalCache.length;

      // Non-destructive telemetry hydration: insert missing remote rows by remote_id without wiping local telemetry
      if (telemetry.length > 0) {
        const insTel = db.prepare(`
          INSERT OR IGNORE INTO token_telemetry
            (remote_id, purpose, stage, model_name, thinking_level, input_tokens, cached_input_tokens, thinking_tokens, output_tokens, cost_usd, cache_hit, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const t of telemetry) {
          insTel.run(
            String(t.id),
            String(t.purpose),
            String(t.stage),
            String(t.model_name),
            String(t.thinking_level),
            Number(t.input_tokens || 0),
            Number(t.cached_input_tokens || 0),
            Number(t.thinking_tokens || 0),
            Number(t.output_tokens || 0),
            Number(t.cost_usd || 0),
            Number(t.cache_hit || 0),
            String(t.created_at || new Date().toISOString())
          );
        }
      }
      counts.telemetry = telemetry.length;

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    console.log('[supabase] Hydrated SQLite from Supabase:', JSON.stringify(counts));
    return { hydrated: true, counts };
  } catch (err) {
    console.warn(
      '[supabase] Startup hydration skipped/failed (falling back to local SQLite):',
      err instanceof Error ? err.message : String(err)
    );
    return { hydrated: false, counts };
  }
}
