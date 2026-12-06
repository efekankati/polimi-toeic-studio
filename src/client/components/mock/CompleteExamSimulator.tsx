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
import { clientApi, type TestAttemptSummary } from '../../utils/api';
import { preloadAudioBatch } from '../../utils/safariAudio';
import TestBriefingCard from '../common/TestBriefingCard';
import LrSimulator from '../lr/LrSimulator';
import SpeakingSimulator from '../speaking/SpeakingSimulator';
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

  useEffect(() => {
    clientApi
      .getAttemptSummary(partKey)
      .then((res) => {
        if (res.summary) setPastSummary(res.summary);
      })
      .catch(() => {});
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

    const [sumRes, cpRes] = await Promise.all([
      clientApi.getAttemptSummary(spkSummaryKey).catch(() => ({ summary: null })),
      clientApi.getCheckpoint(spkSessionKey).catch(() => ({ checkpoint: null })),
    ]);

    const cpEvals = (cpRes.checkpoint?.state?.sessionEvals as Record<string, MultiAgentEvaluation>) || {};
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
      await clientApi
        .submitSpeakingAttempt({
          mode: spkMode,
          testNumber,
          scaledScore: computed,
          rawScore,
          maxRawScore: isMini30 ? 17 : 35,
        })
        .catch(() => {});
      return computed;
    }

    return sumRes.summary?.lastScore || 0;
  }

  async function finalizeWritingScore(): Promise<number> {
    const wrtMode = isMini30 ? 'mini' : 'mock';
    const wrtSummaryKey = isMini30 ? `WRT_MINI_TEST_${testNumber}` : `WRT_MOCK_TEST_${testNumber}`;
    const wrtSessionKey = `writing_${wrtMode}_t${testNumber}`;

    // Wait briefly so any unmount checkpoint flush from WritingSimulator lands first
    await new Promise((r) => setTimeout(r, 150));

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

    // Auto-grade any non-empty written drafts the candidate forgot to click "Verify & Score" on!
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
          // Keep going if one draft fails Stage 0 or network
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
                state: {
                  ...cpState,
                  evaluations,
                },
              })
              .catch(() => {})
          : Promise.resolve(),
      ]);
      return computed;
    }

    return sumRes.summary?.lastScore || 0;
  }

  async function handleFinishCompleteExam() {
    if (finishing) return;
    setFinishing(true);
    setFinishStatus('Aggregating Listening, Reading, Speaking & Writing scores...');
    try {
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

      const [speakingScore, writingScore, tengSum] = await Promise.all([
        finalizeSpeakingScore(),
        finalizeWritingScore(),
        isMini30
          ? Promise.resolve({ summary: null })
          : clientApi.getAttemptSummary(`TENG_TEST_${testNumber}`).catch(() => ({ summary: null })),
      ]);

      const tengScore = tengSum.summary?.lastScore || 0;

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

  if (inBriefing) {
    return (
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
                { name: '1. Listening (Parts 1–4)', detail: '10 Questions • 6 Minutes' },
                { name: '2. Reading (Parts 5–7)', detail: '10 Questions • 6 Minutes' },
                { name: '3. Speaking (5 Core Tasks)', detail: 'Read, Picture, Q&A, Schedule, Opinion • 8m' },
                { name: '4. Writing (3 Core Tasks)', detail: 'Picture Sentence, Email, Opinion Essay • 10m' },
              ]
            : [
                { name: '1. Listening & Reading', detail: '200 Questions • 120 Minutes (10–990)' },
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
                'Tap Finish 4-Skills Mini at the end to automatically tally Listening + Reading + Speaking + Writing (/1390).',
              ]
            : [
                'Includes all 4 Polimi & ETS exam categories in a single unified test edition.',
                'Each section saves its progress independently so you can take breaks between sections.',
                'Tap Start Test below when you are ready to begin Section 1 (Listening & Reading).',
              ]
        }
        summary={pastSummary}
        onStart={() => setInBriefing(false)}
        onBack={onBack}
      />
    );
  }

  if (completedReport) {
    const swTotal = completedReport.speakingScore + completedReport.writingScore;
    return (
      <div className="max-w-2xl mx-auto ios-card p-6 sm:p-8 space-y-6 animate-fade-in">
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
            {isMini30 ? '4-Skills Mini Completed' : 'Full Exam Suite Completed'}
          </h2>
          <div className="text-4xl font-black text-[#007AFF] tabular-nums">
            {completedReport.combinedScaled}{' '}
            <span className="text-base font-semibold text-slate-400">/ 1390</span>
          </div>
          <div className="text-xs font-semibold text-slate-500 tabular-nums">
            L&amp;R Subtotal: <strong>{completedReport.lrScore}/990</strong> (Polimi ≥ 785) • S&amp;W Subtotal:{' '}
            <strong>{swTotal}/400</strong> (Polimi ≥ 310)
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-slate-500">Listening</div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {completedReport.listeningScaled}/495
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-slate-500">Reading</div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {completedReport.readingScaled}/495
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-slate-500">Speaking</div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {completedReport.speakingScore}/200
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-slate-500">Writing</div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5">
              {completedReport.writingScore}/200
            </div>
          </div>
        </div>

        {!isMini30 && (
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] flex items-center justify-between text-xs sm:text-sm font-bold">
            <span className="text-slate-500">Polimi TENG Sprint (OFA ≥ 24/30)</span>
            <span className="tabular-nums">{completedReport.tengScore}/30</span>
          </div>
        )}

        <button type="button" onClick={onBack} className="ios-btn-primary w-full">
          Return to Tests &amp; Mocks
        </button>
      </div>
    );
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

        {/* 4 Category Switcher */}
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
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

      {/* Active Category Simulator (starts immediately at Q1 with skipBriefing=true) */}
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
          onAttemptSaved={onAttemptSaved}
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
          onAttemptSaved={onAttemptSaved}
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
          onAttemptSaved={onAttemptSaved}
        />
      ) : activeSection === 'speaking' ? (
        <SpeakingSimulator
          key={`complete-spk-${variant}-${testNumber}`}
          mode={isMini30 ? 'mini' : 'mock'}
          testNumber={testNumber}
          skipBriefing={true}
          settings={settings}
          onBack={() => setActiveSection('writing')}
          onAttemptSaved={onAttemptSaved}
        />
      ) : activeSection === 'writing' ? (
        <WritingSimulator
          key={`complete-wrt-${variant}-${testNumber}`}
          mode={isMini30 ? 'mini' : 'mock'}
          testNumber={testNumber}
          skipBriefing={true}
          settings={settings}
          onBack={() => (isMini30 ? handleFinishCompleteExam() : setActiveSection('teng'))}
          onAttemptSaved={onAttemptSaved}
        />
      ) : (
        <TengSprintSimulator
          key={`complete-teng-${testNumber}`}
          testNumber={testNumber}
          skipBriefing={true}
          onBack={handleFinishCompleteExam}
          onAttemptSaved={onAttemptSaved}
        />
      )}
    </div>
  );
}
