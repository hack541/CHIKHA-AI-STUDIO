import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Conversation } from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import {
  exportAllConversationsAsJson,
  exportConversationAsJson,
  exportConversationAsMarkdown,
} from '../services/storageService';

interface HistoryListProps {
  conversations: Conversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
  onRename: (id: string, nextTitle: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  t: TranslationBundle;
  onClose?: () => void;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  conversations,
  activeId,
  onSelect,
  onCreateNew,
  onRename,
  onDelete,
  onClearAll,
  t,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [exportMenuId, setExportMenuId] = useState<string | null>(null);
  const [confirmingClearAll, setConfirmingClearAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, query]);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
    setExportMenuId(null);
  };

  const commitRename = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle('');
  };

  return (
    <div className="flex flex-col h-full bg-[var(--chikha-bg-secondary)] text-[var(--chikha-text-primary)]">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-2 px-3 pt-3.5 pb-2.5 border-b border-[var(--chikha-border)] shrink-0">
        <button
          type="button"
          onClick={() => {
            onCreateNew();
            onClose?.();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all min-h-[40px] shadow-sm whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.history.newChat}</span>
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.chat.cancel}
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Search */}
      <div className="px-3 py-2.5 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--chikha-text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.history.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[var(--chikha-accent)] min-h-[38px]"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1.5 min-h-0">
        {conversations.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs text-[var(--chikha-text-muted)]">
            {t.history.empty}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs text-[var(--chikha-text-muted)]">
            {t.history.noResults}
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = conv.id === activeId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                className={`relative rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)]/50'
                    : 'bg-transparent border-transparent hover:bg-[var(--chikha-bg-elevated)]/70'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5 p-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') {
                          setEditingId(null);
                          setEditTitle('');
                        }
                      }}
                      autoFocus
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[var(--chikha-bg-main)] border border-[var(--chikha-accent)] text-xs text-[var(--chikha-text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={commitRename}
                      aria-label={t.history.saveName}
                      className="w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--chikha-accent)] text-white shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditTitle('');
                      }}
                      aria-label={t.history.cancel}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(conv.id);
                        onClose?.();
                      }}
                      className="flex-1 flex items-center gap-2.5 text-start min-w-0 min-h-[36px]"
                    >
                      <MessageSquare
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-[var(--chikha-accent-2)]'
                            : 'text-[var(--chikha-text-muted)]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-[var(--chikha-text-primary)] truncate">
                          {conv.title}
                        </div>
                        <div className="text-[10px] text-[var(--chikha-text-muted)] tabular-nums truncate mt-0.5">
                          {t.history.messagesCount(conv.messages.length)} ·{' '}
                          {new Date(conv.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startRename(conv)}
                        title={t.history.rename}
                        aria-label={t.history.rename}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setExportMenuId((cur) => (cur === conv.id ? null : conv.id))
                          }
                          title={t.history.exportChat}
                          aria-label={t.history.exportChat}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {exportMenuId === conv.id && (
                          <>
                            <div
                              className="fixed inset-0 z-30"
                              onClick={() => setExportMenuId(null)}
                              aria-hidden="true"
                            />
                            <div className="absolute end-0 top-8 z-40 w-32 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] shadow-xl p-1 space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  exportConversationAsMarkdown(conv);
                                  setExportMenuId(null);
                                }}
                                className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)]"
                              >
                                {t.history.exportMd}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  exportConversationAsJson(conv);
                                  setExportMenuId(null);
                                }}
                                className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)]"
                              >
                                {t.history.exportJson}
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onDelete(conv.id)}
                        title={t.history.delete}
                        aria-label={t.history.delete}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--chikha-text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer Actions: Export All & Clear All */}
      {conversations.length > 0 && (
        <div className="p-3 border-t border-[var(--chikha-border)] space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => exportAllConversationsAsJson(conversations)}
            className="w-full py-2 px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:border-[var(--chikha-accent)]/50 transition-colors min-h-[38px] inline-flex items-center justify-center gap-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.history.exportAll}</span>
          </button>

          {confirmingClearAll ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmingClearAll(false);
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 text-white text-xs font-semibold min-h-[38px]"
              >
                {t.history.confirmClearAll}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClearAll(false)}
                className="py-2 px-3 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-secondary)] min-h-[38px]"
              >
                {t.history.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingClearAll(true)}
              className="w-full py-2 px-3 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-muted)] hover:text-rose-400 hover:border-rose-500/30 transition-colors min-h-[38px]"
            >
              {t.history.clearAll}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface HistoryDrawerProps extends HistoryListProps {
  open: boolean;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({ open, ...props }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 md:hidden flex">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={props.onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-[86%] max-w-[330px] h-full pt-safe pb-safe bg-[var(--chikha-bg-secondary)] border-e border-[var(--chikha-border)] shadow-2xl">
        <HistoryList {...props} />
      </aside>
    </div>
  );
};
