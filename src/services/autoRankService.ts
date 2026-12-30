import {
  ApiStrength,
  CategoryRankScore,
  RouterApiEntry,
} from '../types/studio';

/**
 * Quota-friendly deterministic auto-ranking:
 * - Max 3 very short questions per category with known answers.
 * - Zero AI judges by default (100% local deterministic graders).
 * - Strict output token caps (32 tokens normally, 64 for short code snippets).
 * - Lazy execution: only runs on first use of a category when >= 2 ready APIs compete.
 * - Cached per (api.id, api.model, category) until the model changes.
 * - Continuously refined from real usage outcomes & latency.
 */

export interface BenchmarkQuestion {
  prompt: string;
  maxOutputTokens: number;
  check: (reply: string) => boolean;
}

export const BENCHMARK_SUITE: Record<ApiStrength, BenchmarkQuestion[]> = {
  fastChat: [
    {
      prompt: 'Reply with ONLY the word: OK',
      maxOutputTokens: 16,
      check: (r) => /\bok\b/i.test(r.trim()),
    },
    {
      prompt: 'What is 14 + 27? Reply with digits only.',
      maxOutputTokens: 16,
      check: (r) => r.replace(/[^0-9]/g, '') === '41',
    },
    {
      prompt: 'Translate "مرحبا" to English. One word only.',
      maxOutputTokens: 16,
      check: (r) => /\b(hello|hi|welcome|hey)\b/i.test(r),
    },
  ],
  code: [
    {
      prompt: 'Write ONLY a JS arrow function named add taking (a, b) and returning their sum.',
      maxOutputTokens: 48,
      check: (r) => /\badd\b/.test(r) && /=>/.test(r) && /\+/.test(r),
    },
    {
      prompt: 'Output ONLY valid JSON: {"ok":true,"n":3}',
      maxOutputTokens: 32,
      check: (r) => {
        const cleaned = r.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
        try {
          const parsed = JSON.parse(cleaned) as { ok?: unknown; n?: unknown };
          return parsed.ok === true && parsed.n === 3;
        } catch {
          return false;
        }
      },
    },
    {
      prompt: 'HTTP status code for Not Found? Digits only.',
      maxOutputTokens: 16,
      check: (r) => r.replace(/[^0-9]/g, '') === '404',
    },
  ],
  reasoning: [
    {
      prompt: 'Bat and ball cost $1.10. Bat costs $1 more than ball. Ball price in cents? Digits only.',
      maxOutputTokens: 16,
      check: (r) => /(?:^|\D)5(?:\D|$)/.test(r.trim()),
    },
    {
      prompt: 'All A are B. All B are C. Are all A also C? Reply YES or NO only.',
      maxOutputTokens: 16,
      check: (r) => /\byes\b/i.test(r) && !/\bno\b/i.test(r),
    },
    {
      prompt: '5 machines make 5 parts in 5 min. Minutes for 100 machines to make 100 parts? Digits only.',
      maxOutputTokens: 16,
      check: (r) => /(?:^|\D)5(?:\D|$)/.test(r.trim()),
    },
  ],
  longContext: [
    {
      prompt: 'Notes:\nA=12\nB=47\nCODE=K7M2\nD=89\nReply with CODE value only.',
      maxOutputTokens: 16,
      check: (r) => /K7M2/i.test(r),
    },
    {
      prompt: 'Items: pen, cup, book, lamp. How many items? Digits only.',
      maxOutputTokens: 16,
      check: (r) => r.replace(/[^0-9]/g, '') === '4',
    },
    {
      prompt: 'Log:\n[1] start\n[2] warn\n[3] ok\nWhat is the last status word only?',
      maxOutputTokens: 16,
      check: (r) => /\bok\b/i.test(r.trim()),
    },
  ],
  vision: [
    {
      prompt: 'Return ONLY the hex color code for pure red.',
      maxOutputTokens: 16,
      check: (r) => /#?ff0000\b/i.test(r),
    },
    {
      prompt: 'For a 16:9 image 1920px wide, height in px? Digits only.',
      maxOutputTokens: 16,
      check: (r) => r.replace(/[^0-9]/g, '') === '1080',
    },
    {
      prompt: 'Output ONLY valid JSON with key "boxes" as an empty array.',
      maxOutputTokens: 24,
      check: (r) => {
        const cleaned = r.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
        try {
          const parsed = JSON.parse(cleaned) as { boxes?: unknown };
          return Array.isArray(parsed.boxes) && parsed.boxes.length === 0;
        } catch {
          return false;
        }
      },
    },
  ],
};

// Track in-flight lazy benchmarks so concurrent turns never duplicate calls
const inFlightBenchmarks = new Set<string>();

export function getCachedCategoryRank(
  api: RouterApiEntry,
  category: ApiStrength,
): CategoryRankScore | null {
  const entry = api.autoRank?.[category];
  if (!entry) return null;
  // Auto-invalidate whenever the API's selected model changes
  if (entry.model !== api.model) return null;
  return entry;
}

export function needsLazyBenchmark(
  api: RouterApiEntry,
  category: ApiStrength,
): boolean {
  const cached = getCachedCategoryRank(api, category);
  if (cached && cached.benchAt !== undefined) return false;
  const lockKey = `${api.id}::${api.model}::${category}`;
  return !inFlightBenchmarks.has(lockKey);
}

export function computeBlendedScore(params: {
  benchScore?: number;
  usageCount: number;
  usageSuccess: number;
  avgLatencyMs?: number;
}): number {
  const { benchScore, usageCount, usageSuccess, avgLatencyMs } = params;

  let usageScore: number | undefined;
  if (usageCount > 0) {
    const reliability = (usageSuccess / usageCount) * 100;
    const latencyBonus =
      typeof avgLatencyMs === 'number'
        ? avgLatencyMs <= 2000
          ? 100
          : avgLatencyMs >= 15000
            ? 30
            : Math.round(100 - ((avgLatencyMs - 2000) / 13000) * 70)
        : 70;
    usageScore = Math.round(reliability * 0.8 + latencyBonus * 0.2);
  }

  if (typeof benchScore === 'number' && typeof usageScore === 'number') {
    // Gradually shift weight toward real usage as samples accumulate (up to 75% at 10+ uses)
    const usageWeight = Math.min(0.75, usageCount / 10);
    return Math.round(benchScore * (1 - usageWeight) + usageScore * usageWeight);
  }
  if (typeof usageScore === 'number') return usageScore;
  if (typeof benchScore === 'number') return Math.round(benchScore);
  return 0;
}

export function applyBenchmarkResult(
  api: RouterApiEntry,
  category: ApiStrength,
  passed: number,
  total: number,
  avgLatencyMs?: number,
): Partial<RouterApiEntry> {
  const existing = getCachedCategoryRank(api, category);
  const benchScore = total > 0 ? Math.round((passed / total) * 100) : 0;
  const usageCount = existing?.usageCount ?? 0;
  const usageSuccess = existing?.usageSuccess ?? 0;
  const mergedLatency =
    existing?.avgLatencyMs && avgLatencyMs
      ? Math.round(existing.avgLatencyMs * 0.7 + avgLatencyMs * 0.3)
      : avgLatencyMs ?? existing?.avgLatencyMs;

  const nextEntry: CategoryRankScore = {
    model: api.model,
    benchScore,
    benchPassed: passed,
    benchTotal: total,
    benchAt: Date.now(),
    usageCount,
    usageSuccess,
    avgLatencyMs: mergedLatency,
    score: computeBlendedScore({
      benchScore,
      usageCount,
      usageSuccess,
      avgLatencyMs: mergedLatency,
    }),
    lastUpdatedAt: Date.now(),
  };

  return {
    autoRank: {
      ...(api.autoRank || {}),
      [category]: nextEntry,
    },
  };
}

export function applyUsageOutcome(
  api: RouterApiEntry,
  category: ApiStrength,
  succeeded: boolean,
  latencyMs: number,
): Partial<RouterApiEntry> {
  const existing = getCachedCategoryRank(api, category);
  const usageCount = (existing?.usageCount ?? 0) + 1;
  const usageSuccess = (existing?.usageSuccess ?? 0) + (succeeded ? 1 : 0);
  const avgLatencyMs =
    existing?.avgLatencyMs
      ? Math.round(existing.avgLatencyMs * 0.7 + latencyMs * 0.3)
      : Math.round(latencyMs);

  const nextEntry: CategoryRankScore = {
    model: api.model,
    benchScore: existing?.benchScore,
    benchPassed: existing?.benchPassed,
    benchTotal: existing?.benchTotal,
    benchAt: existing?.benchAt,
    usageCount,
    usageSuccess,
    avgLatencyMs,
    score: computeBlendedScore({
      benchScore: existing?.benchScore,
      usageCount,
      usageSuccess,
      avgLatencyMs,
    }),
    lastUpdatedAt: Date.now(),
  };

  return {
    autoRank: {
      ...(api.autoRank || {}),
      [category]: nextEntry,
    },
  };
}

export function pruneStaleAutoRank(
  autoRank: RouterApiEntry['autoRank'],
  currentModel: string,
): RouterApiEntry['autoRank'] {
  if (!autoRank) return undefined;
  const next: Partial<Record<ApiStrength, CategoryRankScore>> = {};
  for (const [cat, entry] of Object.entries(autoRank) as Array<[ApiStrength, CategoryRankScore | undefined]>) {
    if (entry && entry.model === currentModel) {
      next[cat] = entry;
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export async function runLazyCategoryBenchmark(params: {
  api: RouterApiEntry;
  category: ApiStrength;
  signal?: AbortSignal;
}): Promise<{
  skipped?: boolean;
  aborted?: boolean;
  passed: number;
  total: number;
  avgLatencyMs: number;
  stopReason?: 'quota' | 'auth' | 'error';
}> {
  const { api, category, signal } = params;
  const lockKey = `${api.id}::${api.model}::${category}`;

  if (inFlightBenchmarks.has(lockKey)) {
    return { skipped: true, passed: 0, total: 0, avgLatencyMs: 0 };
  }

  const questions = (BENCHMARK_SUITE[category] || BENCHMARK_SUITE.fastChat).slice(0, 3);
  inFlightBenchmarks.add(lockKey);

  let passed = 0;
  let total = 0;
  let latencySum = 0;
  let stopReason: 'quota' | 'auth' | 'error' | undefined;

  try {
    for (const q of questions) {
      if (signal?.aborted) {
        return { aborted: true, passed, total, avgLatencyMs: total ? Math.round(latencySum / total) : 0 };
      }

      const start = Date.now();
      const qController = new AbortController();
      const timer = setTimeout(() => qController.abort(), 12_000);
      const onParent = () => qController.abort();
      signal?.addEventListener('abort', onParent, { once: true });

      try {
        const res = await fetch('/api/router/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-provider-api-key': api.key.trim(),
          },
          signal: qController.signal,
          body: JSON.stringify({
            provider: api.provider,
            baseUrl: api.baseUrl.trim() || undefined,
            model: api.model.trim(),
            messages: [{ role: 'user', content: q.prompt }],
            systemInstruction: 'Answer concisely and follow the exact output format requested.',
            temperature: 0,
            maxOutputTokens: q.maxOutputTokens,
            safetySettings: [],
            stream: false,
          }),
        });

        if (!res.ok) {
          if (res.status === 429) stopReason = 'quota';
          else if (res.status === 401 || res.status === 403) stopReason = 'auth';
          else stopReason = 'error';
          break; // Stop immediately to preserve quota!
        }

        const data = (await res.json()) as { text?: string };
        const reply = String(data?.text || '');
        latencySum += Date.now() - start;
        total += 1;
        if (q.check(reply)) passed += 1;
      } catch {
        stopReason = signal?.aborted ? undefined : 'error';
        break;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onParent);
      }
    }

    return {
      passed,
      total,
      avgLatencyMs: total > 0 ? Math.round(latencySum / total) : 0,
      stopReason,
    };
  } finally {
    inFlightBenchmarks.delete(lockKey);
  }
}
