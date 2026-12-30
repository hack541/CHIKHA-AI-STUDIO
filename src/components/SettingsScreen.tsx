import React from 'react';
import {
  CheckCircle2,
  Cpu,
  Globe,
  Info,
  MessageSquare,
  Palette,
  RotateCcw,
} from 'lucide-react';
import {
  AiModelId,
  LanguageCode,
  StudioSettings,
  ThemeMode,
  ThinkingLevel,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { DEFAULT_SETTINGS } from '../services/storageService';

interface SettingsScreenProps {
  settings: StudioSettings;
  onUpdateSettings: (next: StudioSettings) => void;
  apiConfigured: boolean | null;
  hasCustomLogo: boolean;
  t: TranslationBundle;
}

const PROMPT_PRESETS = [
  {
    label: 'Studio Architect',
    text: 'Be concise, practical, and production-focused. Prefer modern TypeScript, React, and clean responsive CSS.',
  },
  {
    label: 'Mobile UI Builder',
    text: 'Design mobile-first Android interfaces with large 44px touch targets, dark surfaces, and crisp single-file HTML previews.',
  },
  {
    label: 'Teacher & Explainer',
    text: 'Explain concepts step-by-step using clear analogies, structured headings, and short runnable examples.',
  },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  apiConfigured,
  hasCustomLogo,
  t,
}) => {
  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5 pb-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-display font-bold text-[var(--chikha-text-primary)]">
            {t.settings.title}
          </h2>
          <button
            type="button"
            onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.settings.resetDefaults}</span>
          </button>
        </div>

        {/* Language & Theme */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)] mb-3">
              <Globe className="w-4 h-4 text-[#EC4899]" />
              <span>{t.settings.language}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                ['en', 'English'],
                ['ar', 'العربية'],
                ['fr', 'Français'],
                ['es', 'Español'],
              ] as Array<[LanguageCode, string]>).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => update('language', code)}
                  className={`min-h-[44px] px-3 rounded-xl border text-sm font-medium transition-colors ${
                    settings.language === code
                      ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] border-transparent text-white'
                      : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--chikha-border)]">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)] mb-3">
              <Palette className="w-4 h-4 text-[#A855F7]" />
              <span>{t.settings.theme}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {([
                ['obsidian', 'Chikha Obsidian', '#08060D · #171222'],
                ['midnight', 'Chikha Midnight', '#040308 · #120E1D'],
                ['daylight', 'Chikha Daylight', '#F7F5FB · #FFFFFF'],
              ] as Array<[ThemeMode, string, string]>).map(([mode, title, sub]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('theme', mode)}
                  className={`min-h-[54px] p-3 rounded-xl border text-start transition-colors ${
                    settings.theme === mode
                      ? 'bg-[#9333EA]/20 border-[#EC4899] text-[var(--chikha-text-primary)]'
                      : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="text-[11px] text-[var(--chikha-text-muted)] font-mono mt-0.5">
                    {sub}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* AI Preferences */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
            <Cpu className="w-4 h-4 text-[#EC4899]" />
            <span>{t.settings.aiPreferences}</span>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
              {t.settings.model}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {([
                [
                  'gemini-3.5-flash-lite',
                  'Gemini 3.5 Flash Lite',
                  'Ultra-fast (~700ms), lightweight, ideal for mobile quick chat',
                ],
                [
                  'gemini-4-hydrogen',
                  'Gemini 4 Hydrogen',
                  'Deep reasoning, multimodal, and code engineering',
                ],
                [
                  'gemini-helium',
                  'Gemini Helium',
                  'Balanced speed and general intelligence',
                ],
              ] as Array<[AiModelId, string, string]>).map(([id, name, desc]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => update('model', id)}
                  className={`p-3 rounded-xl border text-start transition-colors min-h-[64px] ${
                    settings.model === id
                      ? 'bg-[#9333EA]/20 border-[#EC4899] text-[var(--chikha-text-primary)]'
                      : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  <div className="text-sm font-semibold">{name}</div>
                  <div className="text-xs text-[var(--chikha-text-muted)] mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
              {t.settings.reasoningDepth}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['minimal', 'low', 'medium', 'high'] as ThinkingLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => update('thinkingLevel', level)}
                  className={`min-h-[42px] px-2 rounded-xl border text-xs font-medium capitalize transition-colors ${
                    settings.thinkingLevel === level
                      ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] border-transparent text-white'
                      : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
                {t.settings.systemPrompt}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => update('systemInstruction', preset.text)}
                    className="px-2 py-1 rounded-lg bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] text-[11px] text-[var(--chikha-text-secondary)] hover:text-[#EC4899]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              value={settings.systemInstruction}
              onChange={(e) => update('systemInstruction', e.target.value)}
              placeholder="Optional instructions applied to every message..."
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[#A855F7]"
            />
          </div>
        </section>

        {/* Chat Preferences */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)] mb-1">
            <MessageSquare className="w-4 h-4 text-[#A855F7]" />
            <span>{t.settings.chatPreferences}</span>
          </div>

          {([
            ['streamResponses', t.settings.streamResponses],
            ['enterToSend', t.settings.enterToSend],
            ['autoExtractCode', t.settings.autoExtractCode],
            ['showTimestamps', t.settings.showTimestamps],
          ] as Array<[keyof StudioSettings, string]>).map(([key, label]) => {
            const enabled = Boolean(settings[key]);
            return (
              <label
                key={key}
                className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] cursor-pointer min-h-[48px]"
              >
                <span className="text-sm text-[var(--chikha-text-primary)]">{label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => update(key, !enabled as never)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                    enabled
                      ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899]'
                      : 'bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </label>
            );
          })}
        </section>

        {/* About & Version */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
            <Info className="w-4 h-4 text-[#EC4899]" />
            <span>{t.settings.about}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)]">
              <div className="text-[var(--chikha-text-muted)]">Product</div>
              <div className="text-sm font-display font-semibold text-[var(--chikha-text-primary)] mt-0.5">
                CHIKHA AI STUDIO 2027
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)]">
              <div className="text-[var(--chikha-text-muted)]">{t.settings.version}</div>
              <div className="text-sm font-mono font-semibold text-[var(--chikha-text-primary)] mt-0.5 tabular-nums">
                v1.0.0 (2027.1)
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] space-y-1.5">
            <div className="flex items-center gap-2 text-[var(--chikha-text-primary)] font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#A855F7]" />
              <span>
                Server AI Gateway:{' '}
                {apiConfigured === null
                  ? 'Checking...'
                  : apiConfigured
                    ? 'Connected (server-side Gemini API)'
                    : 'Waiting for GEMINI_API_KEY in Secrets'}
              </span>
            </div>
            <p>
              Brand Assets:{' '}
              {hasCustomLogo
                ? 'Custom uploaded CHIKHA AI logo loaded from Studio Files.'
                : 'No external CHIKHA AI raster asset pack uploaded in repository; using clean brand typography and Lucide studio icons.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
