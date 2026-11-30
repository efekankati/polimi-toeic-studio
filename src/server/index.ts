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
  STORAGE_DIR,
  RECORDINGS_DIR,
  getPublicSettings,
  updateSettings,
  listLrGroups,
  listSpeakingTasks,
  listWritingTasks,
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
} from './db';
import { ensureLocalHttpsCerts, getLanIps } from './certs';
import { calculateScaledSectionLr } from '../shared/etsScoring';
import {
  evaluateSpeakingSubmission,
  evaluateWritingSubmission,
} from '../lib/agents/pipeline';
import { synthesizeOrGetCachedTts } from '../lib/agents/ttsService';
import { generateOnDemandLrDrill } from '../lib/agents/testGenerator';
import { getGenAiClient, sha256Hex } from '../lib/agents/geminiClient';
import type { LRPart, ToeicAccent } from '../shared/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(ROOT_DIR, '.env') });
dotenv.config({ path: path.join(ROOT_DIR, '.env.local'), override: true });

initDatabase();

export const app = express();
const PORT = Number(process.env.PORT || 3002);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const CLIENT_PORT = Number(process.env.CLIENT_PORT || 5174);
const startHttpsServer = process.argv.includes('--https');

app.use(cors());
app.use(express.json({ limit: '25mb' }));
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
    lanIps: getLanIps(),
    port: PORT,
    httpsPort: HTTPS_PORT,
    clientPort: CLIENT_PORT,
    httpsEnabled: process.env.USE_HTTPS === '1' || startHttpsServer,
  });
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

// Content Bank Endpoints (Supports Part Drills, Mini-Tests, Custom Mixes, and Full 200Q Mock)
app.get('/api/bank/lr', (req, res) => {
  const part = req.query.part ? Number(req.query.part) : undefined;
  const preset = req.query.preset ? String(req.query.preset) : undefined;
  const partsCsv = req.query.parts ? String(req.query.parts) : undefined;
  const targetCount = req.query.count ? Number(req.query.count) : undefined;

  const assembleByBlueprint = (blueprint: Record<number, number>, tag: string) => {
    const baseGroups = listLrGroups();
    const assembled: ReturnType<typeof listLrGroups> = [];
    let qGlobal = 1;

    for (const p of [1, 2, 3, 4, 5, 6, 7] as const) {
      const needed = blueprint[p] || 0;
      if (needed <= 0) continue;
      const pool = baseGroups.filter((g) => g.part === p);
      if (!pool.length) continue;
      let collected = 0;
      let cycle = 0;
      while (collected < needed) {
        const template = pool[cycle % pool.length];
        cycle++;
        const remaining = needed - collected;
        const slicedQs = template.questions.slice(0, remaining).map((q) => {
          const num = qGlobal++;
          return {
            ...q,
            id: `${q.id}-${tag}-${num}`,
            questionNumber: num,
          };
        });
        assembled.push({
          ...template,
          id: `${template.id}-${tag}-${cycle}`,
          questions: slicedQs,
        });
        collected += slicedQs.length;
      }
    }
    return assembled;
  };

  let groups = listLrGroups(part);

  if (req.query.fullMock === '1' || preset === 'full200') {
    groups = assembleByBlueprint(
      { 1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54 },
      'mock200'
    );
  } else if (preset === 'mini25') {
    // 15-Minute Balanced 4-Part / 7-Part Quick Mini-Test (25 Q)
    groups = assembleByBlueprint(
      { 1: 2, 2: 5, 3: 3, 4: 3, 5: 5, 6: 4, 7: 3 },
      'mini25'
    );
  } else if (preset === 'mini50') {
    // 30-Minute Quarter/Half Diagnostic Mini-Test (50 Q)
    groups = assembleByBlueprint(
      { 1: 3, 2: 8, 3: 9, 4: 6, 5: 10, 6: 4, 7: 10 },
      'mini50'
    );
  } else if (preset === 'listening_mini') {
    groups = assembleByBlueprint(
      { 1: 3, 2: 7, 3: 9, 4: 6, 5: 0, 6: 0, 7: 0 },
      'lmini25'
    );
  } else if (preset === 'reading_mini') {
    groups = assembleByBlueprint(
      { 1: 0, 2: 0, 3: 0, 4: 0, 5: 10, 6: 4, 7: 11 },
      'rmini25'
    );
  } else if (partsCsv) {
    const selectedParts = partsCsv
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => n >= 1 && n <= 7);
    const total = Math.max(5, Math.min(100, targetCount || 20));
    const perPart = Math.max(1, Math.floor(total / Math.max(1, selectedParts.length)));
    const bp: Record<number, number> = {};
    selectedParts.forEach((p, idx) => {
      bp[p] = idx === selectedParts.length - 1 ? total - perPart * idx : perPart;
    });
    groups = assembleByBlueprint(bp, 'custom');
  }

  res.json({ groups });
});

app.get('/api/bank/speaking', (_req, res) => {
  res.json({ tasks: listSpeakingTasks() });
});

app.get('/api/bank/writing', (_req, res) => {
  res.json({ tasks: listWritingTasks() });
});

app.get('/api/bank/teng', (_req, res) => {
  res.json({ questions: listTengQuestions() });
});

// Grade & Record L&R Drill or Full 2-Hour Mock (Non-linear ETS 10-990 Scaling + Auto-SRS Mistakes)
app.post('/api/lr/submit', (req, res) => {
  try {
    const { mode = 'drill', answers = {}, questions = [] } = req.body as {
      mode: 'drill' | 'mock';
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

    const attemptId = crypto.randomUUID();
    recordExamAttempt({
      id: attemptId,
      examType: mode === 'mock' ? 'lr_mock' : 'lr_drill',
      partKey: mode === 'mock' ? 'LR_FULL' : `LR_DRILL_${questions.length}`,
      rawScore: lCorrect + rCorrect,
      maxRawScore: questions.length,
      scaledScore: totalScaled,
      maxScaledScore: 990,
      listeningScaled,
      readingScaled,
    });

    res.json({
      ok: true,
      attemptId,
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
  const { rawCorrect = 0, total = 30 } = req.body || {};
  recordPartAccuracy('TENG', Number(rawCorrect), Number(total));
  recordExamAttempt({
    id: crypto.randomUUID(),
    examType: 'teng',
    partKey: 'TENG_SPRINT',
    rawScore: Number(rawCorrect),
    maxRawScore: Number(total),
    scaledScore: Number(rawCorrect),
    maxScaledScore: Number(total),
  });
  res.json({ ok: true, passedOfa: Number(rawCorrect) >= 24 });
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

    const task = listSpeakingTasks().find((t) => t.id === taskId);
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
    const { taskId, text = '', isFullMock = false } = req.body || {};
    const task = listWritingTasks().find((t) => t.id === taskId);
    if (!task) {
      return res.status(404).json({ error: 'Writing task not found.' });
    }

    const evaluation = await evaluateWritingSubmission({
      task,
      text: String(text),
      isFullMock: Boolean(isFullMock),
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
  const rating = req.body?.rating || 'good';
  reviewSrsMistake(Number(req.params.id), rating);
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
}
