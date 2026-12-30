import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Monitor,
  RotateCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  buildCodeFilename,
  downloadTextFile,
  getFileMetaForLanguage,
} from '../services/outputService';

interface HtmlPreviewModalProps {
  language: string;
  code: string;
  isAr: boolean;
  onClose: () => void;
}

function buildSandboxedSrcDoc(language: string, code: string): string {
  const lang = (language || 'html').trim().toLowerCase();
  if (lang === 'svg') {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SVG Preview</title>
  <style>
    html, body {
      margin: 0;
      padding: 16px;
      min-height: 100vh;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f8fafc;
      background-image:
        linear-gradient(45deg, #e2e8f0 25%, transparent 25%),
        linear-gradient(-45deg, #e2e8f0 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #e2e8f0 75%),
        linear-gradient(-45deg, transparent 75%, #e2e8f0 75%);
      background-size: 20px 20px;
      background-position: 0 0, 0 10px, 10px -10px, -10px 0;
    }
    svg {
      max-width: 100%;
      max-height: calc(100vh - 32px);
      height: auto;
    }
  </style>
</head>
<body>
${code}
</body>
</html>`;
  }

  const trimmed = code.trim();
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return code;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Preview</title>
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
  </style>
</head>
<body>
${code}
</body>
</html>`;
}

export const HtmlPreviewModal: React.FC<HtmlPreviewModalProps> = ({
  language,
  code,
  isAr,
  onClose,
}) => {
  const [reloadKey, setReloadKey] = useState(0);
  const [viewportMode, setViewportMode] = useState<'full' | 'mobile'>('full');
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const srcDoc = useMemo(() => buildSandboxedSrcDoc(language, code), [language, code]);
  const normalizedLang = (language || 'html').trim().toLowerCase() === 'svg' ? 'svg' : 'html';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  const handleDownload = async () => {
    const { mime } = getFileMetaForLanguage(normalizedLang);
    const filename = buildCodeFilename(normalizedLang, 1);
    const result = await downloadTextFile(filename, code, mime);
    if (result.ok) {
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'معاينة حية معزولة' : 'Sandboxed live preview'}
    >
      {/* Top Toolbar */}
      <div className="pt-safe px-3 sm:px-5 bg-[var(--chikha-bg-card)] border-b border-[var(--chikha-border)] shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-medium text-emerald-400 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{normalizedLang.toUpperCase()}</span>
            </span>
            <span className="text-xs font-medium text-[var(--chikha-text-primary)] truncate">
              {isAr ? 'معاينة حية' : 'Live Preview'}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Viewport Width Toggle */}
            <div className="hidden sm:flex items-center rounded-lg border border-[var(--chikha-border)] overflow-hidden me-1">
              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                title={isAr ? 'عرض جوال (375px)' : 'Mobile width (375px)'}
                aria-label={isAr ? 'عرض جوال' : 'Mobile width'}
                className={`p-1.5 transition-colors ${
                  viewportMode === 'mobile'
                    ? 'bg-[var(--chikha-accent)] text-white'
                    : 'text-[var(--chikha-text-secondary)] hover:bg-[var(--chikha-bg-elevated)]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('full')}
                title={isAr ? 'عرض كامل' : 'Full width'}
                aria-label={isAr ? 'عرض كامل' : 'Full width'}
                className={`p-1.5 transition-colors ${
                  viewportMode === 'full'
                    ? 'bg-[var(--chikha-accent)] text-white'
                    : 'text-[var(--chikha-text-secondary)] hover:bg-[var(--chikha-bg-elevated)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title={isAr ? 'إعادة تحميل' : 'Reload'}
              aria-label={isAr ? 'إعادة تحميل' : 'Reload'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleDownload()}
              title={isAr ? 'تنزيل الملف' : 'Download file'}
              aria-label={isAr ? 'تنزيل الملف' : 'Download file'}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
            >
              {downloaded ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {downloaded ? (isAr ? 'تم' : 'Saved') : isAr ? 'تنزيل' : 'Download'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              title={isAr ? 'نسخ الكود' : 'Copy code'}
              aria-label={isAr ? 'نسخ الكود' : 'Copy code'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] hover:bg-[var(--chikha-bg-elevated)] transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              title={isAr ? 'إغلاق' : 'Close'}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--chikha-text-secondary)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Sandboxed Frame Container — strictly opaque origin (scripts only) */}
      <div className="flex-1 min-h-0 flex justify-center overflow-hidden p-2 sm:p-4 bg-[#0b0914]">
        <iframe
          key={reloadKey}
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          title={isAr ? 'معاينة HTML معزولة' : 'Sandboxed HTML preview'}
          className={`h-full bg-white rounded-xl border border-white/10 shadow-2xl transition-[width] duration-200 ${
            viewportMode === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
          }`}
        />
      </div>

      {/* Footer Isolation Notice */}
      <div className="pb-safe px-4 bg-[var(--chikha-bg-card)] border-t border-[var(--chikha-border)] shrink-0">
        <div className="py-2 flex items-center justify-center gap-1.5 text-[11px] text-[var(--chikha-text-muted)] text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>
            {isAr
              ? 'معزول أمنياً — الكود المعروض لا يمكنه الوصول إلى المفاتيح أو التخزين المحلي.'
              : 'Sandboxed — previewed code cannot access API keys, cookies, or local storage.'}
          </span>
        </div>
      </div>
    </div>
  );
};
