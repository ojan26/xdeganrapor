import {
  normalizeDeviceId,
  verifyLicenseInFirebaseRtdb,
} from './firebaseActivationService';

export const OWNER_GENERATOR_NPSN = '20530923';
export const ACTIVATION_STORAGE_KEY = 'erapor_activation_device_v2';
export const DEVICE_ID_STORAGE_KEY = 'erapor_device_id_v1';

const DEVICE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const DEVICE_ID_REGEX = /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export interface StoredActivation {
  deviceId: string;
  code: string;
  verifiedAt: string;
}

export interface ActivationVerifyResult {
  ok: boolean;
  valid: boolean;
  deviceId?: string;
  verifiedAt?: string;
  message?: string;
  error?: string;
  offline?: boolean;
}

export interface ActivationAdminStatus {
  ok: boolean;
  ownerNpsn: string;
  envAdminConfigured: boolean;
  envSecretConfigured: boolean;
  needsFirstRunSetup: boolean;
}

export interface ActivationIssuedRecord {
  id: string;
  deviceId: string;
  npsn?: string;
  namaSekolah: string;
  catatan: string;
  code: string;
  createdAt: string;
}

export function normalizeNpsnClient(raw?: string): string {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

export function isOwnerNpsn(raw?: string): boolean {
  return normalizeNpsnClient(raw) === OWNER_GENERATOR_NPSN;
}

export function normalizeDeviceIdClient(raw?: string): string {
  return normalizeDeviceId(raw ?? '');
}

export function isValidDeviceIdClient(raw?: string): boolean {
  return DEVICE_ID_REGEX.test(normalizeDeviceIdClient(raw));
}

export function normalizeCodeClient(raw?: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function generateRandomDeviceId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Date.now() * (i + 1)) & 0xff;
    }
  }
  const chars = Array.from(bytes, (b) => DEVICE_ALPHABET[b % DEVICE_ALPHABET.length]);
  return `DEV-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export function getOrCreateLocalDeviceId(): string {
  try {
    const existing = normalizeDeviceIdClient(localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '');
    if (DEVICE_ID_REGEX.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage read errors
  }

  const created = generateRandomDeviceId();
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
  } catch {
    // Ignore storage quota errors
  }
  return created;
}

export async function syncDeviceIdFromDesktop(fallbackDeviceId?: string): Promise<string> {
  const localId = fallbackDeviceId && isValidDeviceIdClient(fallbackDeviceId)
    ? normalizeDeviceIdClient(fallbackDeviceId)
    : getOrCreateLocalDeviceId();
  try {
    const res = await fetch('/api/device/id', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return localId;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      source?: string;
      deviceId?: string | null;
    };
    if (data.ok && data.source === 'desktop' && data.deviceId && isValidDeviceIdClient(data.deviceId)) {
      const desktopId = normalizeDeviceIdClient(data.deviceId);
      try {
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, desktopId);
      } catch {
        // Ignore storage write errors
      }
      return desktopId;
    }
  } catch {
    // Offline or running without local bridge server
  }
  return localId;
}

export function readStoredActivation(): StoredActivation | null {
  try {
    const raw = localStorage.getItem(ACTIVATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredActivation>;
    if (
      typeof parsed.deviceId === 'string' &&
      typeof parsed.code === 'string' &&
      typeof parsed.verifiedAt === 'string'
    ) {
      const deviceId = normalizeDeviceIdClient(parsed.deviceId);
      const code = normalizeCodeClient(parsed.code);
      if (!DEVICE_ID_REGEX.test(deviceId) || !code) return null;
      return {
        deviceId,
        code,
        verifiedAt: parsed.verifiedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredActivation(data: StoredActivation): void {
  try {
    localStorage.setItem(
      ACTIVATION_STORAGE_KEY,
      JSON.stringify({
        deviceId: normalizeDeviceIdClient(data.deviceId),
        code: normalizeCodeClient(data.code),
        verifiedAt: data.verifiedAt,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredActivation(): void {
  try {
    localStorage.removeItem(ACTIVATION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function isActivatedForDevice(currentDeviceId?: string, currentNpsn?: string): boolean {
  if (isOwnerNpsn(currentNpsn)) return true;
  const deviceId = normalizeDeviceIdClient(currentDeviceId);
  if (!DEVICE_ID_REGEX.test(deviceId)) return false;
  const stored = readStoredActivation();
  return Boolean(stored && stored.deviceId === deviceId && stored.code.length > 0);
}

export async function verifyActivationOnline(
  deviceIdRaw: string,
  codeRaw: string
): Promise<ActivationVerifyResult> {
  const deviceId = normalizeDeviceIdClient(deviceIdRaw);
  const code = normalizeCodeClient(codeRaw);
  const result = await verifyLicenseInFirebaseRtdb(deviceId, code);
  if (result.ok && result.valid) {
    saveStoredActivation({
      deviceId,
      code,
      verifiedAt: result.verifiedAt || new Date().toISOString(),
    });
  }
  return {
    ok: result.ok,
    valid: result.valid,
    deviceId: result.deviceId,
    verifiedAt: result.verifiedAt,
    message: result.message,
    error: result.error,
    offline: result.offline,
  };
}

async function parseActivationJson<T extends { ok?: boolean; error?: string }>(
  res: Response
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const raw = await res.text().catch(() => '');
    const isHtml = /^<!doctype html|^<html/i.test(raw.trim());
    if (isHtml || res.status === 404) {
      throw new Error(
        'Endpoint generator aktivasi belum tersedia di server ini. Jalankan server lokal atau perbarui installer desktop (.msi/.exe) ke build terbaru.'
      );
    }
    throw new Error(`Respons server generator tidak valid (HTTP ${res.status}).`);
  }
  return (await res.json()) as T;
}

function getNetworkErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message && !/failed to fetch|networkerror/i.test(err.message)) {
    return err.message;
  }
  return 'Tidak dapat menghubungi server generator. Pastikan server lokal sedang berjalan.';
}

export async function fetchAdminStatus(): Promise<ActivationAdminStatus> {
  const res = await fetch('/api/activation/admin/status', {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = await parseActivationJson<ActivationAdminStatus & { error?: string }>(res);
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Gagal memeriksa status server aktivasi (HTTP ${res.status}).`);
  }
  return data;
}

export async function setupAdminPasscode(
  passcode: string
): Promise<{ ok: boolean; token?: string; message?: string; error?: string }> {
  try {
    const res = await fetch('/api/activation/admin/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    return await parseActivationJson<{
      ok: boolean;
      token?: string;
      message?: string;
      error?: string;
    }>(res);
  } catch (err) {
    return { ok: false, error: getNetworkErrorMessage(err) };
  }
}

export async function loginAdminPasscode(
  passcode: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  try {
    const res = await fetch('/api/activation/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    return await parseActivationJson<{ ok: boolean; token?: string; error?: string }>(res);
  } catch (err) {
    return { ok: false, error: getNetworkErrorMessage(err) };
  }
}

export async function logoutAdminSession(token: string): Promise<void> {
  try {
    await fetch('/api/activation/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore logout network error
  }
}

export async function generateActivationCode(
  token: string,
  payload: { deviceId: string; npsn?: string; namaSekolah?: string; catatan?: string }
): Promise<{ ok: boolean; record?: ActivationIssuedRecord; error?: string; unauthorized?: boolean }> {
  try {
    const res = await fetch('/api/activation/admin/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await parseActivationJson<{
      ok: boolean;
      record?: ActivationIssuedRecord;
      error?: string;
    }>(res);
    return { ...data, unauthorized: res.status === 401 };
  } catch (err) {
    return { ok: false, error: getNetworkErrorMessage(err) };
  }
}

export async function fetchAdminHistory(
  token: string
): Promise<{
  ok: boolean;
  history?: ActivationIssuedRecord[];
  error?: string;
  unauthorized?: boolean;
}> {
  try {
    const res = await fetch('/api/activation/admin/history', {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const data = await parseActivationJson<{
      ok: boolean;
      history?: ActivationIssuedRecord[];
      error?: string;
    }>(res);
    return { ...data, unauthorized: res.status === 401 };
  } catch (err) {
    return { ok: false, error: getNetworkErrorMessage(err) };
  }
}

export async function deleteAdminHistoryItem(
  token: string,
  id: string
): Promise<{
  ok: boolean;
  history?: ActivationIssuedRecord[];
  error?: string;
  unauthorized?: boolean;
}> {
  try {
    const res = await fetch(`/api/activation/admin/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
    const data = await parseActivationJson<{
      ok: boolean;
      history?: ActivationIssuedRecord[];
      error?: string;
    }>(res);
    return { ...data, unauthorized: res.status === 401 };
  } catch (err) {
    return { ok: false, error: getNetworkErrorMessage(err) };
  }
}
