import fs from 'node:fs';
import path from 'node:path';
import { Modality } from '@google/genai';
import type { ToeicAccent } from '../../shared/types';
import {
  db,
  TTS_DIR,
  getPublicSettings,
  logTokenTelemetry,
} from '../../server/db';
import {
  fetchCachedTtsFromSupabase,
  syncSaveTtsToSupabase,
} from '../../server/supabaseSync';
import {
  getGenAiClient,
  sha256Hex,
  estimateCallCostUsd,
} from './geminiClient';

// Distinct Gemini prebuilt voices mapped to TOEIC accents
const ACCENT_VOICES: Record<ToeicAccent, { male: string; female: string }> = {
  US: { female: 'Kore', male: 'Puck' },
  UK: { female: 'Aoede', male: 'Charon' },
  AU: { female: 'Zephyr', male: 'Fenrir' },
  CA: { female: 'Leda', male: 'Orus' },
};

/**
 * Wraps raw 24kHz 16-bit mono PCM bytes returned by Gemini TTS into a standard RIFF WAV container
 * so iPhone Safari and desktop browsers play it natively via HTMLAudioElement.
 */
function wrapPcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.byteLength;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Synthesizes TOEIC single-speaker or multi-speaker audio via gemini-3.8-flash-lite-tts
 * and caches the audio file PERMANENTLY on local disk + SQLite so it is never paid for twice.
 */
export async function synthesizeOrGetCachedTts(params: {
  script: string;
  accent?: ToeicAccent;
}): Promise<{ audioUrl: string; fromCache: boolean }> {
  const settings = getPublicSettings();
  const modelName = settings.ttsModel || 'gemini-3.8-flash-lite-tts';
  const accent: ToeicAccent = params.accent || 'US';
  const key = sha256Hex(`tts:${modelName}:${accent}:${params.script.trim()}`);

  const existing = db
    .prepare('SELECT file_name FROM tts_cache WHERE sha256_key = ?')
    .get(key) as { file_name: string } | undefined;

  if (existing) {
    const diskPath = path.join(TTS_DIR, existing.file_name);
    if (fs.existsSync(diskPath) && fs.statSync(diskPath).size > 100) {
      logTokenTelemetry({
        purpose: 'tts_disk_cache_hit',
        stage: 'tts_cache',
        modelName,
        thinkingLevel: 'minimal',
        inputTokens: 0,
        cachedInputTokens: 0,
        thinkingTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        cacheHit: 1,
      });
      return { audioUrl: `/storage/tts/${existing.file_name}`, fromCache: true };
    }
  }

  // Fallback to permanent Supabase TTS cache (survives container restarts & shares across instances at $0)
  const remoteDataUrl = await fetchCachedTtsFromSupabase(key);
  if (remoteDataUrl) {
    const commaIdx = remoteDataUrl.indexOf(',');
    if (commaIdx > 0) {
      const headerPart = remoteDataUrl.slice(0, commaIdx);
      const b64Part = remoteDataUrl.slice(commaIdx + 1);
      const ext = headerPart.includes('mpeg') || headerPart.includes('mp3') ? 'mp3' : 'wav';
      const restoredBuf = Buffer.from(b64Part, 'base64');
      if (restoredBuf.byteLength > 100) {
        const fileName = `${key.slice(0, 24)}.${ext}`;
        fs.writeFileSync(path.join(TTS_DIR, fileName), restoredBuf);
        db.prepare(`
          INSERT OR REPLACE INTO tts_cache (sha256_key, file_name, model_name, accent, byte_size)
          VALUES (?, ?, ?, ?, ?)
        `).run(key, fileName, modelName, accent, restoredBuf.byteLength);
        logTokenTelemetry({
          purpose: 'tts_supabase_cache_hit',
          stage: 'tts_cache',
          modelName,
          thinkingLevel: 'minimal',
          inputTokens: 0,
          cachedInputTokens: 0,
          thinkingTokens: 0,
          outputTokens: 0,
          costUsd: 0,
          cacheHit: 1,
        });
        return { audioUrl: `/storage/tts/${fileName}`, fromCache: true };
      }
    }
  }

  const ai = getGenAiClient();
  const hasWoman = /\bWoman\s*(\([A-Z]{2}\))?:/i.test(params.script);
  const hasMan = /\bMan\s*(\([A-Z]{2}\))?:/i.test(params.script);
  const hasMultiSpeaker = hasWoman && hasMan;
  const voicePair = ACCENT_VOICES[accent] || ACCENT_VOICES.US;

  const singleSpeakerConfig = {
    voiceConfig: {
      prebuiltVoiceConfig: { voiceName: voicePair.female },
    },
  };

  const multiSpeakerConfig = {
    multiSpeakerVoiceConfig: {
      speakerVoiceConfigs: [
        {
          speaker: 'Woman',
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voicePair.female } },
        },
        {
          speaker: 'Man',
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voicePair.male } },
        },
      ],
    },
  };

  // Normalize speaker tags like "Woman (UK):" -> "Woman:" for multiSpeakerVoiceConfig
  // Do NOT prepend spoken exam directions/explanations so audio starts cleanly with the prompt itself
  const normalizedScript = hasMultiSpeaker
    ? params.script.replace(/\b(Woman|Man)\s*\([A-Z]{2}\):/gi, '$1:').trim()
    : params.script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '').trim();

  let response;
  try {
    response = await ai.models.generateContent({
      model: modelName,
      contents: normalizedScript,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: hasMultiSpeaker ? multiSpeakerConfig : singleSpeakerConfig,
      },
    });
  } catch (err) {
    if (!hasMultiSpeaker) throw err;
    // Fallback to single-speaker synthesis if multiSpeakerVoiceConfig rejects a script
    const plainScript = params.script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '').trim();
    response = await ai.models.generateContent({
      model: modelName,
      contents: plainScript,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: singleSpeakerConfig,
      },
    });
  }

  const inlinePart = response.candidates?.[0]?.content?.parts?.find(
    (p) => p.inlineData?.data
  );
  if (!inlinePart?.inlineData?.data) {
    throw new Error('TTS model did not return inline audio bytes.');
  }

  const rawBytes = Buffer.from(inlinePart.inlineData.data, 'base64');
  if (rawBytes.byteLength === 0) {
    throw new Error('TTS model returned empty audio buffer.');
  }
  const mime = (inlinePart.inlineData.mimeType || '').toLowerCase();

  let ext = 'wav';
  let finalBuffer: Buffer = rawBytes;
  if (mime.includes('mp3') || mime.includes('mpeg')) {
    ext = 'mp3';
  } else if (mime.includes('wav')) {
    ext = 'wav';
  } else {
    // Gemini TTS typically returns raw 24kHz PCM ('audio/L16;codec=pcm;rate=24000')
    finalBuffer = wrapPcm16ToWav(rawBytes, 24000);
    ext = 'wav';
  }

  const fileName = `${key.slice(0, 24)}.${ext}`;
  const outPath = path.join(TTS_DIR, fileName);
  fs.writeFileSync(outPath, finalBuffer);

  const usage = response.usageMetadata;
  const inputTokens = usage?.promptTokenCount ?? 0;
  const outputTokens = usage?.candidatesTokenCount ?? 0;
  const costUsd = estimateCallCostUsd({
    model: modelName,
    inputTokens,
    cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
    thinkingTokens: usage?.thoughtsTokenCount ?? 0,
    outputTokens,
  });

  db.prepare(`
    INSERT OR REPLACE INTO tts_cache (sha256_key, file_name, model_name, accent, byte_size)
    VALUES (?, ?, ?, ?, ?)
  `).run(key, fileName, modelName, accent, finalBuffer.byteLength);

  const mimeOut = ext === 'mp3' ? 'audio/mpeg' : 'audio/wav';
  syncSaveTtsToSupabase({
    rawKey: key,
    accent,
    modelName,
    dataUrl: `data:${mimeOut};base64,${finalBuffer.toString('base64')}`,
  });

  logTokenTelemetry({
    purpose: 'tts_synthesis',
    stage: 'tts_generator',
    modelName,
    thinkingLevel: 'minimal',
    inputTokens,
    cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
    thinkingTokens: usage?.thoughtsTokenCount ?? 0,
    outputTokens,
    costUsd,
    cacheHit: 0,
  });

  return { audioUrl: `/storage/tts/${fileName}`, fromCache: false };
}
