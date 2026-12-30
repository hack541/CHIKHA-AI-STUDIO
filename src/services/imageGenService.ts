import {
  GeneratedImageMeta,
  RouterApiEntry,
  RouterLogEntry,
  RuntimeGeminiModel,
} from '../types/studio';
import { createId } from './storageService';
import { getEffectiveApiStatus } from './routerService';
import { saveGeneratedImageBlob } from './imageDbService';

export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

export const IMAGE_ASPECT_RATIOS: ImageAspectRatio[] = ['1:1', '16:9', '9:16', '4:3', '3:4'];

export type ImageGenMethod = 'predict' | 'interactions' | 'openai';

export interface ImageCandidate {
  api: RouterApiEntry;
  modelId: string;
  displayName: string;
  method: ImageGenMethod;
}

const DEFAULT_COOLDOWN_SEC = 60;

function modelSupportsImageGen(model: RuntimeGeminiModel): boolean {
  if (model.supportsImageGeneration) return true;
  const id = (model.id || '').toLowerCase();
  const desc = (model.description || '').toLowerCase();
  return (
    model.supportedGenerationMethods?.includes('predict') ||
    id.includes('imagen') ||
    id.includes('image') ||
    id.includes('nano-banana') ||
    id.includes('flux') ||
    id.includes('dall-e') ||
    id.includes('gpt-image') ||
    desc.includes('image generation')
  );
}

function inferMethod(api: RouterApiEntry, modelId: string, modelMeta?: RuntimeGeminiModel): ImageGenMethod {
  if (api.provider !== 'gemini') return 'openai';
  const lower = modelId.toLowerCase();
  if (modelMeta?.supportedGenerationMethods?.includes('predict') || lower.includes('imagen')) {
    return 'predict';
  }
  return 'interactions';
}

/**
 * Discovers all image-generation-capable models at runtime strictly from the user's configured APIs.
 * Never hardcodes model names.
 */
export function getImageCapableCandidates(
  apis: RouterApiEntry[],
  now = Date.now(),
): ImageCandidate[] {
  const usable = apis
    .filter((a) => a.enabled && a.key.trim() && getEffectiveApiStatus(a, now) !== 'invalid')
    .sort((a, b) => a.priority - b.priority);

  const candidates: ImageCandidate[] = [];
  const seen = new Set<string>();

  for (const api of usable) {
    // 1. Check all runtime-loaded models on this API (so a Gemini text key with image models works automatically)
    const runtimeModels = Array.isArray(api.cachedModels) ? api.cachedModels : [];
    for (const m of runtimeModels) {
      if (!m?.id || !modelSupportsImageGen(m)) continue;
      // Avoid duplicate entries and skip pure embedding/tts models
      const lower = m.id.toLowerCase();
      if (lower.includes('embedding') || lower.includes('tts')) continue;
      const key = `${api.id}::${m.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({
        api,
        modelId: m.id,
        displayName: m.displayName || m.id,
        method: inferMethod(api, m.id, m),
      });
    }

    // 2. Also check the API's currently selected model directly in case metadata wasn't cached yet
    if (api.model?.trim()) {
      const mId = api.model.trim();
      const lower = mId.toLowerCase();
      const looksImageCapable =
        lower.includes('imagen') ||
        lower.includes('image') ||
        lower.includes('nano-banana') ||
        lower.includes('flux') ||
        lower.includes('dall-e') ||
        lower.includes('gpt-image');
      if (looksImageCapable && !lower.includes('embedding') && !lower.includes('tts')) {
        const key = `${api.id}::${mId}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({
            api,
            modelId: mId,
            displayName: mId,
            method: inferMethod(api, mId),
          });
        }
      }
    }
  }

  return candidates;
}

export interface ImageAvailability {
  hasAnyCapable: boolean;
  totalModels: number;
  readyCount: number;
  coolingCount: number;
  earliestRetryAt?: number;
}

export function getImageGenerationAvailability(
  apis: RouterApiEntry[],
  now = Date.now(),
): ImageAvailability {
  const candidates = getImageCapableCandidates(apis, now);
  if (candidates.length === 0) {
    return {
      hasAnyCapable: false,
      totalModels: 0,
      readyCount: 0,
      coolingCount: 0,
    };
  }

  let readyCount = 0;
  let coolingCount = 0;
  let earliestRetryAt: number | undefined;

  for (const c of candidates) {
    const status = getEffectiveApiStatus(c.api, now);
    if (status === 'ready') {
      readyCount += 1;
    } else if (status === 'cooling') {
      coolingCount += 1;
      const until = c.api.cooldownUntil || now + DEFAULT_COOLDOWN_SEC * 1000;
      if (earliestRetryAt === undefined || until < earliestRetryAt) {
        earliestRetryAt = until;
      }
    }
  }

  return {
    hasAnyCapable: true,
    totalModels: candidates.length,
    readyCount,
    coolingCount,
    earliestRetryAt,
  };
}

export interface GenerateRoutedImageResult {
  ok: boolean;
  meta?: GeneratedImageMeta;
  allCooling?: boolean;
  earliestRetryAt?: number;
  errorAr?: string;
  errorEn?: string;
}

export async function generateRoutedImage(params: {
  apis: RouterApiEntry[];
  prompt: string;
  aspectRatio: ImageAspectRatio;
  signal?: AbortSignal;
  onUpdateApi: (apiId: string, patch: Partial<RouterApiEntry>) => void;
  onLog: (entry: RouterLogEntry) => void;
}): Promise<GenerateRoutedImageResult> {
  const { apis, prompt, aspectRatio, signal, onUpdateApi, onLog } = params;
  const cleanPrompt = prompt.trim();

  if (!cleanPrompt) {
    return {
      ok: false,
      errorAr: 'اكتب وصف الصورة المطلوب أولاً.',
      errorEn: 'Please enter an image prompt first.',
    };
  }

  const allCandidates = getImageCapableCandidates(apis);
  if (allCandidates.length === 0) {
    return {
      ok: false,
      errorAr:
        'لا يوجد موديل يدعم توليد الصور في مفاتيحك الحالية (قد يتطلب توليد الصور خطة مدفوعة).',
      errorEn:
        'No image-generation model was found on your enabled APIs (it may require a paid plan).',
    };
  }

  const now = Date.now();
  const readyCandidates = allCandidates.filter((c) => getEffectiveApiStatus(c.api, now) === 'ready');

  if (readyCandidates.length === 0) {
    const coolingTimes = allCandidates
      .filter((c) => getEffectiveApiStatus(c.api, now) === 'cooling')
      .map((c) => c.api.cooldownUntil || now + DEFAULT_COOLDOWN_SEC * 1000);
    const earliestRetryAt = coolingTimes.length > 0 ? Math.min(...coolingTimes) : undefined;
    const waitSec = earliestRetryAt ? Math.max(1, Math.ceil((earliestRetryAt - now) / 1000)) : 60;
    return {
      ok: false,
      allCooling: true,
      earliestRetryAt,
      errorAr: `تم بلوغ حد الحصة لجميع موديلات الصور حالياً. يمكنك المحاولة مجدداً بعد ${waitSec} ثانية.`,
      errorEn: `Quota reached for all image-capable APIs. Try again in ${waitSec}s.`,
    };
  }

  let lastErrorAr = 'تعذّر توليد الصورة حالياً.';
  let lastErrorEn = 'Unable to generate the image right now.';
  let sawQuota = false;
  let earliestRetryAt: number | undefined;

  // Fail over strictly between image-capable APIs/models (each candidate tried at most once)
  for (const candidate of readyCandidates) {
    if (signal?.aborted) {
      return {
        ok: false,
        errorAr: 'تم إلغاء توليد الصورة.',
        errorEn: 'Image generation cancelled.',
      };
    }

    const startMs = Date.now();
    onLog({
      id: createId('log'),
      timestamp: Date.now(),
      event: 'image_gen',
      apiName: candidate.api.name,
      provider: candidate.api.provider,
      detail: `Trying image model ${candidate.modelId} (${aspectRatio})`,
    });

    try {
      const response = await fetch('/api/router/image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-provider-api-key': candidate.api.key.trim(),
        },
        signal,
        body: JSON.stringify({
          provider: candidate.api.provider,
          baseUrl: candidate.api.baseUrl.trim() || undefined,
          model: candidate.modelId,
          method: candidate.method,
          prompt: cleanPrompt.slice(0, 2000),
          aspectRatio,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        imageBase64?: string;
        mimeType?: string;
        code?: string;
        retryAfterSec?: number;
        messageAr?: string;
        messageEn?: string;
        rawError?: string;
      };

      if (response.ok && data.ok && data.imageBase64) {
        const mimeType = data.mimeType || 'image/png';
        const imageId = createId('img');
        const createdAt = Date.now();

        await saveGeneratedImageBlob({
          id: imageId,
          base64: data.imageBase64,
          mimeType,
          prompt: cleanPrompt,
          aspectRatio,
          createdAt,
        });

        onLog({
          id: createId('log'),
          timestamp: Date.now(),
          event: 'success',
          apiName: candidate.api.name,
          provider: candidate.api.provider,
          detail: `Image generated (${aspectRatio}) via ${candidate.modelId}`,
          durationMs: Date.now() - startMs,
        });

        return {
          ok: true,
          meta: {
            id: imageId,
            mimeType,
            prompt: cleanPrompt,
            aspectRatio,
            createdAt,
          },
        };
      }

      const rawMsg = data.rawError || data.messageEn || `HTTP ${response.status}`;
      const isQuota = data.code === 'QUOTA_EXCEEDED' || response.status === 429;
      const isAuth = data.code === 'INVALID_KEY' || response.status === 401 || response.status === 403;

      if (isQuota) {
        sawQuota = true;
        const waitSec = data.retryAfterSec || DEFAULT_COOLDOWN_SEC;
        const cooldownUntil = Date.now() + waitSec * 1000;
        if (earliestRetryAt === undefined || cooldownUntil < earliestRetryAt) {
          earliestRetryAt = cooldownUntil;
        }
        onUpdateApi(candidate.api.id, {
          status: 'cooling',
          cooldownUntil,
          lastError: `429 / Quota on image model (${candidate.modelId}) — cooling ${waitSec}s`,
        });
        onLog({
          id: createId('log'),
          timestamp: Date.now(),
          event: 'cooldown',
          apiName: candidate.api.name,
          provider: candidate.api.provider,
          detail: `Image quota hit (${candidate.modelId}) — cooling ${waitSec}s, failing over`,
          durationMs: Date.now() - startMs,
        });
        lastErrorAr =
          data.messageAr ||
          `تم بلوغ حد الحصة لتوليد الصور. قد يتطلب هذا الموديل خطة مدفوعة.`;
        lastErrorEn =
          data.messageEn ||
          'Quota reached for image generation. This model may require a paid plan.';
        continue;
      }

      if (isAuth) {
        onUpdateApi(candidate.api.id, {
          status: 'invalid',
          cooldownUntil: undefined,
          lastError: `Auth ${response.status}: ${rawMsg.slice(0, 120)}`,
        });
        onLog({
          id: createId('log'),
          timestamp: Date.now(),
          event: 'invalid',
          apiName: candidate.api.name,
          provider: candidate.api.provider,
          detail: `Auth error (${response.status}) during image generation — failing over`,
          durationMs: Date.now() - startMs,
        });
        lastErrorAr = data.messageAr || 'خطأ صلاحية في مفتاح توليد الصور.';
        lastErrorEn = data.messageEn || 'Authorization error on image-capable API.';
        continue;
      }

      onLog({
        id: createId('log'),
        timestamp: Date.now(),
        event: 'failover',
        apiName: candidate.api.name,
        provider: candidate.api.provider,
        detail: `Image generation failed (${data.code || response.status}) — trying next image-capable API`,
        durationMs: Date.now() - startMs,
      });
      lastErrorAr = data.messageAr || 'تعذّر توليد الصورة من هذا الموديل.';
      lastErrorEn = data.messageEn || rawMsg;
    } catch (err) {
      if (signal?.aborted) {
        return {
          ok: false,
          errorAr: 'تم إلغاء توليد الصورة.',
          errorEn: 'Image generation cancelled.',
        };
      }
      onLog({
        id: createId('log'),
        timestamp: Date.now(),
        event: 'failover',
        apiName: candidate.api.name,
        provider: candidate.api.provider,
        detail: 'Network error during image generation — trying next image-capable API',
        durationMs: Date.now() - startMs,
      });
      lastErrorAr = 'خطأ في الاتصال أثناء توليد الصورة.';
      lastErrorEn = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    ok: false,
    allCooling: sawQuota,
    earliestRetryAt,
    errorAr: lastErrorAr,
    errorEn: lastErrorEn,
  };
}
