import crypto from 'node:crypto';
import type { Part } from '@google/genai';
import type {
  SpeakingTaskSpec,
  WritingTaskSpec,
  Stage1ExaminerReport,
  Stage2AuditorReport,
  Stage3CoachReport,
  MultiAgentEvaluation,
  StageTelemetry,
  ThinkingLevelSetting,
  WritingQ8Ideas,
  WritingQ8Mode,
} from '../../shared/types';
import {
  getSpeakingTaskWeight,
  getWritingTaskWeight,
  rubricToScaled200,
} from '../../shared/etsScoring';
import { resolvePolimiTargets } from '../../shared/polimiPresets';
import {
  getPublicSettings,
  getCachedEvaluation,
  saveCachedEvaluation,
  getCachedWritingIdeas,
  saveCachedWritingIdeas,
  recordExamAttempt,
  recordPartAccuracy,
  upsertSrsMistake,
} from '../../server/db';
import { getBuiltInFallbackQ8Ideas } from '../../server/banks/writingPacks';
import { EXAMINER_STATIC_SYSTEM_PROMPT } from './prompts/examinerPrompt';
import { AUDITOR_STATIC_SYSTEM_PROMPT } from './prompts/auditorPrompt';
import { ITALIAN_COACH_STATIC_SYSTEM_PROMPT } from './prompts/italianCoachPrompt';
import {
  STAGE1_EXAMINER_SCHEMA,
  STAGE2_AUDITOR_SCHEMA,
  STAGE3_COACH_SCHEMA,
  WRITING_Q8_IDEAS_SCHEMA,
} from './schemas';
import {
  runSpeakingStage0Preflight,
  runWritingStage0Preflight,
} from './stage0Preflight';
import {
  sanitizeWritingStage2Report,
  sanitizeWritingStage3Report,
} from './writingSanitizer';
import { runStructuredAgentCall, sha256Hex } from './geminiClient';

function formatTaskContext(task: SpeakingTaskSpec | WritingTaskSpec): string {
  if ('speakSeconds' in task) {
    const lines = [
      `MODALITY: TOEIC Speaking Q${task.questionNumber} (${task.category})`,
      `MAX_RUBRIC_SCORE: ${task.maxRubricScore}`,
      `PREP_TIME: ${task.prepSeconds}s | SPEAK_WINDOW: ${task.speakSeconds}s`,
      `PROMPT: ${task.promptText}`,
    ];
    if (task.readAloudText) lines.push(`READ_ALOUD_TEXT: "${task.readAloudText}"`);
    if (task.scheduleTable) {
      lines.push(`PROVIDED_SCHEDULE_JSON: ${JSON.stringify(task.scheduleTable)}`);
    }
    if (task.svgScene) {
      lines.push(`VISUAL_SCENE_SVG_MARKUP: ${task.svgScene}`);
    }
    return lines.join('\n');
  } else {
    const lines = [
      `MODALITY: TOEIC Writing Q${task.questionNumber} (${task.category})`,
      `MAX_RUBRIC_SCORE: ${task.maxRubricScore}`,
      `ALLOCATED_TIME: ${task.allocatedMinutes} min`,
      `PROMPT: ${task.promptText}`,
    ];
    if (task.mandatoryWords) {
      lines.push(`MANDATORY_TARGET_WORDS: ${task.mandatoryWords.join(', ')}`);
    }
    if (task.sourceEmail) {
      lines.push(`SOURCE_EMAIL: ${JSON.stringify(task.sourceEmail)}`);
    }
    if (task.directivesChecklist) {
      lines.push(`REQUIRED_EMAIL_DIRECTIVES: ${JSON.stringify(task.directivesChecklist)}`);
    }
    if (task.targetMinWords) {
      lines.push(`TARGET_MIN_WORDS: ${task.targetMinWords}`);
      if (task.targetMinWords < 300) {
        lines.push(
          `MINI_ESSAY_CALIBRATION: Express timed mini-essay (${task.allocatedMinutes} min, target >= ${task.targetMinWords} words — NOT 300 words). Scale length expectations proportionally!`
        );
      }
    }
    if (task.svgScene) {
      lines.push(`VISUAL_SCENE_SVG_MARKUP: ${task.svgScene}`);
    }
    return lines.join('\n');
  }
}

export async function evaluateSpeakingSubmission(params: {
  task: SpeakingTaskSpec;
  audioBuffer: Buffer;
  mimeType: string;
  durationSec: number;
  rmsDb?: number;
  silenceRatio?: number;
  clippingDetected?: boolean;
  isFullMock?: boolean;
}): Promise<MultiAgentEvaluation> {
  // STAGE 0: Zero-Cost Deterministic Pre-Flight Validator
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

  const settings = getPublicSettings();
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

  // SHA-256 Deduplication Cache Lookup
  const cached = getCachedEvaluation(sha256Key);
  if (cached) return cached;

  const taskContext = formatTaskContext(params.task);
  const base64Audio = params.audioBuffer.toString('base64');
  // Normalize Safari audio/mp4 or audio/webm;codecs=opus to clean base MIME type for Gemini
  const cleanMime = params.mimeType.split(';')[0].trim() || 'audio/mp4';
  const audioPart: Part = {
    inlineData: {
      mimeType: cleanMime,
      data: base64Audio,
    },
  };

  const telemetry: StageTelemetry[] = [];

  // STAGE 1: Primary ETS Examiner (gemini-3.5-flash-lite, thinkingLevel="low")
  const s1Res = await runStructuredAgentCall<Stage1ExaminerReport>({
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
    model: settings.examinerModel,
    thinkingLevel: settings.examinerThinking,
    inputTokens: s1Res.inputTokens,
    cachedInputTokens: s1Res.cachedInputTokens,
    thinkingTokens: s1Res.thinkingTokens,
    outputTokens: s1Res.outputTokens,
    costUsd: s1Res.costUsd,
    latencyMs: s1Res.latencyMs,
  });

  // Compute dynamic Stage 2 Auditor routing & escalation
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
  const isBorderlinePolimi =
    Math.abs(s1Projected200 - polimiTargets.speakingHalfBenchmark) <= 15;
  const isHighWeightSpk = params.task.questionNumber >= 8 || Boolean(params.isFullMock);

  let auditorModel = settings.auditorModel;
  let auditorThinking: ThinkingLevelSetting = isHighWeightSpk
    ? settings.auditorHighThinking
    : settings.auditorLowThinking;

  // Ultra-Budget Mode uses fast minimal/low audit on short drills Q1-Q10, keeping full auditor on Q11/Mock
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

  // Run STAGE 2 (Adversarial Auditor) & STAGE 3 (Italian Coach) IN PARALLEL to slash latency!
  const s1Transcript = s1Res.data.transcript || '(No transcript)';
  const [s2Res, s3Res] = await Promise.all([
    runStructuredAgentCall<Stage2AuditorReport>({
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
    runStructuredAgentCall<Stage3CoachReport>({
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

  // Conditional Escalation Only: abs(scoreDelta) >= 1.5 rubric points (hard-capped at 1 retry with 18s timeout)
  const actualDelta =
    s2Res.data.finalRubricScore - s1Res.data.preliminaryRubricScore;
  if (Math.abs(actualDelta) >= 1.5) {
    try {
      const tieRes = await runStructuredAgentCall<Stage2AuditorReport>({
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
        tieBreakerNote: `Triggered tie-breaker because initial audit delta was ${actualDelta.toFixed(
          1
        )} pts.`,
      };
    } catch {
      finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
    }
  } else {
    finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
  }

  telemetry.push({
    stage: 'stage3_coach',
    model: settings.coachModel,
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

  const totalCostUsd = Number(
    telemetry.reduce((acc, t) => acc + t.costUsd, 0).toFixed(6)
  );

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

  persistEvaluationSideEffects(evaluation);
  return evaluation;
}

export async function evaluateWritingSubmission(params: {
  task: WritingTaskSpec;
  text: string;
  isFullMock?: boolean;
  writingMode?: WritingQ8Mode;
}): Promise<MultiAgentEvaluation> {
  const effectiveWritingMode: WritingQ8Mode | undefined =
    params.task.questionNumber === 8
      ? params.isFullMock
        ? 'free300'
        : params.writingMode || 'free300'
      : undefined;

  // STAGE 0: Zero-Cost Deterministic Pre-Flight Validator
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

  const settings = getPublicSettings();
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

  const cached = getCachedEvaluation(sha256Key);
  if (cached) return cached;

  const effectiveTask: WritingTaskSpec =
    effectiveWritingMode === 'warmup150'
      ? { ...params.task, allocatedMinutes: 10, targetMinWords: 150 }
      : params.task;
  const taskContext = formatTaskContext(effectiveTask);
  const telemetry: StageTelemetry[] = [];

  // STAGE 1: Primary ETS Examiner
  const s1Res = await runStructuredAgentCall<Stage1ExaminerReport>({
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
    model: settings.examinerModel,
    thinkingLevel: settings.examinerThinking,
    inputTokens: s1Res.inputTokens,
    cachedInputTokens: s1Res.cachedInputTokens,
    thinkingTokens: s1Res.thinkingTokens,
    outputTokens: s1Res.outputTokens,
    costUsd: s1Res.costUsd,
    latencyMs: s1Res.latencyMs,
  });

  // Dynamic Stage 2 Auditor Routing
  const weight = getWritingTaskWeight(params.task.questionNumber);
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
  const isBorderlinePolimi =
    Math.abs(s1Projected200 - polimiTargets.writingHalfBenchmark) <= 15;
  const isHighWeightWrt = params.task.questionNumber >= 6 || Boolean(params.isFullMock);

  let auditorModel = settings.auditorModel;
  let auditorThinking: ThinkingLevelSetting = isHighWeightWrt
    ? settings.auditorHighThinking
    : settings.auditorLowThinking;

  // Ultra-Budget Mode uses fast minimal audit on short drills Q1-5 while keeping full auditor on Q6-8/Mock
  const isFastWrtDrill = settings.ultraBudgetMode && params.task.questionNumber <= 5 && !params.isFullMock;
  if (isFastWrtDrill) {
    auditorModel = settings.examinerModel;
    auditorThinking = 'minimal';
  }

  // Run STAGE 2 (Adversarial Auditor) first so hallucinated errors are purged before Stage 3 coaching!
  const s2Res = await runStructuredAgentCall<Stage2AuditorReport>({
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

  const actualDelta =
    s2Res.data.finalRubricScore - s1Res.data.preliminaryRubricScore;
  if (Math.abs(actualDelta) >= 1.5) {
    try {
      const tieRes = await runStructuredAgentCall<Stage2AuditorReport>({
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
        tieBreakerNote: `Triggered tie-breaker because initial audit delta was ${actualDelta.toFixed(
          1
        )} pts.`,
      };
    } catch {
      finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
    }
  } else {
    finalStage2.scoreDelta = Number(actualDelta.toFixed(2));
  }

  finalStage2 = sanitizeWritingStage2Report(finalStage2, params.text.trim());

  const s3Res = await runStructuredAgentCall<Stage3CoachReport>({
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
    model: settings.coachModel,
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

  const totalCostUsd = Number(
    telemetry.reduce((acc, t) => acc + t.costUsd, 0).toFixed(6)
  );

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

  persistEvaluationSideEffects(evaluation);
  return evaluation;
}

function persistEvaluationSideEffects(evaluation: MultiAgentEvaluation): void {
  saveCachedEvaluation(evaluation);

  const prefix = evaluation.modality === 'speaking' ? 'SPK' : 'WRT';
  const bucketKey = `${prefix}_Q${evaluation.questionNumber}`;

  recordPartAccuracy(
    bucketKey,
    evaluation.stage2.finalRubricScore,
    evaluation.stage2.maxRubricScore
  );

  recordExamAttempt({
    id: evaluation.evaluationId,
    examType: evaluation.modality,
    partKey: bucketKey,
    rawScore: evaluation.stage2.finalRubricScore,
    maxRawScore: evaluation.stage2.maxRubricScore,
    scaledScore: evaluation.scaledScore200,
    maxScaledScore: 200,
    metadata: { sha256Key: evaluation.sha256Key, costUsd: evaluation.totalCostUsd },
  });

  // Automatically feed Stage 3's caught Italian L1 traps into Spaced Repetition Mistake Notebook!
  const partLabel =
    evaluation.modality === 'speaking'
      ? `Speaking Q${evaluation.questionNumber}`
      : `Writing Q${evaluation.questionNumber}`;

  for (const trap of evaluation.stage3.italianL1Traps || []) {
    if (!trap.whatYouUsed || !trap.naturalUpgrade) continue;
    const dedupKey = sha256Hex(`${partLabel}:${trap.category}:${trap.whatYouUsed.toLowerCase()}`);
    upsertSrsMistake({
      dedupKey,
      sourceType: 'l1_trap',
      partLabel,
      frontPrompt: `Upgrade this Italian L1 transfer (${trap.category.replace(/_/g, ' ')}):`,
      userMistake: trap.whatYouUsed,
      correctTarget: trap.naturalUpgrade,
      explanationIt: trap.ruleIt,
      explanationEn: trap.ruleEn,
    });
  }
}

export async function getOrGenerateWritingQ8Ideas(task: WritingTaskSpec): Promise<WritingQ8Ideas> {
  // 1. Check permanent SQLite cache first ($0 instant hit)
  const cached = getCachedWritingIdeas(task.id);
  if (cached) return cached;

  const sideA = task.ideaSideLabels?.agree || 'Agree (Side A)';
  const sideB = task.ideaSideLabels?.disagree || 'Disagree (Side B)';

  try {
    // 2. Single ultra-cheap text-only call to gemini-3.5-flash-lite (minimal thinking, ~180 output tokens)
    const res = await runStructuredAgentCall<Omit<WritingQ8Ideas, 'taskId'>>({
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

    // 3. Save permanently to SQLite + Supabase so it is never billed twice
    saveCachedWritingIdeas(ideas);
    return ideas;
  } catch (err: unknown) {
    const e = err as Error & { code?: string };
    if (e.code === 'MISSING_API_KEY') {
      return getBuiltInFallbackQ8Ideas(task);
    }
    throw err;
  }
}
