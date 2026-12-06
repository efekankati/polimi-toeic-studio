import type { Stage0Facts, TargetWordValidation, WritingQ8Mode } from '../../shared/types';

// Common irregular English word-family stems for TOEIC Writing Q1-5 target word check
const IRREGULAR_FORMS: Record<string, string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  buy: ['buy', 'buys', 'bought', 'buying'],
  build: ['build', 'builds', 'built', 'building'],
  choose: ['choose', 'chooses', 'chose', 'chosen', 'choosing'],
  drive: ['drive', 'drives', 'drove', 'driven', 'driving'],
  give: ['give', 'gives', 'gave', 'given', 'giving'],
  go: ['go', 'goes', 'went', 'gone', 'going'],
  have: ['have', 'has', 'had', 'having'],
  hold: ['hold', 'holds', 'held', 'holding'],
  keep: ['keep', 'keeps', 'kept', 'keeping'],
  leave: ['leave', 'leaves', 'left', 'leaving'],
  make: ['make', 'makes', 'made', 'making'],
  meet: ['meet', 'meets', 'met', 'meeting'],
  pay: ['pay', 'pays', 'paid', 'paying'],
  put: ['put', 'puts', 'putting'],
  read: ['read', 'reads', 'reading'],
  ride: ['ride', 'rides', 'rode', 'ridden', 'riding'],
  run: ['run', 'runs', 'ran', 'running'],
  see: ['see', 'sees', 'saw', 'seen', 'seeing'],
  sell: ['sell', 'sells', 'sold', 'selling'],
  send: ['send', 'sends', 'sent', 'sending'],
  shelf: ['shelf', 'shelves'],
  sit: ['sit', 'sits', 'sat', 'sitting'],
  speak: ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
  stand: ['stand', 'stands', 'stood', 'standing'],
  take: ['take', 'takes', 'took', 'taken', 'taking'],
  wear: ['wear', 'wears', 'wore', 'worn', 'wearing'],
  woman: ['woman', 'women'],
  man: ['man', 'men'],
  person: ['person', 'people'],
  write: ['write', 'writes', 'wrote', 'written', 'writing'],
};

function matchesTargetWordOrInflection(text: string, rawTarget: string): TargetWordValidation {
  const cleanTarget = rawTarget.trim().toLowerCase();
  const normalizedText = text.toLowerCase();

  // Multi-word target phrase (e.g. "in front of", "next to", "as soon as")
  if (cleanTarget.includes(' ')) {
    const escaped = cleanTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const m = normalizedText.match(regex);
    return {
      target: rawTarget,
      matched: Boolean(m),
      matchedToken: m ? m[0] : undefined,
    };
  }

  const tokens = normalizedText.match(/[a-z']+/g) || [];

  // Build valid inflection set for single-word target
  const validSet = new Set<string>([cleanTarget]);
  if (IRREGULAR_FORMS[cleanTarget]) {
    for (const f of IRREGULAR_FORMS[cleanTarget]) validSet.add(f);
  }

  // Regular inflections (-s, -es, -ies, -ed, -ied, -d, -ing, doubled final consonant, -f -> -ves)
  validSet.add(`${cleanTarget}s`);
  validSet.add(`${cleanTarget}es`);
  validSet.add(`${cleanTarget}ed`);
  validSet.add(`${cleanTarget}d`);
  validSet.add(`${cleanTarget}ing`);
  validSet.add(`${cleanTarget}er`);
  validSet.add(`${cleanTarget}ly`);

  if (cleanTarget.endsWith('e') && cleanTarget.length > 2) {
    const stem = cleanTarget.slice(0, -1);
    validSet.add(`${stem}ing`);
    validSet.add(`${stem}ed`);
    validSet.add(`${stem}er`);
  }
  if (cleanTarget.endsWith('y') && cleanTarget.length > 2) {
    const stem = cleanTarget.slice(0, -1);
    validSet.add(`${stem}ies`);
    validSet.add(`${stem}ied`);
  }
  if (cleanTarget.endsWith('f')) {
    validSet.add(`${cleanTarget.slice(0, -1)}ves`);
  }
  if (cleanTarget.length >= 3) {
    const last = cleanTarget[cleanTarget.length - 1];
    validSet.add(`${cleanTarget}${last}ed`);
    validSet.add(`${cleanTarget}${last}ing`);
  }

  for (const tok of tokens) {
    if (validSet.has(tok)) {
      return { target: rawTarget, matched: true, matchedToken: tok };
    }
  }

  return { target: rawTarget, matched: false };
}

/**
 * Stage 0 — Zero-Cost Deterministic Pre-Flight Validator for Speaking
 * Blocks blank/silent recordings BEFORE wasting a single Gemini token!
 */
export function runSpeakingStage0Preflight(params: {
  audioBuffer: Buffer;
  durationSec: number;
  expectedSpeakSec: number;
  rmsDb?: number;
  silenceRatio?: number;
  clippingDetected?: boolean;
}): Stage0Facts {
  const {
    audioBuffer,
    durationSec,
    expectedSpeakSec,
    rmsDb = -24,
    silenceRatio = 0.2,
    clippingDetected = false,
  } = params;

  if (!audioBuffer || audioBuffer.byteLength < 1200) {
    return {
      modality: 'speaking',
      passedPreflight: false,
      durationSec,
      expectedSpeakSec,
      blockedReason:
        'Empty or corrupted audio payload (< 1.2 KB). API call blocked at Stage 0 ($0 spent). Please check microphone permissions and record again.',
    };
  }

  if (durationSec < 1.2) {
    return {
      modality: 'speaking',
      passedPreflight: false,
      durationSec,
      expectedSpeakSec,
      blockedReason: `Recording too short (${durationSec.toFixed(1)}s). API call blocked at Stage 0 ($0 spent) to prevent wasted tokens.`,
    };
  }

  if (rmsDb < -52 || silenceRatio > 0.94) {
    return {
      modality: 'speaking',
      passedPreflight: false,
      durationSec,
      expectedSpeakSec,
      rmsDb,
      silenceRatio,
      blockedReason:
        'Near-total silence detected in recording. API call blocked at Stage 0 ($0 spent). Ensure your microphone is not muted.',
    };
  }

  const warnings: string[] = [];
  if (clippingDetected) {
    warnings.push('Audio peak clipping detected (mic input slightly too loud).');
  }
  if (silenceRatio > 0.55) {
    warnings.push(`High pause/silence ratio (${Math.round(silenceRatio * 100)}% of recording).`);
  }
  if (durationSec < expectedSpeakSec * 0.35) {
    warnings.push(
      `Under-utilized speaking window (${durationSec.toFixed(1)}s used out of ${expectedSpeakSec}s).`
    );
  }

  return {
    modality: 'speaking',
    passedPreflight: true,
    durationSec: Number(durationSec.toFixed(2)),
    expectedSpeakSec,
    rmsDb: Number(rmsDb.toFixed(1)),
    silenceRatio: Number(silenceRatio.toFixed(2)),
    clippingDetected,
    audioWarning: warnings.length ? warnings.join(' ') : undefined,
  };
}

/**
 * Stage 0 — Zero-Cost Deterministic Pre-Flight Validator for Writing
 * Computes exact word/paragraph/sentence counts, checks mandatory Q1–5 target words/inflections,
 * and runs deterministic structure & transition checks on Q8 Opinion Essays (150w Warm-Up vs 300w Full).
 */
export function runWritingStage0Preflight(params: {
  text: string;
  questionNumber: number;
  mandatoryWords?: [string, string];
  writingMode?: WritingQ8Mode;
}): Stage0Facts {
  const raw = (params.text || '').trim();
  const words = raw ? raw.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (wordCount < 2) {
    return {
      modality: 'writing',
      passedPreflight: false,
      wordCount,
      paragraphCount: 0,
      sentenceCount: 0,
      writingMode: params.writingMode,
      blockedReason:
        'Submission contains fewer than 2 words. API call blocked at Stage 0 ($0 spent). Write your response before grading.',
    };
  }

  const paragraphs = raw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const sentences = raw
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  let targetWordsValidation: TargetWordValidation[] | undefined;
  let allMandatoryWordsPresent: boolean | undefined;

  if (params.questionNumber <= 5 && params.mandatoryWords?.length === 2) {
    targetWordsValidation = [
      matchesTargetWordOrInflection(raw, params.mandatoryWords[0]),
      matchesTargetWordOrInflection(raw, params.mandatoryWords[1]),
    ];
    allMandatoryWordsPresent = targetWordsValidation.every((v) => v.matched);
  }

  // Deterministic zero-token structure check for Q8 Opinion Essays
  if (params.questionNumber === 8) {
    const activeMode: WritingQ8Mode = params.writingMode || 'free300';
    const isWarmup = activeMode === 'warmup150';
    const expectedMinWords = isWarmup ? 150 : 300;
    const minAcceptableWords = isWarmup ? 120 : 300;
    const expectedParagraphs = isWarmup ? 3 : 4;

    const hasIntroThesis =
      /\b(in my opinion|i (strongly |firmly )?(believe|think|agree|disagree|support|prefer|recommend)|from my perspective|in my view|personally)\b/i.test(
        raw
      );
    const hasBodyConnectors =
      /\b(first(ly| of all)?|the main reason|one (key |major |important )?reason|in addition|additionally|furthermore|moreover|second(ly)?|another (important |key )?(reason|advantage|benefit|factor)|on the other hand|however|while some people)\b/i.test(
        raw
      );
    const hasExampleMarker =
      /\b(for example|for instance|in my experience|such as|specifically|a clear example|to illustrate)\b/i.test(
        raw
      );
    const hasConclusionMarker =
      /\b(in conclusion|to sum up|overall|all in all|to conclude|ultimately|for these reasons)\b/i.test(
        raw
      );

    const structureTips: string[] = [];
    if (paragraphs.length < expectedParagraphs) {
      structureTips.push(
        `Tip: Split your essay into ${expectedParagraphs} clear paragraphs (leave a blank line between paragraphs) before submitting.`
      );
    }
    if (!hasIntroThesis) {
      structureTips.push(
        `Tip: State your clear opinion in the opening paragraph (e.g., "In my opinion, ..." or "I strongly believe that ...").`
      );
    }
    if (!isWarmup && !hasBodyConnectors) {
      structureTips.push(
        `Tip: Guide the examiner with clear paragraph connectors (e.g., "First of all, ..." and "In addition, ...").`
      );
    }
    if (!hasExampleMarker) {
      structureTips.push(
        `Tip: Back up your reason with 1 concrete example (e.g., "For example, ..." or "In my experience, ...").`
      );
    }
    if (!hasConclusionMarker) {
      structureTips.push(
        `Tip: End with a short conclusion restating your stance (e.g., "In conclusion, ...").`
      );
    }
    if (wordCount < minAcceptableWords) {
      structureTips.push(
        isWarmup
          ? `Tip: Aim for ~120–150 words across your 3 warm-up blocks (currently ${wordCount} words).`
          : `Tip: Aim for 300+ words across 4 paragraphs for full ETS Q8 credit (currently ${wordCount} words).`
      );
    }

    return {
      modality: 'writing',
      passedPreflight: true,
      wordCount,
      paragraphCount: paragraphs.length,
      sentenceCount: sentences.length,
      writingMode: activeMode,
      expectedMinWords,
      expectedParagraphs,
      structureCheck: {
        hasIntroThesis,
        hasBodyConnectors,
        hasExampleMarker,
        hasConclusionMarker,
      },
      structureTips,
    };
  }

  return {
    modality: 'writing',
    passedPreflight: true,
    wordCount,
    paragraphCount: paragraphs.length,
    sentenceCount: sentences.length,
    targetWordsValidation,
    allMandatoryWordsPresent,
  };
}
