import {
  ApiProviderId,
  ChatMessage,
  StudioSettings,
  UserApiKeys,
  getProviderForModel,
} from '../types/studio';

export interface HealthStatus {
  ok: boolean;
  app: string;
  version: string;
  byok: boolean;
  supportedProviders: string[];
}

export async function checkApiHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Server health check failed');
  }
  return res.json();
}

export interface VerifyKeyResult {
  ok: boolean;
  provider: ApiProviderId;
  message?: string;
  error?: string;
}

export async function verifyApiKey(
  provider: ApiProviderId,
  apiKey: string,
): Promise<VerifyKeyResult> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { ok: false, provider, error: 'API key is empty.' };
  }

  try {
    const response = await fetch('/api/verify-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, apiKey: trimmed }),
    });

    const data = await response.json().catch(() => ({}));

    if (response.ok && data?.ok) {
      return {
        ok: true,
        provider,
        message: data.message || `${provider.toUpperCase()} key is valid.`,
      };
    }

    return {
      ok: false,
      provider,
      error: data?.error || `Failed to verify ${provider.toUpperCase()} key (${response.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      provider,
      error: err instanceof Error ? err.message : 'Network error testing API key.',
    };
  }
}

export interface StreamChatOptions {
  messages: ChatMessage[];
  settings: StudioSettings;
  userApiKeys: UserApiKeys;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export class MissingApiKeyError extends Error {
  provider: ApiProviderId;
  constructor(provider: ApiProviderId) {
    super(`No API key configured for ${provider.toUpperCase()}. Please add your key in Settings > API Keys.`);
    this.name = 'MissingApiKeyError';
    this.provider = provider;
  }
}

export async function sendChatMessage({
  messages,
  settings,
  userApiKeys,
  signal,
  onDelta,
}: StreamChatOptions): Promise<string> {
  const provider = getProviderForModel(settings.model);
  const userKey = userApiKeys[provider]?.trim();

  if (!userKey) {
    throw new MissingApiKeyError(provider);
  }

  const payloadMessages = messages
    .filter((m) => !m.isError)
    .map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments?.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        kind: a.kind,
        data: a.data,
        textContent: a.textContent,
      })),
    }));

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': userKey,
      'x-api-provider': provider,
    },
    signal,
    body: JSON.stringify({
      messages: payloadMessages,
      model: settings.model,
      provider,
      apiKey: userKey,
      thinkingLevel: settings.thinkingLevel,
      systemInstruction: settings.systemInstruction,
      language: settings.language,
      stream: settings.streamResponses,
    }),
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const json = await response.json();
      if (json?.error) errorMessage = json.error;
    } catch {
      // Keep fallback status error
    }
    throw new Error(errorMessage);
  }

  if (!settings.streamResponses) {
    const data = await response.json();
    const text = String(data?.text || '');
    onDelta(text);
    return text;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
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

      let event: { type: string; text?: string; error?: string };
      try {
        event = JSON.parse(jsonPart);
      } catch {
        continue;
      }

      if (event.type === 'error') {
        throw new Error(event.error || 'AI streaming error.');
      }
      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        onDelta(event.text);
      }
    }
  }

  if (!fullText) {
    throw new Error('AI service connection completed without output. Please tap retry.');
  }

  return fullText;
}
