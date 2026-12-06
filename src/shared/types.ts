export type ThinkingLevelSetting = 'minimal' | 'low' | 'medium' | 'high';
export type PolimiPresetId = 'magistrale' | 'laurea' | 'custom';
export type ToeicAccent = 'US' | 'UK' | 'AU' | 'CA';

export interface AppSettings {
  hasApiKey: boolean;
  maskedApiKey: string;
  examinerModel: string;
  examinerThinking: ThinkingLevelSetting;
  auditorModel: string;
  auditorHighThinking: ThinkingLevelSetting;
  auditorLowThinking: ThinkingLevelSetting;
  ultraBudgetMode: boolean;
  ultraBudgetModel: string;
  ultraBudgetThinking: ThinkingLevelSetting;
  coachModel: string;
  coachThinking: ThinkingLevelSetting;
  ttsModel: string;
  generatorModel: string;
  polimiPreset: PolimiPresetId;
  customLrTarget: number;
  customSwTarget: number;
  theme: 'system' | 'light' | 'dark';
  examDeadline?: string;
}

export type LRPart = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface VisualGraphicTable {
  title: string;
  headers: string[];
  rows: string[][];
  footerNote?: string;
}

export interface PassageDoc {
  label: string; // e.g. "Email 1 of 2", "Notice", "Article"
  docType: 'email' | 'memo' | 'notice' | 'article' | 'chat' | 'schedule' | 'webpage';
  headerMeta?: string;
  body: string;
}

export interface LRQuestionItem {
  id: string;
  groupId: string;
  part: LRPart;
  section: 'listening' | 'reading';
  questionNumber: number;
  stem: string;
  choices: string[]; // 3 choices for Part 2, 4 choices for Parts 1,3,4,5,6,7
  correctIndex: number;
  explanationEn: string;
  explanationIt: string;
  italianTrapNote?: string;
  grammarTag: string;
}

export interface LRStimulusGroup {
  id: string;
  part: LRPart;
  section: 'listening' | 'reading';
  packId: string;
  accent?: ToeicAccent;
  audioScript?: string; // Multi-speaker or single-speaker script for Parts 1-4
  ttsAudioUrl?: string | null;
  svgScene?: string; // Crisp workplace vector scene for Part 1
  visualGraphic?: VisualGraphicTable; // Graphic question table/schedule for Parts 3-4 or 7
  passages?: PassageDoc[]; // For Parts 6 & 7 (1, 2, or 3 passages)
  questions: LRQuestionItem[];
}

export type SpeakingTaskNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface SpeakingTaskSpec {
  id: string;
  packId: string;
  questionNumber: SpeakingTaskNumber;
  category:
    | 'read_aloud'
    | 'describe_picture'
    | 'respond_questions'
    | 'respond_using_info'
    | 'express_opinion';
  title: string;
  prepSeconds: number;
  speakSeconds: number;
  infoReadSeconds?: number; // 45s shared schedule reading time before Q8
  playPromptTwice?: boolean; // ETS rule: Q10 spoken prompt is played twice
  maxRubricScore: 3 | 5;
  promptText: string;
  audioPromptScript?: string;
  readAloudText?: string;
  svgScene?: string;
  scheduleTable?: VisualGraphicTable;
  referenceAnswer?: string;
  accent?: ToeicAccent;
}

export type WritingTaskNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type WritingQ8Mode = 'warmup150' | 'guided300' | 'free300';

export interface WritingQ8IdeaItem {
  reasonEn: string;
  exampleEn: string;
  glossIt: string;
}

export interface WritingQ8Ideas {
  taskId: string;
  agreeLabel: string;
  disagreeLabel: string;
  agree: WritingQ8IdeaItem[];
  disagree: WritingQ8IdeaItem[];
  fromCache?: boolean;
}

export interface WritingTaskSpec {
  id: string;
  packId: string;
  questionNumber: WritingTaskNumber;
  category: 'picture_sentence' | 'email_response' | 'opinion_essay';
  title: string;
  allocatedMinutes: number; // 8m shared for Q1-5, 10m each for Q6 & Q7, 30m for Q8
  maxRubricScore: 3 | 4 | 5;
  promptText: string;
  svgScene?: string;
  mandatoryWords?: [string, string]; // Required for Q1-5
  sourceEmail?: {
    from: string;
    to: string;
    subject: string;
    sent: string;
    body: string;
  };
  directivesChecklist?: string[]; // 3 required tasks in Q6-7
  targetMinWords?: number; // 300 words for Q8
  ideaSideLabels?: {
    agree: string;
    disagree: string;
  };
}

export interface TengQuestion {
  id: string;
  questionNumber: number;
  category: 'grammar' | 'vocabulary' | 'reading';
  passage?: string;
  stem: string;
  choices: [string, string, string, string];
  correctIndex: number;
  explanationIt: string;
}

// 4-Stage Multi-Agent Verification Pipeline Types
export interface TargetWordValidation {
  target: string;
  matched: boolean;
  matchedToken?: string;
}

export interface Stage0Facts {
  modality: 'speaking' | 'writing';
  passedPreflight: boolean;
  blockedReason?: string;
  // Speaking deterministic checks
  durationSec?: number;
  expectedSpeakSec?: number;
  rmsDb?: number;
  silenceRatio?: number;
  clippingDetected?: boolean;
  audioWarning?: string;
  // Writing deterministic checks
  wordCount?: number;
  paragraphCount?: number;
  sentenceCount?: number;
  targetWordsValidation?: TargetWordValidation[];
  allMandatoryWordsPresent?: boolean;
  writingMode?: WritingQ8Mode;
  expectedMinWords?: number;
  expectedParagraphs?: number;
  structureCheck?: {
    hasIntroThesis: boolean;
    hasBodyConnectors: boolean;
    hasExampleMarker: boolean;
    hasConclusionMarker: boolean;
  };
  structureTips?: string[];
}

export interface DetectedErrorItem {
  span: string;
  issueType: 'grammar' | 'vocabulary' | 'pronunciation' | 'intonation' | 'task_fulfillment' | 'cohesion';
  fix: string;
  severity: 'minor' | 'moderate' | 'major';
}

export interface Stage1ExaminerReport {
  preliminaryRubricScore: number;
  maxRubricScore: number;
  subScores: Record<string, number>;
  transcript?: string;
  evidenceQuotes: string[];
  detectedErrors: DetectedErrorItem[];
  confidence: number;
}

export interface Stage2AuditorReport {
  auditStatus: 'APPROVED' | 'ADJUSTED';
  agent1Critique: string[];
  scoreDelta: number;
  finalRubricScore: number;
  maxRubricScore: number;
  verifiedTranscript?: string;
  verifiedErrors: DetectedErrorItem[];
  calibrationRationale: string;
  escalatedTieBreaker: boolean;
  tieBreakerNote?: string;
}

export interface ItalianL1Trap {
  category:
    | 'false_friend'
    | 'preposition_calque'
    | 'tense_aspect'
    | 'null_subject'
    | 'run_on_syntax'
    | 'article_omission'
    | 'word_order_calque'
    | 'punctuation_comma'
    | 'phonetic_schwa'
    | 'phonetic_th_h'
    | 'syllable_stress';
  whatYouUsed: string;
  naturalUpgrade: string;
  ruleIt: string;
  ruleEn: string;
}

export interface Stage3CoachReport {
  italianL1Traps: ItalianL1Trap[];
  sideBySideUpgrade: {
    originalSummary: string;
    polimiReadyVersion: string;
    whyItScoresHigherIt: string;
    whyItScoresHigherEn: string;
  };
  speakingPracticeScript: string; // Annotated with / pauses and **BOLD** stress
  microDrill60s: {
    focus: string;
    challengePrompt: string;
    modelAnswer: string;
  };
}

export interface StageTelemetry {
  stage: 'stage1_examiner' | 'stage2_auditor' | 'stage2_tiebreaker' | 'stage3_coach';
  model: string;
  thinkingLevel: ThinkingLevelSetting;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export interface MultiAgentEvaluation {
  evaluationId: string;
  taskId: string;
  modality: 'speaking' | 'writing';
  questionNumber: number;
  sha256Key: string;
  fromCache: boolean;
  createdAt: string;
  scaledScore200: number; // Equivalent 0-200 section projection
  submittedText?: string; // Exact candidate text for Writing evaluations
  stage0: Stage0Facts;
  stage1: Stage1ExaminerReport;
  stage2: Stage2AuditorReport;
  stage3: Stage3CoachReport;
  telemetry: StageTelemetry[];
  totalCostUsd: number;
}

export interface SrsMistakeCard {
  id: number;
  sourceType: 'lr_question' | 'l1_trap';
  partLabel: string; // e.g. "L&R Part 5", "Speaking Q11", "Writing Q6"
  frontPrompt: string;
  userMistake: string;
  correctTarget: string;
  explanationIt: string;
  explanationEn: string;
  srsBox: number;
  intervalDays: number;
  dueAt: string;
  isDue: boolean;
}
