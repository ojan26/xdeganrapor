import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '5mb' }));

  // Health endpoint for local server diagnostics
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'local-pc-bridge', timestamp: new Date().toISOString() });
  });

  // Dapodik WebService Local Proxy
  // Bridges browser requests to local Dapodik (e.g. http://localhost:5774/WebService/...)
  // avoiding browser CORS restrictions when running on the school PC or LAN.
  const ALLOWED_DAPODIK_ENDPOINTS = new Set([
    '/WebService/getSekolah',
    '/WebService/getRombonganBelajar',
    '/WebService/getPesertaDidik',
    '/WebService/getGtk',
    '/WebService/getPengguna',
    '/WebService/postNilai',
  ]);

  function normalizeDapodikBaseUrl(rawBase: string): URL {
    let candidate = rawBase.trim();
    if (!/^https?:\/\//i.test(candidate)) {
      candidate = `http://${candidate}`;
    }
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Protokol URL harus http:// atau https://');
    }
    if (parsed.username || parsed.password) {
      throw new Error('URL host tidak boleh menyertakan username atau password.');
    }
    // Block cloud link-local metadata endpoints
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'metadata.google.internal' ||
      host === 'metadata.goog' ||
      host === '169.254.169.254' ||
      host.startsWith('169.254.')
    ) {
      throw new Error('Alamat host tujuan tidak diizinkan.');
    }
    // Strip trailing slashes and accidental trailing /WebService suffix
    parsed.pathname = parsed.pathname.replace(/\/+$/, '').replace(/\/webservice$/i, '');
    parsed.search = '';
    parsed.hash = '';
    return parsed;
  }

  function cleanBearerToken(rawToken?: string): string {
    if (!rawToken) return '';
    return rawToken.trim().replace(/^bearer\s+/i, '').trim();
  }

  app.post('/api/dapodik/proxy', async (req, res) => {
    const {
      baseUrl,
      endpoint,
      npsn,
      token,
      method = 'GET',
      payload,
    } = req.body as {
      baseUrl?: string;
      endpoint?: string;
      npsn?: string;
      token?: string;
      method?: 'GET' | 'POST';
      payload?: unknown;
    };

    const trimmedNpsn = String(npsn ?? '').trim();
    const trimmedBase = String(baseUrl ?? '').trim();
    const rawEndpoint = String(endpoint ?? '').trim();

    if (!trimmedBase || !rawEndpoint || !trimmedNpsn) {
      res.status(400).json({
        ok: false,
        status: 0,
        error: 'URL Host Dapodik, endpoint, dan NPSN wajib diisi.',
      });
      return;
    }

    const normalizedEndpoint = rawEndpoint.startsWith('/') ? rawEndpoint : `/${rawEndpoint}`;
    const [endpointPath, endpointQuery] = normalizedEndpoint.split('?');
    if (!ALLOWED_DAPODIK_ENDPOINTS.has(endpointPath)) {
      res.status(400).json({
        ok: false,
        status: 0,
        error: `Endpoint Dapodik "${endpointPath}" tidak didukung.`,
      });
      return;
    }

    let parsedUrl: URL;
    try {
      const base = normalizeDapodikBaseUrl(trimmedBase);
      // URL.pathname always normalizes empty string to '/', so strip it before joining endpointPath
      const basePath = base.pathname.replace(/\/+$/, '');
      parsedUrl = new URL(`${base.origin}${basePath}${endpointPath}`);
      if (endpointQuery) {
        const extraParams = new URLSearchParams(endpointQuery);
        extraParams.forEach((v, k) => parsedUrl.searchParams.set(k, v));
      }
      if (!parsedUrl.searchParams.has('npsn')) {
        parsedUrl.searchParams.set('npsn', trimmedNpsn);
      }
    } catch (err) {
      res.status(400).json({
        ok: false,
        status: 0,
        error:
          err instanceof Error
            ? err.message
            : 'Format URL WebService Dapodik tidak valid. Contoh: http://localhost:5774',
      });
      return;
    }

    const cleanToken = cleanBearerToken(token);
    const httpMethod = method === 'POST' ? 'POST' : 'GET';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (httpMethod === 'POST') {
        headers['Content-Type'] = 'application/json';
      }
      if (cleanToken.length > 0) {
        headers['Authorization'] = `Bearer ${cleanToken}`;
      }

      const response = await fetch(parsedUrl.toString(), {
        method: httpMethod,
        headers,
        body: httpMethod === 'POST' && payload !== undefined ? JSON.stringify(payload) : undefined,
        redirect: 'manual',
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      const trimmedText = rawText.trim();
      let data: unknown = rawText;
      let isJson = false;

      if (
        contentType.includes('application/json') ||
        trimmedText.startsWith('{') ||
        trimmedText.startsWith('[')
      ) {
        try {
          data = JSON.parse(trimmedText);
          isJson = true;
        } catch {
          data = rawText;
        }
      }

      if (!response.ok) {
        let errorMsg = `HTTP ${response.status} dari server Dapodik.`;
        if (response.status === 401 || response.status === 403) {
          errorMsg = `Token WebService ditolak (HTTP ${response.status}). Periksa kembali Token di Pengaturan → Web Service aplikasi Dapodik.`;
        } else if (response.status === 404) {
          errorMsg = `Endpoint ${endpointPath} tidak ditemukan (HTTP 404). Pastikan URL host mengarah ke Dapodik (contoh: http://localhost:5774).`;
        } else if (isJson && data && typeof data === 'object' && 'message' in data) {
          errorMsg = `HTTP ${response.status}: ${String((data as Record<string, unknown>).message)}`;
        }
        res.status(200).json({
          ok: false,
          status: response.status,
          targetUrl: parsedUrl.toString(),
          data,
          error: errorMsg,
        });
        return;
      }

      if (!isJson && /^<!doctype html|^<html/i.test(trimmedText)) {
        res.status(200).json({
          ok: false,
          status: response.status,
          targetUrl: parsedUrl.toString(),
          error:
            'Server mengembalikan halaman HTML, bukan data JSON WebService. Pastikan port mengarah ke WebService Dapodik (biasanya port 5774) dan layanan sudah aktif.',
        });
        return;
      }

      // Detect Dapodik application-level error inside HTTP 200 payload
      if (isJson && data && typeof data === 'object' && !Array.isArray(data)) {
        const obj = data as Record<string, unknown>;
        if (obj.success === false) {
          res.status(200).json({
            ok: false,
            status: response.status,
            targetUrl: parsedUrl.toString(),
            data,
            error: String(
              obj.message || obj.error || 'Dapodik menolak permintaan. Periksa NPSN dan Token.'
            ),
          });
          return;
        }
      }

      res.status(200).json({
        ok: true,
        status: response.status,
        targetUrl: parsedUrl.toString(),
        data,
      });
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object' && 'code' in err.cause
          ? String((err.cause as { code?: unknown }).code ?? '')
          : '';
      const message = err instanceof Error ? err.message : String(err);
      const isAbort = err instanceof Error && err.name === 'AbortError';

      let errorMsg = `Tidak dapat menjangkau server Dapodik (${message}). Pastikan aplikasi X-Degan Rapor dijalankan di PC/jaringan lokal yang sama dengan Dapodik.`;
      if (isAbort) {
        errorMsg = `Koneksi ke server Dapodik timeout (10 detik). Pastikan aplikasi Dapodik aktif, port ${parsedUrl.port || '5774'} terbuka, dan tidak diblokir firewall.`;
      } else if (code === 'ECONNREFUSED') {
        errorMsg = `Koneksi ditolak di ${parsedUrl.host}. Pastikan aplikasi Dapodik sedang berjalan dan WebService di port ${parsedUrl.port || '5774'} sudah aktif.`;
      } else if (code === 'ENOTFOUND') {
        errorMsg = `Host "${parsedUrl.hostname}" tidak ditemukan. Periksa kembali penulisan URL Host Dapodik.`;
      }

      res.status(200).json({
        ok: false,
        status: 0,
        targetUrl: parsedUrl.toString(),
        error: errorMsg,
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 still serves /@vite/client with a WebSocket connection attempt in middlewareMode
    // even when hmr: false and ws: false. Because Express runs app.listen() without an attached
    // HMR HTTP server (and cloud previews block HMR WebSockets), serve a clean shim that keeps
    // Vite's dev CSS injection and HMR context API intact without opening a failing WebSocket.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8');
      res.set('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
let lastInsertedStyle;

if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}

class ErrorOverlay extends HTMLElement {
  constructor() {
    super();
  }
}

function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document
      .querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]')
      .forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}

function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server X-Degan Rapor berjalan di http://localhost:${PORT}`);
  });
}

startServer();
