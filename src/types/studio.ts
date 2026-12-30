export type ScreenId = 'chat' | 'prompts' | 'controls' | 'settings' | 'whats-new';

export type LanguageCode = 'ar' | 'en';

export type ThemeMode = 'dark' | 'light';

export type SafetyCategory =
  | 'HARM_CATEGORY_HARASSMENT'
  | 'HARM_CATEGORY_HATE_SPEECH'
  | 'HARM_CATEGORY_SEXUALLY_EXPLICIT'
  | 'HARM_CATEGORY_DANGEROUS_CONTENT';

export type SafetyThreshold =
  | 'DEFAULT'
  | 'BLOCK_NONE'
  | 'BLOCK_ONLY_HIGH'
  | 'BLOCK_MEDIUM_AND_ABOVE'
  | 'BLOCK_LOW_AND_ABOVE';

export type SafetySettingsMap = Record<SafetyCategory, SafetyThreshold>;

export const SAFETY_CATEGORIES: SafetyCategory[] = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
];

export const DEFAULT_SAFETY_SETTINGS: SafetySettingsMap = {
  HARM_CATEGORY_HARASSMENT: 'DEFAULT',
  HARM_CATEGORY_HATE_SPEECH: 'DEFAULT',
  HARM_CATEGORY_SEXUALLY_EXPLICIT: 'DEFAULT',
  HARM_CATEGORY_DANGEROUS_CONTENT: 'DEFAULT',
};

export interface RuntimeGeminiModel {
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

export type ToolCapability = 'googleSearch' | 'codeExecution' | 'structuredJson';

export interface ToolsSettings {
  googleSearch: boolean;
  codeExecution: boolean;
  structuredJson: boolean;
  jsonSchema: string;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface CodeExecutionStep {
  kind: 'code' | 'result';
  language?: string;
  code?: string;
  outcome?: string;
  output?: string;
}

export interface StructuredJsonStatus {
  valid: boolean;
  schemaApplied: boolean;
  error?: string;
}

export type InputModality = 'text' | 'image' | 'pdf' | 'audio';

export type AttachmentKind = 'image' | 'pdf' | 'text' | 'audio';

export interface ChatAttachment {
  id: string;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string; // Raw base64 (no data: URL prefix) for image, pdf, audio
  textContent?: string; // Decoded UTF-8 text for text/code files
  durationSec?: number; // Recorded duration for audio attachments
  previewUrl?: string; // Lightweight data URL for displaying image thumbnails
}

export interface ApiKeyTestStatus {
  status: 'untested' | 'testing' | 'valid' | 'invalid';
  message?: string;
  rawError?: string;
  modelCount?: number;
  testedAt?: number;
}

export interface ApiErrorInfo {
  code: string;
  messageAr: string;
  messageEn: string;
  rawError: string;
  status?: number;
  retryAfterSec?: number;
}

export interface GeneratedImageMeta {
  id: string; // Stored as Blob in IndexedDB (never base64 in localStorage)
  mimeType: string;
  prompt: string;
  aspectRatio: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  editedAt?: number;
  isError?: boolean;
  rawError?: string;
  model?: string;
  attachments?: ChatAttachment[];
  groundingSources?: GroundingSource[];
  codeExecutions?: CodeExecutionStep[];
  jsonOutput?: StructuredJsonStatus;
  generatedImages?: GeneratedImageMeta[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface StudioSettings {
  language: LanguageCode;
  theme: ThemeMode;
  model: string;
  systemInstruction: string;
  useCustomTemperature: boolean;
  temperature: number;
  useCustomMaxTokens: boolean;
  maxOutputTokens: number;
  safetySettings: SafetySettingsMap;
  streamResponses: boolean;
  enterToSend: boolean;
  showTimestamps: boolean;
  tools: ToolsSettings;
}

export interface ExtractedCodeBlock {
  language: string;
  code: string;
  index: number;
}

// ---------- Multi-Provider AI Router Types ----------

export type RouterProviderType =
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'mistral'
  | 'openai-compatible';

export type ApiStrength =
  | 'code'
  | 'reasoning'
  | 'vision'
  | 'longContext'
  | 'fastChat';

export const ALL_STRENGTHS: ApiStrength[] = [
  'code',
  'reasoning',
  'vision',
  'longContext',
  'fastChat',
];

export type RouterApiStatus = 'ready' | 'cooling' | 'invalid';

export interface RouterApiEntry {
  id: string;
  name: string;
  provider: RouterProviderType;
  key: string;
  baseUrl: string;
  model: string;
  strengths: ApiStrength[];
  priority: number; // Lower number = higher priority
  enabled: boolean;
  concurrencyLimit: number;
  contextLimit?: number;
  status: RouterApiStatus;
  cooldownUntil?: number; // Unix ms
  lastError?: string;
  lastTestedAt?: number;
  cachedModels?: RuntimeGeminiModel[];
  supportedInputs?: InputModality[]; // Explicit user override or inferred from provider/model metadata
  supportedTools?: ToolCapability[]; // Explicit user override or inferred from provider/model metadata
  autoRank?: Partial<Record<ApiStrength, CategoryRankScore>>;
}

export interface CategoryRankScore {
  model: string; // Cache invalidated whenever api.model !== model
  score: number; // 0-100 blended score (benchmark + real usage)
  benchScore?: number; // 0-100 from max 3 short known-answer checks
  benchPassed?: number;
  benchTotal?: number;
  benchAt?: number;
  usageCount: number;
  usageSuccess: number;
  avgLatencyMs?: number;
  lastUpdatedAt: number;
}

export type RouterLogEventType =
  | 'selected'
  | 'success'
  | 'retry'
  | 'failover'
  | 'cooldown'
  | 'simulated_quota'
  | 'invalid'
  | 'continued'
  | 'context_compacted'
  | 'all_unavailable'
  | 'auto_rank'
  | 'image_gen'
  | 'test';

export interface RouterLogEntry {
  id: string;
  timestamp: number;
  event: RouterLogEventType;
  apiName?: string;
  provider?: RouterProviderType;
  strength?: ApiStrength;
  detail: string; // Never includes keys or message content
  durationMs?: number;
}

export interface RequestClassification {
  primaryStrength: ApiStrength;
  strengths: ApiStrength[];
  estimatedTokens: number;
  hasCode: boolean;
  hasImages: boolean;
  hasPdf: boolean;
  hasAudio: boolean;
  requiredInputs: Array<'image' | 'pdf' | 'audio'>;
  requiredTools: ToolCapability[];
  isLong: boolean;
}

export interface ProjectFileEntry {
  id: string;
  name: string;
  content: string;
  updatedAt: number;
}

export interface SharedProjectMemory {
  currentTask: string;
  decisions: string;
  progress: string;
  rollingSummary: string;
  files: ProjectFileEntry[];
  updatedAt: number;
}

export interface AllUnavailableState {
  earliestRetryAt: number;
  pendingText: string;
  conversationId: string;
  assistantPlaceholderId: string;
  historyForRequest: ChatMessage[];
}

// ---------- Prompt Library Types ----------

export type PromptCategory =
  | 'coding'
  | 'debugging'
  | 'translation'
  | 'writing'
  | 'studying'
  | 'summarizing'
  | 'custom';

export interface PromptTemplate {
  id: string;
  title: string;
  category: PromptCategory;
  language: LanguageCode;
  content: string;
  isFavorite: boolean;
  isDefault?: boolean;
  createdAt: number;
  updatedAt: number;
}

