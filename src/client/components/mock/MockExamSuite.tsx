import React, { useState } from 'react';
import {
  Award,
  Clock,
  CheckCircle2,
  ChevronRight,
  Headphones,
  Mic,
  PenTool,
  Zap,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { TestAttemptSummary } from '../../utils/api';
import type { LrLaunchConfig } from '../lr/LrSimulator';

export type MockCategory = 'complete_full' | 'lr_mock' | 'lr_mini' | 'speaking' | 'writing' | 'teng';

interface Props {
  testSummaries: Record<string, TestAttemptSummary>;
  onLaunchComplete: (testNumber: number, variant?: 'full' | 'mini30') => void;
  onLaunchLr: (config: LrLaunchConfig) => void;
  onLaunchSpeaking: (mode: 'mini' | 'mock', testNumber: number) => void;
  onLaunchWriting: (mode: 'mini' | 'mock', testNumber: number) => void;
  onLaunchTeng: (testNumber: number) => void;
}

export default function MockExamSuite({
  testSummaries,
  onLaunchComplete,
  onLaunchLr,
  onLaunchSpeaking,
  onLaunchWriting,
  onLaunchTeng,
}: Props) {
  const [category, setCategory] = useState<MockCategory>('complete_full');
  const [completeSubMode, setCompleteSubMode] = useState<'mini30' | 'full'>('mini30');
  const [lrMiniSubMode, setLrMiniSubMode] = useState<'mini25' | 'listening_mini' | 'reading_mini'>('mini25');
  const [speakingSubMode, setSpeakingSubMode] = useState<'mock' | 'mini'>('mock');
  const [writingSubMode, setWritingSubMode] = useState<'mock' | 'mini'>('mock');
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);

  // Custom builder states
  const [customParts, setCustomParts] = useState<number[]>([2, 5, 7]);
  const [customCount, setCustomCount] = useState<number>(20);
  const [customMinutes, setCustomMinutes] = useState<number>(20);

  const categories: Array<{ id: MockCategory; label: string; icon: typeof Award; count: string }> = [
    { id: 'complete_full', label: 'Full 4-Skills', icon: Award, count: '10 Tests • All' },
    { id: 'lr_mock', label: 'L&R Full Mock', icon: Headphones, count: '10 Tests • 2h' },
    { id: 'lr_mini', label: 'L&R Mini-Test', icon: Headphones, count: '10 Tests • 15m' },
    { id: 'speaking', label: 'Speaking', icon: Mic, count: '10 Tests' },
    { id: 'writing', label: 'Writing', icon: PenTool, count: '10 Tests' },
    { id: 'teng', label: 'Polimi TENG', icon: Zap, count: '10 Tests • 15m' },
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Clean Apple Header */}
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF]">
          Exam Simulation Center
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
          Tests &amp; Mocks
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Select any test from the 10 official numbered editions. Each test has a dedicated pre-exam briefing before the timer begins.
        </p>
      </div>

      {/* iOS Segmented Category Control */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 p-1 rounded-2xl bg-[#767680]/12 dark:bg-[#2C2C2E]/60 text-xs font-semibold">
        {categories.map((c) => {
          const Icon = c.icon;
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`p-2.5 rounded-xl transition text-center flex flex-col items-center justify-center gap-1 ${
                active
                  ? 'bg-white dark:bg-[#1C1C1E] text-slate-900 dark:text-white shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#007AFF]' : 'text-slate-400'}`} />
              <span>{c.label}</span>
              <span className="text-[10px] opacity-75 font-normal">{c.count}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-mode selector for Full 4-Skills (30-Min Mini vs Full Complete) */}
      {category === 'complete_full' && (
        <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 text-xs font-semibold">
          <span className="text-slate-500 px-2">4-Skills Format:</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setCompleteSubMode('mini30')}
              className={`px-3 py-1.5 rounded-lg transition ${
                completeSubMode === 'mini30'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              4-Skills Mini (28 Items • 30m)
            </button>
            <button
              type="button"
              onClick={() => setCompleteSubMode('full')}
              className={`px-3 py-1.5 rounded-lg transition ${
                completeSubMode === 'full'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              Full Complete (249 Items • ~3.5h)
            </button>
          </div>
        </div>
      )}

      {/* Sub-mode selector for L&R Mini-Test (Balanced vs Listening-Only vs Reading-Only) */}
      {category === 'lr_mini' && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 text-xs font-semibold">
          <span className="text-slate-500 px-2">Mini-Test Focus:</span>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'mini25' as const, label: 'Balanced L+R (25 Q • 15m)' },
              { id: 'listening_mini' as const, label: 'Listening Only (25 Q • 15m)' },
              { id: 'reading_mini' as const, label: 'Reading Only (25 Q • 15m)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLrMiniSubMode(opt.id)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  lrMiniSubMode === opt.id
                    ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs font-bold'
                    : 'text-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sub-mode selector for Speaking & Writing */}
      {category === 'speaking' && (
        <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 text-xs font-semibold">
          <span className="text-slate-500 px-2">Speaking Format:</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setSpeakingSubMode('mock')}
              className={`px-3 py-1.5 rounded-lg transition ${
                speakingSubMode === 'mock'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              Full Mock (11 Tasks • 20m)
            </button>
            <button
              type="button"
              onClick={() => setSpeakingSubMode('mini')}
              className={`px-3 py-1.5 rounded-lg transition ${
                speakingSubMode === 'mini'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              Express Mini (5 Tasks • 8m)
            </button>
          </div>
        </div>
      )}

      {category === 'writing' && (
        <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 text-xs font-semibold">
          <span className="text-slate-500 px-2">Writing Format:</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setWritingSubMode('mock')}
              className={`px-3 py-1.5 rounded-lg transition ${
                writingSubMode === 'mock'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#5856D6] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              Full Mock (8 Tasks • 60m)
            </button>
            <button
              type="button"
              onClick={() => setWritingSubMode('mini')}
              className={`px-3 py-1.5 rounded-lg transition ${
                writingSubMode === 'mini'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#5856D6] shadow-2xs font-bold'
                  : 'text-slate-500'
              }`}
            >
              Express Mini (3 Tasks • 25m)
            </button>
          </div>
        </div>
      )}

      {/* Grid of 10 Numbered Tests */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-3.5">
        {Array.from({ length: 10 }, (_, idx) => {
          const testNum = idx + 1;
          let partKey = '';
          let badgeLabel = '';
          let durationLabel = '';
          let questionsLabel = '';
          let targetLabel = '';
          let onSelectTest = () => {};

          if (category === 'complete_full') {
            const isMini30 = completeSubMode === 'mini30';
            partKey = isMini30 ? `FULL_MINI30_TEST_${testNum}` : `FULL_COMPLETE_TEST_${testNum}`;
            durationLabel = isMini30 ? '30 Minutes (4 Sections)' : '~3.5 Hours (4 Sections)';
            questionsLabel = isMini30
              ? '28 Items (10L + 10R + 5 Spk + 3 Wrt)'
              : '249 Items (L&R + Spk + Wrt + TENG)';
            targetLabel = isMini30
              ? 'Balanced 4-Skills 30-Min Sprint'
              : 'Complete 4-Skills + TENG Suite';
            onSelectTest = () => onLaunchComplete(testNum, completeSubMode);
          } else if (category === 'lr_mock') {
            partKey = `LR_MOCK_TEST_${testNum}`;
            durationLabel = '120 Min (2 Hours)';
            questionsLabel = '200 Questions (Parts 1–7)';
            targetLabel = 'Polimi Target: 785/990';
            onSelectTest = () =>
              onLaunchLr({
                mode: 'mock',
                testNumber: testNum,
                preset: 'full200',
                durationMinutes: 120,
                title: `Full TOEIC L&R Exam • Test ${testNum}`,
              });
          } else if (category === 'lr_mini') {
            partKey =
              lrMiniSubMode === 'listening_mini'
                ? `LR_LISTEN_MINI_TEST_${testNum}`
                : lrMiniSubMode === 'reading_mini'
                ? `LR_READ_MINI_TEST_${testNum}`
                : `LR_MINI_TEST_${testNum}`;
            durationLabel = '15 Minutes';
            questionsLabel =
              lrMiniSubMode === 'listening_mini'
                ? '25 Listening Q (Parts 1–4 • Preloaded Audio)'
                : lrMiniSubMode === 'reading_mini'
                ? '25 Reading Q (Parts 5–7)'
                : '25 Questions (Balanced L+R Slice)';
            targetLabel =
              lrMiniSubMode === 'mini25' ? 'Scaled 10–990 Projection' : 'Scaled 5–495 Section Score';
            onSelectTest = () =>
              onLaunchLr({
                mode: 'mini',
                testNumber: testNum,
                preset: lrMiniSubMode,
                durationMinutes: 15,
                title:
                  lrMiniSubMode === 'listening_mini'
                    ? `Listening Mini-Test (Parts 1–4) • Test ${testNum}`
                    : lrMiniSubMode === 'reading_mini'
                    ? `Reading Mini-Test (Parts 5–7) • Test ${testNum}`
                    : `L&R 15-Min Mini-Test • Test ${testNum}`,
              });
          } else if (category === 'speaking') {
            const isMock = speakingSubMode === 'mock';
            partKey = isMock ? `SPK_MOCK_TEST_${testNum}` : `SPK_MINI_TEST_${testNum}`;
            durationLabel = isMock ? '~20 Minutes' : '~8 Minutes';
            questionsLabel = isMock ? '11 Tasks (Q1–Q11)' : '5 Core Tasks (Q1, 3, 6, 9, 11)';
            targetLabel = 'Scaled 0–200 • Benchmark: 160';
            onSelectTest = () => onLaunchSpeaking(speakingSubMode, testNum);
          } else if (category === 'writing') {
            const isMock = writingSubMode === 'mock';
            partKey = isMock ? `WRT_MOCK_TEST_${testNum}` : `WRT_MINI_TEST_${testNum}`;
            durationLabel = isMock ? '60 Minutes' : '25 Minutes';
            questionsLabel = isMock ? '8 Tasks (5 Pics, 2 Emails, Essay)' : '3 Tasks (Pic, Email, Essay)';
            targetLabel = 'Scaled 0–200 • Benchmark: 150';
            onSelectTest = () => onLaunchWriting(writingSubMode, testNum);
          } else {
            partKey = `TENG_TEST_${testNum}`;
            durationLabel = '15 Minutes';
            questionsLabel = '30 Questions (Grammar, Vocab, Reading)';
            targetLabel = 'Pass OFA: ≥ 24/30';
            onSelectTest = () => onLaunchTeng(testNum);
          }

          const summary = testSummaries[partKey];
          const completed = Boolean(summary && summary.attemptsCount > 0);

          return (
            <div
              key={testNum}
              className="ios-card p-4 sm:p-5 flex flex-col justify-between gap-3.5 hover:border-[#007AFF]/30 transition group"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Edition {testNum} of 10
                  </div>
                  {completed ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#34C759]/15 text-[#34C759] text-[11px] font-bold tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Best: {summary.bestScore}/{summary.maxScore}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#767680]/12 text-slate-500 text-[11px] font-semibold">
                      Not Started
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-base group-hover:text-[#007AFF] transition">
                  {category === 'complete_full'
                    ? completeSubMode === 'mini30'
                      ? `4-Skills Mini-Test (30m) — Test ${testNum}`
                      : `Complete 4-Skills Exam — Test ${testNum}`
                    : category === 'lr_mock'
                    ? `Full TOEIC Mock — Test ${testNum}`
                    : category === 'lr_mini'
                    ? lrMiniSubMode === 'listening_mini'
                      ? `Listening Mini-Test — Test ${testNum}`
                      : lrMiniSubMode === 'reading_mini'
                      ? `Reading Mini-Test — Test ${testNum}`
                      : `Express Mini-Test — Test ${testNum}`
                    : category === 'speaking'
                    ? `Speaking ${speakingSubMode === 'mock' ? 'Mock' : 'Mini'} — Test ${testNum}`
                    : category === 'writing'
                    ? `Writing ${writingSubMode === 'mock' ? 'Mock' : 'Mini'} — Test ${testNum}`
                    : `Polimi TENG Sprint — Test ${testNum}`}
                </h3>

                <div className="text-xs text-slate-500 space-y-0.5">
                  <div className="tabular-nums">
                    {questionsLabel} • {durationLabel}
                  </div>
                  <div className="text-[11px] font-medium text-slate-400">
                    {targetLabel} • Full Answer Key
                  </div>
                  {completed &&
                    (summary?.listeningScaled != null ||
                      summary?.readingScaled != null ||
                      summary?.speakingScore != null ||
                      summary?.writingScore != null) && (
                      <div className="flex flex-wrap gap-1 pt-1.5 text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
                        {summary?.listeningScaled != null && (
                          <span className="px-1.5 py-0.5 rounded bg-[#007AFF]/10 text-[#007AFF]">
                            L: {summary.listeningScaled}/495
                          </span>
                        )}
                        {summary?.readingScaled != null && (
                          <span className="px-1.5 py-0.5 rounded bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]">
                            R: {summary.readingScaled}/495
                          </span>
                        )}
                        {summary?.speakingScore != null && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FF2D55]/10 text-[#FF2D55]">
                            S: {summary.speakingScore}/200
                          </span>
                        )}
                        {summary?.writingScore != null && (
                          <span className="px-1.5 py-0.5 rounded bg-[#5856D6]/12 text-[#5856D6]">
                            W: {summary.writingScore}/200
                          </span>
                        )}
                        {summary?.tengScore != null && category === 'complete_full' && completeSubMode === 'full' && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FF9500]/15 text-[#FF9500]">
                            TENG: {summary.tengScore}/30
                          </span>
                        )}
                      </div>
                    )}
                </div>
              </div>

              <button
                type="button"
                onClick={onSelectTest}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-between transition ${
                  completed
                    ? 'bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#007AFF]/10 text-slate-800 dark:text-slate-200'
                    : 'bg-[#007AFF] text-white hover:bg-[#0066D6] shadow-2xs'
                }`}
              >
                <span>{completed ? 'Retake or View Briefing' : 'Open Test Briefing'}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Optional Collapsible Custom Drill Builder */}
      {(category === 'lr_mock' || category === 'lr_mini') && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowCustomBuilder((v) => !v)}
            className="text-xs font-bold text-[#007AFF] hover:underline flex items-center gap-1.5"
          >
            <Sliders className="w-4 h-4" />
            <span>{showCustomBuilder ? 'Hide Custom Multi-Part Builder' : 'Need a custom combination? Open Custom L&R Builder'}</span>
          </button>

          {showCustomBuilder && (
            <div className="ios-card p-5 mt-3 space-y-4 animate-fade-in border-[#007AFF]/25">
              <div>
                <h4 className="font-bold text-sm">Custom L&amp;R Part Combination</h4>
                <p className="text-xs text-slate-500">
                  Select your targeted parts and specify question count and timer.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 7].map((p) => {
                  const sel = customParts.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        setCustomParts((prev) =>
                          prev.includes(p)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== p)
                              : prev
                            : [...prev, p].sort()
                        )
                      }
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                        sel
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Part {p}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 max-w-sm">
                <div>
                  <label className="text-xs text-slate-500 font-semibold block mb-1">
                    Questions
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E] text-xs font-bold">
                    {[15, 25, 40].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setCustomCount(cnt)}
                        className={`py-1 rounded-lg ${
                          customCount === cnt
                            ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                            : 'text-slate-500'
                        }`}
                      >
                        {cnt}Q
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-500 font-semibold block mb-1">
                    Time Limit
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E] text-xs font-bold">
                    {[15, 25, 45].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setCustomMinutes(mins)}
                        className={`py-1 rounded-lg ${
                          customMinutes === mins
                            ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                            : 'text-slate-500'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onLaunchLr({
                    mode: 'mini',
                    customParts,
                    customCount,
                    durationMinutes: customMinutes,
                    title: `Custom Mini-Test (Parts ${customParts.join(', ')} • ${customCount} Q)`,
                  })
                }
                className="ios-btn-primary text-xs px-4 py-2"
              >
                Launch Custom Drill
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
