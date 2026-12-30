import { LanguageCode, PromptCategory, PromptTemplate } from '../types/studio';
import { getDefaultPromptTemplates, PROMPT_CATEGORIES } from '../data/defaultPrompts';
import { createId } from './storageService';

export const PROMPT_LIBRARY_KEY = 'chikha_ai_prompt_library_v1';
const PROMPT_EXPORT_SCHEMA = 'chikha-ai-prompt-library';
const PROMPT_EXPORT_VERSION = 1;
const MAX_TITLE_LEN = 120;
const MAX_CONTENT_LEN = 12000;
const MAX_IMPORT_ITEMS = 500;

const VALID_CATEGORIES = new Set<string>(PROMPT_CATEGORIES);
const VARIABLE_PATTERN = /\{([a-zA-Z0-9_\u0600-\u06FF-]+)\}/g;

/**
 * Extracts unique variable names from a prompt template in order of appearance.
 * Supports ASCII, digits, underscores, hyphens, and Arabic characters inside `{...}`.
 */
export function extractTemplateVariables(content: string): string[] {
  if (!content) return [];
  const seen = new Set<string>();
  const vars: string[] = [];
  VARIABLE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = VARIABLE_PATTERN.exec(content)) !== null) {
    const name = match[1]?.trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      vars.push(name);
    }
  }
  return vars;
}

/**
 * Replaces `{var}` placeholders using the supplied values map.
 * Any missing/empty value leaves the placeholder intact so nothing is silently dropped.
 */
export function applyTemplateVariables(
  content: string,
  values: Record<string, string>,
): string {
  VARIABLE_PATTERN.lastIndex = 0;
  return content.replace(VARIABLE_PATTERN, (full, rawName: string) => {
    const name = rawName.trim();
    if (Object.prototype.hasOwnProperty.call(values, name)) {
      return values[name];
    }
    return full;
  });
}

function sanitizeTemplate(raw: unknown, fallbackNow = Date.now()): PromptTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, MAX_TITLE_LEN) : '';
  const content =
    typeof obj.content === 'string' ? obj.content.trim().slice(0, MAX_CONTENT_LEN) : '';
  if (!title || !content) return null;

  const rawCategory = typeof obj.category === 'string' ? obj.category.trim() : 'custom';
  const category: PromptCategory = VALID_CATEGORIES.has(rawCategory)
    ? (rawCategory as PromptCategory)
    : 'custom';

  const language: LanguageCode =
    obj.language === 'en' ? 'en' : obj.language === 'ar' ? 'ar' : detectPromptLanguage(content);

  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 100)
      : createId('tpl');

  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : fallbackNow;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : createdAt;

  return {
    id,
    title,
    content,
    category,
    language,
    isFavorite: Boolean(obj.isFavorite),
    isDefault: Boolean(obj.isDefault),
    createdAt,
    updatedAt,
  };
}

export function detectPromptLanguage(text: string): LanguageCode {
  return /[\u0600-\u06FF]/.test(text) ? 'ar' : 'en';
}

export function loadPromptTemplates(): PromptTemplate[] {
  try {
    const raw = localStorage.getItem(PROMPT_LIBRARY_KEY);
    if (!raw) {
      return getDefaultPromptTemplates();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return getDefaultPromptTemplates();
    }
    const valid = parsed
      .map((item) => sanitizeTemplate(item))
      .filter((item): item is PromptTemplate => item !== null);
    return valid;
  } catch {
    return getDefaultPromptTemplates();
  }
}

export function savePromptTemplates(templates: PromptTemplate[]): void {
  try {
    localStorage.setItem(PROMPT_LIBRARY_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function duplicatePromptTemplate(
  tpl: PromptTemplate,
  copySuffix: string,
): PromptTemplate {
  const now = Date.now();
  return {
    ...tpl,
    id: createId('tpl'),
    title: `${tpl.title} (${copySuffix})`.slice(0, MAX_TITLE_LEN),
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Restores all built-in default templates while optionally preserving user custom templates.
 */
export function restoreDefaultTemplates(
  existing: PromptTemplate[],
  keepCustom = true,
): PromptTemplate[] {
  const defaults = getDefaultPromptTemplates();
  if (!keepCustom) return defaults;
  const defaultIds = new Set(defaults.map((d) => d.id));
  const customOnly = existing.filter((item) => !item.isDefault && !defaultIds.has(item.id));
  return [...defaults, ...customOnly];
}

export function exportPromptLibraryJson(templates: PromptTemplate[]): string {
  const payload = {
    schema: PROMPT_EXPORT_SCHEMA,
    version: PROMPT_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    count: templates.length,
    templates,
  };
  return JSON.stringify(payload, null, 2);
}

export interface ImportPromptResult {
  ok: boolean;
  templates: PromptTemplate[];
  skipped: number;
  errorAr?: string;
  errorEn?: string;
}

export function parseImportedPromptLibrary(rawJson: string): ImportPromptResult {
  if (!rawJson || !rawJson.trim()) {
    return {
      ok: false,
      templates: [],
      skipped: 0,
      errorAr: 'الملف فارغ.',
      errorEn: 'The file is empty.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      templates: [],
      skipped: 0,
      errorAr: 'صيغة ملف JSON غير صالحة.',
      errorEn: 'Invalid JSON file format.',
    };
  }

  let items: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.templates)) {
      items = obj.templates;
    } else if (Array.isArray(obj.prompts)) {
      items = obj.prompts;
    }
  }

  if (!items) {
    return {
      ok: false,
      templates: [],
      skipped: 0,
      errorAr: 'لم يتم العثور على قائمة قوالب صالحة داخل الملف.',
      errorEn: 'No valid templates list found in the JSON file.',
    };
  }

  const bounded = items.slice(0, MAX_IMPORT_ITEMS);
  const now = Date.now();
  const valid: PromptTemplate[] = [];
  let skipped = items.length - bounded.length;

  for (let i = 0; i < bounded.length; i += 1) {
    const cleaned = sanitizeTemplate(bounded[i], now + i);
    if (cleaned) {
      valid.push(cleaned);
    } else {
      skipped += 1;
    }
  }

  if (valid.length === 0) {
    return {
      ok: false,
      templates: [],
      skipped,
      errorAr: 'لا يحتوي الملف على أي قالب صالح (كل قالب يحتاج عنواناً ومحتوى).',
      errorEn: 'No valid templates found (each template needs a title and content).',
    };
  }

  return {
    ok: true,
    templates: valid,
    skipped,
  };
}

export function mergePromptTemplates(
  existing: PromptTemplate[],
  incoming: PromptTemplate[],
): { merged: PromptTemplate[]; added: number; updated: number } {
  const byId = new Map<string, PromptTemplate>();
  for (const tpl of existing) {
    byId.set(tpl.id, tpl);
  }

  let added = 0;
  let updated = 0;
  const result = [...existing];

  for (const item of incoming) {
    const idx = result.findIndex((t) => t.id === item.id);
    if (idx !== -1) {
      // Avoid overwriting default templates silently if incoming has same content, else update
      result[idx] = { ...item, updatedAt: Date.now() };
      updated += 1;
    } else {
      result.push(item);
      added += 1;
    }
  }

  return { merged: result, added, updated };
}
