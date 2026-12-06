import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Volume2,
  ShieldAlert,
  Sparkles,
  Layers,
} from 'lucide-react';
import type { AppSettings, MultiAgentEvaluation } from '../../../shared/types';
import { resolvePolimiTargets } from '../../../shared/polimiPresets';
import { playPromptOrScript } from '../../utils/safariAudio';

interface Props {
  evaluation: MultiAgentEvaluation;
  settings: AppSettings;
  onRetry: () => void;
}

function renderAnnotatedPracticeScript(script: string) {
  // Highlight **CAPS/BOLD** stressed syllables and / pause markers visually
  const parts = script.split(/(\*\*[^*]+\*\*|\/\/|\/)/g);
  return parts.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong
          key={i}
          className="px-1 py-0.5 rounded bg-[#007AFF]/15 text-[#007AFF] dark:text-[#409CFF] font-extrabold tracking-wide"
        >
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok === '//') {
      return (
        <span key={i} className="mx-1.5 text-[#FF3B30] font-mono font-bold" title="Full stop pause">
          ‖
        </span>
      );
    }
    if (tok === '/') {
      return (
        <span key={i} className="mx-1 text-[#FF9500] font-mono font-bold" title="Short breath pause">
          /
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export default function MultiAgentResultSheet({ evaluation, settings, onRetry }: Props) {
  const [lang, setLang] = useState<'IT' | 'EN'>('IT');
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [showDrillModel, setShowDrillModel] = useState(false);

  const targets = resolvePolimiTargets(
    settings.polimiPreset,
    settings.customLrTarget,
    settings.customSwTarget
  );
  const benchmark =
    evaluation.modality === 'speaking'
      ? targets.speakingHalfBenchmark
      : targets.writingHalfBenchmark;
  const gap = evaluation.scaledScore200 - benchmark;
  const passed = gap >= 0;

  const { stage0, stage1, stage2, stage3 } = evaluation;

  return (
    <div className="space-y-5">
      {/* 1. VERIFIED SCORE + POLIMI PASS / GAP HERO */}
      <div className="ios-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Verified ETS {evaluation.modality} Projection</span>
              {evaluation.fromCache && (
                <span className="px-2 py-0.5 rounded-full bg-[#34C759]/15 text-[#34C759]">
                  ⚡ SHA-256 Cache ($0)
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight">
                {evaluation.scaledScore200}
              </span>
              <span className="text-lg text-slate-400 font-semibold tabular-nums">/ 200</span>
              <span className="text-sm font-semibold text-slate-500 tabular-nums ml-2">
                (Rubric {stage2.finalRubricScore} / {stage2.maxRubricScore})
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold tabular-nums ${
                passed
                  ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                  : 'bg-[#FF9500]/15 text-[#C93400] dark:text-[#FF9F0A]'
              }`}
            >
              {passed ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Polimi Benchmark Met (+{gap} vs {benchmark})
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    {Math.abs(gap)} pts to {targets.shortLabel} ({benchmark}/200)
                  </span>
                </>
              )}
            </div>

            <button type="button" onClick={onRetry} className="ios-btn-secondary text-xs py-1.5 px-3">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry &amp; Compare</span>
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 border-t border-black/5 dark:border-white/10 pt-3">
          {stage2.calibrationRationale}
        </p>
      </div>

      {/* 2. ITALIAN L1 INTERFERENCE DETECTOR & B2+/C1 UPGRADE */}
      <div className="ios-card p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#007AFF]" />
            <h3 className="font-bold text-[17px]">Italian-Native Coach (L1 Traps &amp; B2+/C1 Upgrade)</h3>
          </div>

          <div className="inline-flex p-0.5 rounded-lg bg-[#767680]/15 dark:bg-[#2C2C2E] text-xs font-bold">
            {(['IT', 'EN'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded-md transition ${
                  lang === l ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Caught Italian L1 Traps */}
        {stage3.italianL1Traps?.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-3">
            {stage3.italianL1Traps.map((trap, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5 border border-black/5 dark:border-white/5"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF9500]">
                  {trap.category.replace(/_/g, ' ')}
                </div>
                <div className="text-xs line-through text-[#FF3B30] font-medium">
                  “{trap.whatYouUsed}”
                </div>
                <div className="text-sm font-bold text-[#34C759]">→ “{trap.naturalUpgrade}”</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                  {lang === 'IT' ? trap.ruleIt : trap.ruleEn}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Side-by-Side Comparison */}
        <div className="grid md:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <div className="text-xs font-bold uppercase text-slate-500 mb-1.5">
              What You {evaluation.modality === 'speaking' ? 'Said (Verified Transcript)' : 'Wrote'}
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
              {evaluation.modality === 'writing'
                ? evaluation.submittedText || stage3.sideBySideUpgrade.originalSummary
                : stage2.verifiedTranscript || stage1.transcript || stage3.sideBySideUpgrade.originalSummary}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#007AFF]/[0.07] border border-[#007AFF]/20">
            <div className="text-xs font-bold uppercase text-[#007AFF] mb-1.5">
              Polimi-Ready Natural Version (B2+/C1)
            </div>
            <p className="text-sm leading-relaxed font-medium text-slate-900 dark:text-white whitespace-pre-wrap">
              {stage3.sideBySideUpgrade.polimiReadyVersion}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3 rounded-xl">
          <strong>{lang === 'IT' ? 'Perché vale di più:' : 'Why this scores higher:'}</strong>{' '}
          {lang === 'IT'
            ? stage3.sideBySideUpgrade.whyItScoresHigherIt
            : stage3.sideBySideUpgrade.whyItScoresHigherEn}
        </p>

        {/* Modality-Specific Practice / Exact Fixes Block */}
        {evaluation.modality === 'speaking' ? (
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Stress &amp; Pause Shadowing Script (/ = breath • CAPS = primary stress)
              </span>
              <button
                type="button"
                onClick={() =>
                  playPromptOrScript({
                    script: stage3.speakingPracticeScript.replace(/\*\*|\/\/|\//g, ''),
                    accent: 'US',
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF]"
              >
                <Volume2 className="w-4 h-4" /> Listen Model Pace
              </button>
            </div>
            <div className="text-sm sm:text-[15px] leading-7">
              {renderAnnotatedPracticeScript(stage3.speakingPracticeScript)}
            </div>
          </div>
        ) : stage2.verifiedErrors?.length > 0 ? (
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Verified Line-by-Line Writing Fixes ({stage2.verifiedErrors.length})
            </div>
            <div className="space-y-2">
              {stage2.verifiedErrors.map((err, idx) => (
                <div
                  key={idx}
                  className="text-xs sm:text-sm flex flex-wrap items-baseline gap-1.5 p-2.5 rounded-lg bg-[#F2F2F7]/70 dark:bg-[#2C2C2E]/70"
                >
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold uppercase">
                    {err.issueType.replace(/_/g, ' ')}
                  </span>
                  <span className="line-through text-[#FF3B30] font-medium">“{err.span}”</span>
                  <span className="font-bold text-[#34C759]">→ “{err.fix}”</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* 60-Second Micro-Drill */}
        <div className="p-4 rounded-xl bg-[#5856D6]/10 border border-[#5856D6]/20 space-y-2">
          <div className="text-xs font-bold uppercase text-[#5856D6]">
            ⚡ 60-Second Targeted Micro-Drill: {stage3.microDrill60s.focus}
          </div>
          <p className="text-sm font-medium">{stage3.microDrill60s.challengePrompt}</p>
          <button
            type="button"
            onClick={() => setShowDrillModel((v) => !v)}
            className="text-xs font-bold text-[#5856D6] underline"
          >
            {showDrillModel ? 'Hide Model Fix' : 'Reveal Model Fix'}
          </button>
          {showDrillModel && (
            <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 pt-1">
              ✓ {stage3.microDrill60s.modelAnswer}
            </p>
          )}
        </div>
      </div>

      {/* 3. COLLAPSIBLE APPLE-STYLE MULTI-AGENT VERIFICATION LOG SHEET */}
      <div className="ios-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAuditLog((s) => !s)}
          className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-sm sm:text-[15px] flex items-center gap-2">
                <span>Multi-Agent Verification Log</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    stage2.auditStatus === 'APPROVED'
                      ? 'bg-[#34C759]/15 text-[#34C759]'
                      : 'bg-[#FF9500]/15 text-[#FF9500]'
                  }`}
                >
                  Auditor: {stage2.auditStatus} (
                  {stage2.scoreDelta >= 0 ? `+${stage2.scoreDelta}` : stage2.scoreDelta})
                </span>
              </div>
              <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                4-Stage Pipeline Cost: <strong>${evaluation.totalCostUsd.toFixed(5)}</strong> • SHA-256:{' '}
                <code className="font-mono">{evaluation.sha256Key.slice(0, 10)}</code>
              </div>
            </div>
          </div>
          {showAuditLog ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </button>

        {showAuditLog && (
          <div className="px-5 pb-5 pt-2 border-t border-black/5 dark:border-white/10 space-y-4 text-xs">
            {/* Stage 0 */}
            <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1">
              <div className="font-bold text-slate-700 dark:text-slate-200 flex justify-between">
                <span>Stage 0 — Local Deterministic Pre-Flight (TypeScript)</span>
                <span className="tabular-nums text-[#34C759]">$0.00000</span>
              </div>
              {stage0.modality === 'speaking' ? (
                <div className="text-slate-500 tabular-nums">
                  Duration: {stage0.durationSec}s / {stage0.expectedSpeakSec}s • RMS: {stage0.rmsDb} dB • Silence:{' '}
                  {Math.round((stage0.silenceRatio || 0) * 100)}% • Clipping:{' '}
                  {stage0.clippingDetected ? 'Yes' : 'No'}
                </div>
              ) : (
                <div className="text-slate-500 tabular-nums">
                  Words: {stage0.wordCount} • Paragraphs: {stage0.paragraphCount} • Sentences:{' '}
                  {stage0.sentenceCount}
                  {stage0.targetWordsValidation && (
                    <span className="ml-2">
                      • Mandatory Words:{' '}
                      {stage0.targetWordsValidation
                        .map((t) => `${t.target}:${t.matched ? '✓' : '✗'}`)
                        .join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Stage 1 */}
            <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5">
              <div className="font-bold text-slate-700 dark:text-slate-200 flex justify-between">
                <span>Stage 1 — Primary ETS Examiner</span>
                <span className="tabular-nums">
                  Draft Score: {stage1.preliminaryRubricScore}/{stage1.maxRubricScore} (Conf:{' '}
                  {Math.round(stage1.confidence * 100)}%)
                </span>
              </div>
              <div className="text-slate-500">
                Evidence: {(stage1.evidenceQuotes || []).join(' | ')}
              </div>
            </div>

            {/* Stage 2 */}
            <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-1.5">
              <div className="font-bold text-slate-700 dark:text-slate-200 flex justify-between">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#5856D6]" />
                  Stage 2 — Cross-Model Adversarial Auditor &amp; Arbitrator
                </span>
                <span className="tabular-nums">
                  Verified: {stage2.finalRubricScore}/{stage2.maxRubricScore}
                </span>
              </div>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-300 space-y-0.5">
                {(stage2.agent1Critique || []).map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
              {stage2.escalatedTieBreaker && (
                <div className="text-[#FF9500] font-semibold">{stage2.tieBreakerNote}</div>
              )}
            </div>

            {/* Telemetry Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr className="text-slate-400 border-b border-black/5 dark:border-white/10">
                    <th className="py-1.5">Agent Stage</th>
                    <th className="py-1.5">Model (Thinking)</th>
                    <th className="py-1.5">In (Cached)</th>
                    <th className="py-1.5">Think / Out</th>
                    <th className="py-1.5 text-right">USD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {evaluation.telemetry.map((t, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 font-medium">{t.stage}</td>
                      <td className="py-1.5 font-mono">
                        {t.model} ({t.thinkingLevel})
                      </td>
                      <td className="py-1.5">
                        {t.inputTokens} ({t.cachedInputTokens})
                      </td>
                      <td className="py-1.5">
                        {t.thinkingTokens} / {t.outputTokens}
                      </td>
                      <td className="py-1.5 text-right font-semibold">${t.costUsd.toFixed(5)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
