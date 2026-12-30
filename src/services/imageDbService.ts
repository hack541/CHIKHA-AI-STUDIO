// IndexedDB storage for generated images so localStorage never fills up

const DB_NAME = 'chikha_ai_media_v1';
const DB_VERSION = 1;
const STORE_NAME = 'generated_images';

export interface StoredImageRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  prompt: string;
  aspectRatio: string;
  createdAt: number;
}

// Lightweight in-memory fallback when IndexedDB is unavailable in restricted WebViews
const memoryFallback = new Map<string, StoredImageRecord>();
const objectUrlCache = new Map<string, string>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export function base64ToBlob(base64: string, mimeType = 'image/png'): Blob {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').trim();
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function saveGeneratedImageBlob(params: {
  id: string;
  base64: string;
  mimeType: string;
  prompt: string;
  aspectRatio: string;
  createdAt?: number;
}): Promise<{ ok: boolean; mimeType: string }> {
  const mimeType = (params.mimeType || 'image/png').split(';')[0].trim().toLowerCase();
  const blob = base64ToBlob(params.base64, mimeType);
  const record: StoredImageRecord = {
    id: params.id,
    blob,
    mimeType,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    createdAt: params.createdAt ?? Date.now(),
  };

  memoryFallback.set(record.id, record);

  const db = await openMediaDb();
  if (!db) {
    return { ok: true, mimeType };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve({ ok: true, mimeType });
      tx.onerror = () => resolve({ ok: true, mimeType }); // Still readable from memoryFallback this session
    } catch {
      resolve({ ok: true, mimeType });
    }
  });
}

export async function getGeneratedImageRecord(id: string): Promise<StoredImageRecord | null> {
  if (!id) return null;
  const cached = memoryFallback.get(id);
  if (cached) return cached;

  const db = await openMediaDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const rec = (req.result as StoredImageRecord | undefined) || null;
        if (rec) {
          memoryFallback.set(id, rec);
        }
        resolve(rec);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getGeneratedImageUrl(id: string): Promise<string | null> {
  const existingUrl = objectUrlCache.get(id);
  if (existingUrl) return existingUrl;

  const rec = await getGeneratedImageRecord(id);
  if (!rec) return null;

  const url = URL.createObjectURL(rec.blob);
  objectUrlCache.set(id, url);
  return url;
}

export async function deleteGeneratedImages(ids: string[]): Promise<void> {
  const cleanIds = ids.filter(Boolean);
  if (cleanIds.length === 0) return;

  for (const id of cleanIds) {
    memoryFallback.delete(id);
    const url = objectUrlCache.get(id);
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
      objectUrlCache.delete(id);
    }
  }

  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of cleanIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllGeneratedImages(): Promise<void> {
  memoryFallback.clear();
  for (const url of objectUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore
    }
  }
  objectUrlCache.clear();

  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
