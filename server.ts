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

type InputModality = 'text' | 'image' | 'pdf' | 'audio';
type ToolCapability = 'googleSearch' | 'codeExecution' | 'structuredJson';

interface IncomingToolsConfig {
  googleSearch?: boolean;
  codeExecution?: boolean;
  structuredJson?: boolean;
  jsonSchema?: Record<string, unknown> | null;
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
  supportsTts?: boolean;
  inputModalities?: InputModality[];
  supportedTools?: ToolCapability[];
}

interface IncomingAttachment {
  id?: string;
  kind: 'image' | 'pdf' | 'text' | 'audio';
  name?: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: IncomingAttachment[];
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
  tools?: IncomingToolsConfig;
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
      methods.includes('predict') ||
      lowerId.includes('imagen') ||
      lowerId.includes('image') ||
      lowerId.includes('nano-banana') ||
      (raw.description || '').toLowerCase().includes('image generation'),
    supportsTts: lowerId.includes('tts'),
    inputModalities: methods.includes('generateContent')
      ? ['text', 'image', 'pdf', 'audio']
      : ['text'],
    supportedTools:
      methods.includes('generateContent') &&
      !lowerId.includes('tts') &&
      !lowerId.includes('embedding') &&
      !lowerId.includes('imagen')
        ? ['googleSearch', 'codeExecution', 'structuredJson']
        : [],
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
      if (
        normalized &&
        (normalized.supportsGenerateContent ||
          normalized.supportsTts ||
          normalized.supportsImageGeneration)
      ) {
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
      architecture?: {
        modality?: string;
        input_modalities?: string[];
      };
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

      // Derive supported input modalities from runtime metadata (zero hardcoded model lists)
      const modSet = new Set<InputModality>(['text']);
      const rawMods = Array.isArray(m.architecture?.input_modalities)
        ? m.architecture!.input_modalities.map((x) => String(x).toLowerCase())
        : [];
      const modalityStr = String(m.architecture?.modality || '').toLowerCase();
      if (rawMods.includes('image') || modalityStr.includes('image')) {
        modSet.add('image');
      }
      if (rawMods.includes('file') || rawMods.includes('pdf') || modalityStr.includes('file')) {
        modSet.add('pdf');
      }
      if (rawMods.includes('audio') || modalityStr.includes('audio')) {
        modSet.add('audio');
      }
      // Subtle fallback ONLY for explicit multimodal metadata tokens in model ID
      if (!m.architecture && (lower.includes('vision') || lower.includes('-vl'))) {
        modSet.add('image');
      }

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
        supportsImageGeneration:
          lower.includes('image') ||
          lower.includes('flux') ||
          lower.includes('dall-e') ||
          lower.includes('imagen'),
        inputModalities: Array.from(modSet),
        supportedTools: ['structuredJson'],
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

  // Always serve service worker with no-store so stale caches clear immediately
  app.get('/sw.js', (_req, res) => {
    const candidates = [
      path.resolve(__dirname, 'public', 'sw.js'),
      path.resolve(__dirname, 'dist', 'sw.js'),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.sendFile(found);
      return;
    }
    res.status(404).end();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'CHIKHA AI',
      version: 'v2.11.0',
      router: true,
      multimodal: true,
      outputs: true,
      tools: true,
      imageGeneration: true,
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
    const reqTools = body.tools && typeof body.tools === 'object' ? body.tools : undefined;
    const wantSearch = Boolean(reqTools?.googleSearch);
    const wantCodeExec = Boolean(reqTools?.codeExecution);
    const wantJson = Boolean(reqTools?.structuredJson);
    const rawJsonSchema =
      wantJson &&
      reqTools?.jsonSchema &&
      typeof reqTools.jsonSchema === 'object' &&
      !Array.isArray(reqTools.jsonSchema)
        ? reqTools.jsonSchema
        : null;

    if (wantJson && (wantSearch || wantCodeExec)) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_TOOL_COMBINATION',
        messageAr:
          'لا يسمح الـ API بدمج JSON المنظم مع بحث Google أو تنفيذ الكود في نفس الطلب.',
        messageEn:
          'Structured JSON output cannot be combined with Google Search grounding or Code execution.',
        rawError: 'Incompatible tool combination',
      });
      return;
    }

    if (provider !== 'gemini' && (wantSearch || wantCodeExec)) {
      res.status(400).json({
        ok: false,
        code: 'UNSUPPORTED_TOOL',
        messageAr: 'هذا المزوّد لا يدعم بحث Google أو تنفيذ الكود.',
        messageEn: 'This provider does not support Google Search grounding or Code execution.',
        rawError: `Provider ${provider} does not support requested built-in tool(s)`,
      });
      return;
    }

    const extractSafeGroundingSources = (
      candidate: Record<string, unknown> | undefined,
    ): Array<{ title: string; url: string }> => {
      const metadata = candidate?.groundingMetadata as
        | {
            groundingChunks?: Array<{
              web?: { uri?: string; title?: string };
            }>;
          }
        | undefined;
      const chunks = Array.isArray(metadata?.groundingChunks) ? metadata.groundingChunks : [];
      const out: Array<{ title: string; url: string }> = [];
      for (const item of chunks) {
        const uri = typeof item?.web?.uri === 'string' ? item.web.uri.trim() : '';
        if (!uri) continue;
        try {
          const parsed = new URL(uri);
          if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
          const title =
            (typeof item.web?.title === 'string' && item.web.title.trim()) ||
            parsed.hostname;
          out.push({ title, url: parsed.toString() });
        } catch {
          // Ignore malformed URLs
        }
      }
      return out;
    };

    const extractCodeExecSteps = (
      candidate: Record<string, unknown> | undefined,
    ): Array<{
      kind: 'code' | 'result';
      language?: string;
      code?: string;
      outcome?: string;
      output?: string;
    }> => {
      const content = candidate?.content as
        | {
            parts?: Array<{
              executableCode?: { language?: string; code?: string };
              codeExecutionResult?: { outcome?: string; output?: string };
            }>;
          }
        | undefined;
      const parts = Array.isArray(content?.parts) ? content.parts : [];
      const steps: Array<{
        kind: 'code' | 'result';
        language?: string;
        code?: string;
        outcome?: string;
        output?: string;
      }> = [];
      for (const part of parts) {
        if (part?.executableCode && typeof part.executableCode.code === 'string') {
          steps.push({
            kind: 'code',
            language: String(part.executableCode.language || 'PYTHON').toLowerCase(),
            code: part.executableCode.code,
          });
        }
        if (part?.codeExecutionResult) {
          steps.push({
            kind: 'result',
            outcome: String(part.codeExecutionResult.outcome || 'OUTCOME_OK'),
            output: String(part.codeExecutionResult.output || ''),
          });
        }
      }
      return steps;
    };

    // ----- GEMINI (official @google/genai SDK with multimodal inlineData) -----
    if (provider === 'gemini') {
      const contents = body.messages
        .filter((m) => {
          if (!m || (m.role !== 'user' && m.role !== 'assistant')) return false;
          const hasText = Boolean(m.content?.trim());
          const hasAtt = Array.isArray(m.attachments) && m.attachments.length > 0;
          return hasText || hasAtt;
        })
        .map((m) => {
          const parts: Array<Record<string, unknown>> = [];
          const atts = Array.isArray(m.attachments) ? m.attachments : [];

          for (const att of atts) {
            if (!att) continue;
            const safeName = (att.name || 'attachment').slice(0, 120);
            if (att.kind === 'text' && typeof att.textContent === 'string' && att.textContent.trim()) {
              parts.push({
                text: `[Attached file: ${safeName}]\n${att.textContent.slice(0, 45_000)}`,
              });
            } else if (
              (att.kind === 'image' || att.kind === 'pdf' || att.kind === 'audio') &&
              typeof att.dataBase64 === 'string' &&
              att.dataBase64.length > 0
            ) {
              const safeMime = (att.mimeType || '').split(';')[0].trim().toLowerCase();
              const isAllowed =
                (att.kind === 'image' && safeMime.startsWith('image/')) ||
                (att.kind === 'pdf' && safeMime === 'application/pdf') ||
                (att.kind === 'audio' && safeMime.startsWith('audio/'));
              if (isAllowed) {
                parts.push({
                  inlineData: {
                    mimeType: safeMime,
                    data: att.dataBase64,
                  },
                });
              }
            }
          }

          if (m.content?.trim()) {
            parts.push({ text: m.content });
          } else if (parts.length > 0 && !parts.some((p) => 'text' in p)) {
            parts.push({
              text: 'Please analyze the attached file(s) and reply in the user language (or Arabic if unclear).',
            });
          }

          return {
            role: m.role === 'assistant' ? 'model' : 'user',
            parts,
          };
        })
        .filter((item) => item.parts.length > 0);

      if (contents.length === 0) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_REQUEST',
          messageAr: 'الرسالة فارغة.',
          messageEn: 'Message content cannot be empty.',
          rawError: 'No valid message content or attachments',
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

      // Stage 3 Tools configuration for Gemini
      const geminiTools: Array<Record<string, unknown>> = [];
      if (wantSearch) geminiTools.push({ googleSearch: {} });
      if (wantCodeExec) geminiTools.push({ codeExecution: {} });
      if (geminiTools.length > 0) {
        config.tools = geminiTools;
      }
      if (wantJson) {
        config.responseMimeType = 'application/json';
        if (rawJsonSchema) {
          config.responseJsonSchema = rawJsonSchema;
        }
      }

      const ai = createGeminiClient(apiKey);

      if (!useStream) {
        try {
          const result = await ai.models.generateContent({ model: modelName, contents, config });
          const firstCandidate = result.candidates?.[0] as Record<string, unknown> | undefined;
          const seenUrls = new Set<string>();
          const sources = extractSafeGroundingSources(firstCandidate).filter((s) => {
            if (seenUrls.has(s.url)) return false;
            seenUrls.add(s.url);
            return true;
          });
          const codeExecutions = extractCodeExecSteps(firstCandidate);
          res.json({
            ok: true,
            text: result.text ?? '',
            model: modelName,
            ...(sources.length > 0 ? { sources } : {}),
            ...(codeExecutions.length > 0 ? { codeExecutions } : {}),
          });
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
        const seenUrls = new Set<string>();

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
          const firstCandidate = chunk.candidates?.[0] as Record<string, unknown> | undefined;
          if (chunk.candidates?.[0]?.finishReason) {
            lastFinishReason = String(chunk.candidates[0].finishReason);
          }

          // Stream executableCode & codeExecutionResult steps
          const codeSteps = extractCodeExecSteps(firstCandidate);
          for (const step of codeSteps) {
            emitted = true;
            res.write(`data: ${JSON.stringify({ type: 'code_exec', step })}\n\n`);
          }

          // Stream deduplicated Google Search grounding sources
          const newSources = extractSafeGroundingSources(firstCandidate).filter((s) => {
            if (seenUrls.has(s.url)) return false;
            seenUrls.add(s.url);
            return true;
          });
          if (newSources.length > 0) {
            res.write(`data: ${JSON.stringify({ type: 'sources', sources: newSources })}\n\n`);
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

    const oaMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: unknown }> = [];
    if (systemPrompt) {
      oaMessages.push({ role: 'system', content: systemPrompt });
    }
    for (const m of body.messages) {
      if (!m || (m.role !== 'user' && m.role !== 'assistant' && m.role !== 'system')) continue;
      const atts = Array.isArray(m.attachments) ? m.attachments : [];
      const hasBinaryAtt = atts.some(
        (a) =>
          a &&
          (a.kind === 'image' || a.kind === 'pdf' || a.kind === 'audio') &&
          typeof a.dataBase64 === 'string' &&
          a.dataBase64.length > 0,
      );

      // Build plain string if only text + text attachments
      if (!hasBinaryAtt || m.role !== 'user') {
        const textChunks: string[] = [];
        for (const att of atts) {
          if (att?.kind === 'text' && att.textContent?.trim()) {
            const safeName = (att.name || 'attachment').slice(0, 120);
            textChunks.push(`[Attached file: ${safeName}]\n${att.textContent.slice(0, 45_000)}`);
          }
        }
        if (m.content?.trim()) textChunks.push(m.content);
        const merged = textChunks.join('\n\n').trim();
        if (merged) {
          oaMessages.push({ role: m.role, content: merged });
        }
        continue;
      }

      // OpenAI-compatible multimodal content array
      const contentParts: Array<Record<string, unknown>> = [];
      for (const att of atts) {
        if (!att) continue;
        const safeName = (att.name || 'attachment').slice(0, 120);
        if (att.kind === 'text' && att.textContent?.trim()) {
          contentParts.push({
            type: 'text',
            text: `[Attached file: ${safeName}]\n${att.textContent.slice(0, 45_000)}`,
          });
        } else if (att.kind === 'image' && att.dataBase64) {
          const safeMime = (att.mimeType || 'image/jpeg').split(';')[0].trim().toLowerCase();
          if (safeMime.startsWith('image/')) {
            contentParts.push({
              type: 'image_url',
              image_url: { url: `data:${safeMime};base64,${att.dataBase64}` },
            });
          }
        } else if (att.kind === 'pdf' && att.dataBase64) {
          contentParts.push({
            type: 'file',
            file: {
              filename: safeName,
              file_data: `data:application/pdf;base64,${att.dataBase64}`,
            },
          });
        } else if (att.kind === 'audio' && att.dataBase64) {
          const safeMime = (att.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
          const fmt = safeMime.includes('wav')
            ? 'wav'
            : safeMime.includes('mp3') || safeMime.includes('mpeg')
              ? 'mp3'
              : safeMime.includes('mp4') || safeMime.includes('m4a')
                ? 'mp4'
                : safeMime.includes('ogg')
                  ? 'ogg'
                  : 'webm';
          contentParts.push({
            type: 'input_audio',
            input_audio: {
              data: att.dataBase64,
              format: fmt,
            },
          });
        }
      }

      if (m.content?.trim()) {
        contentParts.push({ type: 'text', text: m.content });
      } else if (!contentParts.some((p) => p.type === 'text')) {
        contentParts.push({
          type: 'text',
          text: 'Please analyze the attached file(s) and reply in the user language (or Arabic if unclear).',
        });
      }

      if (contentParts.length > 0) {
        oaMessages.push({ role: m.role, content: contentParts });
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
    if (wantJson) {
      if (rawJsonSchema && provider !== 'groq') {
        payload.response_format = {
          type: 'json_schema',
          json_schema: {
            name: 'chikha_structured_response',
            schema: rawJsonSchema,
          },
        };
      } else {
        payload.response_format = { type: 'json_object' };
        const jsonHint = rawJsonSchema
          ? `Respond with valid JSON ONLY matching this JSON Schema:\n${JSON.stringify(rawJsonSchema)}`
          : 'Respond with valid JSON ONLY.';
        oaMessages.unshift({ role: 'system', content: jsonHint });
      }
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

  // BYOK Zero-logging TTS endpoint (runtime TTS model discovery via Gemini Interactions API v1beta)
  app.post('/api/router/tts', async (req: Request, res: Response) => {
    const apiKey = readProviderKey(req);
    if (!apiKey) {
      res.status(401).json({
        ok: false,
        code: 'API_KEY_REQUIRED',
        messageAr: 'أضف مفتاح Gemini في الإعدادات لتشغيل القراءة الصوتية بالموديل.',
        messageEn: 'Add a Gemini API key in Settings to use model-based Read Aloud.',
        rawError: 'Missing API key header',
      });
      return;
    }

    const body = (req.body || {}) as {
      text?: string;
      language?: string;
      model?: string;
      voice?: string;
    };

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        messageAr: 'لا يوجد نص للقراءة.',
        messageEn: 'Text is required for speech synthesis.',
        rawError: 'Empty TTS text',
      });
      return;
    }

    // Cap text length to keep TTS responsive & quota-friendly
    const text = rawText.slice(0, 3000);
    const hasArabic = /[\u0600-\u06FF]/.test(text);
    const langTag =
      typeof body.language === 'string' && body.language.trim()
        ? body.language.trim()
        : hasArabic
          ? 'ar-EG'
          : 'en-US';
    const voice =
      typeof body.voice === 'string' && body.voice.trim() ? body.voice.trim() : 'Kore';

    try {
      // Discover available TTS model at runtime (zero hardcoded model names)
      let ttsModel = typeof body.model === 'string' ? body.model.trim() : '';
      if (!ttsModel) {
        const available = await fetchGeminiModels(apiKey);
        const found = available.find((m) => m.supportsTts || m.id.toLowerCase().includes('tts'));
        if (!found) {
          res.status(404).json({
            ok: false,
            code: 'TTS_MODEL_UNAVAILABLE',
            messageAr: 'هذا المفتاح لا يحتوي على موديل TTS متاح حالياً.',
            messageEn: 'No TTS-capable model was found for this API key.',
            rawError: 'No runtime TTS model available',
          });
          return;
        }
        ttsModel = found.id;
      }

      const audioAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'chikha-ai',
            'x-goog-api-key': apiKey,
          },
        },
      });

      const interaction = await audioAi.interactions.create({
        model: ttsModel,
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: hasArabic
                  ? 'Clear, warm, natural Arabic narrator'
                  : 'Clear, calm, natural narrator',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: langTag,
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          ok: false,
          code: 'EMPTY_AUDIO',
          messageAr: 'الموديل لم يُرجع ملفاً صوتياً.',
          messageEn: 'The TTS model returned no audio output.',
          rawError: 'Missing output_audio.data',
        });
        return;
      }

      res.json({
        ok: true,
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model: ttsModel,
      });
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
  });

  // BYOK Zero-logging Image Generation endpoint (strictly uses runtime model provided by caller)
  app.post('/api/router/image', async (req: Request, res: Response) => {
    const apiKey = readProviderKey(req);
    if (!apiKey) {
      res.status(401).json({
        ok: false,
        code: 'API_KEY_REQUIRED',
        messageAr: 'أضف مفتاح API يدعم توليد الصور في الإعدادات.',
        messageEn: 'Add an API key supporting image generation in Settings.',
        rawError: 'Missing API key header',
      });
      return;
    }

    const body = (req.body || {}) as {
      provider?: RouterProviderType;
      baseUrl?: string;
      model?: string;
      method?: 'predict' | 'interactions' | 'openai';
      prompt?: string;
      aspectRatio?: string;
    };

    const provider: RouterProviderType = body.provider || 'gemini';
    const modelName = typeof body.model === 'string' ? body.model.trim() : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2000) : '';
    const allowedRatios = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9']);
    const aspectRatio =
      typeof body.aspectRatio === 'string' && allowedRatios.has(body.aspectRatio)
        ? body.aspectRatio
        : '1:1';

    if (!modelName) {
      res.status(400).json({
        ok: false,
        code: 'MODEL_REQUIRED',
        messageAr: 'لم يتم تحديد موديل لتوليد الصور.',
        messageEn: 'An image-capable model name is required.',
        rawError: 'Missing model name',
      });
      return;
    }

    if (!prompt) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        messageAr: 'اكتب وصف الصورة المطلوب أولاً.',
        messageEn: 'Image prompt is required.',
        rawError: 'Empty image prompt',
      });
      return;
    }

    const enrichImageError = (err: unknown, statusOverride?: number, retryAfter?: number) => {
      const formatted = formatProviderError(err, statusOverride, retryAfter);
      const lower = (formatted.rawError || '').toLowerCase();
      const mentionsBilling =
        lower.includes('billing') ||
        lower.includes('paid') ||
        lower.includes('tier') ||
        lower.includes('free_tier') ||
        lower.includes('not available in your');
      if (formatted.code === 'QUOTA_EXCEEDED' || formatted.status === 429) {
        formatted.messageAr = mentionsBilling
          ? 'تم بلوغ حد الحصة أو أن توليد الصور يتطلب خطة مدفوعة مفعّلة.'
          : 'تم بلوغ حد الحصة (Quota) لتوليد الصور. قد يتطلب هذا الموديل خطة مدفوعة.';
      } else if (mentionsBilling) {
        formatted.messageAr = 'هذا الموديل قد يتطلب خطة مدفوعة وتفعيل الفوترة على حسابك.';
      }
      return formatted;
    };

    try {
      if (provider === 'gemini') {
        const ai = createGeminiClient(apiKey);
        const usePredict =
          body.method === 'predict' || modelName.toLowerCase().includes('imagen');

        if (usePredict) {
          const genRes = await ai.models.generateImages({
            model: modelName,
            prompt,
            config: {
              numberOfImages: 1,
              aspectRatio,
            },
          });
          const first = genRes.generatedImages?.[0]?.image;
          if (!first?.imageBytes) {
            res.status(502).json({
              ok: false,
              code: 'EMPTY_IMAGE',
              messageAr: 'الموديل لم يُرجع صورة. جرّب وصفاً آخر.',
              messageEn: 'The model returned no image bytes.',
              rawError: 'Missing generatedImages[0].image.imageBytes',
            });
            return;
          }
          res.json({
            ok: true,
            imageBase64: first.imageBytes,
            mimeType: first.mimeType || 'image/png',
            model: modelName,
          });
          return;
        }

        // Native Gemini image models via Interactions API
        const interaction = await ai.interactions.create({
          model: modelName,
          input: prompt,
          response_format: {
            type: 'image',
            aspect_ratio: aspectRatio,
          },
          store: false,
        });
        const img = interaction.output_image;
        if (!img?.data) {
          res.status(502).json({
            ok: false,
            code: 'EMPTY_IMAGE',
            messageAr: 'الموديل لم يُرجع صورة. قد يتطلب هذا الموديل خطة مدفوعة أو وصفاً مختلفاً.',
            messageEn: 'The model returned no image output.',
            rawError: 'Missing interaction.output_image.data',
          });
          return;
        }
        res.json({
          ok: true,
          imageBase64: img.data,
          mimeType: img.mime_type || 'image/png',
          model: modelName,
        });
        return;
      }

      // OpenAI-compatible image endpoint (zero-logging, SSRF-protected)
      const effectiveBase = (body.baseUrl && body.baseUrl.trim()) || DEFAULT_BASE_URLS[provider];
      if (!effectiveBase) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_REQUEST',
          messageAr: 'رابط الخادم (Base URL) مطلوب لهذا المزوّد.',
          messageEn: 'Base URL is required.',
          rawError: 'Missing baseUrl',
        });
        return;
      }
      const urlCheck = validateExternalBaseUrl(effectiveBase);
      if (!urlCheck.ok) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_REQUEST',
          messageAr: 'رابط الخادم (Base URL) غير مسموح به.',
          messageEn: urlCheck.reason,
          rawError: urlCheck.reason,
        });
        return;
      }

      const sizeMap: Record<string, string> = {
        '1:1': '1024x1024',
        '16:9': '1536x1024',
        '9:16': '1024x1536',
        '4:3': '1024x768',
        '3:4': '768x1024',
        '3:2': '1536x1024',
        '2:3': '1024x1536',
      };

      const apiRes = await fetch(`${urlCheck.url}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          prompt,
          n: 1,
          size: sizeMap[aspectRatio] || '1024x1024',
          response_format: 'b64_json',
        }),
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
        const formatted = enrichImageError(rawMsg, apiRes.status, retryAfter);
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
        data?: Array<{ b64_json?: string; mime_type?: string }>;
      };
      const b64 = data?.data?.[0]?.b64_json;
      if (!b64) {
        res.status(502).json({
          ok: false,
          code: 'EMPTY_IMAGE',
          messageAr: 'المزوّد لم يُرجع بيانات صورة (b64_json).',
          messageEn: 'Provider did not return b64_json image data.',
          rawError: 'Missing data[0].b64_json',
        });
        return;
      }

      res.json({
        ok: true,
        imageBase64: b64,
        mimeType: data?.data?.[0]?.mime_type || 'image/png',
        model: modelName,
      });
    } catch (err) {
      const formatted = enrichImageError(err);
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
  });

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
