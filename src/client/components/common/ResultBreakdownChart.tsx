import React from 'react';

interface Props {
  correct: number;
  wrong: number;
  empty: number;
}

export default function ResultBreakdownChart({ correct, wrong, empty }: Props) {
  const total = Math.max(1, correct + wrong + empty);
  const size = 96;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const correctLen = (correct / total) * circumference;
  const wrongLen = (wrong / total) * circumference;
  const emptyLen = (empty / total) * circumference;

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          {/* Background track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(142,142,147,0.18)"
            strokeWidth={stroke}
          />
          {/* Empty / Unanswered segment */}
          {empty > 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#8E8E93"
              strokeWidth={stroke}
              strokeDasharray={`${emptyLen} ${circumference}`}
              strokeDashoffset={-(correctLen + wrongLen)}
            />
          )}
          {/* Wrong segment */}
          {wrong > 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#FF3B30"
              strokeWidth={stroke}
              strokeDasharray={`${wrongLen} ${circumference}`}
              strokeDashoffset={-correctLen}
            />
          )}
          {/* Correct segment */}
          {correct > 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#34C759"
              strokeWidth={stroke}
              strokeDasharray={`${correctLen} ${circumference}`}
              strokeDashoffset={0}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-extrabold tabular-nums">
            {Math.round((correct / total) * 100)}%
          </span>
          <span className="text-[9px] font-bold uppercase text-slate-400">Accuracy</span>
        </div>
      </div>

      <div className="space-y-1.5 text-xs font-semibold tabular-nums">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#34C759] shrink-0" />
          <span className="text-slate-600 dark:text-slate-300">
            Right: <strong className="text-slate-900 dark:text-white">{correct}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF3B30] shrink-0" />
          <span className="text-slate-600 dark:text-slate-300">
            Wrong: <strong className="text-slate-900 dark:text-white">{wrong}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8E8E93] shrink-0" />
          <span className="text-slate-600 dark:text-slate-300">
            Empty: <strong className="text-slate-900 dark:text-white">{empty}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
