import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FilePlus,
  MessageSquare,
  Save,
} from 'lucide-react';
import { TranslationBundle } from '../i18n/translations';
import { WorkspaceFile } from '../types/studio';
import {
  extensionForLanguage,
  isPreviewableLanguage,
} from '../services/storageService';

interface CodeScreenProps {
  codeValue: string;
  codeLanguage: string;
  codeFilename: string;
  onChangeCode: (code: string) => void;
  onChangeLanguage: (lang: string) => void;
  onChangeFilename: (name: string) => void;
  files: WorkspaceFile[];
  onSaveToFiles: (name: string, code: string, language: string) => void;
  onSendToPreview: (code: string, language: string) => void;
  onAskAiToReview: (code: string, language: string, filename: string) => void;
  t: TranslationBundle;
}

const LANGUAGES = [
  'html',
  'typescript',
  'tsx',
  'javascript',
  'css',
  'python',
  'json',
  'svg',
  'markdown',
  'sql',
  'text',
];

export const CodeScreen: React.FC<CodeScreenProps> = ({
  codeValue,
  codeLanguage,
  codeFilename,
  onChangeCode,
  onChangeLanguage,
  onChangeFilename,
  files,
  onSaveToFiles,
  onSendToPreview,
  onAskAiToReview,
  t,
}) => {
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const codeFiles = files.filter((f) => f.kind === 'code' || f.kind === 'document');
  const lineCount = Math.max(codeValue.split('\n').length, 1);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSave = () => {
    const finalName =
      codeFilename.trim() || `snippet.${extensionForLanguage(codeLanguage)}`;
    onSaveToFiles(finalName, codeValue, codeLanguage);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleDownload = () => {
    const finalName =
      codeFilename.trim() || `snippet.${extensionForLanguage(codeLanguage)}`;
    const url = URL.createObjectURL(new Blob([codeValue], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleNewSnippet = () => {
    onChangeFilename('snippet.html');
    onChangeLanguage('html');
    onChangeCode(
      '<!-- Write or paste code here -->\n<div style="padding:24px;color:#F5F2FB;background:#171222;border-radius:16px;">\n  <h2>CHIKHA AI STUDIO 2027</h2>\n  <p>Edit this HTML and tap Preview.</p>\n</div>',
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--chikha-border)] bg-[var(--chikha-bg-secondary)]/70 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <input
            type="text"
            value={codeFilename}
            onChange={(e) => onChangeFilename(e.target.value)}
            aria-label="Filename"
            className="w-36 sm:w-44 px-2.5 py-1.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] font-mono text-xs text-[var(--chikha-text-primary)] focus:outline-none focus:border-[#A855F7] min-h-[36px]"
          />
          <select
            value={codeLanguage}
            onChange={(e) => onChangeLanguage(e.target.value)}
            aria-label="Code language"
            className="px-2.5 py-1.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] focus:outline-none focus:border-[#A855F7] min-h-[36px]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          {codeFiles.length > 0 && (
            <select
              aria-label="Load saved code file"
              defaultValue=""
              onChange={(e) => {
                const chosen = codeFiles.find((f) => f.id === e.target.value);
                if (chosen) {
                  onChangeFilename(chosen.name);
                  onChangeLanguage(chosen.language || 'text');
                  onChangeCode(chosen.content || '');
                }
              }}
              className="max-w-[160px] px-2.5 py-1.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] focus:outline-none focus:border-[#A855F7] min-h-[36px]"
            >
              <option value="" disabled>
                Open file...
              </option>
              {codeFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleNewSnippet}
            className="min-h-[36px] px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.code.newSnippet}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[36px] px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.chat.copied : t.code.copy}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[36px] px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-primary)] hover:border-[#A855F7]/50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5 text-[#A855F7]" />}
            <span>{savedNotice ? t.code.saved : t.code.saveToFiles}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            aria-label={t.code.download}
            className="min-h-[36px] min-w-[36px] px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center justify-center"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {isPreviewableLanguage(codeLanguage) && (
            <button
              type="button"
              onClick={() => onSendToPreview(codeValue, codeLanguage)}
              className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t.code.sendToPreview}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAskAiToReview(codeValue, codeLanguage, codeFilename)}
            className="min-h-[36px] px-3 rounded-xl bg-[#9333EA]/20 border border-[#A855F7]/40 text-xs font-medium text-[#E9D5FF] hover:bg-[#9333EA]/30 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#EC4899]" />
            <span className="hidden md:inline">{t.code.askAi}</span>
          </button>
        </div>
      </div>

      {/* Editor Surface */}
      <div className="flex-1 min-h-0 p-3 sm:p-5 overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 rounded-2xl border border-[var(--chikha-border)] bg-[#09070F] overflow-hidden flex">
          {/* Line Numbers */}
          <div
            aria-hidden="true"
            className="select-none py-4 px-3 text-end font-mono text-xs leading-6 text-[#6D6185] bg-[#0F0B18] border-e border-[var(--chikha-border)] overflow-hidden tabular-nums shrink-0"
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
          <textarea
            value={codeValue}
            onChange={(e) => onChangeCode(e.target.value)}
            spellCheck={false}
            placeholder={t.code.empty}
            className="flex-1 w-full h-full p-4 bg-transparent font-mono text-[13px] leading-6 text-[#F2ECFC] placeholder:text-[#6D6185] focus:outline-none resize-none overflow-auto"
          />
        </div>
      </div>
    </div>
  );
};
