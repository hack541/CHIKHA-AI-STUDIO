import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Info,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ApiKeyTestStatus,
  ApiProviderId,
  LanguageCode,
  SUPPORTED_MODELS,
  StudioSettings,
  ThemeMode,
  ThinkingLevel,
  UserApiKeys,
  getProviderForModel,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { DEFAULT_SETTINGS } from '../services/storageService';
import { verifyApiKey } from '../services/aiService';
import {
  isNativeNotificationsSupported,
  sendTestNotification,
} from '../services/notificationService';
import { CURRENT_APP_VERSION } from '../data/changelog';

interface SettingsScreenProps {
  settings: StudioSettings;
  onUpdateSettings: (next: StudioSettings) => void;
  userApiKeys: UserApiKeys;
  onUpdateUserApiKeys: (next: UserApiKeys) => void;
  apiKeyStatuses: Record<ApiProviderId, ApiKeyTestStatus>;
  onUpdateApiKeyStatus: (provider: ApiProviderId, status: ApiKeyTestStatus) => void;
  hasCustomLogo: boolean;
  onNavigateToWhatsNew?: () => void;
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

interface ProviderConfig {
  id: ApiProviderId;
  name: string;
  badge: string;
  helpUrl: string;
  helpLabel: string;
  placeholder: string;
  color: string;
}

const PROVIDERS: ProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Recommended',
    helpUrl: 'https://aistudio.google.com/app/apikey',
    helpLabel: 'Get free key from Google AI Studio',
    placeholder: 'AIzaSy...',
    color: '#F02DAB',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    badge: 'GPT-4o & o3-mini',
    helpUrl: 'https://platform.openai.com/api-keys',
    helpLabel: 'Get key from OpenAI Platform',
    placeholder: 'sk-proj-...',
    color: '#10B981',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    badge: 'Claude 3.5 & 3.7',
    helpUrl: 'https://console.anthropic.com/settings/keys',
    helpLabel: 'Get key from Anthropic Console',
    placeholder: 'sk-ant-...',
    color: '#D97706',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'DeepSeek & Llama',
    helpUrl: 'https://openrouter.ai/keys',
    helpLabel: 'Get key from OpenRouter Dashboard',
    placeholder: 'sk-or-v1-...',
    color: '#8B5CF6',
  },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  userApiKeys,
  onUpdateUserApiKeys,
  apiKeyStatuses,
  onUpdateApiKeyStatus,
  hasCustomLogo,
  onNavigateToWhatsNew,
  t,
}) => {
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({});
  const [testingMap, setTestingMap] = useState<Record<string, boolean>>({});
  const [tempKeys, setTempKeys] = useState<UserApiKeys>({ ...userApiKeys });
  const [notifSending, setNotifSending] = useState(false);
  const [notifResult, setNotifResult] = useState<{ ok: boolean; message: string } | null>(null);
  const isNativeNotifications = isNativeNotificationsSupported();

  const handleTestNotification = async () => {
    setNotifSending(true);
    setNotifResult(null);
    const result = await sendTestNotification();
    setNotifResult(result);
    setNotifSending(false);
  };

  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleKeyChange = (provider: ApiProviderId, val: string) => {
    setTempKeys((prev) => ({ ...prev, [provider]: val }));
  };

  const handleSaveKey = (provider: ApiProviderId) => {
    const val = (tempKeys[provider] || '').trim();
    const updated = { ...userApiKeys, [provider]: val };
    if (!val) {
      delete updated[provider];
    }
    onUpdateUserApiKeys(updated);
  };

  const handleDeleteKey = (provider: ApiProviderId) => {
    const updated = { ...userApiKeys };
    delete updated[provider];
    setTempKeys((prev) => ({ ...prev, [provider]: '' }));
    onUpdateUserApiKeys(updated);
    onUpdateApiKeyStatus(provider, { status: 'untested', message: 'Key removed' });
  };

  const handleTestKey = async (provider: ApiProviderId) => {
    const keyToTest = (tempKeys[provider] || userApiKeys[provider] || '').trim();
    if (!keyToTest) {
      onUpdateApiKeyStatus(provider, {
        status: 'invalid',
        message: 'Please enter a key before testing.',
      });
      return;
    }

    setTestingMap((prev) => ({ ...prev, [provider]: true }));
    onUpdateApiKeyStatus(provider, { status: 'testing', message: 'Verifying with provider...' });

    const result = await verifyApiKey(provider, keyToTest);

    setTestingMap((prev) => ({ ...prev, [provider]: false }));

    if (result.ok) {
      // Auto-save verified key
      handleSaveKey(provider);
      onUpdateApiKeyStatus(provider, {
        status: 'valid',
        message: result.message || 'Key verified successfully.',
        testedAt: Date.now(),
      });
    } else {
      onUpdateApiKeyStatus(provider, {
        status: 'invalid',
        message: result.error || 'Key validation failed.',
        testedAt: Date.now(),
      });
    }
  };

  const activeProvider = getProviderForModel(settings.model);
  const hasActiveKey = Boolean(userApiKeys[activeProvider]?.trim());

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-[var(--chikha-text-primary)]">
              {t.settings.title}
            </h2>
            <p className="text-xs text-[var(--chikha-text-secondary)] mt-0.5">
              Personal API keys, AI models, theme, and workspace preferences.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.settings.resetDefaults}</span>
          </button>
        </div>

        {/* SECTION 1: API KEYS (BYOK) - Prominently at Top */}
        <section
          id="api-keys"
          className="rounded-2xl bg-[var(--chikha-bg-card)] border-2 border-[#A020F0]/40 p-4 sm:p-5 space-y-4 shadow-xl shadow-[#A020F0]/10"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B1CF5] to-[#F02DAB] p-0.5 flex items-center justify-center text-white shadow-md">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-display font-bold text-[var(--chikha-text-primary)] flex items-center gap-2">
                  <span>API Keys</span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#EC4899]/20 text-[#EC4899] font-bold tracking-wider">
                    BYOK
                  </span>
                </h3>
                <p className="text-xs text-[var(--chikha-text-secondary)]">
                  Add your own provider keys. Keys are stored strictly on your device.
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1 text-[11px] text-emerald-400 font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero-Log HTTPS</span>
            </div>
          </div>

          {/* Privacy & Security Callout */}
          <div className="p-3 rounded-xl bg-[#08060D]/80 border border-[#A020F0]/25 text-xs text-[var(--chikha-text-secondary)] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#F02DAB] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Device-Only Storage:</strong> Your API keys are saved locally in browser storage
              and transmitted securely over HTTPS directly to model endpoints. They are never logged,
              never tracked, and never committed to any repository.
            </p>
          </div>

          {/* Provider Key Cards */}
          <div className="space-y-3 pt-1">
            {PROVIDERS.map((prov) => {
              const isSaved = Boolean(userApiKeys[prov.id]?.trim());
              const currentVal = tempKeys[prov.id] ?? userApiKeys[prov.id] ?? '';
              const isVisible = Boolean(showKeyMap[prov.id]);
              const isTesting = Boolean(testingMap[prov.id]);
              const status = apiKeyStatuses[prov.id] || { status: 'untested' };
              const isCurrentModelProvider = activeProvider === prov.id;

              return (
                <div
                  key={prov.id}
                  className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                    isCurrentModelProvider
                      ? 'bg-[#150F24] border-[#F02DAB]/60 shadow-md shadow-[#F02DAB]/10'
                      : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--chikha-text-primary)]">
                        {prov.name}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#25183E] text-[var(--chikha-text-secondary)] font-mono">
                        {prov.badge}
                      </span>
                      {isCurrentModelProvider && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F02DAB]/20 text-[#F02DAB] font-bold">
                          Selected Model Provider
                        </span>
                      )}
                    </div>

                    <a
                      href={prov.helpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#EC4899] hover:underline inline-flex items-center gap-1 font-medium"
                    >
                      <span>{prov.helpLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Input & Action Buttons */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={isVisible ? 'text' : 'password'}
                          value={currentVal}
                          onChange={(e) => handleKeyChange(prov.id, e.target.value)}
                          onBlur={() => handleSaveKey(prov.id)}
                          placeholder={prov.placeholder}
                          autoComplete="off"
                          spellCheck="false"
                          className="w-full h-10 px-3 pr-10 rounded-xl bg-[#08060D] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[#F02DAB]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowKeyMap((prev) => ({ ...prev, [prov.id]: !prev[prov.id] }))
                          }
                          title={isVisible ? 'Hide Key' : 'Show Key'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--chikha-text-secondary)] hover:text-white"
                        >
                          {isVisible ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTestKey(prov.id)}
                        disabled={isTesting || !currentVal.trim()}
                        className="h-10 px-3.5 rounded-xl border border-[#A020F0]/50 bg-gradient-to-r from-[#9333EA]/30 to-[#EC4899]/30 hover:from-[#9333EA]/50 hover:to-[#EC4899]/50 active:scale-95 text-xs font-semibold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0"
                      >
                        {isTesting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Testing...</span>
                          </>
                        ) : (
                          <span>Test Key</span>
                        )}
                      </button>

                      {isSaved && (
                        <button
                          type="button"
                          onClick={() => handleDeleteKey(prov.id)}
                          title="Delete Key"
                          className="h-10 w-10 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 text-rose-400 flex items-center justify-center transition-all shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Status Feedback Row */}
                    <div className="flex items-center justify-between text-[11px] px-1">
                      <div className="flex items-center gap-1.5">
                        {status.status === 'valid' && (
                          <span className="text-emerald-400 font-medium flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{status.message || 'Key verified & working'}</span>
                          </span>
                        )}
                        {status.status === 'invalid' && (
                          <span className="text-rose-400 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{status.message || 'Key invalid'}</span>
                          </span>
                        )}
                        {status.status === 'untested' && isSaved && (
                          <span className="text-amber-400/90 font-medium">
                            Saved locally (untested) · Click Test Key to verify
                          </span>
                        )}
                        {!isSaved && status.status === 'untested' && (
                          <span className="text-[var(--chikha-text-muted)]">
                            No key configured yet
                          </span>
                        )}
                      </div>

                      {isSaved && (
                        <button
                          type="button"
                          onClick={() => handleSaveKey(prov.id)}
                          className="text-[#EC4899] hover:underline font-medium"
                        >
                          Save Changes
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 2: AI MODEL SELECTION */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
              <Cpu className="w-4 h-4 text-[#EC4899]" />
              <span>{t.settings.aiPreferences}</span>
            </div>

            {!hasActiveKey && (
              <span className="text-[11px] font-semibold text-amber-400 bg-amber-400/10 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                ⚠️ Key required for {activeProvider.toUpperCase()}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
              Active Model ({SUPPORTED_MODELS.length} available across 4 providers)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {SUPPORTED_MODELS.map((model) => {
                const isSelected = settings.model === model.id;
                const provKey = userApiKeys[model.provider]?.trim();
                const hasKey = Boolean(provKey);

                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => update('model', model.id)}
                    className={`p-3 rounded-xl border text-start transition-all min-h-[78px] flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#9333EA]/20 border-[#EC4899] shadow-sm shadow-[#EC4899]/20'
                        : 'bg-[var(--chikha-bg-secondary)] border-[var(--chikha-border)] hover:border-[#A020F0]/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs sm:text-sm font-semibold text-[var(--chikha-text-primary)]">
                          {model.name}
                        </span>
                        <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-[#201538] text-[#F02DAB]">
                          {model.tag}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--chikha-text-muted)] line-clamp-2 mt-1">
                        {model.description}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-[var(--chikha-border)] text-[10px]">
                      <span className="text-[var(--chikha-text-secondary)] font-medium">
                        {model.providerLabel}
                      </span>
                      {hasKey ? (
                        <span className="text-emerald-400 font-medium">Key configured ✓</span>
                      ) : (
                        <span className="text-amber-400 font-medium">No key configured</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reasoning Depth */}
          <div className="space-y-2 pt-2 border-t border-[var(--chikha-border)]">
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

          {/* System Instructions */}
          <div className="space-y-2 pt-2 border-t border-[var(--chikha-border)]">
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
              placeholder="Optional system instructions applied to every message..."
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[#A855F7]"
            />
          </div>
        </section>

        {/* SECTION 3: Language & Theme */}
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

        {/* SECTION 4: Chat Preferences */}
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

        {/* SECTION 5: Notifications (Capacitor Native Android) */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
              <Bell className="w-4 h-4 text-[#EC4899]" />
              <span>Notifications</span>
            </div>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${
                isNativeNotifications
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-[#25183E] text-[var(--chikha-text-secondary)] border border-[var(--chikha-border)]'
              }`}
            >
              {isNativeNotifications ? 'Capacitor Android Active' : 'Web Browser Mode'}
            </span>
          </div>

          <p className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed">
            {isNativeNotifications
              ? 'Get a local alert whenever an AI response finishes while CHIKHA AI STUDIO is in the background.'
              : 'Native local notifications activate automatically when running inside the Capacitor Android app.'}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestNotification}
              disabled={notifSending}
              className="min-h-[40px] px-4 rounded-xl border border-[#A020F0]/50 bg-gradient-to-r from-[#9333EA]/25 to-[#EC4899]/25 hover:from-[#9333EA]/40 hover:to-[#EC4899]/40 active:scale-[0.98] text-xs font-semibold text-white inline-flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {notifSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-[#F02DAB]" />
                  <span>Test notification</span>
                </>
              )}
            </button>
          </div>

          {notifResult && (
            <div
              className={`text-xs flex items-start gap-1.5 pt-1 ${
                notifResult.ok ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {notifResult.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span>{notifResult.message}</span>
            </div>
          )}
        </section>

        {/* SECTION 6: About, Version & What's New */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
              <Info className="w-4 h-4 text-[#EC4899]" />
              <span>{t.settings.about}</span>
            </div>

            {onNavigateToWhatsNew && (
              <button
                type="button"
                onClick={onNavigateToWhatsNew}
                className="px-3 py-1.5 rounded-xl border border-[#A020F0]/50 bg-gradient-to-r from-[#9333EA]/20 to-[#EC4899]/20 hover:from-[#9333EA]/30 hover:to-[#EC4899]/30 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F02DAB]" />
                <span>View What's New Screen</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)]">
              <div className="text-[var(--chikha-text-muted)]">Product Architecture</div>
              <div className="text-sm font-display font-semibold text-[var(--chikha-text-primary)] mt-0.5">
                CHIKHA AI STUDIO 2027
              </div>
              <div className="text-[11px] text-[var(--chikha-text-muted)] mt-1">
                BYOK Multi-Provider · Installable PWA · Fullstack SPA
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)]">
              <div className="text-[var(--chikha-text-muted)]">Current Build Version</div>
              <div className="text-sm font-mono font-semibold text-[var(--chikha-text-primary)] mt-0.5 tabular-nums flex items-center gap-2">
                <span>{CURRENT_APP_VERSION}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-sans font-bold">
                  Production Ready
                </span>
              </div>
              <div className="text-[11px] text-[var(--chikha-text-muted)] mt-1 font-mono">
                Node 22 · React 19 · Vite 8
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
