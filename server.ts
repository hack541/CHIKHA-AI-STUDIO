import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, HarmBlockThreshold, HarmCategory } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

type RouterProviderType =
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'mistral'
  | 'openai-compatible';

interface ApiErrorPayload {
  code: string;
  status: number;
  messageAr: string;
  messageEn: string;
  rawError: string;
  retryAfterSec?: number;
}

interface RawGeminiModel {
  name?: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  temperature?: number;
  maxTemperature?: number;
  topP?: number;
  topK?: number;
}

interface NormalizedModel {
  id: string;
  fullName: string;
  displayName: string;
  description: string;
  supportedGenerationMethods: string[];
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  temperature?: number;
  maxTemperature?: number;
  topP?: number;
  topK?: number;
  supportsGenerateContent: boolean;
  supportsImageGeneration: boolean;
}

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface IncomingSafetySetting {
  category: string;
  threshold: string;
}

interface RouterModelsBody {
  provider?: RouterProviderType;
  baseUrl?: string;
}

interface RouterChatBody {
  provider?: RouterProviderType;
  baseUrl?: string;
  model?: string;
  messages?: IncomingMessage[];
  systemInstruction?: string;
  temperature?: number | null;
  maxOutputTokens?: number | null;
  safetySettings?: IncomingSafetySetting[];
  stream?: boolean;
}

const DEFAULT_BASE_URLS: Record<RouterProviderType, string> = {
  gemini: GEMINI_API_BASE,
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  mistral: 'https://api.mistral.ai/v1',
  'openai-compatible': '',
};

const CATEGORY_MAP: Record<string, HarmCategory> = {
  HARM_CATEGORY_HARASSMENT: HarmCategory.HARM_CATEGORY_HARASSMENT,
  HARM_CATEGORY_HATE_SPEECH: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HARM_CATEGORY_SEXUALLY_EXPLICIT: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
  HARM_CATEGORY_DANGEROUS_CONTENT: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
};

const THRESHOLD_MAP: Record<string, HarmBlockThreshold> = {
  BLOCK_NONE: HarmBlockThreshold.BLOCK_NONE,
  BLOCK_ONLY_HIGH: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  BLOCK_MEDIUM_AND_ABOVE: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  BLOCK_LOW_AND_ABOVE: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
};

function readHeaderValue(req: Request, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim();
  return '';
}

function readProviderKey(req: Request): string {
  return (
    readHeaderValue(req, 'x-provider-api-key') ||
    readHeaderValue(req, 'x-goog-api-key')
  );
}

// Block loopback, link-local metadata, and private RFC1918 hosts to prevent SSRF
function validateExternalBaseUrl(rawUrl: string): { ok: true; url: string } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Invalid base URL format.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Base URL must start with https:// or http://.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { ok: false, reason: 'Private or loopback endpoint URLs are not permitted.' };
  }

  return { ok: true, url: parsed.toString().replace(/\/+$/, '') };
}

function parseRetryAfterHeader(headerVal: string | null): number | undefined {
  if (!headerVal) return undefined;
  const trimmed = headerVal.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Math.ceil(Number(trimmed));
    return secs > 0 ? Math.min(secs, 3600) : undefined;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    return diff > 0 ? Math.min(diff, 3600) : undefined;
  }
  return undefined;
}

function extractRawErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message || err.name || 'Unknown error';
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function formatProviderError(
  err: unknown,
  statusHint?: number,
  retryAfterSec?: number,
): ApiErrorPayload {
  const raw = extractRawErrorMessage(err);
  const statusMatch = raw.match(/\b(400|401|403|404|408|413|429|500|502|503|504)\b/);
  const status = statusHint || (statusMatch ? Number(statusMatch[1]) : 500);
  const lower = raw.toLowerCase();

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('aborted') ||
    lower.includes('network')
  ) {
    return {
      code: 'NETWORK_ERROR',
      status: 503,
      messageAr: 'ما فماش اتصال بالإنترنت أو تعذّر الوصول للخادم. ثبّت من اتصالك وعاود جرّب.',
      messageEn: 'No internet connection or unable to reach the server. Check your connection and retry.',
      rawError: raw,
    };
  }

  if (
    lower.includes('context length') ||
    lower.includes('maximum context') ||
    lower.includes('token limit') ||
    lower.includes('too many tokens') ||
    lower.includes('input is too long') ||
    lower.includes('exceeds the maximum') ||
    lower.includes('prompt is too long') ||
    status === 413
  ) {
    return {
      code: 'CONTEXT_TOO_LONG',
      status: 413,
      messageAr: 'المحادثة طويلة برشا بالنسبة لسعة هذا الموديل.',
      messageEn: 'The conversation exceeds this model’s context window.',
      rawError: raw,
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('invalid authentication') ||
    lower.includes('invalid api key') ||
    lower.includes('incorrect api key') ||
    status === 401 ||
    status === 403
  ) {
    return {
      code: 'INVALID_KEY',
      status: status === 403 ? 403 : 401,
      messageAr: 'مفتاح API غير صالح أو ما عندوش صلاحية. ثبّت منه في صفحة الإعدادات.',
      messageEn: 'Invalid or unauthorized API key. Check your key in Settings.',
      rawError: raw,
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('rate_limit') ||
    lower.includes('too many requests') ||
    status === 429
  ) {
    return {
      code: 'QUOTA_EXCEEDED',
      status: 429,
      retryAfterSec: retryAfterSec ?? 60,
      messageAr: 'تجاوزت حد الاستخدام (Quota) مؤقتاً.',
      messageEn: 'Rate limit or quota temporarily exceeded.',
      rawError: raw,
    };
  }

  if (lower.includes('not_found') || lower.includes('model not found') || status === 404) {
    return {
      code: 'MODEL_NOT_FOUND',
      status: 404,
      messageAr: 'الموديل المختار غير متوفر لهذا المفتاح.',
      messageEn: 'The selected model is not available for this key.',
      rawError: raw,
    };
  }

  if (lower.includes('safety') || lower.includes('blocked') || lower.includes('recitation')) {
    return {
      code: 'SAFETY_BLOCKED',
      status: 400,
      messageAr: 'تم حجب الرد بسبب إعدادات الأمان.',
      messageEn: 'The response was blocked by safety settings.',
      rawError: raw,
    };
  }

  if (status >= 500 || status === 408) {
    return {
      code: 'SERVER_ERROR',
      status,
      messageAr: 'المزوّد يعاني من ضغط أو خطأ مؤقت.',
      messageEn: 'Temporary server error or timeout from provider.',
      rawError: raw,
    };
  }

  if (lower.includes('invalid_argument') || status === 400) {
    return {
      code: 'INVALID_ARGUMENT',
      status: 400,
      messageAr: 'أحد الإعدادات أو المدخلات غير مقبول من هذا الموديل.',
      messageEn: 'One of the parameters was rejected by this model.',
      rawError: raw,
    };
  }

  return {
    code: 'API_ERROR',
    status: status >= 400 && status < 600 ? status : 500,
    messageAr: 'صار خطأ أثناء الاتصال بالمزوّد.',
    messageEn: 'An error occurred while communicating with the provider.',
    rawError: raw,
  };
}

function normalizeGeminiModel(raw: RawGeminiModel): NormalizedModel | null {
  const fullName = raw.name || '';
  if (!fullName) return null;
  const id = fullName.startsWith('models/') ? fullName.slice('models/'.length) : fullName;
  const methods = Array.isArray(raw.supportedGenerationMethods)
    ? raw.supportedGenerationMethods
    : [];
  const lowerId = id.toLowerCase();
  return {
    id,
    fullName,
    displayName: raw.displayName || id,
    description: raw.description || '',
    supportedGenerationMethods: methods,
    inputTokenLimit: typeof raw.inputTokenLimit === 'number' ? raw.inputTokenLimit : undefined,
    outputTokenLimit: typeof raw.outputTokenLimit === 'number' ? raw.outputTokenLimit : undefined,
    temperature: typeof raw.temperature === 'number' ? raw.temperature : undefined,
    maxTemperature: typeof raw.maxTemperature === 'number' ? raw.maxTemperature : undefined,
    topP: typeof raw.topP === 'number' ? raw.topP : undefined,
    topK: typeof raw.topK === 'number' ? raw.topK : undefined,
    supportsGenerateContent: methods.includes('generateContent'),
    supportsImageGeneration:
      methods.includes('predict') || lowerId.includes('imagen') || lowerId.includes('image'),
  };
}

async function fetchGeminiModels(apiKey: string, baseUrl?: string): Promise<NormalizedModel[]> {
  const effectiveBase = (baseUrl && baseUrl.trim()) || GEMINI_API_BASE;
  const check = validateExternalBaseUrl(effectiveBase);
  if (!check.ok) {
    const err = new Error(check.reason) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const collected: NormalizedModel[] = [];
  let pageToken = '';
  let pageCount = 0;

  while (pageCount < 5) {
    const url = new URL(`${check.url}/models`);
    url.searchParams.set('pageSize', '200');
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      let apiMsg = `HTTP ${response.status} ${response.statusText}`;
      try {
        const errBody = (await response.json()) as {
          error?: { message?: string; status?: string };
        };
        if (errBody?.error?.message) {
          apiMsg = errBody.error.status
            ? `${errBody.error.status} (${response.status}): ${errBody.error.message}`
            : errBody.error.message;
        }
      } catch {
        // Keep HTTP fallback
      }
      const err = new Error(apiMsg) as Error & { status?: number; retryAfterSec?: number };
      err.status = response.status;
      err.retryAfterSec = parseRetryAfterHeader(response.headers.get('retry-after'));
      throw err;
    }

    const data = (await response.json()) as {
      models?: RawGeminiModel[];
      nextPageToken?: string;
    };
    const pageModels = Array.isArray(data.models) ? data.models : [];
    for (const rawModel of pageModels) {
      const normalized = normalizeGeminiModel(rawModel);
      if (normalized && normalized.supportsGenerateContent) {
        collected.push(normalized);
      }
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
    pageCount += 1;
  }

  return collected;
}

async function fetchOpenAiCompatModels(
  provider: RouterProviderType,
  apiKey: string,
  baseUrl?: string,
): Promise<NormalizedModel[]> {
  const effectiveBase = (baseUrl && baseUrl.trim()) || DEFAULT_BASE_URLS[provider];
  if (!effectiveBase) {
    const err = new Error('Base URL is required for custom OpenAI-compatible endpoints.') as Error & {
      status?: number;
    };
    err.status = 400;
    throw err;
  }

  const check = validateExternalBaseUrl(effectiveBase);
  if (!check.ok) {
    const err = new Error(check.reason) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://chikha-ai-studio.onrender.com';
    headers['X-Title'] = 'CHIKHA AI';
  }

  const response = await fetch(`${check.url}/models`, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    let apiMsg = `HTTP ${response.status} ${response.statusText}`;
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof errBody?.error === 'string') {
        apiMsg = errBody.error;
      } else if (errBody?.error?.message) {
        apiMsg = errBody.error.message;
      } else if (errBody?.message) {
        apiMsg = errBody.message;
      }
    } catch {
      // Keep fallback
    }
    const err = new Error(apiMsg) as Error & { status?: number; retryAfterSec?: number };
    err.status = response.status;
    err.retryAfterSec = parseRetryAfterHeader(response.headers.get('retry-after'));
    throw err;
  }

  const data = (await response.json()) as {
    data?: Array<{
      id?: string;
      name?: string;
      description?: string;
      context_length?: number;
      max_context_length?: number;
      top_provider?: { max_completion_tokens?: number };
    }>;
  };

  const list = Array.isArray(data.data) ? data.data : [];
  return list
    .filter((m) => typeof m.id === 'string' && m.id.trim().length > 0)
    .map((m) => {
      const id = String(m.id).trim();
      const ctx = m.context_length || m.max_context_length;
      const lower = id.toLowerCase();
      return {
        id,
        fullName: id,
        displayName: m.name || id,
        description: m.description || '',
        supportedGenerationMethods: ['generateContent'],
        inputTokenLimit: typeof ctx === 'number' ? ctx : undefined,
        outputTokenLimit:
          typeof m.top_provider?.max_completion_tokens === 'number'
            ? m.top_provider.max_completion_tokens
            : undefined,
        supportsGenerateContent: true,
        supportsImageGeneration: lower.includes('image') || lower.includes('flux'),
      };
    });
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'chikha-ai',
        'x-goog-api-key': apiKey,
      },
    },
  });
}

async function handleModelsRequest(req: Request, res: Response, provider: RouterProviderType, baseUrl?: string) {
  const apiKey = readProviderKey(req);
  if (!apiKey) {
    res.status(401).json({
      ok: false,
      code: 'API_KEY_REQUIRED',
      messageAr: 'أضف مفتاح API أولاً.',
      messageEn: 'API key is required.',
      rawError: 'Missing API key header',
    });
    return;
  }

  try {
    const models =
      provider === 'gemini'
        ? await fetchGeminiModels(apiKey, baseUrl)
        : await fetchOpenAiCompatModels(provider, apiKey, baseUrl);

    res.json({
      ok: true,
      models,
      modelCount: models.length,
      messageAr: `المفتاح صالح ✓ — تم تحميل ${models.length} موديل`,
      messageEn: `Key valid ✓ — loaded ${models.length} models`,
    });
  } catch (err) {
    const meta = err as { status?: number; retryAfterSec?: number };
    const formatted = formatProviderError(err, meta?.status, meta?.retryAfterSec);
    if (formatted.retryAfterSec) {
      res.setHeader('Retry-After', String(formatted.retryAfterSec));
    }
    res.status(formatted.status).json({
      ok: false,
      code: formatted.code,
      retryAfterSec: formatted.retryAfterSec,
      messageAr: formatted.messageAr,
      messageEn: formatted.messageEn,
      rawError: formatted.rawError,
    });
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'CHIKHA AI',
      version: 'v2.6.0',
      router: true,
      byok: true,
    });
  });

  // Backwards-compatible Gemini Stage 1 routes
  app.get('/api/gemini/models', async (req: Request, res: Response) => {
    await handleModelsRequest(req, res, 'gemini');
  });

  app.post('/api/gemini/test-key', async (req: Request, res: Response) => {
    await handleModelsRequest(req, res, 'gemini');
  });

  // Multi-provider Router: Load runtime models (zero key/content logging)
  app.post('/api/router/models', async (req: Request, res: Response) => {
    const body = (req.body || {}) as RouterModelsBody;
    const provider: RouterProviderType = body.provider || 'gemini';
    await handleModelsRequest(req, res, provider, body.baseUrl);
  });

  // Multi-provider Router: Test API key against provider directly
  app.post('/api/router/test', async (req: Request, res: Response) => {
    const body = (req.body || {}) as RouterModelsBody;
    const provider: RouterProviderType = body.provider || 'gemini';
    await handleModelsRequest(req, res, provider, body.baseUrl);
  });

  // Multi-provider Router: Stateless zero-logging streaming/non-streaming chat proxy
  const handleChat = async (req: Request, res: Response, forcedProvider?: RouterProviderType) => {
    const apiKey = readProviderKey(req);
    if (!apiKey) {
      res.status(401).json({
        ok: false,
        code: 'API_KEY_REQUIRED',
        messageAr: 'لا يوجد مفتاح API.',
        messageEn: 'API key is required.',
        rawError: 'Missing API key header',
      });
      return;
    }

    const body = (req.body || {}) as RouterChatBody;
    const provider: RouterProviderType = forcedProvider || body.provider || 'gemini';
    const modelName = typeof body.model === 'string' ? body.model.trim() : '';

    if (!modelName) {
      res.status(400).json({
        ok: false,
        code: 'MODEL_REQUIRED',
        messageAr: 'اختر موديلاً من قائمة المزوّد.',
        messageEn: 'Model name is required.',
        rawError: 'Missing model name',
      });
      return;
    }

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        messageAr: 'لا توجد رسائل لإرسالها.',
        messageEn: 'Messages array is required.',
        rawError: 'Empty messages array',
      });
      return;
    }

    const useStream = body.stream !== false;
    const systemPrompt = (body.systemInstruction || '').trim();

    // ----- GEMINI (official @google/genai SDK) -----
    if (provider === 'gemini') {
      const contents = body.messages
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content?.trim())
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      if (contents.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_REQUEST',
          messageAr: 'الرسالة فارغة.',
          messageEn: 'Message content cannot be empty.',
          rawError: 'No valid message content',
        });
        return;
      }

      const config: Record<string, unknown> = {};
      if (systemPrompt) config.systemInstruction = systemPrompt;
      if (typeof body.temperature === 'number' && Number.isFinite(body.temperature)) {
        config.temperature = Math.max(0, Math.min(2, body.temperature));
      }
      if (
        typeof body.maxOutputTokens === 'number' &&
        Number.isFinite(body.maxOutputTokens) &&
        body.maxOutputTokens >= 1
      ) {
        config.maxOutputTokens = Math.floor(body.maxOutputTokens);
      }
      if (Array.isArray(body.safetySettings) && body.safetySettings.length > 0) {
        const mappedSafety = body.safetySettings
          .map((s) => {
            const category = CATEGORY_MAP[s.category];
            const threshold = THRESHOLD_MAP[s.threshold];
            if (!category || !threshold) return null;
            return { category, threshold };
          })
          .filter((x): x is { category: HarmCategory; threshold: HarmBlockThreshold } => Boolean(x));
        if (mappedSafety.length > 0) config.safetySettings = mappedSafety;
      }

      const ai = createGeminiClient(apiKey);

      if (!useStream) {
        try {
          const result = await ai.models.generateContent({ model: modelName, contents, config });
          res.json({ ok: true, text: result.text ?? '', model: modelName });
        } catch (err) {
          const formatted = formatProviderError(err);
          res.status(formatted.status).json({
            ok: false,
            code: formatted.code,
            retryAfterSec: formatted.retryAfterSec,
            messageAr: formatted.messageAr,
            messageEn: formatted.messageEn,
            rawError: formatted.rawError,
          });
        }
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected' })}\n\n`);

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) res.write(': keep-alive\n\n');
      }, 3500);

      let clientClosed = false;
      res.on('close', () => {
        clientClosed = true;
        clearInterval(heartbeat);
      });

      try {
        const stream = await ai.models.generateContentStream({ model: modelName, contents, config });
        let emitted = false;
        let lastFinishReason = '';

        for await (const chunk of stream) {
          if (clientClosed || res.writableEnded) break;
          if (chunk.promptFeedback?.blockReason && !emitted) {
            clearInterval(heartbeat);
            res.write(
              `data: ${JSON.stringify({
                type: 'error',
                code: 'SAFETY_BLOCKED',
                status: 400,
                messageAr: 'تم حجب الطلب بسبب إعدادات الأمان.',
                messageEn: 'Prompt blocked by safety settings.',
                rawError: `blockReason: ${chunk.promptFeedback.blockReason}`,
              })}\n\n`,
            );
            res.end();
            return;
          }
          if (chunk.candidates?.[0]?.finishReason) {
            lastFinishReason = String(chunk.candidates[0].finishReason);
          }
          if (chunk.text) {
            emitted = true;
            res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk.text })}\n\n`);
          }
        }

        clearInterval(heartbeat);
        if (clientClosed || res.writableEnded) return;
        if (
          !emitted &&
          ['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST'].includes(lastFinishReason)
        ) {
          res.write(
            `data: ${JSON.stringify({
              type: 'error',
              code: 'SAFETY_BLOCKED',
              status: 400,
              messageAr: 'تم حجب الرد بسبب إعدادات الأمان.',
              messageEn: 'Response blocked by safety settings.',
              rawError: `finishReason: ${lastFinishReason}`,
            })}\n\n`,
          );
        } else {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        }
        res.end();
      } catch (err) {
        clearInterval(heartbeat);
        if (clientClosed || res.writableEnded) return;
        const formatted = formatProviderError(err);
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            code: formatted.code,
            status: formatted.status,
            retryAfterSec: formatted.retryAfterSec,
            messageAr: formatted.messageAr,
            messageEn: formatted.messageEn,
            rawError: formatted.rawError,
          })}\n\n`,
        );
        res.end();
      }
      return;
    }

    // ----- OPENAI-COMPATIBLE (Groq, OpenRouter, Mistral, Custom) -----
    const effectiveBase = (body.baseUrl && body.baseUrl.trim()) || DEFAULT_BASE_URLS[provider];
    if (!effectiveBase) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        messageAr: 'رابط الخادم (Base URL) مطلوب لهذا المزوّد.',
        messageEn: 'Base URL is required for custom OpenAI-compatible endpoints.',
        rawError: 'Missing baseUrl',
      });
      return;
    }

    const urlCheck = validateExternalBaseUrl(effectiveBase);
    if (!urlCheck.ok) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        messageAr: 'رابط الخادم (Base URL) غير مسموح به أو غير صالح.',
        messageEn: urlCheck.reason,
        rawError: urlCheck.reason,
      });
      return;
    }

    const oaMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
    if (systemPrompt) {
      oaMessages.push({ role: 'system', content: systemPrompt });
    }
    for (const m of body.messages) {
      if (m && m.content?.trim() && (m.role === 'user' || m.role === 'assistant' || m.role === 'system')) {
        oaMessages.push({ role: m.role, content: m.content });
      }
    }

    const payload: Record<string, unknown> = {
      model: modelName,
      messages: oaMessages,
      stream: useStream,
    };
    if (typeof body.temperature === 'number' && Number.isFinite(body.temperature)) {
      payload.temperature = Math.max(0, Math.min(2, body.temperature));
    }
    if (
      typeof body.maxOutputTokens === 'number' &&
      Number.isFinite(body.maxOutputTokens) &&
      body.maxOutputTokens >= 1
    ) {
      payload.max_tokens = Math.floor(body.maxOutputTokens);
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://chikha-ai-studio.onrender.com';
      headers['X-Title'] = 'CHIKHA AI';
    }

    if (!useStream) {
      try {
        const apiRes = await fetch(`${urlCheck.url}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const retryAfter = parseRetryAfterHeader(apiRes.headers.get('retry-after'));
        if (!apiRes.ok) {
          const errObj = (await apiRes.json().catch(() => ({}))) as {
            error?: { message?: string } | string;
            message?: string;
          };
          const rawMsg =
            typeof errObj?.error === 'string'
              ? errObj.error
              : errObj?.error?.message || errObj?.message || `HTTP ${apiRes.status}`;
          const formatted = formatProviderError(rawMsg, apiRes.status, retryAfter);
          if (formatted.retryAfterSec) {
            res.setHeader('Retry-After', String(formatted.retryAfterSec));
          }
          res.status(formatted.status).json({
            ok: false,
            code: formatted.code,
            retryAfterSec: formatted.retryAfterSec,
            messageAr: formatted.messageAr,
            messageEn: formatted.messageEn,
            rawError: formatted.rawError,
          });
          return;
        }
        const data = (await apiRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        res.json({ ok: true, text: data.choices?.[0]?.message?.content || '', model: modelName });
      } catch (err) {
        const formatted = formatProviderError(err);
        res.status(formatted.status).json({
          ok: false,
          code: formatted.code,
          messageAr: formatted.messageAr,
          messageEn: formatted.messageEn,
          rawError: formatted.rawError,
        });
      }
      return;
    }

    // OpenAI-compatible SSE streaming
    const abortController = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      clientClosed = true;
      abortController.abort();
    });

    try {
      const apiRes = await fetch(`${urlCheck.url}/chat/completions`, {
        method: 'POST',
        headers,
        signal: abortController.signal,
        body: JSON.stringify(payload),
      });

      const retryAfter = parseRetryAfterHeader(apiRes.headers.get('retry-after'));
      if (!apiRes.ok) {
        const errObj = (await apiRes.json().catch(() => ({}))) as {
          error?: { message?: string } | string;
          message?: string;
        };
        const rawMsg =
          typeof errObj?.error === 'string'
            ? errObj.error
            : errObj?.error?.message || errObj?.message || `HTTP ${apiRes.status}`;
        const formatted = formatProviderError(rawMsg, apiRes.status, retryAfter);
        if (formatted.retryAfterSec) {
          res.setHeader('Retry-After', String(formatted.retryAfterSec));
        }
        res.status(formatted.status).json({
          ok: false,
          code: formatted.code,
          retryAfterSec: formatted.retryAfterSec,
          messageAr: formatted.messageAr,
          messageEn: formatted.messageEn,
          rawError: formatted.rawError,
        });
        return;
      }

      const reader = apiRes.body?.getReader();
      if (!reader) {
        res.status(502).json({
          ok: false,
          code: 'SERVER_ERROR',
          messageAr: 'تعذّر فتح البث من المزوّد.',
          messageEn: 'Stream body unavailable from provider.',
          rawError: 'Missing readable body',
        });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected' })}\n\n`);

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done || clientClosed) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonPart = trimmed.slice(5).trim();
          if (!jsonPart || jsonPart === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonPart) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const textChunk = parsed.choices?.[0]?.delta?.content;
            if (textChunk && !res.writableEnded) {
              res.write(`data: ${JSON.stringify({ type: 'delta', text: textChunk })}\n\n`);
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }

      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (clientClosed) return;
      const formatted = formatProviderError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          ok: false,
          code: formatted.code,
          retryAfterSec: formatted.retryAfterSec,
          messageAr: formatted.messageAr,
          messageEn: formatted.messageEn,
          rawError: formatted.rawError,
        });
      } else if (!res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            code: formatted.code,
            status: formatted.status,
            retryAfterSec: formatted.retryAfterSec,
            messageAr: formatted.messageAr,
            messageEn: formatted.messageEn,
            rawError: formatted.rawError,
          })}\n\n`,
        );
        res.end();
      }
    }
  };

  app.post('/api/gemini/chat', (req, res) => void handleChat(req, res, 'gemini'));
  app.post('/api/router/chat', (req, res) => void handleChat(req, res));

  // Preserve Digital Asset Links endpoint
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const candidates = [
      path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json'),
      path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json'),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      res.type('application/json').sendFile(found);
      return;
    }
    res.status(404).json({ error: 'assetlinks.json not found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { dotfiles: 'allow' }));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHIKHA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
