import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Square,
  Play,
  Volume2,
  ArrowLeft,
  Sparkles,
  Loader2,
  AlertCircle,
  SkipForward,
} from 'lucide-react';
import type {
  AppSettings,
  SpeakingTaskSpec,
  MultiAgentEvaluation,
} from '../../../shared/types';
import { clientApi, type TestAttemptSummary } from '../../utils/api';
import {
  SafariAudioRecorder,
  type RecordedAudioResult,
  playExamBeep,
  playPromptOrScript,
  preloadAudioBatch,
  stopAllSpeech,
  unlockSafariAudio,
} from '../../utils/safariAudio';
import {
  getSpeakingTaskWeight,
  rubricToScaled200,
} from '../../../shared/etsScoring';
import MultiAgentResultSheet from '../results/MultiAgentResultSheet';
import TestBriefingCard from '../common/TestBriefingCard';

export interface SavedSpeakingTake {
  base64: string;
  mimeType: string;
  durationSec: number;
  rmsDb: number;
  silenceRatio: number;
  clippingDetected: boolean;
}

const SCHEDULE_REFERENCE_ANSWERS: Record<number, string> = {
  8: 'The first keynote lecture is "Grid-Scale Battery Storage" by Dr. Hannah Lindqvist from 10:00 to 11:15 A.M. in Auditorium A.',
  9: 'No—although the time (11:30–12:45) is unchanged, Prof. Matteo Ferri’s Urban Micro-Mobility workshop was moved from Room B-101 to Room B-204 due to AV upgrades.',
  10: 'There are two workshops: (1) 11:30–12:45, "Urban Micro-Mobility Design" with Prof. Matteo Ferri in Room B-204 (relocated from B-101); and (2) 16:00–17:15, "Hydrogen Fuel-Cell Testing" with Dr. Kenji Sato in Lab C-12.',
};

interface Props {
  mode: 'practice' | 'mini' | 'mock';
  testNumber?: number;
  skipBriefing?: boolean;
  initialQuestionNumber?: number;
  settings: AppSettings;
  onBack: () => void;
  onAttemptSaved: () => void;
}

type SimPhase = 'idle' | 'reading_schedule' | 'playing_prompt' | 'prep' | 'recording' | 'recorded';

export default function SpeakingSimulator({
  mode,
  testNumber = 1,
  skipBriefing = false,
  initialQuestionNumber = 1,
  settings,
  onBack,
  onAttemptSaved,
}: Props) {
  const [tasks, setTasks] = useState<SpeakingTaskSpec[]>([]);
  const [taskIdx, setTaskIdx] = useState(0);
  const [phase, setPhase] = useState<SimPhase>('idle');
  const [countdown, setCountdown] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(new Array(24).fill(0.15));
  const [recording, setRecording] = useState<RecordedAudioResult | null>(null);
  const [previousRecordingUrl, setPreviousRecordingUrl] = useState<string | null>(null);

  const [grading, setGrading] = useState(false);
  const [evaluation, setEvaluation] = useState<MultiAgentEvaluation | null>(null);
  const [sessionEvals, setSessionEvals] = useState<Record<string, MultiAgentEvaluation>>({});
  const [recordedTakes, setRecordedTakes] = useState<Record<string, SavedSpeakingTake>>({});
  const [showRefAnswer, setShowRefAnswer] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [inBriefing, setInBriefing] = useState(!skipBriefing);
  const [pastSummary, setPastSummary] = useState<TestAttemptSummary | null>(null);
  const [activeCheckpointData, setActiveCheckpointData] = useState<{
    label: string;
    updatedAt: string;
  } | null>(null);

  const recorderRef = useRef<SafariAudioRecorder | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sequenceGenRef = useRef(0);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const activeUrlsRef = useRef<Set<string>>(new Set());
  const sessionKey =
    mode === 'mock'
      ? `speaking_mock_t${testNumber}`
      : mode === 'mini'
      ? `speaking_mini_t${testNumber}`
      : 'speaking_practice';
  const partKey = mode === 'mock' ? `SPK_MOCK_TEST_${testNumber}` : `SPK_MINI_TEST_${testNumber}`;

  useEffect(() => {
    Promise.all([
      clientApi.getSpeakingBank(testNumber, mode),
      clientApi.getCheckpoint(sessionKey).catch(() => ({ checkpoint: null })),
      mode !== 'practice'
        ? clientApi.getAttemptSummary(partKey).catch(() => ({ summary: null }))
        : Promise.resolve({ summary: null }),
    ]).then(([res, cpRes, sumRes]) => {
      const rawList = res.tasks || [];
      const list =
        mode === 'mini'
          ? rawList.filter((t) => [1, 3, 6, 9, 11].includes(t.questionNumber))
          : rawList;
      setTasks(list);
      if (sumRes.summary) {
        setPastSummary(sumRes.summary);
      }
      const savedState = cpRes.checkpoint?.state as Record<string, unknown> | undefined;
      const savedQNum = savedState?.qNum as number | undefined;
      const savedEvals = (savedState?.sessionEvals as Record<string, MultiAgentEvaluation>) || {};
      const savedTakes = (savedState?.recordedTakes as Record<string, SavedSpeakingTake>) || {};
      if (Object.keys(savedEvals).length > 0) {
        setSessionEvals(savedEvals);
      }
      if (Object.keys(savedTakes).length > 0) {
        setRecordedTakes(savedTakes);
      }
      if (cpRes.checkpoint) {
        setActiveCheckpointData({
          label: cpRes.checkpoint.label || 'In-Progress Speaking Session',
          updatedAt: cpRes.checkpoint.updatedAt || '',
        });
      }
      const targetQ = savedQNum || initialQuestionNumber;
      const foundIdx = list.findIndex((t) => t.questionNumber === targetQ);
      const startIdx = foundIdx >= 0 ? foundIdx : 0;
      setTaskIdx(startIdx);
      if (list[startIdx] && savedEvals[list[startIdx].id]) {
        setEvaluation(savedEvals[list[startIdx].id]);
      }
    });
    return () => {
      sequenceGenRef.current++;
      stopAllTimers();
      stopAllSpeech();
      stopTakePlayback();
      recorderRef.current?.cancel();
      for (const u of activeUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      activeUrlsRef.current.clear();
    };
  }, [initialQuestionNumber, sessionKey, mode, testNumber, partKey]);

  const activeTask = tasks[taskIdx];

  // Preload spoken Speaking prompts (Q5-Q10) in background so prompt playback starts with 0ms delay
  useEffect(() => {
    if (!settings.hasApiKey || !tasks.length) return;
    const promptTasks = tasks.filter((t) => Boolean(t.audioPromptScript));
    if (!promptTasks.length) return;
    const abortCtrl = new AbortController();
    preloadAudioBatch(
      promptTasks.map((t) => ({
        id: t.id,
        script: t.audioPromptScript!,
        accent: t.accent || 'US',
      })),
      { concurrency: 2, signal: abortCtrl.signal }
    ).catch(() => {});
    return () => abortCtrl.abort();
  }, [tasks, settings.hasApiKey]);

  function stopTakePlayback() {
    if (playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      playbackAudioRef.current.src = '';
      playbackAudioRef.current = null;
    }
  }

  function playTakeUrl(url: string) {
    stopAllSpeech();
    stopTakePlayback();
    const audio = new Audio(url);
    playbackAudioRef.current = audio;
    audio.play().catch((err: unknown) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to play recorded take.');
    });
  }

  function navigateToTask(nextIdx: number) {
    sequenceGenRef.current++;
    stopAllTimers();
    stopAllSpeech();
    stopTakePlayback();
    recorderRef.current?.cancel();
    recorderRef.current = null;
    const bounded = Math.max(0, Math.min(tasks.length - 1, nextIdx));
    setTaskIdx(bounded);
    setPhase('idle');
    setRecording(null);
    const nextTask = tasks[bounded];
    setEvaluation(nextTask ? sessionEvals[nextTask.id] || null : null);
    setShowRefAnswer(false);
    setErrorMsg('');
  }

  function stopAllTimers() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function runCountdown(seconds: number, onDone: () => void) {
    stopAllTimers();
    setCountdown(seconds);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          stopAllTimers();
          onDone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  useEffect(() => {
    if (evaluation) {
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [evaluation]);

  async function startAutomatedEtsSequence() {
    if (!activeTask) return;
    const gen = ++sequenceGenRef.current;
    unlockSafariAudio();
    stopAllTimers();
    stopAllSpeech();
    setErrorMsg('');
    setEvaluation(null);
    if (recording?.objectUrl) {
      if (previousRecordingUrl && previousRecordingUrl !== recording.objectUrl) {
        URL.revokeObjectURL(previousRecordingUrl);
        activeUrlsRef.current.delete(previousRecordingUrl);
      }
      setPreviousRecordingUrl(recording.objectUrl);
    }
    setRecording(null);

    // Step 1: Optional 45s Schedule Reading Time before Q8
    if (activeTask.infoReadSeconds && activeTask.questionNumber === 8) {
      setPhase('reading_schedule');
      await new Promise<void>((resolve) => {
        runCountdown(activeTask.infoReadSeconds!, resolve);
      });
      if (sequenceGenRef.current !== gen) return;
    }

    // Step 2: Spoken Prompt Playback (HD TTS if API key is configured, played TWICE on Q10)
    if (activeTask.audioPromptScript) {
      setPhase('playing_prompt');
      await playPromptOrScript({
        script: activeTask.audioPromptScript,
        accent: activeTask.accent || 'US',
        repeatCount: activeTask.playPromptTwice ? 2 : 1,
        useHdTts: settings.hasApiKey,
      });
      if (sequenceGenRef.current !== gen) return;
    }

    // Step 3: Preparation Countdown
    setPhase('prep');
    runCountdown(activeTask.prepSeconds, () => {
      if (sequenceGenRef.current !== gen) return;
      beginRecordingWindow();
    });
  }

  async function beginRecordingWindow() {
    if (!activeTask) return;
    // Cancel any running prompt TTS, audio cue, countdown, or previous recorder immediately
    sequenceGenRef.current++;
    stopAllTimers();
    stopAllSpeech();
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    setErrorMsg('');

    try {
      const rec = new SafariAudioRecorder();
      recorderRef.current = rec;
      await rec.start((bars) => setWaveform(bars));
      setPhase('recording');
      playExamBeep(880, 0.14);

      runCountdown(activeTask.speakSeconds, () => {
        finishRecordingWindow();
      });
    } catch (err: unknown) {
      setPhase('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Microphone access denied.');
    }
  }

  async function finishRecordingWindow() {
    stopAllTimers();
    if (!recorderRef.current) return;
    try {
      const result = await recorderRef.current.stop();
      if (result.objectUrl) activeUrlsRef.current.add(result.objectUrl);
      playExamBeep(660, 0.16);
      setRecording(result);
      setPhase('recorded');
      if (activeTask && mode !== 'practice') {
        const takeMeta: SavedSpeakingTake = {
          base64: result.base64,
          mimeType: result.mimeType,
          durationSec: result.durationSec,
          rmsDb: result.rmsDb,
          silenceRatio: result.silenceRatio,
          clippingDetected: result.clippingDetected,
        };
        const nextTakes = { ...recordedTakes, [activeTask.id]: takeMeta };
        setRecordedTakes(nextTakes);
        clientApi
          .saveCheckpoint(sessionKey, {
            moduleKind: 'speaking',
            label: `TOEIC Speaking ${mode === 'mock' ? 'Mock' : 'Mini'} (${Object.keys(nextTakes).length}/${tasks.length} recorded)`,
            state: {
              routeMeta: { mode, testNumber, qNum: activeTask.questionNumber },
              qNum: activeTask.questionNumber,
              sessionEvals,
              recordedTakes: nextTakes,
            },
          })
          .catch(() => {});
      }
    } catch (err: unknown) {
      setPhase('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Failed stopping recorder.');
    }
  }

  async function handleEvaluateRecording() {
    if (!activeTask || !recording) return;
    setGrading(true);
    setErrorMsg('');
    try {
      const res = await clientApi.evaluateSpeaking({
        taskId: activeTask.id,
        audioBase64: recording.base64,
        mimeType: recording.mimeType,
        durationSec: recording.durationSec,
        rmsDb: recording.rmsDb,
        silenceRatio: recording.silenceRatio,
        clippingDetected: recording.clippingDetected,
        isFullMock: mode === 'mock',
      });
      setEvaluation(res.evaluation);
      const nextSessionEvals = { ...sessionEvals, [activeTask.id]: res.evaluation };
      setSessionEvals(nextSessionEvals);

      if (mode === 'mini' || mode === 'mock') {
        const evalArr = Object.values(nextSessionEvals);
        const scaledScore = rubricToScaled200(
          evalArr.map((ev) => ({
            rubricScore: ev.stage2.finalRubricScore,
            maxRubricScore: ev.stage2.maxRubricScore,
            weight: getSpeakingTaskWeight(ev.questionNumber),
          }))
        );
        const rawScore = Number(
          evalArr.reduce((acc, ev) => acc + ev.stage2.finalRubricScore, 0).toFixed(2)
        );
        const maxRawScore = tasks.reduce((acc, t) => acc + t.maxRubricScore, 0) || 33;
        await Promise.all([
          clientApi
            .submitSpeakingAttempt({
              mode,
              testNumber,
              scaledScore,
              rawScore,
              maxRawScore,
            })
            .catch(() => {}),
          clientApi
            .saveCheckpoint(sessionKey, {
              moduleKind: 'speaking',
              label: `TOEIC Speaking ${mode === 'mock' ? 'Mock' : 'Mini'} (${evalArr.length}/${tasks.length} graded • ${scaledScore}/200)`,
              state: {
                routeMeta: { mode, testNumber, qNum: activeTask.questionNumber },
                qNum: activeTask.questionNumber,
                sessionEvals: nextSessionEvals,
                recordedTakes,
              },
            })
            .catch(() => {}),
        ]);
      }

      onAttemptSaved();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setGrading(false);
    }
  }

  async function handleScoreAllRecordings() {
    const pendingTasks = tasks.filter((t) => Boolean(recordedTakes[t.id]) && !sessionEvals[t.id]);
    if (!pendingTasks.length) return;
    setGrading(true);
    setErrorMsg('');
    try {
      const nextSessionEvals = { ...sessionEvals };
      for (const t of pendingTasks) {
        const take = recordedTakes[t.id];
        const res = await clientApi.evaluateSpeaking({
          taskId: t.id,
          audioBase64: take.base64,
          mimeType: take.mimeType,
          durationSec: take.durationSec,
          rmsDb: take.rmsDb,
          silenceRatio: take.silenceRatio,
          clippingDetected: take.clippingDetected,
          isFullMock: mode === 'mock',
        });
        nextSessionEvals[t.id] = res.evaluation;
      }
      setSessionEvals(nextSessionEvals);
      if (activeTask && nextSessionEvals[activeTask.id]) {
        setEvaluation(nextSessionEvals[activeTask.id]);
      }
      if (mode === 'mini' || mode === 'mock') {
        const evalArr = Object.values(nextSessionEvals);
        const scaledScore = rubricToScaled200(
          evalArr.map((ev) => ({
            rubricScore: ev.stage2.finalRubricScore,
            maxRubricScore: ev.stage2.maxRubricScore,
            weight: getSpeakingTaskWeight(ev.questionNumber),
          }))
        );
        const rawScore = Number(
          evalArr.reduce((acc, ev) => acc + ev.stage2.finalRubricScore, 0).toFixed(2)
        );
        const maxRawScore = tasks.reduce((acc, t) => acc + t.maxRubricScore, 0) || 33;
        await Promise.all([
          clientApi
            .submitSpeakingAttempt({ mode, testNumber, scaledScore, rawScore, maxRawScore })
            .catch(() => {}),
          clientApi
            .saveCheckpoint(sessionKey, {
              moduleKind: 'speaking',
              label: `TOEIC Speaking ${mode === 'mock' ? 'Mock' : 'Mini'} (${evalArr.length}/${tasks.length} graded • ${scaledScore}/200)`,
              state: {
                routeMeta: { mode, testNumber, qNum: activeTask?.questionNumber || 1 },
                qNum: activeTask?.questionNumber || 1,
                sessionEvals: nextSessionEvals,
                recordedTakes,
              },
            })
            .catch(() => {}),
        ]);
      }
      onAttemptSaved();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch speaking evaluation failed.');
    } finally {
      setGrading(false);
    }
  }

  if (!activeTask) {
    return <div className="py-16 text-center text-slate-500">Loading Speaking Studio...</div>;
  }

  // Pre-Test Briefing / Starter Page
  if (inBriefing) {
    const isMock = mode === 'mock';
    const isPractice = mode === 'practice';
    return (
      <TestBriefingCard
        title={
          isPractice
            ? `Speaking Studio • Starting at Q${activeTask.questionNumber}`
            : isMock
            ? `TOEIC Speaking Mock Exam • Test ${testNumber}`
            : `Speaking Express Mini-Test • Test ${testNumber}`
        }
        categoryLabel={
          isPractice
            ? 'Guided Speaking Practice Studio'
            : isMock
            ? 'Official 11-Task ETS Speaking Simulation'
            : 'Express 5-Task Speaking Mini-Test'
        }
        testNumber={testNumber}
        partKey={partKey}
        durationMinutes={isPractice ? 5 : isMock ? 20 : 8}
        questionCount={tasks.length}
        benchmarkTarget={{
          label: 'Polimi S&W Target',
          scoreRequirement: '160 / 200',
        }}
        partsOverview={
          isMock
            ? [
                { name: 'Q1–Q2 Read a Text Aloud', detail: '45s prep / 45s speak (0–3)' },
                { name: 'Q3–Q4 Describe a Picture', detail: '45s prep / 30s speak (0–3)' },
                { name: 'Q5–Q7 Respond to Questions', detail: '3s prep / 15–30s speak (0–3)' },
                { name: 'Q8–Q10 Schedule Information', detail: '45s read + 15–30s speak (0–3)' },
                { name: 'Q11 Express an Opinion', detail: '45s prep / 60s speak (High Wt 0–5)' },
              ]
            : [
                {
                  name: '5 Core Speaking Tasks',
                  detail: 'Q1 Read, Q3 Picture, Q6 Q&A, Q9 Schedule, Q11 Opinion',
                },
                { name: 'Composite ETS Scaling', detail: '0–200 Scaled Score' },
              ]
        }
        instructions={[
          'Microphone recording starts automatically after the preparation countdown beep.',
          'Schedule task Q10 audio prompt is played twice per official ETS rules.',
          'Each response is evaluated across Pronunciation, Intonation, Grammar, and Coherence.',
        ]}
        summary={pastSummary}
        activeCheckpoint={activeCheckpointData}
        onStart={async () => {
          if (activeCheckpointData) {
            await clientApi.deleteCheckpoint(sessionKey).catch(() => {});
            setActiveCheckpointData(null);
            setSessionEvals({});
            setRecordedTakes({});
            setEvaluation(null);
            setTaskIdx(0);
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

  const completedEvals = Object.values(sessionEvals);
  const compositeScore200 = completedEvals.length
    ? rubricToScaled200(
        completedEvals.map((ev) => ({
          rubricScore: ev.stage2.finalRubricScore,
          maxRubricScore: ev.stage2.maxRubricScore,
          weight: getSpeakingTaskWeight(ev.questionNumber),
        }))
      )
    : null;

  const ungradedTakeCount = tasks.filter(
    (t) => Boolean(recordedTakes[t.id]) && !sessionEvals[t.id]
  ).length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {mode !== 'practice' && (completedEvals.length > 0 || ungradedTakeCount > 0) && (
        <div className="ios-card p-4 bg-[#007AFF]/[0.06] border-[#007AFF]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-semibold">
            {mode === 'mini' ? 'Speaking 5-Task Mini-Test' : 'Full 11-Task Speaking Mock'}:{' '}
            <strong>
              {completedEvals.length}/{tasks.length} tasks graded
            </strong>
            {compositeScore200 !== null && (
              <>
                {' '}
                • Running Composite Score:{' '}
                <strong className="text-[#007AFF] tabular-nums">{compositeScore200}/200</strong>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {ungradedTakeCount > 0 && (
              <button
                type="button"
                disabled={grading}
                onClick={handleScoreAllRecordings}
                className="ios-btn-secondary text-xs px-3 py-1.5 min-h-[34px]"
              >
                {grading ? 'Grading...' : `Score All Recordings (${ungradedTakeCount})`}
              </button>
            )}
            {taskIdx + 1 < tasks.length && (
              <button
                type="button"
                onClick={() => navigateToTask(taskIdx + 1)}
                className="ios-btn-primary text-xs px-3.5 py-1.5 min-h-[34px]"
              >
                Next Task →
              </button>
            )}
          </div>
        </div>
      )}
      {/* Header & Task Picker */}
      <div className="ios-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              sequenceGenRef.current++;
              stopAllTimers();
              stopAllSpeech();
              stopTakePlayback();
              recorderRef.current?.cancel();
              onBack();
            }}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Exit
          </button>
          <div>
            <div className="font-bold text-sm sm:text-base">{activeTask.title}</div>
            <div className="text-xs text-slate-500 tabular-nums">
              Prep {activeTask.prepSeconds}s • Speak {activeTask.speakSeconds}s • Rubric 0–
              {activeTask.maxRubricScore}
              {activeTask.playPromptTwice ? ' • Prompt Played 2×' : ''}
            </div>
          </div>
        </div>

        {/* 11-Task Selector Strip */}
        <div className="flex flex-wrap gap-1">
          {tasks.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                navigateToTask(idx);
                if (mode !== 'practice') {
                  clientApi
                    .saveCheckpoint(sessionKey, {
                      moduleKind: 'speaking',
                      label: `TOEIC Speaking ${mode === 'mock' ? 'Mock' : 'Mini'} (Up to Q${t.questionNumber})`,
                      state: {
                        routeMeta: { mode, testNumber, qNum: t.questionNumber },
                        qNum: t.questionNumber,
                        sessionEvals,
                        recordedTakes,
                      },
                    })
                    .catch(() => {});
                }
              }}
              className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums transition ${
                idx === taskIdx
                  ? 'bg-[#007AFF] text-white'
                  : sessionEvals[t.id] || recordedTakes[t.id]
                  ? 'bg-[#34C759]/20 text-[#34C759]'
                  : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt & Visual / Schedule Stimulus */}
      <div className="ios-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm sm:text-[15px] font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
            {activeTask.promptText}
          </p>
          {(activeTask.audioPromptScript || activeTask.readAloudText) && (
            <button
              type="button"
              onClick={() => {
                unlockSafariAudio();
                playPromptOrScript({
                  script: (activeTask.audioPromptScript || activeTask.readAloudText)!,
                  accent: activeTask.accent || 'US',
                  repeatCount: activeTask.playPromptTwice ? 2 : 1,
                  useHdTts: settings.hasApiKey,
                });
              }}
              className="ios-btn-secondary px-3 py-1.5 min-h-[36px] text-xs shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>
                {activeTask.playPromptTwice
                  ? 'Listen 2× (HD)'
                  : settings.hasApiKey
                  ? 'Listen (HD TTS)'
                  : 'Listen'}
              </span>
            </button>
          )}
        </div>

        {activeTask.readAloudText && (
          <div className="p-4 sm:p-5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-base sm:text-lg leading-relaxed font-medium">
            {activeTask.readAloudText}
          </div>
        )}

        {activeTask.svgScene && (
          <div
            className="rounded-xl overflow-hidden border border-black/5 dark:border-white/10"
            dangerouslySetInnerHTML={{ __html: activeTask.svgScene }}
          />
        )}

        {activeTask.scheduleTable && (
          <div className="rounded-xl border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="bg-[#007AFF]/10 px-4 py-2.5 font-bold text-xs sm:text-sm text-[#007AFF]">
              {activeTask.scheduleTable.title}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-[#F2F2F7] dark:bg-[#2C2C2E]">
                    {activeTask.scheduleTable.headers.map((h, i) => (
                      <th key={i} className="p-2.5 font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/10">
                  {activeTask.scheduleTable.rows.map((r, rIdx) => (
                    <tr key={rIdx}>
                      {r.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2.5">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {activeTask.scheduleTable.footerNote && (
              <div className="px-4 py-2 bg-[#FF9500]/10 text-xs font-semibold text-[#C93400] dark:text-[#FF9F0A]">
                {activeTask.scheduleTable.footerNote}
              </div>
            )}
          </div>
        )}

        {(activeTask.referenceAnswer || SCHEDULE_REFERENCE_ANSWERS[activeTask.questionNumber]) && mode !== 'mock' && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowRefAnswer((v) => !v)}
              className="text-xs font-semibold text-[#007AFF] hover:underline"
            >
              {showRefAnswer
                ? 'Hide Expected Schedule Facts'
                : 'Show Expected Schedule Facts (Answer Key)'}
            </button>
            {showRefAnswer && (
              <div className="mt-2 p-3 rounded-xl bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158] text-xs font-semibold">
                ✓ Expected Facts: {activeTask.referenceAnswer || SCHEDULE_REFERENCE_ANSWERS[activeTask.questionNumber]}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ETS Countdown + Live Waveform Recording Console */}
      <div className="ios-card p-6 text-center space-y-4">
        {phase === 'idle' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              Tap Start for official ETS prep + recording timers, or jump straight to Recording.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startAutomatedEtsSequence}
                className="ios-btn-primary px-6"
              >
                <Mic className="w-4 h-4" />
                <span>Start Official ETS Timer</span>
              </button>
              <button
                type="button"
                onClick={beginRecordingWindow}
                className="ios-btn-secondary px-5"
              >
                <SkipForward className="w-4 h-4" />
                <span>Skip Prep &amp; Record Now</span>
              </button>
            </div>
          </div>
        )}

        {(phase === 'reading_schedule' || phase === 'playing_prompt' || phase === 'prep') && (
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF]">
              {phase === 'reading_schedule'
                ? 'Reading Schedule Time (45s)'
                : phase === 'playing_prompt'
                ? activeTask.playPromptTwice
                  ? 'Playing Caller Prompt Twice...'
                  : 'Listening to Question Prompt...'
                : 'Preparation Time'}
            </div>
            {phase !== 'playing_prompt' && (
              <div className="text-5xl font-extrabold tabular-nums text-[#007AFF]">
                00:{String(countdown).padStart(2, '0')}
              </div>
            )}
            <button
              type="button"
              onClick={beginRecordingWindow}
              className="ios-btn-secondary text-xs"
            >
              Start Speaking Immediately
            </button>
          </div>
        )}

        {phase === 'recording' && (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF3B30]/15 text-[#FF3B30] text-xs font-bold animate-pulse">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF3B30]" />
              <span>RECORDING LIVE</span>
            </div>

            <div className="text-5xl font-extrabold tabular-nums text-[#FF3B30]">
              00:{String(countdown).padStart(2, '0')}
            </div>

            {/* Live 24-Bar Apple Voice Memos Waveform */}
            <div className="h-14 flex items-center justify-center gap-1 px-4">
              {waveform.map((val, i) => (
                <div
                  key={i}
                  className="w-1.5 rounded-full bg-[#FF3B30] transition-all duration-75"
                  style={{ height: `${Math.round(val * 52)}px` }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={finishRecordingWindow}
              className="ios-btn-primary bg-[#FF3B30] hover:bg-[#D70015]"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop Recording</span>
            </button>
          </div>
        )}

        {phase === 'recorded' && recording && (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-slate-500 tabular-nums">
              Recorded {recording.durationSec.toFixed(1)}s ({recording.mimeType.split(';')[0]}) •
              RMS {recording.rmsDb.toFixed(1)} dB
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => playTakeUrl(recording.objectUrl)}
                className="ios-btn-secondary text-sm"
              >
                <Play className="w-4 h-4" />
                <span>Play Current Take</span>
              </button>

              {previousRecordingUrl && (
                <button
                  type="button"
                  onClick={() => playTakeUrl(previousRecordingUrl)}
                  className="ios-btn-secondary text-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Compare Previous Take</span>
                </button>
              )}

              <button
                type="button"
                onClick={startAutomatedEtsSequence}
                className="ios-btn-secondary text-sm"
              >
                Re-Record
              </button>

              <button
                type="button"
                disabled={grading}
                onClick={handleEvaluateRecording}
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
                    <span>Score with Multi-Agent Grader</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A] text-xs font-semibold flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Bottom Previous / Next Task Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={taskIdx === 0}
          onClick={() => navigateToTask(taskIdx - 1)}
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
          onClick={() => navigateToTask(taskIdx + 1)}
          className="ios-btn-secondary text-xs disabled:opacity-40"
        >
          Next Task →
        </button>
      </div>

      {/* Multi-Agent Result Sheet */}
      {evaluation && (
        <div ref={resultRef}>
          <MultiAgentResultSheet
            evaluation={evaluation}
            settings={settings}
            onRetry={() => {
              setPhase('idle');
              setEvaluation(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
