import React from 'react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  MessageSquare,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_SAFETY_SETTINGS,
  RouterApiEntry,
  SAFETY_CATEGORIES,
  SafetyThreshold,
  SharedProjectMemory,
  StudioSettings,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { getCooldownRemainingSec, getEffectiveApiStatus } from '../services/routerService';
import { SharedMemorySection } from './SharedMemorySection';

interface ControlsScreenProps {
  settings: StudioSettings;
  routerApis: RouterApiEntry[];
  sharedMemory: SharedProjectMemory;
  t: TranslationBundle;
  onUpdateSettings: (next: StudioSettings) => void;
  onUpdateSharedMemory: (next: SharedProjectMemory) => void;
  onOpenSettings: () => void;
}

const THRESHOLDS: SafetyThreshold[] = [
  'DEFAULT',
  'BLOCK_NONE',
  'BLOCK_ONLY_HIGH',
  'BLOCK_MEDIUM_AND_ABOVE',
  'BLOCK_LOW_AND_ABOVE',
];

export const ControlsScreen: React.FC<ControlsScreenProps> = ({
  settings,
  routerApis,
  sharedMemory,
  t,
  onUpdateSettings,
  onUpdateSharedMemory,
  onOpenSettings,
}) => {
  const isAr = settings.language === 'ar';
  const enabledApis = routerApis.filter((a) => a.enabled && a.key.trim() && a.model.trim());
  const readyCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'ready').length;
  const coolingCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'cooling').length;
  const invalidCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'invalid').length;

  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const resetControls = () => {
    onUpdateSettings({
      ...settings,
      systemInstruction: '',
      useCustomTemperature: false,
      temperature: 1.0,
      useCustomMaxTokens: false,
      maxOutputTokens: 2048,
      safetySettings: { ...DEFAULT_SAFETY_SETTINGS },
      streamResponses: true,
      enterToSend: true,
      showTimestamps: true,
    });
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="max-w-3xl mx-auto space-y-5 pb-10">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--chikha-text-primary)]">
              {t.controls.title}
            </h2>
            <p className="text-xs text-[var(--chikha-text-secondary)] mt-0.5">
              {t.controls.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={resetControls}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.controls.resetControls}</span>
          </button>
        </div>

        {/* Active Router Pool Summary */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <Cpu className="w-4 h-4 text-[var(--chikha-accent)]" />
              <span>{isAr ? 'مجموعة المزودين النشطة' : 'Active Provider Pool'}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] hover:border-[var(--chikha-accent)]/60 text-xs font-medium text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
              <span>{isAr ? 'إدارة المفاتيح' : 'Manage APIs'}</span>
            </button>
          </div>

          {enabledApis.length === 0 ? (
            <p className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed">
              {isAr
                ? 'لا يوجد أي API مفعّل حالياً. أضف مفاتيحك في صفحة الإعدادات ليعمل الموجه تلقائياً.'
                : 'No enabled APIs configured yet. Add your own keys in Settings to enable automatic routing.'}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--chikha-success-bg)] border border-[var(--chikha-success-border)] text-[var(--chikha-success-text)] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isAr ? `جاهز: ${readyCount}` : `Ready: ${readyCount}`}
                </span>
                {coolingCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    {isAr ? `تهدئة: ${coolingCount}` : `Cooling: ${coolingCount}`}
                  </span>
                )}
                {invalidCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--chikha-danger-bg)] border border-[var(--chikha-danger-border)] text-[var(--chikha-danger-text)] font-medium">
                    <XCircle className="w-3.5 h-3.5" />
                    {isAr ? `غير صالح: ${invalidCount}` : `Invalid: ${invalidCount}`}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {[...enabledApis]
                  .sort((a, b) => a.priority - b.priority)
                  .map((api) => {
                    const eff = getEffectiveApiStatus(api);
                    const cd = getCooldownRemainingSec(api);
                    return (
                      <div
                        key={api.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-[10px] font-mono text-[var(--chikha-text-muted)]">
                            #{api.priority}
                          </span>
                          <span className="font-semibold text-[var(--chikha-text-primary)] truncate">
                            {api.name}
                          </span>
                          <span
                            dir="ltr"
                            className="text-[10px] font-mono text-[var(--chikha-text-secondary)] truncate max-w-[160px]"
                          >
                            {api.model}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            eff === 'ready'
                              ? 'text-emerald-400'
                              : eff === 'cooling'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {eff === 'ready'
                            ? isAr
                              ? 'جاهز'
                              : 'ready'
                            : eff === 'cooling'
                              ? `${cd}s`
                              : isAr
                                ? 'غير صالح'
                                : 'invalid'}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </section>

        {/* Shared Project Memory */}
        <SharedMemorySection
          memory={sharedMemory}
          language={settings.language}
          onUpdateMemory={onUpdateSharedMemory}
        />

        {/* System Instructions */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <MessageSquare className="w-4 h-4 text-[var(--chikha-accent-2)]" />
              <span>{t.controls.systemInstruction}</span>
            </div>
            {settings.systemInstruction && (
              <button
                type="button"
                onClick={() => update('systemInstruction', '')}
                className="text-xs text-[var(--chikha-text-muted)] hover:text-rose-400"
              >
                {t.controls.clearSystemInstruction}
              </button>
            )}
          </div>
          <p className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed">
            {t.controls.systemInstructionHint}
          </p>
          <textarea
            rows={4}
            value={settings.systemInstruction}
            onChange={(e) => update('systemInstruction', e.target.value)}
            placeholder={t.controls.systemInstructionPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[var(--chikha-accent)] leading-relaxed"
          />
        </section>

        {/* Temperature & Max Output Tokens */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
            <SlidersHorizontal className="w-4 h-4 text-[var(--chikha-accent)]" />
            <span>{t.controls.parametersSection}</span>
          </div>

          {/* Temperature */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--chikha-text-primary)]">
                {t.controls.temperature}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => update('useCustomTemperature', false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    !settings.useCustomTemperature
                      ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                      : 'border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  {t.controls.temperatureDefault}
                </button>
                <button
                  type="button"
                  onClick={() => update('useCustomTemperature', true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    settings.useCustomTemperature
                      ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                      : 'border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  {t.controls.temperatureCustom}
                </button>
              </div>
            </div>

            {settings.useCustomTemperature && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={Math.min(settings.temperature, 2)}
                  onChange={(e) => update('temperature', Number(e.target.value))}
                  className="flex-1 accent-[#8B5CF6]"
                />
                <input
                  type="number"
                  min={0}
                  max={2}
                  step={0.05}
                  value={settings.temperature}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) {
                      update('temperature', Math.max(0, Math.min(2, n)));
                    }
                  }}
                  className="w-20 px-2.5 py-1.5 rounded-lg bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs font-mono text-center text-[var(--chikha-text-primary)]"
                />
              </div>
            )}
            <p className="text-[11px] text-[var(--chikha-text-muted)]">
              {t.controls.temperatureHint}
            </p>
          </div>

          {/* Max Output Tokens */}
          <div className="pt-4 border-t border-[var(--chikha-border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--chikha-text-primary)]">
                {t.controls.maxOutputTokens}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => update('useCustomMaxTokens', false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    !settings.useCustomMaxTokens
                      ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                      : 'border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  {t.controls.maxTokensDefault}
                </button>
                <button
                  type="button"
                  onClick={() => update('useCustomMaxTokens', true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    settings.useCustomMaxTokens
                      ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                      : 'border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                  }`}
                >
                  {t.controls.maxTokensCustom}
                </button>
              </div>
            </div>

            {settings.useCustomMaxTokens && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min={64}
                  max={8192}
                  step={64}
                  value={Math.min(settings.maxOutputTokens, 8192)}
                  onChange={(e) => update('maxOutputTokens', Number(e.target.value))}
                  className="flex-1 accent-[#EC4899]"
                />
                <input
                  type="number"
                  min={1}
                  max={32768}
                  step={64}
                  value={settings.maxOutputTokens}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) {
                      update('maxOutputTokens', Math.max(1, Math.min(32768, Math.floor(n))));
                    }
                  }}
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs font-mono text-center text-[var(--chikha-text-primary)]"
                />
              </div>
            )}
            <p className="text-[11px] text-[var(--chikha-text-muted)]">
              {t.controls.maxTokensHint}
            </p>
          </div>
        </section>

        {/* Safety Settings (applied to Gemini routes) */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <Shield className="w-4 h-4 text-[var(--chikha-accent-2)]" />
              <span>{t.controls.safetySection}</span>
            </div>
            <p className="text-xs text-[var(--chikha-text-secondary)] mt-1">
              {t.controls.safetyHint}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SAFETY_CATEGORIES.map((category) => (
              <div
                key={category}
                className="p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] space-y-2"
              >
                <label className="text-xs font-medium text-[var(--chikha-text-primary)] block">
                  {t.controls.safetyCategories[category]}
                </label>
                <select
                  value={settings.safetySettings[category]}
                  onChange={(e) =>
                    update('safetySettings', {
                      ...settings.safetySettings,
                      [category]: e.target.value as SafetyThreshold,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-lg bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)] focus:outline-none focus:border-[var(--chikha-accent)]"
                >
                  {THRESHOLDS.map((th) => (
                    <option key={th} value={th}>
                      {t.controls.safetyThresholds[th]}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* Chat Behavior Toggles */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-2.5">
          <div className="text-sm font-semibold text-[var(--chikha-text-primary)] mb-1">
            {t.controls.chatBehavior}
          </div>

          {(
            [
              ['streamResponses', t.controls.streamResponses],
              ['enterToSend', t.controls.enterToSend],
              ['showTimestamps', t.controls.showTimestamps],
            ] as const
          ).map(([key, label]) => {
            const enabled = Boolean(settings[key]);
            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] min-h-[46px]"
              >
                <span className="text-xs sm:text-sm text-[var(--chikha-text-primary)]">
                  {label}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => update(key, !enabled)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 flex items-center ${
                    enabled
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] justify-end'
                      : 'bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] justify-start'
                  }`}
                >
                  <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
                </button>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
