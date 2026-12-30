import React, { useEffect, useMemo, useState } from 'react';
import { Braces, Save, X } from 'lucide-react';
import { LanguageCode, PromptCategory, PromptTemplate } from '../types/studio';
import { PROMPT_CATEGORIES, PROMPT_CATEGORY_META } from '../data/defaultPrompts';
import { extractTemplateVariables } from '../services/promptLibraryService';

interface PromptEditorModalProps {
  initial?: PromptTemplate | null;
  defaultLanguage: LanguageCode;
  isAr: boolean;
  onClose: () => void;
  onSave: (draft: {
    id?: string;
    title: string;
    category: PromptCategory;
    language: LanguageCode;
    content: string;
  }) => void;
}

export const PromptEditorModal: React.FC<PromptEditorModalProps> = ({
  initial,
  defaultLanguage,
  isAr,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState<PromptCategory>(initial?.category || 'coding');
  const [language, setLanguage] = useState<LanguageCode>(initial?.language || defaultLanguage);
  const [content, setContent] = useState(initial?.content || '');

  const detectedVars = useMemo(() => extractTemplateVariables(content), [content]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const canSave = title.trim().length > 0 && content.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      id: initial?.id,
      title: title.trim(),
      category,
      language,
      content: content.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[var(--chikha-border)] flex items-center justify-between gap-2 shrink-0">
          <h3 className="text-sm font-bold text-[var(--chikha-text-primary)]">
            {initial
              ? isAr
                ? 'تعديل القالب'
                : 'Edit Template'
              : isAr
                ? 'قالب جديد'
                : 'New Template'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {/* Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="tpl_title"
              className="text-xs font-semibold text-[var(--chikha-text-primary)] block"
            >
              {isAr ? 'العنوان' : 'Title'}
            </label>
            <input
              id="tpl_title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              dir="auto"
              placeholder={isAr ? 'مثال: شرح مفهوم برمجي' : 'e.g. Explain a coding concept'}
              className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] focus:border-[var(--chikha-accent)] focus:outline-none text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)]"
            />
          </div>

          {/* Category + Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="tpl_category"
                className="text-xs font-semibold text-[var(--chikha-text-primary)] block"
              >
                {isAr ? 'الفئة' : 'Category'}
              </label>
              <select
                id="tpl_category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PromptCategory)}
                className="w-full h-10 px-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] focus:border-[var(--chikha-accent)] focus:outline-none text-sm text-[var(--chikha-text-primary)]"
              >
                {PROMPT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {isAr ? PROMPT_CATEGORY_META[cat].labelAr : PROMPT_CATEGORY_META[cat].labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--chikha-text-primary)] block">
                {isAr ? 'لغة القالب' : 'Template language'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['ar', 'en'] as LanguageCode[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`h-10 rounded-xl text-xs font-semibold border transition-colors ${
                      language === lang
                        ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)]/50 text-[var(--chikha-text-primary)]'
                        : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                    }`}
                  >
                    {lang === 'ar' ? 'العربية' : 'English'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tpl_content"
                className="text-xs font-semibold text-[var(--chikha-text-primary)]"
              >
                {isAr ? 'نص القالب' : 'Prompt content'}
              </label>
              <span className="text-[11px] text-[var(--chikha-text-muted)]">
                {isAr ? 'استخدم {متغير} للقيم الديناميكية' : 'Use {variable} for dynamic inputs'}
              </span>
            </div>
            <textarea
              id="tpl_content"
              rows={7}
              maxLength={12000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              dir="auto"
              placeholder={
                isAr
                  ? 'مثال: اشرح لي {topic} بمستوى {level} مع مثال عملي.'
                  : 'Example: Explain {topic} for a {level} learner with one practical example.'
              }
              className="w-full p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] focus:border-[var(--chikha-accent)] focus:outline-none text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] leading-relaxed resize-y"
            />
          </div>

          {/* Detected Variables */}
          {detectedVars.length > 0 && (
            <div className="p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--chikha-text-secondary)]">
                <Braces className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
                <span>
                  {isAr
                    ? `المتغيرات المكتشفة (${detectedVars.length}):`
                    : `Detected variables (${detectedVars.length}):`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detectedVars.map((v) => (
                  <span
                    key={v}
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md bg-[var(--chikha-accent-soft)] text-[var(--chikha-accent-2)] font-mono text-[11px] border border-[var(--chikha-accent)]/25"
                  >
                    {`{${v}}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--chikha-border)]">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-xs font-semibold text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95"
            >
              <Save className="w-4 h-4" />
              <span>{isAr ? 'حفظ القالب' : 'Save Template'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
