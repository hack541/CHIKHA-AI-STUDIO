import React, { useEffect, useState } from 'react';
import { Check, Download, ImageOff, Maximize2, X } from 'lucide-react';
import { GeneratedImageMeta } from '../types/studio';
import { getGeneratedImageRecord, getGeneratedImageUrl } from '../services/imageDbService';
import { downloadBinaryFile } from '../services/outputService';

interface GeneratedImageCardProps {
  meta: GeneratedImageMeta;
  isAr: boolean;
}

function getExtFromMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('webp')) return 'webp';
  return 'png';
}

export const GeneratedImageCard: React.FC<GeneratedImageCardProps> = ({ meta, isAr }) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getGeneratedImageUrl(meta.id)
      .then((url) => {
        if (!active) return;
        setImageUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setImageUrl(null);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [meta.id]);

  const handleDownload = async () => {
    setDownloadError(false);
    const rec = await getGeneratedImageRecord(meta.id);
    if (!rec) {
      setDownloadError(true);
      return;
    }
    const ext = getExtFromMime(rec.mimeType || meta.mimeType);
    const stamp = new Date(meta.createdAt || Date.now())
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-');
    const filename = `chikha_image_${stamp}.${ext}`;
    const result = await downloadBinaryFile(filename, rec.blob);
    if (result.ok) {
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 1800);
    } else {
      setDownloadError(true);
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-sm h-52 rounded-2xl bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] animate-pulse flex items-center justify-center text-xs text-[var(--chikha-text-muted)]">
        {isAr ? 'جاري تحميل الصورة...' : 'Loading image...'}
      </div>
    );
  }

  if (!imageUrl) {
    return (
      <div className="w-full max-w-sm p-4 rounded-2xl bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] flex items-center gap-2.5 text-xs text-[var(--chikha-text-muted)]">
        <ImageOff className="w-4 h-4 shrink-0" />
        <span>
          {isAr
            ? 'هذه الصورة لم تعد محفوظة محلياً على هذا الجهاز.'
            : 'This image is no longer stored locally on this device.'}
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="w-full max-w-sm rounded-2xl overflow-hidden border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)] shadow-sm">
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="relative block w-full group focus:outline-none"
          aria-label={isAr ? 'معاينة الصورة بالحجم الكامل' : 'Preview full image'}
        >
          <img
            src={imageUrl}
            alt={meta.prompt}
            className="w-full max-h-96 object-contain bg-[#0b0914]"
          />
          <span className="absolute top-2 end-2 w-8 h-8 rounded-lg bg-black/60 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
            <Maximize2 className="w-3.5 h-3.5" />
          </span>
        </button>

        <div className="p-2.5 flex items-center justify-between gap-2 border-t border-[var(--chikha-border)]">
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--chikha-text-secondary)] truncate">
              {meta.prompt}
            </p>
            <span className="text-[10px] font-mono text-[var(--chikha-text-muted)]">
              {meta.aspectRatio}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--chikha-bg-elevated)] hover:bg-[var(--chikha-accent-soft)] border border-[var(--chikha-border)] text-[11px] font-medium text-[var(--chikha-text-primary)] shrink-0 transition-colors"
          >
            {downloaded ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isAr ? 'تم' : 'Saved'}</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تنزيل' : 'Download'}</span>
              </>
            )}
          </button>
        </div>

        {downloadError && (
          <div className="px-2.5 pb-2 text-[10.5px] text-rose-400">
            {isAr ? 'تعذّر تنزيل الصورة.' : 'Could not download image.'}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="pt-safe px-4 py-3 flex items-center justify-between gap-2 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs text-white/80 truncate">{meta.prompt}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-medium"
              >
                {downloaded ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isAr ? 'تنزيل' : 'Download'}</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 flex items-center justify-center p-3 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageUrl}
              alt={meta.prompt}
              className="max-w-full max-h-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </>
  );
};
