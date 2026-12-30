import React, { useMemo, useRef, useState } from 'react';
import {
  Code2,
  Download,
  FileCode2,
  FileImage,
  FilePlus2,
  FileText,
  Info,
  MessageSquarePlus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TranslationBundle } from '../i18n/translations';
import { AttachmentItem, WorkspaceFile } from '../types/studio';
import {
  createId,
  formatBytes,
  inferLanguageFromFilename,
  readFileAsAttachment,
  validateSvgContent,
} from '../services/storageService';

interface FilesScreenProps {
  files: WorkspaceFile[];
  onAddFiles: (newFiles: WorkspaceFile[]) => void;
  onDeleteFile: (id: string) => void;
  onAttachToChat: (attachment: AttachmentItem) => void;
  onOpenInCode: (code: string, language: string, fileName?: string) => void;
  t: TranslationBundle;
}

type FileFilter = 'all' | 'image' | 'code' | 'document';

export const FilesScreen: React.FC<FilesScreenProps> = ({
  files,
  onAddFiles,
  onDeleteFile,
  onAttachToChat,
  onOpenInCode,
  t,
}) => {
  const [filter, setFilter] = useState<FileFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('component.html');
  const [newContent, setNewContent] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => (filter === 'all' ? true : f.kind === filter))
      .filter((f) => (!q ? true : f.name.toLowerCase().includes(q)))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [files, filter, search]);

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? null,
    [files, selectedFileId],
  );

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const created: WorkspaceFile[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > 15 * 1024 * 1024) {
        setUploadError(`${file.name} exceeds 15 MB limit.`);
        continue;
      }
      try {
        const att = await readFileAsAttachment(file);
        const now = Date.now();
        const lang = inferLanguageFromFilename(file.name);
        const isSvg = att.mimeType === 'image/svg+xml' || lang === 'svg';
        const isCode =
          att.kind === 'text' &&
          !isSvg &&
          !['text', 'markdown'].includes(lang);

        created.push({
          id: createId('file'),
          name: file.name,
          mimeType: att.mimeType,
          size: file.size,
          kind:
            att.kind === 'image' || isSvg
              ? 'image'
              : isCode
                ? 'code'
                : 'document',
          language: lang,
          content: att.textContent,
          dataUrl:
            att.previewUrl ||
            (att.data ? `data:${att.mimeType};base64,${att.data}` : undefined),
          source: 'upload',
          createdAt: now,
          updatedAt: now,
        });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : `Failed to load ${file.name}`);
      }
    }

    if (created.length > 0) {
      onAddFiles(created);
      setSelectedFileId(created[0].id);
    }
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim() || 'untitled.txt';
    const lang = inferLanguageFromFilename(cleanName);
    const now = Date.now();
    const item: WorkspaceFile = {
      id: createId('file'),
      name: cleanName,
      mimeType: 'text/plain',
      size: new Blob([newContent]).size,
      kind: ['text', 'markdown'].includes(lang) ? 'document' : 'code',
      language: lang,
      content: newContent,
      source: 'created',
      createdAt: now,
      updatedAt: now,
    };
    onAddFiles([item]);
    setSelectedFileId(item.id);
    setNewContent('');
    setShowCreateModal(false);
  };

  const handleDownload = (file: WorkspaceFile) => {
    const href =
      file.dataUrl ||
      URL.createObjectURL(
        new Blob([file.content || ''], { type: file.mimeType || 'text/plain' }),
      );
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (!file.dataUrl) {
      URL.revokeObjectURL(href);
    }
  };

  const handleSendToChat = (file: WorkspaceFile) => {
    const isSvg =
      file.mimeType === 'image/svg+xml' ||
      file.name.toLowerCase().endsWith('.svg');
    const base64 =
      !isSvg && file.dataUrl && file.dataUrl.includes(',')
        ? file.dataUrl.split(',')[1]
        : undefined;

    const attachment: AttachmentItem = {
      id: createId('att'),
      name: file.name,
      mimeType: file.mimeType,
      size: file.size,
      kind: isSvg
        ? 'text'
        : file.kind === 'image'
          ? 'image'
          : file.mimeType === 'application/pdf'
            ? 'document'
            : 'text',
      data: base64,
      textContent: file.content,
      previewUrl: file.kind === 'image' ? file.dataUrl : undefined,
    };
    onAttachToChat(attachment);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--chikha-border)] bg-[var(--chikha-bg-secondary)]/70 shrink-0">
        <h2 className="text-sm font-display font-semibold text-[var(--chikha-text-primary)]">
          {t.files.title}
        </h2>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.md,.json,.ts,.tsx,.js,.jsx,.html,.css,.py,.csv,.sql,.svg"
            onChange={(e) => {
              handleUpload(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-primary)] hover:border-[#A855F7]/50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>{t.files.newFile}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t.files.upload}</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 sm:px-5 py-3 border-b border-[var(--chikha-border)] shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] overflow-x-auto">
          {([
            ['all', t.files.all],
            ['image', t.files.images],
            ['code', t.files.code],
            ['document', t.files.docs],
          ] as Array<[FileFilter, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[34px] ${
                filter === key
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[var(--chikha-text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.files.search}
            className="w-full ps-9 pe-3 py-2 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[#A855F7] min-h-[38px]"
          />
        </div>
      </div>

      {uploadError && (
        <div className="mx-3 sm:mx-5 mt-3 px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between">
          <span>{uploadError}</span>
          <button type="button" onClick={() => setUploadError(null)} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Content split */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] flex items-start gap-2.5 text-xs text-[var(--chikha-text-secondary)]">
          <Info className="w-4 h-4 text-[#A855F7] shrink-0 mt-0.5" />
          <span>
            Upload official CHIKHA AI logo/icon assets (for example named <code className="font-mono text-[#EC4899]">chikha-logo.png</code>) or project files here to inspect, attach in Chat, or apply as your header mark.
          </span>
        </div>

        {filteredFiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--chikha-border)] bg-[var(--chikha-bg-card)]/50 p-8 sm:p-12 text-center space-y-3">
            <p className="text-sm text-[var(--chikha-text-secondary)] max-w-md mx-auto">
              {t.files.empty}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>{t.files.upload}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredFiles.map((file) => {
                const isSelected = file.id === selectedFile?.id;
                return (
                  <div
                    key={file.id}
                    className={`rounded-2xl p-3.5 border transition-colors ${
                      isSelected
                        ? 'bg-[var(--chikha-bg-card-hover)] border-[#EC4899]/60'
                        : 'bg-[var(--chikha-bg-card)] border-[var(--chikha-border)] hover:border-[#A855F7]/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedFileId(file.id)}
                      className="w-full text-start flex items-start gap-3 mb-3"
                    >
                      {file.kind === 'image' && file.dataUrl ? (
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[var(--chikha-border)]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] flex items-center justify-center shrink-0">
                          {file.kind === 'code' ? (
                            <FileCode2 className="w-5 h-5 text-[#A855F7]" />
                          ) : file.kind === 'image' ? (
                            <FileImage className="w-5 h-5 text-[#EC4899]" />
                          ) : (
                            <FileText className="w-5 h-5 text-[#EC4899]" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--chikha-text-primary)] truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-[var(--chikha-text-muted)] tabular-nums mt-0.5">
                          {formatBytes(file.size)} · {file.source}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--chikha-border)]/60">
                      <button
                        type="button"
                        onClick={() => handleSendToChat(file)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#9333EA]/15 text-[#C084FC] hover:bg-[#9333EA]/25 text-xs font-medium inline-flex items-center gap-1 min-h-[34px]"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>{t.files.attachToChat}</span>
                      </button>
                      {file.content !== undefined && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenInCode(
                              file.content || '',
                              file.language || 'text',
                              file.name,
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-xs text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1 min-h-[34px]"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>{t.files.openInCode}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownload(file)}
                        aria-label={t.files.download}
                        className="p-2 rounded-lg hover:bg-white/5 text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteFile(file.id);
                          if (selectedFileId === file.id) setSelectedFileId(null);
                        }}
                        aria-label={t.files.delete}
                        className="p-2 rounded-lg hover:bg-rose-500/15 text-[var(--chikha-text-muted)] hover:text-rose-400 ms-auto min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* File Inspector */}
            <div className="lg:col-span-5 rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-4">
              {selectedFile ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--chikha-border)]">
                    <div className="min-w-0">
                      <h3 className="text-sm font-display font-semibold text-[var(--chikha-text-primary)] truncate">
                        {selectedFile.name}
                      </h3>
                      <p className="text-[11px] text-[var(--chikha-text-muted)] tabular-nums">
                        {selectedFile.mimeType} · {formatBytes(selectedFile.size)}
                      </p>
                    </div>
                  </div>

                  {selectedFile.kind === 'image' && selectedFile.dataUrl ? (
                    <div className="space-y-3">
                      <div className="rounded-xl overflow-hidden border border-[var(--chikha-border)] bg-black/30 p-3 flex items-center justify-center">
                        <img
                          src={selectedFile.dataUrl}
                          alt={selectedFile.name}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[260px] object-contain"
                        />
                      </div>
                      {(selectedFile.mimeType === 'image/svg+xml' ||
                        selectedFile.name.toLowerCase().endsWith('.svg')) &&
                        selectedFile.content !== undefined && (() => {
                          const svgCheck = validateSvgContent(selectedFile.content);
                          return (
                            <div
                              className={`p-3 rounded-xl border text-xs space-y-1 ${
                                svgCheck.valid
                                  ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                                  : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                              }`}
                            >
                              <div className="font-semibold">
                                {svgCheck.valid ? 'SVG Syntax Valid' : 'SVG Validation Error'}
                              </div>
                              {svgCheck.issues.map((iss, i) => (
                                <div key={`i_${i}`}>• {iss}</div>
                              ))}
                              {svgCheck.warnings.map((w, i) => (
                                <div key={`w_${i}`} className="text-amber-300">• {w}</div>
                              ))}
                            </div>
                          );
                        })()}
                    </div>
                  ) : selectedFile.content !== undefined ? (
                    <pre className="p-3 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] overflow-auto max-h-[360px] whitespace-pre-wrap">
                      {selectedFile.content}
                    </pre>
                  ) : (
                    <p className="text-xs text-[var(--chikha-text-secondary)] py-6 text-center">
                      Binary document ready to attach to Chat or download.
                    </p>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[var(--chikha-text-muted)]">
                  Select a file to inspect its contents.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create File Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <form
            onSubmit={handleCreateFile}
            className="w-full max-w-lg rounded-2xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-semibold text-[var(--chikha-text-primary)]">
                {t.files.newFile}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-[var(--chikha-text-muted)] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
                Filename
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="example.html"
                className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] focus:outline-none focus:border-[#A855F7]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--chikha-text-secondary)]">
                Content
              </label>
              <textarea
                rows={7}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Paste code or notes..."
                className="w-full px-3 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] focus:outline-none focus:border-[#A855F7]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-secondary)] min-h-[40px]"
              >
                {t.chat.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white text-xs font-semibold min-h-[40px]"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
