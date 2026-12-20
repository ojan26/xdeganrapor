import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { USER_FIREBASE_CONFIG } from '../config/firebaseConfig';
import {
  OWNER_GENERATOR_NPSN,
  deleteAdminHistoryItem,
  fetchAdminHistory,
  fetchAdminStatus,
  generateActivationCode,
  isOwnerNpsn,
  isValidDeviceIdClient,
  loginAdminPasscode,
  logoutAdminSession,
  normalizeDeviceIdClient,
  normalizeNpsnClient,
  setupAdminPasscode,
  verifyActivationOnline,
  type ActivationAdminStatus,
  type ActivationIssuedRecord,
} from '../services/activationService';
import {
  HARDENED_RTDB_RULES,
  RECOMMENDED_RTDB_RULES,
  deleteLicenseFromFirebaseRtdb,
  fetchAllLicensesFromFirebaseRtdb,
  saveLicenseToFirebaseRtdb,
  testFirebaseRtdbConnection,
  toggleLicenseActiveInFirebaseRtdb,
  type FirebaseLicenseRecord,
} from '../services/firebaseActivationService';
import { buildWhatsAppUrl } from './WhatsAppChatButton';

interface GeneratorKodeViewProps {
  currentDeviceId: string;
  currentNpsn: string;
  currentNamaSekolah: string;
  onSelfActivated: (deviceId: string, code: string) => void;
}

interface MergedLicenseRow {
  deviceId: string;
  code: string;
  npsn?: string;
  namaSekolah: string;
  catatan: string;
  createdAt: string;
  active: boolean;
  inFirebase: boolean;
  activatedAt?: string;
  activatedCount?: number;
  localId?: string;
}

export function GeneratorKodeView({
  currentDeviceId,
  currentNpsn,
  currentNamaSekolah,
  onSelfActivated,
}: GeneratorKodeViewProps) {
  const allowedByNpsn = isOwnerNpsn(currentNpsn);

  const [statusLoading, setStatusLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<ActivationAdminStatus | null>(null);
  // Bearer session token kept strictly in React memory (never persisted to localStorage)
  const [sessionToken, setSessionToken] = useState<string>('');

  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeConfirm, setPasscodeConfirm] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [targetDeviceId, setTargetDeviceId] = useState('');
  const [targetNpsn, setTargetNpsn] = useState('');
  const [targetNama, setTargetNama] = useState('');
  const [targetCatatan, setTargetCatatan] = useState('');
  const [generating, setGenerating] = useState(false);
  const [latestRecord, setLatestRecord] = useState<MergedLicenseRow | null>(null);

  const [localHistory, setLocalHistory] = useState<ActivationIssuedRecord[]>([]);
  const [fbLicenses, setFbLicenses] = useState<FirebaseLicenseRecord[]>([]);
  const [fbStatus, setFbStatus] = useState<{
    checked: boolean;
    ok: boolean;
    permissionDenied?: boolean;
    message: string;
  }>({ checked: false, ok: false, message: 'Memeriksa koneksi Firebase...' });
  const [fbLoading, setFbLoading] = useState(false);
  const [showRulesHelp, setShowRulesHelp] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const checkFirebaseAndLoad = useCallback(async () => {
    setFbLoading(true);
    const conn = await testFirebaseRtdbConnection();
    setFbStatus({ checked: true, ...conn });
    if (conn.ok) {
      const listRes = await fetchAllLicensesFromFirebaseRtdb();
      if (listRes.ok) {
        setFbLicenses(listRes.records);
      }
    } else if (conn.permissionDenied) {
      setShowRulesHelp(true);
    }
    setFbLoading(false);
  }, []);

  const [serverError, setServerError] = useState<string | null>(null);

  const loadAdminStatus = useCallback(async () => {
    if (!allowedByNpsn) {
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);
    setServerError(null);
    setNotice(null);
    try {
      const st = await fetchAdminStatus();
      setAdminStatus(st);
    } catch (err) {
      setAdminStatus(null);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Tidak dapat menghubungi server generator. Pastikan server lokal sedang berjalan.';
      setServerError(message);
    } finally {
      setStatusLoading(false);
    }
  }, [allowedByNpsn]);

  useEffect(() => {
    loadAdminStatus();
  }, [loadAdminStatus]);

  useEffect(() => {
    if (!sessionToken) return;
    let mounted = true;
    (async () => {
      const res = await fetchAdminHistory(sessionToken);
      if (!mounted) return;
      if (res.unauthorized) {
        setSessionToken('');
        setNotice({ type: 'err', text: 'Sesi admin berakhir. Silakan masuk kembali.' });
        return;
      }
      if (res.ok && res.history) {
        setLocalHistory(res.history);
      }
      await checkFirebaseAndLoad();
    })();
    return () => {
      mounted = false;
    };
  }, [sessionToken, checkFirebaseAndLoad]);

  const mergedRows = useMemo<MergedLicenseRow[]>(() => {
    const byDevice = new Map<string, MergedLicenseRow>();

    for (const fb of fbLicenses) {
      byDevice.set(fb.deviceId, {
        deviceId: fb.deviceId,
        code: fb.code,
        npsn: fb.npsn,
        namaSekolah: fb.namaSekolah,
        catatan: fb.catatan,
        createdAt: fb.createdAt,
        active: fb.active,
        inFirebase: true,
        activatedAt: fb.activatedAt,
        activatedCount: fb.activatedCount,
      });
    }

    for (const loc of localHistory) {
      const existing = byDevice.get(loc.deviceId);
      if (existing) {
        existing.localId = loc.id;
        if (!existing.npsn && loc.npsn) existing.npsn = loc.npsn;
        if (!existing.namaSekolah && loc.namaSekolah) existing.namaSekolah = loc.namaSekolah;
        if (!existing.catatan && loc.catatan) existing.catatan = loc.catatan;
      } else {
        byDevice.set(loc.deviceId, {
          deviceId: loc.deviceId,
          code: loc.code,
          npsn: loc.npsn,
          namaSekolah: loc.namaSekolah,
          catatan: loc.catatan,
          createdAt: loc.createdAt,
          active: true,
          inFirebase: false,
          localId: loc.id,
        });
      }
    }

    return Array.from(byDevice.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [fbLicenses, localHistory]);

  const filteredRows = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return mergedRows;
    return mergedRows.filter(
      (item) =>
        item.deviceId.toLowerCase().includes(q) ||
        (item.npsn || '').toLowerCase().includes(q) ||
        item.namaSekolah.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.catatan.toLowerCase().includes(q)
    );
  }, [mergedRows, historySearch]);

  if (!allowedByNpsn) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center shadow-xs">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <h1 className="font-display text-lg font-bold text-slate-900">Akses Khusus Pemilik</h1>
        <p className="mt-1 text-xs text-slate-600">
          Halaman Generator Kode Aktivasi hanya tersedia untuk NPSN pemilik aplikasi.
        </p>
      </div>
    );
  }

  const handleCopy = async (text: string, marker: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(marker);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim().length < 8) {
      setNotice({ type: 'err', text: 'Kata sandi admin minimal 8 karakter.' });
      return;
    }
    if (passcodeInput !== passcodeConfirm) {
      setNotice({ type: 'err', text: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }
    setAuthLoading(true);
    setNotice(null);
    const res = await setupAdminPasscode(passcodeInput.trim());
    setAuthLoading(false);
    if (res.ok && res.token) {
      setSessionToken(res.token);
      setPasscodeInput('');
      setPasscodeConfirm('');
      setAdminStatus((prev) => (prev ? { ...prev, needsFirstRunSetup: false } : prev));
      setNotice({
        type: 'ok',
        text: 'Kata sandi admin berhasil diatur. Panel Generator siap digunakan.',
      });
    } else {
      setNotice({ type: 'err', text: res.error || 'Gagal menyimpan kata sandi admin.' });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    setAuthLoading(true);
    setNotice(null);
    const res = await loginAdminPasscode(passcodeInput.trim());
    setAuthLoading(false);
    if (res.ok && res.token) {
      setSessionToken(res.token);
      setPasscodeInput('');
      setNotice({ type: 'ok', text: 'Berhasil masuk ke Panel Generator Kode Aktivasi.' });
    } else {
      setNotice({ type: 'err', text: res.error || 'Kata sandi admin salah.' });
    }
  };

  const handleLogout = async () => {
    if (sessionToken) {
      await logoutAdminSession(sessionToken);
    }
    setSessionToken('');
    setLatestRecord(null);
    setLocalHistory([]);
    setFbLicenses([]);
    setNotice(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDeviceId = normalizeDeviceIdClient(targetDeviceId);
    const cleanNpsn = normalizeNpsnClient(targetNpsn);
    if (!isValidDeviceIdClient(cleanDeviceId)) {
      setNotice({
        type: 'err',
        text: 'Masukkan ID Perangkat target yang valid (format: DEV-XXXX-XXXX-XXXX).',
      });
      return;
    }
    setGenerating(true);
    setNotice(null);

    const res = await generateActivationCode(sessionToken, {
      deviceId: cleanDeviceId,
      npsn: cleanNpsn || undefined,
      namaSekolah: targetNama.trim(),
      catatan: targetCatatan.trim(),
    });

    if (res.unauthorized) {
      setGenerating(false);
      setSessionToken('');
      setNotice({ type: 'err', text: 'Sesi admin berakhir. Silakan masuk kembali.' });
      return;
    }

    if (!res.ok || !res.record) {
      setGenerating(false);
      setNotice({ type: 'err', text: res.error || 'Gagal membuat kode aktivasi perangkat.' });
      return;
    }

    setLocalHistory((prev) => [res.record!, ...prev]);

    // Sync immediately to Firebase Realtime Database
    const syncRes = await saveLicenseToFirebaseRtdb({
      deviceId: res.record.deviceId,
      code: res.record.code,
      npsn: res.record.npsn,
      namaSekolah: res.record.namaSekolah,
      catatan: res.record.catatan,
      active: true,
      createdAt: res.record.createdAt,
    });

    setGenerating(false);

    if (syncRes.ok) {
      const fbRow: FirebaseLicenseRecord = {
        deviceId: res.record.deviceId,
        code: res.record.code,
        npsn: res.record.npsn,
        namaSekolah: res.record.namaSekolah,
        catatan: res.record.catatan,
        active: true,
        createdAt: res.record.createdAt,
      };
      setFbLicenses((prev) => [fbRow, ...prev.filter((i) => i.deviceId !== fbRow.deviceId)]);
      setFbStatus({
        checked: true,
        ok: true,
        message: `Terhubung ke Firebase Realtime Database (${USER_FIREBASE_CONFIG.projectId}).`,
      });
      setLatestRecord({ ...fbRow, inFirebase: true, localId: res.record.id });
      setNotice({
        type: 'ok',
        text: `Kode aktivasi perangkat ${res.record.deviceId} berhasil dibuat & tersimpan online di Firebase Realtime Database.`,
      });
    } else {
      setLatestRecord({
        deviceId: res.record.deviceId,
        code: res.record.code,
        npsn: res.record.npsn,
        namaSekolah: res.record.namaSekolah,
        catatan: res.record.catatan,
        createdAt: res.record.createdAt,
        active: true,
        inFirebase: false,
        localId: res.record.id,
      });
      if (syncRes.permissionDenied) {
        setShowRulesHelp(true);
      }
      setNotice({
        type: 'err',
        text: `Kode berhasil dibuat (${res.record.code}), tetapi gagal dikirim ke Firebase: ${syncRes.error}`,
      });
    }
  };

  const handleSyncRowToFirebase = async (row: MergedLicenseRow) => {
    const syncRes = await saveLicenseToFirebaseRtdb({
      deviceId: row.deviceId,
      code: row.code,
      npsn: row.npsn,
      namaSekolah: row.namaSekolah,
      catatan: row.catatan,
      active: row.active,
      createdAt: row.createdAt || new Date().toISOString(),
    });
    if (syncRes.ok) {
      setFbLicenses((prev) => [
        {
          deviceId: row.deviceId,
          code: row.code,
          npsn: row.npsn,
          namaSekolah: row.namaSekolah,
          catatan: row.catatan,
          active: row.active,
          createdAt: row.createdAt || new Date().toISOString(),
        },
        ...prev.filter((i) => i.deviceId !== row.deviceId),
      ]);
      setNotice({
        type: 'ok',
        text: `Lisensi perangkat ${row.deviceId} berhasil disinkronkan ke Firebase.`,
      });
    } else {
      if (syncRes.permissionDenied) setShowRulesHelp(true);
      setNotice({ type: 'err', text: syncRes.error || 'Gagal sinkron ke Firebase.' });
    }
  };

  const handleToggleActive = async (row: MergedLicenseRow) => {
    const nextActive = !row.active;
    const res = await toggleLicenseActiveInFirebaseRtdb(row.deviceId, nextActive);
    if (res.ok) {
      setFbLicenses((prev) =>
        prev.map((item) =>
          item.deviceId === row.deviceId ? { ...item, active: nextActive } : item
        )
      );
      if (latestRecord?.deviceId === row.deviceId) {
        setLatestRecord({ ...latestRecord, active: nextActive });
      }
      setNotice({
        type: 'ok',
        text: nextActive
          ? `Lisensi perangkat ${row.deviceId} diaktifkan kembali di Firebase.`
          : `Lisensi perangkat ${row.deviceId} dinonaktifkan. Perangkat akan terkunci pada pengecekan online berikutnya.`,
      });
    } else {
      if (res.permissionDenied) setShowRulesHelp(true);
      setNotice({ type: 'err', text: res.error || 'Gagal mengubah status lisensi.' });
    }
  };

  const handleDeleteRow = async (row: MergedLicenseRow) => {
    if (row.inFirebase) {
      const fbDel = await deleteLicenseFromFirebaseRtdb(row.deviceId);
      if (!fbDel.ok) {
        if (fbDel.permissionDenied) setShowRulesHelp(true);
        setNotice({ type: 'err', text: fbDel.error || 'Gagal menghapus lisensi dari Firebase.' });
        return;
      }
      setFbLicenses((prev) => prev.filter((item) => item.deviceId !== row.deviceId));
    }
    if (row.localId) {
      const res = await deleteAdminHistoryItem(sessionToken, row.localId);
      if (res.ok && res.history) {
        setLocalHistory(res.history);
      }
    }
    if (latestRecord?.deviceId === row.deviceId) setLatestRecord(null);
    setNotice({
      type: 'ok',
      text: `Lisensi perangkat ${row.deviceId} dihapus.`,
    });
  };

  const handleActivateSelf = async (row: MergedLicenseRow) => {
    const res = await verifyActivationOnline(row.deviceId, row.code);
    if (res.ok && res.valid) {
      onSelfActivated(row.deviceId, row.code);
      setNotice({
        type: 'ok',
        text: `Perangkat ${row.deviceId} terverifikasi di Firebase & langsung aktif.`,
      });
    } else {
      setNotice({ type: 'err', text: res.error || 'Verifikasi Firebase gagal.' });
    }
  };

  const buildShareMessage = (record: MergedLicenseRow) =>
    `Terima kasih telah mendukung X-Degan Rapor!\n\nBerikut kode aktivasi resmi per perangkat untuk membuka seluruh Bank Daftar TP (Kelas 1–6) & Daftar Kegiatan Kokurikuler (Kelas 1–6):\n\nID Perangkat: ${
      record.deviceId
    }\nSekolah: ${record.namaSekolah || '-'}${record.npsn ? `\nNPSN: ${record.npsn}` : ''}\nKode Aktivasi: ${
      record.code
    }\n\nCara aktivasi: Buka menu Tujuan Pembelajaran atau Nilai Kokurikuler → klik "Aktifkan Fitur" → tempel kode di atas → klik "Verifikasi Online & Aktifkan".`;

  const formatDate = (iso: string) => {
    if (!iso) return '-';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-lg font-bold text-slate-900">
              Generator Kode Aktivasi
            </h1>
            <span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f4494]">
              Khusus NPSN {OWNER_GENERATOR_NPSN}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Terhubung ke Firebase Realtime Database:{' '}
            <span className="font-mono font-semibold text-slate-700">
              {USER_FIREBASE_CONFIG.projectId}
            </span>
          </p>
        </div>

        {sessionToken && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={checkFirebaseAndLoad}
              disabled={fbLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${fbLoading ? 'animate-spin' : ''}`} />
              Muat Ulang Firebase
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar Admin
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {statusLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#0f4494]" />
          Memeriksa status server aktivasi...
        </div>
      ) : serverError && !adminStatus ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Server Generator Tidak Terjangkau
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">{serverError}</p>
          </div>
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
            Jika Anda membuka menu ini dari installer desktop Windows (.msi/.exe) versi sebelumnya,
            silakan build ulang installer terbaru agar layanan generator lokal aktif otomatis.
          </p>
          <button
            type="button"
            onClick={loadAdminStatus}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Hubungkan Ulang
          </button>
        </div>
      ) : !sessionToken ? (
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0f4494]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {adminStatus?.needsFirstRunSetup
                  ? 'Pengaturan Awal Kata Sandi Admin'
                  : 'Verifikasi Pemilik'}
              </h2>
              <p className="text-xs text-slate-500">
                {adminStatus?.needsFirstRunSetup
                  ? 'Buat kata sandi admin Anda (minimal 8 karakter) untuk mengunci alat generator ini.'
                  : 'Masukkan kata sandi admin Anda untuk membuat & mengelola lisensi Firebase.'}
              </p>
            </div>
          </div>

          {adminStatus?.needsFirstRunSetup ? (
            <form onSubmit={handleFirstRunSetup} className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">Kata Sandi Admin Baru</span>
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">Ulangi Kata Sandi Admin</span>
                <input
                  type="password"
                  value={passcodeConfirm}
                  onChange={(e) => setPasscodeConfirm(e.target.value)}
                  placeholder="Ketik ulang kata sandi"
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Simpan Kata Sandi &amp; Buka Generator
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">Kata Sandi Admin</span>
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Masukkan kata sandi admin"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                Masuk Generator
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Firebase RTDB Connection Bar */}
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              !fbStatus.checked
                ? 'border-slate-200 bg-slate-50 text-slate-700'
                : fbStatus.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {fbStatus.ok ? (
                  <Cloud className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <CloudOff className="h-4 w-4 shrink-0 text-amber-600" />
                )}
                <span className="font-semibold">{fbStatus.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesHelp((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
              >
                Panduan Rules Firebase
                {showRulesHelp ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showRulesHelp && (
              <div className="mt-3 space-y-3 border-t border-black/10 pt-3 text-[11.5px] leading-relaxed">
                <p>
                  Buka <strong>Firebase Console → Realtime Database → tab Rules</strong> pada proyek{' '}
                  <code className="font-mono font-bold">{USER_FIREBASE_CONFIG.projectId}</code>, lalu
                  tempel salah satu aturan di bawah ini dan klik <strong>Publish</strong>.
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      1. Aturan Cepat (untuk mulai uji coba langsung)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(RECOMMENDED_RTDB_RULES, 'rules-basic')}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === 'rules-basic' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === 'rules-basic' ? 'Tersalin' : 'Salin Rules'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-emerald-200">
                    {RECOMMENDED_RTDB_RULES}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      2. Aturan Ketat Produksi (disarankan jika memakai Firebase Auth email pemilik)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(HARDENED_RTDB_RULES, 'rules-hard')}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === 'rules-hard' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === 'rules-hard' ? 'Tersalin' : 'Salin Rules'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-blue-200">
                    {HARDENED_RTDB_RULES}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Generator Form + Latest Result */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]">
            <form
              onSubmit={handleGenerate}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Buat &amp; Daftarkan Kode Perangkat ke Firebase
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setTargetDeviceId(normalizeDeviceIdClient(currentDeviceId));
                    setTargetNpsn(normalizeNpsnClient(currentNpsn));
                    setTargetNama(currentNamaSekolah);
                  }}
                  className="text-[11px] font-semibold text-[#0f4494] hover:underline"
                >
                  Pakai Perangkat Ini
                </button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">ID Perangkat Target *</span>
                  <input
                    type="text"
                    required
                    value={targetDeviceId}
                    onChange={(e) => setTargetDeviceId(normalizeDeviceIdClient(e.target.value))}
                    placeholder="DEV-XXXX-XXXX-XXXX"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">Nama Sekolah (Opsional)</span>
                    <input
                      type="text"
                      value={targetNama}
                      onChange={(e) => setTargetNama(e.target.value)}
                      placeholder="Contoh: SDN Harapan Bangsa"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">NPSN (Opsional)</span>
                    <input
                      type="text"
                      value={targetNpsn}
                      onChange={(e) => setTargetNpsn(normalizeNpsnClient(e.target.value))}
                      placeholder="Contoh: 20512345"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Catatan (Opsional)</span>
                  <input
                    type="text"
                    value={targetCatatan}
                    onChange={(e) => setTargetCatatan(e.target.value)}
                    placeholder="Contoh: Laptop TU / Pak Budi · WA 0812..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={generating || !targetDeviceId}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Buat &amp; Simpan ke Firebase
              </button>
            </form>

            {/* Latest Result Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between space-y-4">
              {latestRecord ? (
                <>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          latestRecord.inFirebase
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {latestRecord.inFirebase ? (
                          <>
                            <Cloud className="h-3.5 w-3.5" />
                            Tersimpan di Firebase
                          </>
                        ) : (
                          <>
                            <CloudOff className="h-3.5 w-3.5" />
                            Belum Tersinkron ke Firebase
                          </>
                        )}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-600">
                        {latestRecord.namaSekolah || 'Sekolah Tanpa Nama'}
                        {latestRecord.npsn ? ` · NPSN ${latestRecord.npsn}` : ''}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        ID Perangkat:{' '}
                        <strong className="text-slate-800">{latestRecord.deviceId}</strong>
                      </p>
                    </div>

                    <div className="rounded-xl border-2 border-dashed border-[#0f4494]/40 bg-blue-50/70 px-4 py-4 text-center">
                      <p className="text-[10.5px] font-semibold uppercase tracking-widest text-slate-500">
                        Kode Aktivasi Perangkat
                      </p>
                      <p className="mt-1 font-mono text-xl font-bold tracking-wider text-[#0f4494] select-all">
                        {latestRecord.code}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(latestRecord.code, 'latest')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === 'latest' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Salin Kode
                          </>
                        )}
                      </button>
                      <a
                        href={buildWhatsAppUrl(buildShareMessage(latestRecord))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b9669] px-3 py-2 text-xs font-semibold text-white hover:bg-[#087d57]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Kirim WA
                      </a>
                    </div>
                    {!latestRecord.inFirebase && (
                      <button
                        type="button"
                        onClick={() => handleSyncRowToFirebase(latestRecord)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <Cloud className="h-3.5 w-3.5" />
                        Coba Sinkronkan ke Firebase
                      </button>
                    )}
                    {latestRecord.inFirebase &&
                      latestRecord.deviceId === normalizeDeviceIdClient(currentDeviceId) && (
                        <button
                          type="button"
                          onClick={() => handleActivateSelf(latestRecord)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-100"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Aktifkan Langsung di Perangkat Ini
                        </button>
                      )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center text-xs text-slate-500">
                  <KeyRound className="mb-2 h-8 w-8 text-slate-300" />
                  <p className="font-semibold text-slate-700">Belum ada kode yang dibuat</p>
                  <p className="mt-1 max-w-xs">
                    Masukkan ID Perangkat (DEV-XXXX-XXXX-XXXX) di sebelah kiri untuk membuat kode
                    &amp; menyimpannya otomatis ke Firebase Realtime Database.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Issued Licenses Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Daftar Lisensi Perangkat &amp; Riwayat ({mergedRows.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari ID perangkat, sekolah, kode..."
                  className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">ID Perangkat</th>
                    <th className="px-4 py-2.5">Sekolah / NPSN / Catatan</th>
                    <th className="px-4 py-2.5">Kode Aktivasi</th>
                    <th className="px-4 py-2.5 text-center">Status Firebase</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">Dibuat / Aktivasi</th>
                    <th className="px-4 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((item) => (
                    <tr key={item.deviceId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {item.deviceId}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-800">
                          {item.namaSekolah || '-'}
                          {item.npsn && (
                            <span className="ml-1.5 font-mono text-[10.5px] font-normal text-slate-500">
                              ({item.npsn})
                            </span>
                          )}
                        </div>
                        {item.catatan && (
                          <div className="text-[11px] text-slate-500">{item.catatan}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0f4494] whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="px-4 py-2.5 text-center whitespace-nowrap">
                        {!item.inFirebase ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                            <CloudOff className="h-3 w-3" />
                            Lokal saja
                          </span>
                        ) : item.active ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                            <Cloud className="h-3 w-3" />
                            Aktif
                            {item.activatedCount ? ` (${item.activatedCount}×)` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10.5px] font-bold text-rose-700">
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                        <div>{formatDate(item.createdAt)}</div>
                        {item.activatedAt && (
                          <div className="text-[10.5px] text-emerald-700">
                            Aktif: {formatDate(item.activatedAt)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          {!item.inFirebase && (
                            <button
                              type="button"
                              onClick={() => handleSyncRowToFirebase(item)}
                              title="Kirim ke Firebase"
                              className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                            >
                              <Cloud className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {item.inFirebase && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(item)}
                              title={
                                item.active ? 'Nonaktifkan lisensi' : 'Aktifkan kembali lisensi'
                              }
                              className={`rounded-lg border p-1.5 ${
                                item.active
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(item.code, item.deviceId)}
                            title="Salin kode"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-blue-300 hover:text-[#0f4494]"
                          >
                            {copiedId === item.deviceId ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <a
                            href={buildWhatsAppUrl(buildShareMessage(item))}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Kirim pesan WhatsApp"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(item)}
                            title="Hapus lisensi"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Belum ada lisensi terdaftar di Firebase maupun riwayat lokal.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
