import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, XCircle, ArrowLeft, Award } from 'lucide-react';
import type { TengQuestion } from '../../../shared/types';
import { clientApi } from '../../utils/api';

interface Props {
  onBack: () => void;
  onAttemptSaved: () => void;
}

export default function TengSprintSimulator({ onBack, onAttemptSaved }: Props) {
  const [questions, setQuestions] = useState<TengQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(15 * 60); // 15 minutes
  const [submitted, setSubmitted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    Promise.all([
      clientApi.getTengBank(),
      clientApi.getCheckpoint('teng_sprint').catch(() => ({ checkpoint: null })),
    ]).then(([res, cpRes]) => {
      setQuestions(res.questions || []);
      const saved = cpRes.checkpoint?.state;
      if (saved && saved.answers && Object.keys(saved.answers as object).length > 0) {
        setAnswers((saved.answers as Record<string, number>) || {});
        if (typeof saved.secondsLeft === 'number') setSecondsLeft(saved.secondsLeft);
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated || submitted || Object.keys(answers).length === 0) return;
    const t = setTimeout(() => {
      clientApi
        .saveCheckpoint('teng_sprint', {
          moduleKind: 'teng',
          label: `Polimi TENG Sprint (${Object.keys(answers).length}/${questions.length || 30} answered)`,
          state: { routeMeta: {}, answers, secondsLeft },
        })
        .catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [hydrated, submitted, answers, secondsLeft, questions.length]);

  useEffect(() => {
    if (submitted || !questions.length) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [submitted, questions.length]);

  const rawScore = questions.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  async function handleSubmit() {
    setSubmitted(true);
    await clientApi.deleteCheckpoint('teng_sprint').catch(() => {});
    await clientApi.submitTengAttempt(rawScore, questions.length || 30);
    onAttemptSaved();
  }

  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="ios-card p-4 flex items-center justify-between gap-3 sticky top-2 z-20">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="ios-btn-secondary px-3 py-1.5 min-h-[38px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Exit
          </button>
          <div>
            <div className="font-bold text-sm sm:text-base">
              Polimi TENG Sprint (30 Q • OFA Exemption ≥ 24/30)
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Answered {Object.keys(answers).length} / {questions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs font-bold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#FF9500]" />
            <span>
              {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
            </span>
          </div>
          {!submitted && (
            <button
              type="button"
              onClick={handleSubmit}
              className="ios-btn-primary px-3.5 py-1.5 min-h-[38px] text-xs"
            >
              Finish Sprint
            </button>
          )}
        </div>
      </div>

      {submitted && (
        <div className="ios-card p-6 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Polimi TENG Result</div>
            <div className="text-4xl font-extrabold tabular-nums mt-1">
              {rawScore} <span className="text-lg text-slate-400">/ {questions.length}</span>
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold ${
              rawScore >= 24
                ? 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]'
                : 'bg-[#FF9500]/15 text-[#C93400] dark:text-[#FF9F0A]'
            }`}
          >
            <Award className="w-5 h-5" />
            <span>{rawScore >= 24 ? 'OFA CLEARED (≥ 24/30)' : `${24 - rawScore} more needed for OFA pass`}</span>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {questions.map((q) => {
          const picked = answers[q.id];
          return (
            <div key={q.id} className="ios-card p-5 space-y-3">
              {q.passage && (
                <div className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-xs sm:text-sm leading-relaxed">
                  {q.passage}
                </div>
              )}
              <div className="font-semibold text-sm sm:text-[15px]">
                <span className="text-[#007AFF] font-bold tabular-nums mr-2">
                  #{q.questionNumber}
                </span>
                {q.stem}
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {q.choices.map((ch, cIdx) => {
                  const isSel = picked === cIdx;
                  const isRight = q.correctIndex === cIdx;
                  let cls = 'border-black/10 dark:border-white/10';
                  if (submitted) {
                    if (isRight) cls = 'border-[#34C759] bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]';
                    else if (isSel) cls = 'border-[#FF3B30] bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF453A]';
                  } else if (isSel) {
                    cls = 'border-[#007AFF] bg-[#007AFF]/12 text-[#007AFF]';
                  }

                  return (
                    <button
                      key={cIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: cIdx }))}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-sm font-medium flex items-center justify-between gap-2 transition ${cls}`}
                    >
                      <span>{ch}</span>
                      {submitted && isRight && <CheckCircle2 className="w-4 h-4 text-[#34C759]" />}
                      {submitted && isSel && !isRight && <XCircle className="w-4 h-4 text-[#FF3B30]" />}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <div className="text-xs text-slate-600 dark:text-slate-300 bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3 rounded-xl">
                  <strong>🇮🇹 Spiegazione:</strong> {q.explanationIt}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
