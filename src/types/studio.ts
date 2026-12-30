export type ScreenId = 'chat' | 'preview' | 'files' | 'code' | 'settings' | 'whats-new';

export type LanguageCode = 'en' | 'ar' | 'fr' | 'es';

export type ThemeMode = 'obsidian' | 'midnight' | 'daylight';

export type ApiProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter';

export type AiModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-helium'
  | 'gpt-4o-mini'
  | 'gpt-4o'
  | 'o3-mini'
  | 'claude-3-5-haiku-20241022'
  | 'claude-3-5-sonnet-20241022'
  | 'claude-3-7-sonnet'
  | 'deepseek/deepseek-r1'
  | 'meta-llama/llama-3.3-70b-instruct';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface UserApiKeys {
  gemini?: string;
  openai?: string;
  anthropic?: string;
  openrouter?: string;
}

export interface ApiKeyTestStatus {
  status: 'untested' | 'testing' | 'valid' | 'invalid';
  message?: string;
  testedAt?: number;
}

export interface ModelMetadata {
  id: AiModelId;
  name: string;
  provider: ApiProviderId;
  providerLabel: string;
  description: string;
  tag: string;
}

export const SUPPORTED_MODELS: ModelMetadata[] = [
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    provider: 'gemini',
    providerLabel: 'Google',
    description: 'Ultra-fast (~600ms), lightweight, and ideal for quick iterations.',
    tag: 'Fastest',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'gemini',
    providerLabel: 'Google',
    description: 'Advanced reasoning, multimodal understanding, and code architecture.',
    tag: 'Deep Thinker',
  },
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    provider: 'gemini',
    providerLabel: 'Google',
    description: 'Balanced speed, high precision, and creative fluency.',
    tag: 'Balanced',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    description: 'Lightweight flagship intelligence with rapid completion speeds.',
    tag: 'Fast & Smart',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    providerLabel: 'OpenAI',
    description: 'High-capability omni model for complex reasoning and frontend tasks.',
    tag: 'Flagship',
  },
  {
    id: 'o3-mini',
    name: 'o3-mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    description: 'STEM reasoning, logic verification, and complex algorithmic coding.',
    tag: 'Math & Code',
  },
  {
    id: 'claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    description: 'Blazing fast responses with crisp human-like writing.',
    tag: 'Snappy',
  },
  {
    id: 'claude-3-5-sonnet-20241022',
    name: 'Claude 3.5 Sonnet',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    description: 'The industry benchmark for TypeScript, UI craft, and debugging.',
    tag: 'Top Coder',
  },
  {
    id: 'claude-3-7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    description: 'Hybrid thinking model capable of both rapid and extended reasoning.',
    tag: 'Hybrid Thought',
  },
  {
    id: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    description: 'Open reasoning model with chain-of-thought verification via OpenRouter.',
    tag: 'Open Weights',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    name: 'Llama 3.3 70B',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    description: 'Meta state-of-the-art open model with broad world knowledge.',
    tag: 'Meta Open',
  },
];

export function getProviderForModel(modelId: string): ApiProviderId {
  const meta = SUPPORTED_MODELS.find((m) => m.id === modelId);
  if (meta) return meta.provider;
  const m = modelId.toLowerCase();
  if (m.startsWith('gemini')) return 'gemini';
  if (m.startsWith('gpt') || m.startsWith('o1') || m.startsWith('o3')) return 'openai';
  if (m.startsWith('claude')) return 'anthropic';
  if (m.includes('/') || m.includes('deepseek') || m.includes('llama')) return 'openrouter';
  return 'gemini';
}

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'document' | 'text';
  data?: string; // base64 payload for image or PDF
  textContent?: string; // plain text for code/txt/md/json
  previewUrl?: string; // data URL for rendering image thumbnails
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: AttachmentItem[];
  isError?: boolean;
  model?: string;
  provider?: ApiProviderId;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface WorkspaceFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'code' | 'document';
  language?: string;
  content?: string; // text/code content
  dataUrl?: string; // data URL for images or binary files
  source: 'upload' | 'chat' | 'created';
  createdAt: number;
  updatedAt: number;
}

export interface StudioSettings {
  language: LanguageCode;
  theme: ThemeMode;
  model: AiModelId;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  streamResponses: boolean;
  enterToSend: boolean;
  autoExtractCode: boolean;
  showTimestamps: boolean;
}

export interface ExtractedCodeBlock {
  language: string;
  code: string;
  index: number;
}
