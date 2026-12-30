import React, { useMemo, useState } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { Conversation } from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { HistoryClockIcon, TabChatIcon } from './ChikhaIcons';

interface HistoryListProps {
  conversations: Conversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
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
  onDelete,
  onClearAll,
  t,
  onClose,
}) => {
  const [query, setQuery] = useState('');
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

  return (
    <div className="flex flex-col h-full bg-[#100D18]">
      <div className="flex items-center justify-between gap-2 px-3 pt-3.5 pb-2 border-b border-[#1E152F]">
        <button
          type="button"
          onClick={() => {
            onCreateNew();
            onClose?.();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B1CF5] to-[#EC20A5] text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all min-h-[40px] shadow-md shadow-[#EC20A5]/20 whitespace-nowrap"
        >
          <span className="text-base font-light leading-none">+</span>
          <span>{t.chat.newChat}</span>
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-[#271E3C] text-[#A9A0B8] hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="px-3 py-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#706585] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.chat.searchHistory}
            className="w-full ps-8 pe-3 py-2 rounded-xl bg-[#171222] border border-[#271E3C] text-xs text-white placeholder:text-[#6A607C] focus:outline-none focus:border-[#EC20A5] min-h-[38px]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-[#706585] flex flex-col items-center gap-2">
            <HistoryClockIcon className="w-6 h-6 text-[#4A3D63]" />
            <span>{t.chat.noHistory}</span>
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = conv.id === activeId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                  isActive
                    ? 'bg-[#1E1533] border border-[#EC20A5]/50 text-white'
                    : 'hover:bg-[#171222] text-[#A9A0B8] border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(conv.id);
                    onClose?.();
                  }}
                  className="flex-1 flex items-center gap-2.5 text-start min-w-0 min-h-[36px]"
                >
                  <TabChatIcon
                    active={isActive}
                    className="w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{conv.title}</div>
                    <div className="text-[10px] text-[#706585] tabular-nums truncate mt-0.5">
                      {conv.messages.length} msgs · {new Date(conv.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(conv.id)}
                  aria-label={`Delete ${conv.title}`}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-[#706585] hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {conversations.length > 0 && (
        <div className="p-3 border-t border-[#1E152F]">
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
                {t.chat.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClearAll(false)}
                className="py-2 px-3 rounded-xl border border-[#271E3C] text-xs font-medium text-[#A9A0B8] min-h-[38px]"
              >
                {t.chat.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingClearAll(true)}
              className="w-full py-2 px-3 rounded-xl border border-[#271E3C] text-xs font-medium text-[#A9A0B8] hover:text-rose-400 hover:border-rose-500/30 transition-colors min-h-[38px]"
            >
              {t.chat.clearAllHistory}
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
        className="fixed inset-0 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
        onClick={props.onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-[84%] max-w-[320px] h-full pt-safe pb-safe bg-[#100D18] border-e border-[#1E152F] shadow-2xl animate-in slide-in-from-left duration-200">
        <HistoryList {...props} />
      </aside>
    </div>
  );
};
