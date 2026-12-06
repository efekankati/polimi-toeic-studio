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
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Plus,
  ListChecks,
} from 'lucide-react';
import type {
  AppSettings,
  WritingTaskSpec,
  WritingQ8Ideas,
  WritingQ8Mode,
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
import WritingB2Toolkit, { STARTER_ROLE_GROUPS, type StarterRoleId } from './WritingB2Toolkit';

interface Props {
  mode: 'practice' | 'mini' | 'mock';
  testNumber?: number;
  skipBriefing?: boolean;
  initialQuestionNumber?: number;
  settings: AppSettings;
  onBack: () => void;
  onAttemptSaved: () => void;
}

interface GuidedBlockSpec {
  titleEn: string;
  titleIt: string;
  targetRangeLabel: string;
  minWordsDone: number;
  guideIt: string;
  guideEn: string;
  placeholderEn: string;
  starterRoles: StarterRoleId[];
  rows: number;
}

const WARMUP_150_BLOCKS: GuidedBlockSpec[] = [
  {
    titleEn: 'Block 1 — Opinion',
    titleIt: 'Blocco 1 — Opinione Chiara',
    targetRangeLabel: '~30–40w',
    minWordsDone: 22,
    guideIt:
      "Non serve un'idea geniale: scegli il lato più facile da spiegare in inglese e dichiara subito se sei d'accordo o no.",
    guideEn:
      'No genius idea needed: pick whichever side is easiest to explain in English and state clearly whether you agree or disagree.',
    placeholderEn: 'In my opinion, ... because ...',
    starterRoles: ['intro'],
    rows: 3,
  },
  {
    titleEn: 'Block 2 — 1 Main Reason + 1 Concrete Example',
    titleIt: 'Blocco 2 — 1 Motivo Semplice + 1 Esempio Reale',
    targetRangeLabel: '~80–90w',
    minWordsDone: 60,
    guideIt:
      'Scrivi UN solo motivo chiaro e aggiungi subito un esempio concreto (università, ufficio o vita quotidiana) usando "For example,".',
    guideEn:
      'Give ONE clear reason and back it up with one real-life, university, or workplace example using "For example,".',
    placeholderEn: 'The main reason for this is that ... For example, ...',
    starterRoles: ['reason1', 'example'],
    rows: 5,
  },
  {
    titleEn: 'Block 3 — Short Conclusion',
    titleIt: 'Blocco 3 — Conclusione in 1 Frase',
    targetRangeLabel: '~25–30w',
    minWordsDone: 16,
    guideIt:
      'Chiudi in una sola frase iniziando con "In conclusion," e ripeti la tua posizione con parole leggermente diverse.',
    guideEn:
      'Restate your opinion in one clean closing sentence starting with "In conclusion,".',
    placeholderEn: 'In conclusion, for this reason I believe that ...',
    starterRoles: ['conclusion'],
    rows: 2,
  },
];

const GUIDED_300_BLOCKS: GuidedBlockSpec[] = [
  {
    titleEn: 'Paragraph 1 — Introduction & Thesis',
    titleIt: 'Paragrafo 1 — Introduzione + Tesi Chiara',
    targetRangeLabel: '~45–60w',
    minWordsDone: 35,
    guideIt:
      "Non serve un'idea geniale: parafrasa il tema in 1 frase, poi scegli il lato più facile da spiegare ('In my opinion, ... because ...').",
    guideEn:
      'Paraphrase the topic in 1 sentence, then state a clear opinion ("In my opinion, ... because ...").',
    placeholderEn: 'Nowadays, ... In my opinion, I strongly believe that ... because ...',
    starterRoles: ['intro'],
    rows: 3,
  },
  {
    titleEn: 'Paragraph 2 — Main Reason 1 + Example',
    titleIt: 'Paragrafo 2 — Primo Motivo + Esempio Concreto',
    targetRangeLabel: '~90–110w',
    minWordsDone: 70,
    guideIt:
      'Inizia con "First of all,". Spiega il primo motivo semplice e aggiungi un esempio pratico di studio o lavoro ("For example, ...").',
    guideEn:
      'Open with "First of all,". Explain your first reason and support it with a concrete example ("For example, ...").',
    placeholderEn: 'First of all, ... For example, ...',
    starterRoles: ['reason1', 'example'],
    rows: 5,
  },
  {
    titleEn: 'Paragraph 3 — Main Reason 2 + Example',
    titleIt: 'Paragrafo 3 — Secondo Motivo + Esempio',
    targetRangeLabel: '~90–110w',
    minWordsDone: 70,
    guideIt:
      'Inizia con "In addition," (o un breve confronto "While some argue..., however..."). Aggiungi un secondo motivo distinto + esempio.',
    guideEn:
      'Open with "In addition," (or a brief counter-argument + rebuttal). Add a second distinct reason + concrete example.',
    placeholderEn: 'In addition, another important advantage is that ... In my experience, ...',
    starterRoles: ['reason2', 'example'],
    rows: 5,
  },
  {
    titleEn: 'Paragraph 4 — Conclusion',
    titleIt: 'Paragrafo 4 — Conclusione',
    targetRangeLabel: '~40–50w',
    minWordsDone: 28,
    guideIt:
      'Inizia con "In conclusion,". Ripeti la tua opinione con parole diverse e chiudi senza aggiungere temi nuovi.',
    guideEn:
      'Start with "In conclusion,". Restate your opinion in fresh words + a brief closing thought.',
    placeholderEn: 'In conclusion, to sum up, I believe that ...',
    starterRoles: ['conclusion'],
    rows: 3,
  },
];

interface Q8TaskBlockState {
  warmup150: [string, string, string];
  guided300: [string, string, string, string];
}

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function splitTextIntoBlocks<N extends 3 | 4>(text: string, count: N): N extends 3 ? [string, string, string] : [string, string, string, string] {
  const parts = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out = Array.from({ length: count }, (_, idx) => {
    if (idx < count - 1) return parts[idx] || '';
    return parts.slice(idx).join('\n\n');
  });
  return out as N extends 3 ? [string, string, string] : [string, string, string, string];
}

function extractSenderGreetingName(fromRaw?: string): string {
  if (!fromRaw) return 'Colleague';
  const clean = fromRaw.split('<')[0].trim();
  if (!clean) return 'Colleague';
  return clean;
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

  // Practice-only Q8 writing mode & structured Guided Blocks state
  const [q8Mode, setQ8Mode] = useState<WritingQ8Mode>('guided300');
  const [q8BlocksByTask, setQ8BlocksByTask] = useState<Record<string, Q8TaskBlockState>>({});
  const [manualBlockChecks, setManualBlockChecks] = useState<Record<string, boolean>>({});
  const [showFreeBlueprintDrawer, setShowFreeBlueprintDrawer] = useState(true);
  const [guideLang, setGuideLang] = useState<'it' | 'en'>(() => {
    const saved = localStorage.getItem('polimi_writing_guide_lang');
    return saved === 'en' ? 'en' : 'it';
  });

  // Optional Q8 "Need 2 Simple Ideas?" state (cached permanently in SQLite / Supabase)
  const [ideasByTask, setIdeasByTask] = useState<Record<string, WritingQ8Ideas>>({});
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [showIdeasPanel, setShowIdeasPanel] = useState(false);
  const [ideasError, setIdeasError] = useState('');

  // Cursor-aware insertion refs (preserves keyboard focus on iPhone Safari)
  const freeTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const blockTextareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const activeEditorRef = useRef<{ kind: 'free' } | { kind: 'block'; index: number }>({ kind: 'free' });
  const selectionRef = useRef<{ start: number; end: number } | null>(null);

  // Official ETS Timers: Q1-5 share 8:00 (480s), Q6 is 10:00 (600s), Q7 is 10:00 (600s), Q8 is 30:00 (1800s) or 10:00 in Warm-Up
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

  useEffect(() => {
    localStorage.setItem('polimi_writing_guide_lang', guideLang);
  }, [guideLang]);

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
        if (saved.q8BlocksByTask && typeof saved.q8BlocksByTask === 'object') {
          setQ8BlocksByTask(saved.q8BlocksByTask as Record<string, Q8TaskBlockState>);
        }
        if (
          mode === 'practice' &&
          (saved.q8Mode === 'warmup150' || saved.q8Mode === 'guided300' || saved.q8Mode === 'free300')
        ) {
          setQ8Mode(saved.q8Mode);
        }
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
        const startTask = list[startIdx];
        const minsForStart =
          mode === 'practice' && startTask.questionNumber === 8 && q8Mode === 'warmup150'
            ? 10
            : startTask.allocatedMinutes;
        setSecondsLeft(minsForStart * 60);
      }
      setHydrated(true);
    });
  }, [initialQuestionNumber, sessionKey, mode, testNumber, partKey]);

  const activeTask = tasks[taskIdx];
  const isQ8Practice = Boolean(activeTask?.questionNumber === 8 && mode === 'practice');
  const effectiveQ8Mode: WritingQ8Mode = isQ8Practice ? q8Mode : 'free300';
  const isGuidedQ8 = isQ8Practice && (effectiveQ8Mode === 'warmup150' || effectiveQ8Mode === 'guided300');

  // Ensure activeEditorRef matches current editor type when switching tasks/modes
  useEffect(() => {
    if (isGuidedQ8) {
      activeEditorRef.current = { kind: 'block', index: 0 };
      selectionRef.current = null;
    } else {
      activeEditorRef.current = { kind: 'free' };
      selectionRef.current = null;
    }
    setIdeasError('');
  }, [activeTask?.id, isGuidedQ8, effectiveQ8Mode]);

  function getTaskBlockState(taskId: string, fallbackText = ''): Q8TaskBlockState {
    const existing = q8BlocksByTask[taskId];
    if (existing) return existing;
    return {
      warmup150: splitTextIntoBlocks(fallbackText, 3),
      guided300: splitTextIntoBlocks(fallbackText, 4),
    };
  }

  function handleChangeQ8Mode(nextMode: WritingQ8Mode) {
    if (!activeTask || activeTask.questionNumber !== 8 || mode !== 'practice') return;
    const curDraft = drafts[activeTask.id] || '';

    if (nextMode === 'warmup150' || nextMode === 'guided300') {
      setQ8BlocksByTask((prev) => {
        const curState = prev[activeTask.id] || {
          warmup150: ['', '', ''] as [string, string, string],
          guided300: ['', '', '', ''] as [string, string, string, string],
        };
        const targetArr = curState[nextMode];
        const hasAnyBlockContent = targetArr.some((b) => b.trim().length > 0);
        if (!hasAnyBlockContent && curDraft.trim()) {
          return {
            ...prev,
            [activeTask.id]: {
              ...curState,
              [nextMode]:
                nextMode === 'warmup150'
                  ? splitTextIntoBlocks(curDraft, 3)
                  : splitTextIntoBlocks(curDraft, 4),
            },
          };
        }
        if (!prev[activeTask.id]) {
          return { ...prev, [activeTask.id]: curState };
        }
        return prev;
      });
    }

    if (!lockedTasks[activeTask.id]) {
      if (nextMode === 'warmup150' && q8Mode !== 'warmup150') {
        setSecondsLeft(10 * 60);
      } else if (nextMode !== 'warmup150' && q8Mode === 'warmup150') {
        setSecondsLeft(30 * 60);
      }
    }

    setQ8Mode(nextMode);
  }

  function updateGuidedBlock(blockIndex: number, value: string) {
    if (!activeTask || lockedTasks[activeTask.id]) return;
    const modeKey = effectiveQ8Mode === 'warmup150' ? 'warmup150' : 'guided300';
    const curState = getTaskBlockState(activeTask.id, drafts[activeTask.id] || '');
    const updatedArr = [...curState[modeKey]];
    updatedArr[blockIndex] = value;

    const nextTaskState: Q8TaskBlockState = {
      ...curState,
      [modeKey]: updatedArr as Q8TaskBlockState[typeof modeKey],
    };

    setQ8BlocksByTask((prev) => ({
      ...prev,
      [activeTask.id]: nextTaskState,
    }));

    const stitched = updatedArr
      .map((b) => b.trim())
      .filter(Boolean)
      .join('\n\n');
    setDrafts((prev) => ({ ...prev, [activeTask.id]: stitched }));
  }

  // Reset per-section timer when moving across ETS timed blocks (Q1-5 share one 8m timer!)
  function switchTask(nextIdx: number) {
    const prevTask = tasks[taskIdx];
    const nextTask = tasks[nextIdx];
    if (!nextTask) return;

    const samePool =
      prevTask && prevTask.questionNumber <= 5 && nextTask.questionNumber <= 5;
    if (!samePool) {
      const nextMins =
        mode === 'practice' && nextTask.questionNumber === 8 && q8Mode === 'warmup150'
          ? 10
          : nextTask.allocatedMinutes;
      setSecondsLeft(nextMins * 60);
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

  function spliceSnippetAtSelection(
    existing: string,
    snippet: string,
    sel: { start: number; end: number } | null
  ): { nextText: string; nextCaret: number } {
    if (!existing) {
      return { nextText: snippet, nextCaret: snippet.length };
    }
    if (sel && sel.start >= 0 && sel.start <= existing.length) {
      const before = existing.slice(0, sel.start);
      const after = existing.slice(sel.end);
      const needsLeadingSpace =
        before.length > 0 &&
        !before.endsWith(' ') &&
        !before.endsWith('\n') &&
        !snippet.startsWith('\n') &&
        !snippet.startsWith(' ');
      const prefix = needsLeadingSpace ? ' ' : '';
      const inserted = `${prefix}${snippet}`;
      const nextText = `${before}${inserted}${after}`;
      return { nextText, nextCaret: before.length + inserted.length };
    }

    const needsNewline = snippet.includes('\n') && !snippet.startsWith('\n');
    const separator = snippet.startsWith('\n')
      ? ''
      : needsNewline
      ? existing.endsWith('\n')
        ? ''
        : '\n\n'
      : existing.endsWith(' ') || existing.endsWith('\n')
      ? ''
      : ' ';
    const nextText = `${existing}${separator}${snippet}`;
    return { nextText, nextCaret: nextText.length };
  }

  // Cursor-aware starter/template insertion (works in Free Editor and Guided Blocks on iOS Safari)
  function insertToolkitText(snippet: string, targetBlockOverride?: number) {
    if (!activeTask || lockedTasks[activeTask.id]) return;

    // Full multi-paragraph template inserted while in Guided Blocks -> distribute cleanly across blocks!
    if (isGuidedQ8 && targetBlockOverride === undefined && snippet.split(/\n\s*\n/).length >= 3) {
      const modeKey = effectiveQ8Mode === 'warmup150' ? 'warmup150' : 'guided300';
      const curState = getTaskBlockState(activeTask.id, currentText);
      const nextBlocks =
        modeKey === 'warmup150'
          ? splitTextIntoBlocks(snippet, 3)
          : splitTextIntoBlocks(snippet, 4);
      setQ8BlocksByTask((prev) => ({
        ...prev,
        [activeTask.id]: { ...curState, [modeKey]: nextBlocks },
      }));
      setDrafts((prev) => ({ ...prev, [activeTask.id]: snippet }));
      return;
    }

    if (isGuidedQ8) {
      const modeKey = effectiveQ8Mode === 'warmup150' ? 'warmup150' : 'guided300';
      const maxIdx = modeKey === 'warmup150' ? 2 : 3;
      const targetIdx = Math.min(
        maxIdx,
        Math.max(
          0,
          targetBlockOverride !== undefined
            ? targetBlockOverride
            : activeEditorRef.current.kind === 'block'
            ? activeEditorRef.current.index
            : 0
        )
      );
      const curState = getTaskBlockState(activeTask.id, currentText);
      const existingBlock = curState[modeKey][targetIdx] || '';
      const useSel =
        activeEditorRef.current.kind === 'block' && activeEditorRef.current.index === targetIdx
          ? selectionRef.current
          : null;
      const { nextText, nextCaret } = spliceSnippetAtSelection(existingBlock, snippet, useSel);
      updateGuidedBlock(targetIdx, nextText);
      activeEditorRef.current = { kind: 'block', index: targetIdx };
      selectionRef.current = { start: nextCaret, end: nextCaret };
      requestAnimationFrame(() => {
        const el = blockTextareaRefs.current[targetIdx];
        if (el) {
          el.focus({ preventScroll: true });
          try {
            el.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // ignore selection errors on hidden elements
          }
        }
      });
      return;
    }

    const useSel = activeEditorRef.current.kind === 'free' ? selectionRef.current : null;
    const { nextText, nextCaret } = spliceSnippetAtSelection(currentText, snippet, useSel);
    setDrafts((prev) => ({ ...prev, [activeTask.id]: nextText }));
    activeEditorRef.current = { kind: 'free' };
    selectionRef.current = { start: nextCaret, end: nextCaret };
    requestAnimationFrame(() => {
      const el = freeTextareaRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(nextCaret, nextCaret);
        } catch {
          // ignore
        }
      }
    });
  }

  async function handleFetchQ8Ideas() {
    if (!activeTask || activeTask.questionNumber !== 8 || mode !== 'practice') return;
    if (ideasByTask[activeTask.id]) {
      setShowIdeasPanel((v) => !v);
      return;
    }
    setShowIdeasPanel(true);
    setLoadingIdeas(true);
    setIdeasError('');
    try {
      const res = await clientApi.getWritingIdeas(activeTask.id);
      setIdeasByTask((prev) => ({ ...prev, [activeTask.id]: res.ideas }));
    } catch (err: unknown) {
      setIdeasError(err instanceof Error ? err.message : 'Could not load ideas right now.');
    } finally {
      setLoadingIdeas(false);
    }
  }

  // Auto-save Writing drafts, Guided Blocks, evaluations, directive checkboxes, and countdown timer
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
        q8Mode,
        q8BlocksByTask,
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
  }, [
    hydrated,
    tasks,
    taskIdx,
    drafts,
    q8Mode,
    q8BlocksByTask,
    lockedTasks,
    checkedDirectives,
    evaluations,
    mode,
    testNumber,
    sessionKey,
  ]);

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
      writingMode: activeTask.questionNumber === 8 ? effectiveQ8Mode : undefined,
    });
  }, [activeTask, currentText, effectiveQ8Mode]);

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
        writingMode: activeTask.questionNumber === 8 ? effectiveQ8Mode : undefined,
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
          writingMode: t.questionNumber === 8 ? effectiveQ8Mode : undefined,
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
              q8Mode,
              q8BlocksByTask,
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
                { name: 'Q6–Q7 Email Responses', detail: '10m each • 5-part structure + 3 directives' },
                { name: 'Q8 Opinion Essay', detail: '150w Warm-Up or 300w Guided / Free' },
              ]
            : [
                { name: '3 Core Writing Tasks', detail: '1 Picture Sentence + 1 Email + 1 Essay' },
                { name: 'Composite ETS Scaling', detail: '0–200 Scaled Score' },
              ]
        }
        instructions={[
          'Q1–Q5 share a common 8-minute pool — you can move freely between them.',
          'Emails (Q6–Q7) require 10 minutes each and must address all 3 required directives.',
          'In Practice Mode, Q8 includes Warm-Up Mini-Essay (150w) and Guided Blocks (300w) scaffolding.',
        ]}
        summary={pastSummary}
        activeCheckpoint={activeCheckpointData}
        onStart={async () => {
          if (activeCheckpointData) {
            await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
            setActiveCheckpointData(null);
            setDrafts({});
            setQ8BlocksByTask({});
            setLockedTasks({});
            setCheckedDirectives({});
            setEvaluations({});
            const idx = tasks.findIndex((t) => t.questionNumber === initialQuestionNumber);
            const startIdx = idx >= 0 ? idx : 0;
            setTaskIdx(startIdx);
            if (tasks[startIdx]) {
              const startTask = tasks[startIdx];
              const minsForStart =
                mode === 'practice' && startTask.questionNumber === 8 && q8Mode === 'warmup150'
                  ? 10
                  : startTask.allocatedMinutes;
              setSecondsLeft(minsForStart * 60);
            }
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
  const wordCount = countWords(currentText);
  const targetMinWords =
    activeTask.questionNumber === 8 && effectiveQ8Mode === 'warmup150'
      ? 150
      : activeTask.targetMinWords;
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

  const activeBlockSpecs =
    effectiveQ8Mode === 'warmup150' ? WARMUP_150_BLOCKS : GUIDED_300_BLOCKS;
  const currentTaskBlocks = getTaskBlockState(activeTask.id, currentText);
  const activeBlockValues =
    effectiveQ8Mode === 'warmup150' ? currentTaskBlocks.warmup150 : currentTaskBlocks.guided300;
  const senderName = extractSenderGreetingName(activeTask.sourceEmail?.from);
  const currentIdeas = ideasByTask[activeTask.id];

  const renderLangToggle = () => (
    <div
      className="inline-flex rounded-lg bg-[#F2F2F7] dark:bg-[#2C2C2E] p-0.5 text-[11px] font-bold shrink-0"
      role="group"
      aria-label="Guide language"
    >
      <button
        type="button"
        onClick={() => setGuideLang('it')}
        className={`px-2 py-0.5 rounded-md transition ${
          guideLang === 'it'
            ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-sm'
            : 'text-slate-500'
        }`}
      >
        IT
      </button>
      <button
        type="button"
        onClick={() => setGuideLang('en')}
        className={`px-2 py-0.5 rounded-md transition ${
          guideLang === 'en'
            ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-sm'
            : 'text-slate-500'
        }`}
      >
        EN
      </button>
    </div>
  );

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
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleExitWithSave}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> Save &amp; Exit
          </button>
          <div className="min-w-0">
            <div className="font-bold text-sm sm:text-base truncate">{activeTask.title}</div>
            <div className="text-xs text-slate-500 tabular-nums">
              {activeTask.questionNumber <= 5
                ? 'Shared 8:00 Pool across Q1–Q5 (Free Navigation)'
                : isQ8Practice && effectiveQ8Mode === 'warmup150'
                ? '10:00 Warm-Up Mini-Essay (~150w) • Rubric 0–5'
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
            <span>B2 Starters &amp; Vocab</span>
          </button>

          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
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
          guideLang={guideLang}
          onInsertText={(txt) => insertToolkitText(txt)}
          onClose={() => setShowB2Toolkit(false)}
        />
      )}

      {/* Split Stimulus + Distraction-Free / Guided Editor */}
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* Left Stimulus Column */}
        <div className="ios-card p-4 sm:p-5 space-y-4 min-w-0">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
            {activeTask.promptText}
          </p>

          {/* Optional Ultra-Cheap "Need 2 Simple Ideas?" Helper (Practice Mode Q8 Only) */}
          {isQ8Practice && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={loadingIdeas}
                  onClick={handleFetchQ8Ideas}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF9500]/12 text-[#C93400] dark:text-[#FF9F0A] hover:bg-[#FF9500]/20 text-xs font-bold transition min-h-[34px]"
                >
                  {loadingIdeas ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {currentIdeas && showIdeasPanel
                      ? guideLang === 'it'
                        ? 'Nascondi Spunti'
                        : 'Hide 2 Simple Ideas'
                      : guideLang === 'it'
                      ? 'Bloccata? Dammi 2 Idee Semplici'
                      : 'Need 2 Simple Ideas?'}
                  </span>
                </button>
                {renderLangToggle()}
              </div>

              {ideasError && (
                <p className="text-xs font-medium text-[#D70015] dark:text-[#FF453A]">{ideasError}</p>
              )}

              {showIdeasPanel && currentIdeas && (
                <div className="p-3.5 rounded-2xl bg-[#FF9500]/[0.06] dark:bg-[#FF9500]/[0.1] border border-[#FF9500]/25 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#C93400] dark:text-[#FF9F0A]">
                      {guideLang === 'it'
                        ? 'Scegli 1 lato facile da argomentare'
                        : 'Pick 1 side that feels easiest to argue'}
                    </span>
                    {currentIdeas.fromCache && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
                        $0 Cached
                      </span>
                    )}
                  </div>

                  {[
                    { label: currentIdeas.agreeLabel, items: currentIdeas.agree },
                    { label: currentIdeas.disagreeLabel, items: currentIdeas.disagree },
                  ].map((side) => (
                    <div key={side.label} className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {side.label}
                      </div>
                      <div className="space-y-1.5">
                        {side.items.map((idea, idx) => (
                          <div
                            key={`${side.label}-${idx}`}
                            className="p-2.5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 space-y-1 text-xs"
                          >
                            <div className="font-semibold text-slate-800 dark:text-slate-100">
                              {idx + 1}. {idea.reasonEn}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              {idea.exampleEn}
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] italic text-slate-500">
                                IT: {idea.glossIt}
                              </span>
                              <button
                                type="button"
                                disabled={isLocked}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                  insertToolkitText(`${idea.reasonEn} ${idea.exampleEn}`)
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/20 text-[11px] font-bold shrink-0"
                              >
                                <Plus className="w-3 h-3" /> Use
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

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

          {/* Source Email (Q6-Q7) */}
          {activeTask.sourceEmail && (
            <div className="rounded-xl border border-black/10 dark:border-white/10 overflow-hidden text-xs space-y-2 p-4 bg-[#F2F2F7]/60 dark:bg-[#2C2C2E]/60">
              <div className="space-y-0.5 font-mono text-[11px] text-slate-500 border-b border-black/5 dark:border-white/10 pb-2 break-words">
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

          {/* Upgraded 5-Step Email Structure & Directives Coach (Q6-Q7) */}
          {activeTask.directivesChecklist && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase text-slate-500">
                  {mode === 'mock'
                    ? 'Required Directives Checklist'
                    : guideLang === 'it'
                    ? 'Checklist Email in 5 Passi + Frasi Pronte'
                    : '5-Step Email Structure & Directives Checklist'}
                </div>
                {mode !== 'mock' && renderLangToggle()}
              </div>

              {mode === 'mock' ? (
                activeTask.directivesChecklist.map((dir, i) => {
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
                })
              ) : (
                <div className="space-y-2">
                  {/* Step 1: Greeting */}
                  <div className="p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5 text-xs">
                    <label className="flex items-start gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedDirectives[`${activeTask.id}-step1`])}
                        onChange={(e) =>
                          setCheckedDirectives((p) => ({
                            ...p,
                            [`${activeTask.id}-step1`]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#007AFF]"
                      />
                      <span>
                        1. Greeting{' '}
                        <span className="font-normal text-slate-500">
                          — {guideLang === 'it' ? 'Saluta il mittente con il nome' : 'Address the sender politely'}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 pl-5">
                      {[
                        { label: `Dear ${senderName},`, insert: `Dear ${senderName},\n\n` },
                        { label: `Hello ${senderName.split(' ')[0]},`, insert: `Hello ${senderName.split(' ')[0]},\n\n` },
                      ].map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(c.insert)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] text-[11px] font-semibold"
                        >
                          <Plus className="w-3 h-3" /> {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 2: Purpose / Acknowledge Email */}
                  <div className="p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5 text-xs">
                    <label className="flex items-start gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedDirectives[`${activeTask.id}-step2`])}
                        onChange={(e) =>
                          setCheckedDirectives((p) => ({
                            ...p,
                            [`${activeTask.id}-step2`]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#007AFF]"
                      />
                      <span>
                        2. Purpose / Acknowledge Email{' '}
                        <span className="font-normal text-slate-500">
                          — {guideLang === 'it' ? 'Ringrazia e cita il motivo della risposta' : 'Thank them & state purpose'}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 pl-5">
                      {[
                        'Thank you for reaching out regarding ',
                        'Thank you for your email concerning ',
                        'I am writing in response to your inquiry about ',
                      ].map((s) => (
                        <button
                          key={s}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] text-[11px] font-semibold text-left"
                        >
                          <Plus className="w-3 h-3 shrink-0" /> {s.trim()}…
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 3: 3 Required Directives from Prompt */}
                  <div className="p-2.5 rounded-xl bg-[#007AFF]/[0.06] dark:bg-[#007AFF]/[0.12] border border-[#007AFF]/20 space-y-2 text-xs">
                    <div className="font-bold text-[#007AFF]">
                      3. Required Directives from Prompt{' '}
                      <span className="font-normal text-slate-500">
                        ({guideLang === 'it' ? 'Tutti e 3 obbligatori!' : 'Fulfill all 3!'})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {activeTask.directivesChecklist.map((dir, i) => {
                        const key = `${activeTask.id}-${i}`;
                        return (
                          <label
                            key={key}
                            className="flex items-start gap-2 p-2 rounded-lg bg-white dark:bg-[#1C1C1E] text-xs font-medium cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(checkedDirectives[key])}
                              onChange={(e) =>
                                setCheckedDirectives((prev) => ({
                                  ...prev,
                                  [key]: e.target.checked,
                                }))
                              }
                              className="mt-0.5 accent-[#007AFF]"
                            />
                            <span>
                              <strong>3.{i + 1}</strong> {dir}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {[
                        'First, regarding ',
                        'In addition, please note that ',
                        'Could you please confirm whether ',
                      ].map((s) => (
                        <button
                          key={s}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] text-[11px] font-semibold"
                        >
                          <Plus className="w-3 h-3 shrink-0" /> {s.trim()}…
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 4: Next Step / Offer Help */}
                  <div className="p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5 text-xs">
                    <label className="flex items-start gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedDirectives[`${activeTask.id}-step4`])}
                        onChange={(e) =>
                          setCheckedDirectives((p) => ({
                            ...p,
                            [`${activeTask.id}-step4`]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#007AFF]"
                      />
                      <span>
                        4. Next Step / Offer Help{' '}
                        <span className="font-normal text-slate-500">
                          — {guideLang === 'it' ? 'Frase cortese di chiusura' : 'Polite closing line'}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 pl-5">
                      {[
                        'Please let me know if you need any further information.',
                        'Do not hesitate to contact me if you have any questions.',
                        'I look forward to hearing from you.',
                      ].map((s) => (
                        <button
                          key={s}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] text-[11px] font-semibold text-left"
                        >
                          <Plus className="w-3 h-3 shrink-0" /> {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 5: Professional Sign-off */}
                  <div className="p-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5 text-xs">
                    <label className="flex items-start gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedDirectives[`${activeTask.id}-step5`])}
                        onChange={(e) =>
                          setCheckedDirectives((p) => ({
                            ...p,
                            [`${activeTask.id}-step5`]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 accent-[#007AFF]"
                      />
                      <span>
                        5. Professional Sign-off{' '}
                        <span className="font-normal text-slate-500">
                          — {guideLang === 'it' ? 'Saluto formale + il tuo nome' : 'Formal sign-off + your name'}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 pl-5">
                      {[
                        { label: 'Best regards,', insert: '\n\nBest regards,\n' },
                        { label: 'Kind regards,', insert: '\n\nKind regards,\n' },
                        { label: 'Sincerely,', insert: '\n\nSincerely,\n' },
                      ].map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(c.insert)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] text-[11px] font-semibold"
                        >
                          <Plus className="w-3 h-3" /> {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Editor Column (Guided Blocks or Free Editor) */}
        <div className="ios-card p-4 sm:p-5 space-y-4 min-w-0">
          {/* Q8 Segmented Control (Practice Mode ONLY — automatically hidden in Full Mock Mode) */}
          {isQ8Practice && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {guideLang === 'it' ? 'Modalità Scrittura Saggio' : 'Essay Scaffolding Mode'}
                </span>
                <span className="text-[11px] font-semibold text-[#007AFF]">
                  {effectiveQ8Mode === 'warmup150'
                    ? '10m • 3 Blocks • 150w'
                    : effectiveQ8Mode === 'guided300'
                    ? '30m • 4 Blocks • 300w'
                    : '30m • Single Editor • 300w'}
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-1 text-[11px] sm:text-xs font-bold"
                role="tablist"
                aria-label="Writing Q8 Modes"
              >
                {(
                  [
                    { id: 'warmup150', label: 'Warm-Up (150w)' },
                    { id: 'guided300', label: 'Guided (300w)' },
                    { id: 'free300', label: 'Free Editor' },
                  ] as Array<{ id: WritingQ8Mode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={effectiveQ8Mode === m.id}
                    onClick={() => handleChangeQ8Mode(m.id)}
                    className={`py-1.5 px-1.5 rounded-lg text-center transition truncate ${
                      effectiveQ8Mode === m.id
                        ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Word Count & Progress Bar */}
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 tabular-nums">
            <span>
              Words: <strong className="text-slate-900 dark:text-white">{wordCount}</strong>
              {targetMinWords ? ` / ${targetMinWords}+ target` : ''}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 text-[#FF9500]">
                <Lock className="w-3.5 h-3.5" /> Locked (Mock Email Rule)
              </span>
            )}
          </div>

          {targetMinWords && (
            <div className="h-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  wordCount >= targetMinWords ? 'bg-[#34C759]' : 'bg-[#007AFF]'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((wordCount / targetMinWords) * 100))}%`,
                }}
              />
            </div>
          )}

          {/* Guided Blocks Mode (Warm-Up 150w 3-Block OR Full Essay 300w 4-Block) */}
          {isGuidedQ8 ? (
            <div className="space-y-3.5">
              {activeBlockSpecs.map((spec, bIdx) => {
                const val = activeBlockValues[bIdx] || '';
                const bWords = countWords(val);
                const checkKey = `${activeTask.id}-${effectiveQ8Mode}-${bIdx}`;
                const autoDone = bWords >= spec.minWordsDone;
                const isChecked =
                  manualBlockChecks[checkKey] !== undefined
                    ? manualBlockChecks[checkKey]
                    : autoDone;
                const blockStarterChips = STARTER_ROLE_GROUPS.filter((g) =>
                  spec.starterRoles.includes(g.id)
                ).flatMap((g) => g.chips);

                return (
                  <div
                    key={checkKey}
                    className={`p-3.5 rounded-2xl border space-y-2 transition ${
                      isChecked
                        ? 'bg-[#34C759]/[0.04] border-[#34C759]/35'
                        : 'bg-[#F2F2F7]/65 dark:bg-[#2C2C2E]/65 border-black/5 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setManualBlockChecks((p) => ({ ...p, [checkKey]: e.target.checked }))
                          }
                          className="mt-1 accent-[#34C759]"
                        />
                        <span>{guideLang === 'it' ? spec.titleIt : spec.titleEn}</span>
                      </label>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                          autoDone
                            ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                            : 'bg-white dark:bg-[#1C1C1E] text-slate-500'
                        }`}
                      >
                        {bWords}w • {spec.targetRangeLabel}
                      </span>
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {guideLang === 'it' ? spec.guideIt : spec.guideEn}
                    </p>

                    {/* Tap-to-Insert Starter Chips for this exact paragraph */}
                    <div className="flex flex-wrap gap-1.5">
                      {blockStarterChips.map((chip) => (
                        <button
                          key={`${checkKey}-${chip.label}`}
                          type="button"
                          disabled={isLocked}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertToolkitText(chip.insertText, bIdx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1C1C1E] text-[#007AFF] hover:bg-[#007AFF]/10 text-[11px] font-semibold transition text-left"
                        >
                          <Plus className="w-3 h-3 shrink-0" />
                          <span>{chip.label}</span>
                        </button>
                      ))}
                    </div>

                    <textarea
                      ref={(el) => {
                        blockTextareaRefs.current[bIdx] = el;
                      }}
                      value={val}
                      disabled={isLocked}
                      rows={spec.rows}
                      placeholder={spec.placeholderEn}
                      onFocus={(e) => {
                        activeEditorRef.current = { kind: 'block', index: bIdx };
                        selectionRef.current = {
                          start: e.currentTarget.selectionStart,
                          end: e.currentTarget.selectionEnd,
                        };
                      }}
                      onSelect={(e) => {
                        activeEditorRef.current = { kind: 'block', index: bIdx };
                        selectionRef.current = {
                          start: e.currentTarget.selectionStart,
                          end: e.currentTarget.selectionEnd,
                        };
                      }}
                      onChange={(e) => {
                        const caret = e.currentTarget.selectionStart;
                        activeEditorRef.current = { kind: 'block', index: bIdx };
                        selectionRef.current = { start: caret, end: caret };
                        updateGuidedBlock(bIdx, e.target.value);
                      }}
                      className="w-full p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 focus:border-[#007AFF] focus:outline-none text-[15px] leading-relaxed resize-y"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Free Editor Mode on Q8 Practice: Collapsible Apple-Style 4-Paragraph Checklist Drawer */}
              {isQ8Practice && effectiveQ8Mode === 'free300' && (
                <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#F2F2F7]/70 dark:bg-[#2C2C2E]/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowFreeBlueprintDrawer((v) => !v)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ListChecks className="w-4 h-4 text-[#007AFF]" />
                      <span>
                        {guideLang === 'it'
                          ? 'Scaletta Rapida in 4 Paragrafi'
                          : '4-Paragraph Essay Checklist'}
                      </span>
                    </span>
                    {showFreeBlueprintDrawer ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {showFreeBlueprintDrawer && (
                    <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-black/5 dark:border-white/10">
                      {GUIDED_300_BLOCKS.map((b, idx) => {
                        const key = `${activeTask.id}-free-check-${idx}`;
                        return (
                          <div key={key} className="space-y-0.5 text-xs">
                            <label className="flex items-start gap-2 font-semibold cursor-pointer text-slate-800 dark:text-slate-100">
                              <input
                                type="checkbox"
                                checked={Boolean(manualBlockChecks[key])}
                                onChange={(e) =>
                                  setManualBlockChecks((p) => ({ ...p, [key]: e.target.checked }))
                                }
                                className="mt-0.5 accent-[#007AFF]"
                              />
                              <span>
                                {guideLang === 'it' ? b.titleIt : b.titleEn}{' '}
                                <span className="text-[11px] font-normal text-slate-500">
                                  ({b.targetRangeLabel})
                                </span>
                              </span>
                            </label>
                            <p className="pl-5 text-[11px] text-slate-500">
                              {guideLang === 'it' ? b.guideIt : b.guideEn}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <textarea
                ref={freeTextareaRef}
                value={currentText}
                disabled={isLocked}
                onFocus={(e) => {
                  activeEditorRef.current = { kind: 'free' };
                  selectionRef.current = {
                    start: e.currentTarget.selectionStart,
                    end: e.currentTarget.selectionEnd,
                  };
                }}
                onSelect={(e) => {
                  activeEditorRef.current = { kind: 'free' };
                  selectionRef.current = {
                    start: e.currentTarget.selectionStart,
                    end: e.currentTarget.selectionEnd,
                  };
                }}
                onChange={(e) => {
                  const caret = e.currentTarget.selectionStart;
                  activeEditorRef.current = { kind: 'free' };
                  selectionRef.current = { start: caret, end: caret };
                  setDrafts((prev) => ({ ...prev, [activeTask.id]: e.target.value }));
                }}
                rows={activeTask.questionNumber === 8 ? 14 : activeTask.questionNumber >= 6 ? 10 : 5}
                placeholder={
                  activeTask.questionNumber <= 5
                    ? 'Type your single complete grammatical sentence here...'
                    : activeTask.questionNumber <= 7
                    ? 'Dear ...,\n\nWrite your professional email response here...'
                    : 'Write your well-structured opinion essay (aim for 300+ words across 4 clear paragraphs separated by blank lines)...'
                }
                className="w-full p-4 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] focus:bg-white dark:focus:bg-[#1C1C1E] border border-transparent focus:border-[#007AFF] focus:outline-none text-[15px] leading-relaxed resize-y"
              />
            </>
          )}

          {/* Zero-Cost Local Structure Check & Gentle Pre-Submit Nudge (Q8 Practice Mode) */}
          {isQ8Practice && wordCount >= 12 && liveStage0?.structureCheck && (
            <div className="p-3 rounded-xl bg-[#007AFF]/[0.06] dark:bg-[#007AFF]/[0.12] border border-[#007AFF]/20 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                {[
                  { label: 'Opinion Thesis', ok: liveStage0.structureCheck.hasIntroThesis },
                  ...(effectiveQ8Mode !== 'warmup150'
                    ? [{ label: 'Body Connectors', ok: liveStage0.structureCheck.hasBodyConnectors }]
                    : []),
                  { label: 'Concrete Example', ok: liveStage0.structureCheck.hasExampleMarker },
                  { label: 'Conclusion', ok: liveStage0.structureCheck.hasConclusionMarker },
                  {
                    label: `${liveStage0.paragraphCount || 0}/${liveStage0.expectedParagraphs || 4} Paragraphs`,
                    ok: (liveStage0.paragraphCount || 0) >= (liveStage0.expectedParagraphs || 4),
                  },
                ].map((pill) => (
                  <span
                    key={pill.label}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                      pill.ok
                        ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                        : 'bg-white/80 dark:bg-[#1C1C1E] text-slate-500'
                    }`}
                  >
                    {pill.ok && <CheckCircle2 className="w-3 h-3 text-[#34C759]" />}
                    <span>{pill.label}</span>
                  </span>
                ))}
              </div>
              {liveStage0.structureTips && liveStage0.structureTips.length > 0 && (
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {liveStage0.structureTips[0]}
                </p>
              )}
            </div>
          )}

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
                  <span>
                    {isQ8Practice && effectiveQ8Mode === 'warmup150'
                      ? 'Verify & Score Mini-Essay'
                      : 'Verify & Score Writing'}
                  </span>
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
