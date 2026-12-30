import {
  ApiKeyTestStatus,
  Conversation,
  DEFAULT_SAFETY_SETTINGS,
  RouterApiEntry,
  RouterLogEntry,
  RuntimeGeminiModel,
  SharedProjectMemory,
  StudioSettings,
} from '../types/studio';
import { DEFAULT_TOOLS_SETTINGS } from './toolsService';

const CONVERSATIONS_KEY = 'chikha_ai_conversations_v2';
const LEGACY_CONVERSATIONS_KEY = 'chikha_studio_conversations_v1';
const ACTIVE_CONV_KEY = 'chikha_ai_active_conv_v2';
const SETTINGS_KEY = 'chikha_ai_settings_v2';
const GEMINI_KEY_STORAGE = 'chikha_ai_gemini_key_v2';
const LEGACY_KEYS_STORAGE = 'chikha_studio_user_api_keys_v1';
const GEMINI_STATUS_KEY = 'chikha_ai_gemini_status_v2';
const RUNTIME_MODELS_KEY = 'chikha_ai_runtime_models_v2';

const ROUTER_APIS_KEY = 'chikha_ai_router_apis_v1';
const ROUTER_LOGS_KEY = 'chikha_ai_router_logs_v1';
const SHARED_MEMORY_KEY = 'chikha_ai_shared_memory_v1';

export const DEFAULT_SETTINGS: StudioSettings = {
  language: 'ar',
  theme: 'dark',
  model: '',
  systemInstruction: '',
  useCustomTemperature: false,
  temperature: 1.0,
  useCustomMaxTokens: false,
  maxOutputTokens: 2048,
  safetySettings: { ...DEFAULT_SAFETY_SETTINGS },
  streamResponses: true,
  enterToSend: true,
  showTimestamps: true,
  tools: { ...DEFAULT_TOOLS_SETTINGS },
};

export const DEFAULT_SHARED_MEMORY: SharedProjectMemory = {
  currentTask: '',
  decisions: '',
  progress: '',
  rollingSummary: '',
  files: [],
  updatedAt: Date.now(),
};

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadConversations(): Conversation[] {
  try {
    const raw =
      localStorage.getItem(CONVERSATIONS_KEY) ||
      localStorage.getItem(LEGACY_CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    // Strip heavy binary base64 payloads so localStorage quota is never exceeded
    const sanitized: Conversation[] = conversations.map((conv) => ({
      ...conv,
      messages: conv.messages.map((msg) => {
        if (!msg.attachments || msg.attachments.length === 0) return msg;
        return {
          ...msg,
          attachments: msg.attachments.map((att) => ({
            id: att.id,
            kind: att.kind,
            name: att.name,
            mimeType: att.mimeType,
            size: att.size,
            durationSec: att.durationSec,
            textContent: att.textContent ? att.textContent.slice(0, 6000) : undefined,
            // Omit large dataBase64 / previewUrl in persistent storage
          })),
        };
      }),
    }));
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_CONV_KEY);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_CONV_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_CONV_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Omit<Partial<StudioSettings>, 'theme' | 'language'> & {
      theme?: string;
      language?: string;
    };

    let theme: 'dark' | 'light' = 'dark';
    if (parsed.theme === 'light' || parsed.theme === 'daylight') {
      theme = 'light';
    }

    const language: 'ar' | 'en' = parsed.language === 'en' ? 'en' : 'ar';

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language,
      theme,
      safetySettings: {
        ...DEFAULT_SAFETY_SETTINGS,
        ...(parsed.safetySettings || {}),
      },
      tools: {
        ...DEFAULT_TOOLS_SETTINGS,
        ...(parsed.tools || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: StudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadGeminiApiKey(): string {
  try {
    const direct = localStorage.getItem(GEMINI_KEY_STORAGE);
    if (direct && direct.trim()) return direct.trim();

    const legacyRaw = localStorage.getItem(LEGACY_KEYS_STORAGE);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { gemini?: string };
      if (legacy?.gemini && legacy.gemini.trim()) {
        return legacy.gemini.trim();
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadGeminiKeyStatus(): ApiKeyTestStatus {
  try {
    const raw = localStorage.getItem(GEMINI_STATUS_KEY);
    if (!raw) return { status: 'untested' };
    return JSON.parse(raw) as ApiKeyTestStatus;
  } catch {
    return { status: 'untested' };
  }
}

export function saveGeminiKeyStatus(status: ApiKeyTestStatus): void {
  try {
    localStorage.setItem(GEMINI_STATUS_KEY, JSON.stringify(status));
  } catch {
    // Ignore storage errors
  }
}

export function loadRuntimeModels(): RuntimeGeminiModel[] {
  try {
    const raw = localStorage.getItem(RUNTIME_MODELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRuntimeModels(models: RuntimeGeminiModel[]): void {
  try {
    localStorage.setItem(RUNTIME_MODELS_KEY, JSON.stringify(models));
  } catch {
    // Ignore storage errors
  }
}

// ---------- Multi-Provider Router Storage ----------

export function loadRouterApis(): RouterApiEntry[] {
  try {
    const raw = localStorage.getItem(ROUTER_APIS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((entry: RouterApiEntry, idx: number) => ({
          ...entry,
          priority: typeof entry.priority === 'number' ? entry.priority : idx + 1,
          concurrencyLimit: Math.max(1, Number(entry.concurrencyLimit || 2)),
          strengths: Array.isArray(entry.strengths) ? entry.strengths : ['fastChat'],
          status: entry.status || 'ready',
        }));
      }
    }

    // Seamless auto-migration from Stage 1 Gemini key if present
    const legacyKey = loadGeminiApiKey();
    if (legacyKey) {
      const legacyModels = loadRuntimeModels();
      const legacySettings = loadSettings();
      const selectedModel =
        legacySettings.model || (legacyModels[0]?.id ?? '');
      const modelMeta = legacyModels.find((m) => m.id === selectedModel);
      const migrated: RouterApiEntry = {
        id: createId('api'),
        name: 'Gemini Primary',
        provider: 'gemini',
        key: legacyKey,
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        model: selectedModel,
        strengths: ['code', 'reasoning', 'vision', 'longContext', 'fastChat'],
        priority: 1,
        enabled: true,
        concurrencyLimit: 2,
        contextLimit: modelMeta?.inputTokenLimit,
        status: 'ready',
        cachedModels: legacyModels,
      };
      saveRouterApis([migrated]);
      return [migrated];
    }

    return [];
  } catch {
    return [];
  }
}

export function saveRouterApis(apis: RouterApiEntry[]): void {
  try {
    localStorage.setItem(ROUTER_APIS_KEY, JSON.stringify(apis));
  } catch {
    // Ignore storage errors
  }
}

export function loadRouterLogs(): RouterLogEntry[] {
  try {
    const raw = localStorage.getItem(ROUTER_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRouterLogs(logs: RouterLogEntry[]): void {
  try {
    // Keep only latest 120 entries (private, zero keys/content)
    localStorage.setItem(ROUTER_LOGS_KEY, JSON.stringify(logs.slice(0, 120)));
  } catch {
    // Ignore storage errors
  }
}

export function loadSharedMemory(): SharedProjectMemory {
  try {
    const raw = localStorage.getItem(SHARED_MEMORY_KEY);
    if (!raw) return { ...DEFAULT_SHARED_MEMORY };
    const parsed = JSON.parse(raw) as Partial<SharedProjectMemory>;
    return {
      currentTask: parsed.currentTask || '',
      decisions: parsed.decisions || '',
      progress: parsed.progress || '',
      rollingSummary: parsed.rollingSummary || '',
      files: Array.isArray(parsed.files) ? parsed.files : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { ...DEFAULT_SHARED_MEMORY };
  }
}

export function saveSharedMemory(memory: SharedProjectMemory): void {
  try {
    localStorage.setItem(SHARED_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Ignore storage errors
  }
}

// ---------- Conversation Export Helpers ----------

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return cleaned || 'chikha-chat';
}

export function exportConversationAsMarkdown(conv: Conversation): void {
  const lines: string[] = [
    `# ${conv.title}`,
    '',
    `Exported: ${new Date().toISOString()}`,
    '',
    '---',
    '',
  ];

  for (const msg of conv.messages) {
    const speaker = msg.role === 'user' ? 'User' : 'CHIKHA AI';
    const time = new Date(msg.createdAt).toLocaleString();
    lines.push(`### ${speaker} · ${time}`);
    lines.push('');
    lines.push(msg.content);
    lines.push('');
  }

  triggerFileDownload(
    `${safeFilename(conv.title)}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8',
  );
}

export function exportConversationAsJson(conv: Conversation): void {
  triggerFileDownload(
    `${safeFilename(conv.title)}.json`,
    JSON.stringify(conv, null, 2),
    'application/json;charset=utf-8',
  );
}

export function exportAllConversationsAsJson(conversations: Conversation[]): void {
  const stamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `chikha-ai-history-${stamp}.json`,
    JSON.stringify(
      {
        app: 'CHIKHA AI',
        exportedAt: new Date().toISOString(),
        count: conversations.length,
        conversations,
      },
      null,
      2,
    ),
    'application/json;charset=utf-8',
  );
}
