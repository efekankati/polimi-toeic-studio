import { Type, type Schema } from '@google/genai';

export const DETECTED_ERROR_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    span: {
      type: Type.STRING,
      description:
        'EXACT verbatim quote copied from candidate submission ONLY (max 12 words; NEVER quote the question prompt or write commentary)',
    },
    issueType: {
      type: Type.STRING,
      description: 'grammar | vocabulary | pronunciation | intonation | task_fulfillment | cohesion',
    },
    fix: { type: Type.STRING, description: 'Concise correction' },
    severity: { type: Type.STRING, description: 'minor | moderate | major' },
  },
  required: ['span', 'issueType', 'fix', 'severity'],
};

export const STAGE1_EXAMINER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    preliminaryRubricScore: { type: Type.NUMBER },
    maxRubricScore: { type: Type.NUMBER },
    subScores: {
      type: Type.OBJECT,
      properties: {
        deliveryOrOrganization: { type: Type.NUMBER },
        languageUse: { type: Type.NUMBER },
        taskContent: { type: Type.NUMBER },
      },
      required: ['deliveryOrOrganization', 'languageUse', 'taskContent'],
    },
    transcript: {
      type: Type.STRING,
      description: 'Verbatim transcript for Speaking (with [pause], [uh], [pron]); empty string for Writing',
    },
    evidenceQuotes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-4 short rubric evidence bullets',
    },
    detectedErrors: {
      type: Type.ARRAY,
      items: DETECTED_ERROR_SCHEMA,
    },
    confidence: {
      type: Type.NUMBER,
      description: '0.0 to 1.0 calibration confidence',
    },
  },
  required: [
    'preliminaryRubricScore',
    'maxRubricScore',
    'subScores',
    'evidenceQuotes',
    'detectedErrors',
    'confidence',
  ],
};

export const STAGE2_AUDITOR_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    auditStatus: {
      type: Type.STRING,
      description: 'APPROVED or ADJUSTED',
    },
    agent1Critique: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exact flaws caught in Agent 1 or confirmation notes (1-3 short bullets)',
    },
    scoreDelta: {
      type: Type.NUMBER,
      description: 'finalRubricScore minus preliminaryRubricScore',
    },
    finalRubricScore: {
      type: Type.NUMBER,
    },
    maxRubricScore: {
      type: Type.NUMBER,
    },
    verifiedTranscript: {
      type: Type.STRING,
      description: 'Independently verified transcript for Speaking, or empty string for Writing',
    },
    verifiedErrors: {
      type: Type.ARRAY,
      items: DETECTED_ERROR_SCHEMA,
    },
    calibrationRationale: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence ETS band justification',
    },
  },
  required: [
    'auditStatus',
    'agent1Critique',
    'scoreDelta',
    'finalRubricScore',
    'maxRubricScore',
    'verifiedErrors',
    'calibrationRationale',
  ],
};

export const STAGE3_COACH_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    italianL1Traps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description:
              'false_friend | preposition_calque | tense_aspect | null_subject | run_on_syntax | article_omission | word_order_calque | punctuation_comma | phonetic_schwa | phonetic_th_h | syllable_stress (phonetic_* and syllable_stress are FORBIDDEN on Writing tasks)',
          },
          whatYouUsed: {
            type: Type.STRING,
            description:
              'EXACT verbatim substring copied character-for-character from candidate submission ONLY (NEVER quote prompt words the student did not write, NEVER flag correct phrases, NEVER put meta-descriptions here)',
          },
          naturalUpgrade: { type: Type.STRING },
          ruleIt: { type: Type.STRING },
          ruleEn: { type: Type.STRING },
        },
        required: ['category', 'whatYouUsed', 'naturalUpgrade', 'ruleIt', 'ruleEn'],
      },
    },
    sideBySideUpgrade: {
      type: Type.OBJECT,
      properties: {
        originalSummary: { type: Type.STRING },
        polimiReadyVersion: { type: Type.STRING },
        whyItScoresHigherIt: { type: Type.STRING },
        whyItScoresHigherEn: { type: Type.STRING },
      },
      required: [
        'originalSummary',
        'polimiReadyVersion',
        'whyItScoresHigherIt',
        'whyItScoresHigherEn',
      ],
    },
    speakingPracticeScript: {
      type: Type.STRING,
      description: 'Annotated with / pauses, // stops, and **CAPS** stressed syllables',
    },
    microDrill60s: {
      type: Type.OBJECT,
      properties: {
        focus: { type: Type.STRING },
        challengePrompt: { type: Type.STRING },
        modelAnswer: { type: Type.STRING },
      },
      required: ['focus', 'challengePrompt', 'modelAnswer'],
    },
  },
  required: ['italianL1Traps', 'sideBySideUpgrade', 'speakingPracticeScript', 'microDrill60s'],
};

export const GENERATED_LR_GROUP_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    groups: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          part: { type: Type.INTEGER },
          section: { type: Type.STRING },
          accent: { type: Type.STRING },
          audioScript: { type: Type.STRING },
          svgScene: { type: Type.STRING },
          passages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                docType: { type: Type.STRING },
                headerMeta: { type: Type.STRING },
                body: { type: Type.STRING },
              },
              required: ['label', 'docType', 'body'],
            },
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stem: { type: Type.STRING },
                choices: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanationEn: { type: Type.STRING },
                explanationIt: { type: Type.STRING },
                italianTrapNote: { type: Type.STRING },
                grammarTag: { type: Type.STRING },
              },
              required: [
                'stem',
                'choices',
                'correctIndex',
                'explanationEn',
                'explanationIt',
                'grammarTag',
              ],
            },
          },
        },
        required: ['part', 'section', 'questions'],
      },
    },
  },
  required: ['groups'],
};

const IDEA_ITEM_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reasonEn: {
      type: Type.STRING,
      description: '1 short, easy-to-argue B2 English reason (max 14 words)',
    },
    exampleEn: {
      type: Type.STRING,
      description: '1 concrete 1-line workplace/university example in English (max 18 words)',
    },
    glossIt: {
      type: Type.STRING,
      description: 'Very brief Italian gloss of the idea (max 10 words)',
    },
  },
  required: ['reasonEn', 'exampleEn', 'glossIt'],
};

export const WRITING_Q8_IDEAS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    agreeLabel: {
      type: Type.STRING,
      description: 'Short label for Side A / Agree position (e.g. "Agree / Option A")',
    },
    disagreeLabel: {
      type: Type.STRING,
      description: 'Short label for Side B / Disagree position (e.g. "Disagree / Option B")',
    },
    agree: {
      type: Type.ARRAY,
      items: IDEA_ITEM_SCHEMA,
      description: 'Exactly 2 simple Agree / Side A reasons with 1-line examples',
    },
    disagree: {
      type: Type.ARRAY,
      items: IDEA_ITEM_SCHEMA,
      description: 'Exactly 2 simple Disagree / Side B reasons with 1-line examples',
    },
  },
  required: ['agreeLabel', 'disagreeLabel', 'agree', 'disagree'],
};

