import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AiModelId,
  ApiKeyTestStatus,
  ApiProviderId,
  AttachmentItem,
  ChatMessage,
  Conversation,
  SUPPORTED_MODELS,
  ScreenId,
  StudioSettings,
  UserApiKeys,
  WorkspaceFile,
  getProviderForModel,
} from './types/studio';
import { TRANSLATIONS } from './i18n/translations';
import {
  buildPreviewHtmlDocument,
  createId,
  extensionForLanguage,
  extractCodeBlocksFromMarkdown,
  isPreviewableLanguage,
  loadActiveConversationId,
  loadApiKeyStatuses,
  loadConversations,
  loadPreviewHtml,
  loadSettings,
  loadUserApiKeys,
  loadWorkspaceFiles,
  saveActiveConversationId,
  saveApiKeyStatuses,
  saveConversations,
  savePreviewHtml,
  saveSettings,
  saveUserApiKeys,
  saveWorkspaceFiles,
} from './services/storageService';
import { MissingApiKeyError, checkApiHealth, sendChatMessage } from './services/aiService';
import { BrandMark } from './components/BrandMark';
import { ChatScreen } from './components/ChatScreen';
import { HistoryDrawer, HistoryList } from './components/HistoryDrawer';
import { PreviewScreen } from './components/PreviewScreen';
import { FilesScreen } from './components/FilesScreen';
import { CodeScreen } from './components/CodeScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { WhatsNewScreen } from './components/WhatsNewScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAUpdateState, subscribeToPWAUpdates } from './services/pwaService';
import {
  notifyAiResponseReady,
  requestNotificationPermissionOnFirstLaunch,
} from './services/notificationService';
import { CURRENT_APP_VERSION } from './data/changelog';
import {
  ChevronDownIcon,
  GearIcon,
  HistoryClockIcon,
  HomeIcon,
  SparkleModelIcon,
  TabChatIcon,
  TabCodeIcon,
  TabFilesIcon,
  TabPreviewIcon,
  TabSettingsIcon,
} from './components/ChikhaIcons';
import { Sparkles, Zap } from 'lucide-react';

function makeEmptyConversation(): Conversation {
  const now = Date.now();
  return {
    id: createId('conv'),
    title: 'New Conversation',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('chat');
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettings());

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const stored = loadConversations();
    return stored.length > 0 ? stored : [makeEmptyConversation()];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const storedId = loadActiveConversationId();
    const stored = loadConversations();
    if (storedId && stored.some((c) => c.id === storedId)) {
      return storedId;
    }
    return stored[0]?.id || '';
  });

  const [files, setFiles] = useState<WorkspaceFile[]>(() => loadWorkspaceFiles());
  const [previewHtml, setPreviewHtml] = useState<string>(() => loadPreviewHtml());
  const [codeValue, setCodeValue] = useState<string>(
    '<!-- Select a code block from Chat or Files, or write code here -->\n<div style="padding:24px;color:#F5F2FB;background:#171222;border-radius:16px;">\n  <h2>CHIKHA AI STUDIO 2027</h2>\n  <p>Ready to build and preview.</p>\n</div>',
  );
  const [codeLanguage, setCodeLanguage] = useState<string>('html');
  const [codeFilename, setCodeFilename] = useState<string>('studio-preview.html');

  const [draftInput, setDraftInput] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<AttachmentItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);
  const [convDropdownOpen, setConvDropdownOpen] = useState(false);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const t = TRANSLATIONS[settings.language] || TRANSLATIONS.en;

  // Ensure activeConversationId always points to an existing conversation
  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeConversationId) || conversations[0]
    );
  }, [conversations, activeConversationId]);

  useEffect(() => {
    if (activeConversation && activeConversation.id !== activeConversationId) {
      setActiveConversationId(activeConversation.id);
    }
  }, [activeConversation, activeConversationId]);

  const [userApiKeys, setUserApiKeys] = useState<UserApiKeys>(() => loadUserApiKeys());
  const [apiKeyStatuses, setApiKeyStatuses] = useState<Record<ApiProviderId, ApiKeyTestStatus>>(() =>
    loadApiKeyStatuses(),
  );
  const [pwaUpdate, setPwaUpdate] = useState<PWAUpdateState | null>(null);

  // Persist state
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    if (activeConversationId) {
      saveActiveConversationId(activeConversationId);
    }
  }, [activeConversationId]);

  useEffect(() => {
    saveWorkspaceFiles(files);
  }, [files]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    savePreviewHtml(previewHtml);
  }, [previewHtml]);

  useEffect(() => {
    saveUserApiKeys(userApiKeys);
  }, [userApiKeys]);

  useEffect(() => {
    saveApiKeyStatuses(apiKeyStatuses);
  }, [apiKeyStatuses]);

  // Subscribe to service worker PWA updates
  useEffect(() => {
    const unsubscribe = subscribeToPWAUpdates((state) => {
      setPwaUpdate(state);
    });
    return unsubscribe;
  }, []);

  // Apply theme & RTL direction to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-obsidian', 'theme-midnight', 'theme-daylight', 'dark');
    root.classList.add(`theme-${settings.theme}`);
    if (settings.theme !== 'daylight') {
      root.classList.add('dark');
    }
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = settings.language;
  }, [settings.theme, settings.language]);

  // Check backend health once on mount
  useEffect(() => {
    checkApiHealth()
      .then((res) => setApiConfigured(res.ok))
      .catch(() => setApiConfigured(false));
  }, []);

  // Request Capacitor native notification permission once on first launch
  useEffect(() => {
    void requestNotificationPermissionOnFirstLaunch();
  }, []);

  // Optional custom logo if user uploaded one into Studio Files
  const customLogoFile = useMemo(() => {
    return files.find(
      (f) =>
        f.kind === 'image' &&
        f.dataUrl &&
        /chikha[-_ ]?(logo|icon)/i.test(f.name),
    );
  }, [files]);

  const recordUploadedAttachmentsAsFiles = (attachments: AttachmentItem[]) => {
    if (attachments.length === 0) return;
    const now = Date.now();
    const newItems: WorkspaceFile[] = attachments.map((att) => ({
      id: createId('file'),
      name: att.name,
      mimeType: att.mimeType,
      size: att.size,
      kind:
        att.kind === 'image'
          ? 'image'
          : att.kind === 'text'
            ? 'code'
            : 'document',
      language: att.name.includes('.') ? att.name.split('.').pop()?.toLowerCase() : 'text',
      content: att.textContent,
      dataUrl:
        att.previewUrl ||
        (att.data ? `data:${att.mimeType};base64,${att.data}` : undefined),
      source: 'upload',
      createdAt: now,
      updatedAt: now,
    }));
    setFiles((prev) => [...newItems, ...prev]);
  };

  const extractAndStoreGeneratedCode = (markdown: string) => {
    const blocks = extractCodeBlocksFromMarkdown(markdown);
    if (blocks.length === 0) return;

    const previewBlock = blocks.find((b) => isPreviewableLanguage(b.language));
    if (previewBlock) {
      setPreviewHtml(buildPreviewHtmlDocument(previewBlock.code, previewBlock.language));
    }

    if (settings.autoExtractCode) {
      const now = Date.now();
      const created: WorkspaceFile[] = blocks.map((b, i) => {
        const ext = extensionForLanguage(b.language);
        return {
          id: createId('file'),
          name: `chikha-${b.language || 'code'}-${new Date(now).toTimeString().slice(0, 5).replace(':', '')}-${i + 1}.${ext}`,
          mimeType: 'text/plain',
          size: new Blob([b.code]).size,
          kind: 'code',
          language: b.language || 'text',
          content: b.code,
          source: 'chat',
          createdAt: now,
          updatedAt: now,
        };
      });
      setFiles((prev) => [...created, ...prev]);
    }
  };

  const runAssistantTurn = async (
    targetConvId: string,
    historyForRequest: ChatMessage[],
    assistantPlaceholderId: string,
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      let accumulated = '';
      const finalText = await sendChatMessage({
        messages: historyForRequest,
        settings,
        userApiKeys,
        signal: controller.signal,
        onDelta: (chunk) => {
          accumulated += chunk;
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== targetConvId) return c;
              return {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id === assistantPlaceholderId ? { ...m, content: accumulated } : m,
                ),
              };
            }),
          );
        },
      });

      const resolvedText = (finalText || accumulated).trim();
      if (!resolvedText) {
        throw new Error('AI service completed without generating output. Please tap Retry.');
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== targetConvId) return c;
          return {
            ...c,
            updatedAt: Date.now(),
            messages: c.messages.map((m) =>
              m.id === assistantPlaceholderId
                ? { ...m, content: resolvedText, isError: false }
                : m,
            ),
          };
        }),
      );

      extractAndStoreGeneratedCode(resolvedText);
      setApiConfigured(true);

      // Notify on Capacitor Android when AI response finishes while app is hidden
      if (
        typeof document !== 'undefined' &&
        (document.hidden || document.visibilityState === 'hidden')
      ) {
        void notifyAiResponseReady('CHIKHA AI responded', resolvedText);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        // User stopped generation; keep partial response if any
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to complete AI request.';
      setErrorMsg(message);
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== targetConvId) return c;
          return {
            ...c,
            updatedAt: Date.now(),
            messages: c.messages.map((m) =>
              m.id === assistantPlaceholderId
                ? {
                    ...m,
                    content: m.content || message,
                    isError: true,
                  }
                : m,
            ),
          };
        }),
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async (text: string, attachments: AttachmentItem[]) => {
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    const conv = activeConversation;
    const now = Date.now();

    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: trimmed,
      createdAt: now,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      model: settings.model,
    };

    const isFirstMessage = conv.messages.length === 0;
    const nextTitle = isFirstMessage
      ? (trimmed || attachments[0]?.name || 'New Conversation').slice(0, 46)
      : conv.title;

    const historyForApi = [...conv.messages, userMsg];

    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              title: nextTitle,
              updatedAt: now,
              messages: [...c.messages, userMsg, assistantMsg],
            }
          : c,
      ),
    );

    if (attachments.length > 0) {
      recordUploadedAttachmentsAsFiles(attachments);
    }

    setDraftInput('');
    setPendingAttachments([]);

    await runAssistantTurn(conv.id, historyForApi, assistantMsg.id);
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleRegenerate = async (assistantMessageId?: string) => {
    if (isGenerating) return;
    const conv = activeConversation;
    if (conv.messages.length === 0) return;

    let cutIndex = conv.messages.length - 1;
    if (assistantMessageId) {
      const foundIdx = conv.messages.findIndex((m) => m.id === assistantMessageId);
      if (foundIdx !== -1) cutIndex = foundIdx;
    }

    // Find the latest user message at or before cutIndex
    let userIdx = cutIndex;
    while (userIdx >= 0 && conv.messages[userIdx].role !== 'user') {
      userIdx -= 1;
    }
    if (userIdx < 0) return;

    const historyUpToUser = conv.messages.slice(0, userIdx + 1);
    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: settings.model,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === conv.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...historyUpToUser, assistantMsg],
            }
          : c,
      ),
    );

    await runAssistantTurn(conv.id, historyUpToUser, assistantMsg.id);
  };

  const handleNewChat = () => {
    if (isGenerating) handleStopGeneration();
    const fresh = makeEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    setErrorMsg(null);
    setActiveScreen('chat');
    setConvDropdownOpen(false);
  };

  const handleClearCurrentConversation = () => {
    if (isGenerating) handleStopGeneration();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, title: 'New Conversation', updatedAt: Date.now(), messages: [] }
          : c,
      ),
    );
    setErrorMsg(null);
    setConvDropdownOpen(false);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = makeEmptyConversation();
        setActiveConversationId(fresh.id);
        return [fresh];
      }
      if (id === activeConversation.id) {
        setActiveConversationId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearAllHistory = () => {
    if (isGenerating) handleStopGeneration();
    const fresh = makeEmptyConversation();
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
    setErrorMsg(null);
  };

  const handleOpenInCode = (code: string, language: string, filename?: string) => {
    setCodeValue(code);
    setCodeLanguage(language || 'text');
    setCodeFilename(
      filename || `snippet.${extensionForLanguage(language || 'text')}`,
    );
    setActiveScreen('code');
  };

  const handleOpenInPreview = (code: string, language: string) => {
    setPreviewHtml(buildPreviewHtmlDocument(code, language));
    setActiveScreen('preview');
  };

  const handleSaveCodeToFiles = (name: string, code: string, language: string) => {
    const now = Date.now();
    const existing = files.find((f) => f.name === name);
    if (existing) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === existing.id
            ? {
                ...f,
                content: code,
                language,
                size: new Blob([code]).size,
                updatedAt: now,
              }
            : f,
        ),
      );
    } else {
      const item: WorkspaceFile = {
        id: createId('file'),
        name,
        mimeType: 'text/plain',
        size: new Blob([code]).size,
        kind: 'code',
        language,
        content: code,
        source: 'created',
        createdAt: now,
        updatedAt: now,
      };
      setFiles((prev) => [item, ...prev]);
    }
  };

  const handleAttachFileToChat = (att: AttachmentItem) => {
    setPendingAttachments((prev) => [...prev, att]);
    setActiveScreen('chat');
  };

  const handleAskAiToReviewCode = (
    code: string,
    language: string,
    filename: string,
  ) => {
    setDraftInput(
      `Review and optimize this ${language} file (${filename}):\n\n\`\`\`${language}\n${code}\n\`\`\``,
    );
    setActiveScreen('chat');
  };

  const navItems = [
    {
      id: 'chat' as const,
      label: t.nav.chat,
      renderIcon: (active: boolean) => <TabChatIcon active={active} className="w-5 h-5" />,
    },
    {
      id: 'preview' as const,
      label: t.nav.preview,
      renderIcon: (active: boolean) => <TabPreviewIcon active={active} className="w-5 h-5" />,
    },
    {
      id: 'files' as const,
      label: t.nav.files,
      renderIcon: (active: boolean) => <TabFilesIcon active={active} className="w-5 h-5" />,
    },
    {
      id: 'code' as const,
      label: t.nav.code,
      renderIcon: (active: boolean) => <TabCodeIcon active={active} className="w-5 h-5" />,
    },
    {
      id: 'settings' as const,
      label: t.nav.settings,
      renderIcon: (active: boolean) => <TabSettingsIcon active={active} className="w-5 h-5" />,
    },
    {
      id: 'whats-new' as const,
      label: t.nav.whatsNew,
      renderIcon: (active: boolean) => (
        <Sparkles className={`w-5 h-5 ${active ? 'text-[#F02DAB]' : 'text-[#A9A0B8]'}`} />
      ),
    },
  ];

  const getModelShortLabel = (modelId: AiModelId) => {
    const meta = SUPPORTED_MODELS.find((m) => m.id === modelId);
    if (meta) return meta.name;
    return modelId;
  };

  return (
    <div className="h-dvh w-full flex flex-col md:flex-row overflow-hidden bg-[#08060D] text-[#F5F2FB]">
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex md:w-[272px] lg:w-[290px] flex-col shrink-0 bg-[#100D18] border-e border-[#1E152F]">
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#1E152F] shrink-0">
          <BrandMark compact customLogoUrl={customLogoFile?.dataUrl} />
        </div>

        {/* Section Nav */}
        <nav aria-label="Primary studio sections" className="p-2.5 space-y-1 border-b border-[#1E152F]">
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#8B1CF5]/25 to-[#EC20A5]/25 border border-[#EC20A5]/40 text-white'
                    : 'text-[#A9A0B8] hover:bg-[#171222] hover:text-white border border-transparent'
                }`}
              >
                {item.renderIcon(active)}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Conversation History */}
        <div className="flex-1 min-h-0">
          <HistoryList
            conversations={conversations}
            activeId={activeConversation.id}
            onSelect={(id) => {
              setActiveConversationId(id);
              setActiveScreen('chat');
            }}
            onCreateNew={handleNewChat}
            onDelete={handleDeleteConversation}
            onClearAll={handleClearAllHistory}
            t={t}
          />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#08060D]">
        {/* Compact, Unified Header — Capacitor safe-area top inset aware */}
        <header className="header-safe px-2.5 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-2 bg-[#08060D] border-b border-[#1E152F] shrink-0 z-20">
          {/* Left: Home Icon + Flexible Conversation Title */}
          <div className="flex items-center gap-1 min-w-0 flex-1 relative">
            <button
              type="button"
              onClick={() => setActiveScreen('chat')}
              title="Home"
              aria-label="Home"
              className="w-8 h-8 flex items-center justify-center rounded-xl text-white hover:bg-white/10 active:scale-95 transition-all shrink-0"
            >
              <HomeIcon className="w-5 h-5 text-white" />
            </button>

            {/* Conversation Title & Menu Dropdown */}
            <div className="relative min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setConvDropdownOpen((v) => !v)}
                className="flex items-center gap-1 py-1 px-1 rounded-lg hover:bg-white/5 active:scale-98 transition-all text-start max-w-full min-w-0 overflow-hidden"
              >
                <span className="font-display font-bold text-xs sm:text-sm text-white tracking-tight truncate block min-w-0">
                  {activeConversation.title === 'New Conversation' ? 'CHIKHA AI' : activeConversation.title}
                </span>
                <ChevronDownIcon className="w-3.5 h-3.5 text-[#A9A0B8] shrink-0" />
              </button>

              {convDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setConvDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute start-0 top-10 z-50 w-64 max-w-[calc(100vw-24px)] rounded-2xl bg-[#130E1F] border border-[#271E3C] p-2 shadow-2xl space-y-1">
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="w-full text-start p-2.5 rounded-xl bg-gradient-to-r from-[#8B1CF5]/20 to-[#EC20A5]/20 border border-[#EC20A5]/40 text-xs font-semibold text-white flex items-center gap-2 hover:opacity-90"
                    >
                      <span className="text-base font-light leading-none">+</span>
                      <span>{t.chat.newChat}</span>
                    </button>

                    <div className="py-1 px-2 text-[10px] uppercase font-mono text-[#706585] tracking-wider">
                      Recent Chats
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-0.5 pe-1">
                      {conversations.slice(0, 8).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setActiveConversationId(c.id);
                            setActiveScreen('chat');
                            setConvDropdownOpen(false);
                          }}
                          className={`w-full text-start px-2 py-1.5 rounded-lg text-xs truncate transition-colors ${
                            c.id === activeConversation.id
                              ? 'text-[#F02DAB] font-medium bg-[#1F1433]'
                              : 'text-[#A9A0B8] hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {c.title}
                        </button>
                      ))}
                    </div>

                    {activeConversation.messages.length > 0 && (
                      <div className="pt-1 border-t border-[#1E152F]">
                        <button
                          type="button"
                          onClick={handleClearCurrentConversation}
                          className="w-full text-start px-2 py-1.5 rounded-lg text-[11px] text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          Clear this conversation
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Zone: Clean & uncrowded on narrow phones */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* In-App PWA Install Button */}
            <PWAInstallButton compact />

            {/* What's New Button — desktop header (mobile accesses via bottom nav tab) */}
            <button
              type="button"
              onClick={() => setActiveScreen('whats-new')}
              title="What's New in CHIKHA AI STUDIO"
              aria-label="What's New"
              className={`hidden md:flex h-8 px-2.5 rounded-xl border items-center gap-1.5 text-xs font-semibold transition-all ${
                activeScreen === 'whats-new'
                  ? 'bg-[#F02DAB]/20 border-[#F02DAB] text-white shadow-sm shadow-[#F02DAB]/20'
                  : 'bg-[#130E1F] border-[#271E3C] hover:border-[#F02DAB]/50 text-[#A9A0B8] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F02DAB] shrink-0" />
              <span className="font-mono text-[11px]">{CURRENT_APP_VERSION}</span>
            </button>

            {/* Model Selector Dropdown in Header */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setModelDropdownOpen((v) => !v)}
                aria-label={`Model: ${getModelShortLabel(settings.model)}`}
                className="h-8 px-2 sm:px-2.5 rounded-xl bg-[#130E1F] border border-[#271E3C] hover:border-[#EC20A5]/60 text-xs font-medium text-white flex items-center gap-1 sm:gap-1.5 transition-colors shadow-sm"
              >
                <SparkleModelIcon className="w-3.5 h-3.5 text-[#F02DAB] shrink-0" />
                <span className="truncate max-w-[120px] hidden sm:inline">
                  {getModelShortLabel(settings.model)}
                </span>
                <span className="text-[10px] text-[#A9A0B8]">▾</span>
              </button>

              {modelDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setModelDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute end-0 top-10 z-50 w-72 max-w-[calc(100vw-24px)] rounded-2xl bg-[#130E1F] border border-[#271E3C] p-2 shadow-2xl space-y-1 max-h-80 overflow-y-auto">
                    <div className="px-2 py-1 text-[10px] uppercase font-mono text-[#706585] tracking-wider">
                      Select Model ({SUPPORTED_MODELS.length})
                    </div>
                    {SUPPORTED_MODELS.map((model) => {
                      const hasKey = Boolean(userApiKeys[model.provider]?.trim());
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => {
                            setSettings({ ...settings, model: model.id });
                            setModelDropdownOpen(false);
                          }}
                          className={`w-full text-start p-2 rounded-xl text-xs transition-colors flex flex-col ${
                            settings.model === model.id
                              ? 'bg-gradient-to-r from-[#8B1CF5]/25 to-[#EC20A5]/25 text-white border border-[#EC20A5]/40'
                              : 'text-[#A9A0B8] hover:text-white hover:bg-[#1A122B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-white">{model.name}</span>
                            <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-[#201538] text-[#F02DAB]">
                              {model.providerLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-[#7E7492] mt-0.5">
                            <span className="truncate max-w-[140px]">{model.tag}</span>
                            {hasKey ? (
                              <span className="text-emerald-400 font-medium">Key ready ✓</span>
                            ) : (
                              <span className="text-amber-400 font-medium">Key required</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* History Drawer Trigger */}
            <button
              type="button"
              onClick={() => setHistoryDrawerOpen(true)}
              title="History"
              aria-label="History"
              className="h-8 px-2 sm:px-2.5 rounded-xl bg-[#130E1F] border border-[#271E3C] hover:border-[#8B1CF5]/60 text-xs font-medium text-[#A9A0B8] hover:text-white flex items-center gap-1 transition-colors"
            >
              <HistoryClockIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[10px] font-mono text-[#F02DAB] tabular-nums">
                {conversations.length}
              </span>
            </button>

            {/* Single Prominent New Chat Button */}
            <button
              type="button"
              onClick={handleNewChat}
              title={t.chat.newChat}
              aria-label={t.chat.newChat}
              className="h-8 w-8 sm:w-auto sm:px-3 rounded-xl bg-gradient-to-r from-[#8B1CF5] to-[#EC20A5] text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-1 shadow-md shadow-[#EC20A5]/25 whitespace-nowrap shrink-0"
            >
              <span className="text-base sm:text-sm font-light leading-none">+</span>
              <span className="hidden sm:inline">{t.chat.newChat}</span>
            </button>

            {/* Quick Settings Icon — desktop header (mobile accesses via bottom nav tab) */}
            <button
              type="button"
              onClick={() => setActiveScreen('settings')}
              title={t.nav.settings}
              aria-label={t.nav.settings}
              className={`hidden md:flex w-8 h-8 rounded-xl items-center justify-center transition-all ${
                activeScreen === 'settings'
                  ? 'text-[#F02DAB] bg-[#F02DAB]/15 border border-[#F02DAB]/30'
                  : 'text-[#A9A0B8] hover:text-white hover:bg-white/5'
              }`}
            >
              <GearIcon className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Network-First PWA Update Notification Banner */}
        {pwaUpdate?.hasUpdate && (
          <div className="bg-gradient-to-r from-[#8B1CF5] via-[#A020F0] to-[#EC20A5] text-white px-3 sm:px-5 py-2 text-xs flex items-center justify-between shrink-0 shadow-lg z-30 animate-in slide-in-from-top duration-300">
            <div className="flex items-center gap-2.5 truncate min-w-0">
              <Zap className="w-4 h-4 text-white shrink-0 animate-bounce" />
              <div className="truncate">
                <span className="font-bold">New version available ({pwaUpdate.version})! </span>
                <span className="hidden sm:inline text-white/90">
                  Update now for the latest features & improvements.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={pwaUpdate.applyUpdate}
              className="px-3 py-1 rounded-xl bg-white text-[#8B1CF5] hover:bg-white/90 active:scale-95 font-bold text-xs shrink-0 ms-2 shadow-md transition-all"
            >
              Update Now
            </button>
          </div>
        )}

        {/* Active Screen Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden bg-[#08060D]">
          {activeScreen === 'whats-new' && (
            <WhatsNewScreen
              onNavigate={setActiveScreen}
              onApplyPwaUpdate={pwaUpdate?.applyUpdate}
              hasPwaUpdate={Boolean(pwaUpdate?.hasUpdate)}
              t={t}
            />
          )}

          {activeScreen === 'chat' && (
            <ChatScreen
              conversation={activeConversation}
              pendingAttachments={pendingAttachments}
              onSetPendingAttachments={setPendingAttachments}
              draftInput={draftInput}
              onDraftInputChange={setDraftInput}
              isGenerating={isGenerating}
              errorMsg={errorMsg}
              settings={settings}
              userApiKeys={userApiKeys}
              t={t}
              onSend={handleSendMessage}
              onStop={handleStopGeneration}
              onRegenerate={handleRegenerate}
              onOpenInCode={(code, lang) => handleOpenInCode(code, lang)}
              onOpenInPreview={handleOpenInPreview}
              onDismissError={() => setErrorMsg(null)}
              onOpenSettings={() => setActiveScreen('settings')}
            />
          )}

          {activeScreen === 'preview' && (
            <PreviewScreen
              previewHtml={previewHtml}
              onUpdatePreviewHtml={setPreviewHtml}
              files={files}
              onEditInCode={(code, lang) => handleOpenInCode(code, lang)}
              t={t}
            />
          )}

          {activeScreen === 'files' && (
            <FilesScreen
              files={files}
              onAddFiles={(newFiles) => setFiles((prev) => [...newFiles, ...prev])}
              onDeleteFile={(id) =>
                setFiles((prev) => prev.filter((f) => f.id !== id))
              }
              onAttachToChat={handleAttachFileToChat}
              onOpenInCode={handleOpenInCode}
              t={t}
            />
          )}

          {activeScreen === 'code' && (
            <CodeScreen
              codeValue={codeValue}
              codeLanguage={codeLanguage}
              codeFilename={codeFilename}
              onChangeCode={setCodeValue}
              onChangeLanguage={setCodeLanguage}
              onChangeFilename={setCodeFilename}
              files={files}
              onSaveToFiles={handleSaveCodeToFiles}
              onSendToPreview={handleOpenInPreview}
              onAskAiToReview={handleAskAiToReviewCode}
              t={t}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              settings={settings}
              onUpdateSettings={setSettings}
              userApiKeys={userApiKeys}
              onUpdateUserApiKeys={setUserApiKeys}
              apiKeyStatuses={apiKeyStatuses}
              onUpdateApiKeyStatus={(prov, stat) =>
                setApiKeyStatuses((prev) => ({ ...prev, [prov]: stat }))
              }
              hasCustomLogo={Boolean(customLogoFile)}
              onNavigateToWhatsNew={() => setActiveScreen('whats-new')}
              t={t}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar — Capacitor safe-area bottom inset aware */}
        <nav
          aria-label="Mobile studio navigation"
          className="md:hidden bottom-nav-safe bg-[#08060D] border-t border-[#1E152F] grid grid-cols-6 items-center shrink-0 z-20"
        >
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`relative min-h-[52px] flex flex-col items-center justify-center gap-1 px-0.5 transition-colors min-w-0 ${
                  active ? 'text-[#F02DAB]' : 'text-[#A9A0B8] hover:text-white'
                }`}
              >
                {/* Active top indicator line */}
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] bg-[#F02DAB] rounded-full shadow-[0_0_10px_#F02DAB]" />
                )}
                {item.renderIcon(active)}
                <span className="text-[10px] font-medium leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile History Slide-Over Drawer */}
      <HistoryDrawer
        open={historyDrawerOpen}
        conversations={conversations}
        activeId={activeConversation.id}
        onSelect={(id) => {
          setActiveConversationId(id);
          setActiveScreen('chat');
        }}
        onCreateNew={handleNewChat}
        onDelete={handleDeleteConversation}
        onClearAll={handleClearAllHistory}
        onClose={() => setHistoryDrawerOpen(false)}
        t={t}
      />
    </div>
  );
}
