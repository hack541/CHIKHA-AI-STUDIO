import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_MODELS = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-helium']);
const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium', 'high']);

interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'document' | 'text';
  data?: string; // base64 without data: prefix for binary/image/pdf
  textContent?: string; // decoded text for code/text/md/json/csv
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: AttachmentPayload[];
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  model?: string;
  thinkingLevel?: string;
  systemInstruction?: string;
  language?: string;
  stream?: boolean;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const parsedStatus = statusMatch ? Number(statusMatch[1]) : 500;

  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || parsedStatus === 401 || parsedStatus === 403) {
    return {
      status: 403,
      message: 'API authentication failed. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || parsedStatus === 429) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again, or switch models in Settings.',
    };
  }
  if (raw.includes('NOT_FOUND') || parsedStatus === 404) {
    return {
      status: 404,
      message: 'Requested AI model endpoint was not found. Please switch models in the header.',
    };
  }
  return {
    status: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 500,
    message: raw || 'Unable to reach AI service. Please try again.',
  };
}

function buildContentBlocks(msg: IncomingMessage) {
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

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    const ai = getAiClient();
    res.json({
      ok: true,
      app: 'CHIKHA AI STUDIO 2027',
      configured: Boolean(ai),
      models: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-helium'],
    });
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add your key in the Settings > Secrets panel to enable live AI responses.',
      });
      return;
    }

    const body = req.body as ChatRequestBody | undefined;
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const requestedModel = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
      ? body.model
      : 'gemini-3.5-flash-lite';

    let thinkingLevel = typeof body.thinkingLevel === 'string' && ALLOWED_THINKING.has(body.thinkingLevel)
      ? body.thinkingLevel
      : 'low';

    // gemini-4-hydrogen does not support 'minimal' thinking_level
    if (requestedModel === 'gemini-4-hydrogen' && thinkingLevel === 'minimal') {
      thinkingLevel = 'low';
    }

    const systemInstruction = buildSystemPrompt(body.systemInstruction, body.language);
    const useStream = body.stream !== false;

    const turns = body.messages
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
      .map((m) => {
        if (m.role === 'user') {
          return {
            type: 'user_input' as const,
            content: buildContentBlocks(m),
          };
        }
        return {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: m.content || '' }],
        };
      });

    if (turns.length === 0) {
      res.status(400).json({ error: 'At least one valid message is required.' });
      return;
    }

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
        });
      } catch (err) {
        const formatted = formatGeminiError(err);
        res.status(formatted.status).json({ error: formatted.message });
      }
      return;
    }

    // SSE streaming mode with Keep-Alive Heartbeat to prevent reverse-proxy idle disconnects
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    // Send immediate initial handshake and status
    res.write(`data: ${JSON.stringify({ type: 'status', status: 'connected' })}\n\n`);

    // Keep-alive heartbeat interval every 3.5 seconds
    const heartbeatTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: keep-alive\n\n`);
      }
    }, 3500);

    const abortController = new AbortController();
    res.on('close', () => {
      clearInterval(heartbeatTimer);
      if (!res.writableEnded) {
        abortController.abort();
      }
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
      const formatted = formatGeminiError(err);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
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
