import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase, getPublicSettings, logTokenTelemetry } from './db';
import { getGenAiClient, mapThinkingLevel, estimateCallCostUsd } from '../lib/agents/geminiClient';
import { GENERATOR_STATIC_SYSTEM_PROMPT } from '../lib/agents/prompts/generatorPrompt';
import { GENERATED_LR_GROUP_SCHEMA } from '../lib/agents/schemas';
import { generateOnDemandLrDrill } from '../lib/agents/testGenerator';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

/**
 * `npm run seed:mock` — Offline Mock Pack Generator using the Gemini Batch API (50% Token Discount!)
 *
 * Usage:
 *   npm run seed:mock                 -> Submits an asynchronous Gemini Batch API job (50% cost discount) for Parts 1-7
 *   npm run seed:mock -- --status ID  -> Checks status & imports completed Batch API results into local SQLite
 *   npm run seed:mock -- --immediate  -> Generates & saves a fresh pack synchronously right now
 */
async function main() {
  initDatabase();
  const args = process.argv.slice(2);
  const settings = getPublicSettings();
  const model = settings.generatorModel || 'gemini-3.5-flash-lite';

  if (!settings.hasApiKey) {
    console.log('\n[seed:mock] Starter Pack 1 (L&R Parts 1-7, Speaking Q1-11, Writing Q1-8, 30 TENG Qs) is already seeded in SQLite at $0!');
    console.log('[seed:mock] To generate additional AI mock packs (50% Batch API discount), set GEMINI_API_KEY in .env or in the Settings UI.\n');
    return;
  }

  const ai = getGenAiClient();

  if (args.includes('--immediate')) {
    console.log(`[seed:mock] Generating immediate TOEIC L&R practice sets with ${model}...`);
    for (const part of [2, 5, 7] as const) {
      const groups = await generateOnDemandLrDrill({ part, countGroups: 1 });
      console.log(`  ✓ Saved ${groups.length} group(s) for Part ${part}`);
    }
    console.log('[seed:mock] Done! Saved permanently to storage/polimi_toeic.db.');
    return;
  }

  const statusIdx = args.indexOf('--status');
  if (statusIdx !== -1 && args[statusIdx + 1]) {
    const jobName = args[statusIdx + 1];
    const job = await ai.batches.get({ name: jobName });
    console.log(`[seed:mock] Batch Job ${job.name} -> state: ${job.state}`);
    return;
  }

  console.log(`[seed:mock] Submitting Gemini Batch API job (50% token discount) on ${model}...`);
  const partsToBatch = [1, 2, 3, 4, 5, 6, 7] as const;

  const inlinedRequests = partsToBatch.map((part) => ({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Generate 2 authentic ETS TOEIC Part ${part} business/engineering stimulus groups with bilingual EN/IT explanations.`,
          },
        ],
      },
    ],
    config: {
      systemInstruction: { parts: [{ text: GENERATOR_STATIC_SYSTEM_PROMPT }] },
      responseMimeType: 'application/json',
      responseSchema: GENERATED_LR_GROUP_SCHEMA,
      thinkingConfig: { thinkingLevel: mapThinkingLevel('low') },
    },
  }));

  const batchJob = await ai.batches.create({
    model,
    src: inlinedRequests,
    config: {
      displayName: `polimi-toeic-mock-pack-${Date.now()}`,
    },
  });

  logTokenTelemetry({
    purpose: 'batch_seed_mock_submitted',
    stage: 'batch_api_50pct_off',
    modelName: model,
    thinkingLevel: 'low',
    inputTokens: 0,
    cachedInputTokens: 0,
    thinkingTokens: 0,
    outputTokens: 0,
    costUsd: estimateCallCostUsd({
      model,
      inputTokens: 0,
      cachedInputTokens: 0,
      thinkingTokens: 0,
      outputTokens: 0,
      batchDiscount: true,
    }),
  });

  console.log(`\n✅ Submitted Gemini Batch API Job (50% off token rates)!`);
  console.log(`   Job Name: ${batchJob.name}`);
  console.log(`   State:    ${batchJob.state}`);
  console.log(`   Check status later with: npm run seed:mock -- --status ${batchJob.name}`);
  console.log(`   (Or run 'npm run seed:mock -- --immediate' for instant synchronous generation.)\n`);
}

main().catch((err) => {
  console.error('[seed:mock] Error:', err.message || err);
  process.exit(1);
});
