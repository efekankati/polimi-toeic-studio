import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  BookOpen,
  Mic,
  PenTool,
  Zap,
  Award,
  ChevronRight,
  ChevronLeft,
  Loader2,
} from 'lucide-react';
import type {
  AppSettings,
  LRStimulusGroup,
  MultiAgentEvaluation,
} from '../../../shared/types';
import {
  getSpeakingTaskWeight,
  getWritingTaskWeight,
  rubricToScaled200,
} from '../../../shared/etsScoring';
import { resolvePolimiTargets } from '../../../shared/polimiPresets';
import { clientApi, type TestAttemptSummary } from '../../utils/api';
import { preloadAudioBatch } from '../../utils/safariAudio';
import TestBriefingCard from '../common/TestBriefingCard';
import LrSimulator from '../lr/LrSimulator';
import SpeakingSimulator, { type SavedSpeakingTake } from '../speaking/SpeakingSimulator';
import WritingSimulator from '../writing/WritingSimulator';
import TengSprintSimulator from '../teng/TengSprintSimulator';

interface Props {
  testNumber: number;
  variant?: 'full' | 'mini30';
  skipBriefing?: boolean;
  settings: AppSettings;
  onBack: () => void;
  onAttemptSaved: () => void;
}

type SectionId = 'lr' | 'listening' | 'reading' | 'speaking' | 'writing' | 'teng';

const FULL_SECTIONS: Array<{
  id: SectionId;
  label: string;
  short: string;
  icon: typeof Headphones;
}> = [
  { id: 'lr', label: '1. L&R (200 Q)', short: 'L&R', icon: Headphones },
  { id: 'speaking', label: '2. Speaking (11 Q)', short: 'Speaking', icon: Mic },
  { id: 'writing', label: '3. Writing (8 Q)', short: 'Writing', icon: PenTool },
  { id: 'teng', label: '4. TENG (30 Q)', short: 'TENG', icon: Zap },
];

const MINI30_SECTIONS: Array<{
  id: SectionId;
  label: string;
  short: string;
  icon: typeof Headphones;
}> = [
  { id: 'listening', label: '1. Listening (10 Q • 6m)', short: 'Listen', icon: Headphones },
  { id: 'reading', label: '2. Reading (10 Q • 6m)', short: 'Read', icon: BookOpen },
  { id: 'speaking', label: '3. Speaking (5 Q • 8m)', short: 'Speak', icon: Mic },
  { id: 'writing', label: '4. Writing (3 Q • 10m)', short: 'Write', icon: PenTool },
];

export default function CompleteExamSimulator({
  testNumber,
  variant = 'full',
  skipBriefing = false,
  settings,
  onBack,
  onAttemptSaved,
}: Props) {
  const isMini30 = variant === 'mini30';
  const sections = isMini30 ? MINI30_SECTIONS : FULL_SECTIONS;
  const [inBriefing, setInBriefing] = useState(!skipBriefing);
  const [activeSection, setActiveSection] = useState<SectionId>(isMini30 ? 'listening' : 'lr');
  const [pastSummary, setPastSummary] = useState<TestAttemptSummary | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finishStatus, setFinishStatus] = useState('');
  const [liveSectionScores, setLiveSectionScores] = useState<{
    listeningScaled: number | null;
    readingScaled: number | null;
    speakingScore: number | null;
    writingScore: number | null;
    tengScore: number | null;
  }>({
    listeningScaled: null,
    readingScaled: null,
    speakingScore: null,
    writingScore: null,
    tengScore: null,
  });
  const [completedReport, setCompletedReport] = useState<{
    combinedScaled: number;
    lrScore: number;
    listeningScaled: number;
    readingScaled: number;
    speakingScore: number;
    writingScore: number;
    tengScore: number;
  } | null>(null);

  const partKey = isMini30 ? `FULL_MINI30_TEST_${testNumber}` : `FULL_COMPLETE_TEST_${testNumber}`;
  const polimiTargets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );

  async function refreshLiveSectionBadges() {
    const spkKey = isMini30 ? `SPK_MINI_TEST_${testNumber}` : `SPK_MOCK_TEST_${testNumber}`;
    const wrtKey = isMini30 ? `WRT_MINI_TEST_${testNumber}` : `WRT_MOCK_TEST_${testNumber}`;
    if (isMini30) {
      const [lSum, rSum, sSum, wSum] = await Promise.all([
        clientApi.getAttemptSummary(`LR_LISTEN_MINI10_TEST_${testNumber}`).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(`LR_READ_MINI10_TEST_${testNumber}`).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(spkKey).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(wrtKey).catch(() => ({ summary: null })),
      ]);
      setLiveSectionScores({
        listeningScaled: lSum.summary ? lSum.summary.listeningScaled ?? lSum.summary.lastScore : null,
        readingScaled: rSum.summary ? rSum.summary.readingScaled ?? rSum.summary.lastScore : null,
        speakingScore: sSum.summary ? sSum.summary.lastScore : null,
        writingScore: wSum.summary ? wSum.summary.lastScore : null,
        tengScore: null,
      });
    } else {
      const [lrSum, sSum, wSum, tSum] = await Promise.all([
        clientApi.getAttemptSummary(`LR_MOCK_TEST_${testNumber}`).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(spkKey).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(wrtKey).catch(() => ({ summary: null })),
        clientApi.getAttemptSummary(`TENG_TEST_${testNumber}`).catch(() => ({ summary: null })),
      ]);
      setLiveSectionScores({
        listeningScaled: lrSum.summary?.listeningScaled ?? null,
        readingScaled: lrSum.summary?.readingScaled ?? null,
        speakingScore: sSum.summary ? sSum.summary.lastScore : null,
        writingScore: wSum.summary ? wSum.summary.lastScore : null,
        tengScore: tSum.summary ? tSum.summary.lastScore : null,
      });
    }
  }

  useEffect(() => {
    clientApi
      .getAttemptSummary(partKey)
      .then((res) => {
        if (res.summary) setPastSummary(res.summary);
      })
      .catch(() => {});
    refreshLiveSectionBadges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partKey]);

  // Preload Listening + Speaking audio right on the 4-Skills Briefing page so Q1 starts with 0ms wait!
  useEffect(() => {
    if (!settings.hasApiKey) return;
    const abortCtrl = new AbortController();

    (async () => {
      try {
        const [lrRes, spkRes] = await Promise.all([
          clientApi.getLrBank({
            fullMock: !isMini30,
            preset: isMini30 ? 'listening_mini10' : 'full200',
            testNumber,
          }),
          clientApi.getSpeakingBank(testNumber, isMini30 ? 'mini' : 'mock'),
        ]);
        if (abortCtrl.signal.aborted) return;

        const lrListening = (lrRes.groups || []).filter(
          (g) => g.section === 'listening' && g.audioScript
        );
        const targetLr = isMini30 ? lrListening : lrListening.slice(0, 6);
        const spkPrompts = (spkRes.tasks || []).filter((t) => Boolean(t.audioPromptScript));

        await preloadAudioBatch(
          [
            ...targetLr.map((g) => ({
              id: g.id,
              script: g.audioScript!,
              accent: g.accent || 'US',
              existingUrl: g.ttsAudioUrl,
            })),
            ...spkPrompts.map((t) => ({
              id: t.id,
              script: t.audioPromptScript!,
              accent: t.accent || 'US',
            })),
          ],
          { concurrency: 3, signal: abortCtrl.signal }
        );
      } catch {
        // Ignore background preload errors
      }
    })();

    return () => abortCtrl.abort();
  }, [testNumber, isMini30, settings.hasApiKey]);

  const currentIdx = sections.findIndex((s) => s.id === activeSection);

  async function finalizeLrSectionFromCheckpointIfNeeded(params: {
    checkpointKey: string;
    summaryKey: string;
    mode: 'mini' | 'mock';
    preset: string;
  }): Promise<{
    listeningScaled: number | null;
    readingScaled: number | null;
    totalScaled: number;
    hasAttempt: boolean;
  }> {
    const cpRes = await clientApi
      .getCheckpoint(params.checkpointKey)
      .catch(() => ({ checkpoint: null }));
    const cpState = cpRes.checkpoint?.state as Record<string, unknown> | undefined;
    const cpGroups = (cpState?.groups as LRStimulusGroup[]) || [];
    const cpAnswers = (cpState?.answers as Record<string, number>) || {};

    if (cpGroups.length > 0 && Object.keys(cpAnswers).length > 0) {
      const questions = cpGroups.flatMap((g) => g.questions);
      if (questions.length > 0) {
        const sub = await clientApi.submitLrAttempt({
          mode: params.mode,
          testNumber,
          preset: params.preset,
          answers: cpAnswers,
          questions: questions as unknown as Array<Record<string, unknown>>,
        });
        await clientApi.deleteCheckpoint(params.checkpointKey).catch(() => {});
        return {
          listeningScaled: sub.listeningScaled,
          readingScaled: sub.readingScaled,
          totalScaled: sub.totalScaled,
          hasAttempt: true,
        };
      }
    }

    const sumRes = await clientApi
      .getAttemptSummary(params.summaryKey)
      .catch(() => ({ summary: null }));
    if (sumRes.summary) {
      return {
        listeningScaled: sumRes.summary.listeningScaled ?? null,
        readingScaled: sumRes.summary.readingScaled ?? null,
        totalScaled: sumRes.summary.lastScore || 0,
        hasAttempt: true,
      };
    }

    return {
      listeningScaled: null,
      readingScaled: null,
      totalScaled: 0,
      hasAttempt: false,
    };
  }

  async function finalizeSpeakingScore(): Promise<number> {
    const spkMode = isMini30 ? 'mini' : 'mock';
    const spkSummaryKey = isMini30 ? `SPK_MINI_TEST_${testNumber}` : `SPK_MOCK_TEST_${testNumber}`;
    const spkSessionKey = `speaking_${spkMode}_t${testNumber}`;

    const [sumRes, cpRes, bankRes] = await Promise.all([
      clientApi.getAttemptSummary(spkSummaryKey).catch(() => ({ summary: null })),
      clientApi.getCheckpoint(spkSessionKey).catch(() => ({ checkpoint: null })),
      clientApi.getSpeakingBank(testNumber, spkMode).catch(() => ({ tasks: [] })),
    ]);

    const cpState = cpRes.checkpoint?.state as Record<string, unknown> | undefined;
    const cpEvals: Record<string, MultiAgentEvaluation> = {
      ...((cpState?.sessionEvals as Record<string, MultiAgentEvaluation>) || {}),
    };
    const recordedTakes = (cpState?.recordedTakes as Record<string, SavedSpeakingTake>) || {};
    const rawTasks = bankRes.tasks || [];
    const taskList =
      spkMode === 'mini'
        ? rawTasks.filter((t) => [1, 3, 6, 9, 11].includes(t.questionNumber))
        : rawTasks;

    // Auto-grade any recorded Speaking takes the candidate didn't manually click "Score" on!
    const ungradedTakes = taskList.filter((t) => Boolean(recordedTakes[t.id]) && !cpEvals[t.id]);
    if (ungradedTakes.length > 0 && settings.hasApiKey) {
      for (let i = 0; i < ungradedTakes.length; i++) {
        const t = ungradedTakes[i];
        const take = recordedTakes[t.id];
        setFinishStatus(
          `Grading remaining Speaking recording ${i + 1} of ${ungradedTakes.length} (Q${t.questionNumber})...`
        );
        try {
          const res = await clientApi.evaluateSpeaking({
            taskId: t.id,
            audioBase64: take.base64,
            mimeType: take.mimeType,
            durationSec: take.durationSec,
            rmsDb: take.rmsDb,
            silenceRatio: take.silenceRatio,
            clippingDetected: take.clippingDetected,
            isFullMock: spkMode === 'mock',
          });
          cpEvals[t.id] = res.evaluation;
        } catch {
          // continue
        }
      }
    }

    const evalArr = Object.values(cpEvals);
    if (evalArr.length > 0) {
      const computed = rubricToScaled200(
        evalArr.map((ev) => ({
          rubricScore: ev.stage2.finalRubricScore,
          maxRubricScore: ev.stage2.maxRubricScore,
          weight: getSpeakingTaskWeight(ev.questionNumber),
        }))
      );
      const rawScore = Number(
        evalArr.reduce((acc, ev) => acc + ev.stage2.finalRubricScore, 0).toFixed(2)
      );
      await Promise.all([
        clientApi
          .submitSpeakingAttempt({
            mode: spkMode,
            testNumber,
            scaledScore: computed,
            rawScore,
            maxRawScore: isMini30 ? 17 : 35,
          })
          .catch(() => {}),
        cpState
          ? clientApi
              .saveCheckpoint(spkSessionKey, {
                moduleKind: 'speaking',
                label: `TOEIC Speaking ${spkMode === 'mock' ? 'Mock' : 'Mini'} (${evalArr.length}/${taskList.length} graded • ${computed}/200)`,
                state: { ...cpState, sessionEvals: cpEvals, recordedTakes },
              })
              .catch(() => {})
          : Promise.resolve(),
      ]);
      return computed;
    }

    return sumRes.summary?.lastScore || 0;
  }

  async function finalizeWritingScore(): Promise<number> {
    const wrtMode = isMini30 ? 'mini' : 'mock';
    const wrtSummaryKey = isMini30 ? `WRT_MINI_TEST_${testNumber}` : `WRT_MOCK_TEST_${testNumber}`;
    const wrtSessionKey = `writing_${wrtMode}_t${testNumber}`;

    const [sumRes, cpRes, bankRes] = await Promise.all([
      clientApi.getAttemptSummary(wrtSummaryKey).catch(() => ({ summary: null })),
      clientApi.getCheckpoint(wrtSessionKey).catch(() => ({ checkpoint: null })),
      clientApi.getWritingBank(testNumber, wrtMode).catch(() => ({ tasks: [] })),
    ]);

    const cpState = cpRes.checkpoint?.state as Record<string, unknown> | undefined;
    const drafts = (cpState?.drafts as Record<string, string>) || {};
    const evaluations: Record<string, MultiAgentEvaluation> = {
      ...((cpState?.evaluations as Record<string, MultiAgentEvaluation>) || {}),
    };

    const rawTasks = bankRes.tasks || [];
    const taskList =
      wrtMode === 'mini'
        ? rawTasks.filter((t) => [1, 6, 8].includes(t.questionNumber))
        : rawTasks;

    const ungradedTasks = taskList.filter((t) => {
      const text = (drafts[t.id] || '').trim();
      const wc = text ? text.split(/\s+/).length : 0;
      return wc >= 2 && !evaluations[t.id];
    });

    if (ungradedTasks.length > 0 && settings.hasApiKey) {
      for (let i = 0; i < ungradedTasks.length; i++) {
        const t = ungradedTasks[i];
        setFinishStatus(
          `Grading remaining Writing task ${i + 1} of ${ungradedTasks.length} (Q${t.questionNumber})...`
        );
        try {
          const res = await clientApi.evaluateWriting({
            taskId: t.id,
            text: drafts[t.id] || '',
            isFullMock: wrtMode === 'mock',
          });
          evaluations[t.id] = res.evaluation;
        } catch {
          // continue
        }
      }
    }

    const evalArr = Object.values(evaluations);
    if (evalArr.length > 0) {
      const computed = rubricToScaled200(
        evalArr.map((ev) => ({
          rubricScore: ev.stage2.finalRubricScore,
          maxRubricScore: ev.stage2.maxRubricScore,
          weight: getWritingTaskWeight(ev.questionNumber),
        }))
      );
      const rawScore = Number(
        evalArr.reduce((acc, ev) => acc + ev.stage2.finalRubricScore, 0).toFixed(2)
      );
      const maxRawScore = taskList.reduce((acc, t) => acc + t.maxRubricScore, 0) || 28;
      await Promise.all([
        clientApi
          .submitWritingAttempt({
            mode: wrtMode,
            testNumber,
            scaledScore: computed,
            rawScore,
            maxRawScore,
          })
          .catch(() => {}),
        cpState
          ? clientApi
              .saveCheckpoint(wrtSessionKey, {
                moduleKind: 'writing',
                label: `TOEIC Writing ${wrtMode === 'mock' ? 'Mock' : 'Mini'} (${evalArr.length}/${taskList.length} graded • ${computed}/200)`,
                state: { ...cpState, evaluations },
              })
              .catch(() => {})
          : Promise.resolve(),
      ]);
      return computed;
    }

    return sumRes.summary?.lastScore || 0;
  }

  async function finalizeTengScore(): Promise<number> {
    if (isMini30) return 0;
    const tengSessionKey = `teng_test_${testNumber}`;
    const [cpRes, sumRes] = await Promise.all([
      clientApi.getCheckpoint(tengSessionKey).catch(() => ({ checkpoint: null })),
      clientApi.getAttemptSummary(`TENG_TEST_${testNumber}`).catch(() => ({ summary: null })),
    ]);

    const cpAnswers = (cpRes.checkpoint?.state?.answers as Record<string, number>) || {};
    if (Object.keys(cpAnswers).length > 0) {
      const bank = await clientApi.getTengBank(testNumber).catch(() => ({ questions: [] }));
      const qs = bank.questions || [];
      if (qs.length > 0) {
        const rawCorrect = qs.reduce(
          (acc, q) => acc + (cpAnswers[q.id] === q.correctIndex ? 1 : 0),
          0
        );
        await clientApi.submitTengAttempt(rawCorrect, qs.length, testNumber).catch(() => {});
        await clientApi.deleteCheckpoint(tengSessionKey).catch(() => {});
        return rawCorrect;
      }
    }

    return sumRes.summary?.lastScore || 0;
  }

  async function handleFinishCompleteExam() {
    if (finishing) return;
    setFinishing(true);
    setFinishStatus('Finalizing Listening, Reading, Speaking & Writing scores separately...');
    try {
      // Allow any unmount checkpoint flush from the active simulator to complete first
      await new Promise((r) => setTimeout(r, 180));

      let listeningScaled = 0;
      let readingScaled = 0;
      let lrScore = 0;

      if (isMini30) {
        const [listenRes, readRes, legacyLr] = await Promise.all([
          finalizeLrSectionFromCheckpointIfNeeded({
            checkpointKey: `lr_listening_mini10_t${testNumber}`,
            summaryKey: `LR_LISTEN_MINI10_TEST_${testNumber}`,
            mode: 'mini',
            preset: 'listening_mini10',
          }),
          finalizeLrSectionFromCheckpointIfNeeded({
            checkpointKey: `lr_reading_mini10_t${testNumber}`,
            summaryKey: `LR_READ_MINI10_TEST_${testNumber}`,
            mode: 'mini',
            preset: 'reading_mini10',
          }),
          clientApi
            .getAttemptSummary(`LR_MINI_TEST_${testNumber}`)
            .catch(() => ({ summary: null })),
        ]);

        listeningScaled =
          listenRes.listeningScaled ??
          (listenRes.hasAttempt ? listenRes.totalScaled : legacyLr.summary?.listeningScaled ?? 0);
        readingScaled =
          readRes.readingScaled ??
          (readRes.hasAttempt ? readRes.totalScaled : legacyLr.summary?.readingScaled ?? 0);
        lrScore = listeningScaled + readingScaled;
      } else {
        const fullLrRes = await finalizeLrSectionFromCheckpointIfNeeded({
          checkpointKey: `lr_mock_t${testNumber}`,
          summaryKey: `LR_MOCK_TEST_${testNumber}`,
          mode: 'mock',
          preset: 'full200',
        });
        listeningScaled = fullLrRes.listeningScaled ?? 0;
        readingScaled = fullLrRes.readingScaled ?? 0;
        lrScore =
          fullLrRes.listeningScaled != null && fullLrRes.readingScaled != null
            ? fullLrRes.listeningScaled + fullLrRes.readingScaled
            : fullLrRes.totalScaled;
      }

      const [speakingScore, writingScore, tengScore] = await Promise.all([
        finalizeSpeakingScore(),
        finalizeWritingScore(),
        finalizeTengScore(),
      ]);

      const res = await clientApi.submitCompleteAttempt({
        testNumber,
        variant,
        lrScore,
        listeningScaled,
        readingScaled,
        speakingScore,
        writingScore,
        tengScore,
      });

      setCompletedReport({
        combinedScaled: res.combinedScaled,
        lrScore,
        listeningScaled,
        readingScaled,
        speakingScore,
        writingScore,
        tengScore,
      });
      onAttemptSaved();
    } finally {
      setFinishing(false);
      setFinishStatus('');
    }
  }

  function handleChildAttemptSaved() {
    refreshLiveSectionBadges();
    onAttemptSaved();
  }

  if (completedReport) {
    const swTotal = completedReport.speakingScore + completedReport.writingScore;
    const lrPassed = completedReport.lrScore >= polimiTargets.lrTarget;
    const swPassed = swTotal >= polimiTargets.swTarget;
    const skillCards = [
      {
        label: '1. Listening',
        score: completedReport.listeningScaled,
        max: 495,
        target: Math.round(polimiTargets.lrTarget / 2),
        color: '#007AFF',
      },
      {
        label: '2. Reading',
        score: completedReport.readingScaled,
        max: 495,
        target: Math.floor(polimiTargets.lrTarget / 2),
        color: '#34C759',
      },
      {
        label: '3. Speaking',
        score: completedReport.speakingScore,
        max: 200,
        target: polimiTargets.speakingHalfBenchmark,
        color: '#FF2D55',
      },
      {
        label: '4. Writing',
        score: completedReport.writingScore,
        max: 200,
        target: polimiTargets.writingHalfBenchmark,
        color: '#5856D6',
      },
    ];

    return (
      <div className="max-w-3xl mx-auto ios-card p-6 sm:p-8 space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#34C759]/15 text-[#34C759] flex items-center justify-center mx-auto">
            <Award className="w-8 h-8" />
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {isMini30
              ? `4-Skills Mini-Test (30m) • Test ${testNumber}`
              : `Complete 4-Skills Exam • Test ${testNumber}`}
          </div>
          <h2 className="text-2xl font-extrabold">
            {isMini30 ? '4-Skills Mini Score Report' : 'Complete 4-Skills Score Report'}
          </h2>
          <div className="text-4xl sm:text-5xl font-black text-[#007AFF] tabular-nums">
            {completedReport.combinedScaled}{' '}
            <span className="text-lg font-semibold text-slate-400">/ 1390</span>
          </div>
          <div className="text-xs font-semibold text-slate-500 tabular-nums">
            Listening ({completedReport.listeningScaled}) + Reading ({completedReport.readingScaled}) + Speaking (
            {completedReport.speakingScore}) + Writing ({completedReport.writingScore}) ={' '}
            <strong className="text-slate-900 dark:text-white">
              {completedReport.combinedScaled} / 1390
            </strong>
          </div>
        </div>

        {/* 4 SEPARATE INDIVIDUAL SKILL CARDS */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Individual Skill Breakdown (4 Separate Scores)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {skillCards.map((sk) => {
              const pct = Math.min(100, Math.round((sk.score / sk.max) * 100));
              const met = sk.score >= sk.target;
              return (
                <div
                  key={sk.label}
                  className="p-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-2 border border-black/5 dark:border-white/5"
                >
                  <div className="text-xs font-bold text-slate-500">{sk.label}</div>
                  <div className="text-2xl font-black tabular-nums" style={{ color: sk.color }}>
                    {sk.score}
                    <span className="text-xs font-semibold text-slate-400">/{sk.max}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: sk.color }}
                    />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    {met ? '✓ ' : ''}Benchmark ≥ {sk.target}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2 OFFICIAL ETS CERTIFICATE SUBTOTALS (+ TENG ON FULL EXAM) */}
        <div className={`grid gap-3 ${isMini30 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          <div className="p-4 rounded-2xl bg-[#007AFF]/[0.07] border border-[#007AFF]/20 space-y-1">
            <div className="text-[11px] font-bold uppercase text-[#007AFF]">
              ETS Listening &amp; Reading Subtotal
            </div>
            <div className="text-xl font-extrabold tabular-nums">
              {completedReport.lrScore} <span className="text-xs font-semibold text-slate-400">/ 990</span>
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              L ({completedReport.listeningScaled}) + R ({completedReport.readingScaled}) •{' '}
              <span className={lrPassed ? 'text-[#34C759] font-bold' : ''}>
                Polimi ≥ {polimiTargets.lrTarget}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#34C759]/[0.08] border border-[#34C759]/25 space-y-1">
            <div className="text-[11px] font-bold uppercase text-[#248A3D] dark:text-[#30D158]">
              ETS Speaking &amp; Writing Subtotal
            </div>
            <div className="text-xl font-extrabold tabular-nums">
              {swTotal} <span className="text-xs font-semibold text-slate-400">/ 400</span>
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              S ({completedReport.speakingScore}) + W ({completedReport.writingScore}) •{' '}
              <span className={swPassed ? 'text-[#34C759] font-bold' : ''}>
                Polimi ≥ {polimiTargets.swTarget}
              </span>
            </div>
          </div>

          {!isMini30 && (
            <div className="p-4 rounded-2xl bg-[#FF9500]/[0.08] border border-[#FF9500]/25 space-y-1">
              <div className="text-[11px] font-bold uppercase text-[#FF9500]">
                5. Polimi TENG Sprint
              </div>
              <div className="text-xl font-extrabold tabular-nums">
                {completedReport.tengScore}{' '}
                <span className="text-xs font-semibold text-slate-400">/ 30</span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {completedReport.tengScore >= 24 ? '✓ OFA Exemption Met' : 'OFA Pass ≥ 24/30'}
              </div>
            </div>
          )}
        </div>

        <button type="button" onClick={onBack} className="ios-btn-primary w-full">
          Return to Tests &amp; Mocks
        </button>
      </div>
    );
  }

  if (inBriefing) {
    return (
      <div className="space-y-3">
        {pastSummary && pastSummary.attemptsCount > 0 && (
          <div className="max-w-2xl mx-auto flex justify-end">
            <button
              type="button"
              onClick={() => {
                const l = pastSummary.listeningScaled ?? 0;
                const r = pastSummary.readingScaled ?? 0;
                const lr = pastSummary.lrScore ?? l + r;
                const s = pastSummary.speakingScore ?? 0;
                const w = pastSummary.writingScore ?? 0;
                const t = pastSummary.tengScore ?? 0;
                setCompletedReport({
                  combinedScaled: pastSummary.lastScore || lr + s + w,
                  lrScore: lr,
                  listeningScaled: l,
                  readingScaled: r,
                  speakingScore: s,
                  writingScore: w,
                  tengScore: t,
                });
              }}
              className="ios-btn-secondary text-xs px-3.5 py-1.5"
            >
              View Last Separate Score Report
            </button>
          </div>
        )}
        <TestBriefingCard
          title={
            isMini30
              ? `4-Skills Mini-Test (30m) • Test ${testNumber}`
              : `Complete 4-Skills Exam • Test ${testNumber}`
          }
          categoryLabel={
            isMini30
              ? 'Balanced 30-Minute 4-Skills Simulation (L + R + S + W)'
              : 'Full Exam Suite (Every Category Included)'
          }
          testNumber={testNumber}
          partKey={partKey}
          durationMinutes={isMini30 ? 30 : 215}
          questionCount={isMini30 ? 28 : 249}
          benchmarkTarget={{
            label: 'Polimi Complete Target',
            scoreRequirement: isMini30 ? '1095 / 1390 Proj.' : '1095 / 1390 + 24/30',
          }}
          partsOverview={
            isMini30
              ? [
                  { name: '1. Listening (Parts 1–4)', detail: '10 Questions • 6 Minutes (0–495)' },
                  { name: '2. Reading (Parts 5–7)', detail: '10 Questions • 6 Minutes (0–495)' },
                  { name: '3. Speaking (5 Core Tasks)', detail: 'Read, Picture, Q&A, Schedule, Opinion • 8m (0–200)' },
                  { name: '4. Writing (3 Core Tasks)', detail: 'Picture Sentence, Email, Opinion Essay • 10m (0–200)' },
                ]
              : [
                  { name: '1. Listening & Reading', detail: '200 Questions • 120 Minutes (L /495 + R /495)' },
                  { name: '2. Speaking', detail: '11 Tasks (Q1–Q11) • ~20 Minutes (0–200)' },
                  { name: '3. Writing', detail: '8 Tasks (Q1–Q8) • 60 Minutes (0–200)' },
                  { name: '4. Polimi TENG Sprint', detail: '30 Questions • 15 Minutes (OFA ≥ 24/30)' },
                ]
          }
          instructions={
            isMini30
              ? [
                  'Balanced 30-minute sprint covering Listening, Reading, Speaking, and Writing in one session.',
                  'Each section saves its progress independently; tap Next Section in the top bar anytime.',
                  'Tap Finish 4-Skills Mini at the end to view Listening, Reading, Speaking, and Writing separately plus your /1390 total.',
                ]
              : [
                  'Includes all 4 Polimi & ETS exam categories in a single unified test edition.',
                  'Each section saves its progress independently so you can take breaks between sections.',
                  'Tap Finish Complete Exam at the end to view Listening, Reading, Speaking, Writing, and TENG separately.',
                ]
          }
          summary={pastSummary}
          onStart={() => setInBriefing(false)}
          onBack={onBack}
        />
      </div>
    );
  }

  function getSectionBadge(secId: SectionId): string | null {
    if (secId === 'listening' && liveSectionScores.listeningScaled != null) {
      return `${liveSectionScores.listeningScaled}/495`;
    }
    if (secId === 'reading' && liveSectionScores.readingScaled != null) {
      return `${liveSectionScores.readingScaled}/495`;
    }
    if (
      secId === 'lr' &&
      (liveSectionScores.listeningScaled != null || liveSectionScores.readingScaled != null)
    ) {
      return `L:${liveSectionScores.listeningScaled ?? 0} R:${liveSectionScores.readingScaled ?? 0}`;
    }
    if (secId === 'speaking' && liveSectionScores.speakingScore != null) {
      return `${liveSectionScores.speakingScore}/200`;
    }
    if (secId === 'writing' && liveSectionScores.writingScore != null) {
      return `${liveSectionScores.writingScore}/200`;
    }
    if (secId === 'teng' && liveSectionScores.tengScore != null) {
      return `${liveSectionScores.tengScore}/30`;
    }
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Unified 4-Skills Complete Exam Stepper Bar */}
      <div className="ios-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="ios-btn-secondary px-3 py-1.5 min-h-[36px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Exit Suite
          </button>
          <span className="text-xs sm:text-sm font-bold">
            {isMini30 ? `4-Skills Mini (30m) • Test ${testNumber}` : `Complete 4-Skills • Test ${testNumber}`}
          </span>
        </div>

        {/* 4 Category Switcher with Live Separate Score Pills */}
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            const badge = getSectionBadge(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  active
                    ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{sec.label}</span>
                <span className="sm:hidden">{sec.short}</span>
                {badge && (
                  <span className="px-1.5 py-0.5 rounded bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158] text-[10px] tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentIdx <= 0 || finishing}
            onClick={() => setActiveSection(sections[currentIdx - 1].id)}
            className="ios-btn-secondary px-2.5 py-1.5 min-h-[34px] text-xs disabled:opacity-40"
            title="Previous Section"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {currentIdx < sections.length - 1 ? (
            <button
              type="button"
              disabled={finishing}
              onClick={() => setActiveSection(sections[currentIdx + 1].id)}
              className="ios-btn-primary px-3 py-1.5 min-h-[34px] text-xs inline-flex items-center gap-1"
            >
              <span>Next Section</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={finishing}
              onClick={handleFinishCompleteExam}
              className="ios-btn-primary bg-[#34C759] hover:bg-[#28A745] px-3 py-1.5 min-h-[34px] text-xs inline-flex items-center gap-1"
            >
              {finishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Scoring...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isMini30 ? 'Finish 4-Skills Mini' : 'Finish Complete Exam'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {finishing && finishStatus && (
        <div className="ios-card p-3.5 bg-[#007AFF]/[0.08] border-[#007AFF]/25 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#007AFF]">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{finishStatus}</span>
        </div>
      )}

      {/* Active Category Simulator */}
      {activeSection === 'listening' ? (
        <LrSimulator
          key={`mini30-listen-${testNumber}`}
          config={{
            mode: 'mini',
            testNumber,
            preset: 'listening_mini10',
            durationMinutes: 6,
            title: `Section 1: Listening (10 Q • 6m) • Test ${testNumber}`,
            skipBriefing: true,
          }}
          hasApiKey={settings.hasApiKey}
          onBack={() => setActiveSection('reading')}
          onAttemptSaved={handleChildAttemptSaved}
        />
      ) : activeSection === 'reading' ? (
        <LrSimulator
          key={`mini30-read-${testNumber}`}
          config={{
            mode: 'mini',
            testNumber,
            preset: 'reading_mini10',
            durationMinutes: 6,
            title: `Section 2: Reading (10 Q • 6m) • Test ${testNumber}`,
            skipBriefing: true,
          }}
          hasApiKey={settings.hasApiKey}
          onBack={() => setActiveSection('speaking')}
          onAttemptSaved={handleChildAttemptSaved}
        />
      ) : activeSection === 'lr' ? (
        <LrSimulator
          key={`complete-lr-${testNumber}`}
          config={{
            mode: 'mock',
            testNumber,
            preset: 'full200',
            durationMinutes: 120,
            title: `Section 1: L&R (200 Q) • Test ${testNumber}`,
            skipBriefing: true,
          }}
          hasApiKey={settings.hasApiKey}
          onBack={() => setActiveSection('speaking')}
          onAttemptSaved={handleChildAttemptSaved}
        />
      ) : activeSection === 'speaking' ? (
        <SpeakingSimulator
          key={`complete-spk-${variant}-${testNumber}`}
          mode={isMini30 ? 'mini' : 'mock'}
          testNumber={testNumber}
          skipBriefing={true}
          settings={settings}
          onBack={() => setActiveSection('writing')}
          onAttemptSaved={handleChildAttemptSaved}
        />
      ) : activeSection === 'writing' ? (
        <WritingSimulator
          key={`complete-wrt-${variant}-${testNumber}`}
          mode={isMini30 ? 'mini' : 'mock'}
          testNumber={testNumber}
          skipBriefing={true}
          settings={settings}
          onBack={() => (isMini30 ? handleFinishCompleteExam() : setActiveSection('teng'))}
          onAttemptSaved={handleChildAttemptSaved}
        />
      ) : (
        <TengSprintSimulator
          key={`complete-teng-${testNumber}`}
          testNumber={testNumber}
          skipBriefing={true}
          onBack={handleFinishCompleteExam}
          onAttemptSaved={handleChildAttemptSaved}
        />
      )}
    </div>
  );
}
