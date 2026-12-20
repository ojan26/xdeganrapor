const { app, BrowserWindow, shell, dialog } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Port tetap agar origin IndexedDB (ERaporSD_OfflineDB) tidak berubah tiap restart
const PREFERRED_HOST = '127.0.0.1';
const PREFERRED_PORT = 47321;
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const DAPODIK_TIMEOUT_MS = 10000;

const ALLOWED_DAPODIK_ENDPOINTS = new Set([
  '/WebService/getSekolah',
  '/WebService/getRombonganBelajar',
  '/WebService/getPesertaDidik',
  '/WebService/getGtk',
  '/WebService/getPengguna',
  '/WebService/postNilai',
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

let localServer = null;
let mainWindow = null;

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Ukuran request melebihi batas 5 MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Format JSON request tidak valid.'));
      }
    });

    req.on('error', reject);
  });
}

function normalizeDapodikBaseUrl(rawBase) {
  let candidate = String(rawBase || '').trim();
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
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'metadata.google.internal' ||
    host === 'metadata.goog' ||
    host === '169.254.169.254' ||
    host.startsWith('169.254.')
  ) {
    throw new Error('Alamat host tujuan tidak diizinkan.');
  }
  const cleanPath = parsed.pathname
    .replace(/\/+$/, '')
    .replace(/\/webservice(?:\/.*)?$/i, '')
    .replace(/\/+$/, '');
  return { origin: parsed.origin, basePath: cleanPath };
}

function cleanBearerToken(rawToken) {
  if (!rawToken) return '';
  return String(rawToken).trim().replace(/^bearer\s+/i, '').trim();
}

async function handleDapodikProxy(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Request tidak valid.',
    });
    return;
  }

  const trimmedBase = String(body.baseUrl ?? '').trim();
  const rawEndpoint = String(body.endpoint ?? '').trim();
  const trimmedNpsn = String(body.npsn ?? '').trim();
  const httpMethod = body.method === 'POST' ? 'POST' : 'GET';
  const cleanToken = cleanBearerToken(body.token);

  if (!trimmedBase || !rawEndpoint || !trimmedNpsn) {
    sendJson(res, 400, {
      ok: false,
      status: 0,
      error: 'URL Host Dapodik, endpoint, dan NPSN wajib diisi.',
    });
    return;
  }

  const normalizedEndpoint = rawEndpoint.startsWith('/') ? rawEndpoint : `/${rawEndpoint}`;
  const [endpointPath, endpointQuery] = normalizedEndpoint.split('?');
  if (!ALLOWED_DAPODIK_ENDPOINTS.has(endpointPath)) {
    sendJson(res, 400, {
      ok: false,
      status: 0,
      error: `Endpoint Dapodik "${endpointPath}" tidak didukung.`,
    });
    return;
  }

  let parsedUrl;
  try {
    const base = normalizeDapodikBaseUrl(trimmedBase);
    parsedUrl = new URL(`${base.origin}${base.basePath}${endpointPath}`);
    if (endpointQuery) {
      const extraParams = new URLSearchParams(endpointQuery);
      extraParams.forEach((v, k) => parsedUrl.searchParams.set(k, v));
    }
    if (!parsedUrl.searchParams.has('npsn')) {
      parsedUrl.searchParams.set('npsn', trimmedNpsn);
    }
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      status: 0,
      error:
        err instanceof Error
          ? err.message
          : 'Format URL WebService Dapodik tidak valid. Contoh: http://localhost:5774',
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DAPODIK_TIMEOUT_MS);

  try {
    const headers = { Accept: 'application/json' };
    if (httpMethod === 'POST') {
      headers['Content-Type'] = 'application/json';
    }
    if (cleanToken.length > 0) {
      headers.Authorization = `Bearer ${cleanToken}`;
    }

    const response = await fetch(parsedUrl.toString(), {
      method: httpMethod,
      headers,
      body:
        httpMethod === 'POST' && body.payload !== undefined
          ? JSON.stringify(body.payload)
          : undefined,
      redirect: 'manual',
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const rawText = await response.text();
    const trimmedText = rawText.trim();
    let data = rawText;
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
        errorMsg = `HTTP ${response.status}: ${String(data.message)}`;
      }
      sendJson(res, 200, {
        ok: false,
        status: response.status,
        targetUrl: parsedUrl.toString(),
        data,
        error: errorMsg,
      });
      return;
    }

    if (!isJson && /^<!doctype html|^<html/i.test(trimmedText)) {
      sendJson(res, 200, {
        ok: false,
        status: response.status,
        targetUrl: parsedUrl.toString(),
        error:
          'Server mengembalikan halaman HTML, bukan data JSON WebService. Pastikan port mengarah ke WebService Dapodik (biasanya port 5774) dan layanan sudah aktif.',
      });
      return;
    }

    if (isJson && data && typeof data === 'object' && !Array.isArray(data) && data.success === false) {
      sendJson(res, 200, {
        ok: false,
        status: response.status,
        targetUrl: parsedUrl.toString(),
        data,
        error: String(data.message || data.error || 'Dapodik menolak permintaan. Periksa NPSN dan Token.'),
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      status: response.status,
      targetUrl: parsedUrl.toString(),
      data,
    });
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object' && 'code' in err.cause
        ? String(err.cause.code ?? '')
        : '';
    const message = err instanceof Error ? err.message : String(err);
    const isAbort = err instanceof Error && err.name === 'AbortError';

    let errorMsg = `Tidak dapat menjangkau server Dapodik (${message}). Pastikan aplikasi Dapodik aktif di PC/jaringan lokal ini.`;
    if (isAbort) {
      errorMsg = `Koneksi ke server Dapodik timeout (10 detik). Pastikan aplikasi Dapodik aktif dan port ${parsedUrl.port || '5774'} terbuka.`;
    } else if (code === 'ECONNREFUSED') {
      errorMsg = `Koneksi ditolak di ${parsedUrl.host}. Pastikan aplikasi Dapodik sedang berjalan dan WebService di port ${parsedUrl.port || '5774'} sudah aktif.`;
    } else if (code === 'ENOTFOUND') {
      errorMsg = `Host "${parsedUrl.hostname}" tidak ditemukan. Periksa kembali penulisan URL Host Dapodik.`;
    }

    sendJson(res, 200, {
      ok: false,
      status: 0,
      targetUrl: parsedUrl.toString(),
      error: errorMsg,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function serveStaticFile(distRoot, reqUrl, res) {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(reqUrl, 'http://127.0.0.1').pathname);
  } catch {
    pathname = '/';
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(distRoot, relativePath);

  // Prevent directory traversal outside dist/
  if (resolved !== distRoot && !resolved.startsWith(distRoot + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Akses ditolak.');
    return;
  }

  const targetFile =
    fs.existsSync(resolved) && fs.statSync(resolved).isFile()
      ? resolved
      : path.join(distRoot, 'index.html');

  fs.readFile(targetFile, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Berkas aplikasi tidak ditemukan. Jalankan "npm run build" terlebih dahulu.');
      return;
    }
    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

function startLocalBridgeServer() {
  const distRoot = path.resolve(__dirname, '..', 'dist');

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = req.url || '/';
      const pathname = reqUrl.split('?')[0];

      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          mode: 'electron-desktop-bridge',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (pathname === '/api/dapodik/proxy' && req.method === 'POST') {
        handleDapodikProxy(req, res);
        return;
      }

      serveStaticFile(distRoot, reqUrl, res);
    });

    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        // Fallback port only if 47321 is occupied by another program
        server.listen(0, PREFERRED_HOST, () => {
          const addr = server.address();
          resolve({ server, url: `http://${PREFERRED_HOST}:${addr.port}` });
        });
        return;
      }
      reject(err);
    });

    server.listen(PREFERRED_PORT, PREFERRED_HOST, () => {
      resolve({ server, url: `http://${PREFERRED_HOST}:${PREFERRED_PORT}` });
    });
  });
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function createWindow(appUrl) {
  const iconPath = path.resolve(__dirname, '..', 'public', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'X-Degan Rapor',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Open WhatsApp / external links safely in default browser instead of inside app window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl) && isSafeExternalUrl(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(appUrl);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const started = await startLocalBridgeServer();
      localServer = started.server;
      createWindow(started.url);
    } catch (err) {
      dialog.showErrorBox(
        'X-Degan Rapor Gagal Dimulai',
        `Tidak dapat menjalankan server lokal aplikasi: ${err instanceof Error ? err.message : String(err)}`
      );
      app.quit();
    }
  });

  app.on('before-quit', () => {
    if (localServer) {
      localServer.close();
      localServer = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
