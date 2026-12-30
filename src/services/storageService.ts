import {
  ApiKeyTestStatus,
  ApiProviderId,
  AttachmentItem,
  Conversation,
  ExtractedCodeBlock,
  StudioSettings,
  UserApiKeys,
  WorkspaceFile,
} from '../types/studio';

const CONVERSATIONS_KEY = 'chikha_studio_conversations_v1';
const ACTIVE_CONV_KEY = 'chikha_studio_active_conv_v1';
const FILES_KEY = 'chikha_studio_files_v1';
const SETTINGS_KEY = 'chikha_studio_settings_v1';
const PREVIEW_HTML_KEY = 'chikha_studio_preview_html_v1';
const API_KEYS_KEY = 'chikha_studio_user_api_keys_v1';
const API_STATUS_KEY = 'chikha_studio_api_status_v1';

export const DEFAULT_SETTINGS: StudioSettings = {
  language: 'en',
  theme: 'obsidian',
  model: 'gemini-3.5-flash-lite',
  thinkingLevel: 'low',
  systemInstruction: '',
  streamResponses: true,
  enterToSend: true,
  autoExtractCode: true,
  showTimestamps: true,
};

export const DEFAULT_PREVIEW_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top right, rgba(236, 72, 153, 0.2), transparent 45%),
                  radial-gradient(circle at bottom left, rgba(147, 51, 234, 0.22), transparent 50%),
                  #08060D;
      color: #F5F2FB;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #171222;
      border: 1px solid rgba(168, 85, 247, 0.28);
      border-radius: 20px;
      padding: 28px;
      box-shadow: 0 24px 48px rgba(0,0,0,0.45);
    }
    .kicker {
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #EC4899;
      font-weight: 600;
      margin-bottom: 10px;
    }
    h1 {
      font-size: 24px;
      line-height: 1.25;
      margin-bottom: 10px;
    }
    p {
      color: #B7ADC9;
      font-size: 14px;
      line-height: 1.6;
      margin-bottom: 20px;
    }
    button {
      width: 100%;
      padding: 12px 16px;
      border-radius: 12px;
      border: none;
      background: linear-gradient(135deg, #9333EA, #EC4899);
      color: white;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    .counter {
      margin-top: 14px;
      text-align: center;
      font-size: 13px;
      color: #B7ADC9;
      font-variant-numeric: tabular-nums;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="kicker">CHIKHA AI STUDIO 2027</div>
    <h1>Interactive Preview Canvas</h1>
    <p>Ask CHIKHA AI to design a mobile screen, landing page, or SVG component, then click Preview on any HTML block to render it live here.</p>
    <button id="btn">Test Interaction</button>
    <div class="counter" id="out">Interactions: 0</div>
  </div>
  <script>
    let count = 0;
    document.getElementById('btn').addEventListener('click', () => {
      count += 1;
      document.getElementById('out').textContent = 'Interactions: ' + count;
    });
  </script>
</body>
</html>`;

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors cleanly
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

export function loadWorkspaceFiles(): WorkspaceFile[] {
  try {
    const raw = localStorage.getItem(FILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkspaceFiles(files: WorkspaceFile[]): void {
  try {
    localStorage.setItem(FILES_KEY, JSON.stringify(files));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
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

export function loadPreviewHtml(): string {
  try {
    return localStorage.getItem(PREVIEW_HTML_KEY) || DEFAULT_PREVIEW_HTML;
  } catch {
    return DEFAULT_PREVIEW_HTML;
  }
}

export function savePreviewHtml(html: string): void {
  try {
    localStorage.setItem(PREVIEW_HTML_KEY, html);
  } catch {
    // Ignore storage errors
  }
}

export function loadUserApiKeys(): UserApiKeys {
  try {
    const raw = localStorage.getItem(API_KEYS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveUserApiKeys(keys: UserApiKeys): void {
  try {
    localStorage.setItem(API_KEYS_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage errors
  }
}

export function loadApiKeyStatuses(): Record<ApiProviderId, ApiKeyTestStatus> {
  const defaults: Record<ApiProviderId, ApiKeyTestStatus> = {
    gemini: { status: 'untested' },
    openai: { status: 'untested' },
    anthropic: { status: 'untested' },
    openrouter: { status: 'untested' },
  };
  try {
    const raw = localStorage.getItem(API_STATUS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveApiKeyStatuses(statuses: Record<ApiProviderId, ApiKeyTestStatus>): void {
  try {
    localStorage.setItem(API_STATUS_KEY, JSON.stringify(statuses));
  } catch {
    // Ignore storage errors
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function inferLanguageFromFilename(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    html: 'html',
    htm: 'html',
    css: 'css',
    json: 'json',
    md: 'markdown',
    py: 'python',
    svg: 'svg',
    txt: 'text',
    csv: 'csv',
    sh: 'bash',
    sql: 'sql',
  };
  return map[ext] || 'text';
}

export function extensionForLanguage(lang: string): string {
  const map: Record<string, string> = {
    typescript: 'ts',
    ts: 'ts',
    tsx: 'tsx',
    javascript: 'js',
    js: 'js',
    jsx: 'jsx',
    html: 'html',
    css: 'css',
    json: 'json',
    markdown: 'md',
    md: 'md',
    python: 'py',
    py: 'py',
    svg: 'svg',
    bash: 'sh',
    sql: 'sql',
    text: 'txt',
  };
  return map[lang.toLowerCase()] || 'txt';
}

export interface SvgValidationResult {
  valid: boolean;
  issues: string[];
  warnings: string[];
}

export function validateSvgContent(svgText: string): SvgValidationResult {
  const issues: string[] = [];
  const warnings: string[] = [];
  const trimmed = svgText.trim();
  if (!trimmed) {
    return { valid: false, issues: ['SVG file is empty.'], warnings };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');
    const parserError = doc.querySelector('parsererror');
    if (parserError) {
      issues.push(parserError.textContent?.trim() || 'Malformed XML/SVG syntax.');
    }
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') {
      issues.push('Root element must be <svg>.');
    } else {
      if (!root.getAttribute('viewBox') && (!root.getAttribute('width') || !root.getAttribute('height'))) {
        warnings.push('Missing viewBox or explicit width/height attributes.');
      }
      if (root.querySelector('script')) {
        warnings.push('Contains <script> element, which is unsupported in static icon rendering.');
      }
      if (root.querySelector('foreignObject')) {
        warnings.push('Contains <foreignObject>, which may not render in all contexts.');
      }
      const allEls = [root, ...Array.from(root.querySelectorAll('*'))];
      for (const el of allEls) {
        for (const attr of Array.from(el.attributes)) {
          if (attr.name.toLowerCase().startsWith('on')) {
            warnings.push(`Unsupported inline event attribute "${attr.name}" on <${el.tagName}>.`);
            break;
          }
        }
      }
    }
  } catch {
    issues.push('Unable to parse SVG XML.');
  }

  return {
    valid: issues.length === 0,
    issues,
    warnings,
  };
}

export async function readFileAsAttachment(file: File): Promise<AttachmentItem> {
  const mime = file.type || 'application/octet-stream';
  const isSvg = mime === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  const isRasterImage = mime.startsWith('image/') && !isSvg;
  const isPdf = mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isSvg) {
    const textContent = await file.text();
    const previewUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(textContent)}`;
    return {
      id: createId('att'),
      name: file.name,
      mimeType: 'image/svg+xml',
      size: file.size,
      kind: 'text',
      textContent: textContent.slice(0, 120_000),
      previewUrl,
    };
  }

  if (isRasterImage || isPdf) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
      reader.readAsDataURL(file);
    });
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    return {
      id: createId('att'),
      name: file.name,
      mimeType: isPdf ? 'application/pdf' : mime,
      size: file.size,
      kind: isRasterImage ? 'image' : 'document',
      data: base64,
      previewUrl: isRasterImage ? dataUrl : undefined,
    };
  }

  const textContent = await file.text();
  return {
    id: createId('att'),
    name: file.name,
    mimeType: mime || 'text/plain',
    size: file.size,
    kind: 'text',
    textContent: textContent.slice(0, 120_000),
  };
}

export function extractCodeBlocksFromMarkdown(markdown: string): ExtractedCodeBlock[] {
  const blocks: ExtractedCodeBlock[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push({
      language: (match[1] || 'text').toLowerCase(),
      code: match[2].trimEnd(),
      index: idx++,
    });
  }
  return blocks;
}

export function isPreviewableLanguage(lang: string): boolean {
  const normalized = lang.toLowerCase();
  return ['html', 'htm', 'svg', 'xml', 'css'].includes(normalized);
}

export function buildPreviewHtmlDocument(code: string, language: string): string {
  const lang = language.toLowerCase();
  if (lang === 'svg') {
    return `<!doctype html><html><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#08060D;">${code}</body></html>`;
  }
  if (lang === 'css') {
    return `<!doctype html><html><head><style>${code}</style></head><body><div class="preview-root"><h1>CSS Preview</h1><p>Styled element container</p><button>Action</button></div></body></html>`;
  }
  if (code.toLowerCase().includes('<html') || code.toLowerCase().includes('<!doctype')) {
    return code;
  }
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: system-ui, -apple-system, sans-serif;
      background: #08060D;
      color: #F5F2FB;
    }
  </style>
</head>
<body>${code}</body>
</html>`;
}
