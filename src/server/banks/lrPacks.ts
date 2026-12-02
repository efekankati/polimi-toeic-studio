import type { LRStimulusGroup, LRQuestionItem } from '../../shared/types';
import { EXTENDED_LR_GROUPS } from './lrBankData';
import { EXTRA_LR_POOL } from './lrExpandedPool';

export interface AssembleLrOptions {
  testNumber?: number;
  preset?:
    | 'full200'
    | 'mini25'
    | 'mini50'
    | 'listening_mini'
    | 'reading_mini'
    | 'listening_mini10'
    | 'reading_mini10';
  fullMock?: boolean;
  part?: number;
  parts?: number[];
  count?: number;
}

function normalizeCombinedPool(basePool: LRStimulusGroup[]): LRStimulusGroup[] {
  const seenIds = new Set<string>();
  const rawMerged: LRStimulusGroup[] = [];

  for (const g of [...basePool, ...EXTENDED_LR_GROUPS, ...EXTRA_LR_POOL]) {
    if (seenIds.has(g.id)) continue;
    seenIds.add(g.id);
    rawMerged.push(g);
  }

  // Split any multi-question Part 5 groups (e.g. starter seed) into atomic 1-question groups
  // so slice strides and counts are 100% exact without overlapping bundles.
  const normalized: LRStimulusGroup[] = [];
  for (const g of rawMerged) {
    if (g.part === 5 && g.questions.length > 1) {
      g.questions.forEach((q, idx) => {
        const subId = `${g.id}-sub${idx + 1}`;
        normalized.push({
          ...g,
          id: subId,
          questions: [{ ...q, groupId: subId }],
        });
      });
    } else {
      normalized.push(g);
    }
  }
  return normalized;
}

export function assembleLrTest(
  basePool: LRStimulusGroup[],
  options: AssembleLrOptions
): LRStimulusGroup[] {
  const testNumber = Math.max(1, Math.min(10, options.testNumber || 1));
  const combinedPool = normalizeCombinedPool(basePool);

  const effectivePreset =
    options.fullMock || options.preset === 'full200'
      ? 'full200'
      : options.preset
      ? options.preset
      : options.parts && options.parts.length > 0
      ? 'custom'
      : options.part
      ? 'drill'
      : 'mini25';

  const tag = `${effectivePreset}-t${testNumber}`;

  if (effectivePreset === 'drill' && options.part) {
    // Single-part Practice drill: start in the second half of the pool so Practice != Mini-Test 1
    const pool = combinedPool.filter((g) => g.part === options.part);
    const baseOffset = Math.floor(pool.length / 2);
    const offset = pool.length > 0 ? (baseOffset + (testNumber - 1) * 2) % pool.length : 0;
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
  }

  let blueprint: Record<number, number>;

  if (effectivePreset === 'full200') {
    // Official ETS 200-Question Standard Blueprint
    blueprint = { 1: 6, 2: 25, 3: 39, 4: 30, 5: 30, 6: 16, 7: 54 };
  } else if (effectivePreset === 'mini25') {
    // Balanced 25-Question Express Mini-Test
    blueprint = { 1: 2, 2: 5, 3: 3, 4: 3, 5: 5, 6: 4, 7: 3 };
  } else if (effectivePreset === 'mini50') {
    // 50-Question Diagnostic Mini-Test
    blueprint = { 1: 3, 2: 8, 3: 9, 4: 6, 5: 10, 6: 4, 7: 10 };
  } else if (effectivePreset === 'listening_mini') {
    // 25-Question Listening Focus Mini-Test
    blueprint = { 1: 3, 2: 7, 3: 9, 4: 6, 5: 0, 6: 0, 7: 0 };
  } else if (effectivePreset === 'reading_mini') {
    // 25-Question Reading Focus Mini-Test
    blueprint = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 10, 6: 4, 7: 11 };
  } else if (effectivePreset === 'listening_mini10') {
    // 10-Question Listening Slice for 30-Min Full 4-Skills Mini-Test (6 min)
    blueprint = { 1: 1, 2: 3, 3: 3, 4: 3, 5: 0, 6: 0, 7: 0 };
  } else if (effectivePreset === 'reading_mini10') {
    // 10-Question Reading Slice for 30-Min Full 4-Skills Mini-Test (6 min)
    blueprint = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 3, 6: 4, 7: 3 };
  } else {
    // Custom builder
    const parts = options.parts!;
    const total = Math.max(5, Math.min(100, options.count || 20));
    const perPart = Math.max(1, Math.floor(total / parts.length));
    blueprint = {};
    parts.forEach((p, idx) => {
      blueprint[p] = idx === parts.length - 1 ? total - perPart * idx : perPart;
    });
  }

  const assembled: LRStimulusGroup[] = [];
  let qGlobal = 1;

  for (const p of [1, 2, 3, 4, 5, 6, 7] as const) {
    const needed = blueprint[p] || 0;
    if (needed <= 0) continue;
    const pool = combinedPool.filter((g) => g.part === p);
    if (!pool.length) continue;

    const avgQsPerGroup = p === 1 || p === 2 || p === 5 ? 1 : p === 6 ? 4 : 3;
    const groupsNeeded = Math.max(1, Math.ceil(needed / avgQsPerGroup));

    // Phase-separate presets so Mini-Test N, Listening Mini N, Reading Mini N, and Full Mock N
    // draw from distinct regions of the pool rather than all starting at index 0.
    let phaseOffset = 0;
    let stride = groupsNeeded;

    if (effectivePreset === 'mini25') {
      phaseOffset = 0;
      stride = groupsNeeded; // Exact disjoint blocks across Tests 1..10 -> 0/250 overlap!
    } else if (effectivePreset === 'listening_mini') {
      phaseOffset = p === 1 ? 10 : p === 2 ? 25 : 10;
      stride = groupsNeeded;
    } else if (effectivePreset === 'reading_mini') {
      phaseOffset = p === 5 ? 50 : 10;
      stride = groupsNeeded;
    } else if (effectivePreset === 'listening_mini10') {
      phaseOffset = p === 1 ? 5 : p === 2 ? 12 : 6;
      stride = groupsNeeded;
    } else if (effectivePreset === 'reading_mini10') {
      phaseOffset = p === 5 ? 20 : 4;
      stride = groupsNeeded;
    } else if (effectivePreset === 'mini50') {
      phaseOffset = p === 2 || p === 5 ? 15 : 5;
      stride = groupsNeeded;
    } else if (effectivePreset === 'full200') {
      phaseOffset = p === 2 || p === 5 ? 7 : 3;
      stride = p === 2 || p === 5 ? 5 : 2;
    } else {
      phaseOffset = 4;
      stride = groupsNeeded;
    }

    let cycle = (phaseOffset + (testNumber - 1) * stride) % pool.length;
    let collected = 0;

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
        packId: `lr-${effectivePreset}-${testNumber}`,
        questions: slicedQs,
      });

      collected += slicedQs.length;
    }
  }

  return assembled;
}
