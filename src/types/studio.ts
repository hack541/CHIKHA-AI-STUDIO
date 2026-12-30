export type ScreenId = 'chat' | 'preview' | 'files' | 'code' | 'settings';

export type LanguageCode = 'en' | 'ar' | 'fr' | 'es';

export type ThemeMode = 'obsidian' | 'midnight' | 'daylight';

export type AiModelId = 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen' | 'gemini-helium';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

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
