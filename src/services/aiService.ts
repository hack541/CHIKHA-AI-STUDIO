import { ChatMessage, StudioSettings } from '../types/studio';

export interface HealthStatus {
  ok: boolean;
  app: string;
  configured: boolean;
  models: string[];
}

export async function checkApiHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Server health check failed');
  }
  return res.json();
}

export interface StreamChatOptions {
  messages: ChatMessage[];
  settings: StudioSettings;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
}

export async function sendChatMessage({
  messages,
  settings,
  signal,
  onDelta,
}: StreamChatOptions): Promise<string> {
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
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      messages: payloadMessages,
      model: settings.model,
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
