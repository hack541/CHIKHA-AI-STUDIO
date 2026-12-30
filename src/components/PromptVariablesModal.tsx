import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Braces, Eye, X } from 'lucide-react';
import { PromptTemplate } from '../types/studio';
import {
  applyTemplateVariables,
  extractTemplateVariables,
} from '../services/promptLibraryService';

interface PromptVariablesModalProps {
  template: PromptTemplate;
  isAr: boolean;
  onClose: () => void;
  onInsert: (resolvedPrompt: string) => void;
}

export const PromptVariablesModal: React.FC<PromptVariablesModalProps> = ({
  template,
  isAr,
  onClose,
  onInsert,
}) => {
  const variables = useMemo(() => extractTemplateVariables(template.content), [template.content]);
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const v of variables) init[v] = '';
    return init;
  });
  const [showPreview, setShowPreview] = useState(true);
  const firstInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const missingVars = variables.filter((v) => !values[v]?.trim());
  const allFilled = missingVars.length === 0;

  const previewText = useMemo(() => {
    const trimmedMap: Record<string, string> = {};
    for (const v of variables) {
      const val = values[v]?.trim();
      if (val) trimmedMap[v] = val;
    }
    return applyTemplateVariables(template.content, trimmedMap);
  }, [template.content, values, variables]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allFilled) return;
    const trimmedMap: Record<string, string> = {};
    for (const v of variables) {
      trimmedMap[v] = values[v].trim();
    }
    onInsert(applyTemplateVariables(template.content, trimmedMap));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[var(--chikha-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--chikha-accent-soft)] border border-[var(--chikha-accent)]/30 flex items-center justify-center shrink-0">
              <Braces className="w-4 h-4 text-[var(--chikha-accent-2)]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--chikha-text-primary)] truncate">
                {template.title}
              </h3>
              <p className="text-[11px] text-[var(--chikha-text-muted)]">
                {isAr
                  ? `املأ المتغيرات (${variables.length}) قبل الإدراج في المحادثة`
                  : `Fill in ${variables.length} variable${variables.length === 1 ? '' : 's'} before inserting`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          <div className="space-y-3">
            {variables.map((varName, idx) => {
              const isMultilineHint = /code|text|notes|error|feature|كود|نص/i.test(varName);
              return (
                <div key={varName} className="space-y-1">
                  <label
                    htmlFor={`prompt_var_${varName}`}
                    className="flex items-center justify-between text-xs font-semibold text-[var(--chikha-text-primary)]"
                  >
                    <span dir="ltr" className="font-mono text-[var(--chikha-accent-2)]">
                      {`{${varName}}`}
                    </span>
                    {!values[varName]?.trim() && (
                      <span className="text-[10px] font-medium text-amber-400">
                        {isAr ? 'مطلوب' : 'Required'}
                      </span>
                    )}
                  </label>
                  <textarea
                    id={`prompt_var_${varName}`}
                    ref={idx === 0 ? firstInputRef : undefined}
                    rows={isMultilineHint ? 3 : 1}
                    value={values[varName] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [varName]: e.target.value }))
                    }
                    dir="auto"
                    placeholder={
                      isAr ? `أدخل قيمة ${varName}...` : `Enter value for ${varName}...`
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] focus:border-[var(--chikha-accent)] focus:outline-none text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] resize-y leading-snug"
                  />
                </div>
              );
            })}
          </div>

          {/* Live Preview */}
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة النص النهائي' : 'Preview final prompt'}</span>
            </button>
            {showPreview && (
              <div
                dir="auto"
                className="p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto"
              >
                {previewText}
              </div>
            )}
          </div>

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
              disabled={!allFilled}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95"
            >
              <span>{isAr ? 'إدراج في المحادثة' : 'Insert into chat'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
