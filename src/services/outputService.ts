import { Capacitor } from '@capacitor/core';
import { RouterApiEntry } from '../types/studio';

// ---------- File Extension & Download (Web + Android WebView safe) ----------

const LANG_EXT_MAP: Record<string, { ext: string; mime: string }> = {
  html: { ext: 'html', mime: 'text/html;charset=utf-8' },
  htm: { ext: 'html', mime: 'text/html;charset=utf-8' },
  css: { ext: 'css', mime: 'text/css;charset=utf-8' },
  scss: { ext: 'scss', mime: 'text/plain;charset=utf-8' },
  sass: { ext: 'sass', mime: 'text/plain;charset=utf-8' },
  js: { ext: 'js', mime: 'text/javascript;charset=utf-8' },
  javascript: { ext: 'js', mime: 'text/javascript;charset=utf-8' },
  mjs: { ext: 'mjs', mime: 'text/javascript;charset=utf-8' },
  cjs: { ext: 'cjs', mime: 'text/javascript;charset=utf-8' },
  jsx: { ext: 'jsx', mime: 'text/javascript;charset=utf-8' },
  ts: { ext: 'ts', mime: 'text/typescript;charset=utf-8' },
  typescript: { ext: 'ts', mime: 'text/typescript;charset=utf-8' },
  tsx: { ext: 'tsx', mime: 'text/typescript;charset=utf-8' },
  json: { ext: 'json', mime: 'application/json;charset=utf-8' },
  jsonc: { ext: 'json', mime: 'application/json;charset=utf-8' },
  py: { ext: 'py', mime: 'text/x-python;charset=utf-8' },
  python: { ext: 'py', mime: 'text/x-python;charset=utf-8' },
  sql: { ext: 'sql', mime: 'application/sql;charset=utf-8' },
  sh: { ext: 'sh', mime: 'text/x-shellscript;charset=utf-8' },
  bash: { ext: 'sh', mime: 'text/x-shellscript;charset=utf-8' },
  shell: { ext: 'sh', mime: 'text/x-shellscript;charset=utf-8' },
  zsh: { ext: 'sh', mime: 'text/x-shellscript;charset=utf-8' },
  md: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
  markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8' },
  xml: { ext: 'xml', mime: 'application/xml;charset=utf-8' },
  svg: { ext: 'svg', mime: 'image/svg+xml;charset=utf-8' },
  yaml: { ext: 'yml', mime: 'application/yaml;charset=utf-8' },
  yml: { ext: 'yml', mime: 'application/yaml;charset=utf-8' },
  csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' },
  java: { ext: 'java', mime: 'text/x-java-source;charset=utf-8' },
  kt: { ext: 'kt', mime: 'text/plain;charset=utf-8' },
  kotlin: { ext: 'kt', mime: 'text/plain;charset=utf-8' },
  swift: { ext: 'swift', mime: 'text/plain;charset=utf-8' },
  c: { ext: 'c', mime: 'text/x-c;charset=utf-8' },
  cpp: { ext: 'cpp', mime: 'text/x-c++;charset=utf-8' },
  'c++': { ext: 'cpp', mime: 'text/x-c++;charset=utf-8' },
  cs: { ext: 'cs', mime: 'text/plain;charset=utf-8' },
  csharp: { ext: 'cs', mime: 'text/plain;charset=utf-8' },
  go: { ext: 'go', mime: 'text/plain;charset=utf-8' },
  golang: { ext: 'go', mime: 'text/plain;charset=utf-8' },
  rs: { ext: 'rs', mime: 'text/plain;charset=utf-8' },
  rust: { ext: 'rs', mime: 'text/plain;charset=utf-8' },
  php: { ext: 'php', mime: 'text/plain;charset=utf-8' },
  rb: { ext: 'rb', mime: 'text/plain;charset=utf-8' },
  ruby: { ext: 'rb', mime: 'text/plain;charset=utf-8' },
  dart: { ext: 'dart', mime: 'text/plain;charset=utf-8' },
  ini: { ext: 'ini', mime: 'text/plain;charset=utf-8' },
  toml: { ext: 'toml', mime: 'text/plain;charset=utf-8' },
  dockerfile: { ext: 'Dockerfile', mime: 'text/plain;charset=utf-8' },
  txt: { ext: 'txt', mime: 'text/plain;charset=utf-8' },
  text: { ext: 'txt', mime: 'text/plain;charset=utf-8' },
};

export function getFileMetaForLanguage(language: string): { ext: string; mime: string } {
  const key = (language || 'text').trim().toLowerCase();
  return LANG_EXT_MAP[key] || { ext: 'txt', mime: 'text/plain;charset=utf-8' };
}

export function isPreviewableLanguage(language: string): boolean {
  const key = (language || '').trim().toLowerCase();
  return key === 'html' || key === 'htm' || key === 'svg';
}

export function buildCodeFilename(language: string, index = 1): string {
  const { ext } = getFileMetaForLanguage(language);
  const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
  if (ext === 'html') return `preview_${stamp}.html`;
  if (ext === 'Dockerfile') return `Dockerfile_${stamp}`;
  return `chikha_${language?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'snippet'}_${index}.${ext}`;
}

export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const ua = navigator.userAgent || '';
  return /android/i.test(ua) && (/;\s*wv\)/i.test(ua) || /version\/\d+/i.test(ua));
}

export interface DownloadResult {
  ok: boolean;
  method: 'download' | 'share' | 'data-uri' | 'failed';
  filename: string;
}

export async function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8',
): Promise<DownloadResult> {
  const blob = new Blob([content], { type: mimeType });

  // Inside Android WebView / Capacitor, prefer native Share/Save sheet when available
  if (isAndroidWebView() && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mimeType.split(';')[0] });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
        });
        return { ok: true, method: 'share', filename };
      }
    } catch (err) {
      // User cancelled share sheet or share unavailable; fall through to standard download
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: true, method: 'share', filename };
      }
    }
  }

  // Standard Blob anchor download (works on desktop, mobile Chrome, and WebView with DownloadListener)
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Delay revoke so Android browsers finish consuming the Blob URL
    setTimeout(() => URL.revokeObjectURL(url), 6000);
    return { ok: true, method: 'download', filename };
  } catch {
    // Final fallback: data URI anchor (some older Android WebViews handle data: better than blob:)
    try {
      const encoded = `data:${mimeType},${encodeURIComponent(content)}`;
      const a = document.createElement('a');
      a.href = encoded;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true, method: 'data-uri', filename };
    } catch {
      return { ok: false, method: 'failed', filename };
    }
  }
}

export async function downloadBinaryFile(
  filename: string,
  blob: Blob,
): Promise<DownloadResult> {
  const mime = (blob.type || 'application/octet-stream').split(';')[0].trim();

  // Inside Android WebView / Capacitor, prefer native Share/Save sheet when available
  if (isAndroidWebView() && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
        });
        return { ok: true, method: 'share', filename };
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: true, method: 'share', filename };
      }
    }
  }

  // Standard Blob anchor download with delayed revoke for Android WebView compatibility
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 6000);
    return { ok: true, method: 'download', filename };
  } catch {
    // Final fallback: data URI anchor
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('FileReader failed'));
        reader.readAsDataURL(blob);
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true, method: 'data-uri', filename };
    } catch {
      return { ok: false, method: 'failed', filename };
    }
  }
}

// ---------- Read Aloud (Native TTS + Gemini TTS Model Fallback for Android WebView) ----------

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeSpeechAbort: AbortController | null = null;

export function stripMarkdownForSpeech(markdown: string): string {
  return (markdown || '')
    .replace(/```[\s\S]*?```/g, ' [code block] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^[#>*\-\s]+/gm, '')
    .replace(/[*_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectSpeechLang(text: string): { lang: string; isArabic: boolean } {
  const isArabic = /[\u0600-\u06FF]/.test(text);
  return { lang: isArabic ? 'ar-EG' : 'en-US', isArabic };
}

export function stopSpeaking(): void {
  activeSpeechAbort?.abort();
  activeSpeechAbort = null;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }

  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // Ignore
    }
    activeAudioUrl = null;
  }
}

function findGeminiTtsCandidate(apis: RouterApiEntry[]): { api: RouterApiEntry; modelId: string } | null {
  const geminiApis = apis
    .filter((a) => a.enabled && a.provider === 'gemini' && a.key.trim() && a.status !== 'invalid')
    .sort((a, b) => a.priority - b.priority);

  for (const api of geminiApis) {
    const cachedTts = api.cachedModels?.find(
      (m) => m.supportsTts || m.id.toLowerCase().includes('tts'),
    );
    if (cachedTts) {
      return { api, modelId: cachedTts.id };
    }
  }
  // Allow server to discover a TTS model at runtime using the first valid Gemini key
  if (geminiApis.length > 0) {
    return { api: geminiApis[0], modelId: '' };
  }
  return null;
}

async function speakWithModelTts(params: {
  text: string;
  lang: string;
  apis: RouterApiEntry[];
  signal: AbortSignal;
  onEnd: () => void;
  onError: (messageAr: string, messageEn: string) => void;
}): Promise<boolean> {
  const { text, lang, apis, signal, onEnd, onError } = params;
  const candidate = findGeminiTtsCandidate(apis);
  if (!candidate) {
    onError(
      'القراءة الصوتية غير متوفرة في هذا المتصفح، ولا يوجد مفتاح Gemini متاح لتوليد الصوت.',
      'Speech synthesis is unavailable in this browser/WebView, and no Gemini API key is configured for TTS.',
    );
    return false;
  }

  try {
    const response = await fetch('/api/router/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-provider-api-key': candidate.api.key.trim(),
      },
      signal,
      body: JSON.stringify({
        text: text.slice(0, 3000),
        language: lang,
        model: candidate.modelId || undefined,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      audioBase64?: string;
      mimeType?: string;
      messageAr?: string;
      messageEn?: string;
    };

    if (!response.ok || !data.ok || !data.audioBase64) {
      onError(
        data.messageAr || 'تعذّر توليد الصوت من الموديل.',
        data.messageEn || 'Failed to synthesize speech via model.',
      );
      return false;
    }

    if (signal.aborted) return false;

    const mime = data.mimeType || 'audio/wav';
    const binary = atob(data.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const audioUrl = URL.createObjectURL(blob);
    activeAudioUrl = audioUrl;

    const audio = new Audio(audioUrl);
    activeAudioEl = audio;
    audio.onended = () => {
      stopSpeaking();
      onEnd();
    };
    audio.onerror = () => {
      stopSpeaking();
      onError(
        'تعذّر تشغيل الملف الصوتي الناتج.',
        'Failed to play synthesized audio.',
      );
    };

    await audio.play();
    return true;
  } catch (err) {
    if (signal.aborted) return false;
    onError(
      'تعذّر تشغيل القراءة الصوتية عبر الموديل.',
      err instanceof Error ? err.message : 'Model TTS request failed.',
    );
    return false;
  }
}

export async function speakReply(params: {
  text: string;
  apis: RouterApiEntry[];
  onStart: (engine: 'native' | 'model') => void;
  onEnd: () => void;
  onError: (messageAr: string, messageEn: string) => void;
}): Promise<void> {
  const { text, apis, onStart, onEnd, onError } = params;
  stopSpeaking();

  const cleanText = stripMarkdownForSpeech(text);
  if (!cleanText) {
    onError('لا يوجد نص قابل للقراءة.', 'No readable text in this message.');
    return;
  }

  const { lang, isArabic } = detectSpeechLang(cleanText);
  const controller = new AbortController();
  activeSpeechAbort = controller;

  const preferModelFirst = isAndroidWebView();
  const hasBrowserTts =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  // In Android WebView, browser SpeechSynthesis often fails silently — try model TTS first when a Gemini key exists,
  // otherwise attempt native SpeechSynthesis.
  if (preferModelFirst && findGeminiTtsCandidate(apis)) {
    onStart('model');
    const ok = await speakWithModelTts({
      text: cleanText,
      lang,
      apis,
      signal: controller.signal,
      onEnd,
      onError: (ar, en) => {
        // Fallback to browser SpeechSynthesis if model TTS failed (e.g. key has no TTS model)
        if (!controller.signal.aborted && hasBrowserTts) {
          startBrowserTts(cleanText, lang, isArabic, onStart, onEnd, () => onError(ar, en));
        } else if (!controller.signal.aborted) {
          onError(ar, en);
        }
      },
    });
    if (!ok && !hasBrowserTts) {
      stopSpeaking();
    }
    return;
  }

  if (hasBrowserTts) {
    startBrowserTts(cleanText, lang, isArabic, onStart, onEnd, async () => {
      if (controller.signal.aborted) return;
      // Seamless automatic fallback to Gemini TTS model
      onStart('model');
      await speakWithModelTts({
        text: cleanText,
        lang,
        apis,
        signal: controller.signal,
        onEnd,
        onError,
      });
    });
    return;
  }

  // Browser TTS unavailable: use Gemini TTS model
  onStart('model');
  await speakWithModelTts({
    text: cleanText,
    lang,
    apis,
    signal: controller.signal,
    onEnd,
    onError,
  });
}

function startBrowserTts(
  cleanText: string,
  lang: string,
  isArabic: boolean,
  onStart: (engine: 'native' | 'model') => void,
  onEnd: () => void,
  onFallback: () => void,
): void {
  try {
    const synth = window.speechSynthesis;
    const voices = synth.getVoices?.() || [];
    const matchingVoice = isArabic
      ? voices.find((v) => v.lang.toLowerCase().startsWith('ar'))
      : voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    const utter = new SpeechSynthesisUtterance(cleanText.slice(0, 3500));
    utter.lang = matchingVoice?.lang || lang;
    if (matchingVoice) utter.voice = matchingVoice;
    utter.rate = 1.0;

    let started = false;
    utter.onstart = () => {
      started = true;
      onStart('native');
    };
    utter.onend = () => {
      onEnd();
    };
    utter.onerror = () => {
      if (!started) {
        onFallback();
      } else {
        onEnd();
      }
    };

    onStart('native');
    synth.cancel();
    synth.speak(utter);
  } catch {
    onFallback();
  }
}
