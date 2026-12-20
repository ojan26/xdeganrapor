import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  DatabaseBackup,
  FileArchive,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  applyKemdikdasmenRestore,
  parseKemdikdasmenBackupFile,
  type KemdikdasmenParseResult,
  type KemdikdasmenRestoreMode,
} from '../services/kemdikdasmenRestoreService';
import type { ERaporDatabaseSnapshot } from '../types/erapor';

interface KemdikdasmenRestoreCardProps {
  snapshot: ERaporDatabaseSnapshot;
  onRestoreSnapshot: (next: ERaporDatabaseSnapshot) => Promise<void>;
  onNotice: (notice: { ok: boolean; text: string }) => void;
}

const CATEGORY_LABEL: Record<string, string> = {
  sekolah: 'Sekolah',
  semester: 'Semester',
  guru: 'Guru / PTK',
  kelas: 'Kelas / Rombel',
  anggota: 'Anggota Rombel',
  siswa: 'Siswa',
  mapel: 'Mapel',
  pembelajaran: 'Pembelajaran',
  tp: 'TP',
  nilai: 'Nilai',
  deskripsi: 'Deskripsi',
  absensi: 'Absensi',
  ekskul: 'Ekskul',
  catatan: 'Catatan Wali',
  kenaikan: 'Kenaikan',
  kokurikuler: 'Kokurikuler',
  lainnya: 'Lainnya',
};

export function KemdikdasmenRestoreCard({
  snapshot,
  onRestoreSnapshot,
  onNotice,
}: KemdikdasmenRestoreCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [parseResult, setParseResult] = useState<KemdikdasmenParseResult | null>(null);
  const [mode, setMode] = useState<KemdikdasmenRestoreMode>('merge');
  const [showAllTables, setShowAllTables] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleFile = async (file: File) => {
    setLoading(true);
    setParseResult(null);
    setShowAllTables(false);
    setCopied(false);
    try {
      const result = await parseKemdikdasmenBackupFile(file);
      setParseResult(result);
    } catch (err) {
      setParseResult({
        ok: false,
        fileName: file.name,
        format: 'unknown',
        formatLabel: 'File tidak dikenali',
        error: err instanceof Error ? err.message : 'Gagal membaca file backup.',
        tables: [],
        detectedPeriods: [],
        summary: {
          sekolahFound: false,
          kelasCount: 0,
          siswaCount: 0,
          mapelCount: 0,
          tpCount: 0,
          nilaiCount: 0,
          catatanCount: 0,
          ekskulCount: 0,
        },
        warnings: [],
      });
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleApplyRestore = async () => {
    if (!parseResult || !parseResult.ok) return;
    setRestoring(true);
    try {
      const { snapshot: next, stats } = applyKemdikdasmenRestore(snapshot, parseResult, mode);
      await onRestoreSnapshot(next);
      onNotice({
        ok: true,
        text: `Restore backup "${parseResult.fileName}" berhasil (${mode === 'merge' ? 'Digabungkan' : 'Mengganti semua data'}: ${stats}).`,
      });
      setParseResult(null);
    } catch (err) {
      onNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal menerapkan hasil restore backup.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleCopyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const visibleTables = parseResult
    ? showAllTables
      ? parseResult.tables
      : parseResult.tables.filter((t) => t.category !== 'lainnya').slice(0, 12)
    : [];

  return (
    <div className="rounded-xl border border-blue-200 bg-white p-6 space-y-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e8f0fe] text-[#0f4494] shrink-0">
            <DatabaseBackup className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Restore Backup e-Rapor Kemendikdasmen
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Impor langsung data sekolah, rombel, siswa, mata pelajaran, TP, nilai, absensi, ekskul, dan catatan wali kelas dari file backup e-Rapor SD resmi. Semua proses berjalan 100% lokal di perangkat Anda.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10.5px] font-semibold">
          {['.xsp / .xps', '.wdp', '.sql', '.zip', '.gz', '.json'].map((ext) => (
            <span
              key={ext}
              className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[#0f4494] font-mono"
            >
              {ext}
            </span>
          ))}
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFile(f);
        }}
        className={`flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
          dragging
            ? 'border-[#0f4494] bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/70 hover:border-[#0f4494]/60'
        }`}
      >
        {loading ? (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-[#0f4494]" />
            <p className="text-xs font-semibold text-slate-700">
              Membaca dan memetakan isi file backup...
            </p>
          </>
        ) : (
          <>
            <UploadCloud className="h-7 w-7 text-[#0f4494]" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-800">
                Tarik &amp; lepas file backup e-Rapor Kemendikdasmen di sini
              </p>
              <p className="text-[11px] text-slate-500">
                Mendukung file <span className="font-mono">.xsp</span> / <span className="font-mono">.xps</span> / <span className="font-mono">.wdp</span>, SQL dump (<span className="font-mono">.sql</span>), arsip ZIP/GZ/TAR, dan JSON tabel e-Rapor
              </p>
            </div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-1 inline-flex items-center gap-2 rounded-lg bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3779] transition-colors"
            >
              <FileArchive className="h-4 w-4" />
              Pilih File Backup e-Rapor
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".xsp,.xps,.wdp,.sql,.zip,.gz,.gzip,.tgz,.tar,.json,.backup,.dump,.rar,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
              className="hidden"
            />
          </>
        )}
      </div>

      {/* Conversion Guide (PGDMP / RAR) */}
      {parseResult && parseResult.needsConversion && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-amber-950">
                  {parseResult.conversionTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  {parseResult.conversionMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setParseResult(null)}
              className="rounded-lg p-1 text-amber-700 hover:bg-amber-200/60"
              aria-label="Tutup panduan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {parseResult.conversionCommand && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-amber-900">
                Jalankan perintah ini di folder tempat file backup disimpan (PC server e-Rapor):
              </p>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 px-3 py-2.5">
                <code className="text-[11.5px] font-mono text-emerald-300 break-all">
                  {parseResult.conversionCommand}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(parseResult.conversionCommand!)}
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Disalin' : 'Salin'}
                </button>
              </div>
              <p className="text-[11px] text-amber-800">
                Setelah file <span className="font-mono font-semibold">backup_erapor.sql</span> terbentuk, unggah kembali ke kotak di atas.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Error Box */}
      {parseResult && !parseResult.ok && !parseResult.needsConversion && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Gagal membaca "{parseResult.fileName}"</p>
              <p className="mt-0.5">{parseResult.error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setParseResult(null)}
            className="font-semibold underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Preview Box */}
      {parseResult && parseResult.ok && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-emerald-900">
                File Siap Dipulihkan: {parseResult.fileName}
              </p>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                {parseResult.formatLabel}
                {parseResult.summary.sekolahNama ? ` · ${parseResult.summary.sekolahNama}` : ''}
                {parseResult.detectedPeriods.length > 0
                  ? ` · Semester: ${parseResult.detectedPeriods
                      .map((p) => `${p.tahunAjaran} ${p.semester}`)
                      .join(', ')}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setParseResult(null)}
              className="rounded-lg p-1 text-emerald-800 hover:bg-emerald-200/60"
              aria-label="Batalkan preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Summary Stat Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {[
              { label: 'Kelas / Rombel', val: parseResult.summary.kelasCount },
              { label: 'Siswa', val: parseResult.summary.siswaCount },
              { label: 'Mata Pelajaran', val: parseResult.summary.mapelCount },
              { label: 'Tujuan Pemb.', val: parseResult.summary.tpCount },
              { label: 'Entri Nilai', val: parseResult.summary.nilaiCount },
              { label: 'Catatan / Ekskul', val: parseResult.summary.catatanCount + parseResult.summary.ekskulCount },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-emerald-200/80 bg-white px-3 py-2"
              >
                <p className="text-[10.5px] font-medium text-slate-500">{item.label}</p>
                <p className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {item.val}
                </p>
              </div>
            ))}
          </div>

          {/* Warnings */}
          {parseResult.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 space-y-1">
              {parseResult.warnings.map((w, idx) => (
                <p key={idx} className="text-[11px] text-amber-900">
                  • {w}
                </p>
              ))}
            </div>
          )}

          {/* Detected Tables */}
          {parseResult.tables.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-slate-700">
                  Tabel Terdeteksi ({parseResult.tables.length})
                </p>
                {parseResult.tables.length > visibleTables.length || showAllTables ? (
                  <button
                    type="button"
                    onClick={() => setShowAllTables((v) => !v)}
                    className="text-[11px] font-semibold text-[#0f4494] hover:underline"
                  >
                    {showAllTables ? 'Ringkas' : 'Lihat Semua Tabel'}
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {visibleTables.map((t) => (
                  <span
                    key={t.name}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] ${
                      t.category === 'lainnya'
                        ? 'border-slate-200 bg-slate-100 text-slate-600'
                        : 'border-blue-200 bg-white text-slate-800'
                    }`}
                  >
                    <span className="font-mono font-semibold">{t.name}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono tabular-nums text-slate-600">{t.rowCount}</span>
                    {t.category !== 'lainnya' && (
                      <span className="rounded bg-blue-50 px-1 text-[9.5px] font-bold text-[#0f4494]">
                        {CATEGORY_LABEL[t.category] || t.category}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Restore Mode */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                mode === 'merge'
                  ? 'border-[#0f4494] bg-white ring-1 ring-[#0f4494]/20'
                  : 'border-slate-200 bg-white/70 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name="kemdikdasmen-restore-mode"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
                className="mt-0.5 accent-[#0f4494]"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Gabungkan dengan Data Saat Ini (Disarankan)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Menambahkan data baru dan memperbarui data yang cocok berdasarkan NISN/Rombel/Semester tanpa menghapus semester lain.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                mode === 'replace'
                  ? 'border-red-600 bg-white ring-1 ring-red-600/20'
                  : 'border-slate-200 bg-white/70 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name="kemdikdasmen-restore-mode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
                className="mt-0.5 accent-red-600"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Ganti Semua Data Saat Ini
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Menghapus database lokal sekarang lalu mengisinya murni dari file backup ini. Sebaiknya unduh backup .json dulu.
                </p>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setParseResult(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApplyRestore}
              disabled={restoring}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
                mode === 'replace'
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-[#0f4494] hover:bg-[#0c3779]'
              }`}
            >
              {restoring ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <DatabaseBackup className="h-4 w-4" />
              )}
              {mode === 'replace'
                ? 'Ganti & Pulihkan Sekarang'
                : 'Gabungkan & Pulihkan Sekarang'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
