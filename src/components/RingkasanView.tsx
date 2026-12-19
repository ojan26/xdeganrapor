import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  Heart,
  Info,
  Library,
  Link2,
  Maximize2,
  Pencil,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { QRIS_IMAGE_PATH, QRIS_MERCHANT_NAME, QRIS_NMID } from './DonasiModal';
import type { ActiveTab, ERaporDatabaseSnapshot } from '../types/erapor';
import { calculateClassProgress } from '../utils/gradeHelpers';

interface RingkasanViewProps {
  snapshot: ERaporDatabaseSnapshot;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  onNavigate: (tab: ActiveTab, kelasId?: string) => void;
  onOpenDonasi?: () => void;
}

export function RingkasanView({ snapshot, storageEngine, onNavigate, onOpenDonasi }: RingkasanViewProps) {
  const { sekolah, kelas, siswa, mapel, nilai, dapodikConfig, dapodikLogs } = snapshot;

  const totalSiswa = siswa.length;
  const totalKelas = kelas.length;
  const totalTp = mapel.reduce((acc, m) => acc + m.tpList.length, 0);
  const activeNilai = nilai.filter(
    (n) => n.tahunAjaran === sekolah.tahunAjaran && n.semester === sekolah.semester && n.nilaiAkhir > 0
  );
  const expectedTotal = totalSiswa * mapel.length;
  const progressPct = expectedTotal > 0 ? Math.round((activeNilai.length / expectedTotal) * 100) : 0;

  const locationLine = [sekolah.kecamatan, sekolah.kabupatenKota].filter(Boolean).join(', ');

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-6">
      {/* Hero Greeting Row */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0f4494] text-white shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              Selamat Datang,{' '}
              <span className="text-[#1557c0]">{sekolah.namaSekolah}</span>
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span>{sekolah.kurikulum}</span>
              <span>·</span>
              <span>
                NPSN <strong className="font-mono text-slate-700">{sekolah.npsn || '-'}</strong>
              </span>
              {locationLine && (
                <>
                  <span>·</span>
                  <span>{locationLine}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('sekolah')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500" />
            Ubah Data Sekolah
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wide text-emerald-700 whitespace-nowrap">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {storageEngine} Aktif
          </span>
        </div>
      </div>

      {/* Emerald Highlight Status Banner */}
      <div className="rounded-2xl border border-[#bcebd7] bg-[#effcf6] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b9669] text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <span className="inline-block rounded-md bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-800">
                Semester {sekolah.semester} · {sekolah.tahunAjaran}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {totalSiswa} peserta didik terdata,{' '}
                <span className="text-[#0b9669]">kelengkapan nilai {progressPct}%</span>
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 max-w-2xl">
                Kelola biodata siswa, input nilai akhir serta deskripsi TP (manual atau impor Excel), lengkapi kokurikuler &amp; absensi, lalu cetak cover serta rapor PDF A4 langsung dari PC.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('cetak_cover')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              Cetak Cover
            </button>
            <button
              type="button"
              onClick={() => onNavigate('nilai')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b9669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#087d57] transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Input Nilai Rapor
            </button>
          </div>
        </div>

        {/* Progress Line */}
        <div className="space-y-3 border-t border-[#cdeee0] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Komposisi &amp; Progres Penilaian</span>
            <div className="flex items-center gap-3 font-semibold normal-case tracking-normal text-slate-600">
              <div className="hidden sm:block h-2 w-28 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-[#0b9669] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="tabular-nums">
                {activeNilai.length} / {expectedTotal} Nilai Terisi · {totalKelas} Rombel
              </span>
            </div>
          </div>

          {/* 4 Mini KPI Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('siswa')}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#bde9d5] bg-white p-3.5 text-left hover:shadow-xs transition-shadow"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0b9669] text-white">
                  <Users className="h-5 w-5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] text-slate-500">Peserta Didik</p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {totalSiswa}
                    <span className="ml-1 text-[11px] font-normal text-slate-500">siswa</span>
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                Aktif
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('sekolah')}
              className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-3.5 text-left hover:shadow-xs transition-shadow"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f4494] text-white">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] text-slate-500">Rombongan Belajar</p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {totalKelas}
                    <span className="ml-1 text-[11px] font-normal text-slate-500">kelas</span>
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-bold text-[#0f4494]">
                SD
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('mapel')}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-left hover:shadow-xs transition-shadow"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Library className="h-5 w-5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] text-slate-500">Mata Pelajaran</p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {mapel.length}
                    <span className="ml-1 text-[11px] font-normal text-slate-500">({totalTp} TP)</span>
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-700">
                Kurmer
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('nilai_tersimpan')}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left hover:shadow-xs transition-shadow"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] text-slate-500">Nilai Rapor</p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {progressPct}%
                    <span className="ml-1 text-[11px] font-normal text-slate-500">terisi</span>
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Warm Amber Info Card (Dapodik & Backup) */}
      <div className="rounded-2xl border border-[#f8df9b] bg-[#fffaf0] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
              <Info className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <span className="inline-block rounded-md bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Info Dapodik &amp; Backup PC
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Jembatan WebService Dapodik &amp; Cadangan Database Offline
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Endpoint lokal: <span className="font-mono font-medium text-slate-800">{dapodikConfig.baseUrl}</span>.{' '}
                {dapodikLogs.length > 0
                  ? `Sinkronisasi terakhir pada ${new Date(dapodikLogs[0].timestamp).toLocaleDateString('id-ID')}. `
                  : 'Anda dapat menguji koneksi Dapodik lokal atau mengimpor file Excel/CSV secara offline. '}
                Jangan lupa unduh cadangan <span className="font-mono">.json</span> secara berkala.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('dapodik')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 whitespace-nowrap self-start shrink-0"
          >
            <Link2 className="h-3.5 w-3.5" />
            Koneksi Dapodik
          </button>
        </div>
      </div>

      {/* 2 Quick Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('cetak_cover')}
          className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-blue-300 hover:shadow-xs transition-all"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Cover &amp; Pelengkap Rapor (5 Halaman)</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Cetak Cover Tut Wuri Handayani, Identitas Sekolah, Identitas Peserta Didik (1–17 + Pas Foto 3×4), dan Keterangan Pindah Sekolah.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cetak')}
          className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-blue-300 hover:shadow-xs transition-all"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[#0f4494]">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Cetak Laporan Hasil Belajar PDF</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Ekspor PDF A4 satuan atau massal satu kelas lengkap dengan Nilai Akhir, Capaian Kompetensi, Kokurikuler, Ekskul, dan Absensi.
            </p>
          </div>
        </button>
      </div>

      {/* Progres per Rombongan Belajar */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Progres Penilaian per Rombongan Belajar
            </h2>
            <p className="text-xs text-slate-500">
              Ringkasan kelengkapan nilai dan rata-rata capaian kelas semester {sekolah.semester}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sekolah')}
            className="text-xs font-semibold text-[#0f4494] hover:underline whitespace-nowrap shrink-0"
          >
            Kelola Kelas
          </button>
        </div>

        {kelas.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">Belum ada data rombongan belajar.</p>
            <button
              type="button"
              onClick={() => onNavigate('sekolah')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
            >
              Tambah Rombel
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Rombel / Kelas</th>
                  <th className="px-4 py-3">Fase</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3 text-right">Siswa</th>
                  <th className="px-4 py-3 text-right">Nilai Terisi</th>
                  <th className="px-4 py-3 text-right">Rata-rata</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kelas.map((k) => {
                  const prog = calculateClassProgress(
                    k,
                    siswa,
                    mapel,
                    nilai,
                    sekolah.tahunAjaran,
                    sekolah.semester
                  );
                  return (
                    <tr key={k.id} className="hover:bg-blue-50/35 transition-colors">
                      <td className="px-5 py-3 font-semibold text-slate-900">{k.nama}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        Tingkat {k.tingkat} · Fase {k.fase}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{k.waliKelas}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-800 tabular-nums">
                        {prog.totalSiswa}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className="font-semibold text-[#0b9669]">{prog.percentage}%</span>
                        <span className="ml-1.5 text-xs text-slate-400">
                          ({prog.filledEntries}/{prog.expectedEntries})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {prog.rataRataKelas > 0 ? prog.rataRataKelas.toFixed(1) : '-'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate('nilai', k.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4494] hover:underline whitespace-nowrap"
                          >
                            Nilai <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigate('cetak', k.id)}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap"
                          >
                            Cetak PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Donasi Pengembangan (QRIS) */}
      <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-[#f8fbff] to-[#eef5ff] p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <button
              type="button"
              onClick={onOpenDonasi}
              className="group relative h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xs hover:border-[#0f4494] transition-colors"
              title="Klik untuk memperbesar QRIS"
            >
              <img
                src={QRIS_IMAGE_PATH}
                alt={`QRIS Donasi Pengembangan ${QRIS_MERCHANT_NAME}`}
                className="h-full w-full rounded-lg object-cover object-center"
              />
            </button>
            <div className="min-w-0 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-50 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-rose-700">
                <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                Donasi Pengembangan
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Dukung Pengembangan X-Degan Rapor
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 max-w-xl">
                Dukungan sukarela melalui QRIS <strong className="text-slate-800">{QRIS_MERCHANT_NAME}</strong> (<span className="font-mono">{QRIS_NMID}</span>) membantu pemeliharaan dan pengembangan fitur baru.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenDonasi}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Perbesar QRIS
          </button>
        </div>
      </div>
    </div>
  );
}
