import { createEmptySnapshot, createInitialSnapshot } from '../data/defaultData';
import type { ERaporDatabaseSnapshot } from '../types/erapor';

const DB_NAME = 'ERaporSD_OfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'snapshot_store';
const RECORD_KEY = 'main_database';
const FALLBACK_LS_KEY = 'erapor_sd_offline_fallback_v1';

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka IndexedDB lokal'));
  });
}

export async function loadOfflineDatabase(): Promise<{
  snapshot: ERaporDatabaseSnapshot;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  isFirstRun: boolean;
}> {
  if (hasIndexedDB()) {
    try {
      const db = await openDB();
      const existing = await new Promise<ERaporDatabaseSnapshot | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result as ERaporDatabaseSnapshot | undefined);
        req.onerror = () => reject(req.error);
      });
      db.close();

      if (existing && existing.sekolah) {
        return { snapshot: existing, storageEngine: 'IndexedDB', isFirstRun: false };
      }

      const initial = createInitialSnapshot();
      await saveOfflineDatabase(initial);
      return { snapshot: initial, storageEngine: 'IndexedDB', isFirstRun: true };
    } catch {
      // Fall through to localStorage fallback
    }
  }

  const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ERaporDatabaseSnapshot;
      if (parsed && parsed.sekolah) {
        return { snapshot: parsed, storageEngine: 'LocalStorage', isFirstRun: false };
      }
    } catch {
      // Ignore corrupt fallback
    }
  }

  const initial = createInitialSnapshot();
  window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(initial));
  return { snapshot: initial, storageEngine: 'LocalStorage', isFirstRun: true };
}

export async function saveOfflineDatabase(snapshot: ERaporDatabaseSnapshot): Promise<'IndexedDB' | 'LocalStorage'> {
  const payload: ERaporDatabaseSnapshot = {
    ...snapshot,
    exportedAt: new Date().toISOString(),
  };

  if (hasIndexedDB()) {
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(payload, RECORD_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      db.close();
      // Keep secondary mirror in localStorage if small enough for resilience
      try {
        window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(payload));
      } catch {
        // Ignore quota exceeded on localStorage mirror
      }
      return 'IndexedDB';
    } catch {
      // Fall through to localStorage
    }
  }

  window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(payload));
  return 'LocalStorage';
}

export async function resetToSampleDatabase(): Promise<ERaporDatabaseSnapshot> {
  const fresh = createInitialSnapshot();
  await saveOfflineDatabase(fresh);
  return fresh;
}

export async function clearToEmptyDatabase(): Promise<ERaporDatabaseSnapshot> {
  const empty = createEmptySnapshot();
  await saveOfflineDatabase(empty);
  return empty;
}

export function estimateStorageBytes(snapshot: ERaporDatabaseSnapshot): number {
  try {
    return new Blob([JSON.stringify(snapshot)]).size;
  } catch {
    return JSON.stringify(snapshot).length;
  }
}

export function downloadDatabaseBackupFile(snapshot: ERaporDatabaseSnapshot): void {
  const payload: ERaporDatabaseSnapshot = {
    ...snapshot,
    exportedAt: new Date().toISOString(),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeNpsn = (snapshot.sekolah.npsn || 'sekolah').replace(/[^a-zA-Z0-9_-]/g, '');
  const datePart = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `backup_erapor_sd_${safeNpsn}_${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateImportedSnapshot(raw: unknown): ERaporDatabaseSnapshot {
  if (!raw || typeof raw !== 'object') {
    throw new Error('File JSON tidak valid.');
  }
  const obj = raw as Partial<ERaporDatabaseSnapshot>;
  if (!obj.sekolah || !Array.isArray(obj.kelas) || !Array.isArray(obj.siswa) || !Array.isArray(obj.mapel)) {
    throw new Error('Struktur file backup X-Degan Rapor tidak sesuai (data sekolah, kelas, siswa, atau mapel tidak ditemukan).');
  }
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: obj.exportedAt || new Date().toISOString(),
    sekolah: obj.sekolah,
    kelas: obj.kelas,
    siswa: obj.siswa,
    mapel: obj.mapel,
    nilai: Array.isArray(obj.nilai) ? obj.nilai : [],
    catatan: Array.isArray(obj.catatan) ? obj.catatan : [],
    dapodikConfig: obj.dapodikConfig || createEmptySnapshot().dapodikConfig,
    dapodikLogs: Array.isArray(obj.dapodikLogs) ? obj.dapodikLogs : [],
  };
}
