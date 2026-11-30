import React, { useState, useEffect, useMemo } from 'react';
import {
  Volume2,
  Sparkles,
  Flag,
  Grid,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Loader2,
  FileText,
} from 'lucide-react';
import type { LRPart, LRStimulusGroup, LRQuestionItem } from '../../../shared/types';
import { clientApi } from '../../utils/api';
import { playPromptOrScript, stopAllSpeech } from '../../utils/safariAudio';

interface Props {
  initialMode: 'drill' | 'mock';
  initialPart?: LRPart;
  hasApiKey: boolean;
  onBack: () => void;
  onAttemptSaved: () => void;
}

export default function LrSimulator({
  initialMode,
  initialPart,
  hasApiKey,
  onBack,
  onAttemptSaved,
}: Props) {
  const [groups, setGroups] = useState<LRStimulusGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState(initialMode === 'drill');
  const [groupIdx, setGroupIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [playedOnce, setPlayedOnce] = useState<Record<string, boolean>>({});
  const [showTranscript, setShowTranscript] = useState(false);
  const [showNavigator, setShowNavigator] = useState(false);

  // Mobile Part 7 swipeable/segmented tab state ('passage' | 'questions')
  const [mobileP7Tab, setMobileP7Tab] = useState<'passage' | 'questions'>('passage');

  // Timer: 120 mins (7200s) in Full Mock, or 20 mins (1200s) in Mini/Drill
  const [secondsLeft, setSecondsLeft] = useState(initialMode === 'mock' ? 7200 : 1200);
  const [submittedResult, setSubmittedResult] = useState<{
    listeningCorrect: number;
    listeningTotal: number;
    listeningScaled: number | null;
    readingCorrect: number;
    readingTotal: number;
    readingScaled: number | null;
    totalScaled: number;
  } | null>(null);

  // AI On-Demand Generation & TTS states
  const [generatingDrill, setGeneratingDrill] = useState(false);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [customAudioUrls, setCustomAudioUrls] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState('');
  const [hydrated, setHydrated] = useState(false);

  const sessionKey =
    initialMode === 'mock' ? 'lr_mock' : `lr_drill_p${initialPart || 'all'}`;

  async function loadBank(ignoreCheckpoint = false) {
    setLoading(true);
    try {
      if (!ignoreCheckpoint) {
        const cpRes = await clientApi.getCheckpoint(sessionKey).catch(() => ({ checkpoint: null }));
        const saved = cpRes.checkpoint?.state;
        if (saved && Array.isArray(saved.groups) && saved.groups.length > 0) {
          setGroups(saved.groups as LRStimulusGroup[]);
          setGroupIdx(Number(saved.groupIdx || 0));
          setAnswers((saved.answers as Record<string, number>) || {});
          setFlagged((saved.flagged as Record<string, boolean>) || {});
          setPlayedOnce((saved.playedOnce as Record<string, boolean>) || {});
          if (typeof saved.studyMode === 'boolean') setStudyMode(saved.studyMode);
          if (typeof saved.secondsLeft === 'number') setSecondsLeft(saved.secondsLeft);
          setStatusMsg('Resumed your saved session exactly where you left off.');
          setHydrated(true);
          return;
        }
      }

      const res = await clientApi.getLrBank(
        initialMode === 'mock' ? undefined : initialPart,
        initialMode === 'mock'
      );
      setGroups(res.groups || []);
      setGroupIdx(0);
      setAnswers({});
      setFlagged({});
      setPlayedOnce({});
      setSecondsLeft(initialMode === 'mock' ? 7200 : 1200);
      setHydrated(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBank();
    return () => stopAllSpeech();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode, initialPart]);

  // Countdown timer
  useEffect(() => {
    if (submittedResult || loading || !groups.length) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submittedResult, loading, groups.length]);

  const allQuestions = useMemo<LRQuestionItem[]>(
    () => groups.flatMap((g) => g.questions),
    [groups]
  );

  // Auto-save mid-exam checkpoint to SQLite (debounced + iOS Safari visibilitychange keepalive flush)
  useEffect(() => {
    if (!hydrated || submittedResult || !groups.length) return;
    const answeredCount = Object.keys(answers).length;
    if (answeredCount === 0 && groupIdx === 0) return;

    const buildPayload = () => ({
      moduleKind: 'lr' as const,
      label:
        initialMode === 'mock'
          ? `Full 2-Hour L&R Mock (${answeredCount}/${allQuestions.length} answered • ${formatTimer(secondsLeft)} left)`
          : `L&R Part ${initialPart || groups[0]?.part} Drill (${answeredCount}/${allQuestions.length} answered)`,
      state: {
        routeMeta: { mode: initialMode, part: initialPart },
        groups,
        groupIdx,
        answers,
        flagged,
        playedOnce,
        studyMode,
        secondsLeft,
      },
    });

    const t = setTimeout(() => {
      clientApi.saveCheckpoint(sessionKey, buildPayload()).catch(() => {});
    }, 900);

    const handleHide = () => {
      if (document.visibilityState === 'hidden') {
        clientApi.saveCheckpoint(sessionKey, buildPayload(), true).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleHide);

    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', handleHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, submittedResult, groups, groupIdx, answers, flagged, playedOnce, studyMode, secondsLeft]);

  const activeGroup = groups[groupIdx];

  function formatTimer(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  async function handlePlayAudio(group: LRStimulusGroup) {
    if (!group.audioScript) return;
    if (!studyMode && playedOnce[group.id]) return;

    setPlayedOnce((prev) => ({ ...prev, [group.id]: true }));
    const cachedUrl = customAudioUrls[group.id] || group.ttsAudioUrl;
    await playPromptOrScript({
      audioUrl: cachedUrl,
      script: group.audioScript,
      accent: group.accent || 'US',
    });
  }

  async function handleGenerateGeminiTts(group: LRStimulusGroup) {
    if (!group.audioScript) return;
    setTtsLoadingId(group.id);
    setStatusMsg('');
    try {
      const res = await clientApi.synthesizeTts(group.audioScript, group.accent || 'US');
      setCustomAudioUrls((prev) => ({ ...prev, [group.id]: res.audioUrl }));
      setStatusMsg(res.fromCache ? 'Loaded TTS from disk cache ($0)!' : 'Synthesized & cached TTS to disk!');
      await playPromptOrScript({ audioUrl: res.audioUrl, script: group.audioScript });
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'TTS error');
    } finally {
      setTtsLoadingId(null);
    }
  }

  async function handleGenerateAiSet() {
    const targetPart = (initialPart || activeGroup?.part || 5) as LRPart;
    setGeneratingDrill(true);
    setStatusMsg('');
    try {
      const res = await clientApi.generateLrDrill(targetPart);
      if (res.groups?.length) {
        await loadBank();
        setGroupIdx(Math.max(0, groups.length));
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
    await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
    const res = await clientApi.submitLrAttempt({
      mode: initialMode,
      answers,
      questions: allQuestions as unknown as Array<Record<string, unknown>>,
    });
    setSubmittedResult(res);
    setStudyMode(true);
    onAttemptSaved();
  }

  async function handleExitWithSave() {
    if (hydrated && !submittedResult && (Object.keys(answers).length > 0 || groupIdx > 0)) {
      await clientApi
        .saveCheckpoint(
          sessionKey,
          {
            moduleKind: 'lr',
            label:
              initialMode === 'mock'
                ? `Full 2-Hour L&R Mock (${Object.keys(answers).length}/${allQuestions.length} answered • ${formatTimer(secondsLeft)} left)`
                : `L&R Part ${initialPart || activeGroup?.part} Drill (${Object.keys(answers).length}/${allQuestions.length} answered)`,
            state: {
              routeMeta: { mode: initialMode, part: initialPart },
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

  return (
    <div className="space-y-4">
      {/* Top Exam Control Bar */}
      <div className="ios-card px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleExitWithSave} className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs">
            <ArrowLeft className="w-4 h-4" /> Save &amp; Exit
          </button>
          <div>
            <div className="font-bold text-sm">
              {initialMode === 'mock'
                ? 'Full TOEIC L&R Simulation (200 Q)'
                : `Part ${activeGroup.part} Practice`}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Stimulus {groupIdx + 1} of {groups.length} • Answered {Object.keys(answers).length}/
              {allQuestions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {initialMode !== 'mock' && (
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
                Strict Timer
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowNavigator((s) => !s)}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
          >
            <Grid className="w-4 h-4" />
            <span className="hidden sm:inline">Navigator</span>
          </button>

          {!submittedResult && (
            <button
              type="button"
              onClick={handleFinishTest}
              className="ios-btn-primary px-3.5 py-1.5 min-h-[38px] text-xs"
            >
              Score Test
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-xl bg-[#007AFF]/10 text-[#007AFF] text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Score Summary Banner if Submitted */}
      {submittedResult && (
        <div className="ios-card p-5 bg-gradient-to-r from-[#007AFF]/10 via-transparent to-[#34C759]/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">
              Non-Linear ETS Scaled Score Estimate
            </div>
            <div className="text-3xl font-extrabold tabular-nums mt-0.5">
              {submittedResult.totalScaled} <span className="text-base font-semibold text-slate-400">/ 990</span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              {submittedResult.listeningScaled != null && (
                <span className="mr-4">
                  Listening: <strong>{submittedResult.listeningScaled}/495</strong> ({submittedResult.listeningCorrect}/{submittedResult.listeningTotal})
                </span>
              )}
              {submittedResult.readingScaled != null && (
                <span>
                  Reading: <strong>{submittedResult.readingScaled}/495</strong> ({submittedResult.readingCorrect}/{submittedResult.readingTotal})
                </span>
              )}
            </div>
          </div>
          <div className="text-xs font-medium text-slate-500">
            Missed items automatically added to your <strong>Review SRS Mistake Notebook</strong>.
          </div>
        </div>
      )}

      {/* Question Navigator Sheet */}
      {showNavigator && (
        <div className="ios-card p-4 space-y-3">
          <div className="text-xs font-bold uppercase text-slate-500">
            Question Navigator (Tap to Jump)
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
            {groups.map((g, gIndex) =>
              g.questions.map((q) => {
                const answered = answers[q.id] !== undefined;
                const isFlagged = flagged[q.id];
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setGroupIdx(gIndex);
                      setShowNavigator(false);
                    }}
                    className={`w-9 h-9 rounded-lg text-xs font-bold tabular-nums border transition ${
                      isFlagged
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
        </div>
      )}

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
        {/* Left / Top Stimulus Column */}
        {(hasPassages || activeGroup.svgScene || activeGroup.audioScript || activeGroup.visualGraphic) && (
          <div
            className={`space-y-4 ${
              hasPassages && mobileP7Tab === 'questions' ? 'hidden md:block' : ''
            } ${hasPassages ? 'md:max-h-[72vh] md:overflow-y-auto md:pr-1' : ''}`}
          >
            {/* Listening Audio Controls */}
            {activeGroup.audioScript && (
              <div className="ios-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!studyMode && Boolean(playedOnce[activeGroup.id])}
                      onClick={() => handlePlayAudio(activeGroup)}
                      className="ios-btn-primary text-xs px-4 py-2"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>
                        {!studyMode && playedOnce[activeGroup.id]
                          ? 'Audio Played (Mock Rule)'
                          : `Play Audio (${activeGroup.accent || 'US'} Accent)`}
                      </span>
                    </button>

                    {hasApiKey && (
                      <button
                        type="button"
                        disabled={ttsLoadingId === activeGroup.id}
                        onClick={() => handleGenerateGeminiTts(activeGroup)}
                        className="ios-btn-secondary text-xs px-3 py-2"
                        title="Synthesize & permanently cache natural multi-speaker Gemini TTS audio"
                      >
                        {ttsLoadingId === activeGroup.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>HD TTS</span>
                      </button>
                    )}
                  </div>

                  {studyMode && (
                    <button
                      type="button"
                      onClick={() => setShowTranscript((t) => !t)}
                      className="text-xs font-semibold text-[#007AFF]"
                    >
                      {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
                    </button>
                  )}
                </div>

                {studyMode && showTranscript && (
                  <pre className="text-xs font-sans whitespace-pre-wrap bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 rounded-xl text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeGroup.audioScript}
                  </pre>
                )}
              </div>
            )}

            {/* Part 1 SVG Workplace Photograph */}
            {activeGroup.svgScene && (
              <div className="ios-card p-3 overflow-hidden">
                <div
                  className="w-full rounded-xl overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: activeGroup.svgScene }}
                />
              </div>
            )}

            {/* Part 3 / 4 Visual Graphic Schedule/Table */}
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

            {/* Part 6 & Part 7 Passages */}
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

        {/* Right / Bottom Questions Column */}
        <div
          className={`space-y-4 ${
            hasPassages && mobileP7Tab === 'passage' ? 'hidden md:block' : ''
          }`}
        >
          {activeGroup.questions.map((q) => {
            const userChoice = answers[q.id];
            const showFeedback = (studyMode && userChoice !== undefined) || Boolean(submittedResult);
            const hideBlindListeningText =
              !studyMode && !submittedResult && (q.part === 1 || q.part === 2);

            return (
              <div key={q.id} className="ios-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-[15px] leading-snug">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#007AFF]/12 text-[#007AFF] text-xs font-bold tabular-nums mr-2">
                      Q{q.questionNumber}
                    </span>
                    {q.part === 2 && !studyMode && !submittedResult
                      ? 'Select the best response to the spoken question.'
                      : q.stem}
                  </div>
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

                <div className="space-y-2">
                  {q.choices.map((choice, cIdx) => {
                    const selected = userChoice === cIdx;
                    const isCorrect = q.correctIndex === cIdx;
                    const letter = ['(A)', '(B)', '(C)', '(D)'][cIdx];

                    let style =
                      'border-black/10 dark:border-white/10 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]';
                    if (showFeedback) {
                      if (isCorrect) {
                        style = 'border-[#34C759] bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]';
                      } else if (selected) {
                        style = 'border-[#FF3B30] bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]';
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
                        {showFeedback && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34C759]" />}
                        {showFeedback && selected && !isCorrect && <XCircle className="w-4 h-4 shrink-0 text-[#FF3B30]" />}
                      </button>
                    );
                  })}
                </div>

                {showFeedback && (
                  <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs space-y-1.5">
                    <div className="font-bold text-[#007AFF]">{q.grammarTag}</div>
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
          <button
            type="button"
            disabled={groupIdx + 1 >= groups.length}
            onClick={() => {
              stopAllSpeech();
              setGroupIdx((i) => Math.min(groups.length - 1, i + 1));
              setMobileP7Tab('passage');
            }}
            className="ios-btn-primary text-sm"
          >
            Next Stimulus
          </button>
        </div>

        {initialMode === 'drill' && (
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
    </div>
  );
}
