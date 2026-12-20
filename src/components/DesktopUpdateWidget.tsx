import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';

export type DesktopUpdateStatus =
  | 'idle'
  | 'unsupported'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface DesktopUpdateState {
  ok: boolean;
  available: boolean;
  status: DesktopUpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  percent?: number;
  message?: string;
  checkedAt?: string;
}

const POLL_IDLE_MS = 10 * 60 * 1000;
const POLL_ACTIVE_MS = 1500;

async function fetchDesktopUpdateStatus(): Promise<DesktopUpdateState | null> {
  try {
    const res = await fetch('/api/desktop/update/status', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    const data = (await res.json()) as DesktopUpdateState;
    if (!data || !data.ok) return null;
    return data;
  } catch {
    return null;
  }
}

export function DesktopUpdateBanner() {
  const [state, setState] = useState<DesktopUpdateState | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string>('');
  const [installing, setInstalling] = useState(false);

  const refresh = useCallback(async () => {
    const next = await fetchDesktopUpdateStatus();
    if (next) setState(next);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!state || !state.available) return;
    const isActive =
      state.status === 'checking' ||
      state.status === 'downloading' ||
      state.status === 'available';
    const timer = window.setInterval(refresh, isActive ? POLL_ACTIVE_MS : POLL_IDLE_MS);
    return () => window.clearInterval(timer);
  }, [state, refresh]);

  const handleInstall = async () => {
    setInstalling(true);
    try {
      await fetch('/api/desktop/update/install', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
    } catch {
      setInstalling(false);
    }
  };

  if (!state || !state.available) return null;
  if (
    state.status !== 'available' &&
    state.status !== 'downloading' &&
    state.status !== 'downloaded'
  ) {
    return null;
  }

  const versionKey = state.latestVersion || 'update';
  if (dismissedVersion === versionKey && state.status !== 'downloaded') {
    return null;
  }

  return (
    <div
      className={`mb-4 flex flex-col gap-2.5 rounded-2xl border px-4 py-3 text-xs shadow-xs sm:flex-row sm:items-center sm:justify-between ${
        state.status === 'downloaded'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
          : 'border-blue-200 bg-blue-50 text-[#0b3473]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {state.status === 'downloaded' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        ) : state.status === 'downloading' ? (
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#0f4494]" />
        ) : (
          <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4494]" />
        )}
        <div className="space-y-0.5">
          <p className="font-bold">
            {state.status === 'downloaded'
              ? `Pembaruan v${state.latestVersion} siap dipasang`
              : state.status === 'downloading'
              ? `Mengunduh pembaruan v${state.latestVersion} (${Math.round(state.percent || 0)}%)...`
              : `Versi terbaru v${state.latestVersion} tersedia`}
          </p>
          <p className="text-[11px] opacity-85">
            {state.status === 'downloaded'
              ? 'Klik Pasang & Restart untuk memperbarui aplikasi beserta server lokal secara otomatis.'
              : 'Data rapor offline Anda di komputer ini tetap aman dan tidak akan terhapus.'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {state.status === 'downloaded' ? (
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {installing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            Pasang &amp; Restart
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDismissedVersion(versionKey)}
            className="rounded-lg border border-blue-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white"
          >
            Sembunyikan
          </button>
        )}
      </div>
    </div>
  );
}

export function DesktopUpdateCheckButton() {
  const [state, setState] = useState<DesktopUpdateState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const next = await fetchDesktopUpdateStatus();
    if (next) setState(next);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCheck = async () => {
    setBusy(true);
    try {
      await fetch('/api/desktop/update/check', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      await load();
    } catch {
      // Ignore offline error
    } finally {
      setBusy(false);
    }
  };

  if (!state || !state.available) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCheck}
        disabled={busy || state.status === 'checking' || state.status === 'downloading'}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${
            busy || state.status === 'checking' ? 'animate-spin' : ''
          }`}
        />
        Cek Pembaruan
      </button>
      {state.status === 'not-available' && (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Sudah versi terbaru (v{state.currentVersion})
        </span>
      )}
      {state.status === 'error' && state.message && (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800">
          <AlertCircle className="h-3.5 w-3.5" />
          {state.message}
        </span>
      )}
    </div>
  );
}
