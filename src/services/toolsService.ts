import {
  RouterApiEntry,
  StructuredJsonStatus,
  ToolCapability,
  ToolsSettings,
} from '../types/studio';

export const DEFAULT_TOOLS_SETTINGS: ToolsSettings = {
  googleSearch: false,
  codeExecution: false,
  structuredJson: false,
  jsonSchema: '',
};

export const ALL_TOOL_CAPABILITIES: ToolCapability[] = [
  'googleSearch',
  'codeExecution',
  'structuredJson',
];

export const SAMPLE_JSON_SCHEMAS: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  schema: string;
}> = [
  {
    id: 'free',
    labelAr: 'JSON حر',
    labelEn: 'Free JSON',
    schema: '',
  },
  {
    id: 'tasks',
    labelAr: 'قائمة مهام',
    labelEn: 'Task List',
    schema: JSON.stringify(
      {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short list title' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                task: { type: 'string' },
                priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              },
              required: ['task', 'priority'],
            },
          },
        },
        required: ['title', 'tasks'],
      },
      null,
      2,
    ),
  },
  {
    id: 'summary',
    labelAr: 'ملخّص منظّم',
    labelEn: 'Structured Summary',
    schema: JSON.stringify(
      {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
          sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
        },
        required: ['summary', 'keyPoints'],
      },
      null,
      2,
    ),
  },
];

const VALID_JSON_TYPES = new Set([
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
]);

export interface SchemaValidationResult {
  valid: boolean;
  isEmpty: boolean;
  schema?: Record<string, unknown>;
  errorAr?: string;
  errorEn?: string;
}

function validateSchemaNode(
  node: unknown,
  path: string,
): { ok: true } | { ok: false; errorAr: string; errorEn: string } {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return {
      ok: false,
      errorAr: `العنصر (${path}) يجب أن يكون كائن JSON صالحاً.`,
      errorEn: `Schema node (${path}) must be a JSON object.`,
    };
  }

  const obj = node as Record<string, unknown>;

  if (obj.type !== undefined) {
    if (typeof obj.type === 'string') {
      if (!VALID_JSON_TYPES.has(obj.type)) {
        const hint =
          obj.type === obj.type.toUpperCase() && VALID_JSON_TYPES.has(obj.type.toLowerCase())
            ? ` (use lowercase "${obj.type.toLowerCase()}")`
            : '';
        return {
          ok: false,
          errorAr: `نوع غير مدعوم "${obj.type}" في ${path}. استعمل أحرف صغيرة مثل object, array, string, number, integer, boolean.`,
          errorEn: `Unsupported type "${obj.type}" at ${path}${hint}.`,
        };
      }
    } else {
      return {
        ok: false,
        errorAr: `الحقل type في ${path} يجب أن يكون نصاً.`,
        errorEn: `Field "type" at ${path} must be a string.`,
      };
    }
  }

  if (obj.type === 'object') {
    if (
      !obj.properties ||
      typeof obj.properties !== 'object' ||
      Array.isArray(obj.properties) ||
      Object.keys(obj.properties as Record<string, unknown>).length === 0
    ) {
      return {
        ok: false,
        errorAr: `في ${path}: الكائن (object) يحتاج إلى حقل properties غير فارغ.`,
        errorEn: `At ${path}: "object" schema must define non-empty "properties".`,
      };
    }
    const props = obj.properties as Record<string, unknown>;
    for (const [key, child] of Object.entries(props)) {
      const check = validateSchemaNode(child, `${path}.properties.${key}`);
      if (!check.ok) return check;
    }
  } else if (obj.properties !== undefined) {
    if (typeof obj.properties !== 'object' || Array.isArray(obj.properties) || !obj.properties) {
      return {
        ok: false,
        errorAr: `الحقل properties في ${path} يجب أن يكون كائناً.`,
        errorEn: `Field "properties" at ${path} must be an object.`,
      };
    }
    for (const [key, child] of Object.entries(obj.properties as Record<string, unknown>)) {
      const check = validateSchemaNode(child, `${path}.properties.${key}`);
      if (!check.ok) return check;
    }
  }

  if (obj.items !== undefined) {
    const check = validateSchemaNode(obj.items, `${path}.items`);
    if (!check.ok) return check;
  }

  if (obj.required !== undefined) {
    if (
      !Array.isArray(obj.required) ||
      obj.required.some((r) => typeof r !== 'string' || !r.trim())
    ) {
      return {
        ok: false,
        errorAr: `الحقل required في ${path} يجب أن يكون مصفوفة أسماء حقول (نصوص).`,
        errorEn: `Field "required" at ${path} must be an array of non-empty strings.`,
      };
    }
  }

  if (obj.enum !== undefined && (!Array.isArray(obj.enum) || obj.enum.length === 0)) {
    return {
      ok: false,
      errorAr: `الحقل enum في ${path} يجب أن يكون مصفوفة غير فارغة.`,
      errorEn: `Field "enum" at ${path} must be a non-empty array.`,
    };
  }

  return { ok: true };
}

export function validateJsonSchemaString(raw: string): SchemaValidationResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: true, isEmpty: true };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON';
    return {
      valid: false,
      isEmpty: false,
      errorAr: `صيغة JSON غير صالحة في المخطط: ${msg}`,
      errorEn: `Invalid JSON syntax in schema: ${msg}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      isEmpty: false,
      errorAr: 'يجب أن يكون مخطط JSON عبارة عن كائن يبدأ بـ { وينتهي بـ }.',
      errorEn: 'JSON Schema must be an object ({ ... }).',
    };
  }

  const nodeCheck = validateSchemaNode(parsed, 'root');
  if (!nodeCheck.ok) {
    return {
      valid: false,
      isEmpty: false,
      errorAr: nodeCheck.errorAr,
      errorEn: nodeCheck.errorEn,
    };
  }

  return {
    valid: true,
    isEmpty: false,
    schema: parsed as Record<string, unknown>,
  };
}

function validateValueAgainstSchema(
  value: unknown,
  schema: Record<string, unknown>,
  path: string,
): string | null {
  const expectedType = schema.type;
  if (typeof expectedType === 'string') {
    if (expectedType === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return `${path} expected object`;
      }
      const record = value as Record<string, unknown>;
      if (Array.isArray(schema.required)) {
        for (const reqKey of schema.required) {
          if (typeof reqKey === 'string' && !(reqKey in record)) {
            return `${path} missing required field "${reqKey}"`;
          }
        }
      }
      if (schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)) {
        for (const [key, propSchema] of Object.entries(schema.properties as Record<string, unknown>)) {
          if (key in record && propSchema && typeof propSchema === 'object' && !Array.isArray(propSchema)) {
            const err = validateValueAgainstSchema(
              record[key],
              propSchema as Record<string, unknown>,
              `${path}.${key}`,
            );
            if (err) return err;
          }
        }
      }
    } else if (expectedType === 'array') {
      if (!Array.isArray(value)) return `${path} expected array`;
      if (schema.items && typeof schema.items === 'object' && !Array.isArray(schema.items)) {
        for (let i = 0; i < value.length; i += 1) {
          const err = validateValueAgainstSchema(
            value[i],
            schema.items as Record<string, unknown>,
            `${path}[${i}]`,
          );
          if (err) return err;
        }
      }
    } else if (expectedType === 'string') {
      if (typeof value !== 'string') return `${path} expected string`;
    } else if (expectedType === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${path} expected number`;
    } else if (expectedType === 'integer') {
      if (typeof value !== 'number' || !Number.isInteger(value)) return `${path} expected integer`;
    } else if (expectedType === 'boolean') {
      if (typeof value !== 'boolean') return `${path} expected boolean`;
    }
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const matches = schema.enum.some((e) => Object.is(e, value));
    if (!matches) {
      return `${path} must be one of: ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`;
    }
  }

  return null;
}

export function validateJsonOutput(
  text: string,
  schema?: Record<string, unknown>,
): StructuredJsonStatus {
  const raw = (text || '').trim();
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch (err) {
    return {
      valid: false,
      schemaApplied: Boolean(schema),
      error: err instanceof Error ? err.message : 'Response is not valid JSON',
    };
  }

  if (schema) {
    const schemaError = validateValueAgainstSchema(parsed, schema, '$');
    if (schemaError) {
      return {
        valid: false,
        schemaApplied: true,
        error: schemaError,
      };
    }
  }

  return {
    valid: true,
    schemaApplied: Boolean(schema),
  };
}

export function getActiveToolList(tools?: ToolsSettings): ToolCapability[] {
  if (!tools) return [];
  const active: ToolCapability[] = [];
  if (tools.googleSearch) active.push('googleSearch');
  if (tools.codeExecution) active.push('codeExecution');
  if (tools.structuredJson) active.push('structuredJson');
  return active;
}

export function checkToolCombination(tools?: ToolsSettings): {
  valid: boolean;
  messageAr?: string;
  messageEn?: string;
} {
  if (!tools) return { valid: true };
  if (tools.structuredJson && (tools.googleSearch || tools.codeExecution)) {
    return {
      valid: false,
      messageAr:
        'لا يسمح الـ API بدمج «مخرجات JSON المنظمة» مع «بحث Google» أو «تنفيذ الكود» في نفس الطلب.',
      messageEn:
        'The API does not allow combining Structured JSON output with Google Search grounding or Code execution in the same request.',
    };
  }
  return { valid: true };
}

export function getApiSupportedTools(api: RouterApiEntry): ToolCapability[] {
  if (Array.isArray(api.supportedTools)) {
    return api.supportedTools;
  }
  const modelMeta = api.cachedModels?.find((m) => m.id === api.model);
  if (modelMeta && Array.isArray(modelMeta.supportedTools)) {
    return modelMeta.supportedTools;
  }

  const lowerModel = (api.model || '').toLowerCase();
  if (api.provider === 'gemini') {
    // Pure TTS, embedding, or image-only models don't support chat tools
    if (
      lowerModel.includes('tts') ||
      lowerModel.includes('embedding') ||
      lowerModel.includes('imagen')
    ) {
      return [];
    }
    return ['googleSearch', 'codeExecution', 'structuredJson'];
  }

  // OpenAI-compatible providers support structured JSON mode only (not Gemini Google Search / Code Execution)
  return ['structuredJson'];
}

export function apiSupportsRequiredTools(
  api: RouterApiEntry,
  requiredTools: ToolCapability[],
): boolean {
  if (!requiredTools || requiredTools.length === 0) return true;
  const supported = getApiSupportedTools(api);
  return requiredTools.every((tool) => supported.includes(tool));
}

export function getPoolToolSupport(apis: RouterApiEntry[]): {
  counts: Record<ToolCapability, number>;
  supported: Record<ToolCapability, boolean>;
} {
  const usable = apis.filter(
    (a) => a.enabled && a.key.trim() && a.model.trim() && a.status !== 'invalid',
  );
  const counts: Record<ToolCapability, number> = {
    googleSearch: 0,
    codeExecution: 0,
    structuredJson: 0,
  };
  for (const api of usable) {
    const tools = getApiSupportedTools(api);
    for (const tool of ALL_TOOL_CAPABILITIES) {
      if (tools.includes(tool)) counts[tool] += 1;
    }
  }
  return {
    counts,
    supported: {
      googleSearch: counts.googleSearch > 0,
      codeExecution: counts.codeExecution > 0,
      structuredJson: counts.structuredJson > 0,
    },
  };
}
