import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  initDatabase,
  hydrateFromSupabase,
  isSupabaseEnabled,
  STORAGE_DIR,
  RECORDINGS_DIR,
  getPublicSettings,
  updateSettings,
  listLrGroups,
  listSpeakingTasks,
  findSpeakingTaskById,
  listWritingTasks,
  findWritingTaskById,
  listTengQuestions,
  recordExamAttempt,
  recordPartAccuracy,
  upsertSrsMistake,
  listSrsMistakes,
  reviewSrsMistake,
  getDashboardAndTelemetry,
  upsertSessionCheckpoint,
  getSessionCheckpoint,
  listActiveCheckpoints,
  deleteSessionCheckpoint,
  getTestAttemptSummaries,
  getTestSummary,
  resetAllProgress,
  getProgressResetEpoch,
} from './db';
import { assembleLrTest, type AssembleLrOptions } from './banks/lrPacks';
import { ensureLocalHttpsCerts, getLanIps } from './certs';
import { calculateScaledSectionLr } from '../shared/etsScoring';
import {
  evaluateSpeakingSubmission,
  evaluateWritingSubmission,
  getOrGenerateWritingQ8Ideas,
} from '../lib/agents/pipeline';
import { synthesizeOrGetCachedTts } from '../lib/agents/ttsService';
import { generateOnDemandLrDrill } from '../lib/agents/testGenerator';
import { getGenAiClient, sha256Hex } from '../lib/agents/geminiClient';
import type { LRPart, ToeicAccent, WritingQ8Mode } from '../shared/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const cliPort = process.env.PORT;
const cliClientPort = process.env.CLIENT_PORT;
const cliHttpsPort = process.env.HTTPS_PORT;
dotenv.config({ path: path.join(ROOT_DIR, '.env') });
dotenv.config({ path: path.join(ROOT_DIR, '.env.local'), override: true });
if (cliPort) process.env.PORT = cliPort;
if (cliClientPort) process.env.CLIENT_PORT = cliClientPort;
if (cliHttpsPort) process.env.HTTPS_PORT = cliHttpsPort;

initDatabase();

export const app = express();
const PORT = Number(process.env.PORT || 3002);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const CLIENT_PORT = Number(process.env.CLIENT_PORT || 5174);
const startHttpsServer = process.argv.includes('--https');

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: false }));

// Optional Cloud Access PIN Gate (only active when APP_ACCESS_PIN env var is set)
const ACCESS_PIN = (process.env.APP_ACCESS_PIN || '').trim();
if (ACCESS_PIN) {
  const expectedToken = sha256Hex(`polimi-pin:${ACCESS_PIN}`);
  const hasValidCookie = (req: express.Request): boolean => {
    const cookieHeader = req.headers.cookie || '';
    return cookieHeader.split(';').some((part) => part.trim() === `polimi_pin=${expectedToken}`);
  };

  app.post('/api/auth/pin', (req, res) => {
    const pin = String(req.body?.pin || '').trim();
    if (pin !== ACCESS_PIN) {
      return res.status(401).send('Invalid PIN. <a href="/">Try again</a>');
    }
    res.setHeader(
      'Set-Cookie',
      `polimi_pin=${expectedToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
    );
    return res.redirect('/');
  });

  app.use((req, res, next) => {
    if (req.path === '/api/health' || req.path === '/api/auth/pin' || hasValidCookie(req)) {
      return next();
    }
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'Access PIN required.' });
    }
    return res.status(200).send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Polimi TOEIC Studio — Access</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#F2F2F7;color:#111}
form{background:#fff;padding:28px;border-radius:20px;box-shadow:0 8px 30px rgba(0,0,0,.08);width:min(340px,90vw);display:flex;flex-direction:column;gap:14px}
h1{margin:0;font-size:18px}p{margin:0;font-size:13px;color:#64748b}
input{padding:12px 14px;border-radius:12px;border:1px solid #cbd5e1;font-size:16px}
button{padding:12px;border:0;border-radius:12px;background:#007AFF;color:#fff;font-weight:700;font-size:15px;cursor:pointer}</style></head>
<body><form method="POST" action="/api/auth/pin"><h1>Polimi TOEIC 4-Skills Studio</h1>
<p>Enter your study passcode to continue.</p>
<input name="pin" type="password" inputmode="numeric" placeholder="Passcode" required autofocus />
<button type="submit">Unlock Studio</button></form></body></html>`);
  });
}

app.use('/storage', express.static(STORAGE_DIR));

// 1-Tap iOS Local Root CA download endpoint (.crt served as x509 configuration profile)
app.get('/api/certs/root-ca.crt', (_req, res) => {
  const bundle = ensureLocalHttpsCerts();
  res.setHeader('Content-Type', 'application/x-x509-ca-cert');
  res.setHeader('Content-Disposition', 'attachment; filename="polimi-toeic-root-ca.crt"');
  res.sendFile(bundle.caCertPath);
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    supabaseConnected: isSupabaseEnabled(),
    lanIps: getLanIps(),
    port: PORT,
    httpsPort: HTTPS_PORT,
    clientPort: CLIENT_PORT,
    httpsEnabled: process.env.USE_HTTPS === '1' || startHttpsServer,
  });
});

// Safe manual Cloud -> Local pull endpoint (never overwrites or deletes Supabase rows)
app.post('/api/sync/supabase', async (_req, res) => {
  try {
    const result = await hydrateFromSupabase();
    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// Bootstrap: Settings + Dashboard Goal Rings + Question Bank Summary + SRS Due Count + Cost Tracker
app.get('/api/bootstrap', (_req, res) => {
  try {
    const settings = getPublicSettings();
    const dash = getDashboardAndTelemetry();
    const srsCards = listSrsMistakes();
    res.json({
      settings,
      dashboard: dash,
      srsSummary: {
        total: srsCards.length,
        dueCount: srsCards.filter((c) => c.isDue).length,
      },
      activeCheckpoints: listActiveCheckpoints(),
      testSummaries: getTestAttemptSummaries(),
      progressResetEpoch: getProgressResetEpoch(),
      network: {
        lanIps: getLanIps(),
        apiPort: PORT,
        httpsPort: HTTPS_PORT,
        clientPort: CLIENT_PORT,
      },
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Settings Vault (BYOK API key + Editable Model IDs & Thinking Levels + Polimi Target)
app.post('/api/settings', (req, res) => {
  try {
    const updated = updateSettings(req.body || {});
    res.json({ ok: true, settings: updated });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/settings/test-key', async (req, res) => {
  try {
    if (req.body?.geminiApiKey) {
      updateSettings({ geminiApiKey: String(req.body.geminiApiKey).trim() });
    }
    const settings = getPublicSettings();
    const ai = getGenAiClient();
    const ping = await ai.models.generateContent({
      model: settings.examinerModel,
      contents: 'Reply with OK',
    });
    res.json({
      ok: true,
      modelTested: settings.examinerModel,
      sampleReply: (ping.text || 'OK').slice(0, 40),
      settings,
    });
  } catch (err: unknown) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'API key verification failed.',
    });
  }
});

// Fresh start: wipe all progress to Level 0 (DB is backed up first; Settings UI asks for confirmation)
app.post('/api/progress/reset', (_req, res) => {
  try {
    res.json({ ok: true, ...resetAllProgress() });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Past Attempts Summary Endpoint (Queried by TestBriefingCard & 10-Test Pickers)
app.get('/api/attempts/summary', (req, res) => {
  const partKey = req.query.partKey ? String(req.query.partKey) : '';
  if (!partKey) {
    return res.json({ summaries: getTestAttemptSummaries() });
  }
  const summary = getTestSummary(partKey);
  res.json({ summary });
});

// Content Bank Endpoints (Supports 10 Distinct Tests per Category, Part Drills, and Custom Slices)
app.get('/api/bank/lr', (req, res) => {
  const part = req.query.part ? Number(req.query.part) : undefined;
  const preset = req.query.preset as AssembleLrOptions['preset'] | undefined;
  const partsCsv = req.query.parts ? String(req.query.parts) : undefined;
  const targetCount = req.query.count ? Number(req.query.count) : undefined;
  const testNumber = req.query.testNumber ? Number(req.query.testNumber) : 1;
  const fullMock = req.query.fullMock === '1' || preset === 'full200';

  let selectedParts: number[] | undefined;
  if (partsCsv) {
    selectedParts = partsCsv
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => n >= 1 && n <= 7);
  }

  const basePool = listLrGroups();
  const groups = assembleLrTest(basePool, {
    testNumber,
    preset,
    fullMock,
    part,
    parts: selectedParts,
    count: targetCount,
  });

  res.json({ groups, testNumber });
});

app.get('/api/bank/speaking', (req, res) => {
  const testNumber = req.query.testNumber ? Number(req.query.testNumber) : 1;
  const mode = req.query.mode ? String(req.query.mode) : undefined;
  res.json({ tasks: listSpeakingTasks(testNumber, mode), testNumber });
});

app.get('/api/bank/writing', (req, res) => {
  const testNumber = req.query.testNumber ? Number(req.query.testNumber) : 1;
  const mode = req.query.mode ? String(req.query.mode) : undefined;
  res.json({ tasks: listWritingTasks(testNumber, mode), testNumber });
});

app.get('/api/bank/teng', (req, res) => {
  const testNumber = req.query.testNumber ? Number(req.query.testNumber) : 1;
  res.json({ questions: listTengQuestions(testNumber), testNumber });
});

// Grade & Record L&R Drill or Full 2-Hour Mock (Non-linear ETS 10-990 Scaling + Auto-SRS Mistakes)
app.post('/api/lr/submit', (req, res) => {
  try {
    const {
      mode = 'drill',
      testNumber = 1,
      preset,
      answers = {},
      questions = [],
    } = req.body as {
      mode: 'drill' | 'mini' | 'mock';
      testNumber?: number;
      preset?: string;
      answers: Record<string, number>;
      questions: Array<{
        id: string;
        part: number;
        section: 'listening' | 'reading';
        stem: string;
        choices: string[];
        correctIndex: number;
        explanationIt: string;
        explanationEn: string;
      }>;
    };

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'At least one question is required to submit an L&R attempt.' });
    }

    let lCorrect = 0;
    let lTotal = 0;
    let rCorrect = 0;
    let rTotal = 0;
    const perPart: Record<number, { c: number; t: number }> = {};

    for (const q of questions) {
      const chosen = answers[q.id];
      const isRight = chosen === q.correctIndex;
      if (q.section === 'listening') {
        lTotal++;
        if (isRight) lCorrect++;
      } else {
        rTotal++;
        if (isRight) rCorrect++;
      }
      perPart[q.part] = perPart[q.part] || { c: 0, t: 0 };
      perPart[q.part].t++;
      if (isRight) perPart[q.part].c++;

      if (!isRight) {
        const userChoiceText =
          chosen !== undefined && q.choices[chosen] ? q.choices[chosen] : '(Unanswered)';
        upsertSrsMistake({
          dedupKey: sha256Hex(`lr:${q.stem}`),
          sourceType: 'lr_question',
          partLabel: `L&R Part ${q.part}`,
          frontPrompt: q.stem,
          userMistake: userChoiceText,
          correctTarget: q.choices[q.correctIndex] || '',
          explanationIt: q.explanationIt,
          explanationEn: q.explanationEn,
        });
      }
    }

    for (const [partStr, stat] of Object.entries(perPart)) {
      recordPartAccuracy(`LR_P${partStr}`, stat.c, stat.t);
    }

    const listeningScaled =
      lTotal > 0 ? calculateScaledSectionLr('listening', lCorrect, lTotal) : null;
    const readingScaled =
      rTotal > 0 ? calculateScaledSectionLr('reading', rCorrect, rTotal) : null;
    const totalScaled =
      listeningScaled != null && readingScaled != null
        ? listeningScaled + readingScaled
        : (listeningScaled ?? readingScaled ?? 10) * 2;

    const tNum = Math.max(1, Math.min(10, Number(testNumber) || 1));
    const isListenOnlyMini = preset === 'listening_mini10' || preset === 'listening_mini';
    const isReadOnlyMini = preset === 'reading_mini10' || preset === 'reading_mini';
    const partKey =
      mode === 'mock'
        ? `LR_MOCK_TEST_${tNum}`
        : preset === 'listening_mini10'
        ? `LR_LISTEN_MINI10_TEST_${tNum}`
        : preset === 'reading_mini10'
        ? `LR_READ_MINI10_TEST_${tNum}`
        : preset === 'listening_mini'
        ? `LR_LISTEN_MINI_TEST_${tNum}`
        : preset === 'reading_mini'
        ? `LR_READ_MINI_TEST_${tNum}`
        : mode === 'mini' || preset === 'mini25' || preset === 'mini50'
        ? `LR_MINI_TEST_${tNum}`
        : `LR_DRILL_${questions.length}`;
    const recordedScaled = isListenOnlyMini
      ? listeningScaled ?? 5
      : isReadOnlyMini
      ? readingScaled ?? 5
      : totalScaled;
    const recordedMaxScaled = isListenOnlyMini || isReadOnlyMini ? 495 : 990;

    const attemptId = crypto.randomUUID();
    recordExamAttempt({
      id: attemptId,
      examType: mode === 'mock' ? 'lr_mock' : 'lr_drill',
      partKey,
      rawScore: lCorrect + rCorrect,
      maxRawScore: questions.length,
      scaledScore: recordedScaled,
      maxScaledScore: recordedMaxScaled,
      listeningScaled,
      readingScaled,
    });

    res.json({
      ok: true,
      attemptId,
      partKey,
      listeningCorrect: lCorrect,
      listeningTotal: lTotal,
      listeningScaled,
      readingCorrect: rCorrect,
      readingTotal: rTotal,
      readingScaled,
      totalScaled,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Submit Polimi TENG Sprint (30 Q / 15 min, Pass >= 24/30)
app.post('/api/teng/submit', (req, res) => {
  const { rawCorrect = 0, total = 30, testNumber = 1 } = req.body || {};
  const safeTotal = Math.max(1, Math.min(100, Number(total) || 30));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Number(rawCorrect) || 0));
  const tNum = Math.max(1, Math.min(10, Number(testNumber) || 1));
  const partKey = `TENG_TEST_${tNum}`;
  recordPartAccuracy('TENG', safeCorrect, safeTotal);
  recordExamAttempt({
    id: crypto.randomUUID(),
    examType: 'teng',
    partKey,
    rawScore: safeCorrect,
    maxRawScore: safeTotal,
    scaledScore: safeCorrect,
    maxScaledScore: safeTotal,
  });
  res.json({ ok: true, partKey, passedOfa: safeCorrect >= 24 });
});

// Submit Speaking Exam Mock or Mini (Composite 0-200 Scaled)
app.post('/api/speaking/submit', (req, res) => {
  const { mode = 'mock', testNumber = 1, scaledScore = 0, rawScore = 0, maxRawScore = 33 } = req.body || {};
  const tNum = Math.max(1, Math.min(10, Number(testNumber) || 1));
  const partKey = mode === 'mock' ? `SPK_MOCK_TEST_${tNum}` : `SPK_MINI_TEST_${tNum}`;
  recordExamAttempt({
    id: crypto.randomUUID(),
    examType: 'speaking',
    partKey,
    rawScore: Number(rawScore),
    maxRawScore: Number(maxRawScore),
    scaledScore: Number(scaledScore),
    maxScaledScore: 200,
  });
  res.json({ ok: true, partKey });
});

// Submit Writing Exam Mock or Mini (Composite 0-200 Scaled)
app.post('/api/writing/submit', (req, res) => {
  const { mode = 'mock', testNumber = 1, scaledScore = 0, rawScore = 0, maxRawScore = 28 } = req.body || {};
  const tNum = Math.max(1, Math.min(10, Number(testNumber) || 1));
  const partKey = mode === 'mock' ? `WRT_MOCK_TEST_${tNum}` : `WRT_MINI_TEST_${tNum}`;
  recordExamAttempt({
    id: crypto.randomUUID(),
    examType: 'writing',
    partKey,
    rawScore: Number(rawScore),
    maxRawScore: Number(maxRawScore),
    scaledScore: Number(scaledScore),
    maxScaledScore: 200,
  });
  res.json({ ok: true, partKey });
});

// Submit Complete 4-Skills Exam (Full ~3.5h or 30-Min 4-Skills Mini-Test)
app.post('/api/complete/submit', (req, res) => {
  const {
    testNumber = 1,
    variant = 'full',
    lrScore = 0,
    listeningScaled = null,
    readingScaled = null,
    speakingScore = 0,
    writingScore = 0,
    tengScore = 0,
  } = req.body || {};
  const tNum = Math.max(1, Math.min(10, Number(testNumber) || 1));
  const isMini30 = variant === 'mini30';
  const partKey = isMini30 ? `FULL_MINI30_TEST_${tNum}` : `FULL_COMPLETE_TEST_${tNum}`;
  const combinedScaled = Number(lrScore) + Number(speakingScore) + Number(writingScore);
  recordExamAttempt({
    id: crypto.randomUUID(),
    examType: isMini30 ? 'complete_mini30' : 'complete_full',
    partKey,
    rawScore: Number(tengScore),
    maxRawScore: isMini30 ? 28 : 30,
    scaledScore: combinedScaled,
    maxScaledScore: 1390,
    listeningScaled: listeningScaled !== null ? Number(listeningScaled) : null,
    readingScaled: readingScaled !== null ? Number(readingScaled) : null,
    metadata: { variant, speakingScore, writingScore, tengScore, lrScore },
  });
  res.json({ ok: true, partKey, combinedScaled });
});

// 4-Stage Multi-Agent Speaking Evaluation Endpoint
app.post('/api/evaluate/speaking', async (req, res) => {
  try {
    const {
      taskId,
      audioBase64,
      mimeType = 'audio/mp4',
      durationSec = 0,
      rmsDb,
      silenceRatio,
      clippingDetected,
      isFullMock = false,
    } = req.body || {};

    const task = findSpeakingTaskById(String(taskId || ''));
    if (!task) {
      return res.status(404).json({ error: 'Speaking task not found.' });
    }

    const audioBuffer = Buffer.from(String(audioBase64 || ''), 'base64');

    // Persist local recording file in storage/recordings/
    if (audioBuffer.byteLength >= 1200) {
      const ext = mimeType.includes('mp4') || mimeType.includes('aac') ? 'm4a' : 'webm';
      const recFile = `${task.id}-${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(RECORDINGS_DIR, recFile), audioBuffer);
    }

    const evaluation = await evaluateSpeakingSubmission({
      task,
      audioBuffer,
      mimeType,
      durationSec: Number(durationSec),
      rmsDb: rmsDb !== undefined ? Number(rmsDb) : undefined,
      silenceRatio: silenceRatio !== undefined ? Number(silenceRatio) : undefined,
      clippingDetected: Boolean(clippingDetected),
      isFullMock: Boolean(isFullMock),
    });

    res.json({ ok: true, evaluation });
  } catch (err: unknown) {
    const e = err as Error & { code?: string; stage0?: unknown };
    const status = e.code === 'STAGE0_BLOCKED' || e.code === 'MISSING_API_KEY' ? 400 : 500;
    res.status(status).json({
      error: e.message || 'Speaking evaluation failed.',
      code: e.code,
      stage0: e.stage0,
    });
  }
});

// 4-Stage Multi-Agent Writing Evaluation Endpoint
app.post('/api/evaluate/writing', async (req, res) => {
  try {
    const { taskId, text = '', isFullMock = false, writingMode } = req.body || {};
    const task = findWritingTaskById(String(taskId || ''));
    if (!task) {
      return res.status(404).json({ error: 'Writing task not found.' });
    }

    const validModes = new Set(['warmup150', 'guided300', 'free300']);
    const safeMode: WritingQ8Mode | undefined = validModes.has(String(writingMode))
      ? (String(writingMode) as WritingQ8Mode)
      : undefined;

    const evaluation = await evaluateWritingSubmission({
      task,
      text: String(text),
      isFullMock: Boolean(isFullMock),
      writingMode: safeMode,
    });

    res.json({ ok: true, evaluation });
  } catch (err: unknown) {
    const e = err as Error & { code?: string; stage0?: unknown };
    const status = e.code === 'STAGE0_BLOCKED' || e.code === 'MISSING_API_KEY' ? 400 : 500;
    res.status(status).json({
      error: e.message || 'Writing evaluation failed.',
      code: e.code,
      stage0: e.stage0,
    });
  }
});

// Cached Q8 Brainstorming Ideas Helper ($0 SQLite cache hit; 1 tiny flash-lite call on first miss)
app.post('/api/writing/ideas', async (req, res) => {
  try {
    const { taskId } = req.body || {};
    const task = findWritingTaskById(String(taskId || ''));
    if (!task || task.questionNumber !== 8) {
      return res.status(404).json({ error: 'Writing Q8 task not found.' });
    }
    const ideas = await getOrGenerateWritingQ8Ideas(task);
    res.json({ ok: true, ideas });
  } catch (err: unknown) {
    const e = err as Error & { code?: string };
    res.status(e.code === 'MISSING_API_KEY' ? 400 : 500).json({
      error: e.message || 'Could not generate essay ideas.',
      code: e.code,
    });
  }
});

// Cached Multi-Accent TTS Audio Synthesis
app.post('/api/tts', async (req, res) => {
  try {
    const { script = '', accent = 'US' } = req.body as {
      script: string;
      accent?: ToeicAccent;
    };
    if (!script.trim()) {
      return res.status(400).json({ error: 'Missing TTS script.' });
    }
    const result = await synthesizeOrGetCachedTts({ script, accent });
    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    const e = err as Error & { code?: string };
    res.status(e.code === 'MISSING_API_KEY' ? 400 : 500).json({
      error: e.message || 'TTS generation failed.',
      code: e.code,
    });
  }
});

// On-Demand AI Question Generator
app.post('/api/generate/lr', async (req, res) => {
  try {
    const { part = 5, topic = '' } = req.body || {};
    const groups = await generateOnDemandLrDrill({
      part: Number(part) as LRPart,
      topic: String(topic),
    });
    res.json({ ok: true, groups });
  } catch (err: unknown) {
    const e = err as Error & { code?: string };
    res.status(e.code === 'MISSING_API_KEY' ? 400 : 500).json({
      error: e.message || 'Question generation failed.',
      code: e.code,
    });
  }
});

// SRS Mistake Notebook Endpoints
app.get('/api/srs', (_req, res) => {
  res.json({ cards: listSrsMistakes() });
});

app.post('/api/srs/:id/review', (req, res) => {
  const id = Number(req.params.id);
  const rating = req.body?.rating || 'good';
  const validRatings = new Set(['again', 'hard', 'good', 'easy']);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid SRS card ID.' });
  }
  if (!validRatings.has(rating)) {
    return res.status(400).json({ error: 'Invalid SRS rating value.' });
  }
  reviewSrsMistake(id, rating);
  res.json({ ok: true, cards: listSrsMistakes() });
});

// Mid-Exam Auto-Save & Resume Checkpoints (SQLite synced across iPhone & Desktop)
app.get('/api/checkpoints/:key', (req, res) => {
  const cp = getSessionCheckpoint(req.params.key);
  res.json({ checkpoint: cp });
});

app.put('/api/checkpoints/:key', (req, res) => {
  try {
    const { moduleKind = 'lr', label = 'In-Progress Session', state = {} } = req.body || {};
    upsertSessionCheckpoint({
      sessionKey: req.params.key,
      moduleKind,
      label: String(label),
      state,
    });
    res.json({ ok: true });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.delete('/api/checkpoints/:key', (req, res) => {
  deleteSessionCheckpoint(req.params.key);
  res.json({ ok: true, activeCheckpoints: listActiveCheckpoints() });
});

// Clean JSON error handler for malformed request bodies
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 400) {
    return res.status(400).json({ error: 'Invalid JSON request payload.' });
  }
  next(err);
});

// Serve built PWA static bundle in production mode
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/storage')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (process.env.VITEST !== '1') {
  hydrateFromSupabase()
    .catch(() => {})
    .finally(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`[api] HTTP server bound to http://0.0.0.0:${PORT}`);
      });

      if (startHttpsServer) {
        const tls = ensureLocalHttpsCerts();
        https
          .createServer(
            {
              key: fs.readFileSync(tls.serverKeyPath),
              cert: fs.readFileSync(tls.serverCertPath),
            },
            app
          )
          .listen(HTTPS_PORT, '0.0.0.0', () => {
            console.log(`[api] HTTPS PWA server bound to https://0.0.0.0:${HTTPS_PORT}`);
          });
      }
    });
}
