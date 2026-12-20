import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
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

  // ==================== ONLINE NPSN ACTIVATION & GENERATOR API ====================
  const OWNER_NPSN = '20530923';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const DATA_DIR = path.resolve(__dirname, 'data');
  const ACTIVATION_STATE_PATH = path.resolve(DATA_DIR, 'activation-state.json');

  interface ActivationIssuedRecord {
    id: string;
    deviceId: string;
    npsn?: string;
    namaSekolah: string;
    catatan: string;
    code: string;
    createdAt: string;
  }

  interface ActivationStateFile {
    serverSecret?: string;
    adminPasswordHash?: string;
    adminPasswordSalt?: string;
    history: ActivationIssuedRecord[];
  }

  function loadActivationState(): ActivationStateFile {
    try {
      if (!fs.existsSync(ACTIVATION_STATE_PATH)) {
        return { history: [] };
      }
      const raw = fs.readFileSync(ACTIVATION_STATE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ActivationStateFile>;
      return {
        serverSecret: typeof parsed.serverSecret === 'string' ? parsed.serverSecret : undefined,
        adminPasswordHash:
          typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : undefined,
        adminPasswordSalt:
          typeof parsed.adminPasswordSalt === 'string' ? parsed.adminPasswordSalt : undefined,
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    } catch {
      return { history: [] };
    }
  }

  function saveActivationState(state: ActivationStateFile): void {
    // Ensure path stays strictly inside DATA_DIR
    const resolved = path.resolve(ACTIVATION_STATE_PATH);
    if (!resolved.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid state path');
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${resolved}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(tmpPath, resolved);
  }

  function getActivationSigningSecret(): string {
    const envSecret = (process.env.ACTIVATION_SECRET || '').trim();
    if (envSecret.length >= 16) return envSecret;
    const state = loadActivationState();
    if (state.serverSecret && state.serverSecret.length >= 32) {
      return state.serverSecret;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    state.serverSecret = generated;
    saveActivationState(state);
    return generated;
  }

  function normalizeNpsn(raw: unknown): string {
    return String(raw ?? '').replace(/\D/g, '').trim();
  }

  function normalizeDeviceId(raw: unknown): string {
    return String(raw ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
  }

  function isValidDeviceId(deviceId: string): boolean {
    return /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(deviceId);
  }

  function normalizeActivationCode(raw: unknown): string {
    return String(raw ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
  }

  function generateCodeForDevice(deviceId: string): string {
    const secret = getActivationSigningSecret();
    const digest = crypto.createHmac('sha256', secret).update(`XDGN-DEV-V1:${deviceId}`).digest();
    const chars: string[] = [];
    for (let i = 0; i < 12; i++) {
      chars.push(CODE_ALPHABET[digest[i] % CODE_ALPHABET.length]);
    }
    return `XDGN-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
  }

  function safeStringEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf-8');
    const bufB = Buffer.from(b, 'utf-8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  function hashPasswordScrypt(password: string, saltHex?: string): { hash: string; salt: string } {
    const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
    const derived = crypto.scryptSync(password, salt, 64);
    return { hash: derived.toString('hex'), salt: salt.toString('hex') };
  }

  function verifyAdminPasscode(inputPasscode: string): boolean {
    const envKey = (process.env.ACTIVATION_ADMIN_KEY || '').trim();
    if (envKey.length > 0) {
      return safeStringEquals(inputPasscode, envKey);
    }
    const state = loadActivationState();
    if (!state.adminPasswordHash || !state.adminPasswordSalt) {
      return false;
    }
    const { hash } = hashPasswordScrypt(inputPasscode, state.adminPasswordSalt);
    return safeStringEquals(hash, state.adminPasswordHash);
  }

  function isEnvAdminKeySet(): boolean {
    return (process.env.ACTIVATION_ADMIN_KEY || '').trim().length > 0;
  }

  function isEnvSecretSet(): boolean {
    return (process.env.ACTIVATION_SECRET || '').trim().length >= 16;
  }

  // In-memory Bearer session store (8-hour TTL) & simple login rate limit
  const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
  const adminSessions = new Map<string, number>();
  const loginAttempts = new Map<string, { count: number; resetAt: number }>();

  function getClientIpKey(req: express.Request): string {
    return String(req.ip || req.socket.remoteAddress || 'unknown');
  }

  function checkRateLimit(key: string, maxAttempts = 10, windowMs = 15 * 60 * 1000): boolean {
    const now = Date.now();
    const record = loginAttempts.get(key);
    if (!record || record.resetAt <= now) {
      loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (record.count >= maxAttempts) {
      return false;
    }
    record.count += 1;
    return true;
  }

  function clearRateLimit(key: string): void {
    loginAttempts.delete(key);
  }

  function requireAdminSession(
    req: express.Request,
    res: express.Response
  ): string | null {
    const authHeader = String(req.headers.authorization || '');
    const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
    if (!match) {
      res.status(401).json({ ok: false, error: 'Sesi admin tidak valid. Silakan login kembali.' });
      return null;
    }
    const token = match[1].toLowerCase();
    const expiresAt = adminSessions.get(token);
    if (!expiresAt || expiresAt <= Date.now()) {
      adminSessions.delete(token);
      res.status(401).json({ ok: false, error: 'Sesi admin telah berakhir. Silakan login kembali.' });
      return null;
    }
    return token;
  }

  function createAdminSession(): string {
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, Date.now() + SESSION_TTL_MS);
    return token;
  }

  // Browser web server leaves Device ID generation to each browser client
  app.get('/api/device/id', (_req, res) => {
    res.json({ ok: true, source: 'browser', deviceId: null });
  });

  // Web mode does not use Electron desktop auto-updater
  app.get('/api/desktop/update/status', (_req, res) => {
    let currentVersion = '1.2.6';
    try {
      const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));
      if (pkg && typeof pkg.version === 'string') currentVersion = pkg.version;
    } catch {
      // Keep default
    }
    res.json({ ok: true, available: false, status: 'unsupported', currentVersion });
  });

  // Public: verify an activation code against a Device ID online
  app.post('/api/activation/verify', (req, res) => {
    const ipKey = `verify:${getClientIpKey(req)}`;
    if (!checkRateLimit(ipKey, 30, 5 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        valid: false,
        error: 'Terlalu banyak percobaan verifikasi. Tunggu beberapa menit lalu coba lagi.',
      });
      return;
    }

    const deviceId = normalizeDeviceId((req.body as { deviceId?: unknown })?.deviceId);
    const code = normalizeActivationCode((req.body as { code?: unknown })?.code);

    if (!isValidDeviceId(deviceId)) {
      res.status(400).json({
        ok: false,
        valid: false,
        error: 'ID Perangkat tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.',
      });
      return;
    }
    if (!/^XDGN-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      res.status(400).json({
        ok: false,
        valid: false,
        error: 'Format kode aktivasi tidak sesuai. Gunakan format XDGN-XXXX-XXXX-XXXX.',
      });
      return;
    }

    const expected = generateCodeForDevice(deviceId);
    const valid = safeStringEquals(code, expected);
    if (!valid) {
      res.status(403).json({
        ok: false,
        valid: false,
        error: `Kode aktivasi tidak cocok dengan perangkat ${deviceId}. Periksa kembali kode atau hubungi admin.`,
      });
      return;
    }

    clearRateLimit(ipKey);
    res.json({
      ok: true,
      valid: true,
      deviceId,
      verifiedAt: new Date().toISOString(),
      message: `Aktivasi berhasil untuk perangkat ${deviceId}. Bank TP & Bank Kokurikuler kini terbuka.`,
    });
  });

  // Public metadata: check whether admin passcode is configured (never exposes secrets)
  app.get('/api/activation/admin/status', (_req, res) => {
    const state = loadActivationState();
    const envConfigured = isEnvAdminKeySet();
    const claimed = Boolean(state.adminPasswordHash && state.adminPasswordSalt);
    res.json({
      ok: true,
      ownerNpsn: OWNER_NPSN,
      envAdminConfigured: envConfigured,
      envSecretConfigured: isEnvSecretSet(),
      needsFirstRunSetup: !envConfigured && !claimed,
    });
  });

  // First-run one-time admin passcode bootstrap (locks permanently once claimed or if env var is set)
  app.post('/api/activation/admin/setup', (req, res) => {
    if (isEnvAdminKeySet()) {
      res.status(403).json({
        ok: false,
        error: 'Kata sandi admin sudah dikonfigurasi melalui pengaturan Secrets server.',
      });
      return;
    }
    const state = loadActivationState();
    if (state.adminPasswordHash && state.adminPasswordSalt) {
      res.status(403).json({
        ok: false,
        error: 'Kata sandi admin sudah pernah dibuat. Silakan masuk menggunakan kata sandi tersebut.',
      });
      return;
    }

    const passcode = String((req.body as { passcode?: unknown })?.passcode ?? '').trim();
    if (passcode.length < 8) {
      res.status(400).json({
        ok: false,
        error: 'Kata sandi admin minimal 8 karakter.',
      });
      return;
    }

    const { hash, salt } = hashPasswordScrypt(passcode);
    state.adminPasswordHash = hash;
    state.adminPasswordSalt = salt;
    saveActivationState(state);

    const token = createAdminSession();
    res.json({
      ok: true,
      token,
      message: 'Kata sandi admin berhasil disimpan. Simpan baik-baik kata sandi ini.',
    });
  });

  // Admin login -> issues in-memory Bearer session token
  app.post('/api/activation/admin/login', (req, res) => {
    const ipKey = `admin-login:${getClientIpKey(req)}`;
    if (!checkRateLimit(ipKey, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.',
      });
      return;
    }

    const passcode = String((req.body as { passcode?: unknown })?.passcode ?? '').trim();
    if (!passcode) {
      res.status(400).json({ ok: false, error: 'Masukkan kata sandi admin terlebih dahulu.' });
      return;
    }

    const state = loadActivationState();
    if (!isEnvAdminKeySet() && (!state.adminPasswordHash || !state.adminPasswordSalt)) {
      res.status(400).json({
        ok: false,
        error: 'Kata sandi admin belum diatur. Lakukan pengaturan awal terlebih dahulu.',
      });
      return;
    }

    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ ok: false, error: 'Kata sandi admin salah.' });
      return;
    }

    clearRateLimit(ipKey);
    const token = createAdminSession();
    res.json({ ok: true, token });
  });

  // Admin logout
  app.post('/api/activation/admin/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
    if (match) {
      adminSessions.delete(match[1].toLowerCase());
    }
    res.json({ ok: true });
  });

  // Admin: generate deterministic per-device activation code & append to history
  app.post('/api/activation/admin/generate', (req, res) => {
    if (!requireAdminSession(req, res)) return;

    const body = (req.body || {}) as {
      deviceId?: unknown;
      npsn?: unknown;
      namaSekolah?: unknown;
      catatan?: unknown;
    };
    const deviceId = normalizeDeviceId(body.deviceId);
    const npsn = normalizeNpsn(body.npsn);
    const namaSekolah = String(body.namaSekolah ?? '').trim().slice(0, 120);
    const catatan = String(body.catatan ?? '').trim().slice(0, 200);

    if (!isValidDeviceId(deviceId)) {
      res.status(400).json({
        ok: false,
        error: 'ID Perangkat target tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.',
      });
      return;
    }

    const code = generateCodeForDevice(deviceId);
    const state = loadActivationState();
    const record: ActivationIssuedRecord = {
      id: `act-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      deviceId,
      ...(npsn ? { npsn } : {}),
      namaSekolah,
      catatan,
      code,
      createdAt: new Date().toISOString(),
    };

    state.history = [record, ...state.history].slice(0, 500);
    saveActivationState(state);

    res.json({ ok: true, record });
  });

  // Admin: view issued activation codes history
  app.get('/api/activation/admin/history', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const state = loadActivationState();
    const deviceHistory = state.history.filter(
      (item) => item && typeof item.deviceId === 'string' && isValidDeviceId(item.deviceId)
    );
    res.json({ ok: true, history: deviceHistory });
  });

  // Admin: delete single history entry (does not revoke deterministic HMAC code)
  app.delete('/api/activation/admin/history/:id', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const targetId = String(req.params.id || '').trim();
    const state = loadActivationState();
    state.history = state.history.filter((item) => item.id !== targetId);
    saveActivationState(state);
    res.json({ ok: true, history: state.history });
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
