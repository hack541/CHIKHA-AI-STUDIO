import { ChatAttachment } from '../types/studio';
import { createId } from './storageService';

export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
const MAX_IMAGE_RAW_BYTES = 10 * 1024 * 1024; // 10 MB before compression
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_AUDIO_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_TEXT_BYTES = 1024 * 1024; // 1 MB
const MAX_TEXT_CHARS = 40_000;
const MAX_IMAGE_DIM = 1600;

export interface InputProcessError {
  messageAr: string;
  messageEn: string;
}

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'xml', 'yaml', 'yml',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java',
  'kt', 'swift', 'c', 'cpp', 'h', 'hpp', 'cs', 'php', 'sql', 'html',
  'htm', 'css', 'scss', 'sh', 'bash', 'zsh', 'ini', 'toml', 'log', 'env',
  'svg', 'gitignore', 'dockerfile',
]);

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read text file'));
    reader.readAsText(file, 'utf-8');
  });
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx === -1 ? dataUrl : dataUrl.slice(idx + 1);
}

async function compressImageIfNeeded(
  file: File,
): Promise<{ mimeType: string; dataBase64: string; previewUrl: string; size: number }> {
  const originalDataUrl = await readAsDataUrl(file);
  const mime = file.type || 'image/jpeg';

  // Skip canvas re-encoding for tiny images or animated GIFs
  if (file.size <= 350 * 1024 || mime === 'image/gif') {
    return {
      mimeType: mime,
      dataBase64: stripDataUrlPrefix(originalDataUrl),
      previewUrl: originalDataUrl,
      size: file.size,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
          const ratio = Math.min(MAX_IMAGE_DIM / width, MAX_IMAGE_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            mimeType: mime,
            dataBase64: stripDataUrlPrefix(originalDataUrl),
            previewUrl: originalDataUrl,
            size: file.size,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const targetMime = mime === 'image/png' && file.size < 1.5 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
        const compressedUrl = canvas.toDataURL(targetMime, targetMime === 'image/jpeg' ? 0.82 : undefined);
        const b64 = stripDataUrlPrefix(compressedUrl);
        const approxBytes = Math.ceil((b64.length * 3) / 4);
        resolve({
          mimeType: targetMime,
          dataBase64: b64,
          previewUrl: compressedUrl,
          size: approxBytes,
        });
      } catch {
        resolve({
          mimeType: mime,
          dataBase64: stripDataUrlPrefix(originalDataUrl),
          previewUrl: originalDataUrl,
          size: file.size,
        });
      }
    };
    img.onerror = () => {
      resolve({
        mimeType: mime,
        dataBase64: stripDataUrlPrefix(originalDataUrl),
        previewUrl: originalDataUrl,
        size: file.size,
      });
    };
    img.src = originalDataUrl;
  });
}

function getExtension(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export async function processSelectedFile(
  file: File,
): Promise<{ attachment?: ChatAttachment; error?: InputProcessError }> {
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  // 1. Images
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif'].includes(ext)) {
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      return {
        error: {
          messageAr: `حجم الصورة "${file.name}" كبير برشا (الحد الأقصى 10 MB).`,
          messageEn: `Image "${file.name}" is too large (max 10 MB).`,
        },
      };
    }
    try {
      const processed = await compressImageIfNeeded(file);
      return {
        attachment: {
          id: createId('att'),
          kind: 'image',
          name: file.name || 'image.jpg',
          mimeType: processed.mimeType,
          size: processed.size,
          dataBase64: processed.dataBase64,
          previewUrl: processed.previewUrl,
        },
      };
    } catch {
      return {
        error: {
          messageAr: `تعذّر قراءة الصورة "${file.name}".`,
          messageEn: `Failed to read image "${file.name}".`,
        },
      };
    }
  }

  // 2. PDF files
  if (mime === 'application/pdf' || ext === 'pdf') {
    if (file.size > MAX_PDF_BYTES) {
      return {
        error: {
          messageAr: `حجم ملف PDF "${file.name}" كبير برشا (الحد الأقصى 10 MB).`,
          messageEn: `PDF "${file.name}" is too large (max 10 MB).`,
        },
      };
    }
    try {
      const dataUrl = await readAsDataUrl(file);
      return {
        attachment: {
          id: createId('att'),
          kind: 'pdf',
          name: file.name || 'document.pdf',
          mimeType: 'application/pdf',
          size: file.size,
          dataBase64: stripDataUrlPrefix(dataUrl),
        },
      };
    } catch {
      return {
        error: {
          messageAr: `تعذّر قراءة ملف PDF "${file.name}".`,
          messageEn: `Failed to read PDF "${file.name}".`,
        },
      };
    }
  }

  // 3. Audio files (uploaded directly)
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'webm', 'aac', 'flac'].includes(ext)) {
    if (file.size > MAX_AUDIO_BYTES) {
      return {
        error: {
          messageAr: `حجم الملف الصوتي "${file.name}" كبير برشا (الحد الأقصى 12 MB).`,
          messageEn: `Audio file "${file.name}" is too large (max 12 MB).`,
        },
      };
    }
    try {
      const dataUrl = await readAsDataUrl(file);
      return {
        attachment: {
          id: createId('att'),
          kind: 'audio',
          name: file.name || 'audio.webm',
          mimeType: mime || 'audio/webm',
          size: file.size,
          dataBase64: stripDataUrlPrefix(dataUrl),
        },
      };
    } catch {
      return {
        error: {
          messageAr: `تعذّر قراءة الملف الصوتي "${file.name}".`,
          messageEn: `Failed to read audio file "${file.name}".`,
        },
      };
    }
  }

  // 4. Text / code / structured documents
  if (mime.startsWith('text/') || mime === 'application/json' || TEXT_EXTENSIONS.has(ext)) {
    if (file.size > MAX_TEXT_BYTES) {
      return {
        error: {
          messageAr: `حجم الملف النصي "${file.name}" كبير برشا (الحد الأقصى 1 MB).`,
          messageEn: `Text file "${file.name}" is too large (max 1 MB).`,
        },
      };
    }
    try {
      const rawText = await readAsText(file);
      const clipped =
        rawText.length > MAX_TEXT_CHARS
          ? `${rawText.slice(0, MAX_TEXT_CHARS)}\n\n[Truncated — original file exceeded ${MAX_TEXT_CHARS} chars]`
          : rawText;
      return {
        attachment: {
          id: createId('att'),
          kind: 'text',
          name: file.name || 'document.txt',
          mimeType: mime || 'text/plain',
          size: file.size,
          textContent: clipped,
        },
      };
    } catch {
      return {
        error: {
          messageAr: `تعذّر قراءة الملف النصي "${file.name}".`,
          messageEn: `Failed to read text file "${file.name}".`,
        },
      };
    }
  }

  return {
    error: {
      messageAr: `نوع الملف "${file.name}" غير مدعوم. الأنواع المقبولة: صور، PDF، نصوص، كود، وصوت.`,
      messageEn: `Unsupported file type "${file.name}". Supported: images, PDF, text/code, and audio.`,
    },
  };
}

export async function audioBlobToAttachment(
  blob: Blob,
  mimeType: string,
  durationSec: number,
): Promise<{ attachment?: ChatAttachment; error?: InputProcessError }> {
  if (!blob || blob.size === 0) {
    return {
      error: {
        messageAr: 'التسجيل فارغ. عاود جرّب وتكلّم بصوت واضح.',
        messageEn: 'Recording is empty. Please try speaking again.',
      },
    };
  }
  if (blob.size > MAX_AUDIO_BYTES) {
    return {
      error: {
        messageAr: 'التسجيل الصوتي طويل برشا (الحد الأقصى 12 MB).',
        messageEn: 'Voice recording is too large (max 12 MB).',
      },
    };
  }

  try {
    const cleanMime = (mimeType || blob.type || 'audio/webm').split(';')[0].trim();
    const ext =
      cleanMime.includes('mp4') || cleanMime.includes('m4a')
        ? 'm4a'
        : cleanMime.includes('ogg')
          ? 'ogg'
          : cleanMime.includes('wav')
            ? 'wav'
            : 'webm';
    const dataUrl = await readAsDataUrl(blob);
    return {
      attachment: {
        id: createId('att'),
        kind: 'audio',
        name: `voice_${Math.max(1, Math.round(durationSec))}s.${ext}`,
        mimeType: cleanMime,
        size: blob.size,
        dataBase64: stripDataUrlPrefix(dataUrl),
        durationSec: Math.max(1, Math.round(durationSec)),
      },
    };
  } catch {
    return {
      error: {
        messageAr: 'تعذّر معالجة التسجيل الصوتي.',
        messageEn: 'Failed to process voice recording.',
      },
    };
  }
}

export function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // Ignore probe error
    }
  }
  return '';
}

export function explainMediaPermissionError(
  err: unknown,
  kind: 'microphone' | 'camera',
): InputProcessError {
  const errName = err instanceof Error ? err.name : '';
  const errMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const isMic = kind === 'microphone';

  if (
    errName === 'NotAllowedError' ||
    errName === 'PermissionDeniedError' ||
    errMsg.includes('permission') ||
    errMsg.includes('denied')
  ) {
    return isMic
      ? {
          messageAr:
            'تم رفض إذن الميكروفون. على Android افتح: الإعدادات ← التطبيقات ← CHIKHA AI ← الأذونات ← فعّل الميكروفون.',
          messageEn:
            'Microphone permission denied. On Android open Settings → Apps → CHIKHA AI → Permissions → enable Microphone.',
        }
      : {
          messageAr:
            'تم رفض إذن الكاميرا. على Android افتح: الإعدادات ← التطبيقات ← CHIKHA AI ← الأذونات ← فعّل الكاميرا.',
          messageEn:
            'Camera permission denied. On Android open Settings → Apps → CHIKHA AI → Permissions → enable Camera.',
        };
  }

  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return isMic
      ? {
          messageAr: 'لم يتم العثور على ميكروفون في هذا الجهاز.',
          messageEn: 'No microphone was found on this device.',
        }
      : {
          messageAr: 'لم يتم العثور على كاميرا في هذا الجهاز.',
          messageEn: 'No camera was found on this device.',
        };
  }

  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return isMic
      ? {
          messageAr: 'الميكروفون مستعمل حالياً من تطبيق آخر. سكّر التطبيق الآخر وعاود جرّب.',
          messageEn: 'Microphone is busy in another app. Close it and try again.',
        }
      : {
          messageAr: 'الكاميرا مستعملة حالياً من تطبيق آخر.',
          messageEn: 'Camera is currently in use by another app.',
        };
  }

  if (errName === 'SecurityError' || errMsg.includes('secure context') || errMsg.includes('https')) {
    return {
      messageAr: 'يتطلب الوصول للوسائط اتصالاً آمناً (HTTPS).',
      messageEn: 'Media access requires a secure HTTPS connection.',
    };
  }

  return isMic
    ? {
        messageAr: 'تعذّر تشغيل التسجيل الصوتي في هذا المتصفح أو WebView.',
        messageEn: 'Voice recording is unavailable in this browser or WebView.',
      }
    : {
        messageAr: 'تعذّر فتح الكاميرا. جرّب رفع صورة من المعرض.',
        messageEn: 'Unable to open camera. Try uploading an image from your gallery.',
      };
}
