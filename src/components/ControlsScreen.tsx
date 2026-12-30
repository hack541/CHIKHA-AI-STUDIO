import React, { useState } from 'react';
import {
  AlertCircle,
  Braces,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  MessageSquare,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_SAFETY_SETTINGS,
  RouterApiEntry,
  SAFETY_CATEGORIES,
  SafetyThreshold,
  SharedProjectMemory,
  StudioSettings,
  ToolsSettings,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { getCooldownRemainingSec, getEffectiveApiStatus } from '../services/routerService';
import {
  DEFAULT_TOOLS_SETTINGS,
  SAMPLE_JSON_SCHEMAS,
  getPoolToolSupport,
  validateJsonSchemaString,
} from '../services/toolsService';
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
  const [toolNote, setToolNote] = useState<{ ar: string; en: string } | null>(null);
  const enabledApis = routerApis.filter((a) => a.enabled && a.key.trim() && a.model.trim());
  const readyCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'ready').length;
  const coolingCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'cooling').length;
  const invalidCount = enabledApis.filter((a) => getEffectiveApiStatus(a) === 'invalid').length;

  const tools: ToolsSettings = {
    ...DEFAULT_TOOLS_SETTINGS,
    ...(settings.tools || {}),
  };
  const poolTools = getPoolToolSupport(routerApis);
  const schemaCheck = validateJsonSchemaString(tools.jsonSchema);

  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const updateTools = (patch: Partial<ToolsSettings>) => {
    update('tools', { ...tools, ...patch });
  };

  const handleToggleSearch = () => {
    if (!poolTools.supported.googleSearch && !tools.googleSearch) return;
    const next = !tools.googleSearch;
    if (next && tools.structuredJson) {
      setToolNote({
        ar: 'تم إيقاف JSON المنظم تلقائياً لأن الـ API لا يسمح بدمجه مع بحث Google.',
        en: 'Structured JSON was turned off automatically because it cannot be combined with Google Search.',
      });
      updateTools({ googleSearch: true, structuredJson: false });
    } else {
      setToolNote(null);
      updateTools({ googleSearch: next });
    }
  };

  const handleToggleCodeExec = () => {
    if (!poolTools.supported.codeExecution && !tools.codeExecution) return;
    const next = !tools.codeExecution;
    if (next && tools.structuredJson) {
      setToolNote({
        ar: 'تم إيقاف JSON المنظم تلقائياً لأن الـ API لا يسمح بدمجه مع تنفيذ الكود.',
        en: 'Structured JSON was turned off automatically because it cannot be combined with Code execution.',
      });
      updateTools({ codeExecution: true, structuredJson: false });
    } else {
      setToolNote(null);
      updateTools({ codeExecution: next });
    }
  };

  const handleToggleStructuredJson = () => {
    if (!poolTools.supported.structuredJson && !tools.structuredJson) return;
    const next = !tools.structuredJson;
    if (next && (tools.googleSearch || tools.codeExecution)) {
      setToolNote({
        ar: 'تم إيقاف بحث Google وتنفيذ الكود تلقائياً لأن الـ API لا يسمح بدمجهما مع JSON المنظم.',
        en: 'Google Search and Code execution were turned off automatically because they cannot be combined with Structured JSON.',
      });
      updateTools({ structuredJson: true, googleSearch: false, codeExecution: false });
    } else {
      setToolNote(null);
      updateTools({ structuredJson: next });
    }
  };

  const resetControls = () => {
    setToolNote(null);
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
      tools: { ...DEFAULT_TOOLS_SETTINGS },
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

        {/* Tools Toggles (Stage 3) */}
        <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
              <Wrench className="w-4 h-4 text-[var(--chikha-accent)]" />
              <span>{isAr ? 'الأدوات (Tools)' : 'Tools'}</span>
            </div>
            <p className="text-xs text-[var(--chikha-text-secondary)] mt-1 leading-relaxed">
              {isAr
                ? 'كل أداة تُوجَّه تلقائياً فقط نحو المفاتيح والموديلات التي تدعمها.'
                : 'Each tool routes strictly to APIs and models that support it.'}
            </p>
          </div>

          {toolNote && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-[var(--chikha-text-primary)]">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{isAr ? toolNote.ar : toolNote.en}</span>
            </div>
          )}

          {/* Google Search Grounding */}
          {(() => {
            const supported = poolTools.supported.googleSearch;
            const disabled = !supported && !tools.googleSearch;
            return (
              <div
                className={`p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] space-y-1.5 ${
                  disabled ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Globe className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-[var(--chikha-text-primary)]">
                        {isAr ? 'بحث Google (Grounding)' : 'Google Search Grounding'}
                      </div>
                      <p className="text-[11px] text-[var(--chikha-text-secondary)] leading-relaxed">
                        {isAr
                          ? 'يجلب معلومات محدّثة من الويب ويعرض مصادر قابلة للنقر تحت الرد.'
                          : 'Retrieves live web info with clickable source links under replies.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tools.googleSearch}
                    disabled={disabled}
                    onClick={handleToggleSearch}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 flex items-center disabled:cursor-not-allowed ${
                      tools.googleSearch
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] justify-end'
                        : 'bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] justify-start'
                    }`}
                  >
                    <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
                {disabled && (
                  <p className="text-[11px] text-amber-400">
                    {isAr
                      ? 'لا يوجد أي مفتاح مفعّل يدعم بحث Google حالياً.'
                      : 'No enabled API currently supports Google Search grounding.'}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Code Execution */}
          {(() => {
            const supported = poolTools.supported.codeExecution;
            const disabled = !supported && !tools.codeExecution;
            return (
              <div
                className={`p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] space-y-1.5 ${
                  disabled ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Terminal className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-[var(--chikha-text-primary)]">
                        {isAr ? 'تنفيذ الكود (Code Execution)' : 'Code Execution'}
                      </div>
                      <p className="text-[11px] text-[var(--chikha-text-secondary)] leading-relaxed">
                        {isAr
                          ? 'يشغّل كوداً برمجياً عند الحاجة ويعرض الكود والنتيجة الفعلية.'
                          : 'Runs code server-side when needed and shows both code and output.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tools.codeExecution}
                    disabled={disabled}
                    onClick={handleToggleCodeExec}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 flex items-center disabled:cursor-not-allowed ${
                      tools.codeExecution
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] justify-end'
                        : 'bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] justify-start'
                    }`}
                  >
                    <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
                {disabled && (
                  <p className="text-[11px] text-amber-400">
                    {isAr
                      ? 'لا يوجد أي مفتاح مفعّل يدعم تنفيذ الكود حالياً.'
                      : 'No enabled API currently supports code execution.'}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Structured JSON Output */}
          {(() => {
            const supported = poolTools.supported.structuredJson;
            const disabled = !supported && !tools.structuredJson;
            return (
              <div
                className={`p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] space-y-2.5 ${
                  disabled ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Braces className="w-4 h-4 text-[#EC4899] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-[var(--chikha-text-primary)]">
                        {isAr ? 'مخرجات JSON المنظمة' : 'Structured JSON Output'}
                      </div>
                      <p className="text-[11px] text-[var(--chikha-text-secondary)] leading-relaxed">
                        {isAr
                          ? 'يجبر الرد أن يكون JSON صالحاً مع إمكانية تحديد مخطط (Schema) والتحقق منه.'
                          : 'Returns valid JSON output with an optional validated JSON Schema.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tools.structuredJson}
                    disabled={disabled}
                    onClick={handleToggleStructuredJson}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 flex items-center disabled:cursor-not-allowed ${
                      tools.structuredJson
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] justify-end'
                        : 'bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] justify-start'
                    }`}
                  >
                    <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                {disabled && (
                  <p className="text-[11px] text-amber-400">
                    {isAr
                      ? 'لا يوجد أي مفتاح مفعّل يدعم مخرجات JSON المنظمة حالياً.'
                      : 'No enabled API currently supports structured JSON output.'}
                  </p>
                )}

                {tools.structuredJson && (
                  <div className="pt-2 border-t border-[var(--chikha-border)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-[var(--chikha-text-primary)]">
                        {isAr ? 'مخطط JSON (Schema اختياري)' : 'JSON Schema (optional)'}
                      </label>
                      <div className="flex flex-wrap items-center gap-1">
                        {SAMPLE_JSON_SCHEMAS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => updateTools({ jsonSchema: preset.schema })}
                            className="px-2 py-1 rounded-md border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] hover:border-[var(--chikha-accent)]/60 text-[10px] font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
                          >
                            {isAr ? preset.labelAr : preset.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      rows={6}
                      dir="ltr"
                      spellCheck={false}
                      value={tools.jsonSchema}
                      onChange={(e) => updateTools({ jsonSchema: e.target.value })}
                      placeholder={`{\n  "type": "object",\n  "properties": {\n    "answer": { "type": "string" }\n  },\n  "required": ["answer"]\n}`}
                      className={`w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-card)] border text-xs font-mono text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none leading-relaxed ${
                        schemaCheck.valid
                          ? 'border-[var(--chikha-border)] focus:border-[var(--chikha-accent)]'
                          : 'border-rose-500/70 focus:border-rose-500'
                      }`}
                    />

                    <div
                      className={`flex items-start gap-1.5 text-[11px] ${
                        schemaCheck.valid ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {schemaCheck.valid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      )}
                      <span>
                        {schemaCheck.valid
                          ? schemaCheck.isEmpty
                            ? isAr
                              ? 'JSON حر (بدون مخطط مقيِّد).'
                              : 'Free JSON mode (no schema constraint).'
                            : isAr
                              ? 'المخطط صالح وسيتم التحقق من الرد وفقه.'
                              : 'Valid JSON Schema — replies will be validated against it.'
                          : isAr
                            ? schemaCheck.errorAr
                            : schemaCheck.errorEn}
                      </span>
                    </div>

                    <p className="text-[10.5px] text-[var(--chikha-text-muted)]">
                      {isAr
                        ? 'ملاحظة: يمكن دمج بحث Google وتنفيذ الكود معاً، لكن لا يمكن دمجهما مع JSON المنظم.'
                        : 'Note: Google Search and Code execution can be combined together, but not with Structured JSON.'}
                    </p>
                  </div>
                )}
              </div>
            );
          })()}
        </section>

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
