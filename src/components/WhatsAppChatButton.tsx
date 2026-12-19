import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Send, X } from 'lucide-react';

export const WA_DISPLAY_NUMBER = '082301838321';
export const WA_INTL_NUMBER = '6282301838321';

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${WA_INTL_NUMBER}?text=${encodeURIComponent(message)}`;
}

const QUICK_TOPICS = [
  'Halo X-Degan, saya ingin bertanya tentang aplikasi X-Degan Rapor.',
  'Halo X-Degan, saya butuh bantuan import Excel / cetak PDF rapor.',
  'Halo X-Degan, saya ingin konfirmasi donasi pengembangan / request fitur.',
];

function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.82 14.12c-.24.68-1.41 1.31-1.95 1.39-.5.07-1.13.1-1.83-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.15-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .38 0 .55.01.18.01.41-.07.64.49.24.58.82 2 .89 2.14.07.15.12.32.02.51-.1.19-.15.32-.29.48-.15.17-.3.38-.43.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.35 1.45.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

interface WhatsAppInlineButtonProps {
  message?: string;
  className?: string;
}

export function WhatsAppInlineButton({
  message = QUICK_TOPICS[0],
  className = '',
}: WhatsAppInlineButtonProps) {
  return (
    <a
      href={buildWhatsAppUrl(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#128C7E] via-[#1ea855] to-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-600/35 active:translate-y-0 whitespace-nowrap ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      <WhatsAppIcon className="h-4 w-4 shrink-0" />
      <span>Chat X-Degan</span>
      <span className="hidden sm:inline rounded-md bg-black/15 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-tight text-white/95">
        {WA_DISPLAY_NUMBER}
      </span>
    </a>
  );
}

export function WhatsAppFloatingWidget() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(QUICK_TOPICS[0]);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(WA_DISPLAY_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {/* Expandable Sleek WhatsApp Chat Card */}
      {open && (
        <div
          role="dialog"
          aria-label="Chat X-Degan via WhatsApp"
          className="w-[min(340px,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl shadow-slate-900/20"
        >
          {/* Card Header */}
          <div className="relative bg-gradient-to-r from-[#075E54] via-[#128C7E] to-[#1ea855] px-4 py-3.5 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 ring-2 ring-white/40">
                  <WhatsAppIcon className="h-6 w-6 text-white" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#128C7E] bg-emerald-300" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-sm font-bold tracking-tight">X-Degan Official</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-100">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    Bantuan &amp; Dukungan via WhatsApp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                aria-label="Tutup jendela chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Card Body */}
          <div className="p-4 space-y-3 bg-[#f7faf8]">
            {/* Number Copy Strip */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-white px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <MessageCircle className="h-4 w-4 shrink-0 text-[#128C7E]" />
                <div className="leading-tight min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Nomor WhatsApp
                  </p>
                  <p className="font-mono text-xs font-bold text-slate-900">
                    {WA_DISPLAY_NUMBER}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors shrink-0"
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

            {/* Quick message chips */}
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Pilih Pesan Cepat
              </p>
              <div className="space-y-1.5">
                {QUICK_TOPICS.map((topic) => {
                  const selected = message === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setMessage(topic)}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-[11.5px] leading-snug transition-colors ${
                        selected
                          ? 'border-[#1ea855] bg-emerald-50 font-semibold text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50/40'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Message */}
            <div>
              <label htmlFor="wa-custom-msg" className="sr-only">
                Tulis pesan WhatsApp
              </label>
              <textarea
                id="wa-custom-msg"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tulis pesan Anda untuk X-Degan..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#1ea855] focus:outline-none"
              />
            </div>

            {/* Primary CTA */}
            <a
              href={buildWhatsAppUrl(message)}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#128C7E] via-[#1ea855] to-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition-all hover:shadow-lg hover:shadow-emerald-600/40"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span>Kirim Pesan di WhatsApp</span>
              <ExternalLink className="h-3 w-3 opacity-80 shrink-0" />
            </a>
          </div>
        </div>
      )}

      {/* Sleek Floating Pill Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Tutup chat WhatsApp X-Degan' : 'Chat X-Degan via WhatsApp'}
        className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-[#075E54] via-[#128C7E] to-[#25D366] p-1.5 pr-4 sm:pr-5 text-white shadow-xl shadow-emerald-700/35 ring-2 ring-white/80 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-emerald-600/45 active:translate-y-0"
      >
        {/* Shimmer sweep on hover */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
        />

        {/* Icon circle with live pulse dot */}
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs">
          {open ? (
            <X className="h-5 w-5" />
          ) : (
            <WhatsAppIcon className="h-6 w-6 transition-transform duration-200 group-hover:scale-110" />
          )}
          {!open && (
            <span className="absolute right-0.5 top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-200 opacity-80" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-[#128C7E] bg-emerald-300" />
            </span>
          )}
        </span>

        {/* Label stack */}
        <span className="relative flex flex-col items-start leading-tight text-left">
          <span className="text-[13px] font-extrabold tracking-tight">
            {open ? 'Tutup Chat' : 'Chat X-Degan'}
          </span>
          <span className="font-mono text-[10.5px] font-medium text-emerald-100">
            WA {WA_DISPLAY_NUMBER}
          </span>
        </span>
      </button>
    </div>
  );
}
