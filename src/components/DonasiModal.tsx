import { useState } from 'react';
import { Check, Copy, Download, Heart, X } from 'lucide-react';

export const QRIS_IMAGE_PATH = '/assets/qris-donasi.jpeg';
export const QRIS_MERCHANT_NAME = 'X-DEGAN - ELECTRONICS';
export const QRIS_NMID = 'ID1026494256385';

interface DonasiModalProps {
  open: boolean;
  onClose: () => void;
}

export function DonasiModal({ open, onClose }: DonasiModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyNmid = async () => {
    try {
      await navigator.clipboard.writeText(QRIS_NMID);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored if blocked in iframe
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="donasi-modal-title"
    >
      <div
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0f4494] to-[#1557c0] px-5 py-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Heart className="h-5 w-5 text-rose-200 fill-rose-200" />
            </div>
            <div className="min-w-0">
              <h2 id="donasi-modal-title" className="text-base font-bold leading-tight">
                Donasi Pengembangan
              </h2>
              <p className="text-xs text-blue-100 truncate">
                Dukung pembaruan fitur X-Degan Rapor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors shrink-0"
            aria-label="Tutup jendela donasi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 text-center">
            Aplikasi ini dapat digunakan secara gratis dan offline di PC. Jika dirasa bermanfaat, Anda dapat memberikan dukungan sukarela untuk pengembangan dan pemeliharaan fitur selanjutnya melalui QRIS di bawah ini.
          </p>

          <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <img
              src={QRIS_IMAGE_PATH}
              alt={`QRIS Donasi Pengembangan ${QRIS_MERCHANT_NAME}`}
              className="w-full h-auto rounded-xl object-contain"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center space-y-1">
            <p className="text-xs font-bold tracking-wide text-slate-900">
              {QRIS_MERCHANT_NAME}
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
              <span className="font-mono font-medium">NMID: {QRIS_NMID}</span>
              <button
                type="button"
                onClick={handleCopyNmid}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0f4494] hover:bg-blue-50 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Disalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Salin
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <a
              href={QRIS_IMAGE_PATH}
              download="QRIS-Donasi-X-Degan-Rapor.jpeg"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Simpan Gambar QRIS
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
