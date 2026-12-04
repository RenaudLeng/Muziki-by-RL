const DB_NAME = 'rl_miziki_audio_v1';
const DB_VERSION = 1;
const STORE_NAME = 'audio_files';

export interface StoredLocalAudioRecord {
  id: string;
  barId: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  coverDataUrl?: string;
  createdAtMs: number;
}

function openAudioDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('barId', 'barId', {unique: false});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Impossible d’ouvrir IndexedDB.'));
  });
}

export async function saveLocalAudioRecord(record: StoredLocalAudioRecord): Promise<void> {
  const db = await openAudioDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Échec de sauvegarde dans IndexedDB.'));
    };
  });
}

export async function getLocalAudioRecord(id: string): Promise<StoredLocalAudioRecord | null> {
  const db = await openAudioDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredLocalAudioRecord | undefined) || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Erreur de lecture IndexedDB.'));
    };
  });
}

export async function deleteLocalAudioRecord(id: string): Promise<void> {
  const db = await openAudioDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Échec de suppression dans IndexedDB.'));
    };
  });
}

export async function listStoredAudioIdsForBar(barId: string): Promise<Set<string>> {
  const db = await openAudioDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('barId');
    const req = index.getAllKeys(IDBKeyRange.only(barId));
    req.onsuccess = () => {
      db.close();
      const keys = (req.result as string[]) || [];
      resolve(new Set(keys));
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Impossible de lister les fichiers locaux.'));
    };
  });
}

export async function updateLocalCoverArt(id: string, coverDataUrl: string): Promise<void> {
  const existing = await getLocalAudioRecord(id);
  if (!existing) return;
  await saveLocalAudioRecord({...existing, coverDataUrl});
}

export function extractAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = '';
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 180;
      cleanup();
      resolve(Math.max(10, Math.min(duration, 7200)));
    };
    audio.onerror = () => {
      cleanup();
      resolve(180);
    };
    audio.src = url;
  });
}

export function parseTrackFilename(filename: string): {title: string; artist: string} {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const cleaned = withoutExt.replace(/^\d+[\s.\-_]+/, '').trim();
  const parts = cleaned.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim().slice(0, 120) || 'Artiste inconnu',
      title: parts.slice(1).join(' - ').trim().slice(0, 160) || cleaned.slice(0, 160),
    };
  }
  return {
    artist: 'DJ Bibliothèque',
    title: cleaned.slice(0, 160) || 'Morceau local',
  };
}
