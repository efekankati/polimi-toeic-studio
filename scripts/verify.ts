import assert from 'node:assert/strict';
import fs from 'node:fs';
import forge from 'node-forge';
import {
  db,
  initDatabase,
  getPublicSettings,
  listLrGroups,
  listSpeakingTasks,
  findSpeakingTaskById,
  listWritingTasks,
  findWritingTaskById,
  listTengQuestions,
  recordExamAttempt,
  getTestAttemptSummaries,
  getTestSummary,
  saveCachedEvaluation,
  getCachedEvaluation,
  upsertSrsMistake,
  listSrsMistakes,
  upsertSessionCheckpoint,
  getSessionCheckpoint,
  deleteSessionCheckpoint,
} from '../src/server/db';
import { assembleLrTest } from '../src/server/banks/lrPacks';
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
import {
  isVerbatimCandidateSpan,
  sanitizeWritingStage2Report,
  sanitizeWritingStage3Report,
} from '../src/lib/agents/writingSanitizer';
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
assert.equal(settings.examDeadline, '2026-12-11');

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

// 6. 10 Distinct Tests per Category, Practice Studio Isolation & Attempt Summaries Verification
for (let t = 1; t <= 10; t++) {
  const spkTest = listSpeakingTasks(t);
  assert.equal(spkTest.length, 11, `Speaking Test ${t} must provide 11 tasks`);

  const wrtTest = listWritingTasks(t);
  assert.equal(wrtTest.length, 8, `Writing Test ${t} must provide 8 tasks`);
  for (const w of wrtTest) {
    assert.ok(!/â€|â€™|â€”|â‰¥/.test(w.title + w.promptText), `Writing Test ${t} Q${w.questionNumber} must not contain mojibake`);
  }

  const tengTest = listTengQuestions(t);
  assert.equal(tengTest.length, 30, `TENG Test ${t} must provide 30 questions`);

  const lrMock = assembleLrTest(lrGroups, { testNumber: t, fullMock: true });
  const mockQCount = lrMock.flatMap((g) => g.questions).length;
  assert.equal(mockQCount, 200, `L&R Mock Test ${t} must assemble 200 questions`);

  const lrMini = assembleLrTest(lrGroups, { testNumber: t, preset: 'mini25' });
  const miniQCount = lrMini.flatMap((g) => g.questions).length;
  assert.equal(miniQCount, 25, `L&R Mini Test ${t} must assemble 25 questions`);

  const lrListenMini = assembleLrTest(lrGroups, { testNumber: t, preset: 'listening_mini' });
  assert.equal(lrListenMini.flatMap((g) => g.questions).length, 25, `Listening Mini ${t} must have 25 Q`);

  const lrReadMini = assembleLrTest(lrGroups, { testNumber: t, preset: 'reading_mini' });
  assert.equal(lrReadMini.flatMap((g) => g.questions).length, 25, `Reading Mini ${t} must have 25 Q`);

  const lrListenMini10 = assembleLrTest(lrGroups, { testNumber: t, preset: 'listening_mini10' });
  assert.equal(lrListenMini10.flatMap((g) => g.questions).length, 10, `Listening Mini10 ${t} must have 10 Q`);

  const lrReadMini10 = assembleLrTest(lrGroups, { testNumber: t, preset: 'reading_mini10' });
  assert.equal(lrReadMini10.flatMap((g) => g.questions).length, 10, `Reading Mini10 ${t} must have 10 Q`);
}

// Strict uniqueness assertions: Test 1 vs Test 2 vs Test 3 vs Practice
const lrMini1 = assembleLrTest(lrGroups, { testNumber: 1, preset: 'mini25' });
const lrMini2 = assembleLrTest(lrGroups, { testNumber: 2, preset: 'mini25' });
const lrMini3 = assembleLrTest(lrGroups, { testNumber: 3, preset: 'mini25' });
assert.notEqual(lrMini1[0].audioScript, lrMini2[0].audioScript, 'L&R Mini Test 1 & Test 2 Part 1 must differ');
assert.notEqual(lrMini2[0].audioScript, lrMini3[0].audioScript, 'L&R Mini Test 2 & Test 3 Part 1 must differ');
assert.notEqual(
  lrMini1.find((g) => g.part === 5)?.questions[0].stem,
  lrMini2.find((g) => g.part === 5)?.questions[0].stem,
  'L&R Mini Test 1 & Test 2 Part 5 must differ'
);
assert.notEqual(
  lrMini1.find((g) => g.part === 7)?.passages?.[0].body,
  lrMini2.find((g) => g.part === 7)?.passages?.[0].body,
  'L&R Mini Test 1 & Test 2 Part 7 must differ'
);

const spk1 = listSpeakingTasks(1);
const spk2 = listSpeakingTasks(2);
const spk3 = listSpeakingTasks(3);
const spkPractice = listSpeakingTasks(1, 'practice');
for (let i = 0; i < 11; i++) {
  const a = spk1[i];
  const b = spk2[i];
  const c = spk3[i];
  const p = spkPractice[i];
  if (a.readAloudText) {
    assert.notEqual(a.readAloudText, b.readAloudText, `Speaking Q${i + 1} T1 vs T2 must differ`);
    assert.notEqual(b.readAloudText, c.readAloudText, `Speaking Q${i + 1} T2 vs T3 must differ`);
    assert.notEqual(a.readAloudText, p.readAloudText, `Speaking Q${i + 1} T1 vs Practice must differ`);
  }
  if (a.svgScene) {
    assert.notEqual(a.svgScene, b.svgScene, `Speaking Q${i + 1} SVG T1 vs T2 must differ`);
    assert.notEqual(b.svgScene, c.svgScene, `Speaking Q${i + 1} SVG T2 vs T3 must differ`);
  }
  if (a.audioPromptScript) {
    assert.notEqual(a.audioPromptScript, b.audioPromptScript, `Speaking Q${i + 1} audio T1 vs T2 must differ`);
    assert.notEqual(b.audioPromptScript, c.audioPromptScript, `Speaking Q${i + 1} audio T2 vs T3 must differ`);
    assert.notEqual(a.audioPromptScript, p.audioPromptScript, `Speaking Q${i + 1} audio T1 vs Practice must differ`);
  }
}

const wrt1 = listWritingTasks(1);
const wrt2 = listWritingTasks(2);
const wrt3 = listWritingTasks(3);
const wrt4 = listWritingTasks(4);
const wrtPractice = listWritingTasks(1, 'practice');
assert.notDeepEqual(wrt1[0].mandatoryWords, wrt2[0].mandatoryWords, 'Writing Q1 words T1 vs T2 must differ');
assert.notDeepEqual(wrt2[0].mandatoryWords, wrt3[0].mandatoryWords, 'Writing Q1 words T2 vs T3 must differ');
assert.notEqual(wrt2[5].sourceEmail?.subject, wrt4[5].sourceEmail?.subject, 'Writing Q6 email T2 vs T4 must differ');
assert.notEqual(wrt1[7].promptText, wrt2[7].promptText, 'Writing Q8 essay T1 vs T2 must differ');
assert.notEqual(wrt1[7].promptText, wrtPractice[7].promptText, 'Writing Q8 essay T1 vs Practice must differ');

const teng1 = listTengQuestions(1);
const teng2 = listTengQuestions(2);
const teng3 = listTengQuestions(3);
assert.notEqual(teng1[0].stem, teng2[0].stem, 'TENG Test 1 & Test 2 Q1 must differ');
assert.notEqual(teng2[0].stem, teng3[0].stem, 'TENG Test 2 & Test 3 Q1 must differ');
assert.notEqual(teng2[29].stem, teng3[29].stem, 'TENG Test 2 & Test 3 Q30 must differ');

// 6b. EXHAUSTIVE ALL-PAIRS UNIQUENESS ACROSS ALL 10 EDITIONS (0% Duplicate Tolerance!)
const allMini25Fingerprints = new Set<string>();
for (let t = 1; t <= 10; t++) {
  const miniQs = assembleLrTest(lrGroups, { testNumber: t, preset: 'mini25' }).flatMap((g) =>
    g.questions.map((q) => `${q.part}|${q.stem}|${q.choices.join('||')}`)
  );
  assert.equal(miniQs.length, 25);
  for (const fp of miniQs) {
    assert.ok(
      !allMini25Fingerprints.has(fp),
      `Duplicate L&R Mini-Test question detected in Test ${t}: ${fp.slice(0, 70)}`
    );
    allMini25Fingerprints.add(fp);
  }

  // Ensure Mini-Test `t` has 0 overlap with Listening Mini `t` and Reading Mini `t`
  const miniSet = new Set(miniQs);
  const listenMiniQs = assembleLrTest(lrGroups, { testNumber: t, preset: 'listening_mini' }).flatMap((g) =>
    g.questions.map((q) => `${q.part}|${q.stem}|${q.choices.join('||')}`)
  );
  const readMiniQs = assembleLrTest(lrGroups, { testNumber: t, preset: 'reading_mini' }).flatMap((g) =>
    g.questions.map((q) => `${q.part}|${q.stem}|${q.choices.join('||')}`)
  );
  if (t <= 2) {
    assert.equal(
      listenMiniQs.filter((fp) => miniSet.has(fp)).length,
      0,
      `Listening Mini ${t} must not repeat Mini-Test ${t} items`
    );
    assert.equal(
      readMiniQs.filter((fp) => miniSet.has(fp)).length,
      0,
      `Reading Mini ${t} must not repeat Mini-Test ${t} items`
    );
  }

  // Ensure every 200-question Full Mock has 200/200 unique questions within the exam
  const mockQs = assembleLrTest(lrGroups, { testNumber: t, fullMock: true }).flatMap((g) =>
    g.questions.map((q) => `${q.part}|${q.stem}|${q.choices.join('||')}`)
  );
  const mockUnique = new Set(mockQs);
  assert.equal(
    mockUnique.size,
    200,
    `Full L&R Mock Test ${t} must have 200/200 unique questions (got ${mockUnique.size})`
  );
}
assert.equal(allMini25Fingerprints.size, 250, 'All 250 questions across 10 L&R Mini-Tests must be 100% unique');

// Exhaustive TENG 300/300 uniqueness check across Tests 1..10
const allTengStems = new Set<string>();
for (let t = 1; t <= 10; t++) {
  const qs = listTengQuestions(t);
  assert.equal(qs.length, 30);
  for (const q of qs) {
    assert.ok(!allTengStems.has(q.stem), `Duplicate TENG question in Test ${t}: ${q.stem}`);
    allTengStems.add(q.stem);
  }
}
assert.equal(allTengStems.size, 300, 'All 300 Polimi TENG questions across Tests 1..10 must be 100% unique');

// Exhaustive Speaking 110/110 + Practice 11 + Mini-vs-Mock uniqueness check
const allSpeakingKeys = new Set<string>();
for (let t = 1; t <= 10; t++) {
  const mockTasks = listSpeakingTasks(t, 'mock');
  const mockKeys = new Set<string>();
  for (const x of mockTasks) {
    const key = `${x.questionNumber}|${x.readAloudText || x.svgScene || x.audioPromptScript || x.promptText}`;
    assert.ok(!allSpeakingKeys.has(key), `Duplicate Speaking Mock task in Test ${t} Q${x.questionNumber}`);
    allSpeakingKeys.add(key);
    mockKeys.add(x.readAloudText || x.svgScene || x.audioPromptScript || x.promptText);
  }
  const miniTasks = listSpeakingTasks(t, 'mini');
  assert.equal(miniTasks.length, 5, `Speaking Mini-Test ${t} must have 5 tasks`);
  for (const m of miniTasks) {
    const stim = m.readAloudText || m.svgScene || m.audioPromptScript || m.promptText;
    assert.ok(!mockKeys.has(stim), `Speaking Mini-Test ${t} must be disjoint from Speaking Mock ${t}`);
  }
}
assert.equal(allSpeakingKeys.size, 110, 'All 110 Speaking Mock tasks across Tests 1..10 must be 100% unique');

// Exhaustive Writing 80/80 + Practice 8 + Mini-vs-Mock uniqueness check
const allWritingKeys = new Set<string>();
for (let t = 1; t <= 10; t++) {
  const mockTasks = listWritingTasks(t, 'mock');
  const mockKeys = new Set<string>();
  for (const x of mockTasks) {
    const stim = x.mandatoryWords?.join(',') || x.sourceEmail?.subject || x.promptText;
    const key = `${x.questionNumber}|${stim}`;
    assert.ok(!allWritingKeys.has(key), `Duplicate Writing Mock task in Test ${t} Q${x.questionNumber}: ${stim}`);
    allWritingKeys.add(key);
    mockKeys.add(stim);
  }
  const miniTasks = listWritingTasks(t, 'mini');
  assert.equal(miniTasks.length, 3, `Writing Mini-Test ${t} must have 3 tasks`);
  for (const m of miniTasks) {
    const stim = m.mandatoryWords?.join(',') || m.sourceEmail?.subject || m.promptText;
    assert.ok(!mockKeys.has(stim), `Writing Mini-Test ${t} must be disjoint from Writing Mock ${t}`);
  }
}
assert.equal(allWritingKeys.size, 80, 'All 80 Writing Mock tasks across Tests 1..10 must be 100% unique');

// Checkpoint round-trip verification
upsertSessionCheckpoint({
  sessionKey: 'verify-cp-1',
  moduleKind: 'writing',
  label: 'Verify Writing CP',
  state: { routeMeta: { mode: 'mock', testNumber: 3, qNum: 6 }, taskIdx: 5 },
});
const cpLoaded = getSessionCheckpoint('verify-cp-1');
assert.equal((cpLoaded?.state?.routeMeta as { testNumber?: number })?.testNumber, 3);
deleteSessionCheckpoint('verify-cp-1');

// 7. Test Attempt Summary Verification
recordExamAttempt({
  id: 'verify-attempt-lr1',
  examType: 'lr_mock',
  partKey: 'LR_MOCK_TEST_1',
  rawScore: 175,
  maxRawScore: 200,
  scaledScore: 840,
  maxScaledScore: 990,
  listeningScaled: 430,
  readingScaled: 410,
});
recordExamAttempt({
  id: 'verify-attempt-teng2',
  examType: 'teng',
  partKey: 'TENG_TEST_2',
  rawScore: 27,
  maxRawScore: 30,
  scaledScore: 27,
  maxScaledScore: 30,
});

const summaries = getTestAttemptSummaries();
assert.ok(summaries['LR_MOCK_TEST_1'], 'LR_MOCK_TEST_1 summary must exist');
assert.equal(summaries['LR_MOCK_TEST_1'].bestScore, 840);
assert.equal(summaries['LR_MOCK_TEST_1'].passed, true);
assert.equal(summaries['LR_MOCK_TEST_1'].listeningScaled, 430);
assert.equal(summaries['LR_MOCK_TEST_1'].readingScaled, 410);

assert.ok(summaries['TENG_TEST_2'], 'TENG_TEST_2 summary must exist');
assert.equal(summaries['TENG_TEST_2'].bestScore, 27);
assert.equal(summaries['TENG_TEST_2'].passed, true);

// Clean up verification artifacts so fresh workspace starts pristine
db.prepare("DELETE FROM exam_attempts WHERE id IN ('verify-attempt-lr1', 'verify-attempt-teng2')").run();
db.prepare("DELETE FROM ai_eval_cache WHERE sha256_key = 'verify-sha256-key'").run();
db.prepare("DELETE FROM token_telemetry WHERE purpose = 'sw_evaluation_dedup_hit'").run();
db.prepare("DELETE FROM srs_mistakes WHERE dedup_key = 'verify-srs-1'").run();

// 8. End-to-End Express REST API Integration Verification
process.env.VITEST = '1';
const http = await import('node:http');
const { app } = await import('../src/server/index');
const apiSrv = http.createServer(app);
await new Promise<void>((resolve) => apiSrv.listen(0, '127.0.0.1', resolve));
const apiPort = (apiSrv.address() as { port: number }).port;

try {
  const getJson = async (urlPath: string) => {
    const r = await fetch(`http://127.0.0.1:${apiPort}${urlPath}`);
    assert.equal(r.status, 200, `Expected HTTP 200 on ${urlPath}`);
    return r.json() as Promise<Record<string, unknown>>;
  };

  const boot = await getJson('/api/bootstrap');
  assert.equal((boot.settings as { examDeadline: string }).examDeadline, '2026-12-11');

  const apiMini1 = await getJson('/api/bank/lr?preset=mini25&testNumber=1');
  const apiMini9 = await getJson('/api/bank/lr?preset=mini25&testNumber=9');
  const m1First = (apiMini1.groups as Array<{ audioScript: string }>)[0].audioScript;
  const m9First = (apiMini9.groups as Array<{ audioScript: string }>)[0].audioScript;
  assert.notEqual(m1First, m9First, 'HTTP /api/bank/lr Test 1 and Test 9 must serve distinct questions');

  const apiSpkMini = await getJson('/api/bank/speaking?mode=mini&testNumber=1');
  assert.equal((apiSpkMini.tasks as unknown[]).length, 5);

  const apiWrtMini = await getJson('/api/bank/writing?mode=mini&testNumber=1');
  assert.equal((apiWrtMini.tasks as unknown[]).length, 3);

  const apiTeng4 = await getJson('/api/bank/teng?testNumber=4');
  const apiTeng5 = await getJson('/api/bank/teng?testNumber=5');
  assert.notEqual(
    (apiTeng4.questions as Array<{ stem: string }>)[0].stem,
    (apiTeng5.questions as Array<{ stem: string }>)[0].stem,
    'HTTP /api/bank/teng Test 4 and Test 5 must serve distinct questions'
  );

  // Verify findSpeakingTaskById & findWritingTaskById resolve Practice, Mini 1..10, and Mock 1..10
  for (const mode of ['practice', 'mini', 'mock'] as const) {
    const spkList = listSpeakingTasks(mode === 'practice' ? 1 : 5, mode);
    for (const st of spkList) {
      assert.equal(findSpeakingTaskById(st.id)?.id, st.id, `findSpeakingTaskById failed for ${st.id}`);
    }
    const wrtList = listWritingTasks(mode === 'practice' ? 1 : 5, mode);
    for (const wt of wrtList) {
      assert.equal(findWritingTaskById(wt.id)?.id, wt.id, `findWritingTaskById failed for ${wt.id}`);
    }
  }

  // Ensure /api/evaluate/speaking finds a Speaking Mini-Test task (returns Stage 0 400 on tiny audio, NOT 404!)
  const spkEvalRes = await fetch(`http://127.0.0.1:${apiPort}/api/evaluate/speaking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId: 'spk-mini-t3-q1', audioBase64: '', durationSec: 0.2 }),
  });
  assert.notEqual(spkEvalRes.status, 404, 'Speaking Mini-Test task must not return 404 Not Found');

  // 9. Regression Check: Writing Sanitizer blocks unused prompt words, correct-phrase flags & Speaking stress critiques
  const friendEssay =
    'From my perspective automated translation tools don’t make learning foreign languages unnecessary because most of them make many mistakes and probably you can use one of these methods to write an email or a message, but if you work as international business professional, you will certainly need to speak fluently the language when you attend a business meeting or event. In addition to this reason, I personally believe that it’s extremely important to learn new languages, especially if it’s a very common and popular language like English or Spanish.';

  assert.equal(isVerbatimCandidateSpan(friendEssay, 'eventually (implied in prompt)'), false);
  assert.equal(isVerbatimCandidateSpan(friendEssay, 'eventually'), false);
  assert.equal(
    isVerbatimCandidateSpan(
      friendEssay,
      "attend a business meeting (correct here, but students often confuse 'attend' with 'wait for')"
    ),
    false
  );
  assert.equal(isVerbatimCandidateSpan(friendEssay, 'work as international business professional'), true);
  assert.equal(isVerbatimCandidateSpan(friendEssay, 'speak fluently the language'), true);

  const sanitizedStage2 = sanitizeWritingStage2Report(
    {
      auditStatus: 'APPROVED',
      agent1Critique: [],
      scoreDelta: 0,
      finalRubricScore: 3.5,
      maxRubricScore: 5,
      verifiedErrors: [
        {
          span: 'eventually',
          issueType: 'vocabulary',
          fix: 'ultimately',
          severity: 'minor',
        },
        {
          span: 'work as international business professional',
          issueType: 'grammar',
          fix: 'work as an international business professional',
          severity: 'moderate',
        },
        {
          span: 'speak fluently the language',
          issueType: 'grammar',
          fix: 'speak the language fluently',
          severity: 'moderate',
        },
      ],
      calibrationRationale: 'Express mini-essay meets length and clarity.',
      escalatedTieBreaker: false,
    },
    friendEssay
  );
  assert.equal(sanitizedStage2.verifiedErrors.length, 2, 'Unused prompt word must be purged from Stage 2');

  const sanitizedStage3 = sanitizeWritingStage3Report(
    {
      italianL1Traps: [
        {
          category: 'run_on_syntax',
          whatYouUsed: "run-on sentence linked with 'because' and 'and', creating an overly long clause",
          naturalUpgrade: 'use shorter sentences',
          ruleIt: 'Spezza le frasi.',
          ruleEn: 'Split sentences.',
        },
        {
          category: 'false_friend',
          whatYouUsed: 'eventually (implied in prompt)',
          naturalUpgrade: 'ultimately / in the long run',
          ruleIt: 'Falso amico.',
          ruleEn: 'False friend.',
        },
        {
          category: 'preposition_calque',
          whatYouUsed: "attend a business meeting (correct here, but students often confuse 'attend' with 'wait for')",
          naturalUpgrade: 'participate in / attend',
          ruleIt: 'Attend = partecipare.',
          ruleEn: 'Attend = participate.',
        },
        {
          category: 'syllable_stress',
          whatYouUsed: 'common and popular language like English or Spanish',
          naturalUpgrade: 'widely spoken global language',
          ruleIt: "Fai attenzione all'accento tonico.",
          ruleEn: 'Watch syllable stress.',
        },
      ],
      sideBySideUpgrade: {
        originalSummary: 'Summary',
        polimiReadyVersion: 'Polished version',
        whyItScoresHigherIt: 'Meglio.',
        whyItScoresHigherEn: 'Better.',
      },
      speakingPracticeScript: 'Summary',
      microDrill60s: {
        focus: 'Eliminating run-ons',
        challengePrompt: 'Record or read aloud a 60-second response explaining why AI cannot replace human negotiation.',
        modelAnswer: 'Model fix.',
      },
    },
    sanitizedStage2,
    friendEssay
  );

  assert.equal(
    sanitizedStage3.italianL1Traps.some((t) => /eventually|correct here|syllable_stress/i.test(`${t.category} ${t.whatYouUsed}`)),
    false,
    'Hallucinated prompt words, correct-usage cards, and syllable_stress must be stripped on Writing'
  );
  assert.equal(
    sanitizedStage3.italianL1Traps.length,
    2,
    'Real verbatim Stage 2 writing errors must backfill into Stage 3 cards'
  );
  assert.ok(
    !/record or read aloud/i.test(sanitizedStage3.microDrill60s.challengePrompt),
    'Writing micro-drill must never ask to record or read aloud'
  );

  // 10. Regression Check: 4-Skills Mini (L + R + S + W) distinct section keys & combined /1390 sum
  const listenMiniQs = assembleLrTest(lrGroups, { testNumber: 5, preset: 'listening_mini10' }).flatMap((g) => g.questions);
  const readMiniQs = assembleLrTest(lrGroups, { testNumber: 5, preset: 'reading_mini10' }).flatMap((g) => g.questions);
  const listenAns = Object.fromEntries(listenMiniQs.map((q) => [q.id, q.correctIndex]));
  const readAns = Object.fromEntries(readMiniQs.slice(0, 8).map((q) => [q.id, q.correctIndex]));

  const lSub = await (
    await fetch(`http://127.0.0.1:${apiPort}/api/lr/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'mini', testNumber: 5, preset: 'listening_mini10', answers: listenAns, questions: listenMiniQs }),
    })
  ).json() as { partKey: string; listeningScaled: number };
  assert.equal(lSub.partKey, 'LR_LISTEN_MINI10_TEST_5');

  const rSub = await (
    await fetch(`http://127.0.0.1:${apiPort}/api/lr/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'mini', testNumber: 5, preset: 'reading_mini10', answers: readAns, questions: readMiniQs }),
    })
  ).json() as { partKey: string; readingScaled: number };
  assert.equal(rSub.partKey, 'LR_READ_MINI10_TEST_5');

  await fetch(`http://127.0.0.1:${apiPort}/api/speaking/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'mini', testNumber: 5, scaledScore: 160, rawScore: 13.5, maxRawScore: 17 }),
  });
  await fetch(`http://127.0.0.1:${apiPort}/api/writing/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'mini', testNumber: 5, scaledScore: 150, rawScore: 9.5, maxRawScore: 12 }),
  });

  const lSum = await getJson('/api/attempts/summary?partKey=LR_LISTEN_MINI10_TEST_5');
  const rSum = await getJson('/api/attempts/summary?partKey=LR_READ_MINI10_TEST_5');
  const sSum = await getJson('/api/attempts/summary?partKey=SPK_MINI_TEST_5');
  const wSum = await getJson('/api/attempts/summary?partKey=WRT_MINI_TEST_5');
  assert.equal((lSum.summary as { lastScore: number }).lastScore, lSub.listeningScaled);
  assert.equal((rSum.summary as { lastScore: number }).lastScore, rSub.readingScaled);
  assert.equal((sSum.summary as { lastScore: number }).lastScore, 160);
  assert.equal((wSum.summary as { lastScore: number }).lastScore, 150);

  const compSub = await (
    await fetch(`http://127.0.0.1:${apiPort}/api/complete/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testNumber: 5,
        variant: 'mini30',
        lrScore: lSub.listeningScaled + rSub.readingScaled,
        listeningScaled: lSub.listeningScaled,
        readingScaled: rSub.readingScaled,
        speakingScore: 160,
        writingScore: 150,
        tengScore: 0,
      }),
    })
  ).json() as { combinedScaled: number };
  assert.equal(compSub.combinedScaled, lSub.listeningScaled + rSub.readingScaled + 160 + 150);

  const compSum = await getJson('/api/attempts/summary?partKey=FULL_MINI30_TEST_5');
  const cs = compSum.summary as {
    listeningScaled: number;
    readingScaled: number;
    lrScore: number;
    speakingScore: number;
    writingScore: number;
  };
  assert.equal(cs.listeningScaled, lSub.listeningScaled);
  assert.equal(cs.readingScaled, rSub.readingScaled);
  assert.equal(cs.lrScore, lSub.listeningScaled + rSub.readingScaled);
  assert.equal(cs.speakingScore, 160);
  assert.equal(cs.writingScore, 150);

  db.prepare(
    "DELETE FROM exam_attempts WHERE part_key IN ('LR_LISTEN_MINI10_TEST_5','LR_READ_MINI10_TEST_5','SPK_MINI_TEST_5','WRT_MINI_TEST_5','FULL_MINI30_TEST_5')"
  ).run();

  // 11. Regression Check: Durable TTS rows in ai_eval_cache never leak into recentEvaluations and survive progress reset
  db.prepare(`
    INSERT OR REPLACE INTO ai_eval_cache (sha256_key, task_id, modality, question_number, evaluation_json, created_at)
    VALUES ('tts:verify-tts-1', 'tts:US', 'tts', 0, '{"audioUrl":"data:audio/wav;base64,UklGRigAAABXQVZF"}', datetime('now'))
  `).run();
  const bootWithTts = await getJson('/api/bootstrap');
  const recentEvals = ((bootWithTts.dashboard as { recentEvaluations: Array<{ modality?: string }> }).recentEvaluations) || [];
  assert.equal(
    recentEvals.some((e) => e.modality === 'tts'),
    false,
    'TTS cache rows must never appear in dashboard recentEvaluations'
  );
  db.prepare("DELETE FROM ai_eval_cache WHERE sha256_key = 'tts:verify-tts-1'").run();

  // 12. Writing Q8 Guided Blueprint, Stage 0 Structure Check & $0 Cached Ideas Verification
  const warmupSample = [
    'In my opinion, flexible hybrid work schedules improve both focus and job satisfaction.',
    'The main reason for this is that employees avoid exhausting daily commutes. For example, software engineers at our Milan office finish complex tasks faster on quiet remote days.',
    'In conclusion, for these reasons I believe that hybrid arrangements benefit everyone.',
  ].join('\n\n');
  const s0Warmup = runWritingStage0Preflight({
    text: warmupSample,
    questionNumber: 8,
    writingMode: 'warmup150',
  });
  assert.equal(s0Warmup.passedPreflight, true);
  assert.equal(s0Warmup.writingMode, 'warmup150');
  assert.equal(s0Warmup.expectedMinWords, 150);
  assert.equal(s0Warmup.expectedParagraphs, 3);
  assert.equal(s0Warmup.paragraphCount, 3);
  assert.equal(s0Warmup.structureCheck?.hasIntroThesis, true);
  assert.equal(s0Warmup.structureCheck?.hasExampleMarker, true);
  assert.equal(s0Warmup.structureCheck?.hasConclusionMarker, true);

  const s0FullUnstructured = runWritingStage0Preflight({
    text: 'Working from home is nice and people save money on trains every week.',
    questionNumber: 8,
    writingMode: 'guided300',
  });
  assert.equal(s0FullUnstructured.expectedMinWords, 300);
  assert.equal(s0FullUnstructured.expectedParagraphs, 4);
  assert.ok((s0FullUnstructured.structureTips?.length || 0) >= 3, 'Unstructured short Q8 draft must produce gentle structure tips');

  // Seed cached Q8 ideas in SQLite and verify /api/writing/ideas returns $0 cache hit without leaking into recentEvaluations
  db.prepare(`
    INSERT OR REPLACE INTO writing_ideas_cache (task_id, ideas_json, created_at)
    VALUES ('wrt-prac-q8', '{"taskId":"wrt-prac-q8","agreeLabel":"Side A","disagreeLabel":"Side B","agree":[{"reasonEn":"Improves focus","exampleEn":"For example, live labs clarify doubts fast.","glossIt":"Migliora l attenzione."}],"disagree":[{"reasonEn":"Saves commuting time","exampleEn":"For example, commuters replay lectures.","glossIt":"Risparmia pendolarismo."}]}', datetime('now'))
  `).run();
  const ideasRes = (await (
    await fetch(`http://127.0.0.1:${apiPort}/api/writing/ideas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: 'wrt-prac-q8' }),
    })
  ).json()) as {
    ok: boolean;
    ideas: { fromCache?: boolean; agree: unknown[]; disagree: unknown[] };
  };
  assert.equal(ideasRes.ok, true);
  assert.equal(ideasRes.ideas.fromCache, true, 'Cached Q8 ideas must return for $0 from SQLite');
  assert.equal(ideasRes.ideas.agree.length, 1);
  db.prepare("DELETE FROM writing_ideas_cache WHERE task_id = 'wrt-prac-q8'").run();
} finally {
  apiSrv.close();
}

console.log('✅ All verification assertions passed!');
