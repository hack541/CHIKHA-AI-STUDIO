import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, Loader2, RefreshCw, Search } from 'lucide-react';
import { ApiErrorInfo, LanguageCode, RuntimeGeminiModel } from '../types/studio';
import { TranslationBundle } from '../i18n/translations';

interface ModelPickerProps {
  models: RuntimeGeminiModel[];
  selectedModel: string;
  hasApiKey: boolean;
  isLoading: boolean;
  error: ApiErrorInfo | null;
  language: LanguageCode;
  t: TranslationBundle;
  onSelectModel: (modelId: string) => void;
  onRefreshModels: () => void;
  onOpenSettings?: () => void;
}

export const ModelPicker: React.FC<ModelPickerProps> = ({
  models,
  selectedModel,
  hasApiKey,
  isLoading,
  error,
  language,
  t,
  onSelectModel,
  onRefreshModels,
  onOpenSettings,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q),
    );
  }, [models, query]);

  return (
    <div className="space-y-3">
      {/* Header row with count + Refresh button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--chikha-text-secondary)]">
          {models.length > 0 ? t.models.loadedCount(models.length) : t.models.pickerLabel}
        </span>

        <button
          type="button"
          onClick={onRefreshModels}
          disabled={!hasApiKey || isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] hover:border-[var(--chikha-accent)]/60 text-xs font-medium text-[var(--chikha-text-primary)] disabled:opacity-45 transition-colors min-h-[34px]"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--chikha-accent)]" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-[var(--chikha-accent)]" />
          )}
          <span>{isLoading ? t.models.loading : t.models.refresh}</span>
        </button>
      </div>

      {/* No API key prompt */}
      {!hasApiKey && (
        <div className="p-3.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-xs text-[var(--chikha-text-secondary)] flex flex-wrap items-center justify-between gap-3">
          <span>{t.models.emptyNeedKey}</span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white font-semibold text-xs"
            >
              {t.chat.addKeyCta}
            </button>
          )}
        </div>
      )}

      {/* Real API Error */}
      {error && (
        <div className="p-3 rounded-xl bg-[var(--chikha-danger-bg)] border border-[var(--chikha-danger-border)] text-xs text-[var(--chikha-danger-text)] space-y-1.5">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-medium">
              {language === 'ar' ? error.messageAr : error.messageEn}
            </span>
          </div>
          {error.rawError && (
            <div
              dir="ltr"
              className="text-[11px] font-mono opacity-85 bg-black/20 rounded-lg px-2.5 py-1.5 break-all text-start"
            >
              {error.rawError}
            </div>
          )}
        </div>
      )}

      {/* Search filter when models exist */}
      {models.length > 0 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--chikha-text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.models.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[var(--chikha-accent)] min-h-[38px]"
          />
        </div>
      )}

      {/* Empty models after load */}
      {hasApiKey && !isLoading && !error && models.length === 0 && (
        <div className="p-4 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-xs text-[var(--chikha-text-muted)] text-center">
          {t.models.emptyNoModels}
        </div>
      )}

      {/* Dynamic Runtime Model List */}
      {filtered.length > 0 && (
        <div className="max-h-72 overflow-y-auto space-y-2 pe-1">
          {filtered.map((model) => {
            const isSelected = selectedModel === model.id;
            return (
              <button
                key={model.id}
                type="button"
                onClick={() => onSelectModel(model.id)}
                className={`w-full text-start p-3 rounded-xl border transition-all space-y-1 ${
                  isSelected
                    ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] shadow-sm'
                    : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[var(--chikha-text-primary)] truncate">
                      {model.displayName}
                    </div>
                    <div
                      dir="ltr"
                      className="text-[11px] font-mono text-[var(--chikha-text-muted)] truncate text-start"
                    >
                      {model.id}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-[var(--chikha-accent)] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>

                {model.description && (
                  <p className="text-[11px] text-[var(--chikha-text-secondary)] line-clamp-2 leading-relaxed">
                    {model.description}
                  </p>
                )}

                {(model.inputTokenLimit || model.outputTokenLimit) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono text-[var(--chikha-text-muted)]">
                    {model.inputTokenLimit && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--chikha-bg-elevated)]">
                        {t.models.inputLimit}: {model.inputTokenLimit.toLocaleString()}
                      </span>
                    )}
                    {model.outputTokenLimit && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--chikha-bg-elevated)]">
                        {t.models.outputLimit}: {model.outputTokenLimit.toLocaleString()}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
