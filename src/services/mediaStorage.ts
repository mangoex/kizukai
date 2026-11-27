import { EvidenceMediaType } from '../types/index.ts';

const DB_NAME = 'kizukai_media_db_v1';
const STORE_NAME = 'evidence_media';
const MAX_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MB

export interface MediaFileInput {
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
}

export interface StoredMediaResult {
  mediaId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  mediaType: Exclude<EvidenceMediaType, 'TEXT'>;
  previewDataUrl?: string;
}

interface InMemoryMediaRecord {
  blob?: Blob;
  dataUrl?: string;
  mimeType: string;
  fileName: string;
}

const memoryMediaStore = new Map<string, InMemoryMediaRecord>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Servicio desacoplado de almacenamiento multimedia para evidencias (fotos, videos y documentos).
 * Usa IndexedDB en navegador y fallback en memoria en entornos headless/pruebas.
 */
export class MediaStorageService {
  public static classifyMediaType(
    mimeType: string,
    fileName = ''
  ): Exclude<EvidenceMediaType, 'TEXT'> {
    const lowerMime = (mimeType || '').toLowerCase();
    const lowerName = fileName.toLowerCase();

    if (
      lowerMime.startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|bmp|svg|heic)$/.test(lowerName)
    ) {
      return 'IMAGE';
    }
    if (
      lowerMime.startsWith('video/') ||
      /\.(mp4|webm|mov|avi|mkv|m4v)$/.test(lowerName)
    ) {
      return 'VIDEO';
    }
    return 'DOCUMENT';
  }

  public static async saveMedia(
    input: File | MediaFileInput
  ): Promise<StoredMediaResult> {
    if (input.size > MAX_MEDIA_BYTES) {
      throw new Error(
        `El archivo '${input.name}' supera el límite permitido de 50 MB para almacenamiento local.`
      );
    }

    const mediaId = `med-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const mediaType = this.classifyMediaType(input.type, input.name);
    const isBlob = typeof Blob !== 'undefined' && input instanceof Blob;

    let previewDataUrl: string | undefined =
      !isBlob && 'dataUrl' in input ? input.dataUrl : undefined;
    if (isBlob && mediaType === 'IMAGE' && input.size <= 2 * 1024 * 1024) {
      previewDataUrl = await readAsDataUrl(input);
    }

    if (hasIndexedDb() && isBlob) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put({
            id: mediaId,
            blob: input,
            fileName: input.name,
            mimeType: input.type || 'application/octet-stream',
            createdAt: new Date().toISOString(),
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        memoryMediaStore.set(mediaId, {
          blob: input,
          dataUrl: previewDataUrl,
          mimeType: input.type || 'application/octet-stream',
          fileName: input.name,
        });
      }
    } else {
      memoryMediaStore.set(mediaId, {
        blob: isBlob ? input : undefined,
        dataUrl: previewDataUrl,
        mimeType: input.type || 'application/octet-stream',
        fileName: input.name,
      });
    }

    return {
      mediaId,
      fileName: input.name,
      mimeType: input.type || 'application/octet-stream',
      fileSize: input.size,
      mediaType,
      previewDataUrl,
    };
  }

  public static async getMediaUrl(mediaId: string): Promise<string | null> {
    const inMemory = memoryMediaStore.get(mediaId);
    if (inMemory) {
      if (inMemory.dataUrl) return inMemory.dataUrl;
      if (inMemory.blob && typeof URL !== 'undefined' && URL.createObjectURL) {
        return URL.createObjectURL(inMemory.blob);
      }
      return null;
    }

    if (!hasIndexedDb()) return null;

    try {
      const db = await openDatabase();
      const record = await new Promise<{ blob?: Blob; dataUrl?: string } | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(mediaId);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        }
      );
      if (!record) return null;
      if (record.dataUrl) return record.dataUrl;
      if (record.blob && typeof URL !== 'undefined' && URL.createObjectURL) {
        return URL.createObjectURL(record.blob);
      }
      return null;
    } catch {
      return null;
    }
  }

  public static async deleteMedia(mediaId: string): Promise<void> {
    memoryMediaStore.delete(mediaId);
    if (!hasIndexedDb()) return;
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(mediaId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // No-op si IndexedDB no está disponible
    }
  }
}
