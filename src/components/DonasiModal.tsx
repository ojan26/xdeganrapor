import { useState } from 'react';
import { Check, Copy, Download, Heart, Maximize2, X } from 'lucide-react';
import { WhatsAppInlineButton } from './WhatsAppChatButton';

export const QRIS_IMAGE_PATH = '/assets/qris-donasi.jpeg';
export const QRIS_MERCHANT_NAME = 'X-DEGAN - ELECTRONICS';
export const QRIS_NMID = 'ID1026494256385';

interface DonasiBannerCardProps {
  onOpenDonasi: () => void;
}

export function DonasiBannerCard({ onOpenDonasi }: DonasiBannerCardProps) {
  return (
    <div className="no-print rounded-2xl border border-blue-100 bg-gradient-to-br from-[#f8fbff] to-[#eef5ff] p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          <button
            type="button"
            onClick={onOpenDonasi}
            className="group relative h-24 w-20 sm:h-28 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xs hover:border-[#0f4494] transition-colors"
            title="Klik untuk memperbesar QRIS"
          >
            <img
              src={QRIS_IMAGE_PATH}
              alt={`QRIS Donasi Pengembangan ${QRIS_MERCHANT_NAME}`}
              className="h-full w-full rounded-lg object-cover object-center"
            />
          </button>
          <div className="min-w-0 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-50 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-rose-700">
              <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
              Donasi Pengembangan
            </span>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Dukung Pengembangan X-Degan Rapor
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 max-w-xl">
              Dukungan sukarela melalui QRIS <strong className="text-slate-800">{QRIS_MERCHANT_NAME}</strong> (<span className="font-mono">{QRIS_NMID}</span>) membantu pemeliharaan dan pengembangan fitur baru.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={onOpenDonasi}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] transition-colors whitespace-nowrap"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Perbesar QRIS
          </button>
          <WhatsAppInlineButton message="Halo X-Degan, saya ingin konfirmasi donasi pengembangan / bertanya seputar X-Degan Rapor." />
        </div>
      </div>
    </div>
  );
}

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
