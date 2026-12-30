import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Braces,
  Check,
  Copy,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LanguageCode, PromptCategory, PromptTemplate } from '../types/studio';
import { PROMPT_CATEGORIES, PROMPT_CATEGORY_META } from '../data/defaultPrompts';
import {
  duplicatePromptTemplate,
  exportPromptLibraryJson,
  extractTemplateVariables,
  mergePromptTemplates,
  parseImportedPromptLibrary,
  restoreDefaultTemplates,
} from '../services/promptLibraryService';
import { createId } from '../services/storageService';
import { downloadTextFile } from '../services/outputService';
import { PromptEditorModal } from './PromptEditorModal';
import { PromptVariablesModal } from './PromptVariablesModal';

interface PromptLibraryScreenProps {
  templates: PromptTemplate[];
  language: LanguageCode;
  onUpdateTemplates: (next: PromptTemplate[]) => void;
  onUsePrompt: (resolvedPrompt: string) => void;
}

type CategoryFilter = 'all' | 'favorites' | PromptCategory;
type LanguageFilter = 'all' | LanguageCode;

interface PendingImport {
  filename: string;
  templates: PromptTemplate[];
  skipped: number;
}

export const PromptLibraryScreen: React.FC<PromptLibraryScreenProps> = ({
  templates,
  language,
  onUpdateTemplates,
  onUsePrompt,
}) => {
  const isAr = language === 'ar';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [langFilter, setLangFilter] = useState<LanguageFilter>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  const [variableTarget, setVariableTarget] = useState<PromptTemplate | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates
      .filter((tpl) => {
        if (categoryFilter === 'favorites' && !tpl.isFavorite) return false;
        if (
          categoryFilter !== 'all' &&
          categoryFilter !== 'favorites' &&
          tpl.category !== categoryFilter
        ) {
          return false;
        }
        if (langFilter !== 'all' && tpl.language !== langFilter) return false;
        if (!q) return true;
        const catMeta = PROMPT_CATEGORY_META[tpl.category];
        return (
          tpl.title.toLowerCase().includes(q) ||
          tpl.content.toLowerCase().includes(q) ||
          catMeta.labelAr.toLowerCase().includes(q) ||
          catMeta.labelEn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [templates, search, categoryFilter, langFilter]);

  const favoritesCount = useMemo(
    () => templates.filter((t) => t.isFavorite).length,
    [templates],
  );

  const handleUseTemplate = (tpl: PromptTemplate) => {
    const vars = extractTemplateVariables(tpl.content);
    if (vars.length > 0) {
      setVariableTarget(tpl);
      return;
    }
    onUsePrompt(tpl.content);
  };

  const handleToggleFavorite = (id: string) => {
    onUpdateTemplates(
      templates.map((tpl) =>
        tpl.id === id ? { ...tpl, isFavorite: !tpl.isFavorite, updatedAt: Date.now() } : tpl,
      ),
    );
  };

  const handleDuplicate = (tpl: PromptTemplate) => {
    const copy = duplicatePromptTemplate(tpl, isAr ? 'نسخة' : 'Copy');
    const idx = templates.findIndex((item) => item.id === tpl.id);
    const next = [...templates];
    next.splice(idx + 1, 0, copy);
    onUpdateTemplates(next);
    showToast('ok', isAr ? 'تم نسخ القالب.' : 'Template duplicated.');
  };

  const handleDelete = (id: string) => {
    onUpdateTemplates(templates.filter((tpl) => tpl.id !== id));
    setConfirmDeleteId(null);
    showToast('ok', isAr ? 'تم حذف القالب.' : 'Template deleted.');
  };

  const handleSaveEditor = (draft: {
    id?: string;
    title: string;
    category: PromptCategory;
    language: LanguageCode;
    content: string;
  }) => {
    const now = Date.now();
    if (draft.id) {
      onUpdateTemplates(
        templates.map((tpl) =>
          tpl.id === draft.id
            ? {
                ...tpl,
                title: draft.title,
                category: draft.category,
                language: draft.language,
                content: draft.content,
                updatedAt: now,
              }
            : tpl,
        ),
      );
      showToast('ok', isAr ? 'تم تحديث القالب.' : 'Template updated.');
    } else {
      const created: PromptTemplate = {
        id: createId('tpl'),
        title: draft.title,
        category: draft.category,
        language: draft.language,
        content: draft.content,
        isFavorite: false,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      };
      onUpdateTemplates([created, ...templates]);
      showToast('ok', isAr ? 'تمت إضافة القالب.' : 'Template added.');
    }
    setEditorOpen(false);
    setEditingTemplate(null);
  };

  const handleRestoreDefaults = (keepCustom: boolean) => {
    const restored = restoreDefaultTemplates(templates, keepCustom);
    onUpdateTemplates(restored);
    setConfirmRestore(false);
    setCategoryFilter('all');
    setLangFilter('all');
    showToast(
      'ok',
      keepCustom
        ? isAr
          ? 'تمت استعادة القوالب الافتراضية مع الاحتفاظ بقوالبك.'
          : 'Default templates restored (custom templates kept).'
        : isAr
          ? 'تمت إعادة ضبط المكتبة للقوالب الافتراضية.'
          : 'Library reset to default templates.',
    );
  };

  const handleExportJson = async () => {
    const json = exportPromptLibraryJson(templates);
    const stamp = new Date().toISOString().slice(0, 10);
    const res = await downloadTextFile(
      `chikha-prompts-${stamp}.json`,
      json,
      'application/json;charset=utf-8',
    );
    if (res.ok) {
      showToast(
        'ok',
        isAr
          ? `تم تصدير ${templates.length} قالب إلى JSON.`
          : `Exported ${templates.length} templates as JSON.`,
      );
    } else {
      showToast('err', isAr ? 'تعذّر تصدير الملف.' : 'Could not export JSON file.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedPromptLibrary(text);
      if (!parsed.ok) {
        showToast(
          'err',
          (isAr ? parsed.errorAr : parsed.errorEn) ||
            (isAr ? 'ملف غير صالح.' : 'Invalid file.'),
        );
        return;
      }
      setPendingImport({
        filename: file.name,
        templates: parsed.templates,
        skipped: parsed.skipped,
      });
    } catch {
      showToast('err', isAr ? 'تعذّرت قراءة الملف.' : 'Failed to read the file.');
    }
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    if (mode === 'replace') {
      onUpdateTemplates(pendingImport.templates);
      showToast(
        'ok',
        isAr
          ? `تم استبدال المكتبة بـ ${pendingImport.templates.length} قالب.`
          : `Replaced library with ${pendingImport.templates.length} templates.`,
      );
    } else {
      const { merged, added, updated } = mergePromptTemplates(
        templates,
        pendingImport.templates,
      );
      onUpdateTemplates(merged);
      showToast(
        'ok',
        isAr
          ? `تم الدمج: +${added} جديد، ${updated} محدّث.`
          : `Merged: +${added} added, ${updated} updated.`,
      );
    }
    setPendingImport(null);
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 pb-8">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[var(--chikha-accent-soft)] border border-[var(--chikha-accent)]/30 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[var(--chikha-accent-2)]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[var(--chikha-text-primary)] truncate">
                {isAr ? 'مكتبة القوالب' : 'Prompt Library'}
              </h1>
              <p className="text-xs text-[var(--chikha-text-secondary)]">
                {isAr
                  ? `${templates.length} قالب محفوظ على جهازك • يدعم المتغيرات مثل {topic}`
                  : `${templates.length} templates saved on device • Supports {variables}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTemplate(null);
              setEditorOpen(true);
            }}
            className="h-10 px-3.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'قالب جديد' : 'New Template'}</span>
          </button>
        </div>

        {/* Utility Toolbar: Search + Language + Import/Export + Restore */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--chikha-text-muted)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              dir="auto"
              placeholder={
                isAr ? 'ابحث في القوالب والفئات...' : 'Search templates and categories...'
              }
              className="w-full h-10 ps-9 pe-8 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] focus:border-[var(--chikha-accent)] focus:outline-none text-xs sm:text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                className="absolute top-1/2 -translate-y-1/2 end-2.5 text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {/* Language Switch Filter */}
            <div className="inline-flex rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] p-0.5 h-10">
              {(
                [
                  { id: 'all' as const, label: isAr ? 'الكل' : 'All' },
                  { id: 'ar' as const, label: 'AR' },
                  { id: 'en' as const, label: 'EN' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLangFilter(opt.id)}
                  className={`px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                    langFilter === opt.id
                      ? 'bg-[var(--chikha-accent-soft)] text-[var(--chikha-text-primary)]'
                      : 'text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={isAr ? 'استيراد JSON' : 'Import JSON'}
              className="h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/50 text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'استيراد' : 'Import'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportJson()}
              title={isAr ? 'تصدير JSON' : 'Export JSON'}
              className="h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/50 text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'تصدير' : 'Export'}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmRestore((v) => !v)}
              title={isAr ? 'استعادة الافتراضي' : 'Restore defaults'}
              className="h-10 px-3 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-amber-500/50 text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isAr ? 'الافتراضي' : 'Defaults'}</span>
            </button>
          </div>
        </div>

        {/* Inline Feedback Toast */}
        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {feedback.kind === 'ok' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <X className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{feedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Inline Restore Defaults Confirmation */}
        {confirmRestore && (
          <div className="p-3.5 rounded-2xl bg-[var(--chikha-bg-card)] border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[var(--chikha-text-primary)]">
                {isAr ? 'استعادة القوالب الافتراضية؟' : 'Restore default templates?'}
              </div>
              <div className="text-[11px] text-[var(--chikha-text-secondary)]">
                {isAr
                  ? 'يمكنك الاحتفاظ بقوالبك الخاصة أو استبدال المكتبة بالكامل.'
                  : 'Keep your custom templates or reset the entire library.'}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => handleRestoreDefaults(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold hover:bg-amber-500/30"
              >
                {isAr ? 'استعادة مع حفظ قوالبي' : 'Restore (keep custom)'}
              </button>
              <button
                type="button"
                onClick={() => handleRestoreDefaults(false)}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 font-semibold hover:bg-rose-500/25"
              >
                {isAr ? 'إعادة ضبط الكل' : 'Reset all'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {/* Inline Import Merge / Replace Confirmation */}
        {pendingImport && (
          <div className="p-3.5 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-accent)]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[var(--chikha-text-primary)] truncate">
                {isAr
                  ? `تم العثور على ${pendingImport.templates.length} قالب في ${pendingImport.filename}`
                  : `Found ${pendingImport.templates.length} templates in ${pendingImport.filename}`}
              </div>
              {pendingImport.skipped > 0 && (
                <div className="text-[11px] text-amber-400">
                  {isAr
                    ? `تم تخطي ${pendingImport.skipped} عنصر غير صالح.`
                    : `Skipped ${pendingImport.skipped} invalid item(s).`}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => applyImport('merge')}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white font-semibold"
              >
                {isAr ? 'دمج مع الحالية' : 'Merge'}
              </button>
              <button
                type="button"
                onClick={() => applyImport('replace')}
                className="px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-400 font-semibold"
              >
                {isAr ? 'استبدال الكل' : 'Replace all'}
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)]/50 text-[var(--chikha-text-primary)]'
                : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
            }`}
          >
            {isAr ? `الكل (${templates.length})` : `All (${templates.length})`}
          </button>

          <button
            type="button"
            onClick={() => setCategoryFilter('favorites')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
              categoryFilter === 'favorites'
                ? 'bg-amber-500/15 border-amber-500/45 text-amber-300'
                : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
            }`}
          >
            <Star className="w-3 h-3" />
            <span>{isAr ? `المفضلة (${favoritesCount})` : `Favorites (${favoritesCount})`}</span>
          </button>

          {PROMPT_CATEGORIES.map((cat) => {
            const count = templates.filter((t) => t.category === cat).length;
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)]/50 text-[var(--chikha-text-primary)]'
                    : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
                }`}
              >
                {isAr ? PROMPT_CATEGORY_META[cat].labelAr : PROMPT_CATEGORY_META[cat].labelEn}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Templates Grid */}
        {filteredTemplates.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-center space-y-3">
            <BookOpen className="w-8 h-8 mx-auto text-[var(--chikha-text-muted)]" />
            <div className="text-sm font-semibold text-[var(--chikha-text-primary)]">
              {isAr ? 'لا توجد قوالب مطابقة' : 'No matching templates'}
            </div>
            <p className="text-xs text-[var(--chikha-text-secondary)]">
              {isAr
                ? 'جرّب تغيير البحث أو الفئة، أو أنشئ قالباً جديداً.'
                : 'Try adjusting your search or category, or create a new template.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTemplates.map((tpl) => {
              const vars = extractTemplateVariables(tpl.content);
              const catMeta = PROMPT_CATEGORY_META[tpl.category];
              const isDeleting = confirmDeleteId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/45 transition-colors flex flex-col gap-2.5"
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]">
                          {isAr ? catMeta.labelAr : catMeta.labelEn}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[var(--chikha-text-muted)] uppercase">
                          {tpl.language}
                        </span>
                        {vars.length > 0 && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-[var(--chikha-accent-soft)] text-[var(--chikha-accent-2)] inline-flex items-center gap-0.5">
                            <Braces className="w-2.5 h-2.5" />
                            {vars.length}
                          </span>
                        )}
                      </div>
                      <h3
                        dir="auto"
                        className="text-sm font-bold text-[var(--chikha-text-primary)] leading-snug"
                      >
                        {tpl.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(tpl.id)}
                      aria-label={
                        tpl.isFavorite
                          ? isAr
                            ? 'إزالة من المفضلة'
                            : 'Remove from favorites'
                          : isAr
                            ? 'إضافة للمفضلة'
                            : 'Add to favorites'
                      }
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        tpl.isFavorite
                          ? 'text-amber-400 bg-amber-500/10'
                          : 'text-[var(--chikha-text-muted)] hover:text-amber-400 hover:bg-[var(--chikha-bg-elevated)]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${tpl.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Content Preview */}
                  <p
                    dir="auto"
                    className="text-xs text-[var(--chikha-text-secondary)] leading-relaxed whitespace-pre-wrap line-clamp-3 flex-1"
                  >
                    {tpl.content}
                  </p>

                  {/* Actions Row */}
                  <div className="pt-2 border-t border-[var(--chikha-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      className="h-8 px-3 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-95 shrink-0"
                    >
                      <span>{isAr ? 'استخدام' : 'Use'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {isDeleting ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDelete(tpl.id)}
                          className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                        >
                          {isAr ? 'تأكيد الحذف' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] text-[11px]"
                        >
                          {isAr ? 'لا' : 'No'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTemplate(tpl);
                            setEditorOpen(true);
                          }}
                          title={isAr ? 'تعديل' : 'Edit'}
                          aria-label={isAr ? 'تعديل' : 'Edit'}
                          className="w-8 h-8 rounded-lg text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] flex items-center justify-center"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(tpl)}
                          title={isAr ? 'تكرار' : 'Duplicate'}
                          aria-label={isAr ? 'تكرار' : 'Duplicate'}
                          className="w-8 h-8 rounded-lg text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] flex items-center justify-center"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tpl.id)}
                          title={isAr ? 'حذف' : 'Delete'}
                          aria-label={isAr ? 'حذف' : 'Delete'}
                          className="w-8 h-8 rounded-lg text-[var(--chikha-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {editorOpen && (
        <PromptEditorModal
          initial={editingTemplate}
          defaultLanguage={language}
          isAr={isAr}
          onClose={() => {
            setEditorOpen(false);
            setEditingTemplate(null);
          }}
          onSave={handleSaveEditor}
        />
      )}

      {/* Variable Fill Modal */}
      {variableTarget && (
        <PromptVariablesModal
          template={variableTarget}
          isAr={isAr}
          onClose={() => setVariableTarget(null)}
          onInsert={(resolved) => {
            setVariableTarget(null);
            onUsePrompt(resolved);
          }}
        />
      )}
    </div>
  );
};
