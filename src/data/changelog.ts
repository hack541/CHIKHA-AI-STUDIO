export interface VersionRelease {
  version: string;
  codename: string;
  date: string;
  isCurrent?: boolean;
  summary: string;
  added: string[];
  changed: string[];
  removed: string[];
}

export const CURRENT_APP_VERSION = 'v2.11.0';

export const CHANGELOG_DATA: VersionRelease[] = [
  {
    version: 'v2.11.0',
    codename: 'Stage 5 — Prompt Library',
    date: 'December 2026',
    isCurrent: true,
    summary:
      'Added Stage 5 Prompt Library with 24 ready Arabic and English templates across coding, debugging, translation, writing, studying, and summarizing, dynamic {variable} prompting before insertion, full local CRUD, favorites, restore defaults, and JSON import/export.',
    added: [
      '24 built-in Arabic and English prompt templates across Coding, Debugging, Translation, Writing, Studying, and Summarizing.',
      'Category tabs (All, Favorites, 6 core categories, Custom), language filter (All / AR / EN), and live search.',
      'Full template management: add, edit, duplicate, delete (inline confirm), favorite, and restore defaults (keep custom or reset all).',
      'Dynamic {variable} detection and prompt modal asking for values with a live preview before inserting into the chat input.',
      'Device persistence (localStorage) with validated JSON import (merge or replace) and Android-safe JSON export.',
      'Quick access via the Prompts tab (sidebar & mobile bottom bar), chat empty state, and chat attach menu.',
    ],
    changed: [
      'Expanded mobile bottom navigation to 5 compact tabs so Prompts is one tap away.',
    ],
    removed: [],
  },
  {
    version: 'v2.10.0',
    codename: 'Stage 4 — Image Generation (Runtime & IndexedDB)',
    date: 'December 2026',
    summary:
      'Added Stage 4 Image Generation with runtime model detection across user APIs, IndexedDB binary storage so chat history never fills localStorage, Android-safe downloads, and strict failover limited to image-capable APIs.',
    added: [
      'Generate Image tool in the chat attach menu that detects image-capable models at runtime from configured APIs (zero hardcoded model names).',
      'Clear Arabic explanation and disabled Generate control when no enabled API supports image generation (noting it may require a paid plan).',
      'Prompt input, aspect ratio selector (1:1, 16:9, 9:16, 4:3, 3:4), loading state, fullscreen preview lightbox, and Android-compatible binary image download.',
      'IndexedDB media storage storing image blobs outside localStorage, with automatic cleanup when deleting or clearing conversations.',
      'Zero-logging POST /api/router/image endpoint with failover restricted strictly to image-capable APIs and clear Arabic/English quota & billing errors.',
    ],
    changed: [
      'Model discovery retains image-capable models alongside generation and TTS models.',
    ],
    removed: [],
  },
  {
    version: 'v2.9.0',
    codename: 'Stage 3 — Tools Toggles & Capability Routing',
    date: 'December 2026',
    summary:
      'Added Stage 3 Tools toggles in Controls: Google Search grounding with clickable sources, Code execution displaying code and output, and Structured JSON output with an editable JSON Schema and live validation.',
    added: [
      'Google Search grounding toggle with deduplicated clickable source links rendered cleanly under assistant replies.',
      'Code execution toggle showing both executed code (with copy/download) and execution output status/result under replies.',
      'Structured JSON output toggle with editable JSON Schema field, sample presets, live schema validation, and response JSON/schema validation badges.',
      'Capability-based tool routing: each tool routes strictly to supporting APIs/models, disables unsupported toggles with a clear Arabic explanation, and enforces API-allowed tool combinations automatically.',
      'Supported Tools override chips in Settings API Manager per API entry.',
    ],
    changed: [
      'Server chat proxy forwards Gemini tools and responseJsonSchema/responseMimeType, streams grounding sources and code execution steps via SSE, and supports structured JSON on OpenAI-compatible providers.',
    ],
    removed: [],
  },
  {
    version: 'v2.8.0',
    codename: 'Stage 2 — Outputs (TTS, Downloads & Sandboxed Preview)',
    date: 'December 2026',
    summary:
      'Added Stage 2 Outputs: Read Aloud (with Arabic support and Gemini TTS model fallback for Android WebView), Android-compatible downloads for code blocks and replies, and a strictly sandboxed live HTML/SVG preview modal.',
    added: [
      'Read Aloud (Play/Stop) on every assistant reply with automatic Arabic/English detection, preferring a runtime-discovered Gemini TTS model inside Android WebView when available and falling back to native speech synthesis.',
      'Zero-logging POST /api/router/tts endpoint using the user’s Gemini API key with runtime TTS model discovery (no hardcoded model names).',
      'Download button on every code block (with accurate file extensions across 30+ languages) and on every assistant reply (.md), supporting Android WebView Web Share save sheet, delayed-revoke Blob downloads, and data URI fallback.',
      'Sandboxed live HTML and SVG preview modal with reload, mobile/desktop width toggle, download, copy, and strict scripts-only iframe isolation.',
    ],
    changed: [
      'Updated model discovery to recognize TTS-capable Gemini models alongside generation models.',
    ],
    removed: [],
  },
  {
    version: 'v2.7.0',
    codename: 'Multimodal Inputs & Capability Routing',
    date: 'December 2026',
    summary:
      'Added real multimodal Inputs (image upload, camera capture, PDF & text/code files, and direct voice audio recording) with strict capability-based routing across the multi-provider router and clear Android WebView permission handling.',
    added: [
      'Attachment menu in chat composer supporting image uploads (auto-compressed on mobile), camera capture (Android WebView compatible), PDF documents, text/code files, and uploaded audio files.',
      'Real voice recorder using MediaRecorder that sends recorded audio directly to audio-capable models with live timer, cancel/attach controls, and inline playback.',
      'Capability-based router filtering: image, PDF, and audio messages are routed exclusively to APIs/models that support those attachment types.',
      'Supported Input Types selector (text, image, pdf, audio) in Settings API Manager, auto-populated from provider metadata and editable per API.',
      'Clear Arabic and English permission guidance for Android WebView (microphone and camera access).',
    ],
    changed: [
      'Conversation persistence strips heavy base64 binaries before saving to localStorage while keeping metadata and capped text content so storage quota never overflows.',
      'Server proxy routes forward Gemini inlineData parts and OpenAI-compatible image_url/file/input_audio parts without logging keys or content.',
    ],
    removed: [],
  },
  {
    version: 'v2.6.0',
    codename: 'Multi-Provider AI Router',
    date: 'December 2026',
    summary:
      'Added a silent multi-provider AI router where unlimited user APIs (Gemini, Groq, OpenRouter, Mistral, and any OpenAI-compatible endpoint) cooperate behind one unified assistant with failover, shared project memory, seamless mid-stream continuation, and zero-logging security.',
    added: [
      'API Manager in Settings to add, edit, delete, enable, reorder, and test unlimited APIs with live runtime model loading and strength tags.',
      'Smart local request classification routing tasks by strength (code, reasoning, vision, long context, fast chat) and priority.',
      'Resilient failover: 429 cooldown with Retry-After countdown, single retry with backoff for timeout/5xx, 401/403 Settings-only invalidation, context-too-long compaction, and strict no-loop guard.',
      'Shared Project Memory (current task, decisions, auto-updated progress, rolling summary, and relevant project files) sent on every turn.',
      'Mid-stream break continuation that stitches partial replies cleanly including open Markdown code fences.',
      'Per-API concurrency request queue, calm all-APIs-unavailable Arabic/English countdown notice with automatic retry, and a "Simulate quota exceeded" button for live failover testing.',
      'Private Router Log strictly inside Settings (no provider names, model badges, or switch notices in the chat).',
      'Quota-friendly auto-ranking: max 3 short known-answer questions per category (no AI judges), lazy on first category use when 2+ APIs compete, strict output token caps, cached until model changes, and refined from real usage.',
    ],
    changed: [
      'Chat header and assistant bubbles now hide model and provider names so the experience stays one cohesive assistant.',
      'Existing Stage 1 Gemini key automatically migrates into the router as "Gemini Primary".',
      'Added SSRF protection and zero-logging multi-provider proxy routes (/api/router/models, /api/router/test, /api/router/chat).',
    ],
    removed: [
      'Single-provider limitation and model badges inside chat messages.',
    ],
  },
  {
    version: 'v2.5.0',
    codename: 'Stage 1 — CHIKHA AI Core',
    date: 'December 2026',
    summary:
      'Focused Arabic-first (RTL) AI workspace powered by the official @google/genai SDK with runtime model discovery, format-agnostic Gemini key validation via x-goog-api-key, full chat editing, history management, and generation/safety controls.',
    added: [
      'Arabic (RTL) default interface with English switch and cohesive dark/light themes.',
      'Edit any sent user message inline and regenerate the conversation branch from that point.',
      'History search, inline rename, delete, single-chat export (Markdown & JSON), and full history export (JSON).',
      'Dynamic runtime Gemini model picker loading live models from the API with zero hardcoded names.',
      'Controls screen with system instructions, temperature (default or custom), max output tokens, and all 4 safety categories.',
      'Real API error display paired with clear Arabic and English explanations (invalid key, quota, network, safety, model errors).',
    ],
    changed: [
      'Gemini API key now accepts any format (including AQ.), validates strictly by calling the API, and is sent via the x-goog-api-key header.',
      'Chat composer simplified to working controls only (removed browser speech-to-text mic that failed in WebView).',
    ],
    removed: [
      'Hardcoded model lists and legacy multi-provider UI clutter.',
    ],
  },
  {
    version: 'v2.4.2',
    codename: 'Native Android Notifications',
    date: 'December 2026',
    summary:
      'Added Capacitor 8 LocalNotifications integration for Android WebView while keeping the web version seamless, plus tighter header title truncation on narrow phones.',
    added: [
      'Capacitor 8 LocalNotifications service (@capacitor/core@8 and @capacitor/local-notifications@8) gated behind Capacitor.isNativePlatform().',
      'First-launch notification permission request on native Android.',
      'Background AI response notification when a reply finishes while the app is hidden.',
      'Notifications section with a "Test notification" button inside Settings.',
    ],
    changed: [
      'Tightened header conversation title truncation with overflow-hidden on narrow phones so it never overlaps the model selector.',
    ],
    removed: [],
  },
  {
    version: 'v2.4.1',
    codename: 'Capacitor Android Safe-Area Polish',
    date: 'December 2026',
    summary:
      'Refined safe-area inset handling for Capacitor 8 Android WebView and improved narrow-phone ergonomics across the header, bottom navigation, and chat composer.',
    added: [
      'Safe-area utility classes (.pt-safe, .pb-safe, .header-safe, .bottom-nav-safe) supporting --safe-area-inset-* with env() fallback.',
      'Top and bottom safe-area padding on the mobile History drawer.',
    ],
    changed: [
      'Header and bottom navigation heights now dynamically expand with top and bottom safe-area insets instead of clipping under system bars.',
      'Decluttered the mobile header by hiding duplicate What\'s New and Settings icons on small screens and keeping dropdowns within viewport bounds.',
      'Expanded the mobile bottom navigation grid from 5 to 6 columns so What\'s New displays cleanly on a single row.',
      'Fixed the clipped chat input placeholder on narrow phones by adding min-w-0, tightening mobile composer spacing, and shortening the placeholder.',
    ],
    removed: [
      'Duplicate PWA meta tags in index.html, duplicate API key banner in ChatScreen, and duplicate storage helpers.',
    ],
  },
  {
    version: 'v2.4.0',
    codename: 'Universal BYOK & PWA Engine',
    date: 'December 2026',
    summary:
      'Major evolution introducing Bring-Your-Own-Key (BYOK) architecture for Google Gemini, OpenAI, Anthropic, and OpenRouter, full installable PWA compliance with network-first updates, and a dedicated release changelog.',
    added: [
      'Bring Your Own Key (BYOK) section in Settings allowing users to add, test, edit, and delete personal API keys.',
      'Support for 4 major AI providers: Google Gemini, OpenAI (GPT-4o, o3-mini), Anthropic (Claude 3.5 & 3.7), and OpenRouter (DeepSeek R1, Llama 3.3).',
      'Device-only local key persistence with zero server logging and direct secure HTTPS transmission.',
      'Live "Test Key" tool in Settings with real-time provider authentication and latency verification.',
      'Progressive Web App (PWA) installation with web manifest, 192px/512px/maskable icons, and apple-touch-icon.',
      'Network-first service worker with live "New version available — Update" action prompt.',
      'Dedicated "What\'s New" screen displaying categorized changes (Added, Changed, Removed) for each release.',
      'Friendly in-chat warning card guiding users directly to Settings whenever an API key is missing.',
    ],
    changed: [
      'Eliminated requirement for hardcoded server GEMINI_API_KEY environment variables or Secrets.',
      'Enhanced streaming server architecture to route requests seamlessly across all 4 AI providers.',
      'Configured fullstack production readiness: standard npm run build and npm start listening on process.env.PORT and 0.0.0.0.',
      'Improved mobile touch targets, safe area spacing, and responsive card layouts across all viewports.',
    ],
    removed: [
      'Mandatory server-side GEMINI_API_KEY requirement.',
      'Obsolete Bun lockfile (bun.lock) and legacy dev dependencies.',
    ],
  },
  {
    version: 'v2.3.0',
    codename: 'Neon Genesis & Studio Canvas',
    date: 'November 2026',
    summary:
      'Futuristic mobile-first workspace redesign featuring the CHIKHA neon obsidian design system, live preview iframe canvas, and multi-language support.',
    added: [
      'Live HTML/CSS/JS preview canvas with interactive DOM execution and reload controls.',
      'Workspace Files screen with SVG XML validator and attachment inspector.',
      'Code editor screen with syntax-aware snippet management and "Send to Preview" routing.',
      'Futuristic neon visual theme with Obsidian, Midnight, and Daylight palettes.',
      'Multi-language internationalization supporting English, Arabic RTL, French, and Spanish.',
    ],
    changed: [
      'Refactored SSE streaming pipeline with keep-alive heartbeat pings every 3.5s to prevent mobile proxy dropouts.',
      'Replaced default browser dialogs with smooth inline confirmation states.',
    ],
    removed: [
      'Monolithic single-screen layout in favor of fluid 5-screen mobile bottom bar architecture.',
    ],
  },
  {
    version: 'v2.0.0',
    codename: 'Mobile Core Architecture',
    date: 'October 2026',
    summary:
      'Initial release of CHIKHA AI STUDIO mobile workstation foundation with conversation history and file attachment engine.',
    added: [
      'Multi-turn conversation drawer with persistent localStorage history.',
      'Image, document, and SVG attachment parsing for multimodal chats.',
      'Single-file Markdown renderer with highlighted code blocks and one-tap copy.',
    ],
    changed: [
      'Upgraded to React 19 and Tailwind CSS v4.',
    ],
    removed: [
      'Legacy static mock templates.',
    ],
  },
];
