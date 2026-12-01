import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Headphones,
  BookOpen,
  Mic,
  PenTool,
  Zap,
  RotateCcw,
  Award,
  Trophy,
  Sparkles,
  Play,
  Calendar,
  Flag,
} from 'lucide-react';
import type { AppSettings } from '../../../shared/types';
import { resolvePolimiTargets } from '../../../shared/polimiPresets';
import type { BootstrapResponse } from '../../utils/api';

export type RoadmapAction =
  | { kind: 'lr_mini'; testNumber: number }
  | { kind: 'lr_listening'; testNumber: number }
  | { kind: 'lr_reading'; testNumber: number }
  | { kind: 'speaking_mini'; testNumber: number }
  | { kind: 'writing_mini'; testNumber: number }
  | { kind: 'teng'; testNumber: number }
  | { kind: 'review' }
  | { kind: 'lr_mock'; testNumber: number }
  | { kind: 'complete'; testNumber: number };

interface MilestoneNode {
  id: string;
  step: number;
  title: string;
  subtitle: string;
  targetLabel: string;
  xp: number;
  icon: typeof Headphones;
  color: string;
  shadowColor: string;
  completed: boolean;
  progressText: string;
  action?: RoadmapAction;
}

interface Props {
  settings: AppSettings;
  dashboard: BootstrapResponse['dashboard'];
  srsDueCount: number;
  testSummaries: NonNullable<BootstrapResponse['testSummaries']>;
  onLaunchAction: (action: RoadmapAction) => void;
}

// Horizontal S-curve offsets (px) creating Duolingo's signature winding path
const S_CURVE_OFFSETS = [0, 56, 78, 42, -40, -76, -42, 40, 74, 0];

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function RoadmapPath({
  settings,
  dashboard,
  srsDueCount,
  testSummaries,
  onLaunchAction,
}: Props) {
  const deadlineStr = settings.examDeadline || '2026-12-11';
  const targets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );

  const { rollingScores, radar } = dashboard;
  const summaryKeys = Object.keys(testSummaries || {});
  const hasListeningAttempt =
    rollingScores.listening > 0 ||
    radar.some((r) => ['LR_P1', 'LR_P2', 'LR_P3', 'LR_P4'].includes(r.bucketKey) && r.attemptsCount > 0);
  const hasReadingAttempt =
    rollingScores.reading > 0 ||
    radar.some((r) => ['LR_P5', 'LR_P6', 'LR_P7'].includes(r.bucketKey) && r.attemptsCount > 0);
  const hasSpeakingAttempt =
    rollingScores.speaking > 0 || summaryKeys.some((k) => k.startsWith('SPK_'));
  const hasWritingAttempt =
    rollingScores.writing > 0 || summaryKeys.some((k) => k.startsWith('WRT_'));
  const hasMiniBaseline = summaryKeys.some((k) => k.startsWith('LR_MINI_'));
  const hasFullLrMock = summaryKeys.some((k) => k.startsWith('LR_MOCK_'));
  const hasCompleteExam = summaryKeys.some((k) => k.startsWith('FULL_COMPLETE_'));
  const tengPassed = rollingScores.bestTeng >= 24;
  const lrReady = rollingScores.lrTotal >= targets.lrTarget;
  const swReady = rollingScores.swTotal >= targets.swTarget;
  const polimiReady = lrReady && swReady && tengPassed;

  // Distribute 10 milestone dates between Dec 1 and the configured deadline (default Fri Dec 11)
  const nodes: MilestoneNode[] = useMemo(() => {
    const endDate = new Date(`${deadlineStr}T12:00:00`);
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    const totalSpanMs = Math.max(1, endDate.getTime() - startDate.getTime());

    const dateForStep = (idx: number, total: number) => {
      if (idx === total - 1) return formatShortDate(endDate);
      const t = new Date(startDate.getTime() + (totalSpanMs * idx) / (total - 1));
      return formatShortDate(t);
    };

    return [
      {
        id: 'm1',
        step: 1,
        title: 'Baseline Mini-Test',
        subtitle: '15-min L&R diagnostic (25 Q)',
        targetLabel: dateForStep(0, 10),
        xp: 50,
        icon: Flag,
        color: '#58CC02',
        shadowColor: '#46A302',
        completed: hasMiniBaseline || rollingScores.totalAttempts > 0,
        progressText: hasMiniBaseline ? 'Diagnostic completed' : 'Start with Quick Mini-Test 1',
        action: { kind: 'lr_mini', testNumber: 1 },
      },
      {
        id: 'm2',
        step: 2,
        title: 'Listening Core',
        subtitle: 'Parts 1–4 multi-accent audio',
        targetLabel: dateForStep(1, 10),
        xp: 75,
        icon: Headphones,
        color: '#1CB0F6',
        shadowColor: '#1899D6',
        completed: hasListeningAttempt,
        progressText:
          rollingScores.listening > 0
            ? `Best Listening: ${rollingScores.listening}/495`
            : 'Complete a Listening Focus slice',
        action: { kind: 'lr_listening', testNumber: 2 },
      },
      {
        id: 'm3',
        step: 3,
        title: 'Reading Speed',
        subtitle: 'Parts 5–7 grammar & passages',
        targetLabel: dateForStep(2, 10),
        xp: 75,
        icon: BookOpen,
        color: '#1CB0F6',
        shadowColor: '#1899D6',
        completed: hasReadingAttempt,
        progressText:
          rollingScores.reading > 0
            ? `Best Reading: ${rollingScores.reading}/495`
            : 'Complete a Reading Focus slice',
        action: { kind: 'lr_reading', testNumber: 2 },
      },
      {
        id: 'm4',
        step: 4,
        title: 'Speaking Studio',
        subtitle: 'Q1–Q11 Express Mini (5 tasks)',
        targetLabel: dateForStep(3, 10),
        xp: 100,
        icon: Mic,
        color: '#FF4B4B',
        shadowColor: '#EA2B2B',
        completed: hasSpeakingAttempt,
        progressText:
          rollingScores.speaking > 0
            ? `Speaking: ${rollingScores.speaking}/200`
            : 'Record & grade Speaking Mini',
        action: { kind: 'speaking_mini', testNumber: 1 },
      },
      {
        id: 'm5',
        step: 5,
        title: 'Writing Studio',
        subtitle: 'Sentence, Email & 300w Essay',
        targetLabel: dateForStep(4, 10),
        xp: 100,
        icon: PenTool,
        color: '#CE82FF',
        shadowColor: '#A568CC',
        completed: hasWritingAttempt,
        progressText:
          rollingScores.writing > 0
            ? `Writing: ${rollingScores.writing}/200`
            : 'Complete Writing Express Mini',
        action: { kind: 'writing_mini', testNumber: 1 },
      },
      {
        id: 'm6',
        step: 6,
        title: 'Polimi TENG Sprint',
        subtitle: '30 MCQ Grammar • Pass ≥ 24/30',
        targetLabel: dateForStep(5, 10),
        xp: 120,
        icon: Zap,
        color: '#FF9600',
        shadowColor: '#E08000',
        completed: tengPassed,
        progressText: `Best TENG: ${rollingScores.bestTeng}/30 (Need ≥ 24)`,
        action: { kind: 'teng', testNumber: 1 },
      },
      {
        id: 'm7',
        step: 7,
        title: 'SRS Mistake Sweep',
        subtitle: 'Clear Italian L1 traps & cards',
        targetLabel: dateForStep(6, 10),
        xp: 80,
        icon: RotateCcw,
        color: '#00CD9C',
        shadowColor: '#00A880',
        completed: rollingScores.totalAttempts > 0 && srsDueCount === 0,
        progressText:
          srsDueCount > 0 ? `${srsDueCount} due card(s) waiting` : 'All due review cards cleared',
        action: { kind: 'review' },
      },
      {
        id: 'm8',
        step: 8,
        title: 'L&R 2h Full Mock',
        subtitle: `200 Questions • Target ≥ ${targets.lrTarget}`,
        targetLabel: dateForStep(7, 10),
        xp: 150,
        icon: Award,
        color: '#1CB0F6',
        shadowColor: '#1899D6',
        completed: hasFullLrMock && lrReady,
        progressText: `Current L&R: ${rollingScores.lrTotal}/990 (Target ${targets.lrTarget})`,
        action: { kind: 'lr_mock', testNumber: 3 },
      },
      {
        id: 'm9',
        step: 9,
        title: 'Full 4-Skills Rehearsal',
        subtitle: 'L&R + Speaking + Writing + TENG',
        targetLabel: dateForStep(8, 10),
        xp: 200,
        icon: Sparkles,
        color: '#CE82FF',
        shadowColor: '#A568CC',
        completed: hasCompleteExam,
        progressText: hasCompleteExam ? 'Complete suite logged' : 'Run full dress rehearsal',
        action: { kind: 'complete', testNumber: 1 },
      },
      {
        id: 'm10',
        step: 10,
        title: 'Deadline: Exam Ready!',
        subtitle: `${targets.lrTarget}+ L&R • ${targets.swTarget}+ S&W • 24+ TENG`,
        targetLabel: dateForStep(9, 10),
        xp: 300,
        icon: Trophy,
        color: '#FFC800',
        shadowColor: '#E5A800',
        completed: polimiReady,
        progressText: polimiReady
          ? 'Polimi 4-Skills Target Achieved!'
          : `Remaining: L&R ${Math.max(0, targets.lrTarget - rollingScores.lrTotal)} pts • S&W ${Math.max(0, targets.swTarget - rollingScores.swTotal)} pts`,
      },
    ];
  }, [
    deadlineStr,
    hasCompleteExam,
    hasFullLrMock,
    hasListeningAttempt,
    hasMiniBaseline,
    hasReadingAttempt,
    hasSpeakingAttempt,
    hasWritingAttempt,
    lrReady,
    polimiReady,
    rollingScores.bestTeng,
    rollingScores.listening,
    rollingScores.lrTotal,
    rollingScores.reading,
    rollingScores.speaking,
    rollingScores.swTotal,
    rollingScores.totalAttempts,
    rollingScores.writing,
    srsDueCount,
    targets.lrTarget,
    targets.swTarget,
    tengPassed,
  ]);

  const firstIncompleteIdx = nodes.findIndex((n) => !n.completed);
  const activeIdx = firstIncompleteIdx === -1 ? nodes.length - 1 : firstIncompleteIdx;
  const [selectedIdx, setSelectedIdx] = useState<number>(activeIdx);

  const completedCount = nodes.filter((n) => n.completed).length;
  const earnedXp = nodes.reduce((sum, n) => sum + (n.completed ? n.xp : 0), 0);
  const totalXp = nodes.reduce((sum, n) => sum + n.xp, 0);
  const pct = Math.round((completedCount / nodes.length) * 100);

  const selectedNode = nodes[selectedIdx] || nodes[activeIdx];

  // SVG path coordinates for the winding connector behind the 10 nodes
  const rowHeight = 112;
  const svgHeight = (nodes.length - 1) * rowHeight + 80;
  const centerX = 180;
  const pathPoints = nodes.map((_, i) => ({
    x: centerX + S_CURVE_OFFSETS[i % S_CURVE_OFFSETS.length],
    y: 44 + i * rowHeight,
  }));

  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const midY = (p0.y + p1.y) / 2;
      d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const fullCurveD = buildSmoothPath(pathPoints);
  const completedCurveD =
    activeIdx > 0 ? buildSmoothPath(pathPoints.slice(0, activeIdx + 1)) : '';

  return (
    <div className="space-y-5">
      {/* Duolingo-Style Unit Header Banner */}
      <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-[#58CC02] to-[#34C759] text-white shadow-lg border-b-4 border-[#46A302]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest opacity-90 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>ROADMAP TO FRIDAY, DEC 11 • {targets.shortLabel}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
              Unit 1: Polimi 4-Skills Mastery Path
            </h2>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-black/15 backdrop-blur-xs text-right tabular-nums">
            <div className="text-xs font-bold opacity-90">PATH XP</div>
            <div className="text-lg font-black">
              {earnedXp} / {totalXp} XP
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>
              {completedCount} of {nodes.length} Milestones Completed
            </span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <div className="h-3 rounded-full bg-black/20 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[#FFC800]"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(4, pct)}%` }}
              transition={{ type: 'spring', stiffness: 80, damping: 18 }}
            />
          </div>
        </div>
      </div>

      {/* Main Split: Winding Duolingo Path + Selected Milestone Inspector */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Winding Path Column */}
        <div className="lg:col-span-7 ios-card p-4 sm:p-6 flex justify-center overflow-x-hidden">
          <div className="relative w-[360px]" style={{ height: svgHeight }}>
            {/* Connecting S-Curve Track */}
            <svg
              width={360}
              height={svgHeight}
              className="absolute inset-0 pointer-events-none"
            >
              <path
                d={fullCurveD}
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-700"
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray="14 10"
              />
              {completedCurveD && (
                <path
                  d={completedCurveD}
                  fill="none"
                  stroke="#58CC02"
                  strokeWidth={10}
                  strokeLinecap="round"
                />
              )}
            </svg>

            {/* Tactile 3D Milestone Nodes */}
            {nodes.map((node, idx) => {
              const Icon = node.completed ? Check : node.icon;
              const isActive = idx === activeIdx && !node.completed;
              const isSelected = idx === selectedIdx;
              const pt = pathPoints[idx];
              const bg = node.completed
                ? '#58CC02'
                : isActive
                ? node.color
                : '#E5E7EB';
              const borderBottom = node.completed
                ? '#46A302'
                : isActive
                ? node.shadowColor
                : '#CBD5E1';

              return (
                <div
                  key={node.id}
                  style={{
                    position: 'absolute',
                    left: pt.x - 38,
                    top: pt.y - 38,
                    width: 76,
                  }}
                  className="flex flex-col items-center"
                >
                  {/* Floating Duolingo "START / NEXT" Callout */}
                  {isActive && (
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
                      className="absolute -top-9 z-20 px-3 py-1 rounded-xl bg-white dark:bg-[#1C1C1E] border-2 border-[#58CC02] text-[#58CC02] text-[11px] font-black uppercase tracking-wider shadow-md whitespace-nowrap"
                    >
                      NEXT UP
                    </motion.div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    style={{
                      backgroundColor: bg,
                      borderBottomColor: borderBottom,
                    }}
                    className={`relative w-[72px] h-[72px] rounded-full border-b-[6px] flex items-center justify-center transition-transform active:translate-y-1 shadow-md ${
                      isSelected ? 'ring-4 ring-[#007AFF]/40 scale-105' : 'hover:scale-105'
                    } ${!node.completed && !isActive ? 'dark:opacity-80' : ''}`}
                    title={`${node.title} (${node.targetLabel})`}
                  >
                    {isActive && (
                      <span className="absolute inset-0 rounded-full animate-ping bg-[#58CC02]/25 pointer-events-none" />
                    )}
                    <Icon
                      className={`w-7 h-7 ${
                        node.completed || isActive ? 'text-white' : 'text-slate-500'
                      }`}
                    />
                  </button>

                  <div className="mt-1.5 text-center w-36 pointer-events-none">
                    <div className="text-[11px] font-extrabold leading-tight truncate">
                      {node.step}. {node.title}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-400">
                      {node.targetLabel}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Milestone Detail Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
          <div className="ios-card p-5 sm:p-6 space-y-4 border-2 border-[#58CC02]/30">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#58CC02]/15 text-[#46A302] dark:text-[#58CC02]">
                Step {selectedNode.step} of {nodes.length} • {selectedNode.targetLabel}
              </span>
              <span className="text-xs font-extrabold text-[#FF9600] tabular-nums">
                +{selectedNode.xp} XP
              </span>
            </div>

            <div>
              <h3 className="text-xl font-black tracking-tight">{selectedNode.title}</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">{selectedNode.subtitle}</p>
            </div>

            <div
              className={`p-3.5 rounded-2xl text-xs font-semibold ${
                selectedNode.completed
                  ? 'bg-[#58CC02]/12 text-[#3A8A00] dark:text-[#58CC02]'
                  : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-200'
              }`}
            >
              {selectedNode.completed ? '✓ Completed — ' : 'Goal Status: '}
              {selectedNode.progressText}
            </div>

            {selectedNode.action && (
              <button
                type="button"
                onClick={() => onLaunchAction(selectedNode.action!)}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#58CC02] hover:bg-[#4EC000] text-white font-black text-sm border-b-4 border-[#46A302] active:translate-y-0.5 transition flex items-center justify-center gap-2 shadow-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{selectedNode.completed ? 'Practice Again' : 'Start Milestone'}</span>
              </button>
            )}
          </div>

          <div className="ios-card p-4 text-xs text-slate-500 space-y-1.5">
            <div className="font-bold text-slate-700 dark:text-slate-200">
              How Roadmap Tracking Works
            </div>
            <p>
              Nodes unlock and turn green automatically as you log L&amp;R drills, Speaking &amp; Writing
              evaluations, TENG sprints, and SRS mistake reviews in SQLite.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
