import { verifyLicenseInFirebaseRtdb } from './firebaseActivationService';

export const OWNER_GENERATOR_NPSN = '20530923';
export const ACTIVATION_STORAGE_KEY = 'erapor_activation_v1';

export interface StoredActivation {
  npsn: string;
  code: string;
  verifiedAt: string;
}

export interface ActivationVerifyResult {
  ok: boolean;
  valid: boolean;
  npsn?: string;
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
  npsn: string;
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

export function normalizeCodeClient(raw?: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function readStoredActivation(): StoredActivation | null {
  try {
    const raw = localStorage.getItem(ACTIVATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredActivation>;
    if (
      typeof parsed.npsn === 'string' &&
      typeof parsed.code === 'string' &&
      typeof parsed.verifiedAt === 'string'
    ) {
      return {
        npsn: normalizeNpsnClient(parsed.npsn),
        code: normalizeCodeClient(parsed.code),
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
        npsn: normalizeNpsnClient(data.npsn),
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

export function isActivatedForNpsn(currentNpsn?: string): boolean {
  const npsn = normalizeNpsnClient(currentNpsn);
  if (!npsn) return false;
  const stored = readStoredActivation();
  return Boolean(stored && stored.npsn === npsn && stored.code.length > 0);
}

export async function verifyActivationOnline(
  npsnRaw: string,
  codeRaw: string
): Promise<ActivationVerifyResult> {
  const npsn = normalizeNpsnClient(npsnRaw);
  const code = normalizeCodeClient(codeRaw);
  const result = await verifyLicenseInFirebaseRtdb(npsn, code);
  if (result.ok && result.valid) {
    saveStoredActivation({
      npsn,
      code,
      verifiedAt: result.verifiedAt || new Date().toISOString(),
    });
  }
  return {
    ok: result.ok,
    valid: result.valid,
    npsn: result.npsn,
    verifiedAt: result.verifiedAt,
    message: result.message,
    error: result.error,
    offline: result.offline,
  };
}

export async function fetchAdminStatus(): Promise<ActivationAdminStatus> {
  const res = await fetch('/api/activation/admin/status');
  return (await res.json()) as ActivationAdminStatus;
}

export async function setupAdminPasscode(
  passcode: string
): Promise<{ ok: boolean; token?: string; message?: string; error?: string }> {
  const res = await fetch('/api/activation/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  return (await res.json()) as {
    ok: boolean;
    token?: string;
    message?: string;
    error?: string;
  };
}

export async function loginAdminPasscode(
  passcode: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  const res = await fetch('/api/activation/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  return (await res.json()) as { ok: boolean; token?: string; error?: string };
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
  payload: { npsn: string; namaSekolah?: string; catatan?: string }
): Promise<{ ok: boolean; record?: ActivationIssuedRecord; error?: string; unauthorized?: boolean }> {
  const res = await fetch('/api/activation/admin/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    ok: boolean;
    record?: ActivationIssuedRecord;
    error?: string;
  };
  return { ...data, unauthorized: res.status === 401 };
}

export async function fetchAdminHistory(
  token: string
): Promise<{
  ok: boolean;
  history?: ActivationIssuedRecord[];
  error?: string;
  unauthorized?: boolean;
}> {
  const res = await fetch('/api/activation/admin/history', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as {
    ok: boolean;
    history?: ActivationIssuedRecord[];
    error?: string;
  };
  return { ...data, unauthorized: res.status === 401 };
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
  const res = await fetch(`/api/activation/admin/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as {
    ok: boolean;
    history?: ActivationIssuedRecord[];
    error?: string;
  };
  return { ...data, unauthorized: res.status === 401 };
}
