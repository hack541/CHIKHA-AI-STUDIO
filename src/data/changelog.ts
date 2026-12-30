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

export const CURRENT_APP_VERSION = 'v2.4.0';

export const CHANGELOG_DATA: VersionRelease[] = [
  {
    version: 'v2.4.0',
    codename: 'Universal BYOK & PWA Engine',
    date: 'December 2026',
    isCurrent: true,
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
