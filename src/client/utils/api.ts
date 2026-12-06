import type {
  AppSettings,
  LRPart,
  LRStimulusGroup,
  SpeakingTaskSpec,
  WritingTaskSpec,
  WritingQ8Ideas,
  WritingQ8Mode,
  TengQuestion,
  MultiAgentEvaluation,
  SrsMistakeCard,
  ToeicAccent,
} from '../../shared/types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      stage0?: unknown;
    };
    err.code = body.code;
    err.stage0 = body.stage0;
    throw err;
  }
  return body as T;
}

export interface TestAttemptSummary {
  partKey: string;
  attemptsCount: number;
  bestScore: number;
  maxScore: number;
  lastScore: number;
  lastTakenAt: string;
  listeningScaled?: number | null;
  readingScaled?: number | null;
  lrScore?: number | null;
  speakingScore?: number | null;
  writingScore?: number | null;
  tengScore?: number | null;
  passed?: boolean;
}

export interface BootstrapResponse {
  settings: AppSettings;
  dashboard: {
    rollingScores: {
      lrTotal: number;
      listening: number;
      reading: number;
      swTotal: number;
      speaking: number;
      writing: number;
      bestTeng: number;
      totalAttempts: number;
    };
    radar: Array<{ bucketKey: string; attemptsCount: number; accuracyPct: number }>;
    costTracker: {
      totalCostUsd: number;
      runningMonthlyUsd: number;
      avgCostPerGradedTaskUsd: number;
      implicitCacheHitRatePct: number;
      dedupSavesCount: number;
      inputTokens: number;
      cachedInputTokens: number;
      thinkingTokens: number;
      outputTokens: number;
      recentTelemetry: Array<Record<string, unknown>>;
    };
    recentAttempts: Array<Record<string, unknown>>;
    recentEvaluations: MultiAgentEvaluation[];
  };
  srsSummary: { total: number; dueCount: number };
  activeCheckpoints: Array<{
    sessionKey: string;
    moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
    label: string;
    routeMeta: Record<string, unknown>;
    updatedAt: string;
  }>;
  testSummaries?: Record<string, TestAttemptSummary>;
  progressResetEpoch?: number;
  network: { lanIps: string[]; apiPort: number; httpsPort: number; clientPort: number };
}

export const clientApi = {
  getBootstrap: () => apiFetch<BootstrapResponse>('/api/bootstrap'),

  resetProgress: () =>
    apiFetch<{ ok: boolean }>('/api/progress/reset', {
      method: 'POST',
    }),

  updateSettings: (patch: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; settings: AppSettings }>('/api/settings', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),

  testApiKey: (geminiApiKey?: string) =>
    apiFetch<{ ok: boolean; modelTested: string; sampleReply: string; settings: AppSettings }>(
      '/api/settings/test-key',
      {
        method: 'POST',
        body: JSON.stringify({ geminiApiKey }),
      }
    ),

  getLrBank: (options?: {
    part?: number;
    fullMock?: boolean;
    preset?: string;
    parts?: number[];
    count?: number;
    testNumber?: number;
  }) => {
    const q = new URLSearchParams();
    if (options?.part) q.set('part', String(options.part));
    if (options?.fullMock) q.set('fullMock', '1');
    if (options?.preset) q.set('preset', options.preset);
    if (options?.parts?.length) q.set('parts', options.parts.join(','));
    if (options?.count) q.set('count', String(options.count));
    if (options?.testNumber) q.set('testNumber', String(options.testNumber));
    return apiFetch<{ groups: LRStimulusGroup[]; testNumber?: number }>(`/api/bank/lr?${q.toString()}`);
  },

  getSpeakingBank: (testNumber?: number, mode?: string) => {
    const params = new URLSearchParams();
    if (testNumber) params.set('testNumber', String(testNumber));
    if (mode) params.set('mode', mode);
    const q = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<{ tasks: SpeakingTaskSpec[]; testNumber?: number }>(`/api/bank/speaking${q}`);
  },

  getWritingBank: (testNumber?: number, mode?: string) => {
    const params = new URLSearchParams();
    if (testNumber) params.set('testNumber', String(testNumber));
    if (mode) params.set('mode', mode);
    const q = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<{ tasks: WritingTaskSpec[]; testNumber?: number }>(`/api/bank/writing${q}`);
  },

  getTengBank: (testNumber?: number) => {
    const q = testNumber ? `?testNumber=${testNumber}` : '';
    return apiFetch<{ questions: TengQuestion[]; testNumber?: number }>(`/api/bank/teng${q}`);
  },

  getAttemptSummary: (partKey: string) =>
    apiFetch<{ summary: TestAttemptSummary | null }>(
      `/api/attempts/summary?partKey=${encodeURIComponent(partKey)}`
    ),

  submitLrAttempt: (payload: {
    mode: 'drill' | 'mini' | 'mock';
    testNumber?: number;
    preset?: string;
    answers: Record<string, number>;
    questions: Array<Record<string, unknown>>;
  }) =>
    apiFetch<{
      ok: boolean;
      attemptId: string;
      partKey?: string;
      listeningCorrect: number;
      listeningTotal: number;
      listeningScaled: number | null;
      readingCorrect: number;
      readingTotal: number;
      readingScaled: number | null;
      totalScaled: number;
    }>('/api/lr/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitTengAttempt: (rawCorrect: number, total: number, testNumber?: number) =>
    apiFetch<{ ok: boolean; partKey?: string; passedOfa: boolean }>('/api/teng/submit', {
      method: 'POST',
      body: JSON.stringify({ rawCorrect, total, testNumber }),
    }),

  submitSpeakingAttempt: (payload: {
    mode: 'mock' | 'mini';
    testNumber?: number;
    scaledScore: number;
    rawScore?: number;
    maxRawScore?: number;
  }) =>
    apiFetch<{ ok: boolean; partKey?: string }>('/api/speaking/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitWritingAttempt: (payload: {
    mode: 'mock' | 'mini';
    testNumber?: number;
    scaledScore: number;
    rawScore?: number;
    maxRawScore?: number;
  }) =>
    apiFetch<{ ok: boolean; partKey?: string }>('/api/writing/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitCompleteAttempt: (payload: {
    testNumber: number;
    variant?: 'full' | 'mini30';
    lrScore: number;
    listeningScaled?: number | null;
    readingScaled?: number | null;
    speakingScore: number;
    writingScore: number;
    tengScore: number;
  }) =>
    apiFetch<{ ok: boolean; partKey: string; combinedScaled: number }>('/api/complete/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  evaluateSpeaking: (payload: {
    taskId: string;
    audioBase64: string;
    mimeType: string;
    durationSec: number;
    rmsDb: number;
    silenceRatio: number;
    clippingDetected: boolean;
    isFullMock?: boolean;
  }) =>
    apiFetch<{ ok: boolean; evaluation: MultiAgentEvaluation }>('/api/evaluate/speaking', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  evaluateWriting: (payload: {
    taskId: string;
    text: string;
    isFullMock?: boolean;
    writingMode?: WritingQ8Mode;
  }) =>
    apiFetch<{ ok: boolean; evaluation: MultiAgentEvaluation }>('/api/evaluate/writing', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWritingIdeas: (taskId: string) =>
    apiFetch<{ ok: boolean; ideas: WritingQ8Ideas }>('/api/writing/ideas', {
      method: 'POST',
      body: JSON.stringify({ taskId }),
    }),

  synthesizeTts: (script: string, accent: ToeicAccent = 'US') =>
    apiFetch<{ ok: boolean; audioUrl: string; fromCache: boolean }>('/api/tts', {
      method: 'POST',
      body: JSON.stringify({ script, accent }),
    }),

  generateLrDrill: (part: LRPart, topic = '') =>
    apiFetch<{ ok: boolean; groups: LRStimulusGroup[] }>('/api/generate/lr', {
      method: 'POST',
      body: JSON.stringify({ part, topic }),
    }),

  getSrsCards: () => apiFetch<{ cards: SrsMistakeCard[] }>('/api/srs'),

  reviewSrsCard: (cardId: number, rating: 'again' | 'hard' | 'good' | 'easy') =>
    apiFetch<{ ok: boolean; cards: SrsMistakeCard[] }>(`/api/srs/${cardId}/review`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }),

  getCheckpoint: (key: string) =>
    apiFetch<{
      checkpoint: {
        sessionKey: string;
        moduleKind: string;
        label: string;
        state: Record<string, unknown>;
        updatedAt: string;
      } | null;
    }>(`/api/checkpoints/${encodeURIComponent(key)}`),

  saveCheckpoint: (
    key: string,
    payload: {
      moduleKind: 'lr' | 'writing' | 'speaking' | 'teng';
      label: string;
      state: Record<string, unknown>;
    },
    keepalive = false
  ) =>
    apiFetch<{ ok: boolean }>(`/api/checkpoints/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
      keepalive,
    }),

  deleteCheckpoint: (key: string) =>
    apiFetch<{ ok: boolean; activeCheckpoints: BootstrapResponse['activeCheckpoints'] }>(
      `/api/checkpoints/${encodeURIComponent(key)}`,
      { method: 'DELETE' }
    ),

  unlockPin: (pin: string) =>
    apiFetch<{ ok: boolean; unlocked: boolean }>('/api/auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
};
