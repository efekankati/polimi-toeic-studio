import crypto from 'node:crypto';
import type { LRPart, LRStimulusGroup, ToeicAccent } from '../../shared/types';
import { getPublicSettings, saveGeneratedLrGroup } from '../../server/db';
import { GENERATOR_STATIC_SYSTEM_PROMPT } from './prompts/generatorPrompt';
import { GENERATED_LR_GROUP_SCHEMA } from './schemas';
import { runStructuredAgentCall } from './geminiClient';
import { synthesizeOrGetCachedTts } from './ttsService';

export async function generateOnDemandLrDrill(params: {
  part: LRPart;
  topic?: string;
  countGroups?: number;
}): Promise<LRStimulusGroup[]> {
  const settings = getPublicSettings();
  const part = params.part;
  const section = part <= 4 ? 'listening' : 'reading';
  const countGroups = Math.max(1, Math.min(4, params.countGroups || 2));
  const theme = params.topic?.trim() || 'European engineering, logistics, corporate travel, and R&D';

  const partSpec: Record<LRPart, string> = {
    1: 'Part 1 Photographs: Each group has 1 question (4 choices A-D), an inline workplace svgScene (viewBox="0 0 640 360"), and an audioScript reading the 4 choices.',
    2: 'Part 2 Question-Response: Each group has 1 question with EXACTLY 3 choices (A-C) and an audioScript containing the spoken question + 3 responses.',
    3: 'Part 3 Conversations: Each group has a 4-turn Woman/Man business dialogue in audioScript and 3 comprehension questions (4 choices A-D).',
    4: 'Part 4 Talks: Each group has a realistic workplace monologue announcement/voicemail in audioScript and 3 comprehension questions (4 choices A-D).',
    5: 'Part 5 Incomplete Sentences: Generate 1 group containing 5 standalone grammar/vocabulary fill-in-the-blank questions (4 choices A-D) targeting high-frequency ETS rules & Italian L1 traps.',
    6: 'Part 6 Text Completion: Generate 1 business email/memo in passages with blanks [1]-[4] and 4 questions (including 1 sentence-insertion question).',
    7: 'Part 7 Reading Comprehension: Generate 1 double-passage set (2 related passages: e.g., Notice + Email) with 4 cross-referenced questions (4 choices A-D).',
  };

  const res = await runStructuredAgentCall<{ groups: Array<Record<string, unknown>> }>({
    purpose: `Generate L&R Part ${part}`,
    stage: 'item_generator',
    model: settings.generatorModel,
    thinkingLevel: 'low',
    systemInstruction: GENERATOR_STATIC_SYSTEM_PROMPT,
    contents: `Generate ${part >= 5 ? 1 : countGroups} authentic ETS TOEIC stimulus group(s) for ${
      partSpec[part]
    }\nBusiness domain focus: ${theme}.`,
    responseSchema: GENERATED_LR_GROUP_SCHEMA,
    temperature: 0.65,
  });

  const packId = `ai-pack-${Date.now()}`;
  const saved: LRStimulusGroup[] = [];
  let qCounter = 1;

  for (const raw of res.data.groups || []) {
    const groupId = `lr-p${part}-${crypto.randomUUID().slice(0, 8)}`;
    const rawQuestions = (raw.questions as Array<Record<string, unknown>>) || [];
    const group: LRStimulusGroup = {
      id: groupId,
      part,
      section,
      packId,
      accent: ((raw.accent as ToeicAccent) || 'US'),
      audioScript: (raw.audioScript as string) || undefined,
      svgScene: (raw.svgScene as string) || undefined,
      passages: (raw.passages as LRStimulusGroup['passages']) || undefined,
      questions: rawQuestions.map((q) => ({
        id: `${groupId}-q${qCounter}`,
        groupId,
        part,
        section,
        questionNumber: qCounter++,
        stem: String(q.stem || ''),
        choices: (q.choices as string[]) || [],
        correctIndex: Number(q.correctIndex || 0),
        explanationEn: String(q.explanationEn || ''),
        explanationIt: String(q.explanationIt || ''),
        italianTrapNote: q.italianTrapNote ? String(q.italianTrapNote) : undefined,
        grammarTag: String(q.grammarTag || `Part ${part}`),
      })),
    };

    if (group.questions.length > 0) {
      saved.push(group);
    }
  }

  // Pre-synthesize & cache HD TTS audio immediately when creating a new Listening test!
  if (section === 'listening' && saved.length > 0) {
    await Promise.allSettled(
      saved.map(async (group) => {
        if (!group.audioScript) return;
        const tts = await synthesizeOrGetCachedTts({
          script: group.audioScript,
          accent: group.accent || 'US',
        });
        group.ttsAudioUrl = tts.audioUrl;
      })
    );
  }

  for (const group of saved) {
    saveGeneratedLrGroup(group);
  }

  return saved;
}
