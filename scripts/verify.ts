import assert from 'node:assert/strict';
import fs from 'node:fs';
import forge from 'node-forge';
import {
  db,
  initDatabase,
  getPublicSettings,
  listLrGroups,
  listSpeakingTasks,
  listWritingTasks,
  listTengQuestions,
  saveCachedEvaluation,
  getCachedEvaluation,
  upsertSrsMistake,
  listSrsMistakes,
} from '../src/server/db';
import { ensureLocalHttpsCerts } from '../src/server/certs';
import {
  calculateScaledSectionLr,
  rubricToScaled200,
  getSpeakingTaskWeight,
} from '../src/shared/etsScoring';
import { POLIMI_PRESETS } from '../src/shared/polimiPresets';
import {
  runSpeakingStage0Preflight,
  runWritingStage0Preflight,
} from '../src/lib/agents/stage0Preflight';
import { EXAMINER_STATIC_SYSTEM_PROMPT } from '../src/lib/agents/prompts/examinerPrompt';
import { AUDITOR_STATIC_SYSTEM_PROMPT } from '../src/lib/agents/prompts/auditorPrompt';
import { ITALIAN_COACH_STATIC_SYSTEM_PROMPT } from '../src/lib/agents/prompts/italianCoachPrompt';

console.log('Running Polimi TOEIC 4-Skills Studio verification suite...');

// 1. Database & Seeded Starter Bank Verification
initDatabase();
const settings = getPublicSettings();
assert.equal(settings.examinerModel, 'gemini-3.5-flash-lite');
assert.equal(settings.examinerThinking, 'low');
assert.equal(settings.auditorModel, 'gemini-4-hydrogen');
assert.equal(settings.auditorHighThinking, 'medium');
assert.equal(settings.auditorLowThinking, 'low');
assert.equal(settings.ultraBudgetModel, 'gemini-3.8-flash');
assert.equal(settings.coachModel, 'gemini-3.5-flash-lite');
assert.equal(settings.coachThinking, 'minimal');
assert.equal(settings.ttsModel, 'gemini-3.8-flash-lite-tts');

const lrGroups = listLrGroups();
const coveredParts = new Set(lrGroups.map((g) => g.part));
assert.deepEqual([...coveredParts].sort(), [1, 2, 3, 4, 5, 6, 7], 'All 7 ETS L&R parts must be seeded');

const spkTasks = listSpeakingTasks();
assert.equal(spkTasks.length, 11, 'All 11 ETS Speaking tasks (Q1-Q11) must be seeded');
const q10 = spkTasks.find((t) => t.questionNumber === 10);
assert.equal(q10?.playPromptTwice, true, 'Speaking Q10 must enforce 2x prompt playback');

const wrtTasks = listWritingTasks();
assert.equal(wrtTasks.length, 8, 'All 8 ETS Writing tasks (Q1-Q8) must be seeded');

const tengQs = listTengQuestions();
assert.equal(tengQs.length, 30, 'All 30 Polimi TENG Sprint questions must be seeded');

// 2. Polimi Presets & Non-Linear ETS Curves
assert.equal(POLIMI_PRESETS.magistrale.lrTarget, 785);
assert.equal(POLIMI_PRESETS.magistrale.swTarget, 310);
assert.equal(POLIMI_PRESETS.laurea.lrTarget, 650);
assert.equal(POLIMI_PRESETS.laurea.swTarget, 280);

assert.equal(calculateScaledSectionLr('listening', 95, 100), 495);
assert.equal(calculateScaledSectionLr('reading', 85, 100), 435);
const s200 = rubricToScaled200([
  { rubricScore: 4, maxRubricScore: 5, weight: getSpeakingTaskWeight(11) },
]);
assert.ok(s200 >= 160 && s200 <= 180, `Expected realistic scaled Q11 4/5 projection, got ${s200}`);

// 3. Stage 0 Deterministic Pre-Flight Validator
const blankAudioCheck = runSpeakingStage0Preflight({
  audioBuffer: Buffer.alloc(400),
  durationSec: 0.4,
  expectedSpeakSec: 45,
});
assert.equal(blankAudioCheck.passedPreflight, false, 'Stage 0 must block blank recordings');

const wrtInflectionCheck = runWritingStage0Preflight({
  text: 'Boxes have been stacked neatly on the metal shelves although the aisle is narrow.',
  questionNumber: 5,
  mandatoryWords: ['although', 'shelf'],
});
assert.equal(wrtInflectionCheck.passedPreflight, true);
assert.equal(
  wrtInflectionCheck.allMandatoryWordsPresent,
  true,
  'Stage 0 must recognize irregular plural inflection shelf -> shelves'
);

// 4. iOS Safari Local HTTPS Root CA & <=397-day SAN Leaf Certificate Verification
const tlsBundle = ensureLocalHttpsCerts();
assert.ok(fs.existsSync(tlsBundle.caCertPath), 'Root CA certificate must exist');
assert.ok(fs.existsSync(tlsBundle.serverCertPath), 'Server TLS leaf certificate must exist');
const parsedLeaf = forge.pki.certificateFromPem(fs.readFileSync(tlsBundle.serverCertPath, 'utf8'));
const validityDays =
  (parsedLeaf.validity.notAfter.getTime() - parsedLeaf.validity.notBefore.getTime()) /
  (1000 * 60 * 60 * 24);
assert.ok(
  validityDays <= 397,
  `Apple iOS requires TLS leaf validity <= 397 days (got ${validityDays.toFixed(1)} days)`
);

// 5. Static Prompt Byte-Stability & SHA-256 Deduplication Cache
assert.ok(EXAMINER_STATIC_SYSTEM_PROMPT.length > 1500);
assert.ok(AUDITOR_STATIC_SYSTEM_PROMPT.length > 1200);
assert.ok(ITALIAN_COACH_STATIC_SYSTEM_PROMPT.length > 1200);

saveCachedEvaluation({
  evaluationId: 'verify-eval-1',
  taskId: 'wrt-q1',
  modality: 'writing',
  questionNumber: 1,
  sha256Key: 'verify-sha256-key',
  fromCache: false,
  createdAt: new Date().toISOString(),
  scaledScore200: 180,
  stage0: wrtInflectionCheck,
  stage1: {
    preliminaryRubricScore: 3,
    maxRubricScore: 3,
    subScores: { deliveryOrOrganization: 3, languageUse: 3, taskContent: 3 },
    evidenceQuotes: ['Both target words used accurately'],
    detectedErrors: [],
    confidence: 0.96,
  },
  stage2: {
    auditStatus: 'APPROVED',
    agent1Critique: ['Confirmed 3/3 rubric alignment'],
    scoreDelta: 0,
    finalRubricScore: 3,
    maxRubricScore: 3,
    verifiedErrors: [],
    calibrationRationale: 'Meets all ETS Q1-5 descriptors.',
    escalatedTieBreaker: false,
  },
  stage3: {
    italianL1Traps: [],
    sideBySideUpgrade: {
      originalSummary: 'Clean sentence',
      polimiReadyVersion: 'Cardboard boxes have been stacked neatly on the warehouse shelves, although the central aisle remains narrow.',
      whyItScoresHigherIt: 'Lessico aziendale preciso.',
      whyItScoresHigherEn: 'Precise workplace lexis.',
    },
    speakingPracticeScript: 'Boxes have been **STACKED** / on the **SHELVES** //',
    microDrill60s: {
      focus: 'Although vs Despite',
      challengePrompt: 'Rewrite using Despite.',
      modelAnswer: 'Despite the narrow aisle, boxes have been stacked on the shelves.',
    },
  },
  telemetry: [],
  totalCostUsd: 0.0042,
});

const dedupHit = getCachedEvaluation('verify-sha256-key');
assert.equal(dedupHit?.fromCache, true);
assert.equal(dedupHit?.totalCostUsd, 0, 'Deduplicated cache hit must cost $0');

upsertSrsMistake({
  dedupKey: 'verify-srs-1',
  sourceType: 'l1_trap',
  partLabel: 'Part 5',
  frontPrompt: 'Depend ___',
  userMistake: 'depend from',
  correctTarget: 'depend on',
  explanationIt: 'Dipendere da = depend on',
  explanationEn: 'Depend collocates with on',
});
assert.ok(listSrsMistakes().length >= 1);

// Clean up verification artifacts so fresh workspace starts pristine
db.prepare("DELETE FROM ai_eval_cache WHERE sha256_key = 'verify-sha256-key'").run();
db.prepare("DELETE FROM token_telemetry WHERE purpose = 'sw_evaluation_dedup_hit'").run();
db.prepare("DELETE FROM srs_mistakes WHERE dedup_key = 'verify-srs-1'").run();

console.log('✅ All verification assertions passed!');
