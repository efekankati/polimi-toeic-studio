import type { ToeicAccent } from '../../shared/types';

// Safari-first MIME negotiation for MediaRecorder
const SAFARI_MIME_CANDIDATES = [
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/aac',
  'audio/webm;codecs=opus',
  'audio/webm',
];

let sharedAudioCtx: AudioContext | null = null;
let sharedHtmlAudio: HTMLAudioElement | null = null;
let htmlAudioUnlocked = false;

// 1-sample silent WAV data URI to unlock HTMLAudioElement inside iOS Safari tap gestures
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function getNegotiatedRecorderMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return 'audio/mp4';
  }
  for (const mime of SAFARI_MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Unlocks Web Audio & HTMLAudioElement playback on iOS Safari during a user tap gesture.
 */
export function unlockSafariAudio(): void {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Ctx) {
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
  }
  if (!sharedHtmlAudio) {
    sharedHtmlAudio = new Audio();
    sharedHtmlAudio.setAttribute('playsinline', 'true');
  }
  if (!htmlAudioUnlocked && sharedHtmlAudio) {
    htmlAudioUnlocked = true;
    try {
      sharedHtmlAudio.src = SILENT_WAV_DATA_URI;
      sharedHtmlAudio.volume = 0.01;
      const p = sharedHtmlAudio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (sharedHtmlAudio) {
            sharedHtmlAudio.pause();
            sharedHtmlAudio.volume = 1;
          }
        }).catch(() => {
          htmlAudioUnlocked = false;
        });
      }
    } catch {
      htmlAudioUnlocked = false;
    }
  }
}

export function playExamBeep(freq = 880, durationSec = 0.18): void {
  if (typeof window === 'undefined') return;
  try {
    unlockSafariAudio();
    if (!sharedAudioCtx) return;
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio context errors before gesture
  }
}

export interface RecordedAudioResult {
  blob: Blob;
  base64: string;
  objectUrl: string;
  mimeType: string;
  durationSec: number;
  rmsDb: number;
  silenceRatio: number;
  clippingDetected: boolean;
}

export class SafariAudioRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private startedAt = 0;
  private rafId: number | null = null;
  private analyser: AnalyserNode | null = null;

  private totalFrames = 0;
  private silentFrames = 0;
  private rmsAccumulator = 0;
  private clippingDetected = false;

  async start(onWaveform?: (bars: number[]) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        'Microphone API blocked. On iPhone Safari over Wi-Fi, open the HTTPS URL (npm run dev:https) so iOS enables microphone permissions.'
      );
    }

    unlockSafariAudio();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const mimeType = getNegotiatedRecorderMimeType();
    this.recorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType })
      : new MediaRecorder(this.stream);

    this.chunks = [];
    this.totalFrames = 0;
    this.silentFrames = 0;
    this.rmsAccumulator = 0;
    this.clippingDetected = false;
    this.startedAt = performance.now();

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    // Attach Web Audio Analyser for live waveform & Stage 0 acoustic metrics
    if (sharedAudioCtx) {
      const source = sharedAudioCtx.createMediaStreamSource(this.stream);
      this.analyser = sharedAudioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      source.connect(this.analyser);

      const timeData = new Uint8Array(this.analyser.fftSize);
      const freqData = new Uint8Array(this.analyser.frequencyBinCount);

      const sampleLoop = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(timeData);
        this.analyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const centered = (timeData[i] - 128) / 128;
          if (Math.abs(centered) >= 0.98) this.clippingDetected = true;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        this.totalFrames++;
        this.rmsAccumulator += rms;
        if (rms < 0.015) this.silentFrames++;

        if (onWaveform) {
          const bars = Array.from({ length: 24 }, (_, idx) => {
            const v = freqData[idx % freqData.length] / 255;
            return Math.max(0.12, Math.min(1, v * 1.25));
          });
          onWaveform(bars);
        }

        this.rafId = requestAnimationFrame(sampleLoop);
      };
      this.rafId = requestAnimationFrame(sampleLoop);
    }

    this.recorder.start(250);
  }

  async stop(): Promise<RecordedAudioResult> {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.analyser = null;

    if (!this.recorder) {
      throw new Error('Recorder was not started.');
    }

    const durationSec = Math.max(0.1, (performance.now() - this.startedAt) / 1000);
    const activeRecorder = this.recorder;

    const blob = await new Promise<Blob>((resolve) => {
      activeRecorder.onstop = () => {
        const finalMime = activeRecorder.mimeType || 'audio/mp4';
        resolve(new Blob(this.chunks, { type: finalMime }));
      };
      if (activeRecorder.state !== 'inactive') {
        activeRecorder.stop();
      } else {
        resolve(new Blob(this.chunks, { type: activeRecorder.mimeType || 'audio/mp4' }));
      }
    });

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }

    const base64 = await blobToBase64(blob);
    const avgRms = this.totalFrames > 0 ? this.rmsAccumulator / this.totalFrames : 0.05;
    const rmsDb = 20 * Math.log10(Math.max(0.0001, avgRms));
    const silenceRatio = this.totalFrames > 0 ? this.silentFrames / this.totalFrames : 0.2;

    return {
      blob,
      base64,
      objectUrl: URL.createObjectURL(blob),
      mimeType: blob.type || 'audio/mp4',
      durationSec,
      rmsDb,
      silenceRatio,
      clippingDetected: this.clippingDetected,
    };
  }

  cancel(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const comma = dataUrl.indexOf(',');
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const ACCENT_BCP47: Record<ToeicAccent, string> = {
  US: 'en-US',
  UK: 'en-GB',
  AU: 'en-AU',
  CA: 'en-CA',
};

let activeAudioEl: HTMLAudioElement | null = null;
let playbackToken = 0;
let activeAbortController: AbortController | null = null;

function speakWithWebSpeech(
  script: string,
  accent: ToeicAccent,
  signal: AbortSignal
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(safetyTimer);
      resolve(ok);
    };

    // Safety timeout in case a browser speech engine hangs without firing onend
    const safetyTimer = setTimeout(() => finish(true), Math.max(8000, script.length * 120));

    const startSpeech = () => {
      if (signal.aborted) {
        finish(false);
        return;
      }
      const cleanScript = script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '').trim();
      if (!cleanScript) {
        finish(false);
        return;
      }
      const utter = new SpeechSynthesisUtterance(cleanScript);
      const lang = ACCENT_BCP47[accent || 'US'];
      utter.lang = lang;
      utter.rate = 0.96;
      const voices = window.speechSynthesis.getVoices() || [];
      const match =
        voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (match) utter.voice = match;
      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);
      signal.addEventListener(
        'abort',
        () => {
          window.speechSynthesis.cancel();
          finish(false);
        },
        { once: true }
      );
      window.speechSynthesis.speak(utter);
    };

    // Chromium/Edge drop utterances if speak() is called synchronously right after cancel()
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      const t = setTimeout(startSpeech, 50);
      signal.addEventListener('abort', () => clearTimeout(t), { once: true });
    } else {
      startSpeech();
    }
  });
}

function playHtmlAudioUrl(url: string, signal: AbortSignal): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const audio = sharedHtmlAudio || new Audio();
    audio.setAttribute('playsinline', 'true');
    audio.volume = 1;
    audio.src = url;
    activeAudioEl = audio;

    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve(ok);
    };

    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    signal.addEventListener(
      'abort',
      () => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
        done(false);
      },
      { once: true }
    );

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => done(false));
    }
  });
}

/**
 * Speaks a script via cached/HD Gemini TTS audio URL if available (or synthesized on demand when `useHdTts` is true),
 * falling back cleanly to browser Web Speech API with multi-accent (US/UK/AU/CA) voice selection if HD TTS fails
 * or if browser autoplay blocks the delayed HTMLAudioElement.
 * Supports `repeatCount = 2` for Speaking Q10, and immediate cancellation via `stopAllSpeech()`.
 */
export async function playPromptOrScript(params: {
  audioUrl?: string | null;
  script: string;
  accent?: ToeicAccent;
  repeatCount?: number;
  useHdTts?: boolean;
}): Promise<{ audioUrl?: string; usedFallback?: boolean; error?: string }> {
  stopAllSpeech();
  const myToken = ++playbackToken;
  const controller = new AbortController();
  activeAbortController = controller;

  let resolvedUrl = params.audioUrl || null;
  let ttsFetchError: string | undefined;
  if (!resolvedUrl && params.useHdTts && params.script.trim()) {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: params.script,
          accent: params.accent || 'US',
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { audioUrl?: string };
        if (data.audioUrl) resolvedUrl = data.audioUrl;
      } else {
        const errBody = await res.json().catch(() => ({}));
        ttsFetchError = (errBody as { error?: string }).error || `TTS HTTP ${res.status}`;
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        ttsFetchError = err instanceof Error ? err.message : 'TTS request failed';
      }
    }
  }

  if (playbackToken !== myToken) {
    return { audioUrl: resolvedUrl || undefined };
  }

  const repeats = params.repeatCount || 1;
  let usedFallback = false;

  for (let r = 0; r < repeats; r++) {
    if (playbackToken !== myToken) break;
    if (r > 0) {
      await new Promise<void>((res) => {
        const timer = setTimeout(res, 1500);
        controller.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            res();
          },
          { once: true }
        );
      });
      if (playbackToken !== myToken) break;
    }

    let played = false;
    if (resolvedUrl) {
      played = await playHtmlAudioUrl(resolvedUrl, controller.signal);
    }

    if (!played && playbackToken === myToken && !controller.signal.aborted) {
      usedFallback = true;
      await speakWithWebSpeech(params.script, params.accent || 'US', controller.signal);
    }
  }

  return {
    audioUrl: resolvedUrl || undefined,
    usedFallback,
    error: usedFallback ? ttsFetchError : undefined,
  };
}

export function stopAllSpeech(): void {
  playbackToken++;
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.removeAttribute('src');
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
