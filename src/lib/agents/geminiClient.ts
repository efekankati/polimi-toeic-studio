import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, type Schema, type Part } from '@google/genai';
import type { ThinkingLevelSetting } from '../../shared/types';
import { getServerGeminiApiKey, logTokenTelemetry } from '../../server/db';

// Per-1M token pricing estimates (with 90% discount on implicitly cached input tokens!)
const MODEL_RATES_USD_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-3.8-flash-lite-tts': { input: 0.12, output: 0.48 },
  'gemini-3.8-flash': { input: 0.25, output: 1.50 },
  'gemini-4-hydrogen': { input: 1.10, output: 6.50 },
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-2.5-pro': { input: 1.25, output: 10.00 },
};

export function estimateCallCostUsd(params: {
  model: string;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  batchDiscount?: boolean;
}): number {
  const norm = params.model.toLowerCase();
  let rate = { input: 0.25, output: 1.50 };
  for (const [k, v] of Object.entries(MODEL_RATES_USD_PER_1M)) {
    if (norm.includes(k)) {
      rate = v;
      break;
    }
  }

  const uncachedInput = Math.max(0, params.inputTokens - params.cachedInputTokens);
  // Implicit context caching gives ~90% discount on cached prefix tokens
  const inputCost =
    (uncachedInput / 1_000_000) * rate.input +
    (params.cachedInputTokens / 1_000_000) * (rate.input * 0.1);

  // Thinking tokens are billed at output token rates
  const outputCost = ((params.outputTokens + params.thinkingTokens) / 1_000_000) * rate.output;
  const total = (inputCost + outputCost) * (params.batchDiscount ? 0.5 : 1.0);
  return Number(total.toFixed(6));
}

export function getGenAiClient(): GoogleGenAI {
  const apiKey = getServerGeminiApiKey();
  if (!apiKey) {
    const err = new Error(
      'Gemini API Key not configured. Open Settings -> BYOK API Vault to add your key (starter content & deterministic Stage 0 work at $0).'
    ) as Error & { code?: string };
    err.code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

export function mapThinkingLevel(level: ThinkingLevelSetting): ThinkingLevel {
  switch (level) {
    case 'minimal':
      return ThinkingLevel.MINIMAL;
    case 'low':
      return ThinkingLevel.LOW;
    case 'medium':
      return ThinkingLevel.MEDIUM;
    case 'high':
      return ThinkingLevel.HIGH;
    default:
      return ThinkingLevel.LOW;
  }
}

const FALLBACK_THINKING_BUDGET: Record<ThinkingLevelSetting, number> = {
  minimal: 0,
  low: 512,
  medium: 2048,
  high: 8192,
};

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export async function runStructuredAgentCall<T>(params: {
  purpose: string;
  stage: string;
  model: string;
  thinkingLevel: ThinkingLevelSetting;
  systemInstruction: string;
  contents: Part[] | string;
  responseSchema: Schema;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  fallbackModel?: string;
}): Promise<{
  data: T;
  modelUsed: string;
  inputTokens: number;
  cachedInputTokens: number;
  thinkingTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}> {
  const ai = getGenAiClient();
  const t0 = Date.now();
  const timeoutMs = params.timeoutMs ?? 20_000;
  let activeModel = params.model;
  let activeThinking = params.thinkingLevel;

  const invokeOnce = async (model: string, thinkingLevel: ThinkingLevelSetting, ms: number) => {
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          abortSignal: AbortSignal.timeout(ms),
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          temperature: params.temperature ?? 0.2,
          ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
          thinkingConfig: {
            thinkingLevel: mapThinkingLevel(thinkingLevel),
          },
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      // Graceful fallback if user customized Settings to an older Gemini 2.5 model using thinkingBudget
      if (/thinkingLevel|thinking_level/i.test(msg)) {
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            abortSignal: AbortSignal.timeout(ms),
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            temperature: params.temperature ?? 0.2,
            thinkingConfig: {
              thinkingBudget: FALLBACK_THINKING_BUDGET[thinkingLevel],
            },
          },
        });
      }
      throw err;
    }
  };

  let response;
  try {
    response = await invokeOnce(activeModel, activeThinking, timeoutMs);
  } catch (err: unknown) {
    const isTimeoutOrBusy =
      err instanceof Error &&
      (err.name === 'TimeoutError' ||
        err.name === 'AbortError' ||
        /timeout|aborted|503|429|overloaded|unavailable/i.test(err.message));
    if (isTimeoutOrBusy && params.fallbackModel && params.fallbackModel !== activeModel) {
      console.warn(
        `[${params.stage}] ${activeModel} slow/busy after ${Date.now() - t0}ms — falling back to ${params.fallbackModel}`
      );
      activeModel = params.fallbackModel;
      activeThinking = 'low';
      response = await invokeOnce(activeModel, activeThinking, 18_000);
    } else {
      throw err;
    }
  }

  const latencyMs = Date.now() - t0;
  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  const cachedInputTokens = usage?.cachedContentTokenCount ?? 0;
  const thinkingTokens = usage?.thoughtsTokenCount ?? 0;
  const outputTokens = usage?.candidatesTokenCount ?? 0;

  const costUsd = estimateCallCostUsd({
    model: activeModel,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
  });

  logTokenTelemetry({
    purpose: params.purpose,
    stage: params.stage,
    modelName: activeModel,
    thinkingLevel: activeThinking,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
    costUsd,
    cacheHit: 0,
  });

  const rawText = response.text || '{}';
  const data = JSON.parse(rawText) as T;

  return {
    data,
    modelUsed: activeModel,
    inputTokens,
    cachedInputTokens,
    thinkingTokens,
    outputTokens,
    costUsd,
    latencyMs,
  };
}
