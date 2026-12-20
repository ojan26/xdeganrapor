import { get, ref, remove, set, update } from 'firebase/database';
import { getActivationRtdb, USER_FIREBASE_CONFIG } from '../config/firebaseConfig';

const LICENSES_ROOT = 'erapor_aktivasi/devices';
const DEVICE_ID_REGEX = /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const CODE_REGEX = /^XDGN-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export interface FirebaseLicenseRecord {
  deviceId: string;
  code: string;
  npsn?: string;
  namaSekolah: string;
  catatan: string;
  active: boolean;
  createdAt: string;
  activatedAt?: string;
  activatedCount?: number;
}

export function normalizeDeviceId(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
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
      "devices": {
        ".read": true,
        "$deviceId": {
          ".read": true,
          ".write": true,
          ".validate": "newData.hasChildren(['deviceId', 'code', 'active'])"
        }
      }
    }
  }
}`;

export const HARDENED_RTDB_RULES = `{
  "rules": {
    "erapor_aktivasi": {
      "devices": {
        ".read": "auth != null && auth.token.email == 'fazan.syl@gmail.com'",
        "$deviceId": {
          ".read": true,
          ".write": "auth != null && auth.token.email == 'fazan.syl@gmail.com'",
          ".validate": "newData.hasChildren(['deviceId', 'code', 'active'])"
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
  deviceIdRaw: string,
  codeRaw: string
): Promise<{
  ok: boolean;
  valid: boolean;
  deviceId?: string;
  verifiedAt?: string;
  message?: string;
  error?: string;
  offline?: boolean;
  permissionDenied?: boolean;
}> {
  const deviceId = normalizeDeviceId(deviceIdRaw);
  const code = normalizeCode(codeRaw);

  if (!DEVICE_ID_REGEX.test(deviceId)) {
    return {
      ok: false,
      valid: false,
      error: 'ID Perangkat tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.',
    };
  }
  if (!CODE_REGEX.test(code)) {
    return {
      ok: false,
      valid: false,
      error: 'Format kode aktivasi tidak sesuai. Gunakan format XDGN-XXXX-XXXX-XXXX.',
    };
  }

  try {
    const db = getActivationRtdb();
    const snapshot = await get(ref(db, `${LICENSES_ROOT}/${deviceId}`));
    if (!snapshot.exists()) {
      return {
        ok: false,
        valid: false,
        error: `ID Perangkat ${deviceId} belum terdaftar di database aktivasi Firebase. Hubungi admin untuk mendapatkan kode perangkat ini.`,
      };
    }

    const record = snapshot.val() as Partial<FirebaseLicenseRecord>;
    if (record.active === false) {
      return {
        ok: false,
        valid: false,
        error: `Lisensi untuk perangkat ${deviceId} sedang dinonaktifkan oleh admin.`,
      };
    }

    const storedCode = normalizeCode(String(record.code ?? ''));
    if (!storedCode || storedCode !== code) {
      return {
        ok: false,
        valid: false,
        error: `Kode aktivasi tidak cocok dengan perangkat ${deviceId}. Periksa kembali kode atau hubungi admin.`,
      };
    }

    const verifiedAt = new Date().toISOString();
    // Best-effort tracking of activation timestamp/count (does not block activation if write is restricted)
    try {
      const nextCount =
        typeof record.activatedCount === 'number' && Number.isFinite(record.activatedCount)
          ? record.activatedCount + 1
          : 1;
      await update(ref(db, `${LICENSES_ROOT}/${deviceId}`), {
        activatedAt: verifiedAt,
        activatedCount: nextCount,
      });
    } catch {
      // Ignore if client only has read permission on $deviceId
    }

    return {
      ok: true,
      valid: true,
      deviceId,
      verifiedAt,
      message: `Aktivasi berhasil terverifikasi online via Firebase untuk perangkat ${deviceId}.`,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        ok: false,
        valid: false,
        permissionDenied: true,
        error:
          'Akses verifikasi ditolak oleh Firebase Rules (PERMISSION_DENIED). Pastikan admin sudah mengatur Rules pada path erapor_aktivasi/devices.',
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
  const deviceId = normalizeDeviceId(record.deviceId);
  if (!DEVICE_ID_REGEX.test(deviceId)) {
    return { ok: false, error: 'ID Perangkat tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.' };
  }
  const cleanNpsn = normalizeNpsn(record.npsn || '');
  try {
    const db = getActivationRtdb();
    await set(ref(db, `${LICENSES_ROOT}/${deviceId}`), {
      deviceId,
      code: normalizeCode(record.code),
      ...(cleanNpsn ? { npsn: cleanNpsn } : {}),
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
      error: parseErrorMessage(err, 'Gagal menyimpan kode perangkat ke Firebase Realtime Database'),
    };
  }
}

export async function toggleLicenseActiveInFirebaseRtdb(
  deviceIdRaw: string,
  active: boolean
): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
  const deviceId = normalizeDeviceId(deviceIdRaw);
  if (!DEVICE_ID_REGEX.test(deviceId)) {
    return { ok: false, error: 'ID Perangkat tidak valid.' };
  }
  try {
    const db = getActivationRtdb();
    await update(ref(db, `${LICENSES_ROOT}/${deviceId}`), { active });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal mengubah status lisensi perangkat di Firebase'),
    };
  }
}

export async function deleteLicenseFromFirebaseRtdb(
  deviceIdRaw: string
): Promise<{ ok: boolean; error?: string; permissionDenied?: boolean }> {
  const deviceId = normalizeDeviceId(deviceIdRaw);
  if (!DEVICE_ID_REGEX.test(deviceId)) {
    return { ok: false, error: 'ID Perangkat tidak valid.' };
  }
  try {
    const db = getActivationRtdb();
    await remove(ref(db, `${LICENSES_ROOT}/${deviceId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: parseErrorMessage(err, 'Gagal menghapus lisensi perangkat dari Firebase'),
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
      .filter(([key, val]) => DEVICE_ID_REGEX.test(normalizeDeviceId(key)) && val && typeof val === 'object')
      .map(([key, val]) => ({
        deviceId: normalizeDeviceId(val.deviceId || key),
        code: normalizeCode(String(val.code || '')),
        npsn: val.npsn ? normalizeNpsn(String(val.npsn)) : undefined,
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
      error: parseErrorMessage(err, 'Gagal memuat daftar lisensi perangkat dari Firebase'),
    };
  }
}
