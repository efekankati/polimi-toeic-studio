import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  db,
  initDatabase,
  hydrateFromSupabase,
  getDashboardAndTelemetry,
  listSrsMistakes,
  listActiveCheckpoints,
  getPublicSettings,
} from '../src/server/db';
import { isSupabaseEnabled } from '../src/server/supabaseSync';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });
dotenv.config({ path: path.join(ROOT_DIR, '.env.local'), override: true });

async function fetchRemoteCount(url: string, key: string, table: string, extraFilter = ''): Promise<number> {
  const headers: Record<string, string> = {
    apikey: key,
    Prefer: 'count=exact',
  };
  if (key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${key}`;
  }
  const qs = extraFilter ? `${extraFilter}&select=*` : 'select=*';
  const res = await fetch(`${url}/rest/v1/${table}?${qs}`, {
    method: 'HEAD',
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`HEAD ${table} failed (${res.status}): ${await res.text()}`);
  }
  const contentRange = res.headers.get('content-range') || '0/0';
  const total = Number(contentRange.split('/').pop() || 0);
  return Number.isFinite(total) ? total : 0;
}

function getLocalCount(table: string, where = ''): number {
  const sql = where
    ? `SELECT COUNT(*) AS c FROM ${table} WHERE ${where}`
    : `SELECT COUNT(*) AS c FROM ${table}`;
  const row = db.prepare(sql).get() as { c: number };
  return Number(row.c || 0);
}

async function main() {
  initDatabase();

  if (!isSupabaseEnabled()) {
    console.error('ERROR: SUPABASE_URL or SUPABASE_ANON_KEY is not set in .env / .env.local.');
    process.exit(1);
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_API_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const hydration = await hydrateFromSupabase();
  assert.equal(hydration.hydrated, true, 'Startup hydration from Supabase must succeed');

  const pairs: Array<{
    supabaseTable: string;
    sqliteTable: string;
    remoteFilter?: string;
    localWhere?: string;
    note?: string;
  }> = [
    { supabaseTable: 'toeic_kv_settings', sqliteTable: 'kv_settings' },
    { supabaseTable: 'toeic_exam_attempts', sqliteTable: 'exam_attempts' },
    { supabaseTable: 'toeic_part_accuracy_stats', sqliteTable: 'part_accuracy_stats' },
    { supabaseTable: 'toeic_srs_mistakes', sqliteTable: 'srs_mistakes' },
    { supabaseTable: 'toeic_session_checkpoints', sqliteTable: 'session_checkpoints' },
    {
      supabaseTable: 'toeic_ai_eval_cache',
      sqliteTable: 'ai_eval_cache',
      remoteFilter: 'modality=neq.tts',
      localWhere: "modality != 'tts'",
      note: 'TTS audio rows fetched on-demand via fetchCachedTtsFromSupabase',
    },
    { supabaseTable: 'toeic_token_telemetry', sqliteTable: 'token_telemetry' },
  ];

  const report: Array<{
    table: string;
    supabaseCount: number;
    sqliteCount: number;
    status: string;
  }> = [];

  for (const p of pairs) {
    const remoteCount = await fetchRemoteCount(supabaseUrl, supabaseKey, p.supabaseTable, p.remoteFilter);
    const localCount = getLocalCount(p.sqliteTable, p.localWhere);
    assert.ok(
      localCount >= remoteCount,
      `Lossless check failed for ${p.sqliteTable}: local=${localCount} < supabase=${remoteCount}`
    );
    report.push({
      table: `${p.supabaseTable} -> ${p.sqliteTable}`,
      supabaseCount: remoteCount,
      sqliteCount: localCount,
      status: localCount === remoteCount ? 'EXACT MATCH' : `LOCAL >= CLOUD (+${localCount - remoteCount})`,
    });
  }

  const ttsRemoteCount = await fetchRemoteCount(
    supabaseUrl,
    supabaseKey,
    'toeic_ai_eval_cache',
    'modality=eq.tts'
  );

  // Verify Dashboard + Review Notebook + Settings + Checkpoints reflect cloud history locally
  const dash = getDashboardAndTelemetry();
  const srsCards = listSrsMistakes();
  const checkpoints = listActiveCheckpoints();
  const settings = getPublicSettings();

  console.log('\n=== LOSSLESS SUPABASE -> LOCAL SQLITE SYNC REPORT ===');
  console.table(report);
  console.log(`On-demand TTS cache rows in Supabase (modality=tts): ${ttsRemoteCount}`);
  console.log('Local Dashboard & Review Notebook verification:', {
    rollingScores: dash.rollingScores,
    recentAttemptsReturned: dash.recentAttempts.length,
    radarBuckets: dash.radar.length,
    srsCardsTotal: srsCards.length,
    srsCardsDue: srsCards.filter((c) => c.isDue).length,
    activeCheckpoints: checkpoints.length,
    hasGeminiKey: settings.hasApiKey,
    polimiPreset: settings.polimiPreset,
  });

  if (report.find((r) => r.table.startsWith('toeic_exam_attempts'))!.supabaseCount > 0) {
    assert.ok(dash.recentAttempts.length > 0, 'Home Dashboard must display cloud exam attempts');
  }
  if (report.find((r) => r.table.startsWith('toeic_srs_mistakes'))!.supabaseCount > 0) {
    assert.ok(srsCards.length > 0, 'Review Notebook must display cloud SRS mistake cards');
  }

  console.log('✅ Lossless Cloud -> Local Supabase sync verified with 0 data loss!');
}

main().catch((err) => {
  console.error('Sync verification failed:', err);
  process.exit(1);
});
