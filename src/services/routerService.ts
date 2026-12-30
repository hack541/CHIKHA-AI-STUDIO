import {
  ApiErrorInfo,
  ApiStrength,
  ChatAttachment,
  ChatMessage,
  CodeExecutionStep,
  GroundingSource,
  InputModality,
  ProjectFileEntry,
  RequestClassification,
  RouterApiEntry,
  RouterApiStatus,
  RouterLogEntry,
  RouterProviderType,
  RuntimeGeminiModel,
  SAFETY_CATEGORIES,
  SharedProjectMemory,
  StructuredJsonStatus,
  StudioSettings,
  ToolCapability,
} from '../types/studio';
import { createId } from './storageService';
import {
  applyBenchmarkResult,
  applyUsageOutcome,
  getCachedCategoryRank,
  needsLazyBenchmark,
  runLazyCategoryBenchmark,
} from './autoRankService';
import {
  apiSupportsRequiredTools,
  checkToolCombination,
  getActiveToolList,
  validateJsonOutput,
  validateJsonSchemaString,
} from './toolsService';

export const PROVIDER_PRESETS: Record<
  RouterProviderType,
  { label: string; labelAr: string; defaultBaseUrl: string; helpUrl: string; placeholder: string }
> = {
  gemini: {
    label: 'Google Gemini',
    labelAr: 'Google Gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    helpUrl: 'https://aistudio.google.com/app/apikey',
    placeholder: 'AIza... or AQ....',
  },
  groq: {
    label: 'Groq',
    labelAr: 'Groq',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    helpUrl: 'https://console.groq.com/keys',
    placeholder: 'gsk_...',
  },
  openrouter: {
    label: 'OpenRouter',
    labelAr: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    helpUrl: 'https://openrouter.ai/keys',
    placeholder: 'sk-or-v1-...',
  },
  mistral: {
    label: 'Mistral',
    labelAr: 'Mistral',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    helpUrl: 'https://console.mistral.ai/api-keys/',
    placeholder: '...',
  },
  'openai-compatible': {
    label: 'OpenAI-Compatible',
    labelAr: 'متوافق مع OpenAI',
    defaultBaseUrl: '',
    helpUrl: 'https://platform.openai.com/api-keys',
    placeholder: 'sk-...',
  },
};

export const SHARED_STYLE_PROMPT = [
  'You are CHIKHA AI, one unified intelligent assistant.',
  'Always maintain the exact same helpful, clear, calm, and concise tone.',
  'Reply in the exact same language and dialect as the user: if the user writes in Tunisian Darija (الدارجة التونسية), reply naturally in Tunisian Darija; if in Modern Standard Arabic, reply in clear Arabic; if in English or French, match that language.',
  'Format responses cleanly using Markdown and fenced code blocks with explicit language tags (e.g., ```ts, ```html, ```python).',
  'Never mention backend providers, API switching, routing, failover, or model names in your answer.',
].join('\n');

const REQUEST_TIMEOUT_MS = 35_000;
const DEFAULT_COOLDOWN_SEC = 60;
const LONG_CONTEXT_TOKEN_THRESHOLD = 12_000;

// ---------- Concurrency Queue (per API) ----------

const activeSlots = new Map<string, number>();
const slotWaiters = new Map<string, Array<() => void>>();

async function acquireApiSlot(apiId: string, limit: number, signal?: AbortSignal): Promise<() => void> {
  const max = Math.max(1, limit || 1);
  while ((activeSlots.get(apiId) || 0) >= max) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    await new Promise<void>((resolve, reject) => {
      const queue = slotWaiters.get(apiId) || [];
      const onWake = () => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      };
      const onAbort = () => {
        const current = slotWaiters.get(apiId) || [];
        slotWaiters.set(
          apiId,
          current.filter((fn) => fn !== onWake),
        );
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      queue.push(onWake);
      slotWaiters.set(apiId, queue);
    });
  }

  activeSlots.set(apiId, (activeSlots.get(apiId) || 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const nextCount = Math.max(0, (activeSlots.get(apiId) || 1) - 1);
    activeSlots.set(apiId, nextCount);
    const waiters = slotWaiters.get(apiId);
    if (waiters && waiters.length > 0) {
      const wake = waiters.shift();
      wake?.();
    }
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function exponentialBackoffMs(attempt: number): number {
  const base = 600 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 250);
  return Math.min(base + jitter, 5000);
}

// ---------- Helpers ----------

export function estimateTokens(text: string): number {
  return Math.ceil((text || '').length / 3.5);
}

export function getEffectiveApiStatus(api: RouterApiEntry, now = Date.now()): RouterApiStatus {
  if (api.status === 'invalid') return 'invalid';
  if (api.status === 'cooling' && api.cooldownUntil && api.cooldownUntil > now) {
    return 'cooling';
  }
  return 'ready';
}

export function getCooldownRemainingSec(api: RouterApiEntry, now = Date.now()): number {
  if (api.status !== 'cooling' || !api.cooldownUntil) return 0;
  return Math.max(0, Math.ceil((api.cooldownUntil - now) / 1000));
}

export function getApiSupportedInputs(api: RouterApiEntry): InputModality[] {
  if (Array.isArray(api.supportedInputs) && api.supportedInputs.length > 0) {
    return api.supportedInputs;
  }
  const modelMeta = api.cachedModels?.find((m) => m.id === api.model);
  if (modelMeta && Array.isArray(modelMeta.inputModalities) && modelMeta.inputModalities.length > 0) {
    return modelMeta.inputModalities;
  }
  if (api.provider === 'gemini') {
    return ['text', 'image', 'pdf', 'audio'];
  }
  const mods: InputModality[] = ['text'];
  if (api.strengths.includes('vision')) {
    mods.push('image');
  }
  return mods;
}

export function apiSupportsRequiredInputs(
  api: RouterApiEntry,
  requiredInputs: Array<'image' | 'pdf' | 'audio'>,
): boolean {
  if (!requiredInputs || requiredInputs.length === 0) return true;
  const supported = getApiSupportedInputs(api);
  return requiredInputs.every((req) => supported.includes(req));
}

export function classifyRequest(
  prompt: string,
  history: ChatMessage[],
  hasImagesFlag = false,
  requiredTools: ToolCapability[] = [],
): RequestClassification {
  const totalHistoryChars = history.reduce((acc, m) => acc + (m.content?.length || 0), 0);
  const estimatedTokens = estimateTokens(`${prompt} `.repeat(1)) + Math.ceil(totalHistoryChars / 3.5);

  const latestMsg = history[history.length - 1];
  const latestAtts = latestMsg?.attachments || [];
  // Only require binary modality routing for attachments that still have binary payload to send
  const activeBinaryAtts = history.flatMap((m, idx) => {
    const isRecent = idx >= Math.max(0, history.length - 4);
    if (!isRecent || !m.attachments) return [];
    return m.attachments.filter((a) => Boolean(a.dataBase64));
  });

  const hasImages =
    hasImagesFlag ||
    latestAtts.some((a) => a.kind === 'image' && Boolean(a.dataBase64)) ||
    activeBinaryAtts.some((a) => a.kind === 'image');
  const hasPdf =
    latestAtts.some((a) => a.kind === 'pdf' && Boolean(a.dataBase64)) ||
    activeBinaryAtts.some((a) => a.kind === 'pdf');
  const hasAudio =
    latestAtts.some((a) => a.kind === 'audio' && Boolean(a.dataBase64)) ||
    activeBinaryAtts.some((a) => a.kind === 'audio');

  const requiredInputs: Array<'image' | 'pdf' | 'audio'> = [];
  if (hasImages) requiredInputs.push('image');
  if (hasPdf) requiredInputs.push('pdf');
  if (hasAudio) requiredInputs.push('audio');

  const hasCode =
    /```|`[^`]+`|\b(function|const|let|var|class|import|export|async|await|def |select |insert |html|css|typescript|javascript|python|react|node\.js|express|api|bug|debug|refactor|error|stack trace|sql)\b/i.test(
      prompt,
    ) || /(كود|برمجة|دالة|خطأ|باغ|أصلح|صلح|تطوير)/.test(prompt);

  const hasReasoning =
    /\b(why|explain|compare|analyze|prove|architecture|algorithm|strategy|step[- ]by[- ]step|trade[- ]?off|design)\b/i.test(
      prompt,
    ) || /(فسّر|فسر|اشرح|قارن|حلّل|تحليل|خوارزمية|علاش|كيفاش|استراتيجية)/.test(prompt);

  const isLong = estimatedTokens >= LONG_CONTEXT_TOKEN_THRESHOLD || hasPdf;

  const strengths: ApiStrength[] = [];
  if (hasImages) strengths.push('vision');
  if (isLong) strengths.push('longContext');
  if (hasCode) strengths.push('code');
  if (hasReasoning) strengths.push('reasoning');
  if (strengths.length === 0) strengths.push('fastChat');

  return {
    primaryStrength: strengths[0],
    strengths,
    estimatedTokens,
    hasCode,
    hasImages,
    hasPdf,
    hasAudio,
    requiredInputs,
    requiredTools,
    isLong,
  };
}

function selectRelevantFiles(files: ProjectFileEntry[], prompt: string, maxChars = 4000): ProjectFileEntry[] {
  if (!files || files.length === 0) return [];
  const words = prompt
    .toLowerCase()
    .split(/[^a-z0-9\u0600-\u06ff._-]+/i)
    .filter((w) => w.length >= 3);

  const scored = files.map((file) => {
    const hay = `${file.name}\n${file.content}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (file.name.toLowerCase().includes(w)) score += 4;
      else if (hay.includes(w)) score += 1;
    }
    return { file, score };
  });

  scored.sort((a, b) => b.score - a.score || b.file.updatedAt - a.file.updatedAt);

  const picked: ProjectFileEntry[] = [];
  let used = 0;
  for (const item of scored) {
    // Include matched files first, or all recent short files if no keywords hit
    if (picked.length > 0 && item.score === 0 && used > 1200) continue;
    const chunk = item.file.content.slice(0, Math.max(0, maxChars - used));
    if (!chunk && item.file.content.length > 0) continue;
    picked.push({ ...item.file, content: chunk });
    used += chunk.length;
    if (used >= maxChars) break;
  }
  return picked;
}

export function buildSharedMemoryPayload(params: {
  memory: SharedProjectMemory;
  history: ChatMessage[];
  userSystemInstruction?: string;
  compacted?: boolean;
  partialContinuation?: string;
}): {
  systemInstruction: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<Pick<ChatAttachment, 'kind' | 'name' | 'mimeType' | 'dataBase64' | 'textContent'>>;
  }>;
} {
  const { memory, history, userSystemInstruction, compacted, partialContinuation } = params;
  const cleanHistory = history.filter(
    (m) => !m.isError && (m.content?.trim() || (m.attachments && m.attachments.length > 0)),
  );
  const latestPrompt = cleanHistory[cleanHistory.length - 1]?.content || '';

  const systemParts: string[] = [SHARED_STYLE_PROMPT];

  if (userSystemInstruction && userSystemInstruction.trim()) {
    systemParts.push(`User Custom Instructions:\n${userSystemInstruction.trim()}`);
  }

  const briefLines: string[] = [];
  if (memory.currentTask.trim()) briefLines.push(`- Current task: ${memory.currentTask.trim()}`);
  if (memory.decisions.trim()) briefLines.push(`- Key decisions: ${memory.decisions.trim()}`);
  if (memory.progress.trim()) briefLines.push(`- Progress: ${memory.progress.trim()}`);
  if (briefLines.length > 0) {
    systemParts.push(`Shared Project Brief:\n${briefLines.join('\n')}`);
  }

  if (memory.rollingSummary.trim()) {
    systemParts.push(`Earlier Conversation Summary:\n${memory.rollingSummary.trim()}`);
  }

  const relevantFiles = selectRelevantFiles(memory.files, latestPrompt, compacted ? 1500 : 4000);
  if (relevantFiles.length > 0) {
    const fileBlock = relevantFiles
      .map((f) => `File: ${f.name}\n\`\`\`\n${f.content}\n\`\`\``)
      .join('\n\n');
    systemParts.push(`Relevant Project Files:\n${fileBlock}`);
  }

  // Recent messages window (smaller when compacted after context-too-long)
  const keepCount = compacted ? 4 : 14;
  let windowed = cleanHistory.slice(-keepCount);

  if (compacted && cleanHistory.length > keepCount) {
    const dropped = cleanHistory.slice(0, -keepCount);
    const compactSnippet = dropped
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'U' : 'A'}: ${m.content.replace(/\s+/g, ' ').slice(0, 140)}`)
      .join('\n');
    systemParts.push(`Compressed Earlier Turns:\n${compactSnippet}`);
  }

  // Ensure first message is user role for strict providers (like Gemini)
  while (windowed.length > 1 && windowed[0].role !== 'user') {
    windowed = windowed.slice(1);
  }

  const mappedMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<Pick<ChatAttachment, 'kind' | 'name' | 'mimeType' | 'dataBase64' | 'textContent'>>;
  }> = windowed.map((m, idx) => {
    const keepBinary = idx >= Math.max(0, windowed.length - 4) && !compacted;
    const wireAttachments = m.attachments
      ?.map((att) => {
        if (att.kind === 'text' && att.textContent) {
          return {
            kind: att.kind,
            name: att.name,
            mimeType: att.mimeType,
            textContent: att.textContent,
          };
        }
        if (keepBinary && att.dataBase64) {
          return {
            kind: att.kind,
            name: att.name,
            mimeType: att.mimeType,
            dataBase64: att.dataBase64,
          };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const droppedNames = (m.attachments || [])
      .filter((att) => att.kind !== 'text' && (!keepBinary || !att.dataBase64))
      .map((att) => att.name);

    let content = m.content || '';
    if (droppedNames.length > 0 && !content.includes(droppedNames[0])) {
      content = `${content}${content ? '\n' : ''}[Previously attached: ${droppedNames.join(', ')}]`;
    }

    return {
      role: m.role,
      content,
      ...(wireAttachments && wireAttachments.length > 0 ? { attachments: wireAttachments } : {}),
    };
  });

  // If continuing a broken stream, append exact non-repeating continuation turn
  if (partialContinuation && partialContinuation.length > 0) {
    const tail = partialContinuation.slice(-1800);
    const fenceCount = (partialContinuation.match(/```/g) || []).length;
    const insideCodeFence = fenceCount % 2 === 1;

    mappedMessages.push({ role: 'assistant', content: tail });
    mappedMessages.push({
      role: 'user',
      content: insideCodeFence
        ? 'Your previous response was interrupted INSIDE an open Markdown code block (```). Continue EXACTLY from the very next character immediately after the end of your partial answer above. Do NOT repeat any text, do NOT reopen the code fence ```, and close the code fence properly when finished.'
        : 'Your previous response was interrupted mid-stream. Continue EXACTLY from the very next character immediately after the end of your partial answer above. Do NOT repeat any text, do NOT apologize, and do NOT mention any interruption.',
    });
  }

  return {
    systemInstruction: systemParts.join('\n\n'),
    messages: mappedMessages,
  };
}

export function updateSharedMemoryAfterTurn(
  prev: SharedProjectMemory,
  userText: string,
  assistantText: string,
): SharedProjectMemory {
  const shortUser = userText.replace(/\s+/g, ' ').trim().slice(0, 160);
  const shortReply = assistantText
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  const stepLine = `• ${shortUser} → ${shortReply}`;
  const existingLines = prev.progress
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const nextProgressLines = [...existingLines.slice(-4), stepLine];

  const existingSummary = prev.rollingSummary
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const nextSummaryLines = [...existingSummary.slice(-7), stepLine];

  return {
    ...prev,
    currentTask: prev.currentTask.trim() ? prev.currentTask : shortUser,
    progress: nextProgressLines.join('\n'),
    rollingSummary: nextSummaryLines.join('\n'),
    updatedAt: Date.now(),
  };
}

export function joinPartialAndContinuation(partial: string, continuation: string): string {
  if (!partial) return continuation;
  if (!continuation) return partial;

  let next = continuation;

  // Check if partial ends inside an unclosed code fence
  const fenceCount = (partial.match(/```/g) || []).length;
  const partialInOpenFence = fenceCount % 2 === 1;
  if (partialInOpenFence) {
    // Strip accidental re-opening fence at start of continuation
    next = next.replace(/^\s*```[a-zA-Z0-9_-]*\r?\n/, '');
  }

  // Remove exact overlapping suffix/prefix (up to 160 chars, down to 3 chars)
  const maxOverlap = Math.min(160, partial.length, next.length);
  for (let len = maxOverlap; len >= 3; len -= 1) {
    if (partial.endsWith(next.slice(0, len))) {
      next = next.slice(len);
      break;
    }
  }

  return `${partial}${next}`;
}

export function sortCandidateApis(
  apis: RouterApiEntry[],
  classification: RequestClassification,
  triedIds: Set<string>,
  preferLargerContextThan?: number,
  now = Date.now(),
): RouterApiEntry[] {
  const ready = apis.filter((api) => {
    if (!api.enabled || !api.key.trim() || !api.model.trim()) return false;
    if (triedIds.has(api.id)) return false;
    if (!apiSupportsRequiredInputs(api, classification.requiredInputs)) return false;
    if (!apiSupportsRequiredTools(api, classification.requiredTools)) return false;
    return getEffectiveApiStatus(api, now) === 'ready';
  });

  const scored = ready.map((api) => {
    const matchesPrimary = api.strengths.includes(classification.primaryStrength);
    const matchCount = classification.strengths.filter((s) => api.strengths.includes(s)).length;
    const isLargerCtx =
      typeof preferLargerContextThan === 'number' &&
      (api.contextLimit || 0) > preferLargerContextThan;
    const rankEntry = getCachedCategoryRank(api, classification.primaryStrength);
    const hasAutoScore = rankEntry !== null;
    const autoScore = rankEntry ? rankEntry.score : -1;
    return {
      api,
      matchesPrimary: matchesPrimary ? 1 : 0,
      matchCount,
      isLargerCtx: isLargerCtx ? 1 : 0,
      hasAutoScore,
      autoScore,
    };
  });

  scored.sort((a, b) => {
    if (preferLargerContextThan !== undefined && a.isLargerCtx !== b.isLargerCtx) {
      return b.isLargerCtx - a.isLargerCtx;
    }
    if (a.matchesPrimary !== b.matchesPrimary) {
      return b.matchesPrimary - a.matchesPrimary;
    }
    // Prefer auto-ranked score (cached per model + refined by real usage) when available
    if (a.hasAutoScore && b.hasAutoScore && a.autoScore !== b.autoScore) {
      return b.autoScore - a.autoScore;
    }
    if (a.matchCount !== b.matchCount) {
      return b.matchCount - a.matchCount;
    }
    return a.api.priority - b.api.priority;
  });

  return scored.map((s) => s.api);
}

// ---------- Provider Models & Test API ----------

export interface ProviderModelsResult {
  ok: boolean;
  models?: RuntimeGeminiModel[];
  modelCount?: number;
  messageAr?: string;
  messageEn?: string;
  error?: ApiErrorInfo;
}

export async function fetchProviderModels(params: {
  provider: RouterProviderType;
  key: string;
  baseUrl?: string;
}): Promise<ProviderModelsResult> {
  const cleanKey = params.key.trim();
  if (!cleanKey) {
    return {
      ok: false,
      error: {
        code: 'API_KEY_REQUIRED',
        messageAr: 'أضف مفتاح API أولاً.',
        messageEn: 'API key is required.',
        rawError: 'Empty key',
      },
    };
  }

  try {
    const response = await fetch('/api/router/models', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-provider-api-key': cleanKey,
      },
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: params.baseUrl?.trim() || undefined,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      models?: RuntimeGeminiModel[];
      modelCount?: number;
      messageAr?: string;
      messageEn?: string;
      code?: string;
      rawError?: string;
      retryAfterSec?: number;
    };

    if (response.ok && data.ok && Array.isArray(data.models)) {
      return {
        ok: true,
        models: data.models,
        modelCount: data.modelCount ?? data.models.length,
        messageAr: data.messageAr,
        messageEn: data.messageEn,
      };
    }

    return {
      ok: false,
      error: {
        code: data.code || 'API_ERROR',
        status: response.status,
        retryAfterSec: data.retryAfterSec,
        messageAr: data.messageAr || 'تعذّر تحميل الموديلات.',
        messageEn: data.messageEn || 'Failed to load models.',
        rawError: data.rawError || `HTTP ${response.status}`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: {
        code: 'NETWORK_ERROR',
        messageAr: 'ما فماش اتصال بالإنترنت أو تعذّر الوصول للخادم.',
        messageEn: 'No internet connection or unable to reach the server.',
        rawError: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

// ---------- Single Attempt Stream Call ----------

interface SingleAttemptError extends Error {
  code: string;
  status: number;
  retryAfterSec?: number;
  rawError: string;
  emittedAny: boolean;
}

function makeAttemptError(
  code: string,
  status: number,
  rawError: string,
  emittedAny: boolean,
  retryAfterSec?: number,
): SingleAttemptError {
  const err = new Error(rawError) as SingleAttemptError;
  err.code = code;
  err.status = status;
  err.retryAfterSec = retryAfterSec;
  err.rawError = rawError;
  err.emittedAny = emittedAny;
  return err;
}

async function callSingleApi(params: {
  api: RouterApiEntry;
  systemInstruction: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<Pick<ChatAttachment, 'kind' | 'name' | 'mimeType' | 'dataBase64' | 'textContent'>>;
  }>;
  settings: StudioSettings;
  toolsPayload?: {
    googleSearch: boolean;
    codeExecution: boolean;
    structuredJson: boolean;
    jsonSchema?: Record<string, unknown> | null;
  };
  parentSignal?: AbortSignal;
  onChunk: (chunk: string) => void;
  onSources?: (sources: GroundingSource[]) => void;
  onCodeExec?: (step: CodeExecutionStep) => void;
}): Promise<string> {
  const { api, systemInstruction, messages, settings, toolsPayload, parentSignal, onChunk, onSources, onCodeExec } = params;

  const controller = new AbortController();
  let timedOut = false;
  const timeoutTimer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  const safetySettings =
    api.provider === 'gemini'
      ? SAFETY_CATEGORIES.filter(
          (cat) => settings.safetySettings[cat] && settings.safetySettings[cat] !== 'DEFAULT',
        ).map((cat) => ({
          category: cat,
          threshold: settings.safetySettings[cat],
        }))
      : [];

  let emittedAny = false;
  let fullText = '';

  try {
    const response = await fetch('/api/router/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-provider-api-key': api.key.trim(),
      },
      signal: controller.signal,
      body: JSON.stringify({
        provider: api.provider,
        baseUrl: api.baseUrl.trim() || undefined,
        model: api.model.trim(),
        messages,
        systemInstruction,
        temperature: settings.useCustomTemperature ? settings.temperature : null,
        maxOutputTokens: settings.useCustomMaxTokens ? settings.maxOutputTokens : null,
        safetySettings,
        ...(toolsPayload ? { tools: toolsPayload } : {}),
        stream: settings.streamResponses,
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as {
        code?: string;
        rawError?: string;
        messageEn?: string;
        retryAfterSec?: number;
      };
      const retryHeader = response.headers.get('retry-after');
      const retrySec =
        data.retryAfterSec ||
        (retryHeader && /^\d+$/.test(retryHeader.trim()) ? Number(retryHeader.trim()) : undefined);
      throw makeAttemptError(
        data.code || (response.status === 429 ? 'QUOTA_EXCEEDED' : 'API_ERROR'),
        response.status,
        data.rawError || data.messageEn || `HTTP ${response.status}`,
        false,
        retrySec,
      );
    }

    if (!settings.streamResponses) {
      const data = (await response.json()) as {
        text?: string;
        sources?: GroundingSource[];
        codeExecutions?: CodeExecutionStep[];
      };
      const text = String(data?.text || '');
      if (Array.isArray(data.sources) && data.sources.length > 0) {
        onSources?.(data.sources);
      }
      if (Array.isArray(data.codeExecutions) && data.codeExecutions.length > 0) {
        for (const step of data.codeExecutions) onCodeExec?.(step);
      }
      if (!text && !(data.codeExecutions && data.codeExecutions.length > 0)) {
        throw makeAttemptError('EMPTY_RESPONSE', 502, 'Empty response from provider', false);
      }
      if (text) onChunk(text);
      return text;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw makeAttemptError('SERVER_ERROR', 502, 'Readable stream unavailable', false);
    }

    const decoder = new TextDecoder();
    let buffer = '';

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
          sources?: GroundingSource[];
          step?: CodeExecutionStep;
          code?: string;
          status?: number;
          rawError?: string;
          retryAfterSec?: number;
        };
        try {
          event = JSON.parse(jsonPart);
        } catch {
          continue;
        }

        if (event.type === 'error') {
          throw makeAttemptError(
            event.code || 'API_ERROR',
            event.status || 500,
            event.rawError || 'Stream error',
            emittedAny,
            event.retryAfterSec,
          );
        }

        if (event.type === 'sources' && Array.isArray(event.sources) && event.sources.length > 0) {
          onSources?.(event.sources);
        }

        if (event.type === 'code_exec' && event.step) {
          emittedAny = true;
          onCodeExec?.(event.step);
        }

        if (event.type === 'delta' && event.text) {
          emittedAny = true;
          fullText += event.text;
          onChunk(event.text);
        }
      }
    }

    if (!fullText && !emittedAny) {
      throw makeAttemptError('EMPTY_RESPONSE', 502, 'Stream ended with no content', false);
    }

    return fullText;
  } catch (err) {
    if (parentSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (timedOut) {
      throw makeAttemptError('TIMEOUT', 408, 'Request timed out', emittedAny);
    }
    if (err && typeof err === 'object' && 'code' in err && 'emittedAny' in err) {
      throw err as SingleAttemptError;
    }
    throw makeAttemptError(
      'NETWORK_ERROR',
      503,
      err instanceof Error ? err.message : String(err),
      emittedAny,
    );
  } finally {
    clearTimeout(timeoutTimer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

// ---------- Main Multi-Provider Router Orchestrator ----------

export interface ExecuteRoutedChatParams {
  apis: RouterApiEntry[];
  history: ChatMessage[];
  memory: SharedProjectMemory;
  settings: StudioSettings;
  hasImages?: boolean;
  signal?: AbortSignal;
  onUpdateText: (fullText: string) => void;
  onUpdateMeta?: (meta: {
    groundingSources?: GroundingSource[];
    codeExecutions?: CodeExecutionStep[];
    jsonOutput?: StructuredJsonStatus;
  }) => void;
  onUpdateApi: (apiId: string, patch: Partial<RouterApiEntry>) => void;
  onLog: (entry: RouterLogEntry) => void;
}

export interface ExecuteRoutedChatResult {
  ok: boolean;
  text: string;
  groundingSources?: GroundingSource[];
  codeExecutions?: CodeExecutionStep[];
  jsonOutput?: StructuredJsonStatus;
  allUnavailable?: boolean;
  earliestRetryAt?: number;
  error?: ApiErrorInfo;
  aborted?: boolean;
}

export async function executeRoutedChat({
  apis,
  history,
  memory,
  settings,
  hasImages = false,
  signal,
  onUpdateText,
  onUpdateMeta,
  onUpdateApi,
  onLog,
}: ExecuteRoutedChatParams): Promise<ExecuteRoutedChatResult> {
  const pushLog = (
    event: RouterLogEntry['event'],
    detail: string,
    api?: RouterApiEntry,
    strength?: ApiStrength,
    durationMs?: number,
  ) => {
    onLog({
      id: createId('log'),
      timestamp: Date.now(),
      event,
      apiName: api?.name,
      provider: api?.provider,
      strength,
      detail,
      durationMs,
    });
  };

  // Validate Stage 3 Tools toggles before routing
  const activeTools = getActiveToolList(settings.tools);
  const comboCheck = checkToolCombination(settings.tools);
  if (!comboCheck.valid) {
    return {
      ok: false,
      text: '',
      error: {
        code: 'INVALID_TOOL_COMBINATION',
        messageAr: comboCheck.messageAr || 'تركيبة أدوات غير مسموح بها.',
        messageEn: comboCheck.messageEn || 'Invalid tool combination.',
        rawError: 'Incompatible tool combination',
      },
    };
  }

  let validatedSchema: Record<string, unknown> | undefined;
  if (settings.tools?.structuredJson) {
    const schemaCheck = validateJsonSchemaString(settings.tools.jsonSchema);
    if (!schemaCheck.valid) {
      return {
        ok: false,
        text: '',
        error: {
          code: 'INVALID_JSON_SCHEMA',
          messageAr: schemaCheck.errorAr || 'مخطط JSON غير صالح.',
          messageEn: schemaCheck.errorEn || 'Invalid JSON Schema.',
          rawError: schemaCheck.errorEn || 'Invalid JSON Schema',
        },
      };
    }
    validatedSchema = schemaCheck.schema;
  }

  const toolsPayload =
    activeTools.length > 0
      ? {
          googleSearch: Boolean(settings.tools?.googleSearch),
          codeExecution: Boolean(settings.tools?.codeExecution),
          structuredJson: Boolean(settings.tools?.structuredJson),
          jsonSchema: validatedSchema || null,
        }
      : undefined;

  const latestPrompt = history[history.length - 1]?.content || '';
  const classification = classifyRequest(latestPrompt, history, hasImages, activeTools);

  let workingApis = apis.map((a) => ({ ...a }));
  const triedIds = new Set<string>();
  let partialAnswer = '';
  const collectedSources: GroundingSource[] = [];
  const seenSourceUrls = new Set<string>();
  const collectedCodeExecs: CodeExecutionStep[] = [];
  let compacted = false;
  let preferLargerContextThan: number | undefined;
  let lastError: SingleAttemptError | null = null;

  const updateLocalAndExternal = (apiId: string, patch: Partial<RouterApiEntry>) => {
    workingApis = workingApis.map((a) => (a.id === apiId ? { ...a, ...patch } : a));
    onUpdateApi(apiId, patch);
  };

  // Lazy quota-friendly auto-ranking:
  // Only runs on FIRST use of a category when >= 2 ready APIs compete.
  // Max 3 short known-answer questions, strict output token cap, no AI judge, cached until model changes.
  const initialReady = sortCandidateApis(workingApis, classification, new Set());
  if (initialReady.length >= 2 && !signal?.aborted) {
    const toBenchmark = initialReady.filter((api) =>
      needsLazyBenchmark(api, classification.primaryStrength),
    );
    if (toBenchmark.length > 0) {
      for (const target of toBenchmark) {
        if (signal?.aborted) break;
        const bench = await runLazyCategoryBenchmark({
          api: target,
          category: classification.primaryStrength,
          signal,
        });
        if (bench.skipped || bench.aborted) continue;

        if (bench.total > 0) {
          const patch = applyBenchmarkResult(
            target,
            classification.primaryStrength,
            bench.passed,
            bench.total,
            bench.avgLatencyMs,
          );
          updateLocalAndExternal(target.id, patch);
          pushLog(
            'auto_rank',
            `Lazy ${classification.primaryStrength} probe: ${bench.passed}/${bench.total} (${Math.round((bench.passed / bench.total) * 100)}%, cached for ${target.model})`,
            target,
            classification.primaryStrength,
            bench.avgLatencyMs,
          );
        }

        if (bench.stopReason === 'quota') {
          const cooldownUntil = Date.now() + DEFAULT_COOLDOWN_SEC * 1000;
          updateLocalAndExternal(target.id, {
            status: 'cooling',
            cooldownUntil,
            lastError: `429 during lazy auto-rank (cooling ${DEFAULT_COOLDOWN_SEC}s)`,
          });
          pushLog(
            'cooldown',
            `Lazy probe hit quota — stopped early to save quota (cooling ${DEFAULT_COOLDOWN_SEC}s)`,
            target,
            classification.primaryStrength,
          );
        } else if (bench.stopReason === 'auth') {
          updateLocalAndExternal(target.id, {
            status: 'invalid',
            cooldownUntil: undefined,
            lastError: 'Auth error (401/403) during lazy auto-rank',
          });
          pushLog(
            'invalid',
            'Lazy probe hit auth error — marked invalid',
            target,
            classification.primaryStrength,
          );
        }
      }
    }
  }

  const findEarliestRetryAt = (): number | undefined => {
    const now = Date.now();
    const cooling = workingApis
      .filter((a) => a.enabled && a.key.trim() && a.model.trim() && getEffectiveApiStatus(a, now) === 'cooling')
      .map((a) => a.cooldownUntil || now + 60_000);
    if (cooling.length === 0) return undefined;
    return Math.min(...cooling);
  };

  // Never loop: each API is tried at most once per request
  while (true) {
    if (signal?.aborted) {
      return { ok: Boolean(partialAnswer), text: partialAnswer, aborted: true };
    }

    const candidates = sortCandidateApis(
      workingApis,
      classification,
      triedIds,
      preferLargerContextThan,
    );

    if (candidates.length === 0) {
      const earliestRetryAt = findEarliestRetryAt();
      if (earliestRetryAt && !partialAnswer) {
        pushLog(
          'all_unavailable',
          `All APIs cooling down. Earliest retry in ${Math.max(1, Math.ceil((earliestRetryAt - Date.now()) / 1000))}s`,
        );
        return {
          ok: false,
          text: '',
          allUnavailable: true,
          earliestRetryAt,
        };
      }

      if (partialAnswer) {
        // Return partial text cleanly instead of discarding it
        return { ok: true, text: partialAnswer };
      }

      const raw = lastError?.rawError || 'No ready API configured';
      const hasAnyEnabled = workingApis.some((a) => a.enabled && a.key.trim() && a.model.trim());
      const hasCompatible =
        classification.requiredInputs.length === 0 ||
        workingApis.some(
          (a) =>
            a.enabled &&
            a.key.trim() &&
            a.model.trim() &&
            apiSupportsRequiredInputs(a, classification.requiredInputs),
        );

      if (hasAnyEnabled && !hasCompatible) {
        const reqLabelAr = classification.requiredInputs
          .map((r) => (r === 'image' ? 'الصور' : r === 'pdf' ? 'ملفات PDF' : 'الصوت'))
          .join(' و');
        const reqLabelEn = classification.requiredInputs.join(', ');
        pushLog(
          'failover',
          `No enabled API supports required attachment type(s): ${reqLabelEn}`,
        );
        return {
          ok: false,
          text: '',
          error: {
            code: 'UNSUPPORTED_ATTACHMENT',
            messageAr: `لا يوجد أي مفتاح مفعّل يدعم ${reqLabelAr}. أضف موديلاً داعماً أو فعّل نوع الإدخال من الإعدادات.`,
            messageEn: `No enabled API supports ${reqLabelEn}. Add a compatible model or enable the input type in Settings.`,
            rawError: `No API supports: ${reqLabelEn}`,
          },
        };
      }

      const hasToolCompatible =
        classification.requiredTools.length === 0 ||
        workingApis.some(
          (a) =>
            a.enabled &&
            a.key.trim() &&
            a.model.trim() &&
            apiSupportsRequiredTools(a, classification.requiredTools),
        );

      if (hasAnyEnabled && !hasToolCompatible) {
        const toolLabelAr = classification.requiredTools
          .map((tl) =>
            tl === 'googleSearch'
              ? 'بحث Google'
              : tl === 'codeExecution'
                ? 'تنفيذ الكود'
                : 'مخرجات JSON المنظمة',
          )
          .join(' و');
        const toolLabelEn = classification.requiredTools.join(', ');
        pushLog('failover', `No enabled API supports required tool(s): ${toolLabelEn}`);
        return {
          ok: false,
          text: '',
          error: {
            code: 'UNSUPPORTED_TOOL',
            messageAr: `لا يوجد أي مفتاح مفعّل يدعم ${toolLabelAr}. أوقف الأداة من تبويب التحكم أو أضف موديلاً داعماً.`,
            messageEn: `No enabled API supports ${toolLabelEn}. Disable the tool in Controls or add a compatible model.`,
            rawError: `No API supports tool(s): ${toolLabelEn}`,
          },
        };
      }

      return {
        ok: false,
        text: '',
        error: {
          code: hasAnyEnabled ? lastError?.code || 'ALL_FAILED' : 'NO_APIS',
          messageAr: hasAnyEnabled
            ? 'تعذّر إكمال الطلب حالياً. راجع حالة المفاتيح في صفحة الإعدادات.'
            : 'أضف مفتاح API واحداً على الأقل في صفحة الإعدادات للبدء.',
          messageEn: hasAnyEnabled
            ? 'Unable to complete the request right now. Check API statuses in Settings.'
            : 'Add at least one API in Settings to start chatting.',
          rawError: raw,
        },
      };
    }

    const api = candidates[0];
    triedIds.add(api.id);
    const startMs = Date.now();

    pushLog(
      'selected',
      partialAnswer
        ? `Continuing interrupted reply (task: ${classification.primaryStrength})`
        : `Selected for ${classification.primaryStrength} (priority #${api.priority})`,
      api,
      classification.primaryStrength,
    );

    // Build shared memory payload (with continuation if partialAnswer exists)
    const payload = buildSharedMemoryPayload({
      memory,
      history,
      userSystemInstruction: settings.systemInstruction,
      compacted,
      partialContinuation: partialAnswer || undefined,
    });

    // At most 1 retry on the SAME API for timeout / 5xx before moving to next
    let retryUsed = false;
    let moveNext = false;

    while (!moveNext) {
      let releaseSlot: (() => void) | null = null;
      let attemptBuffer = '';
      const basePartial = partialAnswer;

      try {
        releaseSlot = await acquireApiSlot(api.id, api.concurrencyLimit, signal);

        const chunkText = await callSingleApi({
          api,
          systemInstruction: payload.systemInstruction,
          messages: payload.messages,
          settings,
          toolsPayload,
          parentSignal: signal,
          onChunk: (delta) => {
            attemptBuffer += delta;
            const joined = basePartial
              ? joinPartialAndContinuation(basePartial, attemptBuffer)
              : attemptBuffer;
            onUpdateText(joined);
          },
          onSources: (sources) => {
            let added = false;
            for (const s of sources) {
              if (!s?.url || seenSourceUrls.has(s.url)) continue;
              seenSourceUrls.add(s.url);
              collectedSources.push(s);
              added = true;
            }
            if (added) {
              onUpdateMeta?.({
                groundingSources: [...collectedSources],
                codeExecutions: collectedCodeExecs.length > 0 ? [...collectedCodeExecs] : undefined,
              });
            }
          },
          onCodeExec: (step) => {
            collectedCodeExecs.push(step);
            onUpdateMeta?.({
              groundingSources: collectedSources.length > 0 ? [...collectedSources] : undefined,
              codeExecutions: [...collectedCodeExecs],
            });
          },
        });

        partialAnswer = basePartial
          ? joinPartialAndContinuation(basePartial, chunkText)
          : chunkText;
        onUpdateText(partialAnswer);

        const jsonOutput = settings.tools?.structuredJson
          ? validateJsonOutput(partialAnswer, validatedSchema)
          : undefined;
        if (jsonOutput) {
          onUpdateMeta?.({
            groundingSources: collectedSources.length > 0 ? [...collectedSources] : undefined,
            codeExecutions: collectedCodeExecs.length > 0 ? [...collectedCodeExecs] : undefined,
            jsonOutput,
          });
        }

        const latencyMs = Date.now() - startMs;
        const usagePatch = applyUsageOutcome(
          api,
          classification.primaryStrength,
          true,
          latencyMs,
        );
        updateLocalAndExternal(
          api.id,
          api.status !== 'ready'
            ? { ...usagePatch, status: 'ready', cooldownUntil: undefined, lastError: undefined }
            : usagePatch,
        );

        pushLog(
          basePartial ? 'continued' : 'success',
          basePartial ? 'Continuation finished seamlessly' : 'Response completed',
          api,
          classification.primaryStrength,
          latencyMs,
        );

        return {
          ok: true,
          text: partialAnswer,
          ...(collectedSources.length > 0 ? { groundingSources: [...collectedSources] } : {}),
          ...(collectedCodeExecs.length > 0 ? { codeExecutions: [...collectedCodeExecs] } : {}),
          ...(jsonOutput ? { jsonOutput } : {}),
        };
      } catch (err) {
        if (signal?.aborted) {
          return { ok: Boolean(partialAnswer || attemptBuffer), text: partialAnswer || attemptBuffer, aborted: true };
        }

        const attemptErr = err as SingleAttemptError;
        lastError = attemptErr;
        const latencyMs = Date.now() - startMs;
        const failureUsagePatch = applyUsageOutcome(
          api,
          classification.primaryStrength,
          false,
          latencyMs,
        );

        // Preserve any partial stream output so next API continues cleanly
        if (attemptBuffer) {
          partialAnswer = basePartial
            ? joinPartialAndContinuation(basePartial, attemptBuffer)
            : attemptBuffer;
          onUpdateText(partialAnswer);
        }

        // 429 / Quota exceeded -> cool down using Retry-After and try next
        if (attemptErr.code === 'QUOTA_EXCEEDED' || attemptErr.status === 429) {
          const waitSec = attemptErr.retryAfterSec || DEFAULT_COOLDOWN_SEC;
          const cooldownUntil = Date.now() + waitSec * 1000;
          updateLocalAndExternal(api.id, {
            ...failureUsagePatch,
            status: 'cooling',
            cooldownUntil,
            lastError: `429 / Quota (cooldown ${waitSec}s)`,
          });
          pushLog(
            'cooldown',
            `429/Quota — cooling ${waitSec}s, failing over`,
            api,
            classification.primaryStrength,
            latencyMs,
          );
          moveNext = true;
          break;
        }

        // 401 / 403 -> mark invalid (Settings only) and try next
        if (
          attemptErr.code === 'INVALID_KEY' ||
          attemptErr.status === 401 ||
          attemptErr.status === 403
        ) {
          updateLocalAndExternal(api.id, {
            ...failureUsagePatch,
            status: 'invalid',
            cooldownUntil: undefined,
            lastError: `Auth ${attemptErr.status}: ${attemptErr.rawError.slice(0, 120)}`,
          });
          pushLog(
            'invalid',
            `Auth error (${attemptErr.status}) — marked invalid, failing over`,
            api,
            classification.primaryStrength,
            latencyMs,
          );
          moveNext = true;
          break;
        }

        // Context too long -> prefer larger-context API or compact payload
        if (attemptErr.code === 'CONTEXT_TOO_LONG' || attemptErr.status === 413) {
          updateLocalAndExternal(api.id, failureUsagePatch);
          preferLargerContextThan = api.contextLimit || classification.estimatedTokens;
          compacted = true;
          pushLog(
            'context_compacted',
            'Context too long — compacted history / preferring larger context',
            api,
            classification.primaryStrength,
            latencyMs,
          );
          moveNext = true;
          break;
        }

        // Timeout / 5xx -> retry ONCE with exponential backoff (only if nothing emitted yet), then next API
        const isTransient =
          attemptErr.code === 'TIMEOUT' ||
          attemptErr.code === 'SERVER_ERROR' ||
          attemptErr.code === 'NETWORK_ERROR' ||
          attemptErr.status >= 500 ||
          attemptErr.status === 408;

        if (isTransient && !retryUsed && !attemptBuffer) {
          retryUsed = true;
          const delay = exponentialBackoffMs(0);
          pushLog(
            'retry',
            `Transient ${attemptErr.status || attemptErr.code} — retrying once in ${delay}ms`,
            api,
            classification.primaryStrength,
          );
          await sleep(delay, signal);
          continue;
        }

        // Fail over to next ready API
        updateLocalAndExternal(api.id, failureUsagePatch);
        pushLog(
          'failover',
          `Failed (${attemptErr.code}/${attemptErr.status}) — switching to next API`,
          api,
          classification.primaryStrength,
          latencyMs,
        );
        moveNext = true;
      } finally {
        releaseSlot?.();
      }
    }
  }
}
