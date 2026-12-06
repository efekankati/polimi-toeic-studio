import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Volume2,
  Sparkles,
  Flag,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Loader2,
  FileText,
  Eye,
  ListChecks,
} from 'lucide-react';
import type { LRPart, LRStimulusGroup, LRQuestionItem } from '../../../shared/types';
import { clientApi, type TestAttemptSummary } from '../../utils/api';
import {
  playPromptOrScript,
  preloadAudioBatch,
  preloadTtsAudio,
  stopAllSpeech,
  unlockSafariAudio,
} from '../../utils/safariAudio';
import TestBriefingCard from '../common/TestBriefingCard';
import ResultBreakdownChart from '../common/ResultBreakdownChart';

export interface LrLaunchConfig {
  mode: 'drill' | 'mini' | 'mock';
  testNumber?: number;
  skipBriefing?: boolean;
  part?: LRPart;
  preset?:
    | 'mini25'
    | 'mini50'
    | 'listening_mini'
    | 'reading_mini'
    | 'listening_mini10'
    | 'reading_mini10'
    | 'full200';
  customParts?: number[];
  customCount?: number;
  durationMinutes?: number;
  title?: string;
  startInStudyMode?: boolean;
}

interface Props {
  config: LrLaunchConfig;
  hasApiKey: boolean;
  onBack: () => void;
  onAttemptSaved: () => void;
}

export default function LrSimulator({
  config,
  hasApiKey,
  onBack,
  onAttemptSaved,
}: Props) {
  const defaultMinutes =
    config.durationMinutes ||
    (config.mode === 'mock'
      ? 120
      : config.preset === 'mini50'
      ? 30
      : config.preset === 'mini25'
      ? 15
      : 20);

  const [groups, setGroups] = useState<LRStimulusGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState(
    config.startInStudyMode ?? config.mode === 'drill'
  );
  const [groupIdx, setGroupIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [playedOnce, setPlayedOnce] = useState<Record<string, boolean>>({});
  const [showTranscript, setShowTranscript] = useState(false);
  const [inspectingStimulus, setInspectingStimulus] = useState(false);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Post-test full answer key review filter
  const [showFullAnswerKey, setShowFullAnswerKey] = useState(true);
  const [answerKeyFilter, setAnswerKeyFilter] = useState<'all' | 'wrong' | 'empty' | 'flagged'>('all');

  // Mobile Part 7 swipeable/segmented tab state ('passage' | 'questions')
  const [mobileP7Tab, setMobileP7Tab] = useState<'passage' | 'questions'>('passage');

  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;
  const loadGenRef = useRef(0);
  const [submittedResult, setSubmittedResult] = useState<{
    listeningCorrect: number;
    listeningTotal: number;
    listeningScaled: number | null;
    readingCorrect: number;
    readingTotal: number;
    readingScaled: number | null;
    totalScaled: number;
  } | null>(null);

  const [generatingDrill, setGeneratingDrill] = useState(false);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [customAudioUrls, setCustomAudioUrls] = useState<Record<string, string>>({});
  const [audioPreloadProgress, setAudioPreloadProgress] = useState<{
    ready: number;
    total: number;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [inBriefing, setInBriefing] = useState(!config.skipBriefing);
  const [pastSummary, setPastSummary] = useState<TestAttemptSummary | null>(null);
  const [activeCheckpointData, setActiveCheckpointData] = useState<{
    label: string;
    updatedAt: string;
  } | null>(null);

  const latestCheckpointRef = useRef<{
    moduleKind: 'lr';
    label: string;
    state: Record<string, unknown>;
  } | null>(null);

  function resolveLrPartKey(cfg: typeof config): string {
    const testNum = cfg.testNumber || 1;
    if (cfg.mode === 'mock') return `LR_MOCK_TEST_${testNum}`;
    if (cfg.preset === 'listening_mini10') return `LR_LISTEN_MINI10_TEST_${testNum}`;
    if (cfg.preset === 'reading_mini10') return `LR_READ_MINI10_TEST_${testNum}`;
    if (cfg.preset === 'listening_mini') return `LR_LISTEN_MINI_TEST_${testNum}`;
    if (cfg.preset === 'reading_mini') return `LR_READ_MINI_TEST_${testNum}`;
    if (cfg.preset) return `LR_MINI_TEST_${testNum}`;
    return `LR_DRILL_${cfg.part || 'custom'}`;
  }

  const sessionKey = useMemo(() => {
    const t = config.testNumber || 1;
    if (config.mode === 'mock') return `lr_mock_t${t}`;
    if (config.preset) return `lr_${config.preset}_t${t}`;
    if (config.customParts?.length) {
      return `lr_custom_${config.customParts.join('_')}_${config.customCount || 20}_t${t}`;
    }
    return `lr_drill_p${config.part || 'all'}_t${t}`;
  }, [config]);

  const headerTitle =
    config.title ||
    (config.mode === 'mock'
      ? 'Full TOEIC L&R Exam (200 Q)'
      : config.preset === 'mini25'
      ? '15-Min Quick Mini-Test (25 Q)'
      : config.preset === 'mini50'
      ? '30-Min Diagnostic Mini-Test (50 Q)'
      : config.preset === 'listening_mini'
      ? 'Listening Mini-Test (Parts 1–4)'
      : config.preset === 'reading_mini'
      ? 'Reading Mini-Test (Parts 5–7)'
      : config.customParts?.length
      ? `Custom Mini-Test (Parts ${config.customParts.join(', ')})`
      : `Part ${config.part || ''} Practice`);

  async function loadBank(ignoreCheckpoint = false) {
    const gen = ++loadGenRef.current;
    setLoading(true);
    try {
      if (!ignoreCheckpoint) {
        const cpRes = await clientApi.getCheckpoint(sessionKey).catch(() => ({ checkpoint: null }));
        if (loadGenRef.current !== gen) return;
        const saved = cpRes.checkpoint?.state;
        if (saved && Array.isArray(saved.groups) && saved.groups.length > 0) {
          setActiveCheckpointData({
            label: cpRes.checkpoint?.label || 'In-Progress Exam',
            updatedAt: cpRes.checkpoint?.updatedAt || '',
          });
          setGroups(saved.groups as LRStimulusGroup[]);
          setGroupIdx(Number(saved.groupIdx || 0));
          setAnswers((saved.answers as Record<string, number>) || {});
          setFlagged((saved.flagged as Record<string, boolean>) || {});
          setPlayedOnce((saved.playedOnce as Record<string, boolean>) || {});
          if (typeof saved.studyMode === 'boolean') setStudyMode(saved.studyMode);
          if (typeof saved.secondsLeft === 'number') setSecondsLeft(saved.secondsLeft);
          setStatusMsg('Resumed your saved session where you left off.');
          setHydrated(true);
          return;
        }
      }

      const res = await clientApi.getLrBank({
        part: config.mode === 'drill' ? config.part : undefined,
        fullMock: config.mode === 'mock',
        preset: config.preset,
        parts: config.customParts,
        count: config.customCount,
        testNumber: config.testNumber || 1,
      });
      if (loadGenRef.current !== gen) return;
      setGroups(res.groups || []);
      setGroupIdx(0);
      setAnswers({});
      setRevealedIds({});
      setFlagged({});
      setPlayedOnce({});
      setSecondsLeft(defaultMinutes * 60);
      setHydrated(true);
    } finally {
      if (loadGenRef.current === gen) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadBank();
    return () => stopAllSpeech();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // Eagerly preload Listening HD audio in background as soon as groups arrive (even on Briefing screen!)
  useEffect(() => {
    if (!hasApiKey || submittedResult || !groups.length) {
      setAudioPreloadProgress(null);
      return;
    }
    const listeningGroups = groups.filter((g) => g.section === 'listening' && g.audioScript);
    if (listeningGroups.length === 0) {
      setAudioPreloadProgress(null);
      return;
    }

    // On Briefing of a huge 200-Q Full Mock, warm the first 5 groups; once started (or on any Listening/Mini test), preload ALL!
    const isFullMockBriefing = inBriefing && config.mode === 'mock' && listeningGroups.length > 25;
    const pivot = Math.max(
      0,
      listeningGroups.findIndex((g) => g.id === groups[groupIdx]?.id)
    );
    const ordered = isFullMockBriefing
      ? listeningGroups.slice(0, 5)
      : [...listeningGroups.slice(pivot), ...listeningGroups.slice(0, pivot)];

    const abortCtrl = new AbortController();
    preloadAudioBatch(
      ordered.map((g) => ({
        id: g.id,
        script: g.audioScript!,
        accent: g.accent || 'US',
        existingUrl: customAudioUrls[g.id] || g.ttsAudioUrl,
      })),
      {
        concurrency: 3,
        signal: abortCtrl.signal,
        onItemReady: (id, audioUrl) => {
          setCustomAudioUrls((prev) => (prev[id] === audioUrl ? prev : { ...prev, [id]: audioUrl }));
        },
        onProgress: (ready, total) => {
          setAudioPreloadProgress({ ready, total });
        },
      }
    ).catch(() => {});

    return () => {
      abortCtrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, inBriefing, hasApiKey, submittedResult, config.mode]);

  useEffect(() => {
    const pKey = resolveLrPartKey(config);

    let cancelled = false;
    setPastSummary(null);
    clientApi
      .getAttemptSummary(pKey)
      .then((res) => {
        if (!cancelled && res.summary) setPastSummary(res.summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [config]);

  useEffect(() => {
    if (inBriefing || submittedResult || loading || !groups.length) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          setStatusMsg('Time expired — tap Score & Answer Key to review your results.');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [inBriefing, submittedResult, loading, groups.length]);

  const allQuestions = useMemo<LRQuestionItem[]>(
    () => groups.flatMap((g) => g.questions),
    [groups]
  );

  // Map each questionId back to its group index for 1-tap Jump from Answer Key
  const questionGroupIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    groups.forEach((g, gIdx) => {
      g.questions.forEach((q) => m.set(q.id, gIdx));
    });
    return m;
  }, [groups]);

  function formatTimer(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // Auto-save mid-exam checkpoint to SQLite / Supabase (and flush on unmount so section switches never lose answers)
  useEffect(() => {
    if (!hydrated || submittedResult || !groups.length) {
      if (submittedResult) latestCheckpointRef.current = null;
      return;
    }
    const answeredCount = Object.keys(answers).length;
    if (answeredCount === 0 && groupIdx === 0) {
      latestCheckpointRef.current = null;
      return;
    }

    const buildPayload = () => ({
      moduleKind: 'lr' as const,
      label: `${headerTitle} (${answeredCount}/${allQuestions.length} answered • ${formatTimer(
        secondsLeftRef.current
      )} left)`,
      state: {
        routeMeta: config,
        groups,
        groupIdx,
        answers,
        flagged,
        playedOnce,
        studyMode,
        secondsLeft: secondsLeftRef.current,
      },
    });

    latestCheckpointRef.current = buildPayload();

    const t = setTimeout(() => {
      const payload = buildPayload();
      latestCheckpointRef.current = null;
      clientApi.saveCheckpoint(sessionKey, payload).catch(() => {});
    }, 900);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, submittedResult, groups, groupIdx, answers, flagged, playedOnce, studyMode]);

  useEffect(() => {
    return () => {
      if (latestCheckpointRef.current) {
        clientApi.saveCheckpoint(sessionKey, latestCheckpointRef.current, true).catch(() => {});
        latestCheckpointRef.current = null;
      }
    };
  }, [sessionKey]);

  const activeGroup = groups[groupIdx];

  async function handlePlayAudio(group: LRStimulusGroup) {
    if (!group.audioScript) return;
    unlockSafariAudio();
    setPlayedOnce((prev) => ({ ...prev, [group.id]: true }));
    const cachedUrl = customAudioUrls[group.id] || group.ttsAudioUrl;
    if (!cachedUrl && hasApiKey) setTtsLoadingId(group.id);
    try {
      const res = await playPromptOrScript({
        audioUrl: cachedUrl,
        script: group.audioScript,
        accent: group.accent || 'US',
        useHdTts: hasApiKey,
      });
      if (res.audioUrl && !customAudioUrls[group.id]) {
        setCustomAudioUrls((prev) => ({ ...prev, [group.id]: res.audioUrl! }));
      }
      if (res.error) {
        setStatusMsg(`HD TTS fallback (${res.error}) — played via browser voice.`);
      }
    } finally {
      setTtsLoadingId((cur) => (cur === group.id ? null : cur));
    }
  }

  async function handleGenerateGeminiTts(group: LRStimulusGroup) {
    if (!group.audioScript) return;
    unlockSafariAudio();
    setTtsLoadingId(group.id);
    setStatusMsg('');
    try {
      const pre = await preloadTtsAudio({
        script: group.audioScript,
        accent: group.accent || 'US',
        existingUrl: customAudioUrls[group.id] || group.ttsAudioUrl,
        allowNetworkSynthesis: true,
      });
      if (pre.audioUrl) {
        setCustomAudioUrls((prev) => ({ ...prev, [group.id]: pre.audioUrl! }));
        setStatusMsg('HD Audio ready & cached permanently ($0 on retakes)!');
        await playPromptOrScript({
          audioUrl: pre.audioUrl,
          script: group.audioScript,
          accent: group.accent || 'US',
        });
      } else if (pre.error) {
        setStatusMsg(pre.error);
      }
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'TTS error');
    } finally {
      setTtsLoadingId(null);
    }
  }

  async function handleGenerateAiSet() {
    const targetPart = (config.part || activeGroup?.part || 5) as LRPart;
    setGeneratingDrill(true);
    setStatusMsg('');
    try {
      const res = await clientApi.generateLrDrill(targetPart);
      if (res.groups?.length) {
        await loadBank(true);
        setStatusMsg(`Added ${res.groups.length} new AI Part ${targetPart} set(s) to SQLite!`);
      }
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGeneratingDrill(false);
    }
  }

  async function handleFinishTest() {
    stopAllSpeech();
    latestCheckpointRef.current = null;
    await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
    const res = await clientApi.submitLrAttempt({
      mode: config.mode === 'mock' ? 'mock' : 'mini',
      testNumber: config.testNumber || 1,
      preset: config.preset,
      answers,
      questions: allQuestions as unknown as Array<Record<string, unknown>>,
    });
    setSubmittedResult(res);
    setStudyMode(true);
    setShowFullAnswerKey(true);
    setInspectingStimulus(false);
    onAttemptSaved();
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  async function handleExitWithSave() {
    if (hydrated && !submittedResult && (Object.keys(answers).length > 0 || groupIdx > 0)) {
      await clientApi
        .saveCheckpoint(
          sessionKey,
          {
            moduleKind: 'lr',
            label: `${headerTitle} (${Object.keys(answers).length}/${allQuestions.length} answered • ${formatTimer(
              secondsLeft
            )} left)`,
            state: {
              routeMeta: config,
              groups,
              groupIdx,
              answers,
              flagged,
              playedOnce,
              studyMode,
              secondsLeft,
            },
          },
          true
        )
        .catch(() => {});
      onAttemptSaved();
    }
    onBack();
  }

  if (loading) {
    return <div className="py-16 text-center text-slate-500">Loading ETS L&amp;R Engine...</div>;
  }

  // Pre-Test Briefing / Starter Page (Timer does not run until candidate explicitly taps "Start Test")
  if (inBriefing && !submittedResult) {
    const isMock = config.mode === 'mock';
    const testNum = config.testNumber || 1;
    const partKey = resolveLrPartKey(config);

    return (
      <TestBriefingCard
        title={headerTitle}
        categoryLabel={isMock ? 'Full 2-Hour ETS Simulation' : 'Express L&R Simulation'}
        testNumber={testNum}
        partKey={partKey}
        durationMinutes={defaultMinutes}
        questionCount={allQuestions.length || (isMock ? 200 : config.preset === 'mini50' ? 50 : 25)}
        benchmarkTarget={{
          label: 'Polimi Magistrale Goal',
          scoreRequirement: '785 / 990',
        }}
        partsOverview={
          isMock
            ? [
                { name: 'Listening Section (Parts 1–4)', detail: '100 Questions • 45 Minutes' },
                { name: 'Reading Section (Parts 5–7)', detail: '100 Questions • 75 Minutes' },
              ]
            : [
                { name: 'Balanced 4–7 Part Slice', detail: `${allQuestions.length || 25} Questions` },
                { name: 'Instant / Post-Test Key', detail: 'ETS Scaled 10–990 Estimate' },
              ]
        }
        instructions={[
          'Listening audio can only be played once in official test mode.',
          'Double/Triple passages in Part 7 can be viewed side-by-side or tabbed on mobile.',
        ]}
        summary={pastSummary}
        activeCheckpoint={activeCheckpointData}
        onStart={async () => {
          if (activeCheckpointData) {
            await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
            setActiveCheckpointData(null);
            await loadBank(true);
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

  if (!activeGroup) {
    return (
      <div className="ios-card p-8 text-center space-y-4">
        <p>No items found for this selection.</p>
        <button type="button" onClick={onBack} className="ios-btn-primary">
          Back
        </button>
      </div>
    );
  }

  const hasPassages = Boolean(activeGroup.passages && activeGroup.passages.length > 0);
  const correctCount = allQuestions.filter((q) => answers[q.id] === q.correctIndex).length;
  const wrongCount = allQuestions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== q.correctIndex
  ).length;
  const emptyCount = allQuestions.filter((q) => answers[q.id] === undefined).length;

  const filteredReviewQuestions = allQuestions.filter((q) => {
    if (answerKeyFilter === 'wrong') {
      return answers[q.id] !== undefined && answers[q.id] !== q.correctIndex;
    }
    if (answerKeyFilter === 'empty') return answers[q.id] === undefined;
    if (answerKeyFilter === 'flagged') return Boolean(flagged[q.id]);
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Exam Control Bar */}
      <div className="ios-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExitWithSave}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Save &amp; Exit
          </button>
          <div>
            <div className="font-bold text-sm">{headerTitle}</div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Stimulus {groupIdx + 1}/{groups.length} (Part {activeGroup.part}) • Answered{' '}
              {Object.keys(answers).length}/{allQuestions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {audioPreloadProgress && audioPreloadProgress.total > 0 && !submittedResult && (
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums inline-flex items-center gap-1 ${
                audioPreloadProgress.ready >= audioPreloadProgress.total
                  ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                  : 'bg-[#007AFF]/10 text-[#007AFF]'
              }`}
              title="Listening audio is preloaded locally & cached permanently so retakes cost $0"
            >
              {audioPreloadProgress.ready >= audioPreloadProgress.total ? (
                <>⚡ Audio Ready ({audioPreloadProgress.total}/{audioPreloadProgress.total})</>
              ) : (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>
                    Preloading Audio ({audioPreloadProgress.ready}/{audioPreloadProgress.total})
                  </span>
                </>
              )}
            </span>
          )}
          {config.mode !== 'mock' && !submittedResult && (
            <div className="inline-flex p-0.5 rounded-lg bg-[#767680]/15 dark:bg-[#2C2C2E] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setStudyMode(true)}
                className={`px-2.5 py-1 rounded-md ${
                  studyMode ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
                }`}
              >
                Study
              </button>
              <button
                type="button"
                onClick={() => setStudyMode(false)}
                className={`px-2.5 py-1 rounded-md ${
                  !studyMode ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
                }`}
              >
                Exam Mode
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>

          {!submittedResult ? (
            <button
              type="button"
              onClick={handleFinishTest}
              className="ios-btn-primary px-3.5 py-1.5 min-h-[38px] text-xs"
            >
              Score &amp; Answer Key
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowFullAnswerKey((v) => !v)}
              className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
            >
              <ListChecks className="w-4 h-4" />
              <span>{showFullAnswerKey ? 'Hide Key' : 'Full Answer Key'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-xl bg-[#007AFF]/10 text-[#007AFF] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Score Summary + Chart + COMPLETE ANSWER KEY REVIEW SHEET */}
      {submittedResult && (
        <div ref={resultsRef} className="space-y-4">
          <div className="ios-card p-5 sm:p-6 bg-gradient-to-r from-[#007AFF]/10 via-transparent to-[#34C759]/10 flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase text-slate-500">
                {submittedResult.listeningScaled != null && submittedResult.readingScaled == null
                  ? 'ETS Listening Section Score'
                  : submittedResult.readingScaled != null && submittedResult.listeningScaled == null
                  ? 'ETS Reading Section Score'
                  : 'ETS Listening & Reading Score'}
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                {submittedResult.listeningScaled != null && submittedResult.readingScaled == null ? (
                  <>
                    {submittedResult.listeningScaled}{' '}
                    <span className="text-base font-semibold text-slate-400">/ 495</span>
                  </>
                ) : submittedResult.readingScaled != null && submittedResult.listeningScaled == null ? (
                  <>
                    {submittedResult.readingScaled}{' '}
                    <span className="text-base font-semibold text-slate-400">/ 495</span>
                  </>
                ) : (
                  <>
                    {submittedResult.totalScaled}{' '}
                    <span className="text-base font-semibold text-slate-400">/ 990</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-0.5 text-xs tabular-nums">
                {submittedResult.listeningScaled != null && (
                  <span className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 font-semibold">
                    Listening: <strong className="text-[#007AFF]">{submittedResult.listeningScaled}/495</strong> (
                    {submittedResult.listeningCorrect}/{submittedResult.listeningTotal} raw)
                  </span>
                )}
                {submittedResult.readingScaled != null && (
                  <span className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 font-semibold">
                    Reading: <strong className="text-[#34C759]">{submittedResult.readingScaled}/495</strong> (
                    {submittedResult.readingCorrect}/{submittedResult.readingTotal} raw)
                  </span>
                )}
              </div>
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedResult(null);
                    setInspectingStimulus(false);
                    loadBank(true);
                  }}
                  className="ios-btn-secondary text-xs"
                >
                  Retake Fresh
                </button>
                {inspectingStimulus && (
                  <button
                    type="button"
                    onClick={() => setInspectingStimulus(false)}
                    className="ios-btn-primary text-xs"
                  >
                    Hide Stimulus &amp; View Key
                  </button>
                )}
              </div>
            </div>

            <ResultBreakdownChart
              correct={correctCount}
              wrong={wrongCount}
              empty={emptyCount}
            />
          </div>

          {showFullAnswerKey && !inspectingStimulus && (
            <div className="ios-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-[#34C759]" />
                    <span>Answer Key &amp; Review</span>
                  </h3>
                </div>

                <div className="inline-flex flex-wrap p-0.5 rounded-lg bg-[#767680]/15 dark:bg-[#2C2C2E] text-xs font-semibold">
                  {(
                    [
                      { id: 'all', label: `All (${allQuestions.length})` },
                      { id: 'wrong', label: `Wrong (${wrongCount})` },
                      { id: 'empty', label: `Empty (${emptyCount})` },
                      {
                        id: 'flagged',
                        label: `Flagged (${allQuestions.filter((q) => flagged[q.id]).length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAnswerKeyFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md transition ${
                        answerKeyFilter === f.id
                          ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 max-h-[34rem] overflow-y-auto pr-1">
                {filteredReviewQuestions.map((q) => {
                  const picked = answers[q.id];
                  const isRight = picked === q.correctIndex;
                  const isEmpty = picked === undefined;
                  const correctText = q.choices[q.correctIndex] || '';
                  const pickedText = !isEmpty ? q.choices[picked] : 'Not answered';
                  const targetGIdx = questionGroupIndexMap.get(q.id) ?? 0;

                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white">
                          <span className="text-[#007AFF] font-bold tabular-nums mr-1.5">
                            Q{q.questionNumber}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 mr-1.5">
                            Part {q.part}
                          </span>
                          {q.stem}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGroupIdx(targetGIdx);
                            setInspectingStimulus(true);
                          }}
                          className="text-[#007AFF] font-bold shrink-0 hover:underline"
                        >
                          Inspect →
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg font-semibold ${
                            isRight
                              ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                              : isEmpty
                              ? 'bg-[#8E8E93]/20 text-slate-600 dark:text-slate-300'
                              : 'bg-[#FF3B30]/15 text-[#D70015] dark:text-[#FF453A]'
                          }`}
                        >
                          {isRight ? '✓ ' : isEmpty ? '○ ' : '✗ '}
                          Yours: {pickedText}
                        </span>

                        {!isRight && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158] font-bold">
                            ✓ Answer: {correctText}
                          </span>
                        )}
                      </div>

                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {q.explanationIt}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Always-Visible Compact Question Squares Above Stimulus */}
      {(!submittedResult || inspectingStimulus) && (
        <div className="ios-card px-4 py-3 flex flex-wrap items-center gap-1.5 max-h-32 overflow-y-auto">
          {groups.map((g, gIndex) =>
            g.questions.map((q) => {
              const isCurrentGroup = gIndex === groupIdx;
              const answered = answers[q.id] !== undefined;
              const isFlagged = flagged[q.id];
              const isRight = submittedResult && answers[q.id] === q.correctIndex;
              const isWrong =
                submittedResult && answers[q.id] !== undefined && answers[q.id] !== q.correctIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    stopAllSpeech();
                    setGroupIdx(gIndex);
                  }}
                  className={`w-8 h-8 rounded-lg text-xs font-bold tabular-nums border transition ${
                    isCurrentGroup ? 'ring-2 ring-[#007AFF] ring-offset-1 dark:ring-offset-[#1C1C1E]' : ''
                  } ${
                    isRight
                      ? 'border-[#34C759] bg-[#34C759] text-white'
                      : isWrong
                      ? 'border-[#FF3B30] bg-[#FF3B30] text-white'
                      : isFlagged
                      ? 'border-[#FF9500] bg-[#FF9500]/20 text-[#FF9500]'
                      : answered
                      ? 'border-[#007AFF] bg-[#007AFF] text-white'
                      : 'border-black/10 dark:border-white/10 bg-[#F2F2F7] dark:bg-[#2C2C2E]'
                  }`}
                >
                  {q.questionNumber}
                </button>
              );
            })
          )}
        </div>
      )}

      {(!submittedResult || inspectingStimulus) && (
        <>

      {/* Mobile Segmented Switcher for Part 6 & Part 7 Passages */}
      {hasPassages && (
        <div className="md:hidden flex p-1 rounded-xl bg-[#767680]/15 dark:bg-[#2C2C2E]">
          <button
            type="button"
            onClick={() => setMobileP7Tab('passage')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold ${
              mobileP7Tab === 'passage' ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
            }`}
          >
            <FileText className="w-3.5 h-3.5 inline mr-1" />
            Passages ({activeGroup.passages?.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileP7Tab('questions')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold ${
              mobileP7Tab === 'questions' ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
            }`}
          >
            Questions ({activeGroup.questions.length})
          </button>
        </div>
      )}

      {/* Main Split-Pane (Part 6/7) or Stacked (Part 1-5) Content Area */}
      <div className={hasPassages ? 'grid md:grid-cols-2 gap-4 items-start' : 'space-y-4'}>
        {(hasPassages || activeGroup.svgScene || activeGroup.audioScript || activeGroup.visualGraphic) && (
          <div
            className={`space-y-4 ${
              hasPassages && mobileP7Tab === 'questions' ? 'hidden md:block' : ''
            } ${hasPassages ? 'md:max-h-[72vh] md:overflow-y-auto md:pr-1' : ''}`}
          >
            {activeGroup.audioScript && (
              <div className="ios-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={ttsLoadingId === activeGroup.id}
                      onClick={() => handlePlayAudio(activeGroup)}
                      className="ios-btn-primary text-xs px-4 py-2"
                    >
                      {ttsLoadingId === activeGroup.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                      <span>
                        {ttsLoadingId === activeGroup.id
                          ? `Loading HD (${activeGroup.accent || 'US'})...`
                          : playedOnce[activeGroup.id]
                          ? `Replay Audio (${activeGroup.accent || 'US'})`
                          : hasApiKey
                          ? `Play HD TTS (${activeGroup.accent || 'US'})`
                          : `Play Audio (${activeGroup.accent || 'US'})`}
                      </span>
                    </button>

                    {hasApiKey && !customAudioUrls[activeGroup.id] && (
                      <button
                        type="button"
                        disabled={ttsLoadingId === activeGroup.id}
                        onClick={() => handleGenerateGeminiTts(activeGroup)}
                        className="ios-btn-secondary text-xs px-3 py-2"
                      >
                        {ttsLoadingId === activeGroup.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>Preload HD</span>
                      </button>
                    )}
                  </div>

                  {(studyMode || Boolean(submittedResult)) && (
                    <button
                      type="button"
                      onClick={() => setShowTranscript((t) => !t)}
                      className="text-xs font-semibold text-[#007AFF]"
                    >
                      {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
                    </button>
                  )}
                </div>

                {(studyMode || Boolean(submittedResult)) && showTranscript && (
                  <pre className="text-xs font-sans whitespace-pre-wrap bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 rounded-xl text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeGroup.audioScript}
                  </pre>
                )}
              </div>
            )}

            {activeGroup.svgScene && (
              <div className="ios-card p-3 overflow-hidden">
                <div
                  className="w-full rounded-xl overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: activeGroup.svgScene }}
                />
              </div>
            )}

            {activeGroup.visualGraphic && (
              <div className="ios-card p-4 space-y-2.5">
                <div className="font-bold text-sm text-[#007AFF]">
                  {activeGroup.visualGraphic.title}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F2F7] dark:bg-[#2C2C2E]">
                        {activeGroup.visualGraphic.headers.map((h, i) => (
                          <th key={i} className="p-2 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/5 dark:divide-white/10">
                      {activeGroup.visualGraphic.rows.map((r, rIdx) => (
                        <tr key={rIdx}>
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="p-2">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeGroup.passages?.map((doc, dIdx) => (
              <div key={dIdx} className="ios-card p-5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF]">
                  {doc.label}
                </div>
                {doc.headerMeta && (
                  <div className="text-xs font-mono bg-[#F2F2F7] dark:bg-[#2C2C2E] p-2.5 rounded-lg text-slate-600 dark:text-slate-300">
                    {doc.headerMeta}
                  </div>
                )}
                <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                  {doc.body}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Questions Column */}
        <div
          className={`space-y-4 ${
            hasPassages && mobileP7Tab === 'passage' ? 'hidden md:block' : ''
          }`}
        >
          {activeGroup.questions.map((q) => {
            const userChoice = answers[q.id];
            const isRevealed = Boolean(revealedIds[q.id]);
            const showFeedback =
              (studyMode && (userChoice !== undefined || isRevealed)) || Boolean(submittedResult);
            const hideBlindListeningText =
              !studyMode && !submittedResult && !isRevealed && (q.part === 1 || q.part === 2);
            const correctOptionText = q.choices[q.correctIndex] || '';

            return (
              <div key={q.id} className="ios-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-[15px] leading-snug">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#007AFF]/12 text-[#007AFF] text-xs font-bold tabular-nums mr-2">
                      Q{q.questionNumber}
                    </span>
                    {q.part === 2 && !studyMode && !submittedResult && !isRevealed
                      ? 'Select the best response to the spoken question.'
                      : q.stem}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {studyMode && !showFeedback && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({ ...prev, [q.id]: true }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#767680]/12 dark:bg-[#2C2C2E] text-xs font-semibold text-[#007AFF]"
                        title="Reveal the single correct answer & explanation"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Show Answer</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className={`p-2 rounded-lg transition ${
                        flagged[q.id] ? 'text-[#FF9500] bg-[#FF9500]/15' : 'text-slate-400'
                      }`}
                      title="Flag for review"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {q.choices.map((choice, cIdx) => {
                    const selected = userChoice === cIdx;
                    const isCorrect = q.correctIndex === cIdx;
                    const letter = ['(A)', '(B)', '(C)', '(D)'][cIdx];

                    let style =
                      'border-black/10 dark:border-white/10 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]';
                    if (showFeedback) {
                      if (isCorrect) {
                        style =
                          'border-[#34C759] bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158] font-bold';
                      } else if (selected) {
                        style =
                          'border-[#FF3B30] bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]';
                      }
                    } else if (selected) {
                      style = 'border-[#007AFF] bg-[#007AFF]/12 text-[#007AFF]';
                    }

                    return (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={Boolean(submittedResult)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: cIdx }))}
                        className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-left text-sm font-medium transition flex items-center justify-between gap-2 ${style}`}
                      >
                        <span>{hideBlindListeningText ? `Option ${letter}` : choice}</span>
                        {showFeedback && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34C759]" />
                        )}
                        {showFeedback && selected && !isCorrect && (
                          <XCircle className="w-4 h-4 shrink-0 text-[#FF3B30]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* EXPLICIT CORRECT ANSWER CALLOUT + BILINGUAL EXPLANATION */}
                {showFeedback && (
                  <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs space-y-2">
                    <div className="p-2.5 rounded-lg bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158] font-bold text-xs sm:text-sm flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34C759]" />
                      <span>Correct Answer: {correctOptionText}</span>
                    </div>

                    {userChoice !== undefined && userChoice !== q.correctIndex && (
                      <div className="text-[#FF3B30] font-semibold">
                        ✗ Your Selection: {q.choices[userChoice]}
                      </div>
                    )}

                    <div className="font-bold text-[#007AFF] pt-0.5">{q.grammarTag}</div>
                    <p className="text-slate-700 dark:text-slate-200">
                      <strong>🇮🇹 IT:</strong> {q.explanationIt}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      <strong>🇬🇧 EN:</strong> {q.explanationEn}
                    </p>
                    {q.italianTrapNote && (
                      <p className="text-[#FF9500] font-semibold">⚠️ {q.italianTrapNote}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Stimulus Navigation + On-Demand AI Drill Generator */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={groupIdx === 0}
            onClick={() => {
              stopAllSpeech();
              setGroupIdx((i) => Math.max(0, i - 1));
              setMobileP7Tab('passage');
            }}
            className="ios-btn-secondary text-sm"
          >
            Previous
          </button>
          {groupIdx + 1 < groups.length ? (
            <button
              type="button"
              onClick={() => {
                stopAllSpeech();
                setGroupIdx((i) => Math.min(groups.length - 1, i + 1));
                setMobileP7Tab('passage');
              }}
              className="ios-btn-primary text-sm"
            >
              Next Stimulus
            </button>
          ) : !submittedResult ? (
            <button
              type="button"
              onClick={handleFinishTest}
              className="ios-btn-primary bg-[#34C759] hover:bg-[#28A745] text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Finish Test &amp; Score</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setInspectingStimulus(false)}
              className="ios-btn-primary text-sm"
            >
              Back to Results &amp; Chart
            </button>
          )}
        </div>

        {config.mode === 'drill' && (
          <button
            type="button"
            disabled={generatingDrill}
            onClick={handleGenerateAiSet}
            className="ios-btn-secondary text-xs"
          >
            {generatingDrill ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Generate New AI Part {activeGroup.part} Set</span>
          </button>
        )}
      </div>
        </>
      )}
    </div>
  );
}
