import type {
  DetectedErrorItem,
  ItalianL1Trap,
  Stage2AuditorReport,
  Stage3CoachReport,
} from '../../shared/types';

const SPEAKING_ONLY_TRAP_CATEGORIES = new Set<string>([
  'phonetic_schwa',
  'phonetic_th_h',
  'syllable_stress',
]);

const META_COMMENTARY_PATTERNS = [
  /\bimplied in prompt\b/i,
  /\bin the prompt\b/i,
  /\bfrom the prompt\b/i,
  /\bcorrect here\b/i,
  /\bnot used\b/i,
  /\bunused\b/i,
  /\bstudents often confuse\b/i,
  /\brun-on sentence linked\b/i,
];

function normalizeForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanQuotedSpan(span: string): string {
  return span
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/\s*\((?:correct here|implied in prompt|in prompt)[^)]*\)\s*/gi, '')
    .trim();
}

/**
 * Verifies that `rawSpan` genuinely appears in `candidateText` (supporting optional `...` ellipsis
 * between two verbatim multi-word anchors) and is not LLM meta-commentary or a prompt-only word.
 */
export function isVerbatimCandidateSpan(candidateText: string, rawSpan: string): boolean {
  if (!candidateText || !rawSpan) return false;
  for (const pat of META_COMMENTARY_PATTERNS) {
    if (pat.test(rawSpan)) return false;
  }

  const normCandidate = normalizeForMatch(candidateText);
  const cleaned = cleanQuotedSpan(rawSpan);
  const normSpan = normalizeForMatch(cleaned);
  if (!normSpan || normSpan.length < 2) return false;

  if (normCandidate.includes(normSpan)) {
    return true;
  }

  // Allow "first part ... second part" only if EVERY ellipsis segment appears in order in candidateText
  if (normSpan.includes('...') || normSpan.includes('…')) {
    const parts = normSpan
      .split(/\.{3}|…/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3);
    if (parts.length >= 2) {
      let searchFrom = 0;
      for (const p of parts) {
        const idx = normCandidate.indexOf(p, searchFrom);
        if (idx === -1) return false;
        searchFrom = idx + p.length;
      }
      return true;
    }
  }

  return false;
}

function mapErrorTypeToTrapCategory(err: DetectedErrorItem): ItalianL1Trap['category'] {
  const spanAndFix = `${err.span} -> ${err.fix}`.toLowerCase();
  if (/\b(a|an|the)\b/.test(err.fix.toLowerCase()) && !/\b(a|an|the)\b/.test(err.span.toLowerCase())) {
    return 'article_omission';
  }
  if (err.issueType === 'cohesion') {
    return err.fix.includes(',') ? 'punctuation_comma' : 'run_on_syntax';
  }
  if (/fluently|always|often|also|only/.test(spanAndFix) && err.issueType === 'grammar') {
    return 'word_order_calque';
  }
  if (err.issueType === 'vocabulary') {
    return 'false_friend';
  }
  return 'tense_aspect';
}

export function sanitizeWritingStage2Report(
  stage2: Stage2AuditorReport,
  candidateText: string
): Stage2AuditorReport {
  const verifiedErrors = (stage2.verifiedErrors || []).filter((err) => {
    if (!err || !err.span || !err.fix) return false;
    if (err.issueType === 'pronunciation' || err.issueType === 'intonation') return false;
    if (!isVerbatimCandidateSpan(candidateText, err.span)) return false;
    if (normalizeForMatch(err.span) === normalizeForMatch(err.fix)) return false;
    return true;
  });

  return {
    ...stage2,
    verifiedTranscript: '',
    verifiedErrors,
  };
}

export function sanitizeWritingStage3Report(
  stage3: Stage3CoachReport,
  stage2: Stage2AuditorReport,
  candidateText: string
): Stage3CoachReport {
  const seenSpans = new Set<string>();
  const validTraps: ItalianL1Trap[] = [];

  for (const trap of stage3.italianL1Traps || []) {
    if (!trap || !trap.whatYouUsed || !trap.naturalUpgrade) continue;
    if (SPEAKING_ONLY_TRAP_CATEGORIES.has(trap.category)) continue;
    if (/accento tonico|cadenze cantilenanti|pronuncia|syllable stress/i.test(`${trap.ruleIt} ${trap.ruleEn}`)) {
      continue;
    }
    if (!isVerbatimCandidateSpan(candidateText, trap.whatYouUsed)) continue;

    const cleanedUsed = cleanQuotedSpan(trap.whatYouUsed);
    const cleanedUpgrade = cleanQuotedSpan(trap.naturalUpgrade);
    if (normalizeForMatch(cleanedUsed) === normalizeForMatch(cleanedUpgrade)) continue;

    const key = normalizeForMatch(cleanedUsed);
    if (seenSpans.has(key)) continue;
    seenSpans.add(key);

    validTraps.push({
      ...trap,
      whatYouUsed: cleanedUsed,
      naturalUpgrade: cleanedUpgrade,
    });
  }

  // Backfill from Stage 2's verified verbatim errors if Stage 3 missed real writing mistakes
  if (validTraps.length < 4) {
    for (const err of stage2.verifiedErrors || []) {
      if (validTraps.length >= 4) break;
      if (!isVerbatimCandidateSpan(candidateText, err.span)) continue;
      const cleanedUsed = cleanQuotedSpan(err.span);
      const cleanedFix = cleanQuotedSpan(err.fix);
      const key = normalizeForMatch(cleanedUsed);
      if (seenSpans.has(key) || key === normalizeForMatch(cleanedFix)) continue;
      seenSpans.add(key);

      validTraps.push({
        category: mapErrorTypeToTrapCategory(err),
        whatYouUsed: cleanedUsed,
        naturalUpgrade: cleanedFix,
        ruleIt: `Correzione diretta nel tuo testo (${err.issueType.replace(/_/g, ' ')}): sostituisci "${cleanedUsed}" con "${cleanedFix}".`,
        ruleEn: `Direct correction in your text (${err.issueType.replace(/_/g, ' ')}): replace "${cleanedUsed}" with "${cleanedFix}".`,
      });
    }
  }

  // Ensure the 60-second micro-drill on Writing tasks never asks the student to record/speak aloud
  let challengePrompt = stage3.microDrill60s?.challengePrompt || '';
  if (/\b(record|read aloud|speak aloud|say out loud|pronounce)\b/i.test(challengePrompt)) {
    challengePrompt = challengePrompt
      .replace(/\bRecord or read aloud a 60-second response\b/gi, 'Write a concise 2–3 sentence response (60s)')
      .replace(/\b(Record|Read aloud|Speak aloud|Say out loud)\b/gi, 'Write');
  }

  return {
    ...stage3,
    italianL1Traps: validTraps,
    microDrill60s: {
      ...stage3.microDrill60s,
      challengePrompt,
    },
  };
}
