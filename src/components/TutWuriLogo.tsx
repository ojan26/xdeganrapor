export const TUT_WURI_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <!-- Outer blue pentagon shield with smooth rounded corners -->
  <path d="M120 12 L214 64 L196 184 L120 228 L44 184 L26 64 Z" fill="#1888cc" stroke="#0c6da8" stroke-width="4" stroke-linejoin="round"/>
  <!-- Inner slight highlight border -->
  <path d="M120 20 L206 68 L189 179 L120 219 L51 179 L34 68 Z" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.35" stroke-linejoin="round"/>

  <!-- Curved banner path for TUT WURI HANDAYANI -->
  <defs>
    <path id="twh-arc" d="M 46 112 A 76 76 0 0 1 194 112"/>
  </defs>
  <text font-family="Arial, Helvetica, sans-serif" font-size="16.5" font-weight="800" fill="#0d1b2a" letter-spacing="1.2">
    <textPath href="#twh-arc" startOffset="50%" text-anchor="middle">TUT WURI HANDAYANI</textPath>
  </text>

  <!-- White stylized Garuda wings (left & right) -->
  <path d="M112 162 C92 156 68 148 56 128 C51 119 52 108 58 102 C63 112 72 117 82 119 C70 112 63 102 64 90 C71 100 81 107 93 110 C82 101 77 91 79 81 C87 93 96 102 109 109 L112 162 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M128 162 C148 156 172 148 184 128 C189 119 188 108 182 102 C177 112 168 117 158 119 C170 112 177 102 176 90 C169 100 159 107 147 110 C158 101 163 91 161 81 C153 93 144 102 131 109 L128 162 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round"/>

  <!-- White central tail/crown feathers (Garuda tail) -->
  <path d="M98 112 L94 66 C94 62 100 60 103 65 L108 98 L108 58 C108 53 115 52 117 57 L119 95 L120 52 C121 47 127 47 128 52 L130 95 L132 57 C134 52 141 53 141 58 L141 98 L146 65 C149 60 155 62 155 66 L149 112 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2" stroke-linejoin="round"/>

  <!-- Belencong lamp / flame -->
  <path d="M120 152 C108 144 106 128 115 112 C117 107 119 102 120 96 C121 102 123 107 125 112 C134 128 132 144 120 152 Z" fill="#ffd60a" stroke="#1b263b" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M120 146 C114 140 114 130 120 118 C126 130 126 140 120 146 Z" fill="#fff3b0"/>

  <!-- Lamp base -->
  <path d="M114 152 H126 L123 163 H117 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2"/>

  <!-- Stylized open book at bottom -->
  <path d="M62 174 C80 163 100 164 120 176 C140 164 160 163 178 174 L173 190 C156 180 138 181 120 192 C102 181 84 180 67 190 Z" fill="#ffffff" stroke="#1b263b" stroke-width="2.3" stroke-linejoin="round"/>
  <line x1="120" y1="176" x2="120" y2="192" stroke="#1b263b" stroke-width="2"/>
  <path d="M74 178 C88 172 103 173 114 180" fill="none" stroke="#1888cc" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M166 178 C152 172 137 173 126 180" fill="none" stroke="#1888cc" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

export function TutWuriLogo({
  src,
  className = 'h-32 w-32',
}: {
  src?: string;
  className?: string;
}) {
  if (src) {
    return <img src={src} alt="Logo Tut Wuri Handayani" className={`${className} object-contain`} />;
  }
  const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(TUT_WURI_SVG_STRING)}`;
  return <img src={encoded} alt="Logo Tut Wuri Handayani" className={`${className} object-contain`} />;
}

export function StudentPhotoPlaceholder({
  src,
  className = 'h-[136px] w-[104px]',
}: {
  src?: string;
  className?: string;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt="Pas Foto Peserta Didik"
        className={`${className} object-cover border border-black/30 bg-white`}
      />
    );
  }
  return (
    <div
      className={`${className} bg-[#e0e0e0] flex items-end justify-center overflow-hidden`}
      aria-label="Placeholder Pas Foto 3x4"
    >
      <svg viewBox="0 0 100 130" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="130" fill="#e0e0e0" />
        {/* Shoulders */}
        <path d="M10 130 C10 98 28 88 50 88 C72 88 90 98 90 130 Z" fill="#a8a8a8" />
        {/* Neck */}
        <rect x="40" y="72" width="20" height="20" rx="6" fill="#a8a8a8" />
        {/* Head */}
        <ellipse cx="50" cy="48" rx="22" ry="26" fill="#a8a8a8" />
      </svg>
    </div>
  );
}

export async function imageSrcToPngDataUrl(src: string, size = 512): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 1;
        const canvas = document.createElement('canvas');
        if (ratio >= 1) {
          canvas.width = size;
          canvas.height = Math.round(size / ratio);
        } else {
          canvas.height = size;
          canvas.width = Math.round(size * ratio);
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function getDefaultTutWuriPngDataUrl(): Promise<string | null> {
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(TUT_WURI_SVG_STRING)}`;
  return imageSrcToPngDataUrl(svgUrl, 512);
}

export async function getStudentSilhouettePngDataUrl(): Promise<string | null> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
    <rect width="300" height="400" fill="#e0e0e0"/>
    <path d="M24 400 C24 300 84 268 150 268 C216 268 276 300 276 400 Z" fill="#a8a8a8"/>
    <rect x="120" y="218" width="60" height="60" rx="18" fill="#a8a8a8"/>
    <ellipse cx="150" cy="148" rx="66" ry="78" fill="#a8a8a8"/>
  </svg>`;
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return imageSrcToPngDataUrl(svgUrl, 400);
}
