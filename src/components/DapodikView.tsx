import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Info,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react';
import {
  buildNormalizedDapodikUrl,
  callDapodikWebService,
  downloadDapodikCsvPackage,
  downloadDapodikJsonPackage,
  importDapodikJsonPayload,
  mapDapodikPesertaDidikToLocal,
  mapDapodikRombelToLocal,
  mapDapodikSekolahToLocal,
  buildDapodikNilaiPayload,
} from '../services/dapodikService';
import type {
  DapodikConfig,
  DapodikSyncLog,
  ERaporDatabaseSnapshot,
  Kelas,
  SekolahInfo,
  Siswa,
} from '../types/erapor';

interface DapodikViewProps {
  snapshot: ERaporDatabaseSnapshot;
  onSaveConfig: (config: DapodikConfig) => void;
  onApplyDapodikSync: (patch: {
    sekolah?: SekolahInfo;
    kelas?: Kelas[];
    siswa?: Siswa[];
    log: DapodikSyncLog;
    lastSyncAt?: string;
  }) => void;
}

export function DapodikView({
  snapshot,
  onSaveConfig,
  onApplyDapodikSync,
}: DapodikViewProps) {
  const [form, setForm] = useState<DapodikConfig>(() => ({
    ...snapshot.dapodikConfig,
    npsn: snapshot.dapodikConfig.npsn || snapshot.sekolah.npsn || '',
  }));
  const [showToken, setShowToken] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedPs, setCopiedPs] = useState(false);
  const [showPasteJson, setShowPasteJson] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);

  const jsonFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      npsn: prev.npsn || snapshot.dapodikConfig.npsn || snapshot.sekolah.npsn || '',
    }));
  }, [snapshot.sekolah.npsn, snapshot.dapodikConfig.npsn]);

  const isLocalHostTarget = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(
    form.baseUrl.trim().startsWith('http') ? form.baseUrl.trim() : `http://${form.baseUrl.trim()}`
  );
  const isCloudHost =
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname) &&
    !window.location.hostname.startsWith('192.168.') &&
    !window.location.hostname.startsWith('10.');

  const previewSekolahUrl = buildNormalizedDapodikUrl(
    form.baseUrl || 'http://localhost:5774',
    '/WebService/getSekolah',
    form.npsn || snapshot.sekolah.npsn || ''
  );

  const powerShellCommand = (() => {
    const safeBase = (form.baseUrl.trim() || 'http://localhost:5774')
      .replace(/\/+$/, '')
      .replace(/\/webservice(?:\/.*)?$/i, '')
      .replace(/\/+$/, '')
      .replace(/'/g, "''");
    const safeNpsn = (form.npsn.trim() || snapshot.sekolah.npsn || 'NPSN_SEKOLAH').replace(/'/g, "''");
    return `$base='${safeBase}'; $npsn='${safeNpsn}'; $tok=Read-Host 'Tempel Token WebService Dapodik'; $h=@{Authorization="Bearer $tok"}; $out=@{sekolah=(Invoke-RestMethod "$base/WebService/getSekolah?npsn=$npsn" -Headers $h); rombongan_belajar=(Invoke-RestMethod "$base/WebService/getRombonganBelajar?npsn=$npsn" -Headers $h); peserta_didik=(Invoke-RestMethod "$base/WebService/getPesertaDidik?npsn=$npsn" -Headers $h)}; $out | ConvertTo-Json -Depth 10 | Set-Content "$HOME\\Desktop\\dapodik_import.json" -Encoding UTF8; Write-Host 'Selesai! File tersimpan di Desktop: dapodik_import.json'`;
  })();

  const handleCopyPowerShell = async () => {
    try {
      await navigator.clipboard.writeText(powerShellCommand);
      setCopiedPs(true);
      setTimeout(() => setCopiedPs(false), 2500);
    } catch {
      setStatusBanner({
        ok: false,
        message: 'Tidak dapat menyalin otomatis. Silakan blok lalu salin perintah PowerShell secara manual.',
      });
    }
  };

  const createLog = (
    action: string,
    endpoint: string,
    mode: 'proxy' | 'direct' | 'file',
    status: 'success' | 'error',
    recordCount: number,
    message: string
  ): DapodikSyncLog => ({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    endpoint,
    mode,
    status,
    recordCount,
    message,
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(form);
    setStatusBanner({
      ok: true,
      message: 'Konfigurasi WebService Dapodik disimpan ke database offline PC.',
    });
  };

  const handleTestConnection = async () => {
    setBusyAction('test');
    setStatusBanner(null);
    onSaveConfig(form);

    const res = await callDapodikWebService(form, '/WebService/getSekolah', 'GET');
    if (res.ok) {
      const mapped = mapDapodikSekolahToLocal(res.data, snapshot.sekolah);
      const msg = mapped
        ? `Terhubung ke Dapodik: ${mapped.namaSekolah} (NPSN ${mapped.npsn}).`
        : `Server Dapodik merespons HTTP ${res.status}.`;
      setStatusBanner({ ok: true, message: msg, detail: res.targetUrl });
      onApplyDapodikSync({
        log: createLog('Uji Koneksi WebService', '/WebService/getSekolah', form.mode, 'success', 1, msg),
      });
    } else {
      const msg = res.error || `Gagal terhubung (HTTP ${res.status}).`;
      setStatusBanner({ ok: false, message: msg, detail: res.targetUrl });
      onApplyDapodikSync({
        log: createLog('Uji Koneksi WebService', '/WebService/getSekolah', form.mode, 'error', 0, msg),
      });
    }
    setBusyAction(null);
  };

  const handlePullSekolah = async () => {
    setBusyAction('sekolah');
    onSaveConfig(form);
    const res = await callDapodikWebService(form, '/WebService/getSekolah', 'GET');
    if (res.ok) {
      const mapped = mapDapodikSekolahToLocal(res.data, snapshot.sekolah);
      if (mapped) {
        const msg = `Profil sekolah "${mapped.namaSekolah}" diperbarui dari Dapodik.`;
        setStatusBanner({ ok: true, message: msg });
        onApplyDapodikSync({
          sekolah: mapped,
          lastSyncAt: new Date().toISOString(),
          log: createLog('Tarik Profil Sekolah', '/WebService/getSekolah', form.mode, 'success', 1, msg),
        });
      } else {
        const msg = 'Respon Dapodik tidak memuat data sekolah yang valid.';
        setStatusBanner({ ok: false, message: msg });
        onApplyDapodikSync({
          log: createLog('Tarik Profil Sekolah', '/WebService/getSekolah', form.mode, 'error', 0, msg),
        });
      }
    } else {
      const msg = res.error || `HTTP ${res.status}`;
      setStatusBanner({ ok: false, message: msg });
      onApplyDapodikSync({
        log: createLog('Tarik Profil Sekolah', '/WebService/getSekolah', form.mode, 'error', 0, msg),
      });
    }
    setBusyAction(null);
  };

  const handlePullRombel = async () => {
    setBusyAction('rombel');
    onSaveConfig(form);
    const res = await callDapodikWebService(form, '/WebService/getRombonganBelajar', 'GET');
    if (res.ok) {
      const { merged, added, updated } = mapDapodikRombelToLocal(res.data, snapshot.kelas);
      const msg = `Sinkronisasi Rombel selesai: ${added} ditambahkan, ${updated} diperbarui.`;
      setStatusBanner({ ok: true, message: msg });
      onApplyDapodikSync({
        kelas: merged,
        lastSyncAt: new Date().toISOString(),
        log: createLog(
          'Tarik Rombongan Belajar',
          '/WebService/getRombonganBelajar',
          form.mode,
          'success',
          added + updated,
          msg
        ),
      });
    } else {
      const msg = res.error || `HTTP ${res.status}`;
      setStatusBanner({ ok: false, message: msg });
      onApplyDapodikSync({
        log: createLog('Tarik Rombongan Belajar', '/WebService/getRombonganBelajar', form.mode, 'error', 0, msg),
      });
    }
    setBusyAction(null);
  };

  const handlePullSiswa = async () => {
    setBusyAction('siswa');
    onSaveConfig(form);
    const res = await callDapodikWebService(form, '/WebService/getPesertaDidik', 'GET');
    if (res.ok) {
      const { merged, added, updated } = mapDapodikPesertaDidikToLocal(
        res.data,
        snapshot.siswa,
        snapshot.kelas
      );
      const msg = `Sinkronisasi Peserta Didik selesai: ${added} siswa baru, ${updated} diperbarui.`;
      setStatusBanner({ ok: true, message: msg });
      onApplyDapodikSync({
        siswa: merged,
        lastSyncAt: new Date().toISOString(),
        log: createLog(
          'Tarik Peserta Didik',
          '/WebService/getPesertaDidik',
          form.mode,
          'success',
          added + updated,
          msg
        ),
      });
    } else {
      const msg = res.error || `HTTP ${res.status}`;
      setStatusBanner({ ok: false, message: msg });
      onApplyDapodikSync({
        log: createLog('Tarik Peserta Didik', '/WebService/getPesertaDidik', form.mode, 'error', 0, msg),
      });
    }
    setBusyAction(null);
  };

  const handlePullAll = async () => {
    setBusyAction('all');
    setStatusBanner(null);
    onSaveConfig(form);

    let nextSekolah = snapshot.sekolah;
    let nextKelas = snapshot.kelas;
    let nextSiswa = snapshot.siswa;
    const summaryParts: string[] = [];

    const sekRes = await callDapodikWebService(form, '/WebService/getSekolah', 'GET');
    if (!sekRes.ok) {
      const msg = sekRes.error || `Gagal menarik sekolah (HTTP ${sekRes.status}).`;
      setStatusBanner({ ok: false, message: msg, detail: sekRes.targetUrl });
      onApplyDapodikSync({
        log: createLog('Sinkronisasi Semua Data', '/WebService/getSekolah', form.mode, 'error', 0, msg),
      });
      setBusyAction(null);
      return;
    }

    const mappedSekolah = mapDapodikSekolahToLocal(sekRes.data, nextSekolah);
    if (mappedSekolah) {
      nextSekolah = mappedSekolah;
      summaryParts.push(`Sekolah: ${mappedSekolah.namaSekolah}`);
    }

    const rmbRes = await callDapodikWebService(form, '/WebService/getRombonganBelajar', 'GET');
    let totalRombel = 0;
    if (rmbRes.ok) {
      const rmb = mapDapodikRombelToLocal(rmbRes.data, nextKelas);
      nextKelas = rmb.merged;
      totalRombel = rmb.added + rmb.updated;
      summaryParts.push(`Rombel: +${rmb.added} / ${rmb.updated} diperbarui`);
    }

    const pdRes = await callDapodikWebService(form, '/WebService/getPesertaDidik', 'GET');
    let totalSiswa = 0;
    if (pdRes.ok) {
      const pd = mapDapodikPesertaDidikToLocal(pdRes.data, nextSiswa, nextKelas);
      nextSiswa = pd.merged;
      totalSiswa = pd.added + pd.updated;
      summaryParts.push(`Siswa: +${pd.added} / ${pd.updated} diperbarui`);
    }

    const msg = `Sinkronisasi selesai (${summaryParts.join(' · ') || 'data diperbarui'}).`;
    setStatusBanner({ ok: true, message: msg });
    onApplyDapodikSync({
      sekolah: nextSekolah,
      kelas: nextKelas,
      siswa: nextSiswa,
      lastSyncAt: new Date().toISOString(),
      log: createLog(
        'Sinkronisasi Semua Data',
        'getSekolah + getRombonganBelajar + getPesertaDidik',
        form.mode,
        'success',
        1 + totalRombel + totalSiswa,
        msg
      ),
    });
    setBusyAction(null);
  };

  const handlePushNilai = async () => {
    setBusyAction('push');
    onSaveConfig(form);
    const payload = buildDapodikNilaiPayload(snapshot);
    const res = await callDapodikWebService(form, '/WebService/postNilai', 'POST', payload);
    if (res.ok) {
      const msg = `Berhasil mengirim ${payload.nilai.length} entri nilai ke WebService Dapodik.`;
      setStatusBanner({ ok: true, message: msg });
      onApplyDapodikSync({
        lastSyncAt: new Date().toISOString(),
        log: createLog(
          'Kirim Nilai ke Dapodik',
          '/WebService/postNilai',
          form.mode,
          'success',
          payload.nilai.length,
          msg
        ),
      });
    } else {
      const msg = res.error || `HTTP ${res.status}`;
      setStatusBanner({ ok: false, message: msg });
      onApplyDapodikSync({
        log: createLog(
          'Kirim Nilai ke Dapodik',
          '/WebService/postNilai',
          form.mode,
          'error',
          0,
          msg
        ),
      });
    }
    setBusyAction(null);
  };

  const applyJsonImportText = (rawText: string, sourceName: string) => {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      const result = importDapodikJsonPayload(parsed, snapshot);
      if (result.totalImported === 0) {
        const msg = `File/teks JSON terbaca, namun tidak ditemukan data sekolah, rombel, atau siswa yang cocok (${sourceName}).`;
        setStatusBanner({ ok: false, message: msg });
        onApplyDapodikSync({
          log: createLog('Impor JSON Dapodik', sourceName, 'file', 'error', 0, msg),
        });
        return;
      }
      const msg = `Berhasil mengimpor ${result.totalImported} record (${result.summary.join(' · ')}) dari ${sourceName}.`;
      setStatusBanner({ ok: true, message: msg });
      setPastedJson('');
      setShowPasteJson(false);
      onApplyDapodikSync({
        sekolah: result.sekolah,
        kelas: result.kelas,
        siswa: result.siswa,
        lastSyncAt: new Date().toISOString(),
        log: createLog('Impor JSON Dapodik', sourceName, 'file', 'success', result.totalImported, msg),
      });
    } catch {
      const msg = 'Gagal membaca JSON Dapodik. Pastikan struktur JSON valid dan lengkap.';
      setStatusBanner({ ok: false, message: msg });
      onApplyDapodikSync({
        log: createLog('Impor JSON Dapodik', sourceName, 'file', 'error', 0, msg),
      });
    }
  };

  const handleImportDapodikJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyJsonImportText(text, file.name);
    } finally {
      e.target.value = '';
    }
  };

  const handleImportPastedJson = () => {
    const trimmed = pastedJson.trim();
    if (!trimmed) {
      setStatusBanner({
        ok: false,
        message: 'Tempel terlebih dahulu isi JSON respon dari WebService Dapodik.',
      });
      return;
    }
    applyJsonImportText(trimmed, 'JSON Tempel Langsung');
  };

  const handleExportJson = () => {
    const count = downloadDapodikJsonPackage(snapshot);
    const msg = `Paket JSON nilai Dapodik (${count} entri) berhasil diunduh.`;
    setStatusBanner({ ok: true, message: msg });
    onApplyDapodikSync({
      log: createLog('Ekspor Paket JSON Nilai', 'file-lokal.json', 'file', 'success', count, msg),
    });
  };

  const handleExportCsv = () => {
    const count = downloadDapodikCsvPackage(snapshot);
    const msg = `Rekap CSV nilai Dapodik (${count} entri) berhasil diunduh.`;
    setStatusBanner({ ok: true, message: msg });
    onApplyDapodikSync({
      log: createLog('Ekspor Rekap CSV Nilai', 'file-lokal.csv', 'file', 'success', count, msg),
    });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">Koneksi & Sinkronisasi Dapodik</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hubungkan X-Degan Rapor dengan WebService lokal Dapodik (<span className="font-mono">http://localhost:5774</span>) melalui jembatan server PC atau gunakan pertukaran file JSON/CSV.
        </p>
      </div>

      {statusBanner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            statusBanner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <p className="font-semibold">
            {statusBanner.ok ? 'Berhasil: ' : 'Koneksi Gagal: '}
            {statusBanner.message}
          </p>
          {statusBanner.detail && (
            <p className="mt-1 font-mono text-[11px] opacity-80">Endpoint: {statusBanner.detail}</p>
          )}
        </div>
      )}

      {isCloudHost && isLocalHostTarget && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-2 leading-relaxed">
            <p className="font-bold">
              Kenapa <span className="font-mono">localhost:5774</span> tidak bisa diakses langsung dari halaman cloud HTTPS?
            </p>
            <p>
              Server cloud tidak dapat menjangkau laptop Anda, dan browser memblokir koneksi langsung dari <strong>HTTPS</strong> ke <strong>HTTP lokal</strong> (<em>Mixed Content / CORS</em>). Gunakan salah satu cara berikut:
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                <strong>Cara tercepat (dari halaman ini):</strong> salin perintah PowerShell di bawah, jalankan di Windows pada PC Dapodik, lalu impor file <span className="font-mono font-semibold">dapodik_import.json</span> dari Desktop.
              </li>
              <li>
                <strong>Koneksi langsung otomatis:</strong> jalankan X-Degan Rapor di PC operator sekolah (<span className="font-mono">npm run dev</span> / <span className="font-mono">npm run start</span>), lalu pakai mode <strong>Server Bridge PC (Proxy)</strong>.
              </li>
            </ol>
            <div className="rounded-lg border border-amber-300/80 bg-white p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  Perintah PowerShell (Windows) → Simpan ke Desktop/dapodik_import.json
                </span>
                <button
                  type="button"
                  onClick={handleCopyPowerShell}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 shrink-0"
                >
                  {copiedPs ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedPs ? 'Tersalin' : 'Salin Perintah'}
                </button>
              </div>
              <pre className="overflow-x-auto rounded bg-slate-900 px-3 py-2 font-mono text-[10px] leading-relaxed text-emerald-300">
                {powerShellCommand}
              </pre>
            </div>
            {previewSekolahUrl && (
              <p className="text-[11px] text-amber-800">
                Preview endpoint normal: <span className="font-mono">{previewSekolahUrl}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Konfigurasi WebService */}
      <form onSubmit={handleSaveSettings} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Pengaturan WebService Dapodik</h2>
            <p className="text-xs text-slate-500">
              Buat token akses pada menu Pengaturan → Web Service di aplikasi Dapodik sekolah Anda.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleTestConnection}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap self-start"
          >
            <Activity className="h-4 w-4" />
            {busyAction === 'test' ? 'Menguji...' : 'Uji Koneksi WebService'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              URL Host Dapodik
            </label>
            <input
              type="text"
              required
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
              placeholder="http://localhost:5774"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">NPSN Sekolah</label>
            <input
              type="text"
              required
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              placeholder="Masukkan 8 digit NPSN"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Mode Jaringan</label>
            <select
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value as 'proxy' | 'direct' })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="proxy">Server Bridge PC (Proxy)</option>
              <option value="direct">Browser Langsung (Direct)</option>
            </select>
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Token WebService Dapodik (tanpa kata &quot;Bearer&quot; pun boleh)
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={form.token}
                onChange={(e) => setForm({ ...form, token: e.target.value })}
                placeholder="Tempel token WebService dari aplikasi Dapodik..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                title={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0f4494] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3473]"
            >
              Simpan Pengaturan
            </button>
          </div>
        </div>
      </form>

      {/* Operasi Tarik & Kirim Data */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tarik Data Master */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Tarik Data dari Dapodik</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Mengambil data terbaru langsung ke database offline PC Anda berdasarkan NPSN yang terdaftar.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePullAll}
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'all' ? 'animate-spin' : ''}`} />
              {busyAction === 'all'
                ? 'Menyinkronkan Semua Data...'
                : 'Tarik Semua (Sekolah + Rombel + Siswa)'}
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePullSekolah}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {busyAction === 'sekolah' ? 'Menarik...' : 'Tarik Profil Sekolah'}
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePullRombel}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {busyAction === 'rombel' ? 'Menarik...' : 'Tarik Rombel / Kelas'}
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePullSiswa}
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {busyAction === 'siswa' ? 'Menarik Data Siswa...' : 'Tarik Peserta Didik (getPesertaDidik)'}
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <p className="text-xs font-medium text-slate-700">
              Atau Impor File / Tempel JSON Hasil Dapodik (Berhasil Tanpa CORS):
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => jsonFileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Pilih File JSON Dapodik (.json)
              </button>
              <button
                type="button"
                onClick={() => setShowPasteJson((v) => !v)}
                className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-[#0f4494] hover:bg-blue-100"
              >
                {showPasteJson ? 'Tutup Kolom Tempel JSON' : 'Tempel JSON Respon Langsung'}
              </button>
            </div>
            {showPasteJson && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <textarea
                  rows={5}
                  value={pastedJson}
                  onChange={(e) => setPastedJson(e.target.value)}
                  placeholder='Tempel respon JSON dari getSekolah, getRombonganBelajar, getPesertaDidik, atau gabungan {"sekolah":..., "rombongan_belajar":..., "peserta_didik":...}'
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-800 focus:border-[#0f4494] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleImportPastedJson}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0f4494] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Proses &amp; Impor JSON
                </button>
              </div>
            )}
            <input
              ref={jsonFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportDapodikJsonFile}
              className="hidden"
            />
          </div>
        </div>

        {/* Kirim & Ekspor Nilai */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Kirim & Ekspor Nilai Rapor</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Kirim nilai akhir semester aktif (<span className="font-semibold">{snapshot.sekolah.semester} {snapshot.sekolah.tahunAjaran}</span>) ke WebService Dapodik atau unduh paket siap sinkronisasi.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePushNilai}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {busyAction === 'push' ? 'Mengirim Nilai...' : 'Kirim Nilai ke WebService Dapodik'}
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor Paket JSON
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Ekspor Rekap CSV
              </button>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 border-t border-slate-100 pt-3">
            Catatan: Untuk koneksi langsung ke <span className="font-mono">localhost:5774</span> tanpa terhalang sandbox cloud, jalankan aplikasi ini secara lokal di PC operator sekolah menggunakan Node.js (<span className="font-mono">npm run dev</span> atau <span className="font-mono">npm run start</span>).
          </p>
        </div>
      </div>

      {/* Riwayat Log Sinkronisasi */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Aktivitas Sinkronisasi</h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
            <tr>
              <th className="px-5 py-3">Waktu</th>
              <th className="px-4 py-3">Aktivitas</th>
              <th className="px-4 py-3">Endpoint / File</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Record</th>
              <th className="px-5 py-3">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {snapshot.dapodikLogs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-mono text-slate-500 whitespace-nowrap">
                  {new Date(log.timestamp).toLocaleString('id-ID')}
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{log.action}</td>
                <td className="px-4 py-3 font-mono text-slate-600">{log.endpoint}</td>
                <td className="px-4 py-3">
                  <span
                    className={`font-medium ${
                      log.status === 'success' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {log.status === 'success' ? 'Berhasil' : 'Gagal'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{log.recordCount}</td>
                <td className="px-5 py-3 text-slate-600">{log.message}</td>
              </tr>
            ))}
            {snapshot.dapodikLogs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                  Belum ada riwayat sinkronisasi Dapodik.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
