import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home,
  Layers,
  Award,
  BookMarked,
  Sliders,
  Headphones,
  Mic,
  PenTool,
  Zap,
} from 'lucide-react';
import type { LRPart } from '../shared/types';
import { clientApi, type BootstrapResponse } from './utils/api';
import HomeDashboard from './components/home/HomeDashboard';
import LrSimulator from './components/lr/LrSimulator';
import SpeakingSimulator from './components/speaking/SpeakingSimulator';
import WritingSimulator from './components/writing/WritingSimulator';
import TengSprintSimulator from './components/teng/TengSprintSimulator';
import ReviewNotebook from './components/review/ReviewNotebook';
import SettingsView from './components/settings/SettingsView';

type TabId = 'home' | 'practice' | 'mock' | 'review' | 'settings';

type ActiveModule =
  | null
  | { kind: 'lr'; mode: 'drill' | 'mock'; part?: LRPart }
  | { kind: 'speaking'; mode: 'practice' | 'mock'; qNum?: number }
  | { kind: 'writing'; mode: 'practice' | 'mock'; qNum?: number }
  | { kind: 'teng' };

export default function App() {
  const [data, setData] = useState<BootstrapResponse | null>(null);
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
    const res = await clientApi.getBootstrap();
    setData(res);
  }, []);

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

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm font-semibold text-slate-500">Loading Polimi TOEIC Studio...</div>
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'practice', label: 'Practice', icon: Layers },
    { id: 'mock', label: 'Full Mock', icon: Award },
    {
      id: 'review',
      label: 'Review',
      icon: BookMarked,
      badge: data.srsSummary.dueCount || undefined,
    },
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
              key={activeModule ? activeModule.kind : tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            >
              {activeModule ? (
                activeModule.kind === 'lr' ? (
                  <LrSimulator
                    initialMode={activeModule.mode}
                    initialPart={activeModule.part}
                    hasApiKey={data.settings.hasApiKey}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : activeModule.kind === 'speaking' ? (
                  <SpeakingSimulator
                    mode={activeModule.mode}
                    initialQuestionNumber={activeModule.qNum}
                    settings={data.settings}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : activeModule.kind === 'writing' ? (
                  <WritingSimulator
                    mode={activeModule.mode}
                    initialQuestionNumber={activeModule.qNum}
                    settings={data.settings}
                    onBack={() => setActiveModule(null)}
                    onAttemptSaved={loadBootstrap}
                  />
                ) : (
                  <TengSprintSimulator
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
                        mode: (cp.routeMeta?.mode as 'drill' | 'mock') || 'drill',
                        part: cp.routeMeta?.part as LRPart | undefined,
                      });
                    } else if (cp.moduleKind === 'writing') {
                      setActiveModule({
                        kind: 'writing',
                        mode: (cp.routeMeta?.mode as 'practice' | 'mock') || 'practice',
                        qNum: (cp.routeMeta?.qNum as number) || 1,
                      });
                    } else if (cp.moduleKind === 'speaking') {
                      setActiveModule({
                        kind: 'speaking',
                        mode: (cp.routeMeta?.mode as 'practice' | 'mock') || 'practice',
                        qNum: (cp.routeMeta?.qNum as number) || 1,
                      });
                    } else {
                      setActiveModule({ kind: 'teng' });
                    }
                  }}
                  onDiscardCheckpoint={async (key) => {
                    await clientApi.deleteCheckpoint(key);
                    await loadBootstrap();
                  }}
                  onLaunchLr={(mode, part) => setActiveModule({ kind: 'lr', mode, part })}
                  onLaunchSpeaking={(qNum) =>
                    setActiveModule({ kind: 'speaking', mode: 'practice', qNum })
                  }
                  onLaunchWriting={(qNum) =>
                    setActiveModule({ kind: 'writing', mode: 'practice', qNum })
                  }
                  onLaunchTeng={() => setActiveModule({ kind: 'teng' })}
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
                <div className="space-y-5">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      Full Timed Exam Simulations
                    </h1>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Strict ETS exam timing, single-play Listening audio, locked Writing emails, and Gemini 4 Hydrogen medium-thinking audit.
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="ios-card p-6 space-y-4 flex flex-col justify-between">
                      <div>
                        <span className="px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-xs font-bold">
                          2 Hours • 200 Questions
                        </span>
                        <h2 className="font-bold text-xl mt-2">
                          TOEIC Listening &amp; Reading Mock
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                          45-min Listening (100 Q, single play) + 75-min Reading (100 Q, flag &amp; navigator), scored on the official non-linear 10–990 curve.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveModule({ kind: 'lr', mode: 'mock' })}
                        className="ios-btn-primary w-full"
                      >
                        Launch 2-Hour L&amp;R Simulation
                      </button>
                    </div>

                    <div className="ios-card p-6 space-y-4 flex flex-col justify-between">
                      <div>
                        <span className="px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#34C759] text-xs font-bold">
                          ~80 Minutes • 0–400 Combined
                        </span>
                        <h2 className="font-bold text-xl mt-2">
                          TOEIC Speaking &amp; Writing Mock
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                          Full 11-task Speaking exam (~20m) + 8-task Writing exam (60m) with Cross-Model Gemini 4 Hydrogen verification.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveModule({ kind: 'speaking', mode: 'mock', qNum: 1 })}
                          className="ios-btn-primary text-xs"
                        >
                          Speaking Mock (20m)
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveModule({ kind: 'writing', mode: 'mock', qNum: 1 })}
                          className="ios-btn-secondary text-xs"
                        >
                          Writing Mock (60m)
                        </button>
                      </div>
                    </div>

                    <div className="ios-card p-6 space-y-4 md:col-span-2 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span className="px-2.5 py-1 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-xs font-bold inline-flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5" /> Bonus Sprint • 15 Minutes
                        </span>
                        <h2 className="font-bold text-lg mt-1.5">
                          Polimi TENG Sprint (30 Questions • Pass ≥ 24/30)
                        </h2>
                        <p className="text-xs text-slate-500">
                          Fast grammar, academic vocabulary, and short-passage sprint to clear Politecnico di Milano English OFA.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveModule({ kind: 'teng' })}
                        className="ios-btn-primary bg-[#FF9500] hover:bg-[#E08600]"
                      >
                        Start 15-Min TENG Sprint
                      </button>
                    </div>
                  </div>
                </div>
              ) : tab === 'review' ? (
                <ReviewNotebook
                  radar={data.dashboard.radar}
                  onReviewed={loadBootstrap}
                />
              ) : (
                <SettingsView
                  settings={data.settings}
                  costTracker={data.dashboard.costTracker}
                  network={data.network}
                  onSettingsUpdated={(s) =>
                    setData((prev) => (prev ? { ...prev, settings: s } : prev))
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile iPhone Frosted Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 ios-glass border-t pb-safe">
        <div className="grid grid-cols-5 px-1 pt-1.5">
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
