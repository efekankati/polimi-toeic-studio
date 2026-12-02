import React, { useState, useEffect } from 'react';
import { RotateCw, CheckCircle2, Target } from 'lucide-react';
import type { SrsMistakeCard } from '../../../shared/types';
import { clientApi, type BootstrapResponse } from '../../utils/api';

const ALL_RADAR_BUCKETS = [
  'LR_P1', 'LR_P2', 'LR_P3', 'LR_P4', 'LR_P5', 'LR_P6', 'LR_P7',
  'SPK_Q1', 'SPK_Q3', 'SPK_Q5', 'SPK_Q8', 'SPK_Q10', 'SPK_Q11',
  'WRT_Q1', 'WRT_Q6', 'WRT_Q7', 'WRT_Q8', 'TENG',
];

interface Props {
  radar: BootstrapResponse['dashboard']['radar'];
  onReviewed: () => void;
}

export default function ReviewNotebook({ radar, onReviewed }: Props) {
  const [cards, setCards] = useState<SrsMistakeCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filterDue, setFilterDue] = useState(true);
  const [ratingInFlight, setRatingInFlight] = useState(false);

  useEffect(() => {
    clientApi.getSrsCards().then((res) => setCards(res.cards || []));
  }, []);

  const deck = filterDue ? cards.filter((c) => c.isDue) : cards;
  const safeIdx = deck.length > 0 ? Math.min(idx, deck.length - 1) : 0;
  const activeCard = deck[safeIdx];

  async function handleRate(rating: 'again' | 'hard' | 'good' | 'easy') {
    if (!activeCard || ratingInFlight) return;
    setRatingInFlight(true);
    try {
      const res = await clientApi.reviewSrsCard(activeCard.id, rating);
      setCards(res.cards || []);
      setFlipped(false);
      setIdx(0);
      onReviewed();
    } finally {
      setRatingInFlight(false);
    }
  }

  const radarMap = new Map(radar.map((r) => [r.bucketKey, r]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Review &amp; Weakness Radar
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Spaced repetition for missed L&amp;R questions and Stage 3 Italian L1 interference traps.
        </p>
      </div>

      {/* 1. SRS FLASHCARD TRAINER */}
      <section className="ios-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="font-bold text-[16px]">Spaced Repetition Mistake Deck</div>
          <div className="inline-flex p-0.5 rounded-lg bg-[#767680]/15 dark:bg-[#2C2C2E] text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setFilterDue(true);
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3 py-1 rounded-md ${
                filterDue ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
              }`}
            >
              Due ({cards.filter((c) => c.isDue).length})
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterDue(false);
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3 py-1 rounded-md ${
                !filterDue ? 'bg-white dark:bg-[#1C1C1E] text-[#007AFF] shadow-2xs' : 'text-slate-500'
              }`}
            >
              All ({cards.length})
            </button>
          </div>
        </div>

        {!activeCard ? (
          <div className="py-10 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#34C759] mx-auto" />
            <div className="font-semibold">All caught up!</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Any wrong Listening/Reading item or Italian L1 interference trap caught during Speaking/Writing grading is automatically added here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onClick={() => setFlipped((f) => !f)}
              className="p-6 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] min-h-[210px] flex flex-col justify-between cursor-pointer select-none"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#007AFF]">
                <span>{activeCard.partLabel}</span>
                <span className="tabular-nums text-slate-400">
                  Card {idx + 1} / {deck.length} • Box {activeCard.srsBox}
                </span>
              </div>

              {!flipped ? (
                <div className="py-6 space-y-2">
                  <div className="text-sm sm:text-base font-semibold">{activeCard.frontPrompt}</div>
                  <div className="text-sm text-[#FF3B30] font-medium">
                    Your answer / trap: “{activeCard.userMistake}”
                  </div>
                  <div className="pt-3 text-xs text-slate-400 inline-flex items-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" /> Tap to reveal verified fix
                  </div>
                </div>
              ) : (
                <div className="py-4 space-y-2.5">
                  <div className="text-base sm:text-lg font-bold text-[#34C759]">
                    ✓ {activeCard.correctTarget}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <strong>🇮🇹 IT:</strong> {activeCard.explanationIt}
                  </p>
                  {activeCard.explanationEn && (
                    <p className="text-xs text-slate-500">
                      <strong>🇬🇧 EN:</strong> {activeCard.explanationEn}
                    </p>
                  )}
                </div>
              )}
            </div>

            {flipped && (
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'again', label: 'Again', sub: '15m', color: 'bg-[#FF3B30]' },
                    { id: 'hard', label: 'Hard', sub: '12h', color: 'bg-[#FF9500]' },
                    { id: 'good', label: 'Good', sub: '1–3d', color: 'bg-[#007AFF]' },
                    { id: 'easy', label: 'Easy', sub: '4d+', color: 'bg-[#34C759]' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    disabled={ratingInFlight}
                    onClick={() => handleRate(btn.id)}
                    className={`min-h-[44px] py-2 rounded-xl text-white font-semibold text-xs flex flex-col items-center justify-center disabled:opacity-50 ${btn.color}`}
                  >
                    <span>{btn.label}</span>
                    <span className="text-[10px] opacity-80">{btn.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. WEAKNESS RADAR BY TOEIC PART */}
      <section className="ios-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-[#5856D6]" />
          <h2 className="font-bold text-[16px]">Weakness Radar Across All Exam Parts</h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_RADAR_BUCKETS.map((key) => {
            const stat = radarMap.get(key);
            const pct = stat ? stat.accuracyPct : 0;
            const hasData = Boolean(stat && stat.attemptsCount > 0);

            return (
              <div key={key} className="p-3.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{key.replace('_', ' • ')}</span>
                  <span className="tabular-nums text-slate-500">
                    {hasData ? `${pct}% (${stat!.attemptsCount})` : 'Untested'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      !hasData
                        ? 'w-0'
                        : pct >= 80
                        ? 'bg-[#34C759]'
                        : pct >= 60
                        ? 'bg-[#007AFF]'
                        : 'bg-[#FF9500]'
                    }`}
                    style={{ width: `${hasData ? pct : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
