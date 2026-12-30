import React, { useState } from 'react';
import { Brain, FileText, Plus, Trash2 } from 'lucide-react';
import { LanguageCode, SharedProjectMemory } from '../types/studio';
import { createId } from '../services/storageService';

interface SharedMemorySectionProps {
  memory: SharedProjectMemory;
  language: LanguageCode;
  onUpdateMemory: (next: SharedProjectMemory) => void;
}

export const SharedMemorySection: React.FC<SharedMemorySectionProps> = ({
  memory,
  language,
  onUpdateMemory,
}) => {
  const isAr = language === 'ar';
  const [newFileName, setNewFileName] = useState('');
  const [newFileContent, setNewFileContent] = useState('');

  const addFile = () => {
    const name = newFileName.trim();
    const content = newFileContent.trim();
    if (!name || !content) return;
    onUpdateMemory({
      ...memory,
      files: [
        {
          id: createId('pfile'),
          name,
          content,
          updatedAt: Date.now(),
        },
        ...memory.files,
      ],
      updatedAt: Date.now(),
    });
    setNewFileName('');
    setNewFileContent('');
  };

  const removeFile = (id: string) => {
    onUpdateMemory({
      ...memory,
      files: memory.files.filter((f) => f.id !== id),
      updatedAt: Date.now(),
    });
  };

  return (
    <section className="rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4 sm:p-5 space-y-4">
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--chikha-text-primary)]">
          <Brain className="w-4 h-4 text-[var(--chikha-accent)]" />
          <span>{isAr ? 'الذاكرة المشتركة للمشروع' : 'Shared Project Memory'}</span>
        </div>
        <p className="text-xs text-[var(--chikha-text-secondary)] mt-1 leading-relaxed">
          {isAr
            ? 'يملك التطبيق كل الحالة ويرسل هذا الملخص مع كل طلب، باش أي موديل يكمّل شغل الموديل اللي قبلو.'
            : 'The app owns all state and sends this brief with every request so any cooperating model knows what the previous one did.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
            {isAr ? 'المهمة الحالية' : 'Current Task'}
          </label>
          <textarea
            rows={2}
            value={memory.currentTask}
            onChange={(e) =>
              onUpdateMemory({ ...memory, currentTask: e.target.value, updatedAt: Date.now() })
            }
            placeholder={isAr ? 'مثال: بناء متجر إلكتروني بسيط...' : 'e.g. Build a simple mobile shop...'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
            {isAr ? 'القرارات المتخذة' : 'Decisions'}
          </label>
          <textarea
            rows={2}
            value={memory.decisions}
            onChange={(e) =>
              onUpdateMemory({ ...memory, decisions: e.target.value, updatedAt: Date.now() })
            }
            placeholder={isAr ? 'مثال: واجهة عربية RTL + React...' : 'e.g. Arabic RTL + React + Tailwind...'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
          {isAr ? 'التقدّم (يُحدَّث تلقائياً بعد كل رد)' : 'Progress (auto-updated after each turn)'}
        </label>
        <textarea
          rows={3}
          value={memory.progress}
          onChange={(e) =>
            onUpdateMemory({ ...memory, progress: e.target.value, updatedAt: Date.now() })
          }
          className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)] font-mono"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium text-[var(--chikha-text-secondary)]">
          {isAr ? 'ملخص المحادثة' : 'Rolling Summary'}
        </label>
        <textarea
          rows={2}
          value={memory.rollingSummary}
          onChange={(e) =>
            onUpdateMemory({ ...memory, rollingSummary: e.target.value, updatedAt: Date.now() })
          }
          className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
        />
      </div>

      {/* Project Context Files */}
      <div className="pt-2 border-t border-[var(--chikha-border)] space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--chikha-text-primary)]">
          <FileText className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
          <span>{isAr ? `ملفات المشروع (${memory.files.length})` : `Project Files (${memory.files.length})`}</span>
        </div>

        <div className="space-y-2">
          <input
            type="text"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            placeholder={isAr ? 'اسم الملف (مثال: brief.md أو app.ts)' : 'Filename (e.g. brief.md or app.ts)'}
            className="w-full h-9 px-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)]"
          />
          <textarea
            rows={2}
            value={newFileContent}
            onChange={(e) => setNewFileContent(e.target.value)}
            placeholder={isAr ? 'محتوى الملف الذي سيُشارك عند الحاجة...' : 'File content shared with the relevant requests...'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)]"
          />
          <button
            type="button"
            onClick={addFile}
            disabled={!newFileName.trim() || !newFileContent.trim()}
            className="px-3 py-1.5 rounded-xl bg-[var(--chikha-accent-soft)] border border-[var(--chikha-accent)]/50 text-xs font-semibold text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5 disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة ملف للذاكرة' : 'Add file to memory'}</span>
          </button>
        </div>

        {memory.files.length > 0 && (
          <div className="space-y-1.5">
            {memory.files.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-[var(--chikha-text-primary)] truncate">
                    {f.name}
                  </div>
                  <div className="text-[10px] text-[var(--chikha-text-muted)] truncate">
                    {f.content.length} chars
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(f.id)}
                  aria-label={f.name}
                  className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
