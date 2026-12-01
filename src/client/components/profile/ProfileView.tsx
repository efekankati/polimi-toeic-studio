import React, { useState } from 'react';
import {
  User,
  Map,
  Calendar,
  Award,
  Flame,
  Sliders,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { AppSettings } from '../../../shared/types';
import { resolvePolimiTargets } from '../../../shared/polimiPresets';
import { clientApi, type BootstrapResponse } from '../../utils/api';
import RoadmapPath, { type RoadmapAction } from './RoadmapPath';

interface Props {
  settings: AppSettings;
  dashboard: BootstrapResponse['dashboard'];
  srsDueCount: number;
  testSummaries: NonNullable<BootstrapResponse['testSummaries']>;
  onSettingsUpdated: (s: AppSettings) => void;
  onLaunchRoadmapAction: (action: RoadmapAction) => void;
  onOpenSettings: () => void;
}

export default function ProfileView({
  settings,
  dashboard,
  srsDueCount,
  testSummaries,
  onSettingsUpdated,
  onLaunchRoadmapAction,
  onOpenSettings,
}: Props) {
  const [showRoadmap, setShowRoadmap] = useState(true);
  const [savingDeadline, setSavingDeadline] = useState(false);

  const deadlineStr = settings.examDeadline || '2026-12-11';
  const deadlineDate = new Date(`${deadlineStr}T23:59:59`);
  const today = new Date();
  const daysLeft = Math.max(
    0,
    Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  );
  const formattedDeadline = deadlineDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const targets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );
  const { rollingScores } = dashboard;

  async function handleDeadlineChange(nextDate: string) {
    if (!nextDate) return;
    setSavingDeadline(true);
    try {
      const res = await clientApi.updateSettings({ examDeadline: nextDate });
      onSettingsUpdated(res.settings);
    } finally {
      setSavingDeadline(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Profile Header Card */}
      <section className="ios-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white flex items-center justify-center shadow-md shrink-0">
              <User className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#007AFF]">
                Politecnico di Milano Candidate
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">Student Profile</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-[#34C759]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {targets.name}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Flame className="w-3.5 h-3.5 text-[#FF9500]" /> {rollingScores.totalAttempts} Logged Attempts
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRoadmap((v) => !v)}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition border-b-2 ${
                showRoadmap
                  ? 'bg-[#58CC02] text-white border-[#46A302] shadow-sm'
                  : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-200 border-black/10'
              }`}
            >
              <Map className="w-4 h-4" />
              <span>{showRoadmap ? 'Roadmap Active' : 'Open Roadmap'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="ios-btn-secondary px-3.5 py-2.5 min-h-[38px] text-xs"
            >
              <Sliders className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {/* Exam Deadline & Score Snapshot Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#FF9500]/10 border border-[#FF9500]/25 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#FF9500]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> EXAM DEADLINE
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" /> {daysLeft}d left
              </span>
            </div>
            <div className="font-extrabold text-sm">{formattedDeadline}</div>
            <div className="flex items-center gap-2 pt-0.5">
              <input
                type="date"
                value={deadlineStr}
                disabled={savingDeadline}
                onChange={(e) => handleDeadlineChange(e.target.value)}
                className="text-[11px] px-2 py-1 rounded-lg bg-white/80 dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 font-semibold"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-[#007AFF]">L&amp;R ROLLING</div>
            <div className="text-2xl font-black tabular-nums mt-0.5">
              {rollingScores.lrTotal || '—'}{' '}
              <span className="text-xs font-semibold text-slate-400">/ {targets.lrTarget}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              L: {rollingScores.listening} • R: {rollingScores.reading}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-[#34C759]">SPEAKING &amp; WRITING</div>
            <div className="text-2xl font-black tabular-nums mt-0.5">
              {rollingScores.swTotal || '—'}{' '}
              <span className="text-xs font-semibold text-slate-400">/ {targets.swTarget}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              S: {rollingScores.speaking} • W: {rollingScores.writing}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-bold text-[#FF9500] flex items-center gap-1">
              <Award className="w-3.5 h-3.5" /> POLIMI TENG
            </div>
            <div className="text-2xl font-black tabular-nums mt-0.5">
              {rollingScores.bestTeng || '—'}{' '}
              <span className="text-xs font-semibold text-slate-400">/ 30</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {rollingScores.bestTeng >= 24 ? 'OFA Exemption Passed' : 'Need ≥ 24/30'}
            </div>
          </div>
        </div>
      </section>

      {/* Graphical Duolingo-Style Roadmap Section */}
      {showRoadmap && (
        <section id="profile-roadmap-section" className="space-y-3">
          <RoadmapPath
            settings={settings}
            dashboard={dashboard}
            srsDueCount={srsDueCount}
            testSummaries={testSummaries}
            onLaunchAction={onLaunchRoadmapAction}
          />
        </section>
      )}
    </div>
  );
}
