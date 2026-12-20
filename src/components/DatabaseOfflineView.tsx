import { useRef, useState } from 'react';
import { Download, HardDrive, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  downloadDatabaseBackupFile,
  estimateStorageBytes,
  validateImportedSnapshot,
} from '../db/localDb';
import type { ERaporDatabaseSnapshot } from '../types/erapor';
import { DesktopUpdateCheckButton } from './DesktopUpdateWidget';
import { KemdikdasmenRestoreCard } from './KemdikdasmenRestoreCard';

interface DatabaseOfflineViewProps {
  snapshot: ERaporDatabaseSnapshot;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  lastSavedAt: string | null;
  onRestoreSnapshot: (next: ERaporDatabaseSnapshot) => Promise<void>;
  onResetSample: () => Promise<void>;
  onClearEmpty: () => Promise<void>;
  onBackupDownloaded?: () => void;
}

export function DatabaseOfflineView({
  snapshot,
  storageEngine,
  lastSavedAt,
  onRestoreSnapshot,
  onResetSample,
  onClearEmpty,
  onBackupDownloaded,
}: DatabaseOfflineViewProps) {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmMode, setConfirmMode] = useState<'sample' | 'empty' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const bytes = estimateStorageBytes(snapshot);
  const sizeKb = (bytes / 1024).toFixed(1);

  const handleBackupDownload = () => {
    downloadDatabaseBackupFile(snapshot);
    onBackupDownloaded?.();
    setNotice({
      ok: true,
      text: 'File cadangan database (.json) berhasil diunduh ke folder Downloads di PC Anda.',
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateImportedSnapshot(parsed);
      await onRestoreSnapshot(validated);
      setNotice({
        ok: true,
        text: `Database berhasil dipulihkan dari file "${file.name}" (${validated.siswa.length} siswa, ${validated.nilai.length} entri nilai).`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal memulihkan file backup.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmReset = async () => {
    if (confirmMode === 'sample') {
      await onResetSample();
      setNotice({ ok: true, text: 'Database dikembalikan ke data contoh UPTD SDN Pasongsongan 1.' });
    } else if (confirmMode === 'empty') {
      await onClearEmpty();
      setNotice({ ok: true, text: 'Database dikosongkan dan siap diisi data sekolah baru.' });
    }
    setConfirmMode(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Database Offline di PC</h1>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh data sekolah, peserta didik, nilai, dan log sinkronisasi disimpan lokal di PC Anda menggunakan {storageEngine} tanpa bergantung pada server cloud.
          </p>
        </div>
        <DesktopUpdateCheckButton />
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
            notice.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-medium underline ml-4"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Status Penyimpanan PC */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Mesin Penyimpanan</span>
            <HardDrive className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-lg font-semibold text-slate-900">{storageEngine} Lokal</p>
          <p className="mt-1 text-xs text-emerald-700 font-medium">Siap Bekerja Offline</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Ukuran Data Saat Ini</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {sizeKb} KB
          </p>
          <p className="mt-1 text-xs text-slate-500">Tersimpan permanen di browser PC</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Total Entitas Tersimpan</p>
          <p className="mt-2 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {snapshot.siswa.length} Siswa · {snapshot.nilai.length} Nilai
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {snapshot.kelas.length} Kelas · {snapshot.mapel.length} Mapel
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Pembaruan Terakhir</p>
          <p className="mt-2 font-mono text-sm font-semibold text-slate-900">
            {lastSavedAt
              ? new Date(lastSavedAt).toLocaleTimeString('id-ID')
              : new Date(snapshot.exportedAt).toLocaleTimeString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Auto-save setiap perubahan</p>
        </div>
      </div>

      {/* Restore Backup e-Rapor Kemendikdasmen */}
      <KemdikdasmenRestoreCard
        snapshot={snapshot}
        onRestoreSnapshot={onRestoreSnapshot}
        onNotice={setNotice}
      />

      {/* Backup & Restore ke Disk PC */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Cadangkan & Pulihkan File PC (.json)
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Unduh salinan lengkap database sebagai file <span className="font-mono">.json</span> ke hard disk/flashdisk PC Anda untuk arsip semester atau dipindahkan ke komputer wali kelas lain.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleBackupDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-900"
            >
              <Download className="h-4 w-4" />
              Ekspor Backup Database (.json)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Pulihkan dari File (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Reset / Inisialisasi Database */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Inisialisasi & Pembersihan Database
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Gunakan opsi ini untuk memulai dari database kosong (siap diisi data sekolah Anda sendiri atau tarik dari Dapodik) atau memuat ulang data contoh SD.
          </p>

          {confirmMode ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3">
              <p className="text-xs font-medium text-amber-900">
                {confirmMode === 'empty'
                  ? 'Seluruh data kelas, siswa, dan nilai saat ini akan dihapus agar Anda dapat memulai database kosong. Lanjutkan?'
                  : 'Data saat ini akan diganti dengan data contoh SD lengkap (Kelas 1–6, 18 siswa, mapel per fase, dan bank TP Kurikulum Merdeka). Lanjutkan?'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                >
                  Ya, Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmMode('empty')}
                className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Kosongkan Data (Mulai Baru)
              </button>
              <button
                type="button"
                onClick={() => setConfirmMode('sample')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Muat Data Contoh SD
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
