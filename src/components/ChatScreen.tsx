import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Braces,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  FileCode2,
  FileText,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Loader2,
  Mic,
  Paperclip,
  Pencil,
  RefreshCw,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AllUnavailableState,
  ApiErrorInfo,
  ChatAttachment,
  ChatMessage,
  Conversation,
  GeneratedImageMeta,
  RouterApiEntry,
  RouterLogEntry,
  StudioSettings,
  ToolCapability,
} from '../types/studio';
import { TranslationBundle } from '../i18n/translations';
import { MarkdownRenderer } from './MarkdownRenderer';
import { HtmlPreviewModal } from './HtmlPreviewModal';
import { GeneratedImageCard } from './GeneratedImageCard';
import { ImageGenModal } from './ImageGenModal';
import { getImageGenerationAvailability } from '../services/imageGenService';
import {
  InputProcessError,
  MAX_ATTACHMENTS_PER_MESSAGE,
  audioBlobToAttachment,
  explainMediaPermissionError,
  formatDuration,
  formatFileSize,
  pickSupportedAudioMime,
  processSelectedFile,
} from '../services/inputService';
import {
  buildCodeFilename,
  downloadTextFile,
  getFileMetaForLanguage,
  speakReply,
  stopSpeaking,
} from '../services/outputService';

interface ChatScreenProps {
  conversation: Conversation;
  draftInput: string;
  onDraftInputChange: (val: string) => void;
  isGenerating: boolean;
  errorInfo: ApiErrorInfo | null;
  allUnavailable: AllUnavailableState | null;
  settings: StudioSettings;
  routerApis: RouterApiEntry[];
  hasConfiguredApi: boolean;
  t: TranslationBundle;
  onSend: (text: string, attachments?: ChatAttachment[]) => void;
  onStop: () => void;
  onRegenerate: (assistantMessageId?: string) => void;
  onEditMessage: (messageId: string, nextContent: string) => void;
  onDismissError: () => void;
  onCancelAutoRetry: () => void;
  onOpenSettings: () => void;
  onOpenControls?: () => void;
  onOpenPrompts?: () => void;
  onDisableTool?: (tool: ToolCapability) => void;
  onImageGenerated?: (meta: GeneratedImageMeta) => void;
  onUpdateApi?: (apiId: string, patch: Partial<RouterApiEntry>) => void;
  onAddLog?: (entry: RouterLogEntry) => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  conversation,
  draftInput,
  onDraftInputChange,
  isGenerating,
  errorInfo,
  allUnavailable,
  settings,
  routerApis,
  hasConfiguredApi,
  t,
  onSend,
  onStop,
  onRegenerate,
  onEditMessage,
  onDismissError,
  onCancelAutoRetry,
  onOpenSettings,
  onOpenControls,
  onOpenPrompts,
  onDisableTool,
  onImageGenerated,
  onUpdateApi,
  onAddLog,
}) => {
  const isAr = settings.language === 'ar';
  const [nowTick, setNowTick] = useState(Date.now());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadedMsgId, setDownloadedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  // Outputs: Read Aloud & Sandboxed Live Preview state
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ language: string; code: string } | null>(null);
  const [imageGenOpen, setImageGenOpen] = useState(false);
  const imageGenAvailability = getImageGenerationAvailability(routerApis);
  const [outputNotice, setOutputNotice] = useState<{
    type: 'error' | 'info';
    messageAr: string;
    messageEn: string;
  } | null>(null);
  const activeSpeakIdRef = useRef<string | null>(null);

  // Multimodal attachment & voice recording state
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [inputError, setInputError] = useState<InputProcessError | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const cancelRecordingRef = useRef<boolean>(false);

  useEffect(() => {
    if (!allUnavailable) return;
    setNowTick(Date.now());
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [allUnavailable]);

  const retrySecondsLeft = allUnavailable
    ? Math.max(0, Math.ceil((allUnavailable.earliestRetryAt - nowTick) / 1000))
    : 0;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation.messages.length, isGenerating]);

  // Close attach menu on outside tap
  useEffect(() => {
    if (!attachMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [attachMenuOpen]);

  // Cleanup active mic stream and speech playback on unmount
  useEffect(() => {
    return () => {
      activeSpeakIdRef.current = null;
      stopSpeaking();
      cancelRecordingRef.current = true;
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // Ignore
      }
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const stopTracksAndTimer = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
  };

  const addAttachmentsFromFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachMenuOpen(false);
    setInputError(null);

    const files = Array.from(fileList);
    const remainingSlots = MAX_ATTACHMENTS_PER_MESSAGE - pendingAttachments.length;
    if (remainingSlots <= 0) {
      setInputError({
        messageAr: `الحد الأقصى ${MAX_ATTACHMENTS_PER_MESSAGE} مرفقات في الرسالة الواحدة.`,
        messageEn: `Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message.`,
      });
      return;
    }

    const added: ChatAttachment[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      const { attachment, error } = await processSelectedFile(file);
      if (error) {
        setInputError(error);
      } else if (attachment) {
        added.push(attachment);
      }
    }

    if (files.length > remainingSlots) {
      setInputError({
        messageAr: `تمت إضافة ${remainingSlots} ملفات فقط (الحد الأقصى ${MAX_ATTACHMENTS_PER_MESSAGE} في الرسالة).`,
        messageEn: `Only ${remainingSlots} file(s) added (max ${MAX_ATTACHMENTS_PER_MESSAGE} per message).`,
      });
    }

    if (added.length > 0) {
      setPendingAttachments((prev) => [...prev, ...added]);
    }
  };

  const removePendingAttachment = (id: string) => {
    setPendingAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const startVoiceRecording = async () => {
    setInputError(null);
    setAttachMenuOpen(false);

    if (pendingAttachments.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
      setInputError({
        messageAr: `الحد الأقصى ${MAX_ATTACHMENTS_PER_MESSAGE} مرفقات في الرسالة الواحدة.`,
        messageEn: `Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} attachments per message.`,
      });
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setInputError({
        messageAr:
          'التسجيل الصوتي المباشر غير متاح في هذا المتصفح أو WebView. يمكنك رفع ملف صوتي من زر المرفقات.',
        messageEn:
          'Direct voice recording is unavailable in this browser or WebView. You can upload an audio file using the attach button.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      const mime = pickSupportedAudioMime();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const elapsedSec = (Date.now() - recordStartRef.current) / 1000;
        const chunks = audioChunksRef.current;
        const usedMime = recorder.mimeType || mime || 'audio/webm';
        stopTracksAndTimer();
        setIsRecording(false);
        setRecordSeconds(0);
        mediaRecorderRef.current = null;

        if (cancelRecordingRef.current) return;

        const blob = new Blob(chunks, { type: usedMime });
        const { attachment, error } = await audioBlobToAttachment(blob, usedMime, elapsedSec);
        if (error) {
          setInputError(error);
        } else if (attachment) {
          setPendingAttachments((prev) => [...prev, attachment]);
        }
      };

      recorder.onerror = () => {
        cancelRecordingRef.current = true;
        stopTracksAndTimer();
        setIsRecording(false);
        setRecordSeconds(0);
        setInputError({
          messageAr: 'حدث خطأ أثناء التسجيل الصوتي. عاود المحاولة.',
          messageEn: 'An error occurred while recording audio. Please try again.',
        });
      };

      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 500);
    } catch (err) {
      stopTracksAndTimer();
      setIsRecording(false);
      setInputError(explainMediaPermissionError(err, 'microphone'));
    }
  };

  const stopVoiceRecording = () => {
    cancelRecordingRef.current = false;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      stopTracksAndTimer();
      setIsRecording(false);
    }
  };

  const cancelVoiceRecording = () => {
    cancelRecordingRef.current = true;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        stopTracksAndTimer();
        setIsRecording(false);
      }
    } catch {
      stopTracksAndTimer();
      setIsRecording(false);
    }
  };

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

  const handleToggleSpeak = async (msg: ChatMessage) => {
    setOutputNotice(null);

    if (speakingMsgId === msg.id || ttsLoadingId === msg.id) {
      activeSpeakIdRef.current = null;
      stopSpeaking();
      setSpeakingMsgId(null);
      setTtsLoadingId(null);
      return;
    }

    const msgId = msg.id;
    activeSpeakIdRef.current = msgId;
    setSpeakingMsgId(msgId);
    setTtsLoadingId(msgId);

    await speakReply({
      text: msg.content,
      apis: routerApis,
      onStart: () => {
        if (activeSpeakIdRef.current !== msgId) return;
        setSpeakingMsgId(msgId);
      },
      onEnd: () => {
        if (activeSpeakIdRef.current !== msgId) return;
        activeSpeakIdRef.current = null;
        setSpeakingMsgId(null);
        setTtsLoadingId(null);
      },
      onError: (messageAr, messageEn) => {
        if (activeSpeakIdRef.current !== msgId) return;
        activeSpeakIdRef.current = null;
        setSpeakingMsgId(null);
        setTtsLoadingId(null);
        setOutputNotice({ type: 'error', messageAr, messageEn });
      },
    });

    if (activeSpeakIdRef.current === msgId) {
      setTtsLoadingId(null);
    }
  };

  const handleDownloadReply = async (msg: ChatMessage) => {
    setOutputNotice(null);
    const stamp = new Date(msg.createdAt || Date.now())
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-');
    const filename = `chikha_reply_${stamp}.md`;
    const result = await downloadTextFile(filename, msg.content, 'text/markdown;charset=utf-8');
    if (result.ok) {
      setDownloadedMsgId(msg.id);
      setTimeout(() => setDownloadedMsgId((cur) => (cur === msg.id ? null : cur)), 1800);
    } else {
      setOutputNotice({
        type: 'error',
        messageAr: 'تعذّر تنزيل الملف على هذا الجهاز.',
        messageEn: 'Could not download file on this device.',
      });
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating || isRecording) return;
    const trimmed = draftInput.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (!hasConfiguredApi) {
      onOpenSettings();
      return;
    }

    const toSend = pendingAttachments.length > 0 ? [...pendingAttachments] : undefined;
    setPendingAttachments([]);
    setInputError(null);
    onSend(trimmed, toSend);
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

  const renderAttachmentBadge = (att: ChatAttachment, inBubble = false) => {
    const audioSrc =
      att.kind === 'audio' && att.dataBase64
        ? `data:${att.mimeType};base64,${att.dataBase64}`
        : undefined;
    const imgSrc =
      att.kind === 'image'
        ? att.previewUrl || (att.dataBase64 ? `data:${att.mimeType};base64,${att.dataBase64}` : undefined)
        : undefined;

    if (att.kind === 'image' && imgSrc) {
      return (
        <div
          key={att.id}
          className={`relative rounded-xl overflow-hidden border ${
            inBubble ? 'border-white/25 bg-black/20' : 'border-[var(--chikha-border)] bg-[var(--chikha-bg-card)]'
          }`}
        >
          <img
            src={imgSrc}
            alt={att.name}
            className={`${inBubble ? 'max-h-48 max-w-[220px]' : 'w-16 h-16'} object-cover block`}
          />
          {!inBubble && (
            <button
              type="button"
              onClick={() => removePendingAttachment(att.id)}
              aria-label={isAr ? 'إزالة' : 'Remove'}
              className="absolute top-0.5 end-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      );
    }

    if (att.kind === 'audio') {
      return (
        <div
          key={att.id}
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] max-w-full ${
            inBubble
              ? 'border-white/25 bg-black/20 text-white'
              : 'border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-[var(--chikha-text-primary)]'
          }`}
        >
          <FileAudio className="w-4 h-4 shrink-0 text-[#EC4899]" />
          <div className="min-w-0 flex flex-col gap-1">
            <span className="truncate max-w-[160px] font-medium">
              {att.name}
              {att.durationSec ? ` (${formatDuration(att.durationSec)})` : ''}
            </span>
            {audioSrc && (
              <audio
                controls
                src={audioSrc}
                className="h-7 w-[180px] sm:w-[220px]"
              />
            )}
          </div>
          {!inBubble && (
            <button
              type="button"
              onClick={() => removePendingAttachment(att.id)}
              aria-label={isAr ? 'إزالة' : 'Remove'}
              className="p-1 rounded hover:bg-black/15 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    const Icon = att.kind === 'pdf' ? FileText : FileCode2;
    return (
      <div
        key={att.id}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] max-w-[210px] ${
          inBubble
            ? 'border-white/25 bg-black/20 text-white'
            : 'border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-[var(--chikha-text-primary)]'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0 text-[var(--chikha-accent-2)]" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{att.name}</div>
          <div className={`text-[10px] font-mono ${inBubble ? 'opacity-80' : 'text-[var(--chikha-text-muted)]'}`}>
            {att.kind.toUpperCase()} · {formatFileSize(att.size)}
          </div>
        </div>
        {!inBubble && (
          <button
            type="button"
            onClick={() => removePendingAttachment(att.id)}
            aria-label={isAr ? 'إزالة' : 'Remove'}
            className="p-1 rounded hover:bg-black/15 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--chikha-bg-main)] text-[var(--chikha-text-primary)]">
      {/* Hidden native file/camera inputs (Android WebView compatible) */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void addAttachmentsFromFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void addAttachmentsFromFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md,.json,.csv,.js,.mjs,.ts,.tsx,.jsx,.py,.html,.css,.sql,.xml,.yaml,.yml,.log,.sh,.svg,application/pdf,text/*,audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void addAttachmentsFromFiles(e.target.files);
          e.target.value = '';
        }}
      />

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

              {onOpenPrompts && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={onOpenPrompts}
                    className="h-9 px-3.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)]/60 text-xs font-semibold text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
                    <span>{isAr ? 'تصفح مكتبة القوالب' : 'Browse Prompt Library'}</span>
                  </button>
                </div>
              )}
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
                        className="max-w-[90%] sm:max-w-[80%] rounded-2xl rounded-ee-sm px-4 py-2.5 text-white text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm space-y-2"
                      >
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {msg.attachments.map((att) => renderAttachmentBadge(att, true))}
                          </div>
                        )}
                        {msg.content && <div>{msg.content}</div>}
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
                        {msg.content && (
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
                        )}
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

            // Assistant Message (silent routing: no provider/model names shown)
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
                    </div>
                  ) : msg.content ? (
                    <MarkdownRenderer
                      content={msg.content}
                      copyLabel={t.chat.copy}
                      copiedLabel={t.chat.copied}
                      downloadLabel={isAr ? 'تنزيل' : 'Download'}
                      downloadedLabel={isAr ? 'تم' : 'Saved'}
                      previewLabel={isAr ? 'معاينة' : 'Preview'}
                      onPreviewCode={(language, code) => setPreviewTarget({ language, code })}
                    />
                  ) : !msg.generatedImages || msg.generatedImages.length === 0 ? (
                    <div className="flex items-center gap-2.5 py-1.5 text-xs text-[var(--chikha-text-secondary)]">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce" />
                        <span className="w-2 h-2 rounded-full bg-[#EC4899] animate-bounce [animation-delay:0.15s]" />
                        <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-bounce [animation-delay:0.3s]" />
                      </div>
                      <span>{t.chat.thinking}</span>
                    </div>
                  ) : null}

                  {/* Generated Images (loaded lazily from IndexedDB) */}
                  {!msg.isError && msg.generatedImages && msg.generatedImages.length > 0 && (
                    <div className={`${msg.content ? 'mt-3' : ''} space-y-2.5`}>
                      {msg.generatedImages.map((imgMeta) => (
                        <GeneratedImageCard key={imgMeta.id} meta={imgMeta} isAr={isAr} />
                      ))}
                    </div>
                  )}

                  {/* Code Execution Steps (Code + Result) */}
                  {!msg.isError && msg.codeExecutions && msg.codeExecutions.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {msg.codeExecutions.map((step, sIdx) => {
                        if (step.kind === 'code' && step.code) {
                          const lang = step.language || 'python';
                          return (
                            <div
                              key={`ce_code_${sIdx}`}
                              dir="ltr"
                              className="rounded-xl overflow-hidden border border-emerald-500/30 bg-[#0d1512] text-start"
                            >
                              <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-950/50 border-b border-emerald-500/20">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
                                  <Terminal className="w-3.5 h-3.5" />
                                  <span>{isAr ? `كود منفّذ (${lang})` : `Executed ${lang}`}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const { mime } = getFileMetaForLanguage(lang);
                                      void downloadTextFile(
                                        buildCodeFilename(lang, sIdx + 1),
                                        step.code || '',
                                        mime,
                                      );
                                    }}
                                    title={isAr ? 'تنزيل الكود' : 'Download code'}
                                    aria-label={isAr ? 'تنزيل الكود' : 'Download code'}
                                    className="p-1 rounded hover:bg-white/10 text-emerald-200"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard?.writeText(step.code || '');
                                    }}
                                    title={t.chat.copy}
                                    aria-label={t.chat.copy}
                                    className="p-1 rounded hover:bg-white/10 text-emerald-200"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <pre className="p-3 overflow-x-auto text-xs font-mono text-emerald-100 leading-relaxed">
                                <code>{step.code}</code>
                              </pre>
                            </div>
                          );
                        }
                        if (step.kind === 'result') {
                          const okOutcome =
                            !step.outcome || step.outcome.toUpperCase().includes('OK');
                          return (
                            <div
                              key={`ce_res_${sIdx}`}
                              dir="ltr"
                              className={`rounded-xl overflow-hidden border text-start ${
                                okOutcome
                                  ? 'border-sky-500/30 bg-[#0d121a]'
                                  : 'border-rose-500/35 bg-[#1a0d12]'
                              }`}
                            >
                              <div
                                className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b text-[11px] font-mono ${
                                  okOutcome
                                    ? 'bg-sky-950/40 border-sky-500/20 text-sky-300'
                                    : 'bg-rose-950/40 border-rose-500/20 text-rose-300'
                                }`}
                              >
                                <span>{isAr ? 'نتيجة التنفيذ' : 'Execution Result'}</span>
                                <span className="text-[10px]">
                                  {okOutcome ? 'OK' : step.outcome}
                                </span>
                              </div>
                              <pre className="p-3 overflow-x-auto text-xs font-mono text-slate-100 leading-relaxed whitespace-pre-wrap">
                                {step.output || (isAr ? '(لا يوجد مخرج نصي)' : '(no stdout)')}
                              </pre>
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}

                  {/* Structured JSON Output Validation Badge */}
                  {!msg.isError && msg.jsonOutput && (
                    <div
                      className={`mt-3 flex items-start gap-2 px-3 py-2 rounded-xl border text-[11px] ${
                        msg.jsonOutput.valid
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-rose-500/10 border-rose-500/35 text-rose-400'
                      }`}
                    >
                      {msg.jsonOutput.valid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold">
                          {msg.jsonOutput.valid
                            ? msg.jsonOutput.schemaApplied
                              ? isAr
                                ? 'JSON صالح ومطابق للمخطط'
                                : 'Valid JSON (matches schema)'
                              : isAr
                                ? 'JSON صالح'
                                : 'Valid JSON'
                            : isAr
                              ? 'الرد غير مطابق لصيغة JSON المطلوبة'
                              : 'Invalid JSON output'}
                        </span>
                        {!msg.jsonOutput.valid && msg.jsonOutput.error && (
                          <div dir="ltr" className="font-mono text-[10.5px] opacity-90 break-words mt-0.5">
                            {msg.jsonOutput.error}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Google Search Grounding Sources */}
                  {!msg.isError && msg.groundingSources && msg.groundingSources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[var(--chikha-border)] space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--chikha-text-secondary)]">
                        <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>{isAr ? 'المصادر' : 'Sources'}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.groundingSources
                          .filter((s) => /^https?:\/\//i.test(s.url))
                          .map((src, sIdx) => {
                            let host = src.url;
                            try {
                              host = new URL(src.url).hostname.replace(/^www\./, '');
                            } catch {
                              // Keep raw
                            }
                            return (
                              <a
                                key={`src_${sIdx}`}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] hover:border-sky-400/60 text-[11px] text-[var(--chikha-text-primary)] max-w-full transition-colors"
                              >
                                <ExternalLink className="w-3 h-3 text-sky-400 shrink-0" />
                                <span className="truncate max-w-[180px]">{src.title || host}</span>
                                <span className="text-[10px] text-[var(--chikha-text-muted)] shrink-0 hidden sm:inline">
                                  {host}
                                </span>
                              </a>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  {!(isGenerating && isLastAssistant) && (msg.content || msg.isError) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2 border-t border-[var(--chikha-border)]">
                      <span className="text-[11px] text-[var(--chikha-text-muted)] tabular-nums">
                        {settings.showTimestamps
                          ? new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>

                      <div className="flex flex-wrap items-center gap-1">
                        {msg.content && !msg.isError && (
                          <button
                            type="button"
                            onClick={() => void handleToggleSpeak(msg)}
                            title={
                              speakingMsgId === msg.id
                                ? isAr
                                  ? 'إيقاف القراءة'
                                  : 'Stop reading'
                                : isAr
                                  ? 'قراءة صوتية'
                                  : 'Read aloud'
                            }
                            aria-label={
                              speakingMsgId === msg.id
                                ? isAr
                                  ? 'إيقاف القراءة'
                                  : 'Stop reading'
                                : isAr
                                  ? 'قراءة صوتية'
                                  : 'Read aloud'
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] transition-colors ${
                              speakingMsgId === msg.id
                                ? 'text-[#EC4899] bg-[#EC4899]/10 hover:bg-[#EC4899]/15'
                                : 'text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)]'
                            }`}
                          >
                            {ttsLoadingId === msg.id ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>{isAr ? 'جاري التحضير' : 'Loading'}</span>
                              </>
                            ) : speakingMsgId === msg.id ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>{isAr ? 'قراءة' : 'Listen'}</span>
                              </>
                            )}
                          </button>
                        )}

                        {msg.content && !msg.isError && (
                          <button
                            type="button"
                            onClick={() => void handleDownloadReply(msg)}
                            title={isAr ? 'تنزيل الرد (.md)' : 'Download reply (.md)'}
                            aria-label={isAr ? 'تنزيل الرد' : 'Download reply'}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
                          >
                            {downloadedMsgId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{isAr ? 'تم' : 'Saved'}</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تنزيل' : 'Save'}</span>
                              </>
                            )}
                          </button>
                        )}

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

      {/* Dismissible Output Notice (TTS / Download) */}
      {outputNotice && (
        <div
          className={`mx-3 sm:mx-6 mb-2 p-3 rounded-xl border text-xs shrink-0 ${
            outputNotice.type === 'error'
              ? 'bg-amber-500/10 border-amber-500/35 text-[var(--chikha-text-primary)]'
              : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
          }`}
        >
          <div className="max-w-3xl mx-auto flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {isAr ? outputNotice.messageAr : outputNotice.messageEn}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOutputNotice(null)}
              aria-label={t.chat.cancel}
              className="p-1 rounded-lg hover:bg-black/15 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Dismissible Input / Permission Error Banner */}
      {inputError && (
        <div className="mx-3 sm:mx-6 mb-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-[var(--chikha-text-primary)] shrink-0">
          <div className="max-w-3xl mx-auto flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {isAr ? inputError.messageAr : inputError.messageEn}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInputError(null)}
              aria-label={t.chat.cancel}
              className="p-1 rounded-lg hover:bg-black/15 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Dismissible Global Error Banner */}
      {errorInfo && (
        <div className="mx-3 sm:mx-6 mb-2 p-3 rounded-xl bg-[var(--chikha-danger-bg)] border border-[var(--chikha-danger-border)] text-xs text-[var(--chikha-danger-text)] shrink-0">
          <div className="max-w-3xl mx-auto flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">
                {isAr ? errorInfo.messageAr : errorInfo.messageEn}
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
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-3 sm:px-6 pb-3 pt-2 bg-[var(--chikha-bg-main)] border-t border-[var(--chikha-border)] shrink-0"
      >
        <div className="max-w-3xl mx-auto space-y-2">
          {/* Active Tools Indicator Strip (compact, zero provider names) */}
          {(settings.tools?.googleSearch ||
            settings.tools?.codeExecution ||
            settings.tools?.structuredJson) && (
            <div className="flex flex-wrap items-center gap-1.5 px-1">
              {settings.tools.googleSearch && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-[11px] font-medium text-sky-400">
                  <Globe className="w-3 h-3" />
                  <button
                    type="button"
                    onClick={onOpenControls}
                    className="hover:underline"
                  >
                    {isAr ? 'بحث Google' : 'Google Search'}
                  </button>
                  {onDisableTool && (
                    <button
                      type="button"
                      onClick={() => onDisableTool('googleSearch')}
                      aria-label={isAr ? 'إيقاف بحث Google' : 'Disable Google Search'}
                      className="p-0.5 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              )}
              {settings.tools.codeExecution && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-400">
                  <Terminal className="w-3 h-3" />
                  <button
                    type="button"
                    onClick={onOpenControls}
                    className="hover:underline"
                  >
                    {isAr ? 'تنفيذ الكود' : 'Code Execution'}
                  </button>
                  {onDisableTool && (
                    <button
                      type="button"
                      onClick={() => onDisableTool('codeExecution')}
                      aria-label={isAr ? 'إيقاف تنفيذ الكود' : 'Disable Code Execution'}
                      className="p-0.5 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              )}
              {settings.tools.structuredJson && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EC4899]/10 border border-[#EC4899]/30 text-[11px] font-medium text-[#EC4899]">
                  <Braces className="w-3 h-3" />
                  <button
                    type="button"
                    onClick={onOpenControls}
                    className="hover:underline"
                  >
                    {isAr ? 'JSON منظّم' : 'Structured JSON'}
                  </button>
                  {onDisableTool && (
                    <button
                      type="button"
                      onClick={() => onDisableTool('structuredJson')}
                      aria-label={isAr ? 'إيقاف JSON المنظم' : 'Disable Structured JSON'}
                      className="p-0.5 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              )}
            </div>
          )}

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

          {/* Pending Attachments Preview Strip */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-1">
              {pendingAttachments.map((att) => renderAttachmentBadge(att, false))}
            </div>
          )}

          {/* Input Bar (or Live Voice Recording Bar) */}
          {isRecording ? (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-rose-500/10 border-2 border-rose-500/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-3 h-3 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="text-xs sm:text-sm font-semibold text-[var(--chikha-text-primary)]">
                  {isAr ? 'جاري التسجيل الصوتي...' : 'Recording audio...'}
                </span>
                <span className="text-xs font-mono font-bold text-rose-400 tabular-nums">
                  {formatDuration(recordSeconds)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  title={isAr ? 'إلغاء التسجيل' : 'Cancel recording'}
                  aria-label={isAr ? 'إلغاء التسجيل' : 'Cancel recording'}
                  className="h-9 px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'إلغاء' : 'Cancel'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{isAr ? 'إرفاق' : 'Attach'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-end gap-1.5 p-2 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] focus-within:border-[var(--chikha-accent)] transition-colors shadow-sm">
              {/* Attach Popover Trigger (Image, Camera, PDF/Text/Audio File) */}
              <div ref={attachMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setAttachMenuOpen((v) => !v)}
                  disabled={isGenerating}
                  title={isAr ? 'إرفاق صورة أو ملف أو كاميرا' : 'Attach image, camera, or file'}
                  aria-label={isAr ? 'إرفاق ملف' : 'Attach file'}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-colors disabled:opacity-40 ${
                    attachMenuOpen
                      ? 'bg-[var(--chikha-accent-soft)] text-[var(--chikha-accent-2)]'
                      : 'text-[var(--chikha-text-secondary)] hover:bg-[var(--chikha-bg-elevated)] hover:text-[var(--chikha-text-primary)]'
                  }`}
                >
                  <Paperclip className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                </button>

                {attachMenuOpen && (
                  <div className="absolute bottom-12 start-0 w-52 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] shadow-xl p-1.5 z-30 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        imageInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] text-start"
                    >
                      <ImageIcon className="w-4 h-4 text-[var(--chikha-accent)] shrink-0" />
                      <span>{isAr ? 'رفع صورة' : 'Upload Image'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        try {
                          cameraInputRef.current?.click();
                        } catch (err) {
                          setInputError(explainMediaPermissionError(err, 'camera'));
                        }
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] text-start"
                    >
                      <Camera className="w-4 h-4 text-[#EC4899] shrink-0" />
                      <span>{isAr ? 'التقاط بالكاميرا' : 'Take Photo'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] text-start"
                    >
                      <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isAr ? 'ملف PDF / نص / صوت' : 'PDF / Text / Audio File'}</span>
                    </button>

                    <div className="my-1 border-t border-[var(--chikha-border)]" />

                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        setImageGenOpen(true);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium hover:bg-[var(--chikha-bg-elevated)] text-start ${
                        imageGenAvailability.hasAnyCapable
                          ? 'text-[var(--chikha-text-primary)]'
                          : 'text-[var(--chikha-text-muted)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ImagePlus
                          className={`w-4 h-4 shrink-0 ${
                            imageGenAvailability.hasAnyCapable
                              ? 'text-[#EC4899]'
                              : 'text-[var(--chikha-text-muted)]'
                          }`}
                        />
                        <span className="truncate">
                          {isAr ? 'توليد صورة' : 'Generate Image'}
                        </span>
                      </span>
                      {!imageGenAvailability.hasAnyCapable && (
                        <span className="text-[10px] text-amber-400 shrink-0">
                          {isAr ? 'غير متاح' : 'N/A'}
                        </span>
                      )}
                    </button>

                    {onOpenPrompts && (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachMenuOpen(false);
                          onOpenPrompts();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] text-start"
                      >
                        <BookOpen className="w-4 h-4 text-[var(--chikha-accent-2)] shrink-0" />
                        <span>{isAr ? 'مكتبة القوالب' : 'Prompt Library'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <textarea
                ref={textareaRef}
                rows={1}
                value={draftInput}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder={t.chat.placeholder}
                dir="auto"
                className="flex-1 min-w-0 bg-transparent resize-none py-2 px-1 text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none max-h-[140px] leading-snug"
              />

              {/* Voice Recording Button (sends real audio clip to model) */}
              {!isGenerating && (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  title={isAr ? 'تسجيل صوتي يُرسل للموديل' : 'Record voice audio'}
                  aria-label={isAr ? 'تسجيل صوتي' : 'Record voice'}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-[var(--chikha-text-secondary)] hover:text-[#EC4899] hover:bg-[var(--chikha-bg-elevated)] flex items-center justify-center shrink-0 transition-colors"
                >
                  <Mic className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                </button>
              )}

              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStop}
                  title={t.chat.stop}
                  aria-label={t.chat.stop}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draftInput.trim() && pendingAttachments.length === 0}
                  title={t.chat.send}
                  aria-label={t.chat.send}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 active:scale-[0.97] transition-all"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
        </div>
      </form>

      {/* Sandboxed Live HTML / SVG Preview Modal */}
      {previewTarget && (
        <HtmlPreviewModal
          language={previewTarget.language}
          code={previewTarget.code}
          isAr={isAr}
          onClose={() => setPreviewTarget(null)}
        />
      )}

      {/* Image Generation Modal (runtime model detection + IndexedDB persistence) */}
      {imageGenOpen && (
        <ImageGenModal
          apis={routerApis}
          isAr={isAr}
          onClose={() => setImageGenOpen(false)}
          onSavedToChat={(meta) => onImageGenerated?.(meta)}
          onUpdateApi={(apiId, patch) => onUpdateApi?.(apiId, patch)}
          onAddLog={(entry) => onAddLog?.(entry)}
          onOpenSettings={onOpenSettings}
        />
      )}
    </div>
  );
};
