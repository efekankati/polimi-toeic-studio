import crypto from 'node:crypto';
import { GoogleGenAI, Modality, ThinkingLevel, type Part, type Schema } from '@google/genai';
import type {
  LRPart,
  LRStimulusGroup,
  MultiAgentEvaluation,
  SpeakingTaskSpec,
  Stage1ExaminerReport,
  Stage2AuditorReport,
  Stage3CoachReport,
  StageTelemetry,
  ThinkingLevelSetting,
  ToeicAccent,
  WritingQ8Ideas,
  WritingQ8Mode,
  WritingTaskSpec,
} from '../shared/types';
import {
  getSpeakingTaskWeight,
  getWritingTaskWeight,
  rubricToScaled200,
} from '../shared/etsScoring';
import { resolvePolimiTargets } from '../shared/polimiPresets';
import { EXAMINER_STATIC_SYSTEM_PROMPT } from '../lib/agents/prompts/examinerPrompt';
import { AUDITOR_STATIC_SYSTEM_PROMPT } from '../lib/agents/prompts/auditorPrompt';
import { ITALIAN_COACH_STATIC_SYSTEM_PROMPT } from '../lib/agents/prompts/italianCoachPrompt';
import { GENERATOR_STATIC_SYSTEM_PROMPT } from '../lib/agents/prompts/generatorPrompt';
import { getBuiltInFallbackQ8Ideas } from '../server/banks/writingPacks';
import {
  GENERATED_LR_GROUP_SCHEMA,
  STAGE1_EXAMINER_SCHEMA,
  STAGE2_AUDITOR_SCHEMA,
  STAGE3_COACH_SCHEMA,
  WRITING_Q8_IDEAS_SCHEMA,
} from '../lib/agents/schemas';
import {
  runSpeakingStage0Preflight,
  runWritingStage0Preflight,
} from '../lib/agents/stage0Preflight';
import {
  sanitizeWritingStage2Report,
  sanitizeWritingStage3Report,
} from '../lib/agents/writingSanitizer';
import {
  type WorkerEnv,
  getCachedEvaluation,
  getCachedTtsAudio,
  getCachedWritingIdeas,
  getEffectiveGeminiApiKey,
  getPublicSettings,
  logTokenTelemetry,
  recordExamAttempt,
  recordPartAccuracy,
  saveCachedEvaluation,
  saveCachedTtsAudio,
  saveCachedWritingIdeas,
  upsertSrsMistake,
} from './supabaseStore';

const MODEL_RATES_USD_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-3.8-flash-lite-tts': { input: 0.12, output: 0.48 },
  'gemini-3.8-flash': { input: 0.25, output: 1.50 },
  'gemini-4-hydrogen': { input: 1.10, output: 6.50 },
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-2.5-pro': { input: 1.25, output: 10.00 },
};

const FALLBACK_THINKING_BUDGET: Record<ThinkingLevelSetting, number> = {
  minimal: 0,
  low: 512,
  medium: 2048,
  high: 8192,
};

const ACCENT_VOICES: Record<ToeicAccent, { male: string; female: string }> = {
  US: { female: 'Kore', male: 'Puck' },
  UK: { female: 'Aoede', male: 'Charon' },
  AU: { female: 'Zephyr', male: 'Fenrir' },
  CA: { female: 'Leda', male: 'Orus' },
};

export function sha256Hex(input: string | Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function estimateCallCostUsd(params: {
  model: string;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
}): number {
  const norm = params.model.toLowerCase();
  let rate = { input: 0.25, output: 1.50 };
  for (const [k, v] of Object.entries(MODEL_RATES_USD_PER_1M)) {
    if (norm.includes(k)) {
      rate = v;
      break;
    }
  }
  const uncachedInput = Math.max(0, params.inputTokens - params.cachedInputTokens);
  const inputCost =
    (uncachedInput / 1_000_000) * rate.input +
    (params.cachedInputTokens / 1_000_000) * (rate.input * 0.1);
  const outputCost = ((params.outputTokens + params.thinkingTokens) / 1_000_000) * rate.output;
  return Number((inputCost + outputCost).toFixed(6));
}

function mapThinkingLevel(level: ThinkingLevelSetting): ThinkingLevel {
  switch (level) {
    case 'minimal':
      return ThinkingLevel.MINIMAL;
    case 'low':
      return ThinkingLevel.LOW;
    case 'medium':
      return ThinkingLevel.MEDIUM;
    case 'high':
      return ThinkingLevel.HIGH;
    default:
      return ThinkingLevel.LOW;
  }
}

export async function getWorkerGenAiClient(env: WorkerEnv): Promise<GoogleGenAI> {
  const apiKey = await getEffectiveGeminiApiKey(env);
  if (!apiKey) {
    const err = new Error(
      'Gemini API Key not configured. Set GEMINI_API_KEY in Cloudflare Workers secrets or Settings -> BYOK API Vault.'
    ) as Error & { code?: string };
    err.code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

async function runStructuredWorkerAgentCall<T>(
  env: WorkerEnv,
  params: {
    purpose: string;
    stage: string;
    model: string;
    thinkingLevel: ThinkingLevelSetting;
    systemInstruction: string;
    contents: Part[] | string;
    responseSchema: Schema;
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
    fallbackModel?: string;
  }
): Promise<{
  data: T;
  modelUsed: string;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}> {
  const ai = await getWorkerGenAiClient(env);
  const t0 = Date.now();
  const timeoutMs = params.timeoutMs ?? 20_000;
  let activeModel = params.model;
  let activeThinking = params.thinkingLevel;

  const invokeOnce = async (model: string, thinkingLevel: ThinkingLevelSetting, ms: number) => {
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          abortSignal: AbortSignal.timeout(ms),
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          temperature: params.temperature ?? 0.2,
          ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
          thinkingConfig: {
            thinkingLevel: mapThinkingLevel(thinkingLevel),
          },
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/thinkingLevel|thinking_level/i.test(msg)) {
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            abortSignal: AbortSignal.timeout(ms),
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            temperature: params.temperature ?? 0.2,
            thinkingConfig: {
              thinkingBudget: FALLBACK_THINKING_BUDGET[thinkingLevel],
            },
          },
        });
      }
      throw err;
    }
  };

  let response;
  try {
    response = await invokeOnce(activeModel, activeThinking, timeoutMs);
  } catch (err: unknown) {
    const isTimeoutOrBusy =
      err instanceof Error &&
      (err.name === 'TimeoutError' ||
        err.name === 'AbortError' ||
        /timeout|aborted|503|429|overloaded|unavailable/i.test(err.message));
    if (isTimeoutOrBusy && params.fallbackModel && params.fallbackModel !== activeModel) {
      activeModel = params.fallbackModel;
      activeThinking = 'low';
      response = await invokeOnce(activeModel, activeThinking, 18_000);
    } else {
      throw err;
    }
  }

  const latencyMs = Date.now() - t0;
  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  const cachedInputTokens = usage?.cachedContentTokenCount ?? 0;
  const thinkingTokens = usage?.thoughtsTokenCount ?? 0;
  const outputTokens = usage?.candidatesTokenCount ?? 0;

  const costUsd = estimateCallCostUsd({
    model: activeModel,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
  });

  await logTokenTelemetry(env, {
    purpose: params.purpose,
    stage: params.stage,
    modelName: activeModel,
    thinkingLevel: activeThinking,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
    costUsd,
    cacheHit: 0,
  }).catch(() => {});

  const rawText = response.text || '{}';
  const data = JSON.parse(rawText) as T;

  return {
    data,
    modelUsed: activeModel,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
    costUsd,
    latencyMs,
  };
}

function formatTaskContext(task: SpeakingTaskSpec | WritingTaskSpec): string {
  if ('speakSeconds' in task) {
    const lines = [
      `MODALITY: TOEIC Speaking Q${task.questionNumber} (${task.category})`,
      `MAX_RUBRIC_SCORE: ${task.maxRubricScore}`,
      `PREP_TIME: ${task.prepSeconds}s | SPEAK_WINDOW: ${task.speakSeconds}s`,
      `PROMPT: ${task.promptText}`,
    ];
    if (task.readAloudText) lines.push(`READ_ALOUD_TEXT: "${task.readAloudText}"`);
    if (task.scheduleTable) lines.push(`PROVIDED_SCHEDULE_JSON: ${JSON.stringify(task.scheduleTable)}`);
    if (task.svgScene) lines.push(`VISUAL_SCENE_SVG_MARKUP: ${task.svgScene}`);
    return lines.join('\n');
  }
  const lines = [
    `MODALITY: TOEIC Writing Q${task.questionNumber} (${task.category})`,
    `MAX_RUBRIC_SCORE: ${task.maxRubricScore}`,
    `ALLOCATED_TIME: ${task.allocatedMinutes} min`,
    `PROMPT: ${task.promptText}`,
  ];
  if (task.mandatoryWords) lines.push(`MANDATORY_TARGET_WORDS: ${task.mandatoryWords.join(', ')}`);
  if (task.sourceEmail) lines.push(`SOURCE_EMAIL: ${JSON.stringify(task.sourceEmail)}`);
  if (task.directivesChecklist) lines.push(`REQUIRED_EMAIL_DIRECTIVES: ${JSON.stringify(task.directivesChecklist)}`);
  if (task.targetMinWords) {
    lines.push(`TARGET_MIN_WORDS: ${task.targetMinWords}`);
    if (task.targetMinWords < 300) {
      lines.push(
        `MINI_ESSAY_CALIBRATION: Express timed mini-essay (${task.allocatedMinutes} min, target >= ${task.targetMinWords} words — NOT 300 words). Scale length expectations proportionally!`
      );
    }
  }
  if (task.svgScene) lines.push(`VISUAL_SCENE_SVG_MARKUP: ${task.svgScene}`);
  return lines.join('\n');
}

async function persistEvaluationSideEffects(
  env: WorkerEnv,
  evaluation: MultiAgentEvaluation
): Promise<void> {
  const prefix = evaluation.modality === 'speaking' ? 'SPK' : 'WRT';
  const bucketKey = `${prefix}_Q${evaluation.questionNumber}`;
  const partLabel =
    evaluation.modality === 'speaking'
      ? `Speaking Q${evaluation.questionNumber}`
      : `Writing Q${evaluation.questionNumber}`;

  const tasks: Promise<unknown>[] = [
    saveCachedEvaluation(env, evaluation),
    recordPartAccuracy(
      env,
      bucketKey,
      evaluation.stage2.finalRubricScore,
      evaluation.stage2.maxRubricScore
    ),
    recordExamAttempt(env, {
      id: evaluation.evaluationId,
      examType: evaluation.modality,
      partKey: bucketKey,
      rawScore: evaluation.stage2.finalRubricScore,
      maxRawScore: evaluation.stage2.maxRubricScore,
      scaledScore: evaluation.scaledScore200,
      maxScaledScore: 200,
      metadata: { sha256Key: evaluation.sha256Key, costUsd: evaluation.totalCostUsd },
    }),
  ];

  for (const trap of evaluation.stage3.italianL1Traps || []) {
    if (!trap.whatYouUsed || !trap.naturalUpgrade) continue;
    const dedupKey = sha256Hex(`${partLabel}:${trap.category}:${trap.whatYouUsed.toLowerCase()}`);
    tasks.push(
      upsertSrsMistake(env, {
        dedupKey,
        sourceType: 'l1_trap',
        partLabel,
        frontPrompt: `Upgrade this Italian L1 transfer (${trap.category.replace(/_/g, ' ')}):`,
        userMistake: trap.whatYouUsed,
        correctTarget: trap.naturalUpgrade,
        explanationIt: trap.ruleIt,
        explanationEn: trap.ruleEn,
      })
    );
  }

  await Promise.allSettled(tasks);
}

export async function evaluateSpeakingWorker(
  env: WorkerEnv,
  params: {
    task: SpeakingTaskSpec;
    audioBuffer: Buffer;
    mimeType: string;
    durationSec: number;
    rmsDb?: number;
    silenceRatio?: number;
    clippingDetected?: boolean;
    isFullMock?: boolean;
  }
): Promise<MultiAgentEvaluation> {
  const stage0 = runSpeakingStage0Preflight({
    audioBuffer: params.audioBuffer,
    durationSec: params.durationSec,
    expectedSpeakSec: params.task.speakSeconds,
    rmsDb: params.rmsDb,
    silenceRatio: params.silenceRatio,
    clippingDetected: params.clippingDetected,
  });

  if (!stage0.passedPreflight) {
    const err = new Error(stage0.blockedReason || 'Blocked by Stage 0 pre-flight validator.') as Error & {
      stage0?: typeof stage0;
      code?: string;
    };
    err.code = 'STAGE0_BLOCKED';
    err.stage0 = stage0;
    throw err;
  }

  const settings = await getPublicSettings(env);
  const audioHash = sha256Hex(params.audioBuffer);
  const modelSig = JSON.stringify({
    e: [settings.examinerModel, settings.examinerThinking],
    a: [
      settings.auditorModel,
      settings.auditorHighThinking,
      settings.auditorLowThinking,
      settings.ultraBudgetMode,
      settings.ultraBudgetModel,
    ],
    c: [settings.coachModel, settings.coachThinking],
    m: Boolean(params.isFullMock),
  });
  const sha256Key = sha256Hex(`spk:${params.task.id}:${audioHash}:${modelSig}`);

  const cached = await getCachedEvaluation(env, sha256Key);
  if (cached) return cached;

  const taskContext = formatTaskContext(params.task);
  const base64Audio = params.audioBuffer.toString('base64');
  const cleanMime = params.mimeType.split(';')[0].trim() || 'audio/mp4';
  const audioPart: Part = {
    inlineData: {
      mimeType: cleanMime,
      data: base64Audio,
    },
  };

  const telemetry: StageTelemetry[] = [];

  const s1Res = await runStructuredWorkerAgentCall<Stage1ExaminerReport>(env, {
    purpose: `Speaking Q${params.task.questionNumber}`,
    stage: 'stage1_examiner',
    model: settings.examinerModel,
    thinkingLevel: settings.examinerThinking,
    systemInstruction: EXAMINER_STATIC_SYSTEM_PROMPT,
    contents: [
      {
        text: `${taskContext}\nSTAGE_0_DETERMINISTIC_FACTS: ${JSON.stringify(
          stage0
        )}\nEvaluate the attached candidate speaking recording strictly against the ETS rubric.`,
      },
      audioPart,
    ],
    responseSchema: STAGE1_EXAMINER_SCHEMA,
  });

  telemetry.push({
    stage: 'stage1_examiner',
    model: s1Res.modelUsed,
    thinkingLevel: settings.examinerThinking,
    inputTokens: s1Res.inputTokens,
    cachedInputTokens: s1Res.cachedInputTokens,
    thinkingTokens: s1Res.thinkingTokens,
    outputTokens: s1Res.outputTokens,
    costUsd: s1Res.costUsd,
    latencyMs: s1Res.latencyMs,
  });

  const weight = getSpeakingTaskWeight(params.task.questionNumber);
  const s1Projected200 = rubricToScaled200([
    {
      rubricScore: s1Res.data.preliminaryRubricScore,
      maxRubricScore: params.task.maxRubricScore,
      weight,
    },
  ]);
  const polimiTargets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );
  const isBorderlinePolimi = Math.abs(s1Projected200 - polimiTargets.speakingHalfBenchmark) <= 15;
  const isHighWeightSpk = params.task.questionNumber >= 8 || Boolean(params.isFullMock);

  let auditorModel = settings.auditorModel;
  let auditorThinking: ThinkingLevelSetting = isHighWeightSpk
    ? settings.auditorHighThinking
    : settings.auditorLowThinking;

  const isFastDrill = settings.ultraBudgetMode && params.task.questionNumber < 11 && !params.isFullMock;
  if (isFastDrill) {
    auditorModel = settings.examinerModel;
    auditorThinking = 'minimal';
  } else if (
    !isHighWeightSpk &&
    (s1Res.data.confidence < 0.85 || isBorderlinePolimi) &&
    auditorThinking === 'low'
  ) {
    auditorThinking = 'low';
  }

  const s1Transcript = s1Res.data.transcript || '(No transcript)';
  const [s2Res, s3Res] = await Promise.all([
    runStructuredWorkerAgentCall<Stage2AuditorReport>(env, {
      purpose: `Speaking Q${params.task.questionNumber}`,
      stage: 'stage2_auditor',
      model: auditorModel,
      thinkingLevel: auditorThinking,
      timeoutMs: isFastDrill ? 12_000 : 18_000,
      fallbackModel: settings.examinerModel,
      systemInstruction: AUDITOR_STATIC_SYSTEM_PROMPT,
      contents: [
        {
          text: `${taskContext}\nSTAGE_0_FACTS: ${JSON.stringify(
            stage0
          )}\nSTAGE_1_EXAMINER_REPORT_JSON: ${JSON.stringify(
            s1Res.data
          )}\nListen directly to the attached raw audio to verify pronunciation, stress, intonation, and transcript accuracy, then output your merged Audit + Arbitration JSON.`,
        },
        audioPart,
      ],
      responseSchema: STAGE2_AUDITOR_SCHEMA,
    }),
    runStructuredWorkerAgentCall<Stage3CoachReport>(env, {
      purpose: `Speaking Q${params.task.questionNumber}`,
      stage: 'stage3_coach',
      model: settings.coachModel,
      thinkingLevel: settings.coachThinking,
      timeoutMs: 15_000,
      systemInstruction: ITALIAN_COACH_STATIC_SYSTEM_PROMPT,
      contents: `TASK: Speaking Q${params.task.questionNumber} — ${params.task.promptText}\n${
        params.task.readAloudText ? `TARGET_TEXT: ${params.task.readAloudText}\n` : ''
      }VERIFIED_TRANSCRIPT: "${s1Transcript}"\nPRELIMINARY_SCORE: ${
        s1Res.data.preliminaryRubricScore
      }/${params.task.maxRubricScore}\nDETECTED_ERRORS: ${JSON.stringify(
        s1Res.data.detectedErrors
      )}\nGenerate concise Italian-native L1 interference coaching, a B2+/C1 side-by-side upgrade, a / pause + **BOLD** stress practice script, and a 60s micro-drill.`,
      responseSchema: STAGE3_COACH_SCHEMA,
      temperature: 0.35,
    }),
  ]);

  telemetry.push({
    stage: 'stage2_auditor',
    model: s2Res.modelUsed,
    thinkingLevel: auditorThinking,
    inputTokens: s2Res.inputTokens,
    cachedInputTokens: s2Res.cachedInputTokens,
    thinkingTokens: s2Res.thinkingTokens,
    outputTokens: s2Res.outputTokens,
    costUsd: s2Res.costUsd,
    latencyMs: s2Res.latencyMs,
  });

  let finalStage2: Stage2AuditorReport = {
    ...s2Res.data,
    escalatedTieBreaker: false,
  };

  const actualDelta = s2Res.data.finalRubricScore - s1Res.data.preliminaryRubricScore;
  if (Math.abs(actualDelta) >= 1.5) {
    try {
      const tieRes = await runStructuredWorkerAgentCall<Stage2AuditorReport>(env, {
        purpose: `Speaking Q${params.task.questionNumber} Tie-Breaker`,
        stage: 'stage2_tiebreaker',
        model: settings.auditorModel,
        thinkingLevel: 'medium',
        timeoutMs: 18_000,
        fallbackModel: settings.examinerModel,
        systemInstruction: AUDITOR_STATIC_SYSTEM_PROMPT,
        contents: [
          {
            text: `TIE-BREAKER ARBITRATION REQUIRED (Disagreement >= 1.5 rubric points).\n${taskContext}\nSTAGE_0_FACTS: ${JSON.stringify(
              stage0
            )}\nAGENT_1_SCORE: ${s1Res.data.preliminaryRubricScore} (${JSON.stringify(
              s1Res.data
            )})\nAUDITOR_PASS_1_SCORE: ${s2Res.data.finalRubricScore} (${JSON.stringify(
              s2Res.data
            )})\nRe-listen carefully to the raw audio and issue the definitive binding score.`,
          },
          audioPart,
        ],
        responseSchema: STAGE2_AUDITOR_SCHEMA,
      });

      telemetry.push({
        stage: 'stage2_tiebreaker',
        model: tieRes.modelUsed,
        thinkingLevel: 'medium',
        inputTokens: tieRes.inputTokens,
        cachedInputTokens: tieRes.cachedInputTokens,
        thinkingTokens: tieRes.thinkingTokens,
        outputTokens: tieRes.outputTokens,
        costUsd: tieRes.costUsd,
        latencyMs: tieRes.latencyMs,
      });

      finalStage2 = {
        ...tieRes.data,
        scoreDelta: Number(
          (tieRes.data.finalRubricScore - s1Res.data.preliminaryRubricScore).toFixed(2)
        ),
        escalatedTieBreaker: true,
        tieBreakerNote: `Triggered tie-breaker because initial audit delta was ${actualDelta.toFixed(1)} pts.`,
      };
    } catch {
      finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
    }
  } else {
    finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
  }

  telemetry.push({
    stage: 'stage3_coach',
    model: s3Res.modelUsed,
    thinkingLevel: settings.coachThinking,
    inputTokens: s3Res.inputTokens,
    cachedInputTokens: s3Res.cachedInputTokens,
    thinkingTokens: s3Res.thinkingTokens,
    outputTokens: s3Res.outputTokens,
    costUsd: s3Res.costUsd,
    latencyMs: s3Res.latencyMs,
  });

  const scaledScore200 = rubricToScaled200([
    {
      rubricScore: finalStage2.finalRubricScore,
      maxRubricScore: params.task.maxRubricScore,
      weight,
    },
  ]);

  const totalCostUsd = Number(telemetry.reduce((acc, t) => acc + t.costUsd, 0).toFixed(6));

  const evaluation: MultiAgentEvaluation = {
    evaluationId: crypto.randomUUID(),
    taskId: params.task.id,
    modality: 'speaking',
    questionNumber: params.task.questionNumber,
    sha256Key,
    fromCache: false,
    createdAt: new Date().toISOString(),
    scaledScore200,
    stage0,
    stage1: s1Res.data,
    stage2: finalStage2,
    stage3: s3Res.data,
    telemetry,
    totalCostUsd,
  };

  await persistEvaluationSideEffects(env, evaluation);
  return evaluation;
}

export async function evaluateWritingWorker(
  env: WorkerEnv,
  params: {
    task: WritingTaskSpec;
    text: string;
    isFullMock?: boolean;
    writingMode?: WritingQ8Mode;
  }
): Promise<MultiAgentEvaluation> {
  const effectiveWritingMode: WritingQ8Mode | undefined =
    params.task.questionNumber === 8
      ? params.isFullMock
        ? 'free300'
        : params.writingMode || 'free300'
      : undefined;

  const stage0 = runWritingStage0Preflight({
    text: params.text,
    questionNumber: params.task.questionNumber,
    mandatoryWords: params.task.mandatoryWords,
    writingMode: effectiveWritingMode,
  });

  if (!stage0.passedPreflight) {
    const err = new Error(stage0.blockedReason || 'Blocked by Stage 0 pre-flight validator.') as Error & {
      stage0?: typeof stage0;
      code?: string;
    };
    err.code = 'STAGE0_BLOCKED';
    err.stage0 = stage0;
    throw err;
  }

  const settings = await getPublicSettings(env);
  const textHash = sha256Hex(params.text.trim());
  const modelSig = JSON.stringify({
    v: 2,
    e: [settings.examinerModel, settings.examinerThinking],
    a: [
      settings.auditorModel,
      settings.auditorHighThinking,
      settings.auditorLowThinking,
      settings.ultraBudgetMode,
      settings.ultraBudgetModel,
    ],
    c: [settings.coachModel, settings.coachThinking],
    m: Boolean(params.isFullMock),
    wm: effectiveWritingMode || 'std',
  });
  const sha256Key = sha256Hex(`wrt:${params.task.id}:${textHash}:${modelSig}`);

  const cached = await getCachedEvaluation(env, sha256Key);
  if (cached) return cached;

  const effectiveTask: WritingTaskSpec =
    effectiveWritingMode === 'warmup150'
      ? { ...params.task, allocatedMinutes: 10, targetMinWords: 150 }
      : params.task;
  const taskContext = formatTaskContext(effectiveTask);
  const telemetry: StageTelemetry[] = [];

  const s1Res = await runStructuredWorkerAgentCall<Stage1ExaminerReport>(env, {
    purpose: `Writing Q${params.task.questionNumber}`,
    stage: 'stage1_examiner',
    model: settings.examinerModel,
    thinkingLevel: settings.examinerThinking,
    systemInstruction: EXAMINER_STATIC_SYSTEM_PROMPT,
    contents: `${taskContext}\nSTAGE_0_DETERMINISTIC_FACTS: ${JSON.stringify(
      stage0
    )}\nCANDIDATE_WRITING_SUBMISSION:\n"""\n${params.text.trim()}\n"""`,
    responseSchema: STAGE1_EXAMINER_SCHEMA,
  });

  telemetry.push({
    stage: 'stage1_examiner',
    model: s1Res.modelUsed,
    thinkingLevel: settings.examinerThinking,
    inputTokens: s1Res.inputTokens,
    cachedInputTokens: s1Res.cachedInputTokens,
    thinkingTokens: s1Res.thinkingTokens,
    outputTokens: s1Res.outputTokens,
    costUsd: s1Res.costUsd,
    latencyMs: s1Res.latencyMs,
  });

  const weight = getWritingTaskWeight(params.task.questionNumber);
  const isHighWeightWrt = params.task.questionNumber >= 6 || Boolean(params.isFullMock);

  let auditorModel = settings.auditorModel;
  let auditorThinking: ThinkingLevelSetting = isHighWeightWrt
    ? settings.auditorHighThinking
    : settings.auditorLowThinking;

  const isFastWrtDrill = settings.ultraBudgetMode && params.task.questionNumber <= 5 && !params.isFullMock;
  if (isFastWrtDrill) {
    auditorModel = settings.examinerModel;
    auditorThinking = 'minimal';
  }

  const s2Res = await runStructuredWorkerAgentCall<Stage2AuditorReport>(env, {
    purpose: `Writing Q${params.task.questionNumber}`,
    stage: 'stage2_auditor',
    model: auditorModel,
    thinkingLevel: auditorThinking,
    timeoutMs: isFastWrtDrill ? 12_000 : 18_000,
    fallbackModel: settings.examinerModel,
    systemInstruction: AUDITOR_STATIC_SYSTEM_PROMPT,
    contents: `${taskContext}\nSTAGE_0_FACTS: ${JSON.stringify(
      stage0
    )}\nORIGINAL_CANDIDATE_WRITING:\n"""\n${params.text.trim()}\n"""\nSTAGE_1_EXAMINER_REPORT_JSON: ${JSON.stringify(
      s1Res.data
    )}\nIndependently audit Stage 1's grading against the original text, directives, and Stage 0 word/target counts, then output your merged Audit + Arbitration JSON.`,
    responseSchema: STAGE2_AUDITOR_SCHEMA,
  });

  telemetry.push({
    stage: 'stage2_auditor',
    model: s2Res.modelUsed,
    thinkingLevel: auditorThinking,
    inputTokens: s2Res.inputTokens,
    cachedInputTokens: s2Res.cachedInputTokens,
    thinkingTokens: s2Res.thinkingTokens,
    outputTokens: s2Res.outputTokens,
    costUsd: s2Res.costUsd,
    latencyMs: s2Res.latencyMs,
  });

  let finalStage2: Stage2AuditorReport = {
    ...s2Res.data,
    escalatedTieBreaker: false,
  };

  const actualDelta = s2Res.data.finalRubricScore - s1Res.data.preliminaryRubricScore;
  if (Math.abs(actualDelta) >= 1.5) {
    try {
      const tieRes = await runStructuredWorkerAgentCall<Stage2AuditorReport>(env, {
        purpose: `Writing Q${params.task.questionNumber} Tie-Breaker`,
        stage: 'stage2_tiebreaker',
        model: settings.auditorModel,
        thinkingLevel: 'medium',
        timeoutMs: 18_000,
        fallbackModel: settings.examinerModel,
        systemInstruction: AUDITOR_STATIC_SYSTEM_PROMPT,
        contents: `TIE-BREAKER ARBITRATION REQUIRED (Delta >= 1.5 pts).\n${taskContext}\nSTAGE_0_FACTS: ${JSON.stringify(
          stage0
        )}\nORIGINAL_TEXT:\n"""\n${params.text.trim()}\n"""\nAGENT_1: ${JSON.stringify(
          s1Res.data
        )}\nAUDITOR_PASS_1: ${JSON.stringify(
          s2Res.data
        )}\nIssue definitive binding rubric score.`,
        responseSchema: STAGE2_AUDITOR_SCHEMA,
      });

      telemetry.push({
        stage: 'stage2_tiebreaker',
        model: tieRes.modelUsed,
        thinkingLevel: 'medium',
        inputTokens: tieRes.inputTokens,
        cachedInputTokens: tieRes.cachedInputTokens,
        thinkingTokens: tieRes.thinkingTokens,
        outputTokens: tieRes.outputTokens,
        costUsd: tieRes.costUsd,
        latencyMs: tieRes.latencyMs,
      });

      finalStage2 = {
        ...tieRes.data,
        scoreDelta: Number(
          (tieRes.data.finalRubricScore - s1Res.data.preliminaryRubricScore).toFixed(2)
        ),
        escalatedTieBreaker: true,
        tieBreakerNote: `Triggered tie-breaker because initial audit delta was ${actualDelta.toFixed(1)} pts.`,
      };
    } catch {
      finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
    }
  } else {
    finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
  }

  finalStage2 = sanitizeWritingStage2Report(finalStage2, params.text.trim());

  const s3Res = await runStructuredWorkerAgentCall<Stage3CoachReport>(env, {
    purpose: `Writing Q${params.task.questionNumber}`,
    stage: 'stage3_coach',
    model: settings.coachModel,
    thinkingLevel: settings.coachThinking,
    timeoutMs: 15_000,
    systemInstruction: ITALIAN_COACH_STATIC_SYSTEM_PROMPT,
    contents: `MODALITY: WRITING (TOEIC Writing Q${params.task.questionNumber} — ${params.task.category})\nSTAGE_0_FACTS: ${JSON.stringify(
      stage0
    )}\nCANDIDATE_TEXT (QUOTE ONLY VERBATIM SUBSTRINGS FROM THIS BLOCK FOR whatYouUsed — DO NOT INVENT OR QUOTE UNUSED WORDS):\n"""\n${params.text.trim()}\n"""\nVERIFIED_RUBRIC_SCORE: ${
      finalStage2.finalRubricScore
    }/${params.task.maxRubricScore}\nVERIFIED_WRITING_ERRORS: ${JSON.stringify(
      finalStage2.verifiedErrors
    )}\nGenerate strictly grounded Italian-native Writing L1 coaching (NO phonetic/pronunciation/stress categories, NO unused words), a B2+/C1 side-by-side written upgrade, and a 60s WRITTEN rewrite micro-drill.`,
    responseSchema: STAGE3_COACH_SCHEMA,
    temperature: 0.25,
  });

  const cleanStage3 = sanitizeWritingStage3Report(s3Res.data, finalStage2, params.text.trim());

  telemetry.push({
    stage: 'stage3_coach',
    model: s3Res.modelUsed,
    thinkingLevel: settings.coachThinking,
    inputTokens: s3Res.inputTokens,
    cachedInputTokens: s3Res.cachedInputTokens,
    thinkingTokens: s3Res.thinkingTokens,
    outputTokens: s3Res.outputTokens,
    costUsd: s3Res.costUsd,
    latencyMs: s3Res.latencyMs,
  });

  const scaledScore200 = rubricToScaled200([
    {
      rubricScore: finalStage2.finalRubricScore,
      maxRubricScore: params.task.maxRubricScore,
      weight,
    },
  ]);

  const totalCostUsd = Number(telemetry.reduce((acc, t) => acc + t.costUsd, 0).toFixed(6));

  const evaluation: MultiAgentEvaluation = {
    evaluationId: crypto.randomUUID(),
    taskId: params.task.id,
    modality: 'writing',
    questionNumber: params.task.questionNumber,
    sha256Key,
    fromCache: false,
    createdAt: new Date().toISOString(),
    scaledScore200,
    submittedText: params.text.trim(),
    stage0,
    stage1: s1Res.data,
    stage2: finalStage2,
    stage3: cleanStage3,
    telemetry,
    totalCostUsd,
  };

  await persistEvaluationSideEffects(env, evaluation);
  return evaluation;
}

function wrapPcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.byteLength;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function synthesizeTtsWorker(
  env: WorkerEnv,
  params: { script: string; accent?: ToeicAccent }
): Promise<{ audioUrl: string; fromCache: boolean }> {
  const settings = await getPublicSettings(env);
  const modelName = settings.ttsModel || 'gemini-3.8-flash-lite-tts';
  const accent: ToeicAccent = params.accent || 'US';
  const key = sha256Hex(`tts:${modelName}:${accent}:${params.script.trim()}`);
  const cacheUrl = `https://tts-cache.polimi-toeic.internal/${key}`;

  // 1. Check Cloudflare Edge Cache first
  const edgeCache = (caches as unknown as { default?: Cache }).default;
  if (edgeCache) {
    const hit = await edgeCache.match(cacheUrl).catch(() => undefined);
    if (hit) {
      const dataUrl = await hit.text();
      if (dataUrl.startsWith('data:audio/')) {
        await logTokenTelemetry(env, {
          purpose: 'tts_edge_cache_hit',
          stage: 'tts_cache',
          modelName,
          thinkingLevel: 'minimal',
          inputTokens: 0,
          cachedInputTokens: 0,
          thinkingTokens: 0,
          outputTokens: 0,
          costUsd: 0,
          cacheHit: 1,
        }).catch(() => {});
        return { audioUrl: dataUrl, fromCache: true };
      }
    }
  }

  // 2. Check Permanent Supabase TTS Cache ($0 across all retakes, devices, and users!)
  const supabaseCachedUrl = await getCachedTtsAudio(env, key);
  if (supabaseCachedUrl) {
    if (edgeCache) {
      await edgeCache
        .put(
          cacheUrl,
          new Response(supabaseCachedUrl, {
            headers: {
              'Content-Type': 'text/plain',
              'Cache-Control': 'public, max-age=2592000',
            },
          })
        )
        .catch(() => {});
    }
    await logTokenTelemetry(env, {
      purpose: 'tts_supabase_cache_hit',
      stage: 'tts_cache',
      modelName,
      thinkingLevel: 'minimal',
      inputTokens: 0,
      cachedInputTokens: 0,
      thinkingTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      cacheHit: 1,
    }).catch(() => {});
    return { audioUrl: supabaseCachedUrl, fromCache: true };
  }

  const ai = await getWorkerGenAiClient(env);
  const hasWoman = /\bWoman\s*(\([A-Z]{2}\))?:/i.test(params.script);
  const hasMan = /\bMan\s*(\([A-Z]{2}\))?:/i.test(params.script);
  const hasMultiSpeaker = hasWoman && hasMan;
  const voicePair = ACCENT_VOICES[accent] || ACCENT_VOICES.US;

  const singleSpeakerConfig = {
    voiceConfig: {
      prebuiltVoiceConfig: { voiceName: voicePair.female },
    },
  };

  const multiSpeakerConfig = {
    multiSpeakerVoiceConfig: {
      speakerVoiceConfigs: [
        { speaker: 'Woman', voiceConfig: { prebuiltVoiceConfig: { voiceName: voicePair.female } } },
        { speaker: 'Man', voiceConfig: { prebuiltVoiceConfig: { voiceName: voicePair.male } } },
      ],
    },
  };

  const normalizedScript = hasMultiSpeaker
    ? params.script.replace(/\b(Woman|Man)\s*\([A-Z]{2}\):/gi, '$1:').trim()
    : params.script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '').trim();

  let response;
  try {
    response = await ai.models.generateContent({
      model: modelName,
      contents: normalizedScript,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: hasMultiSpeaker ? multiSpeakerConfig : singleSpeakerConfig,
      },
    });
  } catch (err) {
    if (!hasMultiSpeaker) throw err;
    const plainScript = params.script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '').trim();
    response = await ai.models.generateContent({
      model: modelName,
      contents: plainScript,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: singleSpeakerConfig,
      },
    });
  }

  const inlinePart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!inlinePart?.inlineData?.data) {
    throw new Error('TTS model did not return inline audio bytes.');
  }

  const rawBytes = Buffer.from(inlinePart.inlineData.data, 'base64');
  if (rawBytes.byteLength === 0) {
    throw new Error('TTS model returned empty audio buffer.');
  }

  const mime = (inlinePart.inlineData.mimeType || '').toLowerCase();
  let finalMime = 'audio/wav';
  let finalBuffer: Buffer = rawBytes;
  if (mime.includes('mp3') || mime.includes('mpeg')) {
    finalMime = 'audio/mpeg';
  } else if (mime.includes('wav')) {
    finalMime = 'audio/wav';
  } else {
    finalBuffer = wrapPcm16ToWav(rawBytes, 24000);
    finalMime = 'audio/wav';
  }

  const dataUrl = `data:${finalMime};base64,${finalBuffer.toString('base64')}`;

  if (edgeCache) {
    await edgeCache
      .put(
        cacheUrl,
        new Response(dataUrl, {
          headers: {
            'Content-Type': 'text/plain',
            'Cache-Control': 'public, max-age=2592000',
          },
        })
      )
      .catch(() => {});
  }

  // Persist permanently to Supabase so retakes across any user/device never spend credits again
  await saveCachedTtsAudio(env, {
    rawKey: key,
    accent,
    modelName,
    dataUrl,
  });

  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  const outputTokens = usage?.candidatesTokenCount ?? 0;
  const costUsd = estimateCallCostUsd({
    model: modelName,
    inputTokens,
    cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
    thinkingTokens: usage?.thoughtsTokenCount ?? 0,
    outputTokens,
  });

  await logTokenTelemetry(env, {
    purpose: 'tts_synthesis',
    stage: 'tts_generator',
    modelName,
    thinkingLevel: 'minimal',
    inputTokens,
    cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
    thinkingTokens: usage?.thoughtsTokenCount ?? 0,
    outputTokens,
    costUsd,
    cacheHit: 0,
  }).catch(() => {});

  return { audioUrl: dataUrl, fromCache: false };
}

export async function generateOnDemandLrDrillWorker(
  env: WorkerEnv,
  params: { part: LRPart; topic?: string; countGroups?: number }
): Promise<LRStimulusGroup[]> {
  const settings = await getPublicSettings(env);
  const part = params.part;
  const section = part <= 4 ? 'listening' : 'reading';
  const countGroups = Math.max(1, Math.min(4, params.countGroups || 2));
  const theme = params.topic?.trim() || 'European engineering, logistics, corporate travel, and R&D';

  const partSpec: Record<LRPart, string> = {
    1: 'Part 1 Photographs: Each group has 1 question (4 choices A-D), an inline workplace svgScene (viewBox="0 0 640 360"), and an audioScript reading the 4 choices.',
    2: 'Part 2 Question-Response: Each group has 1 question with EXACTLY 3 choices (A-C) and an audioScript containing the spoken question + 3 responses.',
    3: 'Part 3 Conversations: Each group has a 4-turn Woman/Man business dialogue in audioScript and 3 comprehension questions (4 choices A-D).',
    4: 'Part 4 Talks: Each group has a realistic workplace monologue announcement/voicemail in audioScript and 3 comprehension questions (4 choices A-D).',
    5: 'Part 5 Incomplete Sentences: Generate 1 group containing 5 standalone grammar/vocabulary fill-in-the-blank questions (4 choices A-D) targeting high-frequency ETS rules & Italian L1 traps.',
    6: 'Part 6 Text Completion: Generate 1 business email/memo in passages with blanks [1]-[4] and 4 questions (including 1 sentence-insertion question).',
    7: 'Part 7 Reading Comprehension: Generate 1 double-passage set (2 related passages: e.g., Notice + Email) with 4 cross-referenced questions (4 choices A-D).',
  };

  const res = await runStructuredWorkerAgentCall<{ groups: Array<Record<string, unknown>> }>(env, {
    purpose: `Generate L&R Part ${part}`,
    stage: 'item_generator',
    model: settings.generatorModel,
    thinkingLevel: 'low',
    systemInstruction: GENERATOR_STATIC_SYSTEM_PROMPT,
    contents: `Generate ${part >= 5 ? 1 : countGroups} authentic ETS TOEIC stimulus group(s) for ${
      partSpec[part]
    }\nBusiness domain focus: ${theme}.`,
    responseSchema: GENERATED_LR_GROUP_SCHEMA,
    temperature: 0.65,
  });

  const packId = `ai-pack-${Date.now()}`;
  const saved: LRStimulusGroup[] = [];
  let qCounter = 1;

  for (const raw of res.data.groups || []) {
    const groupId = `lr-p${part}-${crypto.randomUUID().slice(0, 8)}`;
    const rawQuestions = (raw.questions as Array<Record<string, unknown>>) || [];
    const group: LRStimulusGroup = {
      id: groupId,
      part,
      section,
      packId,
      accent: (raw.accent as ToeicAccent) || 'US',
      audioScript: (raw.audioScript as string) || undefined,
      svgScene: (raw.svgScene as string) || undefined,
      passages: (raw.passages as LRStimulusGroup['passages']) || undefined,
      questions: rawQuestions.map((q) => ({
        id: `${groupId}-q${qCounter}`,
        groupId,
        part,
        section,
        questionNumber: qCounter++,
        stem: String(q.stem || ''),
        choices: (q.choices as string[]) || [],
        correctIndex: Number(q.correctIndex || 0),
        explanationEn: String(q.explanationEn || ''),
        explanationIt: String(q.explanationIt || ''),
        italianTrapNote: q.italianTrapNote ? String(q.italianTrapNote) : undefined,
        grammarTag: String(q.grammarTag || `Part ${part}`),
      })),
    };

    if (group.questions.length > 0) {
      saved.push(group);
    }
  }

  // Pre-synthesize & cache HD TTS audio into Supabase immediately when creating a new Listening test!
  if (section === 'listening' && saved.length > 0) {
    await Promise.allSettled(
      saved.map(async (group) => {
        if (!group.audioScript) return;
        const tts = await synthesizeTtsWorker(env, {
          script: group.audioScript,
          accent: group.accent || 'US',
        });
        group.ttsAudioUrl = tts.audioUrl;
      })
    );
  }

  return saved;
}

export async function getOrGenerateWritingQ8IdeasWorker(
  env: WorkerEnv,
  task: WritingTaskSpec
): Promise<WritingQ8Ideas> {
  const cached = await getCachedWritingIdeas(env, task.id);
  if (cached) return cached;

  const sideA = task.ideaSideLabels?.agree || 'Agree (Side A)';
  const sideB = task.ideaSideLabels?.disagree || 'Disagree (Side B)';

  try {
    const res = await runStructuredWorkerAgentCall<Omit<WritingQ8Ideas, 'taskId'>>(env, {
      purpose: `Writing Q8 Ideas (${task.id})`,
      stage: 'q8_idea_helper',
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: 'minimal',
      maxOutputTokens: 280,
      timeoutMs: 12_000,
      temperature: 0.3,
      systemInstruction:
        'You generate ultra-concise, easy-to-argue B2 TOEIC Opinion Essay brainstorming ideas for Italian university students. Keep every reason <= 14 words, every example <= 18 words, and every Italian gloss <= 10 words.',
      contents: `PROMPT: "${task.promptText}"\nSIDE_A_LABEL: "${sideA}"\nSIDE_B_LABEL: "${sideB}"\nReturn 2 simple Side A reasons + 1-line example + brief IT gloss, and 2 simple Side B reasons + 1-line example + brief IT gloss.`,
      responseSchema: WRITING_Q8_IDEAS_SCHEMA,
    });

    const ideas: WritingQ8Ideas = {
      taskId: task.id,
      agreeLabel: res.data.agreeLabel || sideA,
      disagreeLabel: res.data.disagreeLabel || sideB,
      agree: (res.data.agree || []).slice(0, 2),
      disagree: (res.data.disagree || []).slice(0, 2),
      fromCache: false,
    };

    await saveCachedWritingIdeas(env, ideas).catch(() => {});
    return ideas;
  } catch (err: unknown) {
    const e = err as Error & { code?: string };
    if (e.code === 'MISSING_API_KEY') {
      return getBuiltInFallbackQ8Ideas(task);
    }
    throw err;
  }
}
