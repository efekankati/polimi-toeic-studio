import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Headphones,
  Mic,
  PenTool,
  Zap,
  ChevronRight,
  CheckCircle2,
  ShieldAlert,
  BookOpen,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import type { AppSettings, LRPart } from '../../../shared/types';
import { resolvePolimiTargets } from '../../../shared/polimiPresets';
import type { BootstrapResponse } from '../../utils/api';

interface Props {
  settings: AppSettings;
  dashboard: BootstrapResponse['dashboard'];
  activeCheckpoints: BootstrapResponse['activeCheckpoints'];
  srsDueCount: number;
  onResumeCheckpoint: (cp: BootstrapResponse['activeCheckpoints'][number]) => void;
  onDiscardCheckpoint: (sessionKey: string) => void;
  onLaunchLr: (
    mode: 'drill' | 'mock',
    part?: LRPart,
    testNumber?: number,
    preset?: 'mini25' | 'listening_mini' | 'reading_mini'
  ) => void;
  onLaunchSpeaking: (qNum?: number, mode?: 'practice' | 'mini' | 'mock', testNumber?: number) => void;
  onLaunchWriting: (qNum?: number, mode?: 'practice' | 'mini' | 'mock', testNumber?: number) => void;
  onLaunchTeng: (testNumber?: number) => void;
  onLaunchCompleteMini?: (testNumber: number) => void;
  onOpenReview: () => void;
  onOpenSettings: () => void;
}

function FitnessRing({
  size = 156,
  outerPct,
  innerPct,
}: {
  size?: number;
  outerPct: number;
  innerPct: number;
}) {
  const stroke = 14;
  const rOuter = (size - stroke) / 2;
  const rInner = rOuter - stroke - 6;
  const cOuter = 2 * Math.PI * rOuter;
  const cInner = 2 * Math.PI * rInner;

  const clampedOuter = Math.max(0.04, Math.min(1, outerPct));
  const clampedInner = Math.max(0.04, Math.min(1, innerPct));

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      {/* Outer Ring: Listening & Reading (#007AFF) */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={rOuter}
        fill="none"
        stroke="rgba(0,122,255,0.16)"
        strokeWidth={stroke}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={rOuter}
        fill="none"
        stroke="#007AFF"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={cOuter}
        initial={{ strokeDashoffset: cOuter }}
        animate={{ strokeDashoffset: cOuter * (1 - clampedOuter) }}
        transition={{ type: 'spring', stiffness: 70, damping: 18 }}
      />

      {/* Inner Ring: Speaking & Writing (#34C759) */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={rInner}
        fill="none"
        stroke="rgba(52,199,89,0.16)"
        strokeWidth={stroke}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={rInner}
        fill="none"
        stroke="#34C759"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={cInner}
        initial={{ strokeDashoffset: cInner }}
        animate={{ strokeDashoffset: cInner * (1 - clampedInner) }}
        transition={{ type: 'spring', stiffness: 70, damping: 18, delay: 0.1 }}
      />
    </svg>
  );
}

export default function HomeDashboard({
  settings,
  dashboard,
  activeCheckpoints,
  srsDueCount,
  onResumeCheckpoint,
  onDiscardCheckpoint,
  onLaunchLr,
  onLaunchSpeaking,
  onLaunchWriting,
  onLaunchTeng,
  onLaunchCompleteMini,
  onOpenReview,
  onOpenSettings,
}: Props) {
  const [quickMiniTestNum, setQuickMiniTestNum] = useState(1);
  const [quickMiniKind, setQuickMiniKind] = useState<
    'full_mini30' | 'mini25' | 'listening_mini' | 'reading_mini' | 'speaking_mini' | 'writing_mini' | 'teng'
  >('full_mini30');
  const targets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );
  const { rollingScores } = dashboard;

  const lrPct = rollingScores.lrTotal / targets.lrTarget;
  const swPct = rollingScores.swTotal / targets.swTarget;
  const bothReady =
    rollingScores.lrTotal >= targets.lrTarget && rollingScores.swTotal >= targets.swTarget;

  const isPlainHttpOnLan =
    typeof window !== 'undefined' &&
    window.location.protocol === 'http:' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF]">
            Politecnico di Milano • 4-Skills Prep
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">Summary</h1>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-xs font-semibold text-[#007AFF] hover:underline"
        >
          Target: {targets.shortLabel}
        </button>
      </div>

      {/* iPhone Safari HTTP -> HTTPS Notice */}
      {isPlainHttpOnLan && (
        <div className="ios-card p-4 border-[#FF9500]/40 bg-[#FF9500]/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <ShieldAlert className="w-5 h-5 text-[#FF9500] shrink-0" />
            <span>
              <strong>iPhone Microphone Tip:</strong> You are on plain HTTP over LAN. Run{' '}
              <code className="font-mono">npm run dev:https</code> and install the 1-tap Root CA in{' '}
              <button type="button" onClick={onOpenSettings} className="underline font-bold">
                Settings
              </button>{' '}
              to unlock Safari Speaking recording.
            </span>
          </div>
        </div>
      )}

      {/* CONTINUE IN-PROGRESS SESSIONS CARD (Synced via SQLite across iPhone & Desktop) */}
      {activeCheckpoints?.length > 0 && (
        <section className="ios-card p-5 border-[#007AFF]/30 bg-[#007AFF]/[0.05] space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF] flex items-center gap-1.5">
            <PlayCircle className="w-4 h-4" />
            <span>Continue Where You Left Off</span>
          </div>
          <div className="space-y-2">
            {activeCheckpoints.map((cp) => (
              <div
                key={cp.sessionKey}
                className="p-3.5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-sm">{cp.label}</div>
                  <div className="text-[11px] text-slate-500">
                    Auto-saved in SQLite • Ready to resume on any device
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onResumeCheckpoint(cp)}
                    className="ios-btn-primary text-xs px-4 py-2 min-h-[36px]"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => onDiscardCheckpoint(cp.sessionKey)}
                    className="p-2 rounded-lg text-slate-400 hover:text-[#FF3B30] transition"
                    title="Discard saved checkpoint"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* APPLE FITNESS STYLE POLIMI GOAL RINGS */}
      <section className="ios-card p-6">
        <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
          <FitnessRing outerPct={lrPct} innerPct={swPct} />

          <div className="flex-1 w-full space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">{targets.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {targets.effectiveNote}
                </p>
              </div>
              {bothReady && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#34C759]/15 text-[#34C759] text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" /> Polimi Ready
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {/* Outer Ring Stat */}
              <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#007AFF]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" />
                  <span>LISTENING &amp; READING</span>
                </div>
                <div className="text-2xl font-extrabold tabular-nums mt-1">
                  {rollingScores.lrTotal || '—'}{' '}
                  <span className="text-sm font-semibold text-slate-400">
                    / {targets.lrTarget} req
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                  L: {rollingScores.listening || 0}/495 • R: {rollingScores.reading || 0}/495
                </div>
              </div>

              {/* Inner Ring Stat */}
              <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#34C759]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
                  <span>SPEAKING &amp; WRITING</span>
                </div>
                <div className="text-2xl font-extrabold tabular-nums mt-1">
                  {rollingScores.swTotal || '—'}{' '}
                  <span className="text-sm font-semibold text-slate-400">
                    / {targets.swTarget} req
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                  S: {rollingScores.speaking || 0}/200 • W: {rollingScores.writing || 0}/200
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-SKILLS QUICK LAUNCH GRID */}
      <section className="grid sm:grid-cols-2 gap-4">
        <div className="ios-card p-5 sm:col-span-2 bg-gradient-to-r from-[#007AFF]/[0.06] to-transparent space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#007AFF] text-white flex items-center justify-center shrink-0 font-bold text-sm tabular-nums">
                {quickMiniKind === 'full_mini30'
                  ? '30m'
                  : quickMiniKind === 'writing_mini'
                  ? '25m'
                  : quickMiniKind === 'speaking_mini'
                  ? '8m'
                  : '15m'}
              </div>
              <div>
                <div className="font-bold text-[16px]">
                  Quick Mini-Test • Test {quickMiniTestNum} (
                  {quickMiniKind === 'full_mini30'
                    ? 'Full 4-Skills • L+R+S+W'
                    : quickMiniKind === 'mini25'
                    ? 'L&R Balanced • 25 Q'
                    : quickMiniKind === 'listening_mini'
                    ? 'Listening Focus • 25 Q'
                    : quickMiniKind === 'reading_mini'
                    ? 'Reading Focus • 25 Q'
                    : quickMiniKind === 'speaking_mini'
                    ? 'Speaking Express • 5 Tasks'
                    : quickMiniKind === 'writing_mini'
                    ? 'Writing Express • 3 Tasks'
                    : 'Polimi TENG • 30 Q'}
                  )
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Pick any category &amp; distinct edition (1–10) • Answer Key + Score Chart
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (quickMiniKind === 'full_mini30' && onLaunchCompleteMini) {
                  onLaunchCompleteMini(quickMiniTestNum);
                } else if (quickMiniKind === 'speaking_mini') {
                  onLaunchSpeaking(1, 'mini', quickMiniTestNum);
                } else if (quickMiniKind === 'writing_mini') {
                  onLaunchWriting(1, 'mini', quickMiniTestNum);
                } else if (quickMiniKind === 'teng') {
                  onLaunchTeng(quickMiniTestNum);
                } else {
                  onLaunchLr('mock', undefined, quickMiniTestNum, quickMiniKind === 'full_mini30' ? 'mini25' : quickMiniKind);
                }
              }}
              className="ios-btn-primary text-xs px-4 py-2"
            >
              Open Test {quickMiniTestNum} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'full_mini30', label: '4-Skills (30m)' },
                { id: 'mini25', label: 'L&R Balanced' },
                { id: 'listening_mini', label: 'Listening' },
                { id: 'reading_mini', label: 'Reading' },
                { id: 'speaking_mini', label: 'Speaking Mini' },
                { id: 'writing_mini', label: 'Writing Mini' },
                { id: 'teng', label: 'Polimi TENG' },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setQuickMiniKind(k.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  quickMiniKind === k.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 hover:bg-black/5'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQuickMiniTestNum(n)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums transition ${
                  quickMiniTestNum === n
                    ? 'bg-[#007AFF] text-white shadow-2xs'
                    : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 hover:bg-[#007AFF]/10'
                }`}
              >
                Test {n}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLaunchLr('drill', 1)}
          className="ios-card p-5 text-left hover:border-[#007AFF]/40 transition flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 text-[#007AFF] flex items-center justify-center shrink-0">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-[16px]">Listening &amp; Reading Drills</div>
              <div className="text-xs text-slate-500 mt-0.5">
                All 7 ETS Parts • Study Transcripts • Part 7 Split Reader
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onLaunchSpeaking(1)}
          className="ios-card p-5 text-left hover:border-[#FF2D55]/40 transition flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#FF2D55]/12 text-[#FF2D55] flex items-center justify-center shrink-0">
              <Mic className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-[16px]">Speaking Studio (Q1–Q11)</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Safari Waveform • Q10 2× Prompt • Multimodal Hydrogen Audit
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onLaunchWriting(1)}
          className="ios-card p-5 text-left hover:border-[#5856D6]/40 transition flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#5856D6]/12 text-[#5856D6] flex items-center justify-center shrink-0">
              <PenTool className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-[16px]">Writing Studio (Q1–Q8)</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Target-Word Validator • Locked Emails • 300w Essay Coach
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onLaunchTeng(1)}
          className="ios-card p-5 text-left hover:border-[#FF9500]/40 transition flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#FF9500]/15 text-[#FF9500] flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-[16px]">Polimi TENG 15-Min Sprint</div>
              <div className="text-xs text-slate-500 mt-0.5">
                30 MCQ Grammar &amp; Reading • Best: {rollingScores.bestTeng}/30 (Pass ≥ 24)
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      </section>

      {/* SRS Mistake Banner */}
      <section className="ios-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm sm:text-base">
              Italian L1 Mistake Notebook &amp; Spaced Repetition
            </div>
            <div className="text-xs text-slate-500">
              {srsDueCount > 0
                ? `${srsDueCount} mistake card(s) due for active recall right now`
                : 'Missed L&R items and Stage 3 Italian L1 traps collect here automatically'}
            </div>
          </div>
        </div>
        <button type="button" onClick={onOpenReview} className="ios-btn-secondary text-xs">
          Open Review ({srsDueCount} Due)
        </button>
      </section>
    </div>
  );
}
