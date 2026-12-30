import React, { useState } from 'react';
import { Code2, Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react';
import { TranslationBundle } from '../i18n/translations';
import { WorkspaceFile } from '../types/studio';
import { buildPreviewHtmlDocument, DEFAULT_PREVIEW_HTML, isPreviewableLanguage } from '../services/storageService';

interface PreviewScreenProps {
  previewHtml: string;
  onUpdatePreviewHtml: (html: string) => void;
  files: WorkspaceFile[];
  onEditInCode: (code: string, language: string) => void;
  t: TranslationBundle;
}

type ViewportSize = 'mobile' | 'tablet' | 'desktop';

export const PreviewScreen: React.FC<PreviewScreenProps> = ({
  previewHtml,
  onUpdatePreviewHtml,
  files,
  onEditInCode,
  t,
}) => {
  const [viewport, setViewport] = useState<ViewportSize>('mobile');
  const [refreshKey, setRefreshKey] = useState(0);

  const previewableFiles = files.filter(
    (f) => f.kind === 'code' && f.content && isPreviewableLanguage(f.language || 'text'),
  );

  const frameWidthClass =
    viewport === 'mobile'
      ? 'w-full max-w-[390px]'
      : viewport === 'tablet'
        ? 'w-full max-w-[768px]'
        : 'w-full';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--chikha-border)] bg-[var(--chikha-bg-secondary)]/70 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-display font-semibold text-[var(--chikha-text-primary)] whitespace-nowrap">
            {t.preview.title}
          </h2>

          {previewableFiles.length > 0 && (
            <select
              aria-label="Select preview file"
              onChange={(e) => {
                const chosen = previewableFiles.find((f) => f.id === e.target.value);
                if (chosen && chosen.content) {
                  onUpdatePreviewHtml(
                    buildPreviewHtmlDocument(chosen.content, chosen.language || 'html'),
                  );
                  setRefreshKey((k) => k + 1);
                }
              }}
              defaultValue=""
              className="max-w-[170px] px-2.5 py-1.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] text-xs text-[var(--chikha-text-secondary)] focus:outline-none focus:border-[#A855F7]"
            >
              <option value="" disabled>
                Load saved HTML/SVG...
              </option>
              {previewableFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Viewport segmented control */}
          <div className="flex items-center p-0.5 rounded-xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)]">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label={t.preview.mobile}
              title={t.preview.mobile}
              className={`min-h-[34px] min-w-[36px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                viewport === 'mobile'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t.preview.mobile}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              aria-label={t.preview.tablet}
              title={t.preview.tablet}
              className={`min-h-[34px] min-w-[36px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                viewport === 'tablet'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t.preview.tablet}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label={t.preview.desktop}
              title={t.preview.desktop}
              className={`min-h-[34px] min-w-[36px] px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                viewport === 'desktop'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t.preview.desktop}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            aria-label={t.preview.refresh}
            title={t.preview.refresh}
            className="min-h-[36px] min-w-[36px] px-2.5 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)] inline-flex items-center justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onEditInCode(previewHtml, 'html')}
            className="min-h-[36px] px-3 rounded-xl border border-[var(--chikha-border)] bg-[var(--chikha-bg-card)] text-xs font-medium text-[var(--chikha-text-primary)] hover:border-[#A855F7]/50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Code2 className="w-3.5 h-3.5 text-[#EC4899]" />
            <span>{t.preview.editCode}</span>
          </button>
        </div>
      </div>

      {/* Sandboxed Canvas */}
      <div className="flex-1 overflow-auto p-3 sm:p-6 flex flex-col items-center justify-start bg-[var(--chikha-bg-main)]">
        <div
          className={`${frameWidthClass} flex-1 min-h-[460px] rounded-2xl overflow-hidden border border-[var(--chikha-border)] bg-[#08060D] shadow-2xl transition-all duration-200 flex flex-col`}
        >
          <div className="px-3 py-1.5 bg-[var(--chikha-bg-card)] border-b border-[var(--chikha-border)] flex items-center justify-between text-[11px] text-[var(--chikha-text-muted)]">
            <span className="truncate">{t.preview.emptyNote}</span>
            {previewHtml !== DEFAULT_PREVIEW_HTML && (
              <button
                type="button"
                onClick={() => {
                  onUpdatePreviewHtml(DEFAULT_PREVIEW_HTML);
                  setRefreshKey((k) => k + 1);
                }}
                className="text-[#EC4899] hover:underline shrink-0 ms-2"
              >
                Reset
              </button>
            )}
          </div>
          <iframe
            key={refreshKey}
            title="CHIKHA AI Live Preview"
            sandbox="allow-scripts"
            srcDoc={previewHtml}
            className="w-full flex-1 bg-white border-0"
          />
        </div>
      </div>
    </div>
  );
};
