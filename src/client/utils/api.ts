import type {
  AppSettings,
  LRPart,
  LRStimulusGroup,
  SpeakingTaskSpec,
  WritingTaskSpec,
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
  network: { lanIps: string[]; apiPort: number; httpsPort: number; clientPort: number };
}

export const clientApi = {
  getBootstrap: () => apiFetch<BootstrapResponse>('/api/bootstrap'),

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
  }) => {
    const q = new URLSearchParams();
    if (options?.part) q.set('part', String(options.part));
    if (options?.fullMock) q.set('fullMock', '1');
    if (options?.preset) q.set('preset', options.preset);
    if (options?.parts?.length) q.set('parts', options.parts.join(','));
    if (options?.count) q.set('count', String(options.count));
    return apiFetch<{ groups: LRStimulusGroup[] }>(`/api/bank/lr?${q.toString()}`);
  },

  getSpeakingBank: () => apiFetch<{ tasks: SpeakingTaskSpec[] }>('/api/bank/speaking'),

  getWritingBank: () => apiFetch<{ tasks: WritingTaskSpec[] }>('/api/bank/writing'),

  getTengBank: () => apiFetch<{ questions: TengQuestion[] }>('/api/bank/teng'),

  submitLrAttempt: (payload: {
    mode: 'drill' | 'mock';
    answers: Record<string, number>;
    questions: Array<Record<string, unknown>>;
  }) =>
    apiFetch<{
      ok: boolean;
      attemptId: string;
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

  submitTengAttempt: (rawCorrect: number, total: number) =>
    apiFetch<{ ok: boolean; passedOfa: boolean }>('/api/teng/submit', {
      method: 'POST',
      body: JSON.stringify({ rawCorrect, total }),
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

  evaluateWriting: (payload: { taskId: string; text: string; isFullMock?: boolean }) =>
    apiFetch<{ ok: boolean; evaluation: MultiAgentEvaluation }>('/api/evaluate/writing', {
      method: 'POST',
      body: JSON.stringify(payload),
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
};
