import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  normalizeCodeClient,
  normalizeNpsnClient,
  verifyActivationOnline,
} from '../services/activationService';
import { buildWhatsAppUrl } from './WhatsAppChatButton';

interface ActivationModalProps {
  open: boolean;
  onClose: () => void;
  namaSekolah: string;
  npsn: string;
  isActivated: boolean;
  activatedCode?: string;
  onActivated: (npsn: string, code: string) => void;
  onGoToProfile: () => void;
  onOpenDonasi?: () => void;
}

export function ActivationModal({
  open,
  onClose,
  namaSekolah,
  npsn,
  isActivated,
  activatedCode,
  onActivated,
  onGoToProfile,
  onOpenDonasi,
}: ActivationModalProps) {
  const cleanNpsn = normalizeNpsnClient(npsn);
  const hasValidNpsn = /^\d{5,12}$/.test(cleanNpsn);

  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedNpsn, setCopiedNpsn] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setCodeInput(isActivated && activatedCode ? activatedCode : '');
      setFeedback(null);
      setCopiedNpsn(false);
    }
  }, [open, isActivated, activatedCode]);

  if (!open) return null;

  const handleCopyNpsn = async () => {
    if (!cleanNpsn) return;
    try {
      await navigator.clipboard.writeText(cleanNpsn);
      setCopiedNpsn(true);
      window.setTimeout(() => setCopiedNpsn(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasValidNpsn) {
      setFeedback({
        type: 'err',
        text: 'NPSN sekolah belum diisi dengan benar. Silakan lengkapi di menu Profile terlebih dahulu.',
      });
      return;
    }
    const cleanCode = normalizeCodeClient(codeInput);
    if (!cleanCode) {
      setFeedback({ type: 'err', text: 'Masukkan kode aktivasi terlebih dahulu.' });
      return;
    }

    setLoading(true);
    setFeedback(null);
    const result = await verifyActivationOnline(cleanNpsn, cleanCode);
    setLoading(false);

    if (result.ok && result.valid) {
      setFeedback({
        type: 'ok',
        text:
          result.message ||
          `Aktivasi berhasil! Daftar TP dan Daftar Kegiatan Kokurikuler kini terbuka untuk NPSN ${cleanNpsn}.`,
      });
      onActivated(cleanNpsn, cleanCode);
    } else {
      setFeedback({
        type: 'err',
        text: result.error || 'Kode aktivasi tidak valid untuk NPSN sekolah ini.',
      });
    }
  };

  const waMessage = `Halo Admin X-Degan Rapor, saya ingin mengaktifkan fitur Daftar TP & Daftar Kegiatan Kokurikuler.\n\nNama Sekolah: ${namaSekolah || '-'}\nNPSN: ${cleanNpsn || '(belum diisi)'}\n\nMohon informasi kode aktivasinya. Terima kasih.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-[#13479a] via-[#0f4494] to-[#08285c] px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal aktivasi"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-start gap-3 pr-8">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              {isActivated ? (
                <ShieldCheck className="h-6 w-6 text-emerald-300" />
              ) : (
                <Lock className="h-6 w-6 text-amber-300" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {isActivated ? 'Fitur Referensi Sudah Aktif' : 'Aktivasi Daftar TP & Kokurikuler'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-blue-100/90">
                1 kode aktivasi berbasis NPSN membuka seluruh Bank Referensi TP (Kelas 1–6) dan
                120 Pilihan Kegiatan Kokurikuler SD (Kelas 1–6) dengan verifikasi online via
                Firebase.
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          {/* School NPSN Info */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">
                {namaSekolah || 'Sekolah Belum Dinamai'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-600">
                NPSN:{' '}
                <span className="font-mono font-bold text-[#0f4494]">
                  {cleanNpsn || 'Belum diisi'}
                </span>
              </p>
            </div>
            {hasValidNpsn ? (
              <button
                type="button"
                onClick={handleCopyNpsn}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedNpsn ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin NPSN
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToProfile();
                }}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-600"
              >
                Isi NPSN di Profile
              </button>
            )}
          </div>

          {/* Feedback */}
          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Code Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700">Kode Aktivasi (Format XDGN)</span>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(normalizeCodeClient(e.target.value))}
                  placeholder="XDGN-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-sm font-bold tracking-wider text-slate-900 uppercase focus:border-[#0f4494] focus:outline-none"
                />
              </div>
              <span className="block text-[11px] text-slate-500">
                Verifikasi membutuhkan koneksi internet. Setelah aktif, fitur tetap bisa digunakan
                secara offline untuk NPSN ini.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || !hasValidNpsn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi Online...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verifikasi Online &amp; Aktifkan
                </>
              )}
            </button>
          </form>

          {/* Help / Request Code Actions */}
          <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <a
              href={buildWhatsAppUrl(waMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b9669] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#087d57]"
            >
              <MessageCircle className="h-4 w-4" />
              Minta Kode via WhatsApp
            </a>
            {onOpenDonasi && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDonasi();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                Info Donasi Pengembangan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
