import {
  ApiErrorInfo,
  ChatMessage,
  RuntimeGeminiModel,
  SAFETY_CATEGORIES,
  StudioSettings,
} from '../types/studio';

export class StudioApiError extends Error {
  info: ApiErrorInfo;
  constructor(info: ApiErrorInfo) {
    super(info.messageEn || info.rawError);
    this.name = 'StudioApiError';
    this.info = info;
  }
}

export function normalizeClientError(err: unknown, fallbackStatus?: number): ApiErrorInfo {
  if (err instanceof StudioApiError) return err.info;

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  const lower = raw.toLowerCase();

  if (
    isOffline ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed')
  ) {
    return {
      code: 'NETWORK_ERROR',
      messageAr: 'ما فماش اتصال بالإنترنت أو تعذّر الوصول للخادم. ثبّت من اتصالك وعاود جرّب.',
      messageEn: 'No internet connection or unable to reach the server. Check your connection and retry.',
      rawError: raw,
      status: fallbackStatus,
    };
  }

  return {
    code: 'API_ERROR',
    messageAr: 'صار خطأ غير متوقع. راجع التفاصيل الحقيقية بالأسفل.',
    messageEn: 'An unexpected error occurred. See details below.',
    rawError: raw,
    status: fallbackStatus,
  };
}

export interface HealthStatus {
  ok: boolean;
  app: string;
  version: string;
}

export async function checkApiHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export interface ModelsResult {
  ok: boolean;
  models?: RuntimeGeminiModel[];
  error?: ApiErrorInfo;
}

export async function fetchGeminiModels(apiKey: string): Promise<ModelsResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return {
      ok: false,
      error: {
        code: 'API_KEY_REQUIRED',
        messageAr: 'أضف مفتاح Gemini API في صفحة الإعدادات أولاً.',
        messageEn: 'Add your Gemini API key in Settings first.',
        rawError: 'Empty API key',
      },
    };
  }

  try {
    const response = await fetch('/api/gemini/models', {
      method: 'GET',
      headers: {
        'x-goog-api-key': cleanKey,
        Accept: 'application/json',
      },
    });

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      models?: RuntimeGeminiModel[];
      code?: string;
      messageAr?: string;
      messageEn?: string;
      rawError?: string;
    };

    if (response.ok && data.ok && Array.isArray(data.models)) {
      return { ok: true, models: data.models };
    }

    return {
      ok: false,
      error: {
        code: data.code || 'API_ERROR',
        messageAr: data.messageAr || 'تعذّر تحميل الموديلات من Gemini API.',
        messageEn: data.messageEn || 'Failed to load models from Gemini API.',
        rawError: data.rawError || `HTTP ${response.status}`,
        status: response.status,
      },
    };
  } catch (err) {
    return { ok: false, error: normalizeClientError(err) };
  }
}

export interface TestKeyResult {
  ok: boolean;
  models?: RuntimeGeminiModel[];
  modelCount?: number;
  messageAr?: string;
  messageEn?: string;
  error?: ApiErrorInfo;
}

export async function testGeminiApiKey(apiKey: string): Promise<TestKeyResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return {
      ok: false,
      error: {
        code: 'API_KEY_REQUIRED',
        messageAr: 'الصق مفتاح Gemini API قبل الضغط على اختبار المفتاح.',
        messageEn: 'Paste your Gemini API key before clicking Test Key.',
        rawError: 'Empty API key',
      },
    };
  }

  try {
    const response = await fetch('/api/gemini/test-key', {
      method: 'POST',
      headers: {
        'x-goog-api-key': cleanKey,
        Accept: 'application/json',
      },
    });

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      models?: RuntimeGeminiModel[];
      modelCount?: number;
      messageAr?: string;
      messageEn?: string;
      code?: string;
      rawError?: string;
    };

    if (response.ok && data.ok) {
      return {
        ok: true,
        models: Array.isArray(data.models) ? data.models : [],
        modelCount: typeof data.modelCount === 'number' ? data.modelCount : 0,
        messageAr: data.messageAr,
        messageEn: data.messageEn,
      };
    }

    return {
      ok: false,
      error: {
        code: data.code || 'INVALID_KEY',
        messageAr: data.messageAr || 'فشل التحقق من مفتاح Gemini API.',
        messageEn: data.messageEn || 'Failed to validate Gemini API key.',
        rawError: data.rawError || `HTTP ${response.status}`,
        status: response.status,
      },
    };
  } catch (err) {
    return { ok: false, error: normalizeClientError(err) };
  }
}

export interface StreamChatOptions {
  apiKey: string;
  messages: ChatMessage[];
  settings: StudioSettings;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export async function sendGeminiChatMessage({
  apiKey,
  messages,
  settings,
  signal,
  onDelta,
}: StreamChatOptions): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new StudioApiError({
      code: 'API_KEY_REQUIRED',
      messageAr: 'أضف مفتاح Gemini API في صفحة الإعدادات أولاً.',
      messageEn: 'Add your Gemini API key in Settings first.',
      rawError: 'Missing API key',
    });
  }

  if (!settings.model) {
    throw new StudioApiError({
      code: 'MODEL_REQUIRED',
      messageAr: 'اختر موديلاً من القائمة قبل إرسال الرسالة.',
      messageEn: 'Select a model from the runtime list before sending.',
      rawError: 'No model selected',
    });
  }

  const safetySettings = SAFETY_CATEGORIES.filter(
    (cat) => settings.safetySettings[cat] && settings.safetySettings[cat] !== 'DEFAULT',
  ).map((cat) => ({
    category: cat,
    threshold: settings.safetySettings[cat],
  }));

  let response: Response;
  try {
    response = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      signal,
      body: JSON.stringify({
        messages: messages
          .filter((m) => !m.isError)
          .map((m) => ({ role: m.role, content: m.content })),
        model: settings.model,
        systemInstruction: settings.systemInstruction,
        temperature: settings.useCustomTemperature ? settings.temperature : null,
        maxOutputTokens: settings.useCustomMaxTokens ? settings.maxOutputTokens : null,
        safetySettings,
        stream: settings.streamResponses,
        language: settings.language,
      }),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new StudioApiError(normalizeClientError(err));
  }

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      code?: string;
      messageAr?: string;
      messageEn?: string;
      rawError?: string;
      error?: string;
    };
    throw new StudioApiError({
      code: data.code || 'API_ERROR',
      messageAr: data.messageAr || 'صار خطأ أثناء الاتصال بـ Gemini API.',
      messageEn: data.messageEn || 'Error communicating with Gemini API.',
      rawError: data.rawError || data.error || `HTTP ${response.status}`,
      status: response.status,
    });
  }

  if (!settings.streamResponses) {
    const data = (await response.json()) as { text?: string };
    const text = String(data?.text || '');
    onDelta(text);
    return text;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new StudioApiError({
      code: 'STREAM_ERROR',
      messageAr: 'تعذّر قراءة البث المباشر للرد.',
      messageEn: 'Streaming response body is unavailable.',
      rawError: 'Missing readable stream',
    });
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonPart = trimmed.slice(5).trim();
      if (!jsonPart) continue;

      let event: {
        type: string;
        text?: string;
        code?: string;
        messageAr?: string;
        messageEn?: string;
        rawError?: string;
      };
      try {
        event = JSON.parse(jsonPart);
      } catch {
        continue;
      }

      if (event.type === 'error') {
        throw new StudioApiError({
          code: event.code || 'API_ERROR',
          messageAr: event.messageAr || 'صار خطأ أثناء بث الرد.',
          messageEn: event.messageEn || 'Error while streaming reply.',
          rawError: event.rawError || 'Unknown stream error',
        });
      }

      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        onDelta(event.text);
      }
    }
  }

  if (!fullText) {
    throw new StudioApiError({
      code: 'EMPTY_RESPONSE',
      messageAr: 'انتهى الاتصال بدون أي رد من الموديل. اضغط إعادة المحاولة.',
      messageEn: 'The model completed without generating output. Please retry.',
      rawError: 'Empty streamed response',
    });
  }

  return fullText;
}
