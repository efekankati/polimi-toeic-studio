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
import LrSimulator, { type LrLaunchConfig } from './components/lr/LrSimulator';
import SpeakingSimulator from './components/speaking/SpeakingSimulator';
import WritingSimulator from './components/writing/WritingSimulator';
import TengSprintSimulator from './components/teng/TengSprintSimulator';
import ReviewNotebook from './components/review/ReviewNotebook';
import SettingsView from './components/settings/SettingsView';

type TabId = 'home' | 'practice' | 'mock' | 'review' | 'settings';

type ActiveModule =
  | null
  | ({ kind: 'lr' } & LrLaunchConfig)
  | { kind: 'speaking'; mode: 'practice' | 'mini' | 'mock'; qNum?: number }
  | { kind: 'writing'; mode: 'practice' | 'mini' | 'mock'; qNum?: number }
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

  const [customParts, setCustomParts] = useState<number[]>([2, 5, 7]);
  const [customCount, setCustomCount] = useState<number>(20);
  const [customMinutes, setCustomMinutes] = useState<number>(20);
  const [customInstantStudy, setCustomInstantStudy] = useState<boolean>(false);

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
    { id: 'mock', label: 'Tests & Mocks', icon: Award },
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
                    config={activeModule}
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
                        mode: ((cp.routeMeta?.mode as 'drill' | 'mini' | 'mock') || 'drill'),
                        part: cp.routeMeta?.part as LRPart | undefined,
                        preset: cp.routeMeta?.preset as LrLaunchConfig['preset'],
                        customParts: cp.routeMeta?.customParts as number[] | undefined,
                        customCount: cp.routeMeta?.customCount as number | undefined,
                        durationMinutes: cp.routeMeta?.durationMinutes as number | undefined,
                        title: cp.routeMeta?.title as string | undefined,
                      });
                    } else if (cp.moduleKind === 'writing') {
                      setActiveModule({
                        kind: 'writing',
                        mode: ((cp.routeMeta?.mode as 'practice' | 'mini' | 'mock') || 'practice'),
                        qNum: (cp.routeMeta?.qNum as number) || 1,
                      });
                    } else if (cp.moduleKind === 'speaking') {
                      setActiveModule({
                        kind: 'speaking',
                        mode: ((cp.routeMeta?.mode as 'practice' | 'mini' | 'mock') || 'practice'),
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
                  onLaunchLr={(mode, part) =>
                    setActiveModule(
                      mode === 'mock'
                        ? { kind: 'lr', mode: 'mini', preset: 'mini25', durationMinutes: 15, title: '15-Min Quick Mini-Test (25 Q)' }
                        : { kind: 'lr', mode, part }
                    )
                  }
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
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      Mini-Tests &amp; Full Exam Simulations
                    </h1>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Choose a 15–30 min Mini-Test, build a custom multi-part test, or sit a full timed ETS exam with complete Answer Keys.
                    </p>
                  </div>

                  {/* 1. QUICK MINI-TESTS (15-30 MIN) */}
                  <section className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                      Express Mini-Tests (15–30 Minutes)
                    </h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-xs font-bold">
                            15 Min • 25 Questions
                          </span>
                          <h3 className="font-bold text-base mt-2">Quick 7-Part L&amp;R Mini-Test</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            Proportional slice across Parts 1–7 with scaled 10–990 estimate &amp; full Answer Key.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModule({
                              kind: 'lr',
                              mode: 'mini',
                              preset: 'mini25',
                              durationMinutes: 15,
                              title: '15-Min Quick L&R Mini-Test (25 Q)',
                              startInStudyMode: false,
                            })
                          }
                          className="ios-btn-primary text-xs w-full"
                        >
                          Start 15-Min Mini-Test
                        </button>
                      </div>

                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#5856D6]/15 text-[#5856D6] text-xs font-bold">
                            30 Min • 50 Questions
                          </span>
                          <h3 className="font-bold text-base mt-2">Diagnostic Half-Mini L&amp;R</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            26 Listening + 24 Reading items for an accurate mid-week Polimi readiness check.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModule({
                              kind: 'lr',
                              mode: 'mini',
                              preset: 'mini50',
                              durationMinutes: 30,
                              title: '30-Min Diagnostic L&R Mini-Test (50 Q)',
                              startInStudyMode: false,
                            })
                          }
                          className="ios-btn-primary bg-[#5856D6] hover:bg-[#4846B8] text-xs w-full"
                        >
                          Start 30-Min Diagnostic
                        </button>
                      </div>

                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#34C759]/15 text-[#34C759] text-xs font-bold">
                            Section Mini-Tests
                          </span>
                          <h3 className="font-bold text-base mt-2">Listening-Only or Reading-Only</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            25-question focused section sprint with 5–495 scaled section score &amp; Answer Key.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModule({
                                kind: 'lr',
                                mode: 'mini',
                                preset: 'listening_mini',
                                durationMinutes: 20,
                                title: 'Listening Mini-Test (25 Q)',
                                startInStudyMode: false,
                              })
                            }
                            className="ios-btn-secondary text-xs"
                          >
                            Listening (20m)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModule({
                                kind: 'lr',
                                mode: 'mini',
                                preset: 'reading_mini',
                                durationMinutes: 25,
                                title: 'Reading Mini-Test (25 Q)',
                                startInStudyMode: false,
                              })
                            }
                            className="ios-btn-secondary text-xs"
                          >
                            Reading (25m)
                          </button>
                        </div>
                      </div>

                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FF2D55]/12 text-[#FF2D55] text-xs font-bold">
                            ~8 Min • 5 Core Tasks
                          </span>
                          <h3 className="font-bold text-base mt-2">Speaking Express Mini-Test</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            Covers Q1 Read Aloud, Q3 Picture, Q6 Q&amp;A, Q9 Schedule, and Q11 Opinion (0–200).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveModule({ kind: 'speaking', mode: 'mini', qNum: 1 })}
                          className="ios-btn-secondary text-xs w-full text-[#FF2D55]"
                        >
                          Start Speaking Mini-Test
                        </button>
                      </div>

                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#AF52DE]/15 text-[#AF52DE] text-xs font-bold">
                            25 Min • 3 Core Tasks
                          </span>
                          <h3 className="font-bold text-base mt-2">Writing Express Mini-Test</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            1 Picture Sentence (Q1) + 1 Email Response (Q6) + 1 Opinion Essay (Q8).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveModule({ kind: 'writing', mode: 'mini', qNum: 1 })}
                          className="ios-btn-secondary text-xs w-full text-[#AF52DE]"
                        >
                          Start Writing Mini-Test
                        </button>
                      </div>

                      <div className="ios-card p-5 flex flex-col justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FF9500]/15 text-[#FF9500] text-xs font-bold inline-flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5" /> 15 Min • 30 Q
                          </span>
                          <h3 className="font-bold text-base mt-2">Polimi TENG Sprint</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            30 grammar, vocabulary &amp; reading questions (Pass ≥ 24/30) with full Answer Key.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveModule({ kind: 'teng' })}
                          className="ios-btn-primary bg-[#FF9500] hover:bg-[#E08600] text-xs w-full"
                        >
                          Start TENG Sprint
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* 2. CUSTOM MINI-TEST BUILDER */}
                  <section className="ios-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-base">Custom L&amp;R Mini-Test Builder</h2>
                        <p className="text-xs text-slate-500">
                          Combine your weakest parts, pick length &amp; timer, and choose instant vs. post-test Answer Key.
                        </p>
                      </div>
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
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                              sel
                                ? 'bg-[#007AFF] text-white border-[#007AFF]'
                                : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] border-transparent text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            Part {p}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="text-xs font-semibold text-slate-500 block mb-1">
                          Total Questions
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                          {[15, 25, 40].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setCustomCount(cnt)}
                              className={`py-1.5 rounded-lg text-xs font-bold tabular-nums ${
                                customCount === cnt
                                  ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                                  : 'text-slate-500'
                              }`}
                            >
                              {cnt} Q
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-500 block mb-1">
                          Time Limit
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                          {[15, 25, 45].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setCustomMinutes(mins)}
                              className={`py-1.5 rounded-lg text-xs font-bold tabular-nums ${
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

                      <div>
                        <label className="text-xs font-semibold text-slate-500 block mb-1">
                          Answer Key Timing
                        </label>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                          <button
                            type="button"
                            onClick={() => setCustomInstantStudy(false)}
                            className={`py-1.5 rounded-lg text-xs font-bold ${
                              !customInstantStudy
                                ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                                : 'text-slate-500'
                            }`}
                          >
                            After Submit
                          </button>
                          <button
                            type="button"
                            onClick={() => setCustomInstantStudy(true)}
                            className={`py-1.5 rounded-lg text-xs font-bold ${
                              customInstantStudy
                                ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs'
                                : 'text-slate-500'
                            }`}
                          >
                            Instant Key
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveModule({
                          kind: 'lr',
                          mode: 'mini',
                          customParts,
                          customCount,
                          durationMinutes: customMinutes,
                          startInStudyMode: customInstantStudy,
                          title: `Custom Mini-Test (Parts ${customParts.join(', ')} • ${customCount} Q)`,
                        })
                      }
                      className="ios-btn-primary text-sm w-full sm:w-auto"
                    >
                      Launch Custom Mini-Test
                    </button>
                  </section>

                  {/* 3. FULL OFFICIAL EXAM SIMULATIONS */}
                  <section className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                      Full-Length Official ETS Exam Simulations
                    </h2>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="ios-card p-6 space-y-4 flex flex-col justify-between">
                        <div>
                          <span className="px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] text-xs font-bold">
                            2 Hours • 200 Questions
                          </span>
                          <h3 className="font-bold text-xl mt-2">
                            Full TOEIC Listening &amp; Reading Exam
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-500 mt-1">
                            45-min Listening (100 Q, single play) + 75-min Reading (100 Q), non-linear 10–990 score + Complete 200-Item Answer Key.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveModule({
                              kind: 'lr',
                              mode: 'mock',
                              preset: 'full200',
                              durationMinutes: 120,
                            })
                          }
                          className="ios-btn-primary w-full"
                        >
                          Launch Full 2-Hour L&amp;R Exam
                        </button>
                      </div>

                      <div className="ios-card p-6 space-y-4 flex flex-col justify-between">
                        <div>
                          <span className="px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#34C759] text-xs font-bold">
                            ~80 Minutes • 0–400 Combined
                          </span>
                          <h3 className="font-bold text-xl mt-2">
                            Full TOEIC Speaking &amp; Writing Exam
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-500 mt-1">
                            Complete 11-task Speaking exam (~20m) + 8-task Writing exam (60m) with Gemini 4 Hydrogen cross-model verification.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModule({ kind: 'speaking', mode: 'mock', qNum: 1 })
                            }
                            className="ios-btn-primary text-xs"
                          >
                            Full Speaking (11 Q)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveModule({ kind: 'writing', mode: 'mock', qNum: 1 })
                            }
                            className="ios-btn-secondary text-xs"
                          >
                            Full Writing (8 Q)
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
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
