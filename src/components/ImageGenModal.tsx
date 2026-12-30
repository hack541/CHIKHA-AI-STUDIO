import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Download,
  ImagePlus,
  Loader2,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GeneratedImageMeta,
  RouterApiEntry,
  RouterLogEntry,
} from '../types/studio';
import {
  IMAGE_ASPECT_RATIOS,
  ImageAspectRatio,
  generateRoutedImage,
  getImageGenerationAvailability,
} from '../services/imageGenService';
import { getGeneratedImageRecord, getGeneratedImageUrl } from '../services/imageDbService';
import { downloadBinaryFile } from '../services/outputService';

interface ImageGenModalProps {
  apis: RouterApiEntry[];
  isAr: boolean;
  onClose: () => void;
  onSavedToChat: (meta: GeneratedImageMeta) => void;
  onUpdateApi: (apiId: string, patch: Partial<RouterApiEntry>) => void;
  onAddLog: (entry: RouterLogEntry) => void;
  onOpenSettings: () => void;
}

export const ImageGenModal: React.FC<ImageGenModalProps> = ({
  apis,
  isAr,
  onClose,
  onSavedToChat,
  onUpdateApi,
  onAddLog,
  onOpenSettings,
}) => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [coolingRetryAt, setCoolingRetryAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [previewMeta, setPreviewMeta] = useState<GeneratedImageMeta | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const availability = getImageGenerationAvailability(apis);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isGenerating) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      abortRef.current?.abort();
    };
  }, [isGenerating, onClose]);

  useEffect(() => {
    if (!coolingRetryAt) return;
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [coolingRetryAt]);

  const cooldownSec = coolingRetryAt
    ? Math.max(0, Math.ceil((coolingRetryAt - nowTick) / 1000))
    : 0;

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!availability.hasAnyCapable || isGenerating || !prompt.trim()) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorText(null);
    setCoolingRetryAt(null);
    setDownloaded(false);

    const result = await generateRoutedImage({
      apis,
      prompt: prompt.trim(),
      aspectRatio,
      signal: controller.signal,
      onUpdateApi,
      onLog: onAddLog,
    });

    setIsGenerating(false);

    if (result.ok && result.meta) {
      setPreviewMeta(result.meta);
      const url = await getGeneratedImageUrl(result.meta.id);
      setPreviewUrl(url);
      onSavedToChat(result.meta);
      return;
    }

    if (result.allCooling && result.earliestRetryAt) {
      setCoolingRetryAt(result.earliestRetryAt);
      setNowTick(Date.now());
    }
    setErrorText(isAr ? result.errorAr || 'تعذّر توليد الصورة.' : result.errorEn || 'Failed to generate image.');
  };

  const handleDownloadPreview = async () => {
    if (!previewMeta) return;
    const rec = await getGeneratedImageRecord(previewMeta.id);
    if (!rec) return;
    const ext = rec.mimeType.includes('jpeg') ? 'jpg' : rec.mimeType.includes('webp') ? 'webp' : 'png';
    const stamp = new Date(previewMeta.createdAt)
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-');
    const res = await downloadBinaryFile(`chikha_image_${stamp}.${ext}`, rec.blob);
    if (res.ok) {
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'توليد صورة' : 'Generate Image'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => {
        if (!isGenerating) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--chikha-bg-card)] border border-[var(--chikha-border)] shadow-2xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-[var(--chikha-border)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7C3AED]/20 to-[#EC4899]/20 border border-[#8B5CF6]/30 flex items-center justify-center shrink-0">
              <ImagePlus className="w-4 h-4 text-[#EC4899]" />
            </span>
            <h3 className="text-sm sm:text-base font-bold text-[var(--chikha-text-primary)] truncate">
              {isAr ? 'توليد صورة' : 'Generate Image'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isGenerating) abortRef.current?.abort();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-xl text-[var(--chikha-text-secondary)] hover:bg-[var(--chikha-bg-elevated)] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="p-5 space-y-4">
          {!availability.hasAnyCapable ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-[var(--chikha-text-primary)] leading-relaxed">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? 'لم يتم العثور على موديل يدعم توليد الصور في مفاتيحك الحالية. قد يتطلب توليد الصور خطة مدفوعة أو تحديث قائمة الموديلات من الإعدادات.'
                    : 'No image-generation model was detected on your enabled APIs. Image generation may require a paid plan or refreshing your models in Settings.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] hover:border-[var(--chikha-accent)] text-xs font-semibold text-[var(--chikha-text-primary)]"
              >
                <Settings className="w-3.5 h-3.5 text-[var(--chikha-accent-2)]" />
                <span>{isAr ? 'فتح الإعدادات' : 'Open Settings'}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--chikha-text-primary)] block">
                  {isAr ? 'وصف الصورة (Prompt)' : 'Image prompt'}
                </label>
                <textarea
                  rows={3}
                  value={prompt}
                  disabled={isGenerating}
                  onChange={(e) => setPrompt(e.target.value)}
                  dir="auto"
                  placeholder={
                    isAr
                      ? 'مثال: منظر غروب هادئ في سيدي بوسعيد بألوان زرقاء وبيضاء دافئة...'
                      : 'e.g. A peaceful sunset over Sidi Bou Said with warm blue and white tones...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--chikha-bg-main)] border border-[var(--chikha-border)] text-sm text-[var(--chikha-text-primary)] placeholder:text-[var(--chikha-text-muted)] focus:outline-none focus:border-[var(--chikha-accent)] disabled:opacity-60 leading-relaxed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--chikha-text-primary)] block">
                  {isAr ? 'الأبعاد (Aspect Ratio)' : 'Aspect Ratio'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {IMAGE_ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setAspectRatio(ratio)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors ${
                        aspectRatio === ratio
                          ? 'bg-[var(--chikha-accent-soft)] border-[var(--chikha-accent)] text-[var(--chikha-text-primary)]'
                          : 'bg-[var(--chikha-bg-main)] border-[var(--chikha-border)] text-[var(--chikha-text-secondary)]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {errorText && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-[var(--chikha-text-primary)]">
              {coolingRetryAt && cooldownSec > 0 ? (
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 leading-relaxed">
                <div>{errorText}</div>
                {coolingRetryAt && cooldownSec > 0 && (
                  <div className="font-mono text-[11px] text-amber-400 tabular-nums">
                    {isAr ? `إعادة المحاولة متاحة بعد ${cooldownSec} ثانية` : `Retry in ${cooldownSec}s`}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Preview once generated */}
          {previewUrl && previewMeta && (
            <div className="rounded-2xl overflow-hidden border border-[var(--chikha-border)] bg-[var(--chikha-bg-main)]">
              <img
                src={previewUrl}
                alt={previewMeta.prompt}
                className="w-full max-h-72 object-contain bg-[#0b0914]"
              />
              <div className="p-3 flex items-center justify-between gap-2 border-t border-[var(--chikha-border)]">
                <span className="text-[11px] text-emerald-400 font-medium">
                  {isAr ? 'تم حفظ الصورة في المحادثة' : 'Saved to chat history'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownloadPreview()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-primary)]"
                >
                  {downloaded ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{downloaded ? (isAr ? 'تم' : 'Saved') : isAr ? 'تنزيل' : 'Download'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                if (isGenerating) abortRef.current?.abort();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border border-[var(--chikha-border)] text-xs font-medium text-[var(--chikha-text-secondary)] hover:text-[var(--chikha-text-primary)]"
            >
              {previewMeta ? (isAr ? 'تم' : 'Done') : isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={!availability.hasAnyCapable || isGenerating || !prompt.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-95 transition-opacity"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري التوليد...' : 'Generating...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{isAr ? 'توليد الصورة' : 'Generate'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
