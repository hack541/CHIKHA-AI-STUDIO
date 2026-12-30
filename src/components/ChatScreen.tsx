import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FileCode2,
  FileText,
  KeyRound,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  ChatMessage,
  Conversation,
  StudioSettings,
  UserApiKeys,
  getProviderForModel,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { formatBytes, readFileAsAttachment } from '../services/storageService';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  ChikhaEmblemIcon,
  CodeBracketsIcon,
  ComposerGalleryIcon,
  ComposerMicIcon,
  ComposerPaperclipIcon,
  ComposerSendIcon,
  CopyDocIcon,
  CubeAppIcon,
  DoubleCheckIcon,
  GlobeWebsiteIcon,
  LightbulbExplainIcon,
  MoreHorizontalIcon,
  PaletteUiIcon,
  RefreshRotateIcon,
  UserAvatarIcon,
  WrenchFixIcon,
} from './ChikhaIcons';

interface ChatScreenProps {
  conversation: Conversation;
  pendingAttachments: AttachmentItem[];
  onSetPendingAttachments: React.Dispatch<React.SetStateAction<AttachmentItem[]>>;
  draftInput: string;
  onDraftInputChange: (val: string) => void;
  isGenerating: boolean;
  errorMsg: string | null;
  settings: StudioSettings;
  userApiKeys: UserApiKeys;
  t: TranslationBundle;
  onSend: (text: string, attachments: AttachmentItem[]) => void;
  onStop: () => void;
  onRegenerate: (assistantMessageId?: string) => void;
  onOpenInCode: (code: string, language: string) => void;
  onOpenInPreview: (code: string, language: string) => void;
  onDismissError: () => void;
  onOpenSettings: () => void;
}

const WELCOME_ACTIONS = [
  {
    id: 'website',
    title: 'Build a Website',
    subtitle: 'Generate modern responsive landing pages with Tailwind CSS',
    icon: GlobeWebsiteIcon,
    prompt: 'Build a modern, responsive single-file landing page in HTML + Tailwind CSS with dark theme, purple accents, and interactive CTA buttons.',
  },
  {
    id: 'app',
    title: 'Create an App',
    subtitle: 'Design interactive mobile-first prototypes with live preview',
    icon: CubeAppIcon,
    prompt: 'Design a mobile-first workout tracking app card with daily stats, interactive progress bars, and start session button in single-file HTML/CSS/JS.',
  },
  {
    id: 'code',
    title: 'Generate Code',
    subtitle: 'Type-safe TypeScript utilities, API endpoints & logic',
    icon: CodeBracketsIcon,
    prompt: 'Write a clean TypeScript utility for batching requests with rate-limiting, exponential backoff retry, and full error types.',
  },
  {
    id: 'ui',
    title: 'Design a UI',
    subtitle: 'Futuristic dashboards, neon glass components & micro-interactions',
    icon: PaletteUiIcon,
    prompt: 'Create a futuristic AI studio dashboard component in HTML/CSS with dark obsidian cards, neon magenta borders, and glowing metric charts.',
  },
  {
    id: 'explain',
    title: 'Explain Code',
    subtitle: 'Break down complex algorithms and architecture concepts',
    icon: LightbulbExplainIcon,
    prompt: 'Explain how server-sent events (SSE) streaming works end-to-end between Express and React, and how to maintain persistent connections.',
  },
  {
    id: 'fix',
    title: 'Fix a Project',
    subtitle: 'Debug errors, optimize mobile responsiveness & layouts',
    icon: WrenchFixIcon,
    prompt: 'Help me debug and optimize this application for Android mobile viewports, zero horizontal overflow, and resilient network error handling.',
  },
];

export const ChatScreen: React.FC<ChatScreenProps> = ({
  conversation,
  pendingAttachments,
  onSetPendingAttachments,
  draftInput,
  onDraftInputChange,
  isGenerating,
  errorMsg,
  settings,
  userApiKeys,
  t,
  onSend,
  onStop,
  onRegenerate,
  onOpenInCode,
  onOpenInPreview,
  onDismissError,
  onOpenSettings,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [activeMenuMsgId, setActiveMenuMsgId] = useState<string | null>(null);
  const [showMissingKeyModal, setShowMissingKeyModal] = useState(false);

  const activeProvider = getProviderForModel(settings.model);
  const hasActiveKey = Boolean(userApiKeys[activeProvider]?.trim());

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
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
      // Ignore clipboard failure
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setAttachError(null);
    const loaded: AttachmentItem[] = [];
    try {
      for (const file of Array.from(fileList)) {
        if (file.size > 15 * 1024 * 1024) {
          setAttachError(`${file.name} exceeds 15 MB limit.`);
          continue;
        }
        const att = await readFileAsAttachment(file);
        loaded.push(att);
      }
      if (loaded.length > 0) {
        onSetPendingAttachments((prev) => [...prev, ...loaded]);
      }
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Failed to attach file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setAttachError('Speech recognition is not supported in this browser.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang =
        settings.language === 'ar' ? 'ar-SA' : settings.language === 'fr' ? 'fr-FR' : 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          onDraftInputChange(draftInput ? `${draftInput} ${transcript}` : transcript);
        }
        setIsListening(false);
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    if (!draftInput.trim() && pendingAttachments.length === 0) return;

    if (!hasActiveKey) {
      setShowMissingKeyModal(true);
      return;
    }

    onSend(draftInput, pendingAttachments);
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
    el.style.height = `${Math.min(el.scrollHeight, 130)}px`;
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#08060D] text-[#F5F2FB]">
      {/* Scrollable Messages / Welcome Screen Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 pt-3 pb-4 space-y-4">
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Welcome Screen Card matching reference design */}
          <div className="space-y-4 animate-in fade-in duration-300">
            {/* Optional Top Animated Brand Centerpiece when no messages */}
            {conversation.messages.length === 0 && (
              <div className="flex flex-col items-center text-center pt-3 pb-1 space-y-3">
                <div className="relative group cursor-pointer">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden p-1 bg-gradient-to-br from-[#8B1CF5] via-[#A020F0] to-[#F02DAB] animate-neon-pulse shadow-2xl shadow-[#F02DAB]/30 flex items-center justify-center">
                    <img
                      src="/assets/chikha/chikha_emblem_neon.jpg"
                      alt="CHIKHA AI 2027"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-[22px]"
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                    />
                    <ChikhaEmblemIcon size={70} className="hidden only:flex" />
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#181128] border border-[#A020F0]/40 shadow-sm shadow-[#A020F0]/20">
                  <span className="w-2 h-2 rounded-full bg-[#F02DAB] animate-ping" />
                  <span className="text-[11px] font-semibold text-white tracking-wider uppercase font-mono">
                    CHIKHA AI STUDIO 2027
                  </span>
                </div>
              </div>
            )}

            {/* Assistant Welcome Card — Exact match to reference screenshot */}
            <div className="w-full rounded-2xl p-4 sm:p-5 bg-[#130E1F]/90 backdrop-blur-md border border-[#271E3C] shadow-xl text-white space-y-3.5">
              {/* Header row: Avatar + CHIKHA AI + Assistant badge */}
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 border border-[#362550] bg-[#1A102E] flex items-center justify-center p-0.5">
                  <img
                    src="/assets/chikha/chikha_emblem_neon.jpg"
                    alt="CHIKHA AI"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-md"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                  />
                  <ChikhaEmblemIcon size={24} className="hidden only:flex" />
                </div>
                <span className="text-xs font-bold text-[#F02DAB] tracking-wide">
                  CHIKHA AI
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#201538] text-[#B8A4D8]">
                  Assistant
                </span>
              </div>

              {/* Title & Subtitle */}
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-display font-bold text-white tracking-tight">
                  Welcome to{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B545FF] to-[#F02DAB]">
                    CHIKHA AI
                  </span>
                </h2>
                <p className="text-xs text-[#A9A0B8]">
                  Your intelligent creative studio.
                </p>
              </div>

              {/* 6 Interactive Suggestion Pill Cards in 3-column / 2-column layout */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5 pt-1">
                {WELCOME_ACTIONS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSend(item.prompt, [])}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#181128] border border-[#2E1E4A] hover:border-[#F02DAB]/70 hover:bg-[#22163B] active:scale-[0.97] transition-all group shadow-sm text-start"
                    >
                      <Icon className="w-4 h-4 text-[#F02DAB] shrink-0 group-hover:scale-110 transition-transform" />
                      <span className="text-xs font-medium text-white group-hover:text-[#F02DAB] transition-colors truncate">
                        {item.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Timestamp on bottom left */}
              <div className="text-[11px] text-[#706585] tabular-nums pt-1 border-t border-[#1F1630]">
                {new Date(conversation.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>

          {/* Messages Feed */}
          {conversation.messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLastAssistant = !isUser && idx === conversation.messages.length - 1;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end space-y-1 animate-in fade-in duration-200">
                    <div className="flex items-end gap-2 max-w-[90%] sm:max-w-[82%]">
                      <div className="rounded-2xl rounded-br-sm px-4 py-3 bg-gradient-to-r from-[#7B1FA2] to-[#E91E63] text-white text-[14px] leading-relaxed shadow-lg shadow-[#E91E63]/20 break-words">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-2">
                            {msg.attachments.map((att) =>
                              att.kind === 'image' && att.previewUrl ? (
                                <div
                                  key={att.id}
                                  className="rounded-xl overflow-hidden border border-white/20 bg-black/40 max-w-[160px]"
                                >
                                  <img
                                    src={att.previewUrl}
                                    alt={att.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-24 object-cover"
                                  />
                                  <div className="px-2 py-1 text-[10px] text-white/90 truncate">
                                    {att.name}
                                  </div>
                                </div>
                              ) : (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/30 border border-white/20 text-xs text-white"
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate max-w-[120px]">{att.name}</span>
                                </div>
                              ),
                            )}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      </div>

                      <UserAvatarIcon size={32} className="mb-0.5" />
                    </div>

                    {/* Timestamp & Magenta Double Checkmarks */}
                    <div className="flex items-center gap-1.5 pe-1 text-[10px] text-[#A9A0B8]">
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <DoubleCheckIcon className="w-3.5 h-3.5 text-[#F02DAB]" />
                    </div>
                  </div>
                );
              }

              // Assistant Response Card
              return (
                <div key={msg.id} className="flex flex-col items-start space-y-1 animate-in fade-in duration-200">
                  <div
                    className={`w-full max-w-[94%] sm:max-w-[88%] rounded-2xl p-4 sm:p-5 border transition-all ${
                      msg.isError
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                        : 'bg-[#130E1F]/90 backdrop-blur-md border-[#271E3C] text-white shadow-xl shadow-[#08060D]/50'
                    }`}
                  >
                    {/* Top: Avatar + CHIKHA AI */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 border border-[#362550] bg-[#1A102E] flex items-center justify-center p-0.5">
                        <img
                          src="/assets/chikha/chikha_emblem_neon.jpg"
                          alt="CHIKHA AI"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-md"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                        <ChikhaEmblemIcon size={24} className="hidden only:flex" />
                      </div>
                      <span className="text-xs font-bold text-[#F02DAB] tracking-wide">
                        CHIKHA AI
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#201538] text-[#B8A4D8]">
                        Assistant
                      </span>
                    </div>

                    {/* Body */}
                    {msg.content ? (
                      <MarkdownRenderer
                        content={msg.content}
                        onOpenInCode={onOpenInCode}
                        onOpenInPreview={onOpenInPreview}
                        copyLabel={t.chat.copy}
                        copiedLabel={t.chat.copied}
                        openCodeLabel={t.chat.openCode}
                        previewLabel={t.chat.openPreview}
                      />
                    ) : (
                      <div className="flex items-center gap-2.5 text-sm text-[#A9A0B8] py-2">
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-[#F02DAB] animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-[#A020F0] animate-bounce [animation-delay:0.2s]" />
                          <span className="w-2 h-2 rounded-full bg-[#F02DAB] animate-bounce [animation-delay:0.4s]" />
                        </div>
                        <span className="text-xs font-medium text-[#A9A0B8]">
                          CHIKHA AI is generating response...
                        </span>
                      </div>
                    )}

                    {/* Footer actions matching UI reference */}
                    <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#231A36]">
                      <span className="text-[11px] text-[#706585] tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>

                      {msg.content && !(isGenerating && isLastAssistant) && (
                        <div className="flex items-center gap-2 text-[#A9A0B8] relative">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            title={t.chat.copy}
                            aria-label={t.chat.copy}
                            className="p-1 rounded hover:text-white transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <CopyDocIcon className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRegenerate(msg.id)}
                            title={t.chat.regenerate}
                            aria-label={t.chat.regenerate}
                            className="p-1 rounded hover:text-[#F02DAB] transition-colors"
                          >
                            <RefreshRotateIcon className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-[#36274E]">|</span>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveMenuMsgId((cur) => (cur === msg.id ? null : msg.id))
                              }
                              title="More options"
                              aria-label="More options"
                              className="p-1 rounded hover:text-white transition-colors"
                            >
                              <MoreHorizontalIcon className="w-3.5 h-3.5" />
                            </button>

                            {activeMenuMsgId === msg.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-30"
                                  onClick={() => setActiveMenuMsgId(null)}
                                  aria-hidden="true"
                                />
                                <div className="absolute right-0 bottom-7 z-40 w-36 rounded-xl bg-[#1A122B] border border-[#2E2048] p-1.5 shadow-xl space-y-1 text-xs text-white">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleCopyMessage(msg);
                                      setActiveMenuMsgId(null);
                                    }}
                                    className="w-full text-start px-2 py-1.5 rounded-lg hover:bg-white/10"
                                  >
                                    {t.chat.copy}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onRegenerate(msg.id);
                                      setActiveMenuMsgId(null);
                                    }}
                                    className="w-full text-start px-2 py-1.5 rounded-lg hover:bg-white/10 text-[#F02DAB]"
                                  >
                                    {t.chat.regenerate}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Error Banner */}
      {(errorMsg || attachError) && (
        <div className="mx-3 sm:mx-6 mb-2 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="truncate">{errorMsg || attachError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {errorMsg && (
              <button
                type="button"
                onClick={() => onRegenerate()}
                className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 font-medium text-xs"
              >
                {t.chat.retry}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onDismissError();
                setAttachError(null);
              }}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Bottom Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-3 sm:px-6 pb-3 pt-2 bg-[#08060D] shrink-0"
      >
        <div className="max-w-2xl mx-auto space-y-2">
          {/* Pending Attachments */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 ps-2 pe-1.5 py-1 rounded-xl bg-[#171126] border border-[#2A1D42] text-xs text-white"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded object-cover"
                    />
                  ) : (
                    <FileCode2 className="w-3.5 h-3.5 text-[#F02DAB]" />
                  )}
                  <span className="max-w-[120px] truncate">{att.name}</span>
                  <span className="text-[10px] text-[#706585]">{formatBytes(att.size)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onSetPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                    }
                    aria-label={`Remove ${att.name}`}
                    className="p-1 rounded hover:bg-white/10 text-[#A9A0B8] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Friendly API Key Required Banner */}
          {!hasActiveKey && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-gradient-to-r from-[#8B1CF5]/20 via-[#180E2B] to-[#EC20A5]/20 border border-[#EC20A5]/50 shadow-lg shadow-[#EC20A5]/10 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#EC20A5]/20 border border-[#EC20A5]/40 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-[#EC20A5]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                    <span>{activeProvider.toUpperCase()} Key Needed</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#EC20A5]/30 text-white font-mono uppercase">
                      BYOK
                    </span>
                  </div>
                  <div className="text-[11px] text-[#A9A0B8] truncate">
                    Add your personal key in Settings to chat with {settings.model}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-xs font-semibold text-white shadow-md hover:opacity-90 active:scale-95 transition-all shrink-0"
              >
                Add Key
              </button>
            </div>
          )}

          {/* Floating Pill Input Bar */}
          <div className="flex items-center gap-1 sm:gap-2 p-1.5 ps-2 sm:ps-3 rounded-2xl bg-[#130E1F]/95 backdrop-blur-xl border border-[#271E3C] focus-within:border-[#F02DAB] focus-within:shadow-[0_0_20px_rgba(240,45,171,0.25)] shadow-xl transition-all">
            {/* Hidden File Inputs */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.json,.ts,.tsx,.js,.jsx,.html,.css,.py,.csv,.sql,.svg"
              onChange={handleFilesSelected}
              className="hidden"
            />
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFilesSelected}
              className="hidden"
            />

            {/* Attachment Paperclip */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t.chat.attach}
              title={t.chat.attach}
              className="p-1.5 text-[#A9A0B8] hover:text-[#F02DAB] transition-colors shrink-0"
            >
              <ComposerPaperclipIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
            </button>

            {/* Textarea Input */}
            <textarea
              ref={textareaRef}
              rows={1}
              value={draftInput}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Ask CHIKHA AI..."
              className="flex-1 min-w-0 bg-transparent resize-none py-1.5 px-1 text-[14px] text-white placeholder:text-[#6A607C] focus:outline-none max-h-[130px] leading-snug"
            />

            {/* Right Action Controls */}
            <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0 pe-0.5">
              {/* Photo Gallery Icon */}
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                title="Attach photo/image"
                aria-label="Attach photo/image"
                className="p-1.5 text-[#A9A0B8] hover:text-[#F02DAB] transition-colors"
              >
                <ComposerGalleryIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
              </button>

              <span className="hidden sm:inline text-[#36274E] text-xs">|</span>

              {/* Microphone Icon with Voice Recognition */}
              <button
                type="button"
                onClick={handleVoiceInput}
                title="Voice input"
                aria-label="Voice input"
                className={`p-1.5 transition-colors ${
                  isListening ? 'text-[#F02DAB] animate-pulse' : 'text-[#A9A0B8] hover:text-white'
                }`}
              >
                <ComposerMicIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
              </button>

              {/* Send or Stop Button */}
              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label={t.chat.stop}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-colors shadow-md shadow-rose-600/30 shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draftInput.trim() && pendingAttachments.length === 0}
                  aria-label={t.chat.send}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-r from-[#8B1CF5] to-[#EC20A5] text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 active:scale-[0.96] transition-all shadow-md shadow-[#EC20A5]/30 shrink-0"
                >
                  <ComposerSendIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Friendly Missing Key Prompt Modal */}
      {showMissingKeyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowMissingKeyModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#130E20] border-2 border-[#EC20A5]/50 p-5 shadow-2xl text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B1CF5] to-[#EC20A5] p-1 flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-display">API Key Required</h3>
                  <span className="text-[10px] text-[#A9A0B8]">CHIKHA AI STUDIO 2027</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMissingKeyModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#A9A0B8] leading-relaxed">
              <p>
                To generate live AI responses with <strong className="text-white">{settings.model}</strong>,
                please add your personal <strong className="text-[#EC20A5]">{activeProvider.toUpperCase()}</strong> API
                key in Settings.
              </p>
              <div className="p-2.5 rounded-xl bg-[#08060D] border border-[#1E152F] text-[11px]">
                🔒 <strong>Zero Server Storage:</strong> Your key is stored only on this device and
                never logged or committed.
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowMissingKeyModal(false);
                  onOpenSettings();
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#8B1CF5] to-[#EC20A5] font-semibold text-xs text-white shadow-md shadow-[#EC20A5]/25 hover:opacity-95 active:scale-98 transition-all"
              >
                Open API Keys Settings
              </button>
              <button
                type="button"
                onClick={() => setShowMissingKeyModal(false)}
                className="px-3.5 py-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] font-medium text-xs text-[var(--chikha-text-secondary)] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
