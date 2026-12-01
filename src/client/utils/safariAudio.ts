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

/**
 * Speaks a script via cached/HD Gemini TTS audio URL if available (or synthesized on demand when `useHdTts` is true),
 * falling back cleanly to browser Web Speech API with multi-accent (US/UK/AU/CA) voice selection.
 * Supports `repeatCount = 2` for Speaking Q10, and immediate cancellation via `stopAllSpeech()`.
 */
export async function playPromptOrScript(params: {
  audioUrl?: string | null;
  script: string;
  accent?: ToeicAccent;
  repeatCount?: number;
  useHdTts?: boolean;
}): Promise<{ audioUrl?: string }> {
  stopAllSpeech();
  const myToken = ++playbackToken;
  const controller = new AbortController();
  activeAbortController = controller;

  let resolvedUrl = params.audioUrl || null;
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
      }
    } catch {
      // Fall back to Web Speech API if TTS request fails or is aborted
    }
  }

  if (playbackToken !== myToken) {
    return { audioUrl: resolvedUrl || undefined };
  }

  const repeats = params.repeatCount || 1;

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

    if (resolvedUrl) {
      await new Promise<void>((resolve) => {
        const audio = new Audio(resolvedUrl!);
        activeAudioEl = audio;
        const done = () => {
          if (activeAudioEl === audio) activeAudioEl = null;
          resolve();
        };
        audio.onended = done;
        audio.onerror = done;
        controller.signal.addEventListener(
          'abort',
          () => {
            audio.pause();
            audio.currentTime = 0;
            done();
          },
          { once: true }
        );
        audio.play().catch(done);
      });
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        window.speechSynthesis.cancel();
        const cleanScript = params.script.replace(/\b(Woman|Man)\s*(\([A-Z]{2}\))?:/gi, '');
        const utter = new SpeechSynthesisUtterance(cleanScript);
        const lang = ACCENT_BCP47[params.accent || 'US'];
        utter.lang = lang;
        utter.rate = 0.96;
        const voices = window.speechSynthesis.getVoices() || [];
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
        if (match) utter.voice = match;
        const done = () => resolve();
        utter.onend = done;
        utter.onerror = done;
        controller.signal.addEventListener(
          'abort',
          () => {
            window.speechSynthesis.cancel();
            done();
          },
          { once: true }
        );
        window.speechSynthesis.speak(utter);
      });
    }
  }

  return { audioUrl: resolvedUrl || undefined };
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
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
