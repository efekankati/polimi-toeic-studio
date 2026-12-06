import React from 'react';
import {
  Clock,
  HelpCircle,
  Award,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Play,
  RotateCcw,
  Sparkles,
  BookOpen,
  Calendar,
} from 'lucide-react';
import type { TestAttemptSummary } from '../../utils/api';

export interface TestBriefingProps {
  title: string;
  categoryLabel: string;
  testNumber: number;
  partKey: string;
  durationMinutes: number;
  questionCount: number;
  benchmarkTarget?: {
    label: string;
    scoreRequirement: string;
  };
  partsOverview?: Array<{
    name: string;
    detail: string;
  }>;
  instructions?: string[];
  summary?: TestAttemptSummary | null;
  activeCheckpoint?: {
    label: string;
    updatedAt: string;
  } | null;
  onStart: () => void;
  onResumeCheckpoint?: () => void;
  onBack: () => void;
}

export default function TestBriefingCard({
  title,
  categoryLabel,
  testNumber,
  durationMinutes,
  questionCount,
  benchmarkTarget,
  partsOverview = [],
  instructions = [],
  summary,
  activeCheckpoint,
  onStart,
  onResumeCheckpoint,
  onBack,
}: TestBriefingProps) {
  const isCompleted = Boolean(summary && summary.attemptsCount > 0);
  const isPassed = Boolean(summary?.passed);

  function formatTime(min: number) {
    if (min >= 60) {
      const h = Math.floor(min / 60);
      const m = min % 60;
      return m > 0 ? `${h}h ${m}m` : `${h} Hours`;
    }
    return `${min} Minutes`;
  }

  function formatDate(isoStr?: string) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-in pb-10">
      {/* Top Nav / Back Action */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="ios-btn-secondary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Tests</span>
        </button>

        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#007AFF]/12 text-[#007AFF]">
          Test {testNumber} of 10
        </span>
      </div>

      {/* Main Briefing Card */}
      <div className="ios-card p-6 sm:p-8 space-y-6">
        {/* Title Header */}
        <div className="space-y-1.5 border-b border-black/5 dark:border-white/10 pb-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {categoryLabel}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Review the test structure, time limit, and scoring benchmark before starting. The timer will not begin until you tap <strong>Start Test</strong>.
          </p>
        </div>

        {/* Previous Attempt Summary Banner */}
        {isCompleted ? (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
              isPassed
                ? 'bg-[#34C759]/[0.08] border-[#34C759]/25 text-emerald-950 dark:text-emerald-200'
                : 'bg-[#007AFF]/[0.08] border-[#007AFF]/25 text-blue-950 dark:text-blue-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isPassed
                    ? 'bg-[#34C759] text-white shadow-xs'
                    : 'bg-[#007AFF] text-white shadow-xs'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider opacity-75">
                  Previous Attempt Summary
                </div>
                <div className="text-base font-bold tabular-nums">
                  Best Score: {summary?.bestScore} / {summary?.maxScore}{' '}
                  {isPassed && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#34C759]/20 font-bold ml-1.5 text-[#34C759]">
                      Polimi Target Met
                    </span>
                  )}
                </div>
                {(summary?.listeningScaled != null ||
                  summary?.readingScaled != null ||
                  summary?.speakingScore != null ||
                  summary?.writingScore != null ||
                  summary?.tengScore != null) && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5 text-[11px] font-bold tabular-nums">
                    {summary?.listeningScaled != null && (
                      <span className="px-2 py-0.5 rounded-md bg-white/75 dark:bg-black/25">
                        Listening: {summary.listeningScaled}/495
                      </span>
                    )}
                    {summary?.readingScaled != null && (
                      <span className="px-2 py-0.5 rounded-md bg-white/75 dark:bg-black/25">
                        Reading: {summary.readingScaled}/495
                      </span>
                    )}
                    {summary?.speakingScore != null && (
                      <span className="px-2 py-0.5 rounded-md bg-white/75 dark:bg-black/25">
                        Speaking: {summary.speakingScore}/200
                      </span>
                    )}
                    {summary?.writingScore != null && (
                      <span className="px-2 py-0.5 rounded-md bg-white/75 dark:bg-black/25">
                        Writing: {summary.writingScore}/200
                      </span>
                    )}
                    {summary?.tengScore != null && summary.tengScore > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-white/75 dark:bg-black/25">
                        TENG: {summary.tengScore}/30
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="text-right self-end sm:self-center text-xs opacity-75">
              <div>Taken {summary?.attemptsCount} time{summary && summary.attemptsCount > 1 ? 's' : ''}</div>
              {summary?.lastTakenAt && (
                <div className="tabular-nums">Last: {formatDate(summary.lastTakenAt)}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-[#767680]/[0.08] dark:bg-[#2C2C2E]/50 flex items-center gap-3 text-xs text-slate-500">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>You have not taken this specific test edition yet.</span>
          </div>
        )}

        {/* In-Progress Checkpoint Notification */}
        {activeCheckpoint && (
          <div className="p-4 rounded-2xl bg-[#FF9500]/[0.1] border border-[#FF9500]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#FF9500] shrink-0" />
              <div>
                <strong className="text-[#FF9500]">In-Progress Session Saved:</strong>{' '}
                <span>{activeCheckpoint.label}</span>
              </div>
            </div>
            {onResumeCheckpoint && (
              <button
                type="button"
                onClick={onResumeCheckpoint}
                className="ios-btn-primary bg-[#FF9500] hover:bg-[#E08600] text-xs px-3.5 py-1.5"
              >
                Resume Saved Session
              </button>
            )}
          </div>
        )}

        {/* 4 Clean Inset Specification Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/60 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Questions
            </div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-slate-900 dark:text-white">
              {questionCount}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/60 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Time Allowed
            </div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-slate-900 dark:text-white">
              {formatTime(durationMinutes)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/60 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Benchmark
            </div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#007AFF]">
              {benchmarkTarget?.scoreRequirement || 'Official ETS'}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/60 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Answer Key
            </div>
            <div className="text-lg font-bold tabular-nums mt-0.5 text-[#34C759]">
              Included
            </div>
          </div>
        </div>

        {/* Test Parts Overview (if multi-part) */}
        {partsOverview.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sections &amp; Parts Breakdown
            </div>
            <div className="divide-y divide-black/5 dark:divide-white/10 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 overflow-hidden text-xs">
              {partsOverview.map((part) => (
                <div
                  key={part.name}
                  className="p-3 flex items-center justify-between gap-3"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {part.name}
                  </span>
                  <span className="text-slate-500 tabular-nums">{part.detail}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Test Rules & Guidelines */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Important Exam Instructions
          </div>
          <div className="p-4 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]/40 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
              <span>
                <strong>Countdown Timer:</strong> The timer begins strictly when you tap <em>Start Test</em>.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0 mt-0.5" />
              <span>
                <strong>Auto-Save:</strong> All answers and progress are auto-saved to SQLite continuously. You can exit and resume anytime.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <BookOpen className="w-4 h-4 text-[#5856D6] shrink-0 mt-0.5" />
              <span>
                <strong>Explanations &amp; Review:</strong> Complete Answer Key with Italian pedagogical rationales is revealed upon submission.
              </span>
            </div>
            {instructions.map((ins, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>{ins}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Big Apple Action Buttons */}
        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={onStart}
            className="ios-btn-primary w-full py-4 text-base font-bold shadow-sm flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>
              {isCompleted ? 'Retake Test' : 'Start Test'} ({formatTime(durationMinutes)})
            </span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="ios-btn-secondary w-full py-2.5 text-xs text-slate-500"
          >
            Return to Test Selection
          </button>
        </div>
      </div>
    </div>
  );
}
