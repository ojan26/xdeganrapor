import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Laptop,
  Share2,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const PWA_DISMISS_KEY = 'xdegan_pwa_popup_dismissed_at';

interface PWAInstallModalProps {
  open: boolean;
  onClose: (suppressForDay?: boolean) => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isSafariDesktop: boolean;
  isInIframe: boolean;
  topLevelInstallUrl: string;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function PWAInstallModal({
  open,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  isSafariDesktop,
  isInIframe,
  topLevelInstallUrl,
  onInstall,
}: PWAInstallModalProps) {
  const [installing, setInstalling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleInstallClick = async () => {
    setInstalling(true);
    setStatusMessage(null);
    const outcome = await onInstall();
    setInstalling(false);
    if (outcome === 'accepted') {
      setStatusMessage('X-Degan Rapor berhasil dipasang! Cek ikonnya di Desktop / Start Menu.');
    } else if (outcome === 'dismissed') {
      setStatusMessage('Pemasangan dibatalkan. Anda bisa memasangnya kapan saja lewat tombol "Pasang App".');
    } else {
      setStatusMessage('Browser belum membuka dialog otomatis. Ikuti langkah pemasangan manual di bawah.');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={() => onClose(true)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Royal Blue Header */}
        <div className="relative bg-gradient-to-br from-[#13479a] via-[#0f4494] to-[#08285c] px-5 py-5 text-white">
          <button
            type="button"
            onClick={() => onClose(true)}
            className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-white transition-colors"
            aria-label="Tutup popup pasang aplikasi"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3.5 pr-8">
            <img
              src="/pwa-192x192.png"
              alt="Ikon X-Degan Rapor"
              className="h-14 w-14 shrink-0 rounded-2xl bg-white/10 p-0.5 shadow-lg ring-2 ring-white/30"
            />
            <div className="min-w-0 leading-snug">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <Laptop className="h-3 w-3" />
                Aplikasi Desktop Offline
              </span>
              <h2 id="pwa-install-title" className="mt-1 text-base font-bold leading-tight">
                Pasang X-Degan Rapor ke Laptop
              </h2>
              <p className="text-xs text-blue-100/90">
                Buka langsung dari Desktop &amp; gunakan tanpa internet
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Benefits */}
          <div className="grid grid-cols-1 gap-2.5">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Bisa dipakai 100% offline:</strong> file aplikasi tersimpan di cache browser laptop sehingga tetap terbuka saat tidak ada internet.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4494]" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Database aman di laptop:</strong> data siswa, nilai, mapel, dan rapor tersimpan lokal di PC (IndexedDB) + bisa backup <span className="font-mono">.json</span>.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3">
              <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Tampil seperti aplikasi asli:</strong> punya ikon sendiri di Desktop / Taskbar dan jendela penuh tanpa bilah browser.
              </div>
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-[#0f4494]">
              {statusMessage}
            </div>
          )}

          {isInstalled ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              X-Degan Rapor sudah terpasang di perangkat ini
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0f4494] to-[#1557c0] px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-900/20 hover:from-[#0b3473] hover:to-[#0f4494] disabled:opacity-60 transition-all"
            >
              <Download className="h-4 w-4" />
              {installing ? 'Membuka dialog pemasangan...' : 'Pasang ke Laptop Sekarang'}
            </button>
          ) : isInIframe ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                <p className="font-bold">Buka di tab browser baru untuk instal langsung</p>
                <p className="mt-1">
                  Chrome &amp; Edge memblokir jendela instal otomatis saat aplikasi berada di dalam pratinjau/iframe. Klik tombol di bawah untuk membuka aplikasi di tab penuh agar tombol <strong>Install ke Laptop</strong> langsung bekerja.
                </p>
              </div>
              <a
                href={topLevelInstallUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0f4494] to-[#1557c0] px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-900/20 hover:from-[#0b3473] hover:to-[#0f4494] transition-all"
              >
                <ExternalLink className="h-4 w-4" />
                Buka di Tab Baru &amp; Install
              </a>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-900">
                {isIOS
                  ? 'Cara Pasang di iPhone / iPad (Safari):'
                  : isSafariDesktop
                  ? 'Cara Pasang di MacBook (Safari):'
                  : 'Cara Pasang di Laptop (Chrome / Edge):'}
              </p>
              {isIOS ? (
                <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>
                    Tekan tombol <strong className="inline-flex items-center gap-0.5 text-slate-800"><Share2 className="h-3 w-3" /> Share</strong> di bilah bawah Safari.
                  </li>
                  <li>Gulir lalu pilih <strong className="text-slate-800">Add to Home Screen</strong>.</li>
                  <li>Tekan <strong className="text-slate-800">Add</strong> untuk memasang X-Degan Rapor.</li>
                </ol>
              ) : isSafariDesktop ? (
                <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>Buka menu <strong className="text-slate-800">File</strong> di bilah atas Safari.</li>
                  <li>Pilih <strong className="text-slate-800">Add to Dock…</strong> lalu klik <strong className="text-slate-800">Add</strong>.</li>
                </ol>
              ) : (
                <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                  <li>
                    Buka aplikasi ini langsung di tab baru <strong className="text-slate-800">Google Chrome</strong> atau <strong className="text-slate-800">Microsoft Edge</strong>.
                  </li>
                  <li>
                    Klik ikon <strong className="text-slate-800">Install (komputer + panah)</strong> di ujung kanan bilah alamat browser — atau menu <strong className="text-slate-800">⋮</strong> &rarr; <strong className="text-slate-800">Simpan dan bagikan</strong> &rarr; <strong className="text-slate-800">Instal X-Degan Rapor</strong>.
                  </li>
                  <li>
                    Setelah terpasang, ikon <strong className="text-slate-800">X-Degan Rapor</strong> muncul di Desktop &amp; bisa dibuka offline.
                  </li>
                </ol>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onClose(true)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
            >
              Ingatkan besok saja
            </button>
            <button
              type="button"
              onClick={() => onClose(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  onClick: () => void;
  isInstalled: boolean;
  isInstallable?: boolean;
}

export function PWAInstallButton({
  onClick,
  isInstalled,
  isInstallable,
}: PWAInstallButtonProps) {
  if (isInstalled) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0f4494] to-[#1557c0] px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:from-[#0b3473] hover:to-[#0f4494] transition-all whitespace-nowrap shrink-0"
      title={
        isInstallable
          ? 'Klik untuk langsung memasang X-Degan Rapor ke laptop'
          : 'Lihat cara pasang X-Degan Rapor ke laptop agar bisa dibuka offline'
      }
    >
      {isInstallable ? (
        <Download className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Laptop className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="hidden sm:inline">
        {isInstallable ? 'Install ke Laptop' : 'Pasang App'}
      </span>
      <span className="sr-only sm:hidden">Pasang App</span>
    </button>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-5 left-5 z-40 flex items-center gap-2 rounded-full border border-amber-300 bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline — Cache &amp; data lokal aktif</span>
    </div>
  );
}
