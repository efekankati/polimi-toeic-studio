import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home,
  Layers,
  Award,
  BookMarked,
  Sliders,
  User,
  Headphones,
  Mic,
  PenTool,
  Zap,
  Lock,
} from 'lucide-react';
import type { LRPart } from '../shared/types';
import { clientApi, type BootstrapResponse } from './utils/api';
import HomeDashboard from './components/home/HomeDashboard';
import LrSimulator, { type LrLaunchConfig } from './components/lr/LrSimulator';
import SpeakingSimulator from './components/speaking/SpeakingSimulator';
import WritingSimulator from './components/writing/WritingSimulator';
import TengSprintSimulator from './components/teng/TengSprintSimulator';
import MockExamSuite from './components/mock/MockExamSuite';
import CompleteExamSimulator from './components/mock/CompleteExamSimulator';
import ReviewNotebook from './components/review/ReviewNotebook';
import SettingsView from './components/settings/SettingsView';
import ProfileView from './components/profile/ProfileView';

type TabId = 'home' | 'practice' | 'mock' | 'review' | 'profile' | 'settings';

type ActiveModule =
  | null
  | ({ kind: 'lr' } & LrLaunchConfig)
  | {
      kind: 'speaking';
      mode: 'practice' | 'mini' | 'mock';
      qNum?: number;
      testNumber?: number;
      skipBriefing?: boolean;
    }
  | {
      kind: 'writing';
      mode: 'practice' | 'mini' | 'mock';
      qNum?: number;
      testNumber?: number;
      skipBriefing?: boolean;
    }
  | { kind: 'teng'; testNumber?: number; skipBriefing?: boolean }
  | { kind: 'complete'; testNumber: number; variant?: 'full' | 'mini30'; skipBriefing?: boolean };

export default function App() {
  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [pinRequired, setPinRequired] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [bootError, setBootError] = useState('');
  const [tab, setTab] = useState<TabId>(() => {
    const saved = localStorage.getItem('polimi_last_tab') as TabId | null;
    return saved || 'home';
  });
  const [activeModule, setActiveModule] = useState<ActiveModule>(() => {
    try {
      const raw = localStorage.getItem('polimi_active_module');
      return raw ? (JSON.parse(raw) as ActiveModule) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('polimi_last_tab', tab);
  }, [tab]);

  useEffect(() => {
    if (activeModule) {
      localStorage.setItem('polimi_active_module', JSON.stringify(activeModule));
    } else {
      localStorage.removeItem('polimi_active_module');
    }
  }, [activeModule]);

  const loadBootstrap = useCallback(async () => {
    try {
      setBootError('');
      const res = await clientApi.getBootstrap();
      setPinRequired(false);
      // Fresh-start support: if server progress was reset, drop remembered tab / open test in this browser
      const epoch = String(res.progressResetEpoch || 0);
      const seen = localStorage.getItem('polimi_reset_epoch');
      if (seen !== epoch) {
        localStorage.removeItem('polimi_active_module');
        localStorage.removeItem('polimi_last_tab');
        setActiveModule(null);
        setTab('home');
        localStorage.setItem('polimi_reset_epoch', epoch);
      }
      setData(res);
    } catch (err: unknown) {
      const e = err as Error & { code?: string };
      if (e.code === 'PIN_REQUIRED') {
        setPinRequired(true);
      } else {
        setBootError(e.message || 'Could not connect to server.');
      }
    }
  }, []);

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || pinSubmitting) return;
    setPinSubmitting(true);
    setPinError('');
    try {
      await clientApi.unlockPin(pinInput.trim());
      setPinInput('');
      await loadBootstrap();
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Incorrect passcode.');
    } finally {
      setPinSubmitting(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Apply adaptive iOS Light / Dark / System theme class
  useEffect(() => {
    const pref = data?.settings.theme || 'system';
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = pref === 'dark' || (pref === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [data?.settings.theme]);

  if (pinRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <form
          onSubmit={handlePinUnlock}
          className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl p-7 space-y-5 text-center"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Polimi TOEIC Studio</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Enter your access passcode to unlock your study workspace.
            </p>
          </div>
          <input
            type="password"
            inputMode="text"
            autoFocus
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Passcode"
            className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-center text-lg tracking-widest text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {pinError && <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{pinError}</p>}
          <button
            type="submit"
            disabled={pinSubmitting || !pinInput.trim()}
            className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 transition"
          >
            {pinSubmitting ? 'Unlocking...' : 'Unlock'}
          </button>
        </form>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-sm font-semibold text-slate-500">
          {bootError || 'Loading Polimi TOEIC Studio...'}
        </div>
        {bootError && (
          <button
            onClick={() => loadBootstrap()}
            className="rounded-xl bg-indigo-600 text-white text-xs font-semibold px-4 py-2"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'practice', label: 'Practice', icon: Layers },
    { id: 'mock', label: 'Tests & Mocks', icon: Award },
    {
      id: 'review',
      label: 'Review',
      icon: BookMarked,
      badge: data.srsSummary.dueCount || undefined,
    },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Sliders },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop macOS / iPadOS Frosted Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 ios-glass border-r p-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <img src="/icons/apple-touch-icon.svg" alt="Icon" className="w-10 h-10 rounded-xl shadow-xs" />
            <div>
              <div className="font-bold text-sm tracking-tight">Polimi TOEIC</div>
              <div className="text-[11px] text-slate-500 font-medium">4-Skills Studio</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id && !activeModule;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(null);
                    setTab(item.id);
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold transition ${
                    active
                      ? 'bg-[#007AFF] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        active ? 'bg-white text-[#007AFF]' : 'bg-[#FF3B30] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs space-y-1 tabular-nums">
          <div className="font-semibold text-slate-700 dark:text-slate-200">30-Day API Spend</div>
          <div className="text-lg font-bold text-[#34C759]">
            ${data.dashboard.costTracker.runningMonthlyUsd.toFixed(4)}
          </div>
          <div className="text-[11px] text-slate-500">
            {data.settings.hasApiKey ? 'Multi-Agent Ready' : 'Starter Bank ($0 Mode)'}
          </div>
        </div>
      </aside>

      {/* Main Content View */}
      <main className="flex-1 lg:pl-64 pt-safe pb-tab-safe lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule ? JSON.stringify(activeModule) : tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            >
              {activeModule ? (
                activeModule.kind === 'lr' ? (
                  <LrSimulator
                    config={activeModule}
                    hasApiKey={data.settings.hasApiKey}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : activeModule.kind === 'speaking' ? (
                  <SpeakingSimulator
                    mode={activeModule.mode}
                    testNumber={activeModule.testNumber}
                    skipBriefing={activeModule.skipBriefing}
                    initialQuestionNumber={activeModule.qNum}
                    settings={data.settings}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : activeModule.kind === 'writing' ? (
                  <WritingSimulator
                    mode={activeModule.mode}
                    testNumber={activeModule.testNumber}
                    skipBriefing={activeModule.skipBriefing}
                    initialQuestionNumber={activeModule.qNum}
                    settings={data.settings}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : activeModule.kind === 'complete' ? (
                  <CompleteExamSimulator
                    testNumber={activeModule.testNumber}
                    variant={activeModule.variant}
                    skipBriefing={activeModule.skipBriefing}
                    settings={data.settings}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : (
                  <TengSprintSimulator
                    testNumber={activeModule.testNumber}
                    skipBriefing={activeModule.skipBriefing}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                )
              ) : tab === 'home' ? (
                <HomeDashboard
                  settings={data.settings}
                  dashboard={data.dashboard}
                  activeCheckpoints={data.activeCheckpoints || []}
                  srsDueCount={data.srsSummary.dueCount}
                  onResumeCheckpoint={(cp) => {
                    if (cp.moduleKind === 'lr') {
                      setActiveModule({
                        kind: 'lr',
                        mode: ((cp.routeMeta?.mode as 'drill' | 'mini' | 'mock') || 'drill'),
                        part: cp.routeMeta?.part as LRPart | undefined,
                        preset: cp.routeMeta?.preset as LrLaunchConfig['preset'],
                        customParts: cp.routeMeta?.customParts as number[] | undefined,
                        customCount: cp.routeMeta?.customCount as number | undefined,
                        durationMinutes: cp.routeMeta?.durationMinutes as number | undefined,
                        title: cp.routeMeta?.title as string | undefined,
                        testNumber: cp.routeMeta?.testNumber as number | undefined,
                        skipBriefing: true,
                      });
                    } else if (cp.moduleKind === 'writing') {
                      setActiveModule({
                        kind: 'writing',
                        mode: ((cp.routeMeta?.mode as 'practice' | 'mini' | 'mock') || 'practice'),
                        qNum: (cp.routeMeta?.qNum as number) || 1,
                        testNumber: cp.routeMeta?.testNumber as number | undefined,
                        skipBriefing: true,
                      });
                    } else if (cp.moduleKind === 'speaking') {
                      setActiveModule({
                        kind: 'speaking',
                        mode: ((cp.routeMeta?.mode as 'practice' | 'mini' | 'mock') || 'practice'),
                        qNum: (cp.routeMeta?.qNum as number) || 1,
                        testNumber: cp.routeMeta?.testNumber as number | undefined,
                        skipBriefing: true,
                      });
                    } else {
                      setActiveModule({
                        kind: 'teng',
                        testNumber: cp.routeMeta?.testNumber as number | undefined,
                        skipBriefing: true,
                      });
                    }
                  }}
                  onDiscardCheckpoint={async (key) => {
                    await clientApi.deleteCheckpoint(key);
                    await loadBootstrap();
                  }}
                  onLaunchLr={(mode, part, testNumber = 1, preset = 'mini25') =>
                    setActiveModule(
                      mode === 'mock'
                        ? {
                            kind: 'lr',
                            mode: 'mini',
                            preset,
                            testNumber,
                            durationMinutes: 15,
                            title: `${
                              preset === 'listening_mini'
                                ? 'Listening 15-Min Mini-Test'
                                : preset === 'reading_mini'
                                ? 'Reading 15-Min Mini-Test'
                                : '15-Min Quick Mini-Test'
                            } • Test ${testNumber} (25 Q)`,
                          }
                        : { kind: 'lr', mode, part, testNumber }
                    )
                  }
                  onLaunchSpeaking={(qNum, mode = 'practice', testNumber = 1) =>
                    setActiveModule({ kind: 'speaking', mode, qNum, testNumber })
                  }
                  onLaunchWriting={(qNum, mode = 'practice', testNumber = 1) =>
                    setActiveModule({ kind: 'writing', mode, qNum, testNumber })
                  }
                  onLaunchTeng={(testNumber = 1) =>
                    setActiveModule({ kind: 'teng', testNumber })
                  }
                  onLaunchCompleteMini={(testNumber = 1) =>
                    setActiveModule({ kind: 'complete', testNumber, variant: 'mini30' })
                  }
                  onOpenReview={() => setTab('review')}
                  onOpenSettings={() => setTab('settings')}
                />
              ) : tab === 'practice' ? (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      Targeted Part Practice
                    </h1>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Drill any of the 7 Listening &amp; Reading parts, 11 Speaking tasks, or 8 Writing tasks.
                    </p>
                  </div>

                  {/* Listening & Reading Parts 1-7 */}
                  <section className="ios-card p-5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-[16px]">
                      <Headphones className="w-5 h-5 text-[#007AFF]" />
                      <span>Listening &amp; Reading (Parts 1–7)</span>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(
                        [
                          { p: 1, name: 'Part 1 • Photographs', desc: 'Workplace image statements' },
                          { p: 2, name: 'Part 2 • Question-Response', desc: '3 choices • Indirect traps' },
                          { p: 3, name: 'Part 3 • Conversations', desc: 'Multi-speaker + Graphics' },
                          { p: 4, name: 'Part 4 • Talks', desc: 'Announcements + Schedules' },
                          { p: 5, name: 'Part 5 • Incomplete Sentences', desc: 'Fast grammar & L1 calques' },
                          { p: 6, name: 'Part 6 • Text Completion', desc: '4 blanks + Sentence insert' },
                          { p: 7, name: 'Part 7 • Reading Comp.', desc: 'Single & Double Passages' },
                        ] as Array<{ p: LRPart; name: string; desc: string }>
                      ).map((item) => (
                        <button
                          key={item.p}
                          type="button"
                          onClick={() => setActiveModule({ kind: 'lr', mode: 'drill', part: item.p })}
                          className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#007AFF]/10 text-left transition"
                        >
                          <div className="font-bold text-sm">{item.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Speaking Q1-Q11 */}
                  <section className="ios-card p-5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-[16px]">
                      <Mic className="w-5 h-5 text-[#FF2D55]" />
                      <span>Speaking Tasks (Q1–Q11)</span>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {[
                        { q: 1, name: 'Q1–Q2 • Read a Text Aloud', desc: '45s prep / 45s speak (0–3)' },
                        { q: 3, name: 'Q3–Q4 • Describe a Picture', desc: '45s prep / 30s speak (0–3)' },
                        { q: 5, name: 'Q5–Q7 • Respond to Questions', desc: '3s prep / 15–30s speak' },
                        { q: 8, name: 'Q8–Q9 • Schedule Info', desc: '45s read + 15s speak' },
                        { q: 10, name: 'Q10 • Schedule Summary (2×)', desc: 'Prompt played twice • 30s' },
                        { q: 11, name: 'Q11 • Express an Opinion', desc: '45s prep / 60s (0–5 High Wt)' },
                      ].map((item) => (
                        <button
                          key={item.q}
                          type="button"
                          onClick={() =>
                            setActiveModule({ kind: 'speaking', mode: 'practice', qNum: item.q })
                          }
                          className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#FF2D55]/10 text-left transition"
                        >
                          <div className="font-bold text-sm">{item.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Writing Q1-Q8 */}
                  <section className="ios-card p-5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-[16px]">
                      <PenTool className="w-5 h-5 text-[#5856D6]" />
                      <span>Writing Tasks (Q1–Q8)</span>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {[
                        { q: 1, name: 'Q1–Q5 • Picture Sentences', desc: '8m shared • 2 target words' },
                        { q: 6, name: 'Q6–Q7 • Email Requests', desc: '10m each • 3 directives' },
                        { q: 8, name: 'Q8 • Opinion Essay', desc: '30m • ≥300 words (0–5)' },
                      ].map((item) => (
                        <button
                          key={item.q}
                          type="button"
                          onClick={() =>
                            setActiveModule({ kind: 'writing', mode: 'practice', qNum: item.q })
                          }
                          className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#5856D6]/10 text-left transition"
                        >
                          <div className="font-bold text-sm">{item.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              ) : tab === 'mock' ? (
                <MockExamSuite
                  testSummaries={data.testSummaries || {}}
                  onLaunchComplete={(testNumber, variant = 'full') =>
                    setActiveModule({ kind: 'complete', testNumber, variant })
                  }
                  onLaunchLr={(config) => setActiveModule({ kind: 'lr', ...config })}
                  onLaunchSpeaking={(mode, testNumber) =>
                    setActiveModule({ kind: 'speaking', mode, testNumber, qNum: 1 })
                  }
                  onLaunchWriting={(mode, testNumber) =>
                    setActiveModule({ kind: 'writing', mode, testNumber, qNum: 1 })
                  }
                  onLaunchTeng={(testNumber) =>
                    setActiveModule({ kind: 'teng', testNumber })
                  }
                />
              ) : tab === 'review' ? (
                <ReviewNotebook
                  radar={data.dashboard.radar}
                  onReviewed={loadBootstrap}
                />
              ) : tab === 'profile' ? (
                <ProfileView
                  settings={data.settings}
                  dashboard={data.dashboard}
                  srsDueCount={data.srsSummary.dueCount}
                  testSummaries={data.testSummaries || {}}
                  onSettingsUpdated={(s) =>
                    setData((prev) => (prev ? { ...prev, settings: s } : prev))
                  }
                  onOpenSettings={() => setTab('settings')}
                  onLaunchRoadmapAction={(action) => {
                    if (action.kind === 'lr_mini') {
                      setActiveModule({
                        kind: 'lr',
                        mode: 'mini',
                        preset: 'mini25',
                        testNumber: action.testNumber,
                        durationMinutes: 15,
                        title: `L&R 15-Min Mini-Test • Test ${action.testNumber}`,
                      });
                    } else if (action.kind === 'lr_listening') {
                      setActiveModule({
                        kind: 'lr',
                        mode: 'mini',
                        preset: 'listening_mini',
                        testNumber: action.testNumber,
                        durationMinutes: 15,
                        title: `Listening Focus • Test ${action.testNumber}`,
                      });
                    } else if (action.kind === 'lr_reading') {
                      setActiveModule({
                        kind: 'lr',
                        mode: 'mini',
                        preset: 'reading_mini',
                        testNumber: action.testNumber,
                        durationMinutes: 15,
                        title: `Reading Focus • Test ${action.testNumber}`,
                      });
                    } else if (action.kind === 'lr_mock') {
                      setActiveModule({
                        kind: 'lr',
                        mode: 'mock',
                        preset: 'full200',
                        testNumber: action.testNumber,
                        durationMinutes: 120,
                        title: `Full TOEIC L&R Exam • Test ${action.testNumber}`,
                      });
                    } else if (action.kind === 'speaking_mini') {
                      setActiveModule({
                        kind: 'speaking',
                        mode: 'mini',
                        testNumber: action.testNumber,
                        qNum: 1,
                      });
                    } else if (action.kind === 'writing_mini') {
                      setActiveModule({
                        kind: 'writing',
                        mode: 'mini',
                        testNumber: action.testNumber,
                        qNum: 1,
                      });
                    } else if (action.kind === 'teng') {
                      setActiveModule({ kind: 'teng', testNumber: action.testNumber });
                    } else if (action.kind === 'complete') {
                      setActiveModule({ kind: 'complete', testNumber: action.testNumber });
                    } else if (action.kind === 'review') {
                      setTab('review');
                    }
                  }}
                />
              ) : (
                <SettingsView
                  settings={data.settings}
                  costTracker={data.dashboard.costTracker}
                  network={data.network}
                  onSettingsUpdated={(s) =>
                    setData((prev) => (prev ? { ...prev, settings: s } : prev))
                  }
                  onResetAllProgress={loadBootstrap}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile iPhone Frosted Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 ios-glass border-t pb-safe">
        <div className="grid grid-cols-6 px-1 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !activeModule;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveModule(null);
                  setTab(item.id);
                }}
                className={`relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition ${
                  active ? 'text-[#007AFF]' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{item.label}</span>
                {item.badge ? (
                  <span className="absolute top-0.5 right-3 px-1.5 py-0.2 rounded-full bg-[#FF3B30] text-white text-[9px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
