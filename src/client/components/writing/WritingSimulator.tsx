import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  Sparkles,
  Loader2,
  Lock,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import type {
  AppSettings,
  WritingTaskSpec,
  MultiAgentEvaluation,
} from '../../../shared/types';
import { runWritingStage0Preflight } from '../../../lib/agents/stage0Preflight';
import {
  getWritingTaskWeight,
  rubricToScaled200,
} from '../../../shared/etsScoring';
import { clientApi, type TestAttemptSummary } from '../../utils/api';
import MultiAgentResultSheet from '../results/MultiAgentResultSheet';
import TestBriefingCard from '../common/TestBriefingCard';
import WritingB2Toolkit from './WritingB2Toolkit';

interface Props {
  mode: 'practice' | 'mini' | 'mock';
  testNumber?: number;
  skipBriefing?: boolean;
  initialQuestionNumber?: number;
  settings: AppSettings;
  onBack: () => void;
  onAttemptSaved: () => void;
}

export default function WritingSimulator({
  mode,
  testNumber = 1,
  skipBriefing = false,
  initialQuestionNumber = 1,
  settings,
  onBack,
  onAttemptSaved,
}: Props) {
  const [tasks, setTasks] = useState<WritingTaskSpec[]>([]);
  const [taskIdx, setTaskIdx] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [lockedTasks, setLockedTasks] = useState<Record<string, boolean>>({});
  const [checkedDirectives, setCheckedDirectives] = useState<Record<string, boolean>>({});

  // Official ETS Timers: Q1-5 share 8:00 (480s), Q6 is 10:00 (600s), Q7 is 10:00 (600s), Q8 is 30:00 (1800s)
  const [secondsLeft, setSecondsLeft] = useState(480);
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;
  const [grading, setGrading] = useState(false);
  const [evaluations, setEvaluations] = useState<Record<string, MultiAgentEvaluation>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [inBriefing, setInBriefing] = useState(!skipBriefing);
  const [showB2Toolkit, setShowB2Toolkit] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const latestCheckpointRef = useRef<{
    moduleKind: 'writing';
    label: string;
    state: Record<string, unknown>;
  } | null>(null);
  const [pastSummary, setPastSummary] = useState<TestAttemptSummary | null>(null);
  const [activeCheckpointData, setActiveCheckpointData] = useState<{
    label: string;
    updatedAt: string;
  } | null>(null);

  const sessionKey =
    mode === 'mock'
      ? `writing_mock_t${testNumber}`
      : mode === 'mini'
      ? `writing_mini_t${testNumber}`
      : 'writing_practice';
  const partKey = mode === 'mock' ? `WRT_MOCK_TEST_${testNumber}` : `WRT_MINI_TEST_${testNumber}`;

  useEffect(() => {
    Promise.all([
      clientApi.getWritingBank(testNumber, mode),
      clientApi.getCheckpoint(sessionKey).catch(() => ({ checkpoint: null })),
      mode !== 'practice'
        ? clientApi.getAttemptSummary(partKey).catch(() => ({ summary: null }))
        : Promise.resolve({ summary: null }),
    ]).then(([res, cpRes, sumRes]) => {
      const rawList = res.tasks || [];
      const list =
        mode === 'mini'
          ? rawList.filter((t) => [1, 6, 8].includes(t.questionNumber))
          : rawList;
      setTasks(list);
      if (sumRes.summary) {
        setPastSummary(sumRes.summary);
      }

      const saved = cpRes.checkpoint?.state;
      if (cpRes.checkpoint) {
        setActiveCheckpointData({
          label: cpRes.checkpoint.label || 'In-Progress Writing Session',
          updatedAt: cpRes.checkpoint.updatedAt || '',
        });
      }
      if (
        saved &&
        ((saved.drafts && Object.keys(saved.drafts as object).length > 0) ||
          (saved.evaluations && Object.keys(saved.evaluations as object).length > 0))
      ) {
        setDrafts((saved.drafts as Record<string, string>) || {});
        setLockedTasks((saved.lockedTasks as Record<string, boolean>) || {});
        setCheckedDirectives((saved.checkedDirectives as Record<string, boolean>) || {});
        setEvaluations((saved.evaluations as Record<string, MultiAgentEvaluation>) || {});
        const sIdx = typeof saved.taskIdx === 'number' ? saved.taskIdx : 0;
        setTaskIdx(sIdx);
        if (typeof saved.secondsLeft === 'number') {
          setSecondsLeft(saved.secondsLeft);
        }
        setHydrated(true);
        return;
      }

      const idx = list.findIndex((t) => t.questionNumber === initialQuestionNumber);
      const startIdx = idx >= 0 ? idx : 0;
      setTaskIdx(startIdx);
      if (list[startIdx]) {
        setSecondsLeft(list[startIdx].allocatedMinutes * 60);
      }
      setHydrated(true);
    });
  }, [initialQuestionNumber, sessionKey, mode, testNumber, partKey]);

  const activeTask = tasks[taskIdx];

  // Reset per-section timer when moving across ETS timed blocks (Q1-5 share one 8m timer!)
  function switchTask(nextIdx: number) {
    const prevTask = tasks[taskIdx];
    const nextTask = tasks[nextIdx];
    if (!nextTask) return;

    const samePool =
      prevTask && prevTask.questionNumber <= 5 && nextTask.questionNumber <= 5;
    if (!samePool) {
      setSecondsLeft(nextTask.allocatedMinutes * 60);
    }
    setTaskIdx(nextIdx);
    setErrorMsg('');
  }

  useEffect(() => {
    if (inBriefing || !activeTask || lockedTasks[activeTask.id]) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [inBriefing, activeTask, lockedTasks]);

  const currentText = activeTask ? drafts[activeTask.id] || '' : '';

  function insertToolkitText(snippet: string) {
    if (!activeTask || lockedTasks[activeTask.id]) return;
    setDrafts((prev) => {
      const existing = prev[activeTask.id] || '';
      if (!existing.trim()) {
        return { ...prev, [activeTask.id]: snippet };
      }
      const needsNewline = snippet.includes('\n');
      const separator = needsNewline
        ? existing.endsWith('\n')
          ? ''
          : '\n\n'
        : existing.endsWith(' ') || existing.endsWith('\n')
        ? ''
        : ' ';
      return { ...prev, [activeTask.id]: `${existing}${separator}${snippet}` };
    });
  }

  // Auto-save Writing drafts, evaluations, directive checkboxes, and countdown timer (and flush on unmount)
  useEffect(() => {
    if (!hydrated || !tasks.length) return;
    const nonEmptyCount = Object.values(drafts).filter((d) => d && d.trim().length > 0).length;
    const gradedCount = Object.keys(evaluations).length;
    if (nonEmptyCount === 0 && gradedCount === 0) {
      latestCheckpointRef.current = null;
      return;
    }

    const buildPayload = () => ({
      moduleKind: 'writing' as const,
      label: `TOEIC Writing ${mode === 'mock' ? 'Mock' : mode === 'mini' ? 'Mini' : 'Studio'} (Q${
        tasks[taskIdx]?.questionNumber || 1
      } • ${nonEmptyCount} draft${nonEmptyCount !== 1 ? 's' : ''}, ${gradedCount} graded)`,
      state: {
        routeMeta: { mode, testNumber, qNum: tasks[taskIdx]?.questionNumber || 1 },
        taskIdx,
        drafts,
        lockedTasks,
        checkedDirectives,
        evaluations,
        secondsLeft: secondsLeftRef.current,
      },
    });

    latestCheckpointRef.current = buildPayload();

    const t = setTimeout(() => {
      const payload = buildPayload();
      latestCheckpointRef.current = null;
      clientApi.saveCheckpoint(sessionKey, payload).catch(() => {});
    }, 800);

    const handleHide = () => {
      if (document.visibilityState === 'hidden') {
        const payload = buildPayload();
        latestCheckpointRef.current = null;
        clientApi.saveCheckpoint(sessionKey, payload, true).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleHide);

    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', handleHide);
    };
  }, [hydrated, tasks, taskIdx, drafts, lockedTasks, checkedDirectives, evaluations, mode, testNumber, sessionKey]);

  useEffect(() => {
    return () => {
      if (latestCheckpointRef.current) {
        clientApi.saveCheckpoint(sessionKey, latestCheckpointRef.current, true).catch(() => {});
        latestCheckpointRef.current = null;
      }
    };
  }, [sessionKey]);

  // Live zero-cost Stage 0 metrics as user types!
  const liveStage0 = useMemo(() => {
    if (!activeTask) return null;
    return runWritingStage0Preflight({
      text: currentText,
      questionNumber: activeTask.questionNumber,
      mandatoryWords: activeTask.mandatoryWords,
    });
  }, [activeTask, currentText]);

  async function persistWritingCompositeScore(nextEvaluations: Record<string, MultiAgentEvaluation>) {
    if (mode !== 'mini' && mode !== 'mock') return;
    const list = Object.values(nextEvaluations);
    if (!list.length) return;
    const scaledScore = rubricToScaled200(
      list.map((ev) => ({
        rubricScore: ev.stage2.finalRubricScore,
        maxRubricScore: ev.stage2.maxRubricScore,
        weight: getWritingTaskWeight(ev.questionNumber),
      }))
    );
    const rawScore = Number(
      list.reduce((acc, ev) => acc + ev.stage2.finalRubricScore, 0).toFixed(2)
    );
    const maxRawScore = tasks.reduce((acc, t) => acc + t.maxRubricScore, 0) || 28;
    await clientApi
      .submitWritingAttempt({
        mode,
        testNumber,
        scaledScore,
        rawScore,
        maxRawScore,
      })
      .catch(() => {});
  }

  async function handleSubmitWriting() {
    if (!activeTask) return;
    setGrading(true);
    setErrorMsg('');
    try {
      const res = await clientApi.evaluateWriting({
        taskId: activeTask.id,
        text: currentText,
        isFullMock: mode === 'mock',
      });
      if (mode === 'mock' && (activeTask.questionNumber === 6 || activeTask.questionNumber === 7)) {
        setLockedTasks((prev) => ({ ...prev, [activeTask.id]: true }));
      }
      const nextEvaluations = { ...evaluations, [activeTask.id]: res.evaluation };
      setEvaluations(nextEvaluations);
      await persistWritingCompositeScore(nextEvaluations);
      onAttemptSaved();
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Writing evaluation failed.');
    } finally {
      setGrading(false);
    }
  }

  async function handleScoreAllDrafts() {
    const pendingTasks = tasks.filter((t) => {
      const d = (drafts[t.id] || '').trim();
      const wc = d ? d.split(/\s+/).length : 0;
      return wc >= 2 && !evaluations[t.id];
    });
    if (!pendingTasks.length) return;
    setGrading(true);
    setErrorMsg('');
    try {
      const nextEvaluations = { ...evaluations };
      for (const t of pendingTasks) {
        const res = await clientApi.evaluateWriting({
          taskId: t.id,
          text: drafts[t.id] || '',
          isFullMock: mode === 'mock',
        });
        nextEvaluations[t.id] = res.evaluation;
      }
      setEvaluations(nextEvaluations);
      await persistWritingCompositeScore(nextEvaluations);
      onAttemptSaved();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch writing evaluation failed.');
    } finally {
      setGrading(false);
    }
  }

  async function handleExitWithSave() {
    latestCheckpointRef.current = null;
    const nonEmptyCount = Object.values(drafts).filter((d) => d && d.trim().length > 0).length;
    const gradedCount = Object.keys(evaluations).length;
    if (hydrated && tasks.length && (nonEmptyCount > 0 || gradedCount > 0)) {
      await clientApi
        .saveCheckpoint(
          sessionKey,
          {
            moduleKind: 'writing',
            label: `TOEIC Writing ${mode === 'mock' ? 'Mock' : mode === 'mini' ? 'Mini' : 'Studio'} (Q${
              tasks[taskIdx]?.questionNumber || 1
            } • ${nonEmptyCount} draft${nonEmptyCount !== 1 ? 's' : ''}, ${gradedCount} graded)`,
            state: {
              routeMeta: { mode, testNumber, qNum: tasks[taskIdx]?.questionNumber || 1 },
              taskIdx,
              drafts,
              lockedTasks,
              checkedDirectives,
              evaluations,
              secondsLeft: secondsLeftRef.current,
            },
          },
          true
        )
        .catch(() => {});
    }
    onAttemptSaved();
    onBack();
  }

  if (!activeTask) {
    return <div className="py-16 text-center text-slate-500">Loading Writing Studio...</div>;
  }

  // Pre-Test Briefing / Starter Page (Timer never starts until user clicks Start Test)
  if (inBriefing) {
    const isMock = mode === 'mock';
    const isPractice = mode === 'practice';
    return (
      <TestBriefingCard
        title={
          isPractice
            ? `Writing Studio • Starting at Q${activeTask.questionNumber}`
            : isMock
            ? `TOEIC Writing Mock Exam • Test ${testNumber}`
            : `Writing Express Mini-Test • Test ${testNumber}`
        }
        categoryLabel={
          isPractice
            ? 'Guided Writing Practice Studio'
            : isMock
            ? 'Official 8-Task ETS Writing Simulation'
            : 'Express 3-Task Writing Mini-Test'
        }
        testNumber={testNumber}
        partKey={partKey}
        durationMinutes={isPractice ? activeTask.allocatedMinutes : isMock ? 60 : 25}
        questionCount={tasks.length}
        benchmarkTarget={{
          label: 'Polimi S&W Target',
          scoreRequirement: '150 / 200',
        }}
        partsOverview={
          isMock || isPractice
            ? [
                { name: 'Q1–Q5 Picture Sentences', detail: '8m shared pool • 2 target words each' },
                { name: 'Q6–Q7 Email Responses', detail: '10m each • 3 directives each' },
                { name: 'Q8 Opinion Essay', detail: '30m • ≥300 words (0–5 rubric)' },
              ]
            : [
                { name: '3 Core Writing Tasks', detail: '1 Picture Sentence + 1 Email + 1 Essay' },
                { name: 'Composite ETS Scaling', detail: '0–200 Scaled Score' },
              ]
        }
        instructions={[
          'Q1–Q5 share a common 8-minute pool — you can move freely between them.',
          'Emails (Q6–Q7) require 10 minutes each and must address all 3 required directives.',
          'The essay (Q8) gives 30 minutes; aim for at least 300 well-developed words.',
        ]}
        summary={pastSummary}
        activeCheckpoint={activeCheckpointData}
        onStart={async () => {
          if (activeCheckpointData) {
            await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
            setActiveCheckpointData(null);
            setDrafts({});
            setLockedTasks({});
            setCheckedDirectives({});
            setEvaluations({});
            setTaskIdx(0);
            if (tasks[0]) setSecondsLeft(tasks[0].allocatedMinutes * 60);
          }
          setInBriefing(false);
        }}
        onResumeCheckpoint={() => {
          setInBriefing(false);
        }}
        onBack={onBack}
      />
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const wordCount = currentText.trim() ? currentText.trim().split(/\s+/).length : 0;
  const isLocked = Boolean(lockedTasks[activeTask.id]);
  const currentEval = evaluations[activeTask.id];
  const evalList = Object.values(evaluations);
  const compositeWriting200 = evalList.length
    ? rubricToScaled200(
        evalList.map((ev) => ({
          rubricScore: ev.stage2.finalRubricScore,
          maxRubricScore: ev.stage2.maxRubricScore,
          weight: getWritingTaskWeight(ev.questionNumber),
        }))
      )
    : null;

  const ungradedDraftCount = tasks.filter((t) => {
    const d = (drafts[t.id] || '').trim();
    const wc = d ? d.split(/\s+/).length : 0;
    return wc >= 2 && !evaluations[t.id];
  }).length;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {mode !== 'practice' && (evalList.length > 0 || ungradedDraftCount > 0) && (
        <div className="ios-card p-4 bg-[#5856D6]/[0.08] border-[#5856D6]/25 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-semibold">
          <span>
            {mode === 'mini' ? 'Writing 3-Task Mini-Test' : 'Full 8-Task Writing Mock'}:{' '}
            <strong>
              {evalList.length}/{tasks.length} graded
            </strong>
            {compositeWriting200 !== null && (
              <>
                {' '}
                • Running Composite Score:{' '}
                <strong className="text-[#5856D6] tabular-nums">{compositeWriting200}/200</strong>
              </>
            )}
          </span>
          <div className="flex items-center gap-2">
            {ungradedDraftCount > 0 && (
              <button
                type="button"
                disabled={grading}
                onClick={handleScoreAllDrafts}
                className="ios-btn-secondary text-xs px-3 py-1.5 min-h-[34px]"
              >
                {grading ? 'Grading...' : `Score All Drafts (${ungradedDraftCount})`}
              </button>
            )}
            {taskIdx + 1 < tasks.length && (
              <button
                type="button"
                onClick={() => switchTask(taskIdx + 1)}
                className="ios-btn-primary text-xs px-3.5 py-1.5 min-h-[34px]"
              >
                Next Task →
              </button>
            )}
          </div>
        </div>
      )}
      {/* Top Bar & 8-Task Switcher */}
      <div className="ios-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExitWithSave}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Save &amp; Exit
          </button>
          <div>
            <div className="font-bold text-sm sm:text-base">{activeTask.title}</div>
            <div className="text-xs text-slate-500 tabular-nums">
              {activeTask.questionNumber <= 5
                ? 'Shared 8:00 Pool across Q1–Q5 (Free Navigation)'
                : `${activeTask.allocatedMinutes}:00 Dedicated Block • Rubric 0–${activeTask.maxRubricScore}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowB2Toolkit((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition min-h-[34px] ${
              showB2Toolkit
                ? 'bg-[#007AFF] text-white'
                : 'bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/20'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>B2 Vocab &amp; Skills</span>
          </button>

          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>

          <div className="flex gap-1">
            {tasks.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTask(idx)}
                className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums transition ${
                  idx === taskIdx
                    ? 'bg-[#007AFF] text-white'
                    : drafts[t.id]?.trim()
                    ? 'bg-[#34C759]/20 text-[#34C759]'
                    : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {showB2Toolkit && (
        <WritingB2Toolkit
          activeQuestionNumber={activeTask.questionNumber}
          isLocked={isLocked}
          onInsertText={insertToolkitText}
          onClose={() => setShowB2Toolkit(false)}
        />
      )}

      {/* Split Stimulus + Distraction-Free Editor */}
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* Left Stimulus Column */}
        <div className="ios-card p-5 space-y-4">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
            {activeTask.promptText}
          </p>

          {activeTask.svgScene && (
            <div
              className="rounded-xl overflow-hidden border border-black/5 dark:border-white/10"
              dangerouslySetInnerHTML={{ __html: activeTask.svgScene }}
            />
          )}

          {/* Mandatory Target Words Live Validator (Q1-Q5) */}
          {activeTask.mandatoryWords && (
            <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Mandatory Target Words (Deterministic Check)
              </div>
              <div className="flex flex-wrap gap-2">
                {activeTask.mandatoryWords.map((word, wIdx) => {
                  const matched = liveStage0?.targetWordsValidation?.[wIdx]?.matched;
                  return (
                    <span
                      key={word}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold transition ${
                        matched
                          ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                          : 'bg-white dark:bg-[#1C1C1E] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {matched && <CheckCircle2 className="w-4 h-4 text-[#34C759]" />}
                      <span>{word}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Source Email & Directive Checklist (Q6-Q7) */}
          {activeTask.sourceEmail && (
            <div className="rounded-xl border border-black/10 dark:border-white/10 overflow-hidden text-xs space-y-2 p-4 bg-[#F2F2F7]/60 dark:bg-[#2C2C2E]/60">
              <div className="space-y-0.5 font-mono text-[11px] text-slate-500 border-b border-black/5 dark:border-white/10 pb-2">
                <div><strong>From:</strong> {activeTask.sourceEmail.from}</div>
                <div><strong>To:</strong> {activeTask.sourceEmail.to}</div>
                <div><strong>Subject:</strong> {activeTask.sourceEmail.subject}</div>
                <div><strong>Sent:</strong> {activeTask.sourceEmail.sent}</div>
              </div>
              <div className="text-sm whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100 pt-1 font-sans">
                {activeTask.sourceEmail.body}
              </div>
            </div>
          )}

          {activeTask.directivesChecklist && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Required Directives Checklist
              </div>
              {activeTask.directivesChecklist.map((dir, i) => {
                const key = `${activeTask.id}-${i}`;
                return (
                  <label
                    key={key}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-medium cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedDirectives[key])}
                      onChange={(e) =>
                        setCheckedDirectives((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#007AFF]"
                    />
                    <span>{dir}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Distraction-Free Editor Column */}
        <div className="ios-card p-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 tabular-nums">
            <span>
              Words: <strong className="text-slate-900 dark:text-white">{wordCount}</strong>
              {activeTask.targetMinWords ? ` / ${activeTask.targetMinWords}+ target` : ''}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 text-[#FF9500]">
                <Lock className="w-3.5 h-3.5" /> Locked (Mock Email Rule)
              </span>
            )}
          </div>

          {activeTask.targetMinWords && (
            <div className="h-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  wordCount >= activeTask.targetMinWords ? 'bg-[#34C759]' : 'bg-[#007AFF]'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((wordCount / activeTask.targetMinWords) * 100))}%`,
                }}
              />
            </div>
          )}

          <textarea
            value={currentText}
            disabled={isLocked}
            onChange={(e) =>
              setDrafts((prev) => ({ ...prev, [activeTask.id]: e.target.value }))
            }
            rows={activeTask.questionNumber === 8 ? 14 : activeTask.questionNumber >= 6 ? 10 : 5}
            placeholder={
              activeTask.questionNumber <= 5
                ? 'Type your single complete grammatical sentence here...'
                : activeTask.questionNumber <= 7
                ? 'Dear ...,\n\nWrite your professional email response here...'
                : 'Write your well-structured opinion essay (aim for 300+ words across 4–5 paragraphs)...'
            }
            className="w-full p-4 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] focus:bg-white dark:focus:bg-[#1C1C1E] border border-transparent focus:border-[#007AFF] focus:outline-none text-[15px] leading-relaxed resize-y"
          />

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            {isLocked && (
              <button
                type="button"
                onClick={() => setLockedTasks((prev) => ({ ...prev, [activeTask.id]: false }))}
                className="ios-btn-secondary text-xs"
              >
                Unlock for Revision
              </button>
            )}
            <button
              type="button"
              disabled={grading || wordCount < 2}
              onClick={handleSubmitWriting}
              className="ios-btn-primary text-sm"
            >
              {grading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Running 4-Stage Audit...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Verify &amp; Score Writing</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Previous / Next Task Navigation */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={taskIdx === 0}
          onClick={() => switchTask(Math.max(0, taskIdx - 1))}
          className="ios-btn-secondary text-xs disabled:opacity-40"
        >
          ← Previous Task
        </button>
        <span className="text-xs font-semibold text-slate-500 tabular-nums">
          Task {taskIdx + 1} of {tasks.length}
        </span>
        <button
          type="button"
          disabled={taskIdx + 1 >= tasks.length}
          onClick={() => switchTask(Math.min(tasks.length - 1, taskIdx + 1))}
          className="ios-btn-secondary text-xs disabled:opacity-40"
        >
          Next Task →
        </button>
      </div>

      {currentEval && (
        <div ref={resultRef}>
          <MultiAgentResultSheet
            evaluation={currentEval}
            settings={settings}
            onRetry={() => {
              setLockedTasks((prev) => ({ ...prev, [activeTask.id]: false }));
              setEvaluations((prev) => {
                const copy = { ...prev };
                delete copy[activeTask.id];
                return copy;
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
