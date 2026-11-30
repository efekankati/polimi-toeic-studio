import type { PolimiPresetId } from './types';

export interface PolimiPreset {
  id: PolimiPresetId;
  name: string;
  shortLabel: string;
  effectiveNote: string;
  lrTarget: number; // Out of 990
  swTarget: number; // Out of 400 (Speaking 200 + Writing 200)
  speakingHalfBenchmark: number; // Suggested 155/200 or 140/200
  writingHalfBenchmark: number;
}

export const POLIMI_PRESETS: Record<PolimiPresetId, PolimiPreset> = {
  magistrale: {
    id: 'magistrale',
    name: 'Polimi Laurea Magistrale (M.Sc.)',
    shortLabel: 'Magistrale ≥ 785 / 310',
    effectiveNote: 'Official Politecnico di Milano requirement effective March 1, 2026',
    lrTarget: 785,
    swTarget: 310,
    speakingHalfBenchmark: 155,
    writingHalfBenchmark: 155,
  },
  laurea: {
    id: 'laurea',
    name: 'Polimi English-Taught Laurea (B.Sc.)',
    shortLabel: 'Laurea ≥ 650 / 280',
    effectiveNote: 'Official Politecnico di Milano requirement effective March 1, 2026',
    lrTarget: 650,
    swTarget: 280,
    speakingHalfBenchmark: 140,
    writingHalfBenchmark: 140,
  },
  custom: {
    id: 'custom',
    name: 'Custom Score Target',
    shortLabel: 'Custom Target',
    effectiveNote: 'User-configured TOEIC 4-Skills target',
    lrTarget: 850,
    swTarget: 330,
    speakingHalfBenchmark: 165,
    writingHalfBenchmark: 165,
  },
};

export function resolvePolimiTargets(
  preset: PolimiPresetId,
  customLr: number,
  customSw: number
): PolimiPreset {
  if (preset !== 'custom') {
    return POLIMI_PRESETS[preset] || POLIMI_PRESETS.magistrale;
  }
  const lr = Math.max(10, Math.min(990, Math.round(customLr / 5) * 5));
  const sw = Math.max(20, Math.min(400, Math.round(customSw / 10) * 10));
  return {
    ...POLIMI_PRESETS.custom,
    shortLabel: `Custom ≥ ${lr} / ${sw}`,
    lrTarget: lr,
    swTarget: sw,
    speakingHalfBenchmark: Math.round(sw / 20) * 10,
    writingHalfBenchmark: Math.round(sw / 20) * 10,
  };
}
