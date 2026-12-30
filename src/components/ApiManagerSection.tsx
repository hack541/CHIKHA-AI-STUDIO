import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ScrollText,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_STRENGTHS,
  ApiStrength,
  InputModality,
  LanguageCode,
  RouterApiEntry,
  RouterLogEntry,
  RouterProviderType,
  RuntimeGeminiModel,
  ToolCapability,
} from '../types/studio';
import { ALL_TOOL_CAPABILITIES, getApiSupportedTools } from '../services/toolsService';
import { createId } from '../services/storageService';
import {
  PROVIDER_PRESETS,
  fetchProviderModels,
  getApiSupportedInputs,
  getCooldownRemainingSec,
  getEffectiveApiStatus,
} from '../services/routerService';
import { pruneStaleAutoRank } from '../services/autoRankService';

interface ApiManagerSectionProps {
  apis: RouterApiEntry[];
  logs: RouterLogEntry[];
  language: LanguageCode;
  onUpdateApis: (next: RouterApiEntry[]) => void;
  onAddLog: (entry: RouterLogEntry) => void;
  onClearLogs: () => void;
}

const STRENGTH_LABELS: Record<ApiStrength, { ar: string; en: string }> = {
  code: { ar: 'كود', en: 'Code' },
  reasoning: { ar: 'تفكير وتحليل', en: 'Reasoning' },
  vision: { ar: 'رؤية/صور', en: 'Vision' },
  longContext: { ar: 'سياق طويل', en: 'Long Context' },
  fastChat: { ar: 'دردشة سريعة', en: 'Fast Chat' },
};

const INPUT_MODALITIES: InputModality[] = ['text', 'image', 'pdf', 'audio'];

const INPUT_LABELS: Record<InputModality, { ar: string; en: string }> = {
  text: { ar: 'نص', en: 'Text' },
  image: { ar: 'صور', en: 'Images' },
  pdf: { ar: 'PDF', en: 'PDF' },
  audio: { ar: 'صوت', en: 'Audio' },
};

const PROVIDER_LIST: RouterProviderType[] = [
  'gemini',
  'groq',
  'openrouter',
  'mistral',
  'openai-compatible',
];

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

function makeBlankDraft(nextPriority: number): RouterApiEntry {
  return {
    id: createId('api'),
    name: '',
    provider: 'gemini',
    key: '',
    baseUrl: PROVIDER_PRESETS.gemini.defaultBaseUrl,
    model: '',
    strengths: ['fastChat', 'code'],
    priority: nextPriority,
    enabled: true,
    concurrencyLimit: 2,
    status: 'ready',
    cachedModels: [],
  };
}

export const ApiManagerSection: React.FC<ApiManagerSectionProps> = ({
  apis,
  logs,
  language,
  onUpdateApis,
  onAddLog,
  onClearLogs,
}) => {
  const isAr = language === 'ar';
  const [nowTick, setNowTick] = useState(Date.now());
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RouterApiEntry>(() => makeBlankDraft(apis.length + 1));
  const [showDraftKey, setShowDraftKey] = useState(false);
  const [loadingModelsForDraft, setLoadingModelsForDraft] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState<{
    ok: boolean;
    message: string;
    rawError?: string;
  } | null>(null);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);

  // Live 1-second tick for cooldown countdowns
  useEffect(() => {
    const hasCooling = apis.some((a) => a.status === 'cooling' && a.cooldownUntil);
    if (!hasCooling) return;
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [apis]);

  // Auto-restore cooled APIs once countdown reaches zero
  useEffect(() => {
    const expired = apis.some(
      (a) => a.status === 'cooling' && a.cooldownUntil && a.cooldownUntil <= nowTick,
    );
    if (expired) {
      onUpdateApis(
        apis.map((a) =>
          a.status === 'cooling' && a.cooldownUntil && a.cooldownUntil <= nowTick
            ? { ...a, status: 'ready', cooldownUntil: undefined, lastError: undefined }
            : a,
        ),
      );
    }
  }, [apis, nowTick, onUpdateApis]);

  const openAdd = () => {
    setEditingId(null);
    setDraft(makeBlankDraft(apis.length + 1));
    setShowDraftKey(false);
    setDraftFeedback(null);
    setEditorOpen(true);
  };

  const openEdit = (api: RouterApiEntry) => {
    setEditingId(api.id);
    setDraft({ ...api, strengths: [...api.strengths] });
    setShowDraftKey(false);
    setDraftFeedback(null);
    setEditorOpen(true);
  };

  const toggleDraftStrength = (strength: ApiStrength) => {
    setDraft((prev) => {
      const exists = prev.strengths.includes(strength);
      const next = exists
        ? prev.strengths.filter((s) => s !== strength)
        : [...prev.strengths, strength];
      return { ...prev, strengths: next.length > 0 ? next : [strength] };
    });
  };

  const loadModelsForDraft = async () => {
    if (!draft.key.trim()) {
      setDraftFeedback({
        ok: false,
        message: isAr ? 'أضف المفتاح أولاً لتحميل الموديلات.' : 'Enter the API key first.',
      });
      return;
    }
    setLoadingModelsForDraft(true);
    setDraftFeedback(null);
    const result = await fetchProviderModels({
      provider: draft.provider,
      key: draft.key,
      baseUrl: draft.baseUrl,
    });
    setLoadingModelsForDraft(false);

    if (result.ok && result.models) {
      const models: RuntimeGeminiModel[] = result.models;
      const chosenModel =
        draft.model && models.some((m) => m.id === draft.model)
          ? draft.model
          : models[0]?.id || '';
      const meta = models.find((m) => m.id === chosenModel);

      setDraft((prev) => ({
        ...prev,
        model: chosenModel,
        contextLimit: prev.contextLimit || meta?.inputTokenLimit,
        supportedInputs:
          meta?.inputModalities && meta.inputModalities.length > 0
            ? meta.inputModalities
            : prev.supportedInputs,
        supportedTools:
          meta && Array.isArray(meta.supportedTools)
            ? meta.supportedTools
            : prev.supportedTools,
        cachedModels: models,
        status: 'ready',
        lastError: undefined,
        lastTestedAt: Date.now(),
      }));
      setDraftFeedback({
        ok: true,
        message: isAr ? result.messageAr || `تم تحميل ${models.length} موديل` : result.messageEn || `Loaded ${models.length} models`,
      });
      onAddLog({
        id: createId('log'),
        timestamp: Date.now(),
        event: 'test',
        apiName: draft.name || PROVIDER_PRESETS[draft.provider].label,
        provider: draft.provider,
        detail: `Loaded ${models.length} runtime models`,
      });
    } else {
      const err = result.error;
      setDraftFeedback({
        ok: false,
        message: isAr ? err?.messageAr || 'فشل تحميل الموديلات.' : err?.messageEn || 'Failed to load models.',
        rawError: err?.rawError,
      });
    }
  };

  const saveDraft = () => {
    const cleanName = draft.name.trim() || PROVIDER_PRESETS[draft.provider].label;
    const nextModel = draft.model.trim();
    const cleanEntry: RouterApiEntry = {
      ...draft,
      name: cleanName,
      key: draft.key.trim(),
      baseUrl: draft.baseUrl.trim() || PROVIDER_PRESETS[draft.provider].defaultBaseUrl,
      model: nextModel,
      concurrencyLimit: Math.max(1, Number(draft.concurrencyLimit || 1)),
      // Automatically invalidate cached auto-rank scores if the model changed
      autoRank: pruneStaleAutoRank(draft.autoRank, nextModel),
    };

    if (!cleanEntry.key) {
      setDraftFeedback({
        ok: false,
        message: isAr ? 'المفتاح مطلوب.' : 'API key is required.',
      });
      return;
    }

    if (editingId) {
      onUpdateApis(apis.map((a) => (a.id === editingId ? cleanEntry : a)));
    } else {
      onUpdateApis([...apis, cleanEntry]);
    }
    setEditorOpen(false);
    setEditingId(null);
  };

  const handleTestApi = async (api: RouterApiEntry) => {
    setTestingId(api.id);
    const result = await fetchProviderModels({
      provider: api.provider,
      key: api.key,
      baseUrl: api.baseUrl,
    });
    setTestingId(null);

    if (result.ok && result.models) {
      const models = result.models;
      const nextModel =
        api.model && models.some((m) => m.id === api.model)
          ? api.model
          : models[0]?.id || api.model;
      const meta = models.find((m) => m.id === nextModel);

      onUpdateApis(
        apis.map((a) =>
          a.id === api.id
            ? {
                ...a,
                status: 'ready',
                cooldownUntil: undefined,
                lastError: undefined,
                lastTestedAt: Date.now(),
                model: nextModel,
                contextLimit: a.contextLimit || meta?.inputTokenLimit,
                cachedModels: models,
                autoRank: pruneStaleAutoRank(a.autoRank, nextModel),
              }
            : a,
        ),
      );
      onAddLog({
        id: createId('log'),
        timestamp: Date.now(),
        event: 'test',
        apiName: api.name,
        provider: api.provider,
        detail: `Key valid (${models.length} models)`,
      });
    } else {
      const err = result.error;
      const isAuth = err?.status === 401 || err?.status === 403 || err?.code === 'INVALID_KEY';
      const isQuota = err?.status === 429 || err?.code === 'QUOTA_EXCEEDED';

      onUpdateApis(
        apis.map((a) =>
          a.id === api.id
            ? {
                ...a,
                status: isAuth ? 'invalid' : isQuota ? 'cooling' : a.status,
                cooldownUntil: isQuota
                  ? Date.now() + (err?.retryAfterSec || 60) * 1000
                  : a.cooldownUntil,
                lastError: err?.rawError || err?.messageEn,
                lastTestedAt: Date.now(),
              }
            : a,
        ),
      );
      onAddLog({
        id: createId('log'),
        timestamp: Date.now(),
        event: isAuth ? 'invalid' : isQuota ? 'cooldown' : 'test',
        apiName: api.name,
        provider: api.provider,
        detail: `Test failed: ${err?.code || 'ERR'} (${err?.status || '-'})`,
      });
    }
  };

  const handleSimulateQuota = (api: RouterApiEntry) => {
    const cooldownSec = 45;
    const cooldownUntil = Date.now() + cooldownSec * 1000;
    onUpdateApis(
      apis.map((a) =>
        a.id === api.id
          ? {
              ...a,
              status: 'cooling',
              cooldownUntil,
              lastError: isAr
                ? `محاكاة تجاوز الحصة (429) — تبريد ${cooldownSec}ث`
                : `Simulated 429 quota exceeded (${cooldownSec}s cooldown)`,
            }
          : a,
      ),
    );
    onAddLog({
      id: createId('log'),
      timestamp: Date.now(),
      event: 'simulated_quota',
      apiName: api.name,
      provider: api.provider,
      detail: `Simulated 429 quota cooldown for ${cooldownSec}s`,
    });
  };

  const moveApi = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= apis.length) return;
    const next = [...apis];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onUpdateApis(next.map((a, idx) => ({ ...a, priority: idx + 1 })));
  };

  const toggleEnabled = (id: string) => {
    onUpdateApis(apis.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const deleteApi = (id: string) => {
    const next = apis
      .filter((a) => a.id !== id)
      .map((a, idx) => ({ ...a, priority: idx + 1 }));
    onUpdateApis(next);
  };

  const sortedApis = [...apis].sort((a, b) => a.priority - b.priority);

  return (
    <section className="rounded-2xl bg-[var(--chikha-bg-card)] border-2 border-[var(--chikha-accent)]/40 p-4 sm:p-5 space-y-4 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[var(--chikha-text-primary)] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--chikha-accent-2)]" />
            <span>{isAr ? 'مدير APIs والموجّه الذكي' : 'Multi-Provider API Manager'}</span>
          </h3>
          <p className="text-xs text-[var(--chikha-text-secondary)] mt-0.5">
            {isAr
              ? 'أضف أي عدد من المفاتيح (Gemini، Groq، OpenRouter، Mistral، أو OpenAI-compatible). تتعاون وتغطي بعضها بصمت.'
              : 'Add unlimited keys (Gemini, Groq, OpenRouter, Mistral, or any OpenAI-compatible endpoint). They cooperate silently behind one assistant.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'إضافة API' : 'Add API'}</span>
        </button>
      </div>

      {/* Empty state */}
      {sortedApis.length === 0 && !editorOpen && (
        <div className="p-4 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] text-center">
          {isAr
            ? 'لا توجد مفاتيح مضافة بعد. اضغط "إضافة API" لإضافة مفتاح Gemini أو Groq أو OpenRouter.'
            : 'No APIs added yet. Click "Add API" to configure Gemini, Groq, OpenRouter, or any compatible endpoint.'}
        </div>
      )}

      {/* API Cards List */}
      {sortedApis.length > 0 && (
        <div className="space-y-3">
          {sortedApis.map((api, idx) => {
            const effectiveStatus = getEffectiveApiStatus(api, nowTick);
            const remaining = getCooldownRemainingSec(api, nowTick);
            const isTesting = testingId === api.id;

            return (
              <div
                key={api.id}
                className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                  !api.enabled
                    ? 'opacity-55 bg-[var(--chikha-bg-main)] border-[var(--chikha-border)]'
                    : effectiveStatus === 'invalid'
                      ? 'bg-[var(--chikha-danger-bg)] border-[var(--chikha-danger-border)]'
                      : effectiveStatus === 'cooling'
                        ? 'bg-amber-500/10 border-amber-500/40'
                        : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)]'
                }`}
              >
                {/* Row 1: Priority + Name + Status */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-[var(--chikha-bg-elevated)] text-[var(--chikha-text-primary)] shrink-0">
                      #{api.priority}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--chikha-text-primary)] truncate">
                        {api.name}
                      </div>
                      <div dir="ltr" className="text-[11px] font-mono text-[var(--chikha-text-muted)] truncate text-start">
                        {PROVIDER_PRESETS[api.provider].label} · {api.model || (isAr ? 'بدون موديل' : 'No model')}
                      </div>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                      effectiveStatus === 'ready'
                        ? 'bg-[var(--chikha-success-bg)] text-[var(--chikha-success-text)] border border-[var(--chikha-success-border)]'
                        : effectiveStatus === 'cooling'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono'
                          : 'bg-[var(--chikha-danger-bg)] text-[var(--chikha-danger-text)] border border-[var(--chikha-danger-border)]'
                    }`}
                  >
                    {effectiveStatus === 'ready' && (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isAr ? 'جاهز' : 'Ready'}</span>
                      </>
                    )}
                    {effectiveStatus === 'cooling' && (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>
                          {isAr ? `تبريد ${formatCountdown(remaining)}` : `Cooling ${formatCountdown(remaining)}`}
                        </span>
                      </>
                    )}
                    {effectiveStatus === 'invalid' && (
                      <>
                        <AlertCircle className="w-3 h-3" />
                        <span>{isAr ? 'غير صالح' : 'Invalid'}</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Strengths Tags */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {api.strengths.map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--chikha-bg-elevated)] text-[var(--chikha-text-secondary)]"
                    >
                      {isAr ? STRENGTH_LABELS[s].ar : STRENGTH_LABELS[s].en}
                    </span>
                  ))}
                  <span className="text-[10px] font-mono text-[var(--chikha-text-muted)]">
                    · {isAr ? 'تزامن' : 'max'}: {api.concurrencyLimit}
                  </span>
                </div>

                {/* Supported Input Modalities */}
                <div className="flex flex-wrap items-center gap-1">
                  {getApiSupportedInputs(api).map((mod) => (
                    <span
                      key={mod}
                      className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[var(--chikha-text-muted)]"
                    >
                      {isAr ? INPUT_LABELS[mod].ar : INPUT_LABELS[mod].en}
                    </span>
                  ))}
                </div>

                {/* Cached Quota-Friendly Auto-Rank Scores (model-keyed, zero AI judges) */}
                {(() => {
                  const activeRanks = Object.entries(api.autoRank || {}).filter(
                    ([, entry]) => entry && entry.model === api.model,
                  ) as Array<[ApiStrength, NonNullable<NonNullable<RouterApiEntry['autoRank']>[ApiStrength]>]>;
                  if (activeRanks.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {activeRanks.map(([cat, entry]) => (
                        <span
                          key={cat}
                          dir="ltr"
                          title={
                            isAr
                              ? 'تقييم تلقائي موفّر للحصّة (بدون حكم ذكاء اصطناعي): يُحدَّث من الاستخدام الفعلي ويُمسح عند تغيير الموديل'
                              : 'Quota-friendly auto-rank (no AI judge): cached until model changes & refined from real usage'
                          }
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-[var(--chikha-accent)]/30 bg-[var(--chikha-accent-soft)] text-[var(--chikha-text-primary)]"
                        >
                          {cat}: {entry.score}%
                          {typeof entry.benchPassed === 'number' && typeof entry.benchTotal === 'number'
                            ? ` (${entry.benchPassed}/${entry.benchTotal})`
                            : ''}
                          {entry.usageCount > 0 ? ` · ${entry.usageCount}x` : ''}
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateApis(
                            apis.map((a) =>
                              a.id === api.id ? { ...a, autoRank: undefined } : a,
                            ),
                          );
                        }}
                        className="text-[10px] text-[var(--chikha-text-muted)] hover:text-rose-400 underline px-1"
                      >
                        {isAr ? 'مسح التقييم' : 'Reset'}
                      </button>
                    </div>
                  );
                })()}

                {/* Last error (Settings only!) */}
                {api.lastError && effectiveStatus !== 'ready' && (
                  <div
                    dir="ltr"
                    className="text-[11px] font-mono text-[var(--chikha-danger-text)] bg-black/20 rounded-lg px-2.5 py-1.5 break-all text-start"
                  >
                    {api.lastError}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleTestApi(api)}
                    disabled={isTesting}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--chikha-accent)]/50 bg-[var(--chikha-accent-soft)] text-[11px] font-semibold text-[var(--chikha-text-primary)] inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    {isTesting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    <span>{isAr ? 'اختبار' : 'Test'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSimulateQuota(api)}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-amber-500/20"
                  >
                    <Zap className="w-3 h-3" />
                    <span>{isAr ? 'Simulate quota exceeded' : 'Simulate quota exceeded'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleEnabled(api.id)}
                    title={api.enabled ? (isAr ? 'تعطيل' : 'Disable') : (isAr ? 'تفعيل' : 'Enable')}
                    className={`p-1.5 rounded-lg border text-[11px] ${
                      api.enabled
                        ? 'border-[var(--chikha-border)] text-emerald-400'
                        : 'border-[var(--chikha-border)] text-[var(--chikha-text-muted)]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => moveApi(idx, -1)}
                    disabled={idx === 0}
                    aria-label={isAr ? 'رفع الأولوية' : 'Move up'}
                    className="p-1.5 rounded-lg border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => moveApi(idx, 1)}
                    disabled={idx === sortedApis.length - 1}
                    aria-label={isAr ? 'خفض الأولوية' : 'Move down'}
                    className="p-1.5 rounded-lg border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEdit(api)}
                    aria-label={isAr ? 'تعديل' : 'Edit'}
                    className="p-1.5 rounded-lg border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteApi(api.id)}
                    aria-label={isAr ? 'حذف' : 'Delete'}
                    className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Add / Edit Form */}
      {editorOpen && (
        <div className="p-4 rounded-2xl bg-[var(--chikha-bg-main)] border-2 border-[var(--chikha-accent)] space-y-3.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[var(--chikha-text-primary)]">
              {editingId
                ? isAr
                  ? 'تعديل API'
                  : 'Edit API'
                : isAr
                  ? 'إضافة API جديد'
                  : 'Add New API'}
            </h4>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="p-1 rounded-lg text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Provider */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
                {isAr ? 'المزوّد' : 'Provider'}
              </label>
              <select
                value={draft.provider}
                onChange={(e) => {
                  const p = e.target.value as RouterProviderType;
                  setDraft((prev) => ({
                    ...prev,
                    provider: p,
                    baseUrl: PROVIDER_PRESETS[p].defaultBaseUrl,
                    model: '',
                    cachedModels: [],
                  }));
                }}
                className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
              >
                {PROVIDER_LIST.map((p) => (
                  <option key={p} value={p}>
                    {PROVIDER_PRESETS[p].label}
                  </option>
                ))}
              </select>
            </div>

            {/* Name */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
                {isAr ? 'الاسم (خاص بك)' : 'Name'}
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={PROVIDER_PRESETS[draft.provider].label}
                className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
              />
            </div>
          </div>

          {/* API Key */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
              {isAr ? 'مفتاح API (يبقى على جهازك فقط)' : 'API Key (device-only)'}
            </label>
            <div className="relative">
              <input
                type={showDraftKey ? 'text' : 'password'}
                value={draft.key}
                onChange={(e) => setDraft((prev) => ({ ...prev, key: e.target.value }))}
                placeholder={PROVIDER_PRESETS[draft.provider].placeholder}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                className="w-full h-10 ps-3 pe-10 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] text-start"
              />
              <button
                type="button"
                onClick={() => setShowDraftKey((v) => !v)}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--chikha-text-muted)]"
              >
                {showDraftKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Base URL */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
              Base URL
            </label>
            <input
              type="url"
              value={draft.baseUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
              placeholder="https://api.example.com/v1"
              dir="ltr"
              className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] text-start"
            />
          </div>

          {/* Runtime Model Loader */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
                {isAr ? 'الموديل (يُحمّل من المزوّد)' : 'Model (loaded from provider)'}
              </label>
              <button
                type="button"
                onClick={() => void loadModelsForDraft()}
                disabled={loadingModelsForDraft || !draft.key.trim()}
                className="px-2.5 py-1 rounded-lg bg-[var(--chikha-accent-soft)] border border-[var(--chikha-accent)]/50 text-[11px] font-semibold text-[var(--chikha-text-primary)] inline-flex items-center gap-1 disabled:opacity-45"
              >
                {loadingModelsForDraft ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{isAr ? 'تحميل واختبار' : 'Load & Test'}</span>
              </button>
            </div>

            {draft.cachedModels && draft.cachedModels.length > 0 ? (
              <select
                value={draft.model}
                onChange={(e) => {
                  const id = e.target.value;
                  const meta = draft.cachedModels?.find((m) => m.id === id);
                  setDraft((prev) => ({
                    ...prev,
                    model: id,
                    contextLimit: meta?.inputTokenLimit || prev.contextLimit,
                    supportedInputs:
                      meta?.inputModalities && meta.inputModalities.length > 0
                        ? meta.inputModalities
                        : prev.supportedInputs,
                    supportedTools:
                      meta && Array.isArray(meta.supportedTools)
                        ? meta.supportedTools
                        : prev.supportedTools,
                  }));
                }}
                dir="ltr"
                className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)]"
              >
                {draft.cachedModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName || m.id} ({m.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={draft.model}
                onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                placeholder={isAr ? 'اضغط "تحميل واختبار" لجلب الموديلات' : 'Click "Load & Test" to fetch models'}
                dir="ltr"
                className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] text-start"
              />
            )}
          </div>

          {/* Strengths */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
              {isAr ? 'نقاط القوة (للتوجيه الذكي)' : 'Strengths (for routing)'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_STRENGTHS.map((s) => {
                const active = draft.strengths.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleDraftStrength(s)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] border-transparent text-white'
                        : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                    }`}
                  >
                    {isAr ? STRENGTH_LABELS[s].ar : STRENGTH_LABELS[s].en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Supported Input Modalities */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
              {isAr
                ? 'أنواع المرفقات المدعومة (تُستعمل في التوجيه)'
                : 'Supported Input Types (enforced by router)'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {INPUT_MODALITIES.map((mod) => {
                const currentMods =
                  draft.supportedInputs && draft.supportedInputs.length > 0
                    ? draft.supportedInputs
                    : getApiSupportedInputs(draft);
                const active = currentMods.includes(mod);
                return (
                  <button
                    key={mod}
                    type="button"
                    disabled={mod === 'text'}
                    onClick={() => {
                      if (mod === 'text') return;
                      const next = active
                        ? currentMods.filter((x) => x !== mod)
                        : [...currentMods, mod];
                      setDraft((prev) => ({
                        ...prev,
                        supportedInputs: next.includes('text') ? next : ['text', ...next],
                      }));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                        : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-muted)]'
                    } ${mod === 'text' ? 'opacity-75 cursor-default' : ''}`}
                  >
                    {isAr ? INPUT_LABELS[mod].ar : INPUT_LABELS[mod].en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Supported Tools Override */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
              {isAr
                ? 'الأدوات المدعومة (تُستعمل في التوجيه)'
                : 'Supported Tools (enforced by router)'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_TOOL_CAPABILITIES.map((tool) => {
                const currentTools: ToolCapability[] = Array.isArray(draft.supportedTools)
                  ? draft.supportedTools
                  : getApiSupportedTools(draft);
                const active = currentTools.includes(tool);
                const label =
                  tool === 'googleSearch'
                    ? isAr
                      ? 'بحث Google'
                      : 'Google Search'
                    : tool === 'codeExecution'
                      ? isAr
                        ? 'تنفيذ الكود'
                        : 'Code Exec'
                      : isAr
                        ? 'JSON منظّم'
                        : 'JSON Schema';
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? currentTools.filter((x) => x !== tool)
                        : [...currentTools, tool];
                      setDraft((prev) => ({
                        ...prev,
                        supportedTools: next,
                      }));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                        : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority & Concurrency */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
                {isAr ? 'الأولوية (1 = الأعلى)' : 'Priority (1 = highest)'}
              </label>
              <input
                type="number"
                min={1}
                value={draft.priority}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    priority: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full h-9 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
                {isAr ? 'حد التزامن' : 'Concurrency limit'}
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={draft.concurrencyLimit}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    concurrencyLimit: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                  }))
                }
                className="w-full h-9 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)]"
              />
            </div>
          </div>

          {draftFeedback && (
            <div
              className={`p-2.5 rounded-xl text-xs space-y-1 border ${
                draftFeedback.ok
                  ? 'bg-[var(--chikha-success-bg)] border-[var(--chikha-success-border)] text-[var(--chikha-success-text)]'
                  : 'bg-[var(--chikha-danger-bg)] border-[var(--chikha-danger-border)] text-[var(--chikha-danger-text)]'
              }`}
            >
              <div>{draftFeedback.message}</div>
              {draftFeedback.rawError && (
                <div dir="ltr" className="text-[11px] font-mono opacity-85 break-all text-start">
                  {draftFeedback.rawError}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[38px] px-4 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-secondary)]"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={saveDraft}
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold"
            >
              {isAr ? 'حفظ API' : 'Save API'}
            </button>
          </div>
        </div>
      )}

      {/* Private Router Log (Settings ONLY — never in chat!) */}
      <div className="pt-2 border-t border-[var(--chikha-border)]">
        <button
          type="button"
          onClick={() => setShowLogs((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] py-1"
        >
          <span className="inline-flex items-center gap-1.5">
            <ScrollText className="w-4 h-4 text-[var(--chikha-accent)]" />
            <span>
              {isAr
                ? `سجل الموجّه الخاص (${logs.length})`
                : `Private Router Log (${logs.length})`}
            </span>
          </span>
          <span className="text-[11px]">{showLogs ? '▲' : '▼'}</span>
        </button>

        {showLogs && (
          <div className="mt-2.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--chikha-text-muted)]">
              <span>
                {isAr
                  ? 'محفوظ على جهازك فقط بدون أي مفاتيح أو محتوى رسائل.'
                  : 'Device-only log — zero API keys or message content stored.'}
              </span>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="text-rose-400 hover:underline font-medium"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              )}
            </div>

            {logs.length === 0 ? (
              <div className="p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-muted)] text-center">
                {isAr ? 'لا توجد أحداث مسجلة بعد.' : 'No routing events yet.'}
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pe-1">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    dir="ltr"
                    className="p-2 rounded-lg bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[11px] font-mono text-start space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[var(--chikha-text-secondary)]">
                      <span className="font-bold text-[var(--chikha-accent-2)]">
                        {entry.event.toUpperCase()}
                        {entry.apiName ? ` · ${entry.apiName}` : ''}
                      </span>
                      <span className="text-[10px] text-[var(--chikha-text-muted)]">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                        {entry.durationMs ? ` · ${entry.durationMs}ms` : ''}
                      </span>
                    </div>
                    <div className="text-[var(--chikha-text-primary)] opacity-85 break-words">
                      {entry.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
