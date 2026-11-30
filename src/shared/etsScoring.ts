// Official-style non-linear ETS TOEIC Score Conversion Curves
// Listening (0-100 raw -> 5-495 scaled in 5-pt increments; reaches 495 around 93/100)
// Reading (0-100 raw -> 5-495 scaled in 5-pt increments; stricter top end, 495 at 98-100)

const LISTENING_ANCHORS: Array<[number, number]> = [
  [0, 5],
  [10, 20],
  [20, 55],
  [30, 105],
  [40, 165],
  [50, 235],
  [60, 300],
  [70, 365],
  [78, 415],
  [85, 455],
  [90, 480],
  [93, 495],
  [100, 495],
];

const READING_ANCHORS: Array<[number, number]> = [
  [0, 5],
  [10, 15],
  [20, 40],
  [30, 85],
  [40, 145],
  [50, 210],
  [60, 275],
  [70, 340],
  [78, 390],
  [85, 435],
  [92, 470],
  [98, 495],
  [100, 495],
];

function interpolateAnchors(raw100: number, anchors: Array<[number, number]>): number {
  const clamped = Math.max(0, Math.min(100, raw100));
  for (let i = 0; i < anchors.length - 1; i++) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (clamped >= x0 && clamped <= x1) {
      const t = x1 === x0 ? 0 : (clamped - x0) / (x1 - x0);
      const val = y0 + t * (y1 - y0);
      return Math.max(5, Math.min(495, Math.round(val / 5) * 5));
    }
  }
  return 495;
}

/**
 * Converts Listening or Reading raw score to ETS 5–495 scaled score.
 * Supports both full 100-question sections and shorter mini-drills by projecting onto the 100-item curve.
 */
export function calculateScaledSectionLr(
  section: 'listening' | 'reading',
  correctCount: number,
  totalQuestions: number
): number {
  if (totalQuestions <= 0) return 5;
  const normalizedRaw100 = (correctCount / totalQuestions) * 100;
  return section === 'listening'
    ? interpolateAnchors(normalizedRaw100, LISTENING_ANCHORS)
    : interpolateAnchors(normalizedRaw100, READING_ANCHORS);
}

/**
 * Speaking Task Weights (ETS 11-Task Format -> 0-200 in 10-point increments)
 * Q1-2 (0-3 each, weight 1.0), Q3-4 (0-3 each, weight 1.2), Q5-7 (0-3 each, weight 1.1),
 * Q8-10 (0-3 each, weight 1.25), Q11 Opinion (0-5, weight 2.6 - highest weight task)
 */
export function getSpeakingTaskWeight(questionNumber: number): number {
  if (questionNumber <= 2) return 1.0;
  if (questionNumber <= 4) return 1.2;
  if (questionNumber <= 7) return 1.1;
  if (questionNumber <= 10) return 1.25;
  return 2.6; // Q11
}

export function getWritingTaskWeight(questionNumber: number): number {
  if (questionNumber <= 5) return 0.7; // Q1-5 (5 x 0.7 = 3.5 total weight)
  if (questionNumber <= 7) return 1.75; // Q6-7 Emails (2 x 1.75 = 3.5 total weight)
  return 3.5; // Q8 Opinion Essay (~33% of entire TOEIC Writing score)
}

/**
 * Projects a single task's calibrated rubric score (or a multi-task set) onto ETS's 0–200 scale (10-pt steps).
 */
export function rubricToScaled200(
  items: Array<{ rubricScore: number; maxRubricScore: number; weight: number }>
): number {
  if (!items.length) return 0;
  let weightedRatioSum = 0;
  let totalWeight = 0;

  for (const item of items) {
    const ratio = Math.max(0, Math.min(1, item.rubricScore / item.maxRubricScore));
    weightedRatioSum += ratio * item.weight;
    totalWeight += item.weight;
  }

  const normalized = totalWeight > 0 ? weightedRatioSum / totalWeight : 0;
  // ETS non-linear S-curve: 0.75 rubric average corresponds roughly to ~155-160/200
  let curved: number;
  if (normalized <= 0.1) {
    curved = normalized * 300; // 0-30
  } else if (normalized <= 0.75) {
    curved = 30 + ((normalized - 0.1) / 0.65) * 130; // 30-160
  } else {
    curved = 160 + ((normalized - 0.75) / 0.25) * 40; // 160-200
  }

  return Math.max(0, Math.min(200, Math.round(curved / 10) * 10));
}
