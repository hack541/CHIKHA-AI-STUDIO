import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

export type ApiProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter';

interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'document' | 'text';
  data?: string; // base64 without data: prefix
  textContent?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: AttachmentPayload[];
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  model?: string;
  provider?: ApiProvider;
  apiKey?: string;
  thinkingLevel?: string;
  systemInstruction?: string;
  language?: string;
  stream?: boolean;
}

function detectProvider(model?: string, explicitProvider?: ApiProvider): ApiProvider {
  if (explicitProvider && ['gemini', 'openai', 'anthropic', 'openrouter'].includes(explicitProvider)) {
    return explicitProvider;
  }
  if (!model) return 'gemini';
  const m = model.toLowerCase();
  if (m.startsWith('gemini')) return 'gemini';
  if (m.startsWith('gpt') || m.startsWith('o1') || m.startsWith('o3')) return 'openai';
  if (m.startsWith('claude')) return 'anthropic';
  if (m.includes('/') || m.includes('deepseek') || m.includes('llama')) return 'openrouter';
  return 'gemini';
}

function formatErrorMessage(err: unknown, provider: ApiProvider): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const parsedStatus = statusMatch ? Number(statusMatch[1]) : 500;

  if (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('invalid_api_key') ||
    raw.includes('Authentication') ||
    parsedStatus === 401 ||
    parsedStatus === 403
  ) {
    return {
      status: 401,
      message: `Invalid or unauthorized ${provider.toUpperCase()} API key. Please check or re-enter your key in Settings > API Keys.`,
    };
  }

  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('rate_limit') || parsedStatus === 429) {
    return {
      status: 429,
      message: `${provider.toUpperCase()} rate limit or quota exceeded. Please try again shortly or switch keys.`,
    };
  }

  if (raw.includes('NOT_FOUND') || parsedStatus === 404) {
    return {
      status: 404,
      message: `The requested model was not found on ${provider.toUpperCase()}. Please select a supported model.`,
    };
  }

  return {
    status: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 500,
    message: raw || `Unable to reach ${provider.toUpperCase()} service. Please verify your connection.`,
  };
}

function buildSystemPrompt(customInstruction?: string, language?: string): string {
  const languageNames: Record<string, string> = {
    en: 'English',
    ar: 'Arabic',
    fr: 'French',
    es: 'Spanish',
  };
  const langLabel = language && languageNames[language] ? languageNames[language] : 'English';

  const base = [
    'You are CHIKHA AI, the intelligent assistant inside CHIKHA AI STUDIO 2027.',
    'Provide clear, accurate, well-structured responses using Markdown.',
    'When writing code, always use fenced code blocks with an explicit language tag (e.g., ```tsx, ```html, ```ts, ```python, ```css).',
    'When building self-contained UI previews or web prototypes, prefer complete single-file ```html blocks so users can launch them immediately in the Live Preview screen.',
    language && language !== 'en'
      ? `Respond primarily in ${langLabel} unless the user explicitly asks for another language or writes code.`
      : 'Respond in the same language as the user message.',
  ];

  if (customInstruction && customInstruction.trim()) {
    base.push(`User Studio Instructions:\n${customInstruction.trim()}`);
  }

  return base.join('\n\n');
}

function buildGeminiContentBlocks(msg: IncomingMessage) {
  const blocks: Array<Record<string, unknown>> = [];

  if (msg.attachments && msg.attachments.length > 0) {
    for (const att of msg.attachments) {
      const isSvg =
        att.mimeType === 'image/svg+xml' ||
        att.name.toLowerCase().endsWith('.svg');

      if (isSvg) {
        const svgSource =
          att.textContent ??
          (att.data ? Buffer.from(att.data, 'base64').toString('utf8') : '');
        blocks.push({
          type: 'text',
          text: `[Attached SVG icon: ${att.name}]\n\`\`\`svg\n${svgSource}\n\`\`\``,
        });
      } else if (att.kind === 'image' && att.data) {
        blocks.push({
          type: 'image',
          mime_type: att.mimeType || 'image/png',
          data: att.data,
        });
      } else if (att.kind === 'document' && att.data && att.mimeType === 'application/pdf') {
        blocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: att.data,
        });
      } else if (att.textContent !== undefined) {
        blocks.push({
          type: 'text',
          text: `[Attached file: ${att.name} (${att.mimeType || 'text/plain'})]\n\`\`\`\n${att.textContent}\n\`\`\``,
        });
      }
    }
  }

  if (msg.content.trim()) {
    blocks.push({ type: 'text', text: msg.content });
  } else if (blocks.length === 0) {
    blocks.push({ type: 'text', text: 'Analyze the attached content.' });
  }

  return blocks;
}

function buildStandardTextPrompt(msg: IncomingMessage): string {
  let text = msg.content || '';
  if (msg.attachments && msg.attachments.length > 0) {
    const attTexts = msg.attachments.map((att) => {
      if (att.textContent) {
        return `[Attached file: ${att.name}]\n\`\`\`\n${att.textContent}\n\`\`\``;
      }
      return `[Attached file: ${att.name} (${att.kind})]`;
    });
    text = `${attTexts.join('\n\n')}\n\n${text}`.trim();
  }
  return text || 'Hello';
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'CHIKHA AI STUDIO 2027',
      version: 'v2.4.2',
      byok: true,
      supportedProviders: ['gemini', 'openai', 'anthropic', 'openrouter'],
      defaultModels: {
        gemini: 'gemini-3.5-flash-lite',
        openai: 'gpt-4o-mini',
        anthropic: 'claude-3-5-haiku-20241022',
        openrouter: 'deepseek/deepseek-r1',
      },
    });
  });

  // Verify Key Endpoint - Tests user's API key without storing or logging it
  app.post('/api/verify-key', async (req: Request, res: Response) => {
    const { provider, apiKey } = req.body as { provider?: ApiProvider; apiKey?: string };

    if (!provider || !apiKey || !apiKey.trim()) {
      res.status(400).json({ ok: false, error: 'Provider and apiKey are required.' });
      return;
    }

    const cleanKey = apiKey.trim();

    try {
      if (provider === 'gemini') {
        const ai = new GoogleGenAI({
          apiKey: cleanKey,
          httpOptions: { headers: { 'User-Agent': 'chikha-studio' } },
        });
        // Test lightweight interaction
        await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: 'Say ok',
          generation_config: { max_output_tokens: 5 },
          store: false,
        });
        res.json({ ok: true, provider: 'gemini', message: 'Gemini API key is valid and connected.' });
        return;
      }

      if (provider === 'openai') {
        const response = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${cleanKey}` },
        });
        if (response.ok) {
          res.json({ ok: true, provider: 'openai', message: 'OpenAI API key is valid.' });
        } else {
          const errData = await response.json().catch(() => ({}));
          const msg = (errData as { error?: { message?: string } })?.error?.message || `HTTP ${response.status}`;
          res.status(401).json({ ok: false, error: msg });
        }
        return;
      }

      if (provider === 'anthropic') {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': cleanKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'claude-3-5-haiku-20241022',
            max_tokens: 5,
            messages: [{ role: 'user', content: 'hi' }],
          }),
        });
        if (response.ok) {
          res.json({ ok: true, provider: 'anthropic', message: 'Anthropic API key is valid.' });
        } else {
          const errData = await response.json().catch(() => ({}));
          const msg = (errData as { error?: { message?: string } })?.error?.message || `HTTP ${response.status}`;
          res.status(401).json({ ok: false, error: msg });
        }
        return;
      }

      if (provider === 'openrouter') {
        const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
          headers: { Authorization: `Bearer ${cleanKey}` },
        });
        if (response.ok) {
          const data = await response.json().catch(() => ({}));
          const limit = (data as { data?: { limit_remaining?: number } })?.data?.limit_remaining;
          res.json({
            ok: true,
            provider: 'openrouter',
            message: limit !== undefined ? `OpenRouter key valid (credit: $${limit})` : 'OpenRouter key valid.',
          });
        } else {
          res.status(401).json({ ok: false, error: 'Invalid OpenRouter API key.' });
        }
        return;
      }

      res.status(400).json({ ok: false, error: `Unsupported provider: ${provider}` });
    } catch (err) {
      const formatted = formatErrorMessage(err, provider);
      res.status(formatted.status).json({ ok: false, error: formatted.message });
    }
  });

  // Chat Endpoint - BYOK Multi-provider with streaming
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as ChatRequestBody | undefined;
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const provider = detectProvider(body.model, body.provider);
    const userApiKey =
      (body.apiKey && body.apiKey.trim()) ||
      (typeof req.headers['x-api-key'] === 'string' && req.headers['x-api-key'].trim()) ||
      '';

    if (!userApiKey) {
      res.status(401).json({
        error: `No API key provided for ${provider.toUpperCase()}. Please configure your personal key in Settings > API Keys.`,
        code: 'API_KEY_REQUIRED',
        provider,
      });
      return;
    }

    const requestedModel =
      body.model?.trim() ||
      (provider === 'gemini'
        ? 'gemini-3.5-flash-lite'
        : provider === 'openai'
          ? 'gpt-4o-mini'
          : provider === 'anthropic'
            ? 'claude-3-5-haiku-20241022'
            : 'deepseek/deepseek-r1');

    const systemInstruction = buildSystemPrompt(body.systemInstruction, body.language);
    const useStream = body.stream !== false;

    // Handle Gemini Provider
    if (provider === 'gemini') {
      const ai = new GoogleGenAI({
        apiKey: userApiKey,
        httpOptions: { headers: { 'User-Agent': 'chikha-studio' } },
      });

      let thinkingLevel =
        typeof body.thinkingLevel === 'string' && ['minimal', 'low', 'medium', 'high'].includes(body.thinkingLevel)
          ? body.thinkingLevel
          : 'low';

      if (requestedModel === 'gemini-4-hydrogen' && thinkingLevel === 'minimal') {
        thinkingLevel = 'low';
      }

      const turns = body.messages
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => {
          if (m.role === 'user') {
            return {
              type: 'user_input' as const,
              content: buildGeminiContentBlocks(m),
            };
          }
          return {
            type: 'model_output' as const,
            content: [{ type: 'text' as const, text: m.content || '' }],
          };
        });

      const inputPayload =
        turns.length === 1 && turns[0].type === 'user_input'
          ? turns[0].content
          : turns;

      if (!useStream) {
        try {
          const interaction = await ai.interactions.create({
            model: requestedModel,
            input: inputPayload as never,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: thinkingLevel },
            store: false,
          });
          res.json({
            text: interaction.output_text ?? '',
            model: requestedModel,
            provider: 'gemini',
          });
        } catch (err) {
          const formatted = formatErrorMessage(err, 'gemini');
          res.status(formatted.status).json({ error: formatted.message });
        }
        return;
      }

      // Gemini Streaming SSE
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected', provider: 'gemini' })}\n\n`);

      const heartbeatTimer = setInterval(() => {
        if (!res.writableEnded) res.write(`: keep-alive\n\n`);
      }, 3500);

      const abortController = new AbortController();
      res.on('close', () => {
        clearInterval(heartbeatTimer);
        if (!res.writableEnded) abortController.abort();
      });

      try {
        const stream = await ai.interactions.create(
          {
            model: requestedModel,
            input: inputPayload as never,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: thinkingLevel },
            stream: true,
            store: false,
          },
          { signal: abortController.signal },
        );

        for await (const event of stream) {
          if (abortController.signal.aborted) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
          } else if (event.event_type === 'step.start' && event.step?.type === 'thought') {
            res.write(`data: ${JSON.stringify({ type: 'status', status: 'thinking' })}\n\n`);
          } else if (event.event_type === 'interaction.completed') {
            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          }
        }

        clearInterval(heartbeatTimer);
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          res.end();
        }
      } catch (err) {
        clearInterval(heartbeatTimer);
        if (abortController.signal.aborted) {
          if (!res.writableEnded) res.end();
          return;
        }
        const formatted = formatErrorMessage(err, 'gemini');
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
          res.end();
        }
      }
      return;
    }

    // Handle OpenAI or OpenRouter Provider
    if (provider === 'openai' || provider === 'openrouter') {
      const endpoint =
        provider === 'openai'
          ? 'https://api.openai.com/v1/chat/completions'
          : 'https://openrouter.ai/api/v1/chat/completions';

      const openAiMessages = [
        { role: 'system', content: systemInstruction },
        ...body.messages.map((m) => ({
          role: m.role,
          content: buildStandardTextPrompt(m),
        })),
      ];

      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userApiKey}`,
      };

      if (provider === 'openrouter') {
        requestHeaders['HTTP-Referer'] = 'https://chikha.studio';
        requestHeaders['X-Title'] = 'CHIKHA AI STUDIO 2027';
      }

      if (!useStream) {
        try {
          const apiRes = await fetch(endpoint, {
            method: 'POST',
            headers: requestHeaders,
            body: JSON.stringify({
              model: requestedModel,
              messages: openAiMessages,
            }),
          });

          if (!apiRes.ok) {
            const errObj = await apiRes.json().catch(() => ({}));
            const msg = (errObj as { error?: { message?: string } })?.error?.message || `HTTP ${apiRes.status}`;
            res.status(apiRes.status).json({ error: msg });
            return;
          }

          const data = (await apiRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const reply = data.choices?.[0]?.message?.content || '';
          res.json({ text: reply, model: requestedModel, provider });
        } catch (err) {
          const formatted = formatErrorMessage(err, provider);
          res.status(formatted.status).json({ error: formatted.message });
        }
        return;
      }

      // OpenAI / OpenRouter Streaming SSE
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected', provider })}\n\n`);

      const abortController = new AbortController();
      res.on('close', () => abortController.abort());

      try {
        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: requestHeaders,
          signal: abortController.signal,
          body: JSON.stringify({
            model: requestedModel,
            messages: openAiMessages,
            stream: true,
          }),
        });

        if (!apiRes.ok) {
          const errObj = await apiRes.json().catch(() => ({}));
          const msg = (errObj as { error?: { message?: string } })?.error?.message || `HTTP ${apiRes.status}`;
          res.write(`data: ${JSON.stringify({ type: 'error', error: msg })}\n\n`);
          res.end();
          return;
        }

        const reader = apiRes.body?.getReader();
        if (!reader) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: 'No stream body available' })}\n\n`);
          res.end();
          return;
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
            const dataStr = trimmed.slice(5).trim();
            if (dataStr === '[DONE]') {
              res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
              continue;
            }
            try {
              const parsed = JSON.parse(dataStr);
              const chunk = parsed.choices?.[0]?.delta?.content;
              if (chunk) {
                res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk })}\n\n`);
              }
            } catch {
              // Ignore non-json chunks
            }
          }
        }

        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          res.end();
        }
      } catch (err) {
        if (!res.writableEnded) {
          const formatted = formatErrorMessage(err, provider);
          res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
          res.end();
        }
      }
      return;
    }

    // Handle Anthropic Provider
    if (provider === 'anthropic') {
      const endpoint = 'https://api.anthropic.com/v1/messages';
      const actualModel = requestedModel.startsWith('claude-') ? requestedModel : 'claude-3-5-haiku-20241022';

      const anthropicMessages = body.messages
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({
          role: m.role,
          content: buildStandardTextPrompt(m),
        }));

      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-api-key': userApiKey,
        'anthropic-version': '2023-06-01',
      };

      if (!useStream) {
        try {
          const apiRes = await fetch(endpoint, {
            method: 'POST',
            headers: requestHeaders,
            body: JSON.stringify({
              model: actualModel,
              max_tokens: 4096,
              system: systemInstruction,
              messages: anthropicMessages,
            }),
          });

          if (!apiRes.ok) {
            const errObj = await apiRes.json().catch(() => ({}));
            const msg = (errObj as { error?: { message?: string } })?.error?.message || `HTTP ${apiRes.status}`;
            res.status(apiRes.status).json({ error: msg });
            return;
          }

          const data = (await apiRes.json()) as { content?: Array<{ type: string; text?: string }> };
          const reply = data.content?.map((c) => c.text || '').join('') || '';
          res.json({ text: reply, model: actualModel, provider: 'anthropic' });
        } catch (err) {
          const formatted = formatErrorMessage(err, 'anthropic');
          res.status(formatted.status).json({ error: formatted.message });
        }
        return;
      }

      // Anthropic Streaming SSE
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected', provider: 'anthropic' })}\n\n`);

      const abortController = new AbortController();
      res.on('close', () => abortController.abort());

      try {
        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: requestHeaders,
          signal: abortController.signal,
          body: JSON.stringify({
            model: actualModel,
            max_tokens: 4096,
            system: systemInstruction,
            messages: anthropicMessages,
            stream: true,
          }),
        });

        if (!apiRes.ok) {
          const errObj = await apiRes.json().catch(() => ({}));
          const msg = (errObj as { error?: { message?: string } })?.error?.message || `HTTP ${apiRes.status}`;
          res.write(`data: ${JSON.stringify({ type: 'error', error: msg })}\n\n`);
          res.end();
          return;
        }

        const reader = apiRes.body?.getReader();
        if (!reader) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: 'No stream body available' })}\n\n`);
          res.end();
          return;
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
            const dataStr = trimmed.slice(5).trim();
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
                res.write(`data: ${JSON.stringify({ type: 'delta', text: parsed.delta.text })}\n\n`);
              } else if (parsed.type === 'message_stop') {
                res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
              }
            } catch {
              // Ignore invalid lines
            }
          }
        }

        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          res.end();
        }
      } catch (err) {
        if (!res.writableEnded) {
          const formatted = formatErrorMessage(err, 'anthropic');
          res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
          res.end();
        }
      }
      return;
    }
  });

  // Serve Digital Asset Links JSON explicitly with application/json content type
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const candidates = [
      path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json'),
      path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json'),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      res.type('application/json').sendFile(found);
      return;
    }
    res.status(404).json({ error: 'assetlinks.json not found' });
  });

  // Serve static files in production or mount Vite middleware in development
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { dotfiles: 'allow' }));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHIKHA AI STUDIO 2027 server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
