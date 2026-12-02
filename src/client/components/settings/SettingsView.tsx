import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Cpu,
  Coins,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  Loader2,
  Sparkles,
  Download,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import type { AppSettings, ThinkingLevelSetting, PolimiPresetId } from '../../../shared/types';
import { clientApi, type BootstrapResponse } from '../../utils/api';

const THINKING_LEVELS: ThinkingLevelSetting[] = ['minimal', 'low', 'medium', 'high'];

interface Props {
  settings: AppSettings;
  costTracker: BootstrapResponse['dashboard']['costTracker'];
  network: BootstrapResponse['network'];
  onSettingsUpdated: (s: AppSettings) => void;
  onResetAllProgress?: () => void;
}

export default function SettingsView({
  settings,
  costTracker,
  network,
  onSettingsUpdated,
  onResetAllProgress,
}: Props) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [testingKey, setTestingKey] = useState(false);
  const [keyMsg, setKeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(settings);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  async function handleResetProgress() {
    if (!window.confirm('Reset all progress to Level 0? This will wipe all test attempts, saved checkpoints, and SRS cards, starting you with a completely fresh slate.')) {
      return;
    }
    setResetting(true);
    setResetMsg('');
    try {
      await clientApi.resetProgress();
      localStorage.removeItem('polimi_active_module');
      setResetMsg('All student progress has been reset to Level 0. Fresh start ready!');
      if (onResetAllProgress) {
        onResetAllProgress();
      }
    } catch (err: unknown) {
      setResetMsg(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setResetting(false);
    }
  }

  async function handleSavePatch(patch: Partial<AppSettings>) {
    const merged = { ...form, ...patch };
    setForm(merged);
    setSaving(true);
    try {
      const res = await clientApi.updateSettings(patch as Record<string, unknown>);
      onSettingsUpdated(res.settings);
    } finally {
      setSaving(false);
    }
  }

  async function handleTestAndSaveKey(e: React.FormEvent) {
    e.preventDefault();
    setTestingKey(true);
    setKeyMsg(null);
    try {
      const res = await clientApi.testApiKey(apiKeyInput.trim() || undefined);
      setApiKeyInput('');
      onSettingsUpdated(res.settings);
      setForm(res.settings);
      setKeyMsg({
        ok: true,
        text: `Verified on ${res.modelTested} — Key stored securely in server SQLite vault.`,
      });
    } catch (err: unknown) {
      setKeyMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Verification failed.',
      });
    } finally {
      setTestingKey(false);
    }
  }

  const lanIp = network?.lanIps?.[0] || '192.168.x.x';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings & Cost Control</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Server-only BYOK API vault, per-stage thinking levels, and real-time token telemetry.
        </p>
      </div>

      {/* 1. API COST TRACKER CARD */}
      <section className="ios-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#34C759]/15 text-[#34C759] flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[16px]">API Cost Tracker & Cache Telemetry</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Implicit 90% prefix caching + SHA-256 SQLite deduplication
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#34C759] tabular-nums">
            {costTracker.dedupSavesCount} $0 Dedup Hits
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              Avg / Graded Task
            </div>
            <div className="text-xl font-bold tabular-nums mt-1">
              ${costTracker.avgCostPerGradedTaskUsd.toFixed(4)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              30-Day Spend
            </div>
            <div className="text-xl font-bold tabular-nums mt-1">
              ${costTracker.runningMonthlyUsd.toFixed(4)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              Prefix Cache Hit %
            </div>
            <div className="text-xl font-bold text-[#007AFF] tabular-nums mt-1">
              {costTracker.implicitCacheHitRatePct}%
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
              All-Time Total
            </div>
            <div className="text-xl font-bold tabular-nums mt-1">
              ${costTracker.totalCostUsd.toFixed(4)}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-5 gap-y-1 tabular-nums pt-1 border-t border-black/5 dark:border-white/10">
          <span>Input: <strong>{costTracker.inputTokens.toLocaleString()}</strong> tok</span>
          <span>Cached Input: <strong>{costTracker.cachedInputTokens.toLocaleString()}</strong> tok</span>
          <span>Thinking: <strong>{costTracker.thinkingTokens.toLocaleString()}</strong> tok</span>
          <span>Output: <strong>{costTracker.outputTokens.toLocaleString()}</strong> tok</span>
        </div>
      </section>

      {/* 2. BYOK GEMINI API KEY VAULT */}
      <section className="ios-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#007AFF]/15 text-[#007AFF] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[16px]">BYOK Gemini API Key (Server-Only Vault)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Never exposed to client-side JS bundles. Stored locally in SQLite.
              </p>
            </div>
          </div>
          {settings.hasApiKey ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#34C759]/15 text-[#34C759]">
              <CheckCircle2 className="w-3.5 h-3.5" /> {settings.maskedApiKey}
            </span>
          ) : (
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FF9500]/15 text-[#FF9500]">
              Starter Offline Mode ($0)
            </span>
          )}
        </div>

        <form onSubmit={handleTestAndSaveKey} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              settings.hasApiKey
                ? 'Paste new Gemini API key to replace existing...'
                : 'Paste AIzaSy... Gemini API key'
            }
            className="ios-input flex-1 font-mono text-sm"
          />
          <button type="submit" disabled={testingKey} className="ios-btn-primary shrink-0">
            {testingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{apiKeyInput.trim() ? 'Save & Verify Key' : 'Test Current Key'}</span>
          </button>
        </form>

        {keyMsg && (
          <div
            className={`text-xs font-medium px-3.5 py-2.5 rounded-xl ${
              keyMsg.ok
                ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                : 'bg-[#FF3B30]/15 text-[#D70015] dark:text-[#FF453A]'
            }`}
          >
            {keyMsg.text}
          </div>
        )}
      </section>

      {/* 3. POLIMI PRESET & APPEARANCE */}
      <section className="ios-card p-5 space-y-4">
        <h2 className="font-semibold text-[16px]">Politecnico di Milano Target & Appearance</h2>

        <div className="grid sm:grid-cols-3 gap-2.5">
          {(
            [
              { id: 'magistrale', label: 'Laurea Magistrale', sub: 'L&R ≥ 785 • S&W ≥ 310' },
              { id: 'laurea', label: 'English Laurea (B.Sc.)', sub: 'L&R ≥ 650 • S&W ≥ 280' },
              { id: 'custom', label: 'Custom Target', sub: 'Editable thresholds' },
            ] as Array<{ id: PolimiPresetId; label: string; sub: string }>
          ).map((item) => {
            const active = form.polimiPreset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSavePatch({ polimiPreset: item.id })}
                className={`p-3.5 rounded-xl border text-left transition ${
                  active
                    ? 'border-[#007AFF] bg-[#007AFF]/10'
                    : 'border-black/10 dark:border-white/10 hover:bg-black/[0.02]'
                }`}
              >
                <div className="font-semibold text-sm">{item.label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {item.sub}
                </div>
              </button>
            );
          })}
        </div>

        {form.polimiPreset === 'custom' && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">
                Custom L&R Target (10–990)
              </label>
              <input
                type="number"
                step={5}
                min={10}
                max={990}
                value={form.customLrTarget}
                onChange={(e) => handleSavePatch({ customLrTarget: Number(e.target.value) })}
                className="ios-input tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">
                Custom S&W Target (20–400)
              </label>
              <input
                type="number"
                step={10}
                min={20}
                max={400}
                value={form.customSwTarget}
                onChange={(e) => handleSavePatch({ customSwTarget: Number(e.target.value) })}
                className="ios-input tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/10">
          <span className="text-sm font-medium">Theme Appearance</span>
          <div className="inline-flex p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
            {(['system', 'light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleSavePatch({ theme: t })}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                  form.theme === t
                    ? 'bg-white dark:bg-[#1C1C1E] shadow-2xs text-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. MULTI-AGENT MODEL & THINKING LEVEL CONFIGURATION */}
      <section className="ios-card p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#5856D6]/15 text-[#5856D6] flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[16px]">Multi-Agent Models & Thinking Budgets</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Explicit thinkingLevel caps output-rate reasoning token charges.
              </p>
            </div>
          </div>
          {saving && <span className="text-xs text-[#007AFF] font-medium">Saving...</span>}
        </div>

        {/* Ultra-Budget Mode Toggle */}
        <div className="p-4 rounded-xl bg-[#5856D6]/10 border border-[#5856D6]/20 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#5856D6]" />
              <span>Ultra-Budget Mode</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Uses <code className="font-mono">{form.ultraBudgetModel}</code> (low) as Auditor on short drills (Spk Q1–10, Wrt Q1–5) while keeping <code className="font-mono">{form.auditorModel}</code> on Speaking Q11 & Writing Q6–8.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.ultraBudgetMode}
            onClick={() => handleSavePatch({ ultraBudgetMode: !form.ultraBudgetMode })}
            className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
              form.ultraBudgetMode ? 'bg-[#34C759]' : 'bg-slate-300 dark:bg-slate-600'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                form.ultraBudgetMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="space-y-4 divide-y divide-black/5 dark:divide-white/10">
          {/* Stage 1 */}
          <div className="pt-2 grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <div className="text-sm font-semibold">Stage 1 — Primary Examiner</div>
              <input
                type="text"
                value={form.examinerModel}
                onChange={(e) => setForm({ ...form, examinerModel: e.target.value })}
                onBlur={() => handleSavePatch({ examinerModel: form.examinerModel })}
                className="ios-input font-mono text-xs mt-1"
              />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1">thinkingLevel</div>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                {THINKING_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSavePatch({ examinerThinking: lvl })}
                    className={`py-1.5 rounded-lg text-xs font-semibold ${
                      form.examinerThinking === lvl
                        ? 'bg-white dark:bg-[#1C1C1E] shadow-2xs text-[#007AFF]'
                        : 'text-slate-500'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Stage 2 */}
          <div className="pt-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <div className="text-sm font-semibold">Stage 2 — Adversarial Auditor</div>
                <input
                  type="text"
                  value={form.auditorModel}
                  onChange={(e) => setForm({ ...form, auditorModel: e.target.value })}
                  onBlur={() => handleSavePatch({ auditorModel: form.auditorModel })}
                  className="ios-input font-mono text-xs mt-1"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">
                  High-Weight (Spk Q8–11, Wrt Q6–8)
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                  {THINKING_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSavePatch({ auditorHighThinking: lvl })}
                      className={`py-1.5 rounded-lg text-xs font-semibold ${
                        form.auditorHighThinking === lvl
                          ? 'bg-white dark:bg-[#1C1C1E] shadow-2xs text-[#007AFF]'
                          : 'text-slate-500'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Ultra-Budget Short-Drill Auditor Model
                </div>
                <input
                  type="text"
                  value={form.ultraBudgetModel}
                  onChange={(e) => setForm({ ...form, ultraBudgetModel: e.target.value })}
                  onBlur={() => handleSavePatch({ ultraBudgetModel: form.ultraBudgetModel })}
                  className="ios-input font-mono text-xs mt-1"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">
                  Short Drills (Auto-escalates if conf &lt; 0.85)
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                  {THINKING_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSavePatch({ auditorLowThinking: lvl })}
                      className={`py-1.5 rounded-lg text-xs font-semibold ${
                        form.auditorLowThinking === lvl
                          ? 'bg-white dark:bg-[#1C1C1E] shadow-2xs text-[#007AFF]'
                          : 'text-slate-500'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Stage 3 & TTS */}
          <div className="pt-4 grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <div className="text-sm font-semibold">Stage 3 — Italian L1 Coach (Text-Only)</div>
              <input
                type="text"
                value={form.coachModel}
                onChange={(e) => setForm({ ...form, coachModel: e.target.value })}
                onBlur={() => handleSavePatch({ coachModel: form.coachModel })}
                className="ios-input font-mono text-xs mt-1"
              />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1">thinkingLevel</div>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#767680]/12 dark:bg-[#2C2C2E]">
                {THINKING_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSavePatch({ coachThinking: lvl })}
                    className={`py-1.5 rounded-lg text-xs font-semibold ${
                      form.coachThinking === lvl
                        ? 'bg-white dark:bg-[#1C1C1E] shadow-2xs text-[#007AFF]'
                        : 'text-slate-500'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 grid sm:grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1">
                TTS Audio Model (Disk Cached)
              </div>
              <input
                type="text"
                value={form.ttsModel}
                onChange={(e) => setForm({ ...form, ttsModel: e.target.value })}
                onBlur={() => handleSavePatch({ ttsModel: form.ttsModel })}
                className="ios-input font-mono text-xs"
              />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 mb-1">
                Item / Batch Generator Model
              </div>
              <input
                type="text"
                value={form.generatorModel}
                onChange={(e) => setForm({ ...form, generatorModel: e.target.value })}
                onBlur={() => handleSavePatch({ generatorModel: form.generatorModel })}
                className="ios-input font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. IPHONE SAFARI HTTPS LAN ONBOARDING */}
      <section className="ios-card p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FF9500]/15 text-[#FF9500] flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-[16px]">iPhone Safari HTTPS & PWA Microphone Setup</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Run <code className="font-mono">npm run dev:https</code> to unlock iOS microphone over Wi-Fi
            </p>
          </div>
        </div>

        <ol className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside">
          <li>
            Tap <strong>Download Local Root CA</strong> below in iPhone Safari and allow the profile download.
          </li>
          <li>
            Open iPhone <strong>Settings → General → VPN &amp; Device Management</strong> and install <em>Polimi TOEIC Studio Local Root CA</em>.
          </li>
          <li>
            Go to <strong>Settings → General → About → Certificate Trust Settings</strong>, toggle ON full trust, then open{' '}
            <code className="font-mono text-[#007AFF]">
              https://{lanIp}:{network.clientPort}
            </code>{' '}
            and tap <strong>Share → Add to Home Screen</strong>.
          </li>
        </ol>

        <div className="pt-1">
          <a
            href="/api/certs/root-ca.crt"
            className="ios-btn-secondary text-xs sm:text-sm inline-flex"
          >
            <Download className="w-4 h-4" />
            <span>Download Local Root CA (polimi-toeic-root-ca.crt)</span>
          </a>
        </div>
      </section>

      {/* 6. RESET ALL STUDENT PROGRESS (LEVEL 0 CLEAN SLATE) */}
      <section className="ios-card p-5 space-y-4 border border-red-500/20 bg-red-500/[0.02]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FF3B30]/15 text-[#FF3B30] flex items-center justify-center">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-[16px] text-[#FF3B30]">Reset Student Progress to Level 0</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fresh start: completely wipe all exam scores, checkpoints, radar stats, and SRS cards.
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300">
          This resets your account to <strong>Level 0 (0% progress)</strong>. Your Gemini API key and server preferences remain safely stored in the vault, but all prior test attempts, rolling scores, and mistake notebooks will be permanently cleared.
        </p>

        {resetMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resetMsg}</span>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={handleResetProgress}
            disabled={resetting}
            className="px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white transition inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            <span>Reset All Progress to Level 0</span>
          </button>
        </div>
      </section>
    </div>
  );
}
