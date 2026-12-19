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

    if (!baseUrl || !endpoint || !npsn) {
      res.status(400).json({
        ok: false,
        error: 'Parameter baseUrl, endpoint, dan npsn wajib diisi.',
      });
      return;
    }

    let parsedUrl: URL;
    try {
      const normalizedBase = baseUrl.replace(/\/+$/, '');
      const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      parsedUrl = new URL(`${normalizedBase}${normalizedEndpoint}`);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        res.status(400).json({ ok: false, error: 'Protokol URL harus http:// atau https://' });
        return;
      }
      if (!parsedUrl.searchParams.has('npsn')) {
        parsedUrl.searchParams.set('npsn', npsn.trim());
      }
    } catch {
      res.status(400).json({
        ok: false,
        error: 'Format URL WebService Dapodik tidak valid. Contoh: http://localhost:5774',
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      if (token && token.trim().length > 0) {
        headers['Authorization'] = `Bearer ${token.trim()}`;
      }

      const response = await fetch(parsedUrl.toString(), {
        method: method === 'POST' ? 'POST' : 'GET',
        headers,
        body: method === 'POST' && payload ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      let data: unknown = rawText;

      if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = rawText;
        }
      }

      res.status(200).json({
        ok: response.ok,
        status: response.status,
        targetUrl: parsedUrl.toString(),
        data,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(200).json({
        ok: false,
        status: 0,
        targetUrl: parsedUrl.toString(),
        error: isAbort
          ? 'Koneksi ke server Dapodik timeout (8 detik). Pastikan aplikasi Dapodik aktif dan port 5774 terbuka.'
          : `Tidak dapat menjangkau server Dapodik (${message}). Pastikan aplikasi X-Degan Rapor dijalankan di PC/jaringan lokal yang sama dengan Dapodik.`,
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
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
