const { app, BrowserWindow, shell, dialog } = require('electron');
const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const os = require('os');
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
let autoUpdater = null;
let updateCheckInterval = null;

try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const APP_VERSION = (() => {
  try {
    return typeof app.getVersion === 'function' ? app.getVersion() : '1.2.6';
  } catch {
    return '1.2.6';
  }
})();

const updaterState = {
  status: 'idle',
  currentVersion: APP_VERSION,
  latestVersion: undefined,
  percent: 0,
  message: undefined,
  checkedAt: undefined,
};

function isAutoUpdaterAvailable() {
  return Boolean(autoUpdater && app.isPackaged);
}

function setupAutoUpdater() {
  if (!isAutoUpdaterAvailable()) {
    updaterState.status = 'unsupported';
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    updaterState.status = 'checking';
    updaterState.message = undefined;
    updaterState.checkedAt = new Date().toISOString();
  });

  autoUpdater.on('update-available', (info) => {
    updaterState.status = 'available';
    updaterState.latestVersion = info && info.version ? String(info.version) : undefined;
    updaterState.percent = 0;
    updaterState.message = undefined;
  });

  autoUpdater.on('update-not-available', () => {
    updaterState.status = 'not-available';
    updaterState.percent = 0;
    updaterState.message = undefined;
    updaterState.checkedAt = new Date().toISOString();
  });

  autoUpdater.on('download-progress', (progress) => {
    updaterState.status = 'downloading';
    updaterState.percent =
      progress && typeof progress.percent === 'number' ? progress.percent : 0;
  });

  autoUpdater.on('update-downloaded', (info) => {
    updaterState.status = 'downloaded';
    updaterState.latestVersion = info && info.version ? String(info.version) : updaterState.latestVersion;
    updaterState.percent = 100;
    updaterState.message = undefined;
  });

  autoUpdater.on('error', () => {
    updaterState.status = 'error';
    updaterState.message = 'Tidak dapat memeriksa pembaruan saat ini (offline atau server rilis belum dikonfigurasi).';
  });

  // Check silently shortly after launch, then every 6 hours
  setTimeout(() => {
    triggerUpdateCheck().catch(() => {});
  }, 5000);
  if (updateCheckInterval) clearInterval(updateCheckInterval);
  updateCheckInterval = setInterval(() => {
    triggerUpdateCheck().catch(() => {});
  }, 6 * 60 * 60 * 1000);
}

async function triggerUpdateCheck() {
  if (!isAutoUpdaterAvailable()) {
    updaterState.status = 'unsupported';
    return updaterState;
  }
  if (updaterState.status === 'checking' || updaterState.status === 'downloading') {
    return updaterState;
  }
  try {
    updaterState.status = 'checking';
    updaterState.checkedAt = new Date().toISOString();
    await autoUpdater.checkForUpdates();
  } catch {
    updaterState.status = 'error';
    updaterState.message = 'Gagal menghubungi server pembaruan. Pastikan internet aktif.';
  }
  return updaterState;
}

// ==================== ONLINE NPSN ACTIVATION & GENERATOR API ====================
const OWNER_NPSN = '20530923';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const adminSessions = new Map();
const loginAttempts = new Map();

function getActivationDataDir() {
  const userDataDir =
    typeof app.getPath === 'function'
      ? app.getPath('userData')
      : path.resolve(__dirname, '..', 'data');
  return path.resolve(userDataDir, 'activation');
}

function getActivationStatePath() {
  const dataDir = getActivationDataDir();
  return {
    dataDir,
    statePath: path.resolve(dataDir, 'activation-state.json'),
  };
}

function loadActivationState() {
  try {
    const { dataDir, statePath } = getActivationStatePath();
    if (!statePath.startsWith(dataDir + path.sep) || !fs.existsSync(statePath)) {
      return { history: [] };
    }
    const raw = fs.readFileSync(statePath, 'utf8');
    const parsed = JSON.parse(raw);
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

function saveActivationState(state) {
  const { dataDir, statePath } = getActivationStatePath();
  if (!statePath.startsWith(dataDir + path.sep)) {
    throw new Error('Lokasi penyimpanan aktivasi tidak valid.');
  }
  fs.mkdirSync(dataDir, { recursive: true });
  const tmpPath = `${statePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, statePath);
}

function getActivationSigningSecret() {
  const envSecret = String(process.env.ACTIVATION_SECRET || '').trim();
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

function getDesktopDeviceId() {
  const dataDir = getActivationDataDir();
  const deviceFile = path.resolve(dataDir, 'device-id.json');
  const deviceRegex = /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

  if (deviceFile.startsWith(dataDir + path.sep) && fs.existsSync(deviceFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(deviceFile, 'utf8'));
      const savedId = normalizeDeviceId(parsed && parsed.deviceId);
      if (deviceRegex.test(savedId)) {
        return savedId;
      }
    } catch {
      // Regenerate below if corrupted
    }
  }

  const firstCpu = Array.isArray(os.cpus()) && os.cpus()[0] ? os.cpus()[0].model : '';
  const fingerprint = [
    os.hostname(),
    os.platform(),
    os.arch(),
    firstCpu,
    crypto.randomBytes(16).toString('hex'),
  ].join('|');
  const digest = crypto.createHash('sha256').update(fingerprint).digest();
  const chars = [];
  for (let i = 0; i < 12; i += 1) {
    chars.push(CODE_ALPHABET[digest[i] % CODE_ALPHABET.length]);
  }
  const deviceId = `DEV-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;

  if (deviceFile.startsWith(dataDir + path.sep)) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      const tmpPath = `${deviceFile}.tmp`;
      fs.writeFileSync(
        tmpPath,
        JSON.stringify({ deviceId, createdAt: new Date().toISOString() }, null, 2),
        { encoding: 'utf8', mode: 0o600 }
      );
      fs.renameSync(tmpPath, deviceFile);
    } catch {
      // Non-fatal fallback
    }
  }
  return deviceId;
}

function normalizeNpsn(raw) {
  return String(raw ?? '').replace(/\D/g, '').trim();
}

function normalizeDeviceId(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function isValidDeviceId(deviceId) {
  return /^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(deviceId);
}

function normalizeActivationCode(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function generateCodeForDevice(deviceId) {
  const secret = getActivationSigningSecret();
  const digest = crypto.createHmac('sha256', secret).update(`XDGN-DEV-V1:${deviceId}`).digest();
  const chars = [];
  for (let i = 0; i < 12; i += 1) {
    chars.push(CODE_ALPHABET[digest[i] % CODE_ALPHABET.length]);
  }
  return `XDGN-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

function safeStringEquals(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return { hash: derived.toString('hex'), salt: salt.toString('hex') };
}

function isEnvAdminKeySet() {
  return String(process.env.ACTIVATION_ADMIN_KEY || '').trim().length > 0;
}

function isEnvSecretSet() {
  return String(process.env.ACTIVATION_SECRET || '').trim().length >= 16;
}

function verifyAdminPasscode(inputPasscode) {
  const envKey = String(process.env.ACTIVATION_ADMIN_KEY || '').trim();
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

function getClientIpKey(req) {
  return String((req.socket && req.socket.remoteAddress) || '127.0.0.1');
}

function checkRateLimit(key, maxAttempts = 10, windowMs = 15 * 60 * 1000) {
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

function clearRateLimit(key) {
  loginAttempts.delete(key);
}

function createAdminSession() {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function requireAdminSession(req, res) {
  const authHeader = String((req.headers && req.headers.authorization) || '');
  const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (!match) {
    sendJson(res, 401, { ok: false, error: 'Sesi admin tidak valid. Silakan login kembali.' });
    return null;
  }
  const token = match[1].toLowerCase();
  const expiresAt = adminSessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    adminSessions.delete(token);
    sendJson(res, 401, { ok: false, error: 'Sesi admin telah berakhir. Silakan login kembali.' });
    return null;
  }
  return token;
}

async function handleActivationRoute(req, res, pathname) {
  const method = req.method || 'GET';

  if (pathname === '/api/activation/verify' && method === 'POST') {
    const ipKey = `verify:${getClientIpKey(req)}`;
    if (!checkRateLimit(ipKey, 30, 5 * 60 * 1000)) {
      sendJson(res, 429, {
        ok: false,
        valid: false,
        error: 'Terlalu banyak percobaan verifikasi. Tunggu beberapa menit lalu coba lagi.',
      });
      return true;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        valid: false,
        error: err instanceof Error ? err.message : 'Request tidak valid.',
      });
      return true;
    }

    const deviceId = normalizeDeviceId(body && body.deviceId);
    const code = normalizeActivationCode(body && body.code);

    if (!isValidDeviceId(deviceId)) {
      sendJson(res, 400, {
        ok: false,
        valid: false,
        error: 'ID Perangkat tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.',
      });
      return true;
    }
    if (!/^XDGN-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      sendJson(res, 400, {
        ok: false,
        valid: false,
        error: 'Format kode aktivasi tidak sesuai. Gunakan format XDGN-XXXX-XXXX-XXXX.',
      });
      return true;
    }

    const expected = generateCodeForDevice(deviceId);
    if (!safeStringEquals(code, expected)) {
      sendJson(res, 403, {
        ok: false,
        valid: false,
        error: `Kode aktivasi tidak cocok dengan perangkat ${deviceId}. Periksa kembali kode atau hubungi admin.`,
      });
      return true;
    }

    clearRateLimit(ipKey);
    sendJson(res, 200, {
      ok: true,
      valid: true,
      deviceId,
      verifiedAt: new Date().toISOString(),
      message: `Aktivasi berhasil untuk perangkat ${deviceId}. Bank TP & Bank Kokurikuler kini terbuka.`,
    });
    return true;
  }

  if (pathname === '/api/activation/admin/status' && method === 'GET') {
    const state = loadActivationState();
    const envConfigured = isEnvAdminKeySet();
    const claimed = Boolean(state.adminPasswordHash && state.adminPasswordSalt);
    sendJson(res, 200, {
      ok: true,
      ownerNpsn: OWNER_NPSN,
      envAdminConfigured: envConfigured,
      envSecretConfigured: isEnvSecretSet(),
      needsFirstRunSetup: !envConfigured && !claimed,
    });
    return true;
  }

  if (pathname === '/api/activation/admin/setup' && method === 'POST') {
    if (isEnvAdminKeySet()) {
      sendJson(res, 403, {
        ok: false,
        error: 'Kata sandi admin sudah dikonfigurasi melalui pengaturan Secrets server.',
      });
      return true;
    }
    const state = loadActivationState();
    if (state.adminPasswordHash && state.adminPasswordSalt) {
      sendJson(res, 403, {
        ok: false,
        error: 'Kata sandi admin sudah pernah dibuat. Silakan masuk menggunakan kata sandi tersebut.',
      });
      return true;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Request tidak valid.',
      });
      return true;
    }

    const passcode = String((body && body.passcode) ?? '').trim();
    if (passcode.length < 8) {
      sendJson(res, 400, {
        ok: false,
        error: 'Kata sandi admin minimal 8 karakter.',
      });
      return true;
    }

    const { hash, salt } = hashPasswordScrypt(passcode);
    state.adminPasswordHash = hash;
    state.adminPasswordSalt = salt;
    saveActivationState(state);

    const token = createAdminSession();
    sendJson(res, 200, {
      ok: true,
      token,
      message: 'Kata sandi admin berhasil disimpan. Simpan baik-baik kata sandi ini.',
    });
    return true;
  }

  if (pathname === '/api/activation/admin/login' && method === 'POST') {
    const ipKey = `admin-login:${getClientIpKey(req)}`;
    if (!checkRateLimit(ipKey, 10, 15 * 60 * 1000)) {
      sendJson(res, 429, {
        ok: false,
        error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.',
      });
      return true;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Request tidak valid.',
      });
      return true;
    }

    const passcode = String((body && body.passcode) ?? '').trim();
    if (!passcode) {
      sendJson(res, 400, { ok: false, error: 'Masukkan kata sandi admin terlebih dahulu.' });
      return true;
    }

    const state = loadActivationState();
    if (!isEnvAdminKeySet() && (!state.adminPasswordHash || !state.adminPasswordSalt)) {
      sendJson(res, 400, {
        ok: false,
        error: 'Kata sandi admin belum diatur. Lakukan pengaturan awal terlebih dahulu.',
      });
      return true;
    }

    if (!verifyAdminPasscode(passcode)) {
      sendJson(res, 401, { ok: false, error: 'Kata sandi admin salah.' });
      return true;
    }

    clearRateLimit(ipKey);
    const token = createAdminSession();
    sendJson(res, 200, { ok: true, token });
    return true;
  }

  if (pathname === '/api/activation/admin/logout' && method === 'POST') {
    const authHeader = String((req.headers && req.headers.authorization) || '');
    const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
    if (match) {
      adminSessions.delete(match[1].toLowerCase());
    }
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (pathname === '/api/activation/admin/generate' && method === 'POST') {
    if (!requireAdminSession(req, res)) return true;

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Request tidak valid.',
      });
      return true;
    }

    const deviceId = normalizeDeviceId(body && body.deviceId);
    const npsn = normalizeNpsn(body && body.npsn);
    const namaSekolah = String((body && body.namaSekolah) ?? '').trim().slice(0, 120);
    const catatan = String((body && body.catatan) ?? '').trim().slice(0, 200);

    if (!isValidDeviceId(deviceId)) {
      sendJson(res, 400, {
        ok: false,
        error: 'ID Perangkat target tidak valid. Gunakan format DEV-XXXX-XXXX-XXXX.',
      });
      return true;
    }

    const code = generateCodeForDevice(deviceId);
    const state = loadActivationState();
    const record = {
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

    sendJson(res, 200, { ok: true, record });
    return true;
  }

  if (pathname === '/api/activation/admin/history' && method === 'GET') {
    if (!requireAdminSession(req, res)) return true;
    const state = loadActivationState();
    const deviceHistory = state.history.filter(
      (item) => item && typeof item.deviceId === 'string' && isValidDeviceId(item.deviceId)
    );
    sendJson(res, 200, { ok: true, history: deviceHistory });
    return true;
  }

  const historyDeletePrefix = '/api/activation/admin/history/';
  if (pathname.startsWith(historyDeletePrefix) && method === 'DELETE') {
    if (!requireAdminSession(req, res)) return true;
    let targetId = '';
    try {
      targetId = decodeURIComponent(pathname.slice(historyDeletePrefix.length)).trim();
    } catch {
      sendJson(res, 400, { ok: false, error: 'ID riwayat tidak valid.' });
      return true;
    }
    const state = loadActivationState();
    state.history = state.history.filter((item) => item && item.id !== targetId);
    saveActivationState(state);
    sendJson(res, 200, { ok: true, history: state.history });
    return true;
  }

  return false;
}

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

      if (pathname === '/api/desktop/update/status' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          available: isAutoUpdaterAvailable(),
          ...updaterState,
        });
        return;
      }

      if (pathname === '/api/desktop/update/check' && req.method === 'POST') {
        triggerUpdateCheck().finally(() => {
          // Response already sent immediately if preferred; wait briefly for quick status flip
        });
        sendJson(res, 200, {
          ok: true,
          available: isAutoUpdaterAvailable(),
          ...updaterState,
        });
        return;
      }

      if (pathname === '/api/desktop/update/install' && req.method === 'POST') {
        if (!isAutoUpdaterAvailable() || updaterState.status !== 'downloaded') {
          sendJson(res, 400, {
            ok: false,
            error: 'Belum ada paket pembaruan yang siap dipasang.',
          });
          return;
        }
        sendJson(res, 200, { ok: true });
        setTimeout(() => {
          if (localServer) {
            try {
              localServer.close();
            } catch {
              // Ignore close error
            }
            localServer = null;
          }
          autoUpdater.quitAndInstall(false, true);
        }, 300);
        return;
      }

      if (pathname === '/api/device/id' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          source: 'desktop',
          deviceId: getDesktopDeviceId(),
        });
        return;
      }

      if (pathname.startsWith('/api/activation/')) {
        handleActivationRoute(req, res, pathname).then((handled) => {
          if (!handled) {
            sendJson(res, 404, { ok: false, error: 'Endpoint aktivasi tidak ditemukan.' });
          }
        }).catch(() => {
          if (!res.headersSent) {
            sendJson(res, 500, { ok: false, error: 'Terjadi kesalahan pada server lokal aktivasi.' });
          }
        });
        return;
      }

      if (pathname === '/api/dapodik/proxy' && req.method === 'POST') {
        handleDapodikProxy(req, res);
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'Endpoint API lokal tidak ditemukan.' });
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
      setupAutoUpdater();
    } catch (err) {
      dialog.showErrorBox(
        'X-Degan Rapor Gagal Dimulai',
        `Tidak dapat menjalankan server lokal aplikasi: ${err instanceof Error ? err.message : String(err)}`
      );
      app.quit();
    }
  });

  app.on('before-quit', () => {
    if (updateCheckInterval) {
      clearInterval(updateCheckInterval);
      updateCheckInterval = null;
    }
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
