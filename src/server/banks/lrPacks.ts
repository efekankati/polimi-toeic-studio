import type { LRStimulusGroup, LRQuestionItem } from '../../shared/types';
import { EXTENDED_LR_GROUPS } from './lrBankData';

export interface AssembleLrOptions {
  testNumber?: number;
  preset?: 'full200' | 'mini25' | 'mini50' | 'listening_mini' | 'reading_mini';
  fullMock?: boolean;
  part?: number;
  parts?: number[];
  count?: number;
}

export function assembleLrTest(
  basePool: LRStimulusGroup[],
  options: AssembleLrOptions
): LRStimulusGroup[] {
  const testNumber = Math.max(1, Math.min(10, options.testNumber || 1));
  const tag = `t${testNumber}`;

  // Merge DB/seed groups with the extended 10-test bank (preserving any custom AI-generated groups)
  const seenIds = new Set(basePool.map((g) => g.id));
  const combinedPool: LRStimulusGroup[] = [
    ...basePool,
    ...EXTENDED_LR_GROUPS.filter((g) => !seenIds.has(g.id)),
  ];

  let blueprint: Record<number, number>;

  if (options.fullMock || options.preset === 'full200') {
    // Official ETS 200-Question Standard Blueprint
    blueprint = { 1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54 };
  } else if (options.preset === 'mini25') {
    // Balanced 25-Question Express Mini-Test
    blueprint = { 1: 2, 2: 5, 3: 3, 4: 3, 5: 5, 6: 4, 7: 3 };
  } else if (options.preset === 'mini50') {
    // 50-Question Diagnostic Mini-Test
    blueprint = { 1: 3, 2: 8, 3: 9, 4: 6, 5: 10, 6: 4, 7: 10 };
  } else if (options.preset === 'listening_mini') {
    // 25-Question Listening Focus Mini-Test
    blueprint = { 1: 3, 2: 7, 3: 9, 4: 6, 5: 0, 6: 0, 7: 0 };
  } else if (options.preset === 'reading_mini') {
    // 25-Question Reading Focus Mini-Test
    blueprint = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 10, 6: 4, 7: 11 };
  } else if (options.parts && options.parts.length > 0) {
    const total = Math.max(5, Math.min(100, options.count || 20));
    const perPart = Math.max(1, Math.floor(total / options.parts.length));
    blueprint = {};
    options.parts.forEach((p, idx) => {
      blueprint[p] = idx === options.parts!.length - 1 ? total - perPart * idx : perPart;
    });
  } else if (options.part) {
    // Single part drill — rotate starting item by testNumber so Tests 1..10 differ
    const pool = combinedPool.filter((g) => g.part === options.part);
    const offset = pool.length > 0 ? (testNumber - 1) % pool.length : 0;
    const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
    let qSeq = 1;
    return rotated.map((g, gIdx) => ({
      ...g,
      id: `${g.id}-${tag}-${gIdx + 1}`,
      questions: g.questions.map((q) => {
        const num = qSeq++;
        return {
          ...q,
          id: `${q.id}-${tag}-${num}`,
          questionNumber: num,
        };
      }),
    }));
  } else {
    // Default 25-question mini-test
    blueprint = { 1: 2, 2: 5, 3: 3, 4: 3, 5: 5, 6: 4, 7: 3 };
  }

  const assembled: LRStimulusGroup[] = [];
  let qGlobal = 1;

  for (const p of [1, 2, 3, 4, 5, 6, 7] as const) {
    const needed = blueprint[p] || 0;
    if (needed <= 0) continue;
    const pool = combinedPool.filter((g) => g.part === p);
    if (!pool.length) continue;

    let collected = 0;
    // Use testNumber - 1 (not * 2) so every test 1..10 starts on a distinct group!
    // For Part 5 (1 Q per group), advance by 3 per test so 5-question slices don't overlap between Test 1 and Test 2
    const stride = p === 5 ? 3 : 1;
    let cycle = ((testNumber - 1) * stride) % pool.length;

    while (collected < needed) {
      const template = pool[cycle % pool.length];
      cycle++;
      const remaining = needed - collected;

      const slicedQs: LRQuestionItem[] = template.questions.slice(0, remaining).map((q) => {
        const num = qGlobal++;
        return {
          ...q,
          id: `${q.id}-${tag}-${num}`,
          questionNumber: num,
        };
      });

      assembled.push({
        ...template,
        id: `${template.id}-${tag}-${cycle}`,
        packId: `lr-pack-${testNumber}`,
        questions: slicedQs,
      });

      collected += slicedQs.length;
    }
  }

  return assembled;
}
