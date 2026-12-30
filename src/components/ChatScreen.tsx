import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Clock,
  Copy,
  KeyRound,
  Pencil,
  RefreshCw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  AllUnavailableState,
  ApiErrorInfo,
  ChatMessage,
  Conversation,
  StudioSettings,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatScreenProps {
  conversation: Conversation;
  draftInput: string;
  onDraftInputChange: (val: string) => void;
  isGenerating: boolean;
  errorInfo: ApiErrorInfo | null;
  allUnavailable: AllUnavailableState | null;
  settings: StudioSettings;
  hasConfiguredApi: boolean;
  t: TranslationBundle;
  onSend: (text: string) => void;
  onStop: () => void;
  onRegenerate: (assistantMessageId?: string) => void;
  onEditMessage: (messageId: string, nextContent: string) => void;
  onDismissError: () => void;
  onCancelAutoRetry: () => void;
  onOpenSettings: () => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  conversation,
  draftInput,
  onDraftInputChange,
  isGenerating,
  errorInfo,
  allUnavailable,
  settings,
  hasConfiguredApi,
  t,
  onSend,
  onStop,
  onRegenerate,
  onEditMessage,
  onDismissError,
  onCancelAutoRetry,
  onOpenSettings,
}) => {
  const [nowTick, setNowTick] = useState(Date.now());
  const isAr = settings.language === 'ar';

  useEffect(() => {
    if (!allUnavailable) return;
    setNowTick(Date.now());
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [allUnavailable]);

  const retrySecondsLeft = allUnavailable
    ? Math.max(0, Math.ceil((allUnavailable.earliestRetryAt - nowTick) / 1000))
    : 0;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation.messages.length, isGenerating]);

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = msg.content;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedId(msg.id);
        setTimeout(() => setCopiedId(null), 1800);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    const trimmed = draftInput.trim();
    if (!trimmed) return;

    if (!hasConfiguredApi) {
      onOpenSettings();
      return;
    }

    onSend(trimmed);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (settings.enterToSend && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onDraftInputChange(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const startEditing = (msg: ChatMessage) => {
    setEditingMsgId(msg.id);
    setEditDraft(msg.content);
  };

  const saveEdit = () => {
    if (!editingMsgId) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onEditMessage(editingMsgId, trimmed);
    setEditingMsgId(null);
    setEditDraft('');
  };

  const cancelEdit = () => {
    setEditingMsgId(null);
    setEditDraft('');
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--chikha-bg-main)] text-[var(--chikha-text-primary)]">
      {/* Scrollable Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 pt-4 pb-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Empty / Welcome State */}
          {conversation.messages.length === 0 && (
            <div className="py-6 sm:py-10 space-y-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden p-0.5 bg-gradient-to-br from-[#7C3AED] to-[#EC4899] shadow-lg">
                  <img
                    src="/assets/chikha/chikha_emblem_neon.jpg"
                    alt="CHIKHA AI"
                    className="w-full h-full object-cover rounded-[14px]"
                  />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--chikha-text-primary)]">
                    {t.chat.emptyTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--chikha-text-secondary)] leading-relaxed">
                    {t.chat.emptySubtitle}
                  </p>
                </div>
              </div>

              {/* Quick Starters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {t.chat.quickPrompts.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      if (!hasConfiguredApi) {
                        onOpenSettings();
                        return;
                      }
                      onSend(item.prompt);
                    }}
                    className="p-3.5 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/60 text-start transition-all space-y-1 shadow-sm"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--chikha-text-primary)]">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--chikha-accent-2)] shrink-0" />
                      <span>{item.title}</span>
                    </div>
                    <p className="text-[11px] text-[var(--chikha-text-muted)] line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conversation Messages */}
          {conversation.messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLastAssistant = !isUser && idx === conversation.messages.length - 1;
            const isEditing = editingMsgId === msg.id;

            if (isUser) {
              return (
                <div key={msg.id} className="flex flex-col items-end space-y-1">
                  {isEditing ? (
                    <div className="w-full max-w-[92%] sm:max-w-[82%] rounded-2xl p-3 bg-[var(--chikha-bg-card)] border-2 border-[var(--chikha-accent)] space-y-2.5 shadow-lg">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEdit();
                          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveEdit();
                        }}
                        autoFocus
                        dir="auto"
                        className="w-full resize-y bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] rounded-xl px-3 py-2 text-sm text-[var(--chikha-text-primary)] focus:outline-none focus:border-[var(--chikha-accent)]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
                        >
                          {t.chat.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          disabled={!editDraft.trim() || isGenerating}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold disabled:opacity-45"
                        >
                          {t.chat.saveAndSend}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        dir="auto"
                        style={{ background: 'var(--chikha-user-bubble)' }}
                        className="max-w-[90%] sm:max-w-[80%] rounded-2xl rounded-ee-sm px-4 py-2.5 text-white text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm"
                      >
                        {msg.content}
                      </div>
                      <div className="flex items-center gap-2 px-1 text-[11px] text-[var(--chikha-text-muted)]">
                        {settings.showTimestamps && (
                          <span className="tabular-nums">
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                        {msg.editedAt && (
                          <span className="text-[10px]">({t.chat.edited})</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          title={t.chat.copy}
                          aria-label={t.chat.copy}
                          className="p-1 rounded hover:text-[var(--chikha-text-primary)] transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(msg)}
                          disabled={isGenerating}
                          title={t.chat.edit}
                          aria-label={t.chat.edit}
                          className="p-1 rounded hover:text-[var(--chikha-accent)] transition-colors disabled:opacity-40"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            }

            // Assistant Message
            return (
              <div key={msg.id} className="flex flex-col items-start space-y-1">
                <div
                  className={`w-full max-w-[96%] sm:max-w-[88%] rounded-2xl rounded-es-sm p-4 border transition-all shadow-sm ${
                    msg.isError
                      ? 'bg-[var(--chikha-danger-bg)] border-[var(--chikha-danger-border)] text-[var(--chikha-danger-text)]'
                      : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] text-[var(--chikha-text-primary)]'
                  }`}
                >
                  {/* Sender Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src="/assets/chikha/chikha_emblem_neon.jpg"
                        alt="CHIKHA AI"
                        className="w-6 h-6 rounded-lg object-cover shrink-0 border border-[var(--chikha-border)]"
                      />
                      <span className="text-xs font-bold text-[var(--chikha-text-primary)]">
                        CHIKHA AI
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  {msg.isError ? (
                    <div className="space-y-2 text-xs sm:text-sm">
                      <div className="flex items-start gap-2 font-medium">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{msg.content}</span>
                      </div>
                      {msg.rawError && (
                        <div className="space-y-1">
                          <div className="text-[10px] opacity-80">{t.chat.realErrorLabel}</div>
                          <div
                            dir="ltr"
                            className="text-[11px] font-mono bg-black/20 rounded-lg px-2.5 py-2 break-all text-start"
                          >
                            {msg.rawError}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : msg.content ? (
                    <MarkdownRenderer
                      content={msg.content}
                      copyLabel={t.chat.copy}
                      copiedLabel={t.chat.copied}
                    />
                  ) : (
                    <div className="flex items-center gap-2.5 py-1.5 text-xs text-[var(--chikha-text-secondary)]">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce" />
                        <span className="w-2 h-2 rounded-full bg-[#EC4899] animate-bounce [animation-delay:0.15s]" />
                        <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:0.3s]" />
                      </div>
                      <span>{t.chat.thinking}</span>
                    </div>
                  )}

                  {/* Footer Actions */}
                  {!(isGenerating && isLastAssistant) && (msg.content || msg.isError) && (
                    <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-[var(--chikha-border)]">
                      <span className="text-[11px] text-[var(--chikha-text-muted)] tabular-nums">
                        {settings.showTimestamps
                          ? new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>

                      <div className="flex items-center gap-1">
                        {msg.content && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{t.chat.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{t.chat.copy}</span>
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onRegenerate(msg.id)}
                          disabled={isGenerating}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-accent-2)] hover:bg-[var(--chikha-bg-elevated)] transition-colors disabled:opacity-40"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{msg.isError ? t.chat.retry : t.chat.regenerate}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Dismissible Global Error Banner (with real API error) */}
      {errorInfo && (
        <div className="mx-3 sm:mx-6 mb-2 p-3 rounded-xl bg-[var(--chikha-danger-bg)] border border-[var(--chikha-danger-border)] text-xs text-[var(--chikha-danger-text)] shrink-0">
          <div className="max-w-3xl mx-auto space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-medium">
                  {settings.language === 'ar' ? errorInfo.messageAr : errorInfo.messageEn}
                </span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label={t.chat.cancel}
                className="p-1 rounded-lg hover:bg-black/15 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {errorInfo.rawError && (
              <div
                dir="ltr"
                className="text-[11px] font-mono bg-black/20 rounded-lg px-2.5 py-1.5 break-all text-start"
              >
                {errorInfo.rawError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-3 sm:px-6 pb-3 pt-2 bg-[var(--chikha-bg-main)] border-t border-[var(--chikha-border)] shrink-0"
      >
        <div className="max-w-3xl mx-auto space-y-2">
          {/* Calm All-APIs-Unavailable Auto-Retry Notice */}
          {allUnavailable && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-[var(--chikha-text-primary)]">
                    {isAr
                      ? 'الخدمة مشغولة مؤقتاً — رسالتك محفوظة'
                      : 'Temporarily busy — your message is saved'}
                  </div>
                  <div className="text-[11px] text-[var(--chikha-text-secondary)]">
                    {isAr
                      ? `سأعيد المحاولة تلقائياً بعد ${retrySecondsLeft} ثانية.`
                      : `Retrying automatically in ${retrySecondsLeft}s.`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancelAutoRetry}
                className="px-3 py-1.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] font-medium text-xs shrink-0"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}

          {/* Missing API Banner */}
          {!hasConfiguredApi && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-accent)]/45 text-xs">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <KeyRound className="w-4 h-4 text-[var(--chikha-accent-2)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--chikha-text-primary)]">
                    {t.chat.missingKeyTitle}
                  </div>
                  <div className="text-[11px] text-[var(--chikha-text-secondary)]">
                    {isAr
                      ? 'أضف مفتاح API واحداً أو أكثر في الإعدادات للبدء.'
                      : 'Add one or more API keys in Settings to get started.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white font-semibold text-xs shrink-0"
              >
                {t.chat.addKeyCta}
              </button>
            </div>
          )}

          {/* Input Bar */}
          <div className="flex items-end gap-2 p-2 ps-3 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] focus-within:border-[var(--chikha-accent)] transition-colors shadow-sm">
            <textarea
              ref={textareaRef}
              rows={1}
              value={draftInput}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder={t.chat.placeholder}
              dir="auto"
              className="flex-1 min-w-0 bg-transparent resize-none py-2 text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none max-h-[140px] leading-snug"
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                title={t.chat.stop}
                aria-label={t.chat.stop}
                className="w-10 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draftInput.trim()}
                title={t.chat.send}
                aria-label={t.chat.send}
                className="w-10 h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 active:scale-[0.97] transition-all"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
