import { get, ref, remove, set, update } from 'firebase/database';
import { getActivationRtdb, USER_FIREBASE_CONFIG } from '../config/firebaseConfig';

const LICENSES_ROOT = 'erapor_aktivasi/licenses';

export interface FirebaseLicenseRecord {
  npsn: string;
  code: string;
  namaSekolah: string;
  catatan: string;
  active: boolean;
  createdAt: string;
  activatedAt?: string;
  activatedCount?: number;
}

function normalizeNpsn(raw: string): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

function normalizeCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /permission[_ ]denied|unauthorized|401|403/i.test(msg);
}

function isOfflineNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /network|offline|failed to fetch|timeout|unavailable/i.test(msg);
}

function parseErrorMessage(err: unknown, fallback: string): string {
  if (isPermissionDeniedError(err)) {
    return 'Akses ditolak oleh Firebase Rules (PERMISSION_DENIED). Periksa Rules Realtime Database Anda di Firebase Console.';
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return msg ? `${fallback} (${msg})` : fallback;
}

export const RECOMMENDED_RTDB_RULES = `{
  "rules": {
    "erapor_aktivasi": {
      "licenses": {
        ".read": true,
        "$npsn": {
          ".read": true,
          ".write": true,
          ".validate": "newData.hasChildren(['npsn', 'code', 'active'])"
        }
      }
    }
  }
}`;

export const HARDENED_RTDB_RULES = `{
  "rules": {
    "erapor_aktivasi": {
      "licenses": {
        ".read": "auth != null && auth.token.email == 'fazan.syl@gmail.com'",
        "$npsn": {
          ".read": true,
          ".write": "auth != null && auth.token.email == 'fazan.syl@gmail.com'",
          ".validate": "newData.hasChildren(['npsn', 'code', 'active'])"
        }
      }
    }
  }
}`;

export function getFirebaseConsoleRulesUrl(): string {
  return `https://console.firebase.google.com/project/${USER_FIREBASE_CONFIG.projectId}/database/data`;
}

export async function testFirebaseRtdbConnection(): Promise<{
  ok: boolean;
  permissionDenied?: boolean;
  message: string;
}> {
  try {
    const db = getActivationRtdb();
    await get(ref(db, `${LICENSES_ROOT}/__healthcheck__`));
    return {
      ok: true,
      message: `Terhubung ke Firebase Realtime Database (${USER_FIREBASE_CONFIG.projectId}).`,
    };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      message: parseErrorMessage(err, 'Gagal terhubung ke Firebase Realtime Database'),
    };
  }
}

export async function verifyLicenseInFirebaseRtdb(
  npsnRaw: string,
  codeRaw: string
): Promise<{
  ok: boolean;
  valid: boolean;
  npsn?: string;
  verifiedAt?: string;
  message?: string;
  error?: string;
  offline?: boolean;
  permissionDenied?: boolean;
}> {
  const npsn = normalizeNpsn(npsnRaw);
  const code = normalizeCode(codeRaw);

  if (!/^\d{5,12}$/.test(npsn)) {
    return {
      ok: false,
      valid: false,
      error: 'NPSN sekolah tidak valid. Pastikan NPSN terdiri dari 5–12 digit angka di menu Profile.',
    };
  }
  if (!/^XDGN-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    return {
      ok: false,
      valid: false,
      error: 'Format kode aktivasi tidak sesuai. Gunakan format XDGN-XXXX-XXXX-XXXX.',
    };
  }

  try {
    const db = getActivationRtdb();
    const snapshot = await get(ref(db, `${LICENSES_ROOT}/${npsn}`));
    if (!snapshot.exists()) {
      return {
        ok: false,
        valid: false,
        error: `NPSN ${npsn} belum terdaftar di database aktivasi Firebase. Hubungi admin untuk mendapatkan kode.`,
      };
    }

    const record = snapshot.val() as Partial<FirebaseLicenseRecord>;
    if (record.active === false) {
      return {
        ok: false,
        valid: false,
        error: `Lisensi untuk NPSN ${npsn} sedang dinonaktifkan oleh admin.`,
      };
    }

    const storedCode = normalizeCode(String(record.code ?? ''));
    if (!storedCode || storedCode !== code) {
      return {
        ok: false,
        valid: false,
        error: `Kode aktivasi tidak cocok dengan NPSN ${npsn}. Periksa kembali kode atau hubungi admin.`,
      };
    }

    const verifiedAt = new Date().toISOString();
    // Best-effort tracking of activation timestamp/count (does not block activation if write is restricted)
    try {
      const nextCount =
        typeof record.activatedCount === 'number' && Number.isFinite(record.activatedCount)
          ? record.activatedCount + 1
          : 1;
      await update(ref(db, `${LICENSES_ROOT}/${npsn}`), {
        activatedAt: verifiedAt,
        activatedCount: nextCount,
      });
    } catch {
      // Ignore if client only has read permission on $npsn
    }

    return {
      ok: true,
      valid: true,
      npsn,
      verifiedAt,
      message: `Aktivasi berhasil terverifikasi online via Firebase untuk NPSN ${npsn}.`,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        ok: false,
        valid: false,
        permissionDenied: true,
        error:
          'Akses verifikasi ditolak oleh Firebase Rules (PERMISSION_DENIED). Pastikan admin sudah mengatur Rules pada path erapor_aktivasi/licenses.',
      };
    }
    return {
      ok: false,
      valid: false,
      offline: isOfflineNetworkError(err) || (typeof navigator !== 'undefined' && !navigator.onLine),
      error: parseErrorMessage(
        err,
        'Tidak dapat terhubung ke Firebase untuk verifikasi online. Periksa koneksi internet Anda.'
      ),
    };
  }
}

export async function saveLicenseToFirebaseRtdb(
  record: Omit<FirebaseLicenseRecord, 'active'> & { active?: boolean }
): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
  const npsn = normalizeNpsn(record.npsn);
  if (!/^\d{5,12}$/.test(npsn)) {
    return { ok: false, error: 'NPSN tidak valid.' };
  }
  try {
    const db = getActivationRtdb();
    await set(ref(db, `${LICENSES_ROOT}/${npsn}`), {
      npsn,
      code: normalizeCode(record.code),
      namaSekolah: String(record.namaSekolah ?? '').trim().slice(0, 120),
      catatan: String(record.catatan ?? '').trim().slice(0, 200),
      active: record.active !== false,
      createdAt: record.createdAt || new Date().toISOString(),
      ...(record.activatedAt ? { activatedAt: record.activatedAt } : {}),
      ...(typeof record.activatedCount === 'number' ? { activatedCount: record.activatedCount } : {}),
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal menyimpan kode ke Firebase Realtime Database'),
    };
  }
}

export async function toggleLicenseActiveInFirebaseRtdb(
  npsnRaw: string,
  active: boolean
): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
  const npsn = normalizeNpsn(npsnRaw);
  if (!/^\d{5,12}$/.test(npsn)) {
    return { ok: false, error: 'NPSN tidak valid.' };
  }
  try {
    const db = getActivationRtdb();
    await update(ref(db, `${LICENSES_ROOT}/${npsn}`), { active });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal mengubah status lisensi di Firebase'),
    };
  }
}

export async function deleteLicenseFromFirebaseRtdb(
  npsnRaw: string
): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
  const npsn = normalizeNpsn(npsnRaw);
  if (!/^\d{5,12}$/.test(npsn)) {
    return { ok: false, error: 'NPSN tidak valid.' };
  }
  try {
    const db = getActivationRtdb();
    await remove(ref(db, `${LICENSES_ROOT}/${npsn}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal menghapus lisensi dari Firebase'),
    };
  }
}

export async function fetchAllLicensesFromFirebaseRtdb(): Promise<{
  ok: boolean;
  records: FirebaseLicenseRecord[];
  error?: string;
  permissionDenied?: boolean;
}> {
  try {
    const db = getActivationRtdb();
    const snap = await get(ref(db, LICENSES_ROOT));
    if (!snap.exists()) {
      return { ok: true, records: [] };
    }
    const raw = snap.val() as Record<string, Partial<FirebaseLicenseRecord>>;
    const records: FirebaseLicenseRecord[] = Object.entries(raw)
      .filter(([key, val]) => /^\d{5,12}$/.test(key) && val && typeof val === 'object')
      .map(([key, val]) => ({
        npsn: normalizeNpsn(val.npsn || key),
        code: normalizeCode(String(val.code || '')),
        namaSekolah: String(val.namaSekolah || ''),
        catatan: String(val.catatan || ''),
        active: val.active !== false,
        createdAt: String(val.createdAt || ''),
        activatedAt: val.activatedAt ? String(val.activatedAt) : undefined,
        activatedCount: typeof val.activatedCount === 'number' ? val.activatedCount : undefined,
      }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return { ok: true, records };
  } catch (err) {
    return {
      ok: false,
      records: [],
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal memuat daftar lisensi dari Firebase'),
    };
  }
}
