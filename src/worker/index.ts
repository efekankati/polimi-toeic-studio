import crypto from 'node:crypto';
import type { LRPart, SpeakingTaskSpec, ToeicAccent, WritingQ8Mode, WritingTaskSpec } from '../shared/types';
import { calculateScaledSectionLr } from '../shared/etsScoring';
import { SEED_LR_GROUPS } from '../server/seedBank';
import { assembleLrTest, type AssembleLrOptions } from '../server/banks/lrPacks';
import { getSpeakingPracticeTasks, getSpeakingTasksForTest } from '../server/banks/speakingPacks';
import { getWritingPracticeTasks, getWritingTasksForTest } from '../server/banks/writingPacks';
import { getTengQuestionsForTest } from '../server/banks/tengPacks';
import {
  type WorkerEnv,
  buildTestAttemptSummariesFromRows,
  deleteSessionCheckpoint,
  getDashboardAndTelemetry,
  getProgressResetEpoch,
  getPublicSettings,
  getSessionCheckpoint,
  getTestAttemptSummaries,
  isSupabaseConfigured,
  listActiveCheckpoints,
  listSrsMistakes,
  recordExamAttempt,
  recordPartAccuracy,
  resetAllProgress,
  reviewSrsMistake,
  updateSettings,
  upsertSessionCheckpoint,
  upsertSrsMistake,
} from './supabaseStore';
import {
  evaluateSpeakingWorker,
  evaluateWritingWorker,
  generateOnDemandLrDrillWorker,
  getOrGenerateWritingQ8IdeasWorker,
  getWorkerGenAiClient,
  sha256Hex,
  synthesizeTtsWorker,
} from './aiPipeline';

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function findSpeakingTaskById(taskId: string): SpeakingTaskSpec | undefined {
  if (!taskId) return undefined;
  const fromPractice = getSpeakingPracticeTasks().find((t) => t.id === taskId);
  if (fromPractice) return fromPractice;
  for (let n = 1; n <= 10; n++) {
    const fromMock = getSpeakingTasksForTest(n, 'mock').find((t) => t.id === taskId);
    if (fromMock) return fromMock;
    const fromMini = getSpeakingTasksForTest(n, 'mini').find((t) => t.id === taskId);
    if (fromMini) return fromMini;
  }
  return undefined;
}

function findWritingTaskById(taskId: string): WritingTaskSpec | undefined {
  if (!taskId) return undefined;
  const fromPractice = getWritingPracticeTasks().find((t) => t.id === taskId);
  if (fromPractice) return fromPractice;
  for (let n = 1; n <= 10; n++) {
    const fromMock = getWritingTasksForTest(n, 'mock').find((t) => t.id === taskId);
    if (fromMock) return fromMock;
    const fromMini = getWritingTasksForTest(n, 'mini').find((t) => t.id === taskId);
    if (fromMini) return fromMini;
  }
  return undefined;
}

function getExpectedPinToken(pin: string): string {
  return sha256Hex(`polimi-toeic-pin:${pin}`);
}

function isRequestUnlocked(request: Request, pin: string): boolean {
  if (!pin) return true;
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)polimi_pin=([^;]+)/);
  return Boolean(match && match[1] === getExpectedPinToken(pin));
}

async function readJsonBody<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new SyntaxError('Invalid JSON request payload.');
  }
}

async function handleApi(request: Request, env: WorkerEnv, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const pathname = url.pathname;
  const pin = (env.APP_ACCESS_PIN || '').trim();

  // CORS preflight
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      },
    });
  }

  // Health endpoint (always public)
  if (method === 'GET' && pathname === '/api/health') {
    return json({
      ok: true,
      runtime: 'cloudflare-worker',
      supabaseConnected: isSupabaseConfigured(env),
      pinProtected: Boolean(pin),
      httpsEnabled: true,
    });
  }

  // Optional PIN auth endpoints
  if (method === 'GET' && pathname === '/api/auth/status') {
    return json({
      pinProtected: Boolean(pin),
      unlocked: isRequestUnlocked(request, pin),
    });
  }

  if (method === 'POST' && pathname === '/api/auth/unlock') {
    if (!pin) return json({ ok: true, unlocked: true });
    const body = await readJsonBody<{ pin?: string }>(request);
    if (String(body.pin || '').trim() !== pin) {
      return json({ ok: false, error: 'Incorrect passcode.' }, 401);
    }
    const token = getExpectedPinToken(pin);
    return json(
      { ok: true, unlocked: true },
      200,
      {
        'Set-Cookie': `polimi_pin=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=2592000`,
      }
    );
  }

  // Enforce PIN gate if APP_ACCESS_PIN is configured
  if (pin && !isRequestUnlocked(request, pin)) {
    return json({ error: 'Passcode required.', code: 'PIN_REQUIRED' }, 401);
  }

  // Bootstrap
  if (method === 'GET' && pathname === '/api/bootstrap') {
    const [settings, dashFull, srsCards, activeCheckpoints, progressResetEpoch] = await Promise.all([
      getPublicSettings(env),
      getDashboardAndTelemetry(env),
      listSrsMistakes(env),
      listActiveCheckpoints(env),
      getProgressResetEpoch(env),
    ]);
    const { allAttemptsForSummaries, ...dashboard } = dashFull;
    const testSummaries = buildTestAttemptSummariesFromRows(allAttemptsForSummaries);
    return json({
      settings,
      dashboard,
      srsSummary: {
        total: srsCards.length,
        dueCount: srsCards.filter((c) => c.isDue).length,
      },
      activeCheckpoints,
      testSummaries,
      progressResetEpoch,
      network: {
        lanIps: [],
        apiPort: 443,
        httpsPort: 443,
        clientPort: 443,
      },
    });
  }

  // Settings
  if (method === 'POST' && pathname === '/api/settings') {
    const body = await readJsonBody(request);
    const updated = await updateSettings(env, body || {});
    return json({ ok: true, settings: updated });
  }

  if (method === 'POST' && pathname === '/api/settings/test-key') {
    try {
      const body = await readJsonBody<{ geminiApiKey?: string }>(request);
      if (body?.geminiApiKey) {
        await updateSettings(env, { geminiApiKey: String(body.geminiApiKey).trim() });
      }
      const settings = await getPublicSettings(env);
      const ai = await getWorkerGenAiClient(env);
      const ping = await ai.models.generateContent({
        model: settings.examinerModel,
        contents: 'Reply with OK',
      });
      return json({
        ok: true,
        modelTested: settings.examinerModel,
        sampleReply: (ping.text || 'OK').slice(0, 40),
        settings,
      });
    } catch (err: unknown) {
      return json(
        { ok: false, error: err instanceof Error ? err.message : 'API key verification failed.' },
        400
      );
    }
  }

  // Reset all progress
  if (method === 'POST' && pathname === '/api/progress/reset') {
    const res = await resetAllProgress(env);
    return json({ ok: true, ...res });
  }

  // Past attempt summaries
  if (method === 'GET' && pathname === '/api/attempts/summary') {
    const partKey = url.searchParams.get('partKey') || '';
    const summaries = await getTestAttemptSummaries(env);
    if (!partKey) return json({ summaries });
    return json({ summary: summaries[partKey] || null });
  }

  // Content Banks (100% pure TypeScript pools — zero SQLite)
  if (method === 'GET' && pathname === '/api/bank/lr') {
    const partParam = url.searchParams.get('part');
    const part = partParam ? Number(partParam) : undefined;
    const preset = (url.searchParams.get('preset') || undefined) as AssembleLrOptions['preset'];
    const partsCsv = url.searchParams.get('parts') || undefined;
    const countParam = url.searchParams.get('count');
    const targetCount = countParam ? Number(countParam) : undefined;
    const testNumber = Number(url.searchParams.get('testNumber') || 1);
    const fullMock = url.searchParams.get('fullMock') === '1' || preset === 'full200';

    let selectedParts: number[] | undefined;
    if (partsCsv) {
      selectedParts = partsCsv
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => n >= 1 && n <= 7);
    }

    const groups = assembleLrTest(SEED_LR_GROUPS, {
      testNumber,
      preset,
      fullMock,
      part,
      parts: selectedParts,
      count: targetCount,
    });
    return json({ groups, testNumber });
  }

  if (method === 'GET' && pathname === '/api/bank/speaking') {
    const testNumber = Number(url.searchParams.get('testNumber') || 1);
    const mode = url.searchParams.get('mode') || undefined;
    const tasks = mode === 'practice' ? getSpeakingPracticeTasks() : getSpeakingTasksForTest(testNumber, mode);
    return json({ tasks, testNumber });
  }

  if (method === 'GET' && pathname === '/api/bank/writing') {
    const testNumber = Number(url.searchParams.get('testNumber') || 1);
    const mode = url.searchParams.get('mode') || undefined;
    const tasks = mode === 'practice' ? getWritingPracticeTasks() : getWritingTasksForTest(testNumber, mode);
    return json({ tasks, testNumber });
  }

  if (method === 'GET' && pathname === '/api/bank/teng') {
    const testNumber = Number(url.searchParams.get('testNumber') || 1);
    return json({ questions: getTengQuestionsForTest(testNumber), testNumber });
  }

  // Submit L&R
  if (method === 'POST' && pathname === '/api/lr/submit') {
    const body = await readJsonBody<{
      mode?: 'drill' | 'mini' | 'mock';
      testNumber?: number;
      preset?: string;
      answers?: Record<string, number>;
      questions?: Array<{
        id: string;
        part: number;
        section: 'listening' | 'reading';
        stem: string;
        choices: string[];
        correctIndex: number;
        explanationIt: string;
        explanationEn: string;
      }>;
    }>(request);

    const { mode = 'drill', testNumber = 1, preset, answers = {}, questions = [] } = body;
    if (!Array.isArray(questions) || questions.length === 0) {
      return json({ error: 'At least one question is required to submit an L&R attempt.' }, 400);
    }

    let lCorrect = 0;
    let lTotal = 0;
    let rCorrect = 0;
    let rTotal = 0;
    const perPart: Record<number, { c: number; t: number }> = {};
    const srsOps: Promise<void>[] = [];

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
        srsOps.push(
          upsertSrsMistake(env, {
            dedupKey: sha256Hex(`lr:${q.stem}`),
            sourceType: 'lr_question',
            partLabel: `L&R Part ${q.part}`,
            frontPrompt: q.stem,
            userMistake: userChoiceText,
            correctTarget: q.choices[q.correctIndex] || '',
            explanationIt: q.explanationIt,
            explanationEn: q.explanationEn,
          })
        );
      }
    }

    const listeningScaled = lTotal > 0 ? calculateScaledSectionLr('listening', lCorrect, lTotal) : null;
    const readingScaled = rTotal > 0 ? calculateScaledSectionLr('reading', rCorrect, rTotal) : null;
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
    await Promise.all([
      ...srsOps,
      ...Object.entries(perPart).map(([partStr, stat]) =>
        recordPartAccuracy(env, `LR_P${partStr}`, stat.c, stat.t)
      ),
      recordExamAttempt(env, {
        id: attemptId,
        examType: mode === 'mock' ? 'lr_mock' : 'lr_drill',
        partKey,
        rawScore: lCorrect + rCorrect,
        maxRawScore: questions.length,
        scaledScore: recordedScaled,
        maxScaledScore: recordedMaxScaled,
        listeningScaled,
        readingScaled,
      }),
    ]);

    return json({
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
  }

  // Submit TENG
  if (method === 'POST' && pathname === '/api/teng/submit') {
    const body = await readJsonBody<{ rawCorrect?: number; total?: number; testNumber?: number }>(request);
    const safeTotal = Math.max(1, Math.min(100, Number(body.total) || 30));
    const safeCorrect = Math.max(0, Math.min(safeTotal, Number(body.rawCorrect) || 0));
    const tNum = Math.max(1, Math.min(10, Number(body.testNumber) || 1));
    const partKey = `TENG_TEST_${tNum}`;
    await Promise.all([
      recordPartAccuracy(env, 'TENG', safeCorrect, safeTotal),
      recordExamAttempt(env, {
        id: crypto.randomUUID(),
        examType: 'teng',
        partKey,
        rawScore: safeCorrect,
        maxRawScore: safeTotal,
        scaledScore: safeCorrect,
        maxScaledScore: safeTotal,
      }),
    ]);
    return json({ ok: true, partKey, passedOfa: safeCorrect >= 24 });
  }

  // Submit Speaking
  if (method === 'POST' && pathname === '/api/speaking/submit') {
    const body = await readJsonBody<{
      mode?: string;
      testNumber?: number;
      scaledScore?: number;
      rawScore?: number;
      maxRawScore?: number;
    }>(request);
    const tNum = Math.max(1, Math.min(10, Number(body.testNumber) || 1));
    const partKey = (body.mode || 'mock') === 'mock' ? `SPK_MOCK_TEST_${tNum}` : `SPK_MINI_TEST_${tNum}`;
    await recordExamAttempt(env, {
      id: crypto.randomUUID(),
      examType: 'speaking',
      partKey,
      rawScore: Number(body.rawScore || 0),
      maxRawScore: Number(body.maxRawScore || 33),
      scaledScore: Number(body.scaledScore || 0),
      maxScaledScore: 200,
    });
    return json({ ok: true, partKey });
  }

  // Submit Writing
  if (method === 'POST' && pathname === '/api/writing/submit') {
    const body = await readJsonBody<{
      mode?: string;
      testNumber?: number;
      scaledScore?: number;
      rawScore?: number;
      maxRawScore?: number;
    }>(request);
    const tNum = Math.max(1, Math.min(10, Number(body.testNumber) || 1));
    const partKey = (body.mode || 'mock') === 'mock' ? `WRT_MOCK_TEST_${tNum}` : `WRT_MINI_TEST_${tNum}`;
    await recordExamAttempt(env, {
      id: crypto.randomUUID(),
      examType: 'writing',
      partKey,
      rawScore: Number(body.rawScore || 0),
      maxRawScore: Number(body.maxRawScore || 28),
      scaledScore: Number(body.scaledScore || 0),
      maxScaledScore: 200,
    });
    return json({ ok: true, partKey });
  }

  // Submit Complete 4-Skills Exam (Full or 30-Min Mini)
  if (method === 'POST' && pathname === '/api/complete/submit') {
    const body = await readJsonBody<{
      testNumber?: number;
      variant?: string;
      lrScore?: number;
      listeningScaled?: number | null;
      readingScaled?: number | null;
      speakingScore?: number;
      writingScore?: number;
      tengScore?: number;
    }>(request);
    const tNum = Math.max(1, Math.min(10, Number(body.testNumber) || 1));
    const isMini30 = body.variant === 'mini30';
    const partKey = isMini30 ? `FULL_MINI30_TEST_${tNum}` : `FULL_COMPLETE_TEST_${tNum}`;
    const combinedScaled =
      Number(body.lrScore || 0) + Number(body.speakingScore || 0) + Number(body.writingScore || 0);

    await recordExamAttempt(env, {
      id: crypto.randomUUID(),
      examType: isMini30 ? 'complete_mini30' : 'complete_full',
      partKey,
      rawScore: Number(body.tengScore || 0),
      maxRawScore: isMini30 ? 28 : 30,
      scaledScore: combinedScaled,
      maxScaledScore: 1390,
      listeningScaled: body.listeningScaled !== undefined && body.listeningScaled !== null ? Number(body.listeningScaled) : null,
      readingScaled: body.readingScaled !== undefined && body.readingScaled !== null ? Number(body.readingScaled) : null,
      metadata: {
        variant: body.variant || 'full',
        speakingScore: body.speakingScore || 0,
        writingScore: body.writingScore || 0,
        tengScore: body.tengScore || 0,
        lrScore: body.lrScore || 0,
      },
    });
    return json({ ok: true, partKey, combinedScaled });
  }

  // 4-Stage Multi-Agent Speaking Evaluation
  if (method === 'POST' && pathname === '/api/evaluate/speaking') {
    try {
      const body = await readJsonBody<{
        taskId?: string;
        audioBase64?: string;
        mimeType?: string;
        durationSec?: number;
        rmsDb?: number;
        silenceRatio?: number;
        clippingDetected?: boolean;
        isFullMock?: boolean;
      }>(request);
      const task = findSpeakingTaskById(String(body.taskId || ''));
      if (!task) return json({ error: 'Speaking task not found.' }, 404);

      const audioBuffer = Buffer.from(String(body.audioBase64 || ''), 'base64');
      const evaluation = await evaluateSpeakingWorker(env, {
        task,
        audioBuffer,
        mimeType: body.mimeType || 'audio/mp4',
        durationSec: Number(body.durationSec || 0),
        rmsDb: body.rmsDb !== undefined ? Number(body.rmsDb) : undefined,
        silenceRatio: body.silenceRatio !== undefined ? Number(body.silenceRatio) : undefined,
        clippingDetected: Boolean(body.clippingDetected),
        isFullMock: Boolean(body.isFullMock),
      });
      return json({ ok: true, evaluation });
    } catch (err: unknown) {
      const e = err as Error & { code?: string; stage0?: unknown };
      const status = e.code === 'STAGE0_BLOCKED' || e.code === 'MISSING_API_KEY' ? 400 : 500;
      return json({ error: e.message || 'Speaking evaluation failed.', code: e.code, stage0: e.stage0 }, status);
    }
  }

  // 4-Stage Multi-Agent Writing Evaluation
  if (method === 'POST' && pathname === '/api/evaluate/writing') {
    try {
      const body = await readJsonBody<{
        taskId?: string;
        text?: string;
        isFullMock?: boolean;
        writingMode?: string;
      }>(request);
      const task = findWritingTaskById(String(body.taskId || ''));
      if (!task) return json({ error: 'Writing task not found.' }, 404);

      const validModes = new Set(['warmup150', 'guided300', 'free300']);
      const safeMode: WritingQ8Mode | undefined = validModes.has(String(body.writingMode))
        ? (String(body.writingMode) as WritingQ8Mode)
        : undefined;

      const evaluation = await evaluateWritingWorker(env, {
        task,
        text: String(body.text || ''),
        isFullMock: Boolean(body.isFullMock),
        writingMode: safeMode,
      });
      return json({ ok: true, evaluation });
    } catch (err: unknown) {
      const e = err as Error & { code?: string; stage0?: unknown };
      const status = e.code === 'STAGE0_BLOCKED' || e.code === 'MISSING_API_KEY' ? 400 : 500;
      return json({ error: e.message || 'Writing evaluation failed.', code: e.code, stage0: e.stage0 }, status);
    }
  }

  // Cached Q8 Brainstorming Ideas Helper ($0 Supabase cache hit; 1 tiny flash-lite call on first miss)
  if (method === 'POST' && pathname === '/api/writing/ideas') {
    try {
      const body = await readJsonBody<{ taskId?: string }>(request);
      const task = findWritingTaskById(String(body.taskId || ''));
      if (!task || task.questionNumber !== 8) {
        return json({ error: 'Writing Q8 task not found.' }, 404);
      }
      const ideas = await getOrGenerateWritingQ8IdeasWorker(env, task);
      return json({ ok: true, ideas });
    } catch (err: unknown) {
      const e = err as Error & { code?: string };
      return json(
        { error: e.message || 'Could not generate essay ideas.', code: e.code },
        e.code === 'MISSING_API_KEY' ? 400 : 500
      );
    }
  }

  // Multi-Accent TTS Audio Synthesis (Edge Cached + Data URL)
  if (method === 'POST' && pathname === '/api/tts') {
    try {
      const body = await readJsonBody<{ script?: string; accent?: ToeicAccent }>(request);
      if (!String(body.script || '').trim()) {
        return json({ error: 'Missing TTS script.' }, 400);
      }
      const result = await synthesizeTtsWorker(env, {
        script: String(body.script),
        accent: body.accent || 'US',
      });
      return json({ ok: true, ...result });
    } catch (err: unknown) {
      const e = err as Error & { code?: string };
      return json(
        { error: e.message || 'TTS generation failed.', code: e.code },
        e.code === 'MISSING_API_KEY' ? 400 : 500
      );
    }
  }

  // On-Demand AI Question Generator
  if (method === 'POST' && pathname === '/api/generate/lr') {
    try {
      const body = await readJsonBody<{ part?: number; topic?: string }>(request);
      const groups = await generateOnDemandLrDrillWorker(env, {
        part: Number(body.part || 5) as LRPart,
        topic: String(body.topic || ''),
      });
      return json({ ok: true, groups });
    } catch (err: unknown) {
      const e = err as Error & { code?: string };
      return json(
        { error: e.message || 'Question generation failed.', code: e.code },
        e.code === 'MISSING_API_KEY' ? 400 : 500
      );
    }
  }

  // SRS Mistake Notebook
  if (method === 'GET' && pathname === '/api/srs') {
    return json({ cards: await listSrsMistakes(env) });
  }

  const srsReviewMatch = pathname.match(/^\/api\/srs\/([^/]+)\/review$/);
  if (method === 'POST' && srsReviewMatch) {
    const id = Number(srsReviewMatch[1]);
    const body = await readJsonBody<{ rating?: 'again' | 'hard' | 'good' | 'easy' }>(request);
    const rating = body.rating || 'good';
    const validRatings = new Set(['again', 'hard', 'good', 'easy']);
    if (!Number.isInteger(id) || id <= 0) return json({ error: 'Invalid SRS card ID.' }, 400);
    if (!validRatings.has(rating)) return json({ error: 'Invalid SRS rating value.' }, 400);
    await reviewSrsMistake(env, id, rating);
    return json({ ok: true, cards: await listSrsMistakes(env) });
  }

  // Session Checkpoints
  const cpMatch = pathname.match(/^\/api\/checkpoints\/(.+)$/);
  if (cpMatch) {
    const key = decodeURIComponent(cpMatch[1]);
    if (method === 'GET') {
      return json({ checkpoint: await getSessionCheckpoint(env, key) });
    }
    if (method === 'PUT') {
      const body = await readJsonBody<{
        moduleKind?: 'lr' | 'writing' | 'speaking' | 'teng';
        label?: string;
        state?: Record<string, unknown>;
      }>(request);
      await upsertSessionCheckpoint(env, {
        sessionKey: key,
        moduleKind: body.moduleKind || 'lr',
        label: String(body.label || 'In-Progress Session'),
        state: body.state || {},
      });
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      await deleteSessionCheckpoint(env, key);
      return json({ ok: true, activeCheckpoints: await listActiveCheckpoints(env) });
    }
  }

  return json({ error: `Not found: ${method} ${pathname}` }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (err: unknown) {
        if (err instanceof SyntaxError) {
          return json({ error: 'Invalid JSON request payload.' }, 400);
        }
        return json(
          { error: err instanceof Error ? err.message : String(err) },
          500
        );
      }
    }
    return env.ASSETS.fetch(request);
  },
};
