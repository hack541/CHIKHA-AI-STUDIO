import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  History,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  AllUnavailableState,
  ApiErrorInfo,
  ChatAttachment,
  ChatMessage,
  Conversation,
  GeneratedImageMeta,
  PromptTemplate,
  RouterApiEntry,
  RouterLogEntry,
  ScreenId,
  SharedProjectMemory,
  StudioSettings,
} from './types/studio';
import { TRANSLATIONS } from './i18n/translations';
import {
  createId,
  loadActiveConversationId,
  loadConversations,
  loadRouterApis,
  loadRouterLogs,
  loadSettings,
  loadSharedMemory,
  saveActiveConversationId,
  saveConversations,
  saveRouterApis,
  saveRouterLogs,
  saveSettings,
  saveSharedMemory,
} from './services/storageService';
import {
  executeRoutedChat,
  updateSharedMemoryAfterTurn,
} from './services/routerService';
import {
  clearAllGeneratedImages,
  deleteGeneratedImages,
} from './services/imageDbService';
import {
  loadPromptTemplates,
  savePromptTemplates,
} from './services/promptLibraryService';
import { ChatScreen } from './components/ChatScreen';
import { ControlsScreen } from './components/ControlsScreen';
import { HistoryDrawer, HistoryList } from './components/HistoryDrawer';
import { PromptLibraryScreen } from './components/PromptLibraryScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { WhatsNewScreen } from './components/WhatsNewScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAUpdateState, subscribeToPWAUpdates } from './services/pwaService';
import {
  notifyAiResponseReady,
  requestNotificationPermissionOnFirstLaunch,
} from './services/notificationService';
import { CURRENT_APP_VERSION } from './data/changelog';

function makeEmptyConversation(defaultTitle: string): Conversation {
  const now = Date.now();
  return {
    id: createId('conv'),
    title: defaultTitle,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('chat');
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettings());

  const t = TRANSLATIONS[settings.language] || TRANSLATIONS.ar;

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const stored = loadConversations();
    return stored.length > 0
      ? stored
      : [makeEmptyConversation(TRANSLATIONS[loadSettings().language].history.defaultTitle)];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const storedId = loadActiveConversationId();
    const stored = loadConversations();
    if (storedId && stored.some((c) => c.id === storedId)) {
      return storedId;
    }
    return stored[0]?.id || '';
  });

  // Multi-provider router state (keys stay strictly on device)
  const [routerApis, setRouterApis] = useState<RouterApiEntry[]>(() => loadRouterApis());
  const [routerLogs, setRouterLogs] = useState<RouterLogEntry[]>(() => loadRouterLogs());
  const [sharedMemory, setSharedMemory] = useState<SharedProjectMemory>(() => loadSharedMemory());
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplate[]>(() =>
    loadPromptTemplates(),
  );
  const [allUnavailable, setAllUnavailable] = useState<AllUnavailableState | null>(null);

  const [draftInput, setDraftInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorInfo, setErrorInfo] = useState<ApiErrorInfo | null>(null);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [pwaUpdate, setPwaUpdate] = useState<PWAUpdateState | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const routerApisRef = useRef(routerApis);
  const sharedMemoryRef = useRef(sharedMemory);
  const settingsRef = useRef(settings);

  useEffect(() => {
    routerApisRef.current = routerApis;
  }, [routerApis]);

  useEffect(() => {
    sharedMemoryRef.current = sharedMemory;
  }, [sharedMemory]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeConversationId) || conversations[0];
  }, [conversations, activeConversationId]);

  const hasConfiguredApi = useMemo(
    () => routerApis.some((a) => a.enabled && a.key.trim() && a.model.trim()),
    [routerApis],
  );

  const invalidApiCount = useMemo(
    () => routerApis.filter((a) => a.enabled && a.status === 'invalid').length,
    [routerApis],
  );

  useEffect(() => {
    if (activeConversation && activeConversation.id !== activeConversationId) {
      setActiveConversationId(activeConversation.id);
    }
  }, [activeConversation, activeConversationId]);

  // Persistence
  useEffect(() => saveConversations(conversations), [conversations]);
  useEffect(() => {
    if (activeConversationId) saveActiveConversationId(activeConversationId);
  }, [activeConversationId]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveRouterApis(routerApis), [routerApis]);
  useEffect(() => saveRouterLogs(routerLogs), [routerLogs]);
  useEffect(() => saveSharedMemory(sharedMemory), [sharedMemory]);
  useEffect(() => savePromptTemplates(promptTemplates), [promptTemplates]);

  // Apply RTL/LTR language and dark/light theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-dark', 'theme-light', 'dark');
    if (settings.theme === 'dark') {
      root.classList.add('theme-dark', 'dark');
    } else {
      root.classList.add('theme-light');
    }
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = settings.language;

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', settings.theme === 'dark' ? '#0B0914' : '#F6F5FA');
    }
  }, [settings.theme, settings.language]);

  // Subscribe to service worker PWA updates
  useEffect(() => {
    return subscribeToPWAUpdates((state) => setPwaUpdate(state));
  }, []);

  // Request Capacitor native notification permission once on first launch
  useEffect(() => {
    void requestNotificationPermissionOnFirstLaunch();
  }, []);

  const addRouterLog = useCallback((entry: RouterLogEntry) => {
    setRouterLogs((prev) => [entry, ...prev].slice(0, 120));
  }, []);

  const clearRouterLogs = useCallback(() => {
    setRouterLogs([]);
  }, []);

  const patchRouterApi = useCallback((apiId: string, patch: Partial<RouterApiEntry>) => {
    setRouterApis((prev) =>
      prev.map((api) => (api.id === apiId ? { ...api, ...patch } : api)),
    );
  }, []);

  const runAssistantTurn = useCallback(
    async (
      targetConvId: string,
      historyForRequest: ChatMessage[],
      assistantPlaceholderId: string,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsGenerating(true);
      setErrorInfo(null);
      setAllUnavailable(null);

      const latestUserText =
        [...historyForRequest].reverse().find((m) => m.role === 'user')?.content || '';

      try {
        const result = await executeRoutedChat({
          apis: routerApisRef.current,
          history: historyForRequest,
          memory: sharedMemoryRef.current,
          settings: settingsRef.current,
          signal: controller.signal,
          onUpdateText: (fullText) => {
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== targetConvId) return c;
                return {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantPlaceholderId ? { ...m, content: fullText } : m,
                  ),
                };
              }),
            );
          },
          onUpdateMeta: (meta) => {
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
                          ...(meta.groundingSources ? { groundingSources: meta.groundingSources } : {}),
                          ...(meta.codeExecutions ? { codeExecutions: meta.codeExecutions } : {}),
                          ...(meta.jsonOutput ? { jsonOutput: meta.jsonOutput } : {}),
                        }
                      : m,
                  ),
                };
              }),
            );
          },
          onUpdateApi: patchRouterApi,
          onLog: addRouterLog,
        });

        if (result.aborted) {
          return;
        }

        if (result.allUnavailable && result.earliestRetryAt) {
          // Remove empty placeholder calmly while preserving the user's message
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    messages: c.messages.filter(
                      (m) => !(m.id === assistantPlaceholderId && !m.content.trim()),
                    ),
                  }
                : c,
            ),
          );
          setAllUnavailable({
            earliestRetryAt: result.earliestRetryAt,
            pendingText: latestUserText,
            conversationId: targetConvId,
            assistantPlaceholderId,
            historyForRequest,
          });
          return;
        }

        if (result.ok) {
          const resolvedText = result.text.trim();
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
                        content: resolvedText,
                        isError: false,
                        rawError: undefined,
                        ...(result.groundingSources
                          ? { groundingSources: result.groundingSources }
                          : {}),
                        ...(result.codeExecutions
                          ? { codeExecutions: result.codeExecutions }
                          : {}),
                        ...(result.jsonOutput ? { jsonOutput: result.jsonOutput } : {}),
                      }
                    : m,
                ),
              };
            }),
          );

          setSharedMemory((prev) =>
            updateSharedMemoryAfterTurn(prev, latestUserText, resolvedText),
          );

          if (
            typeof document !== 'undefined' &&
            (document.hidden || document.visibilityState === 'hidden')
          ) {
            void notifyAiResponseReady('CHIKHA AI', resolvedText);
          }
          return;
        }

        // Non-cooldown error: never expose provider names or routing details in chat
        const info: ApiErrorInfo = {
          code: result.error?.code || 'REQUEST_FAILED',
          messageAr:
            result.error?.messageAr ||
            'تعذّر إكمال الطلب حالياً. راجع الإعدادات وحاول مجدداً.',
          messageEn:
            result.error?.messageEn ||
            'Unable to complete the request right now. Check Settings and try again.',
          rawError: '',
        };
        setErrorInfo(info);
        const displayMsg =
          settingsRef.current.language === 'ar' ? info.messageAr : info.messageEn;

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
                      content: m.content || displayMsg,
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
    },
    [addRouterLog, patchRouterApi],
  );

  // Automatic retry timer when all APIs are temporarily cooling down
  useEffect(() => {
    if (!allUnavailable || isGenerating) return;
    const waitMs = Math.max(250, allUnavailable.earliestRetryAt - Date.now());
    const timer = setTimeout(() => {
      const pending = allUnavailable;
      // Restore expired cooldowns before retrying
      const now = Date.now();
      const refreshed = routerApisRef.current.map((api) =>
        api.status === 'cooling' && api.cooldownUntil && api.cooldownUntil <= now
          ? { ...api, status: 'ready' as const, cooldownUntil: undefined }
          : api,
      );
      routerApisRef.current = refreshed;
      setRouterApis(refreshed);
      setAllUnavailable(null);

      const newPlaceholder: ChatMessage = {
        id: pending.assistantPlaceholderId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === pending.conversationId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, newPlaceholder],
              }
            : c,
        ),
      );

      void runAssistantTurn(
        pending.conversationId,
        pending.historyForRequest,
        newPlaceholder.id,
      );
    }, waitMs);

    return () => clearTimeout(timer);
  }, [allUnavailable, isGenerating, runAssistantTurn]);

  const handleSendMessage = async (text: string, attachments?: ChatAttachment[]) => {
    const trimmed = text.trim();
    const hasAtts = Boolean(attachments && attachments.length > 0);
    if ((!trimmed && !hasAtts) || !activeConversation) return;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: trimmed,
      createdAt: now,
      ...(hasAtts ? { attachments } : {}),
    };

    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: now + 1,
    };

    const isFirstMessage = activeConversation.messages.length === 0;
    const fallbackTitle = attachments?.[0]?.name || (settings.language === 'ar' ? 'رسالة بمرفق' : 'Attachment message');
    const nextTitle = isFirstMessage ? (trimmed || fallbackTitle).slice(0, 42) : activeConversation.title;
    const historyForApi = [...activeConversation.messages, userMsg];

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              title: nextTitle,
              updatedAt: now,
              messages: [...c.messages, userMsg, assistantMsg],
            }
          : c,
      ),
    );
    setDraftInput('');

    await runAssistantTurn(activeConversation.id, historyForApi, assistantMsg.id);
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleRegenerate = async (assistantMessageId?: string) => {
    if (isGenerating || !activeConversation || activeConversation.messages.length === 0) return;

    let cutIndex = activeConversation.messages.length - 1;
    if (assistantMessageId) {
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx !== -1) cutIndex = idx;
    }

    let userIdx = cutIndex;
    while (userIdx >= 0 && activeConversation.messages[userIdx].role !== 'user') {
      userIdx -= 1;
    }
    if (userIdx < 0) return;

    const historyUpToUser = activeConversation.messages.slice(0, userIdx + 1);
    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...historyUpToUser, assistantMsg],
            }
          : c,
      ),
    );

    await runAssistantTurn(activeConversation.id, historyUpToUser, assistantMsg.id);
  };

  const handleEditMessage = async (messageId: string, nextContent: string) => {
    if (isGenerating || !activeConversation) return;
    const msgIdx = activeConversation.messages.findIndex((m) => m.id === messageId);
    if (msgIdx === -1) return;

    const updatedUserMsg: ChatMessage = {
      ...activeConversation.messages[msgIdx],
      content: nextContent,
      editedAt: Date.now(),
    };

    const historyUpToEdited = [
      ...activeConversation.messages.slice(0, msgIdx),
      updatedUserMsg,
    ];

    const assistantMsg: ChatMessage = {
      id: createId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now() + 1,
    };

    const nextTitle = msgIdx === 0 ? nextContent.slice(0, 42) : activeConversation.title;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              title: nextTitle,
              updatedAt: Date.now(),
              messages: [...historyUpToEdited, assistantMsg],
            }
          : c,
      ),
    );

    await runAssistantTurn(activeConversation.id, historyUpToEdited, assistantMsg.id);
  };

  const handleNewChat = () => {
    if (isGenerating) handleStopGeneration();
    setAllUnavailable(null);
    const fresh = makeEmptyConversation(t.history.defaultTitle);
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    setErrorInfo(null);
    setActiveScreen('chat');
  };

  const handleRenameConversation = (id: string, nextTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: nextTitle, updatedAt: Date.now() } : c)),
    );
  };

  const handleImageGenerated = useCallback(
    (meta: GeneratedImageMeta) => {
      const userMsg: ChatMessage = {
        id: createId('msg_u'),
        role: 'user',
        content: meta.prompt,
        createdAt: meta.createdAt,
      };
      const assistantMsg: ChatMessage = {
        id: createId('msg_a'),
        role: 'assistant',
        content: '',
        createdAt: meta.createdAt + 1,
        generatedImages: [meta],
      };

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;
          const isFirst = c.messages.length === 0;
          return {
            ...c,
            title: isFirst ? meta.prompt.slice(0, 38) : c.title,
            updatedAt: Date.now(),
            messages: [...c.messages, userMsg, assistantMsg],
          };
        }),
      );
    },
    [activeConversationId],
  );

  const handleDeleteConversation = (id: string) => {
    const target = conversations.find((c) => c.id === id);
    if (target) {
      const imageIds = target.messages.flatMap(
        (m) => m.generatedImages?.map((img) => img.id) || [],
      );
      if (imageIds.length > 0) {
        void deleteGeneratedImages(imageIds);
      }
    }

    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = makeEmptyConversation(t.history.defaultTitle);
        setActiveConversationId(fresh.id);
        return [fresh];
      }
      if (id === activeConversationId) {
        setActiveConversationId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearAllHistory = () => {
    if (isGenerating) handleStopGeneration();
    void clearAllGeneratedImages();
    setAllUnavailable(null);
    const fresh = makeEmptyConversation(t.history.defaultTitle);
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
    setErrorInfo(null);
  };

  const toggleLanguage = () => {
    setSettings((prev) => ({
      ...prev,
      language: prev.language === 'ar' ? 'en' : 'ar',
    }));
  };

  const toggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleUsePromptTemplate = useCallback((resolvedPrompt: string) => {
    setDraftInput((prev) => (prev.trim() ? `${prev.trim()}\n\n${resolvedPrompt}` : resolvedPrompt));
    setActiveScreen('chat');
  }, []);

  return (
    <div className="h-dvh w-full flex flex-col md:flex-row overflow-hidden bg-[var(--chikha-bg-main)] text-[var(--chikha-text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[290px] lg:w-[310px] flex-col shrink-0 bg-[var(--chikha-bg-secondary)] border-e border-[var(--chikha-border)]">
        {/* Brand */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--chikha-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/chikha/chikha_emblem_neon.jpg"
              alt="CHIKHA AI"
              className="w-8 h-8 rounded-xl object-cover shrink-0 border border-[var(--chikha-border)]"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--chikha-text-primary)] truncate leading-tight">
                {t.appName}
              </div>
              <div className="text-[10px] font-mono text-[var(--chikha-text-muted)]">
                {CURRENT_APP_VERSION}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav className="p-2.5 space-y-1 border-b border-[var(--chikha-border)] shrink-0">
          {(
            [
              { id: 'chat' as const, label: t.nav.chat, Icon: MessageSquare },
              { id: 'prompts' as const, label: t.nav.prompts, Icon: BookOpen },
              { id: 'controls' as const, label: t.nav.controls, Icon: SlidersHorizontal },
              { id: 'settings' as const, label: t.nav.settings, Icon: Settings },
              { id: 'whats-new' as const, label: t.nav.whatsNew, Icon: Sparkles },
            ]
          ).map(({ id, label, Icon }) => {
            const active = activeScreen === id;
            const showAlertDot = id === 'settings' && invalidApiCount > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveScreen(id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[40px] ${
                  active
                    ? 'bg-[var(--chikha-accent-soft)] border border-[var(--chikha-accent)]/40 text-[var(--chikha-text-primary)]'
                    : 'text-[var(--chikha-text-secondary)] hover:bg-[var(--chikha-bg-elevated)] hover:text-[var(--chikha-text-primary)] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--chikha-accent-2)]' : ''}`}
                  />
                  <span>{label}</span>
                </span>
                {showAlertDot && (
                  <span
                    className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                    title="Invalid API key notice"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Full History List */}
        <div className="flex-1 min-h-0">
          <HistoryList
            conversations={conversations}
            activeId={activeConversation.id}
            onSelect={(id) => {
              setActiveConversationId(id);
              setActiveScreen('chat');
            }}
            onCreateNew={handleNewChat}
            onRename={handleRenameConversation}
            onDelete={handleDeleteConversation}
            onClearAll={handleClearAllHistory}
            t={t}
          />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Safe-area aware Header (narrow-phone friendly, no provider/model leakage) */}
        <header className="header-safe px-2.5 sm:px-5 flex items-center justify-between gap-2 bg-[var(--chikha-bg-secondary)] border-b border-[var(--chikha-border)] shrink-0 z-20">
          {/* Left: History Trigger (mobile) + Conversation Title */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => setHistoryDrawerOpen(true)}
              aria-label={t.history.title}
              title={t.history.title}
              className="md:hidden w-9 h-9 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] text-[var(--chikha-text-secondary)] flex items-center justify-center shrink-0"
            >
              <History className="w-4 h-4" />
            </button>

            <span className="text-xs sm:text-sm font-bold text-[var(--chikha-text-primary)] truncate min-w-0">
              {activeConversation?.title || t.appName}
            </span>
          </div>

          {/* Right: Clean, uncrowded controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />

            {/* Controls Shortcut */}
            <button
              type="button"
              onClick={() => setActiveScreen('controls')}
              title={t.nav.controls}
              className="h-9 px-2.5 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/60 text-[11px] font-medium text-[var(--chikha-text-primary)] flex items-center gap-1.5 shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--chikha-accent)] shrink-0" />
              <span className="hidden sm:inline">{t.nav.controls}</span>
            </button>

            {/* Quick Language Switch */}
            <button
              type="button"
              onClick={toggleLanguage}
              title={settings.language === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
              className="hidden sm:flex h-9 px-2.5 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[11px] font-semibold text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] items-center"
            >
              {settings.language === 'ar' ? 'EN' : 'AR'}
            </button>

            {/* Quick Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              title={settings.theme === 'dark' ? t.settings.lightTheme : t.settings.darkTheme}
              aria-label={settings.theme === 'dark' ? t.settings.lightTheme : t.settings.darkTheme}
              className="hidden sm:flex w-9 h-9 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] items-center justify-center"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* New Chat */}
            <button
              type="button"
              onClick={handleNewChat}
              title={t.chat.newChat}
              aria-label={t.chat.newChat}
              className="h-9 w-9 sm:w-auto sm:px-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold flex items-center justify-center gap-1 shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{t.chat.newChat}</span>
            </button>
          </div>
        </header>

        {/* PWA Update Banner */}
        {pwaUpdate?.hasUpdate && (
          <div className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white px-3 sm:px-5 py-2 text-xs flex items-center justify-between gap-2 shrink-0 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-4 h-4 shrink-0" />
              <span className="font-semibold truncate">
                {settings.language === 'ar'
                  ? `نسخة جديدة متاحة (${pwaUpdate.version})`
                  : `New version available (${pwaUpdate.version})`}
              </span>
            </div>
            <button
              type="button"
              onClick={pwaUpdate.applyUpdate}
              className="px-3 py-1 rounded-lg bg-white text-[#7C3AED] font-bold text-xs shrink-0"
            >
              {settings.language === 'ar' ? 'تحديث' : 'Update'}
            </button>
          </div>
        )}

        {/* Active Screen */}
        <main className="flex-1 min-h-0 overflow-hidden bg-[var(--chikha-bg-main)]">
          {activeScreen === 'chat' && (
            <ChatScreen
              conversation={activeConversation}
              draftInput={draftInput}
              onDraftInputChange={setDraftInput}
              isGenerating={isGenerating}
              errorInfo={errorInfo}
              allUnavailable={allUnavailable}
              settings={settings}
              routerApis={routerApis}
              hasConfiguredApi={hasConfiguredApi}
              t={t}
              onSend={handleSendMessage}
              onStop={handleStopGeneration}
              onRegenerate={handleRegenerate}
              onEditMessage={handleEditMessage}
              onDismissError={() => setErrorInfo(null)}
              onCancelAutoRetry={() => setAllUnavailable(null)}
              onOpenSettings={() => setActiveScreen('settings')}
              onOpenControls={() => setActiveScreen('controls')}
              onOpenPrompts={() => setActiveScreen('prompts')}
              onDisableTool={(tool) =>
                setSettings((prev) => ({
                  ...prev,
                  tools: {
                    ...(prev.tools || {
                      googleSearch: false,
                      codeExecution: false,
                      structuredJson: false,
                      jsonSchema: '',
                    }),
                    [tool]: false,
                  },
                }))
              }
              onImageGenerated={handleImageGenerated}
              onUpdateApi={patchRouterApi}
              onAddLog={addRouterLog}
            />
          )}

          {activeScreen === 'prompts' && (
            <PromptLibraryScreen
              templates={promptTemplates}
              language={settings.language}
              onUpdateTemplates={setPromptTemplates}
              onUsePrompt={handleUsePromptTemplate}
            />
          )}

          {activeScreen === 'controls' && (
            <ControlsScreen
              settings={settings}
              routerApis={routerApis}
              sharedMemory={sharedMemory}
              t={t}
              onUpdateSettings={setSettings}
              onUpdateSharedMemory={setSharedMemory}
              onOpenSettings={() => setActiveScreen('settings')}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              settings={settings}
              routerApis={routerApis}
              routerLogs={routerLogs}
              t={t}
              onUpdateSettings={setSettings}
              onUpdateRouterApis={setRouterApis}
              onAddRouterLog={addRouterLog}
              onClearRouterLogs={clearRouterLogs}
              onNavigateToWhatsNew={() => setActiveScreen('whats-new')}
            />
          )}

          {activeScreen === 'whats-new' && (
            <WhatsNewScreen
              onNavigate={(screen) => setActiveScreen(screen)}
              onApplyPwaUpdate={pwaUpdate?.applyUpdate}
              hasPwaUpdate={Boolean(pwaUpdate?.hasUpdate)}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation (5 clean tabs, safe-area inset aware) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bottom-nav-safe bg-[var(--chikha-bg-secondary)] border-t border-[var(--chikha-border)] grid grid-cols-5 items-center shrink-0 z-20"
        >
          {(
            [
              { id: 'chat' as const, label: t.nav.chat, Icon: MessageSquare },
              { id: 'history' as const, label: t.nav.history, Icon: History },
              { id: 'prompts' as const, label: t.nav.prompts, Icon: BookOpen },
              { id: 'controls' as const, label: t.nav.controls, Icon: SlidersHorizontal },
              { id: 'settings' as const, label: t.nav.settings, Icon: Settings },
            ]
          ).map(({ id, label, Icon }) => {
            const active = id === 'history' ? historyDrawerOpen : activeScreen === id;
            const showAlertDot = id === 'settings' && invalidApiCount > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'history') {
                    setHistoryDrawerOpen(true);
                  } else {
                    setHistoryDrawerOpen(false);
                    setActiveScreen(id);
                  }
                }}
                className={`relative min-h-[54px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active
                    ? 'text-[var(--chikha-accent-2)]'
                    : 'text-[var(--chikha-text-muted)] hover:text-[var(--chikha-text-primary)]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] bg-[var(--chikha-accent-2)] rounded-full" />
                )}
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {showAlertDot && (
                    <span className="absolute -top-0.5 -end-1 w-2 h-2 rounded-full bg-rose-500" />
                  )}
                </span>
                <span className="text-[11px] font-medium leading-none truncate max-w-full">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile History Drawer */}
      <HistoryDrawer
        open={historyDrawerOpen}
        conversations={conversations}
        activeId={activeConversation.id}
        onSelect={(id) => {
          setActiveConversationId(id);
          setActiveScreen('chat');
        }}
        onCreateNew={handleNewChat}
        onRename={handleRenameConversation}
        onDelete={handleDeleteConversation}
        onClearAll={handleClearAllHistory}
        onClose={() => setHistoryDrawerOpen(false)}
        t={t}
      />
    </div>
  );
}
