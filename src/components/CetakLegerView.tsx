import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  Table2,
  Users,
} from 'lucide-react';
import {
  buildLegerData,
  exportLegerExcel,
  exportLegerPdf,
  type LegerPaperSize,
  type LegerSortBy,
} from '../services/legerService';
import type {
  CatatanSiswa,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import {
  formatTanggalIndonesia,
  getSekolahAddressLine,
  getSemesterNumber,
} from '../utils/gradeHelpers';
import { TutWuriLogo } from './TutWuriLogo';

interface CetakLegerViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  catatanList: CatatanSiswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
}

export function CetakLegerView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  catatanList,
  selectedKelasId,
  onSelectKelas,
}: CetakLegerViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];

  const [sortBy, setSortBy] = useState<LegerSortBy>('nama');
  const [paperSize, setPaperSize] = useState<LegerPaperSize>('a4');
  const [showNis, setShowNis] = useState(true);
  const [showRank, setShowRank] = useState(true);
  const [showAbsensi, setShowAbsensi] = useState(true);
  const [showKeterangan, setShowKeterangan] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const dataset = useMemo(() => {
    if (!activeKelas) return null;
    return buildLegerData(
      sekolah,
      activeKelas,
      siswaList,
      mapelList,
      nilaiList,
      catatanList,
      sortBy
    );
  }, [sekolah, activeKelas, siswaList, mapelList, nilaiList, catatanList, sortBy]);

  const visibleRows = useMemo(() => {
    if (!dataset) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dataset.rows;
    return dataset.rows.filter(
      (r) =>
        r.siswa.nama.toLowerCase().includes(q) ||
        (r.siswa.nis || '').toLowerCase().includes(q) ||
        (r.siswa.nisn || '').toLowerCase().includes(q)
    );
  }, [dataset, searchQuery]);

  const displayOptions = {
    showNis,
    showRank,
    showAbsensi,
    showKeterangan,
    paperSize,
    sortBy,
  };

  if (!activeKelas || !dataset) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Table2 className="mx-auto h-8 w-8 text-slate-400" />
        <h2 className="mt-3 text-base font-bold text-slate-900">Belum Ada Data Kelas</h2>
        <p className="mt-1 text-xs text-slate-500">
          Tambahkan kelas dan siswa terlebih dahulu melalui menu <strong>Profile</strong> dan <strong>Data Siswa</strong> untuk mencetak leger nilai.
        </p>
      </div>
    );
  }

  const addressLine = getSekolahAddressLine(sekolah);
  const tanggalLabel = `${sekolah.tempatTerbit || sekolah.kabupatenKota || '................'}, ${formatTanggalIndonesia(sekolah.tanggalRapor)}`;
  const summaryColSpan = 2 + (showNis ? 1 : 0) + 1;

  return (
    <div className="space-y-5">
      {/* Control Toolbar (hidden when printing) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">Cetak Leger Nilai</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Rekap nilai seluruh siswa dan mata pelajaran dalam satu lembar landscape siap cetak PDF atau Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={dataset.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Cetak Leger
            </button>
            <button
              type="button"
              onClick={() => exportLegerPdf(sekolah, activeKelas, dataset, displayOptions)}
              disabled={dataset.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Unduh PDF ({paperSize.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={() => exportLegerExcel(sekolah, activeKelas, dataset, displayOptions)}
              disabled={dataset.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel (.xlsx)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Pilih Kelas</span>
            <select
              value={activeKelas.id}
              onChange={(e) => onSelectKelas(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {kelasList.map((k) => {
                const count = siswaList.filter((s) => s.kelasId === k.id).length;
                return (
                  <option key={k.id} value={k.id}>
                    {k.nama} — Fase {k.fase} ({count} siswa)
                  </option>
                );
              })}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Urutkan Baris</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LegerSortBy)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              <option value="nama">Abjad Nama (A–Z)</option>
              <option value="nis">Nomor Induk Siswa (NIS)</option>
              <option value="rank">Peringkat / Nilai Tertinggi</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Ukuran Kertas PDF</span>
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as LegerPaperSize)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              <option value="a4">A4 Landscape (297 × 210 mm)</option>
              <option value="f4">F4 / Folio Landscape (330 × 215 mm)</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-600">Cari Siswa (Pratinjau)</span>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama / NIS / NISN..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
              />
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
          <span className="font-semibold text-slate-500">Tampilkan Kolom:</span>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showNis}
              onChange={(e) => setShowNis(e.target.checked)}
              className="rounded border-slate-300 accent-[#0f4494]"
            />
            <span>NIS / NISN</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showRank}
              onChange={(e) => setShowRank(e.target.checked)}
              className="rounded border-slate-300 accent-[#0f4494]"
            />
            <span>Peringkat</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showAbsensi}
              onChange={(e) => setShowAbsensi(e.target.checked)}
              className="rounded border-slate-300 accent-[#0f4494]"
            />
            <span>Absensi (S / I / A)</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showKeterangan}
              onChange={(e) => setShowKeterangan(e.target.checked)}
              className="rounded border-slate-300 accent-[#0f4494]"
            />
            <span>Keterangan Naik/Lulus</span>
          </label>
        </div>
      </div>

      {/* Compact KPI Summary Strip */}
      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Jumlah Siswa</p>
          <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
            {dataset.rows.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Mata Pelajaran</p>
          <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
            {dataset.sortedMapel.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Rata-rata Kelas</p>
          <p className="mt-0.5 text-lg font-bold text-[#0f4494] tabular-nums">
            {dataset.rataRataKelas !== null ? dataset.rataRataKelas.toFixed(1) : '-'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Rentang Rata-rata</p>
          <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
            {dataset.rataTerendah !== null && dataset.rataTertinggi !== null
              ? `${dataset.rataTerendah.toFixed(1)} – ${dataset.rataTertinggi.toFixed(1)}`
              : '-'}
          </p>
        </div>
      </div>

      {/* Printable Official Leger Sheet */}
      <div className="print-leger-sheet rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs space-y-4">
        {/* School Letterhead */}
        <div className="border-b-2 border-[#0f4494] pb-3">
          <div className="flex items-center justify-center gap-4 text-center">
            <TutWuriLogo src={sekolah.logoDataUrl} className="h-14 w-14 shrink-0" />
            <div className="leading-snug">
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-slate-900 uppercase">
                Leger Nilai Rapor Peserta Didik
              </h2>
              <p className="text-sm font-bold text-[#0f4494] uppercase">
                {sekolah.namaSekolah}
              </p>
              <p className="text-[11px] text-slate-600">
                {addressLine || '-'}
                {sekolah.npsn ? `  |  NPSN: ${sekolah.npsn}` : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-medium text-slate-800">
          <span>
            Kelas / Fase : <strong>{activeKelas.nama} / Fase {activeKelas.fase}</strong>
          </span>
          <span>
            Semester : <strong>{getSemesterNumber(sekolah.semester)} ({sekolah.semester})</strong>
            {' · '}Tahun Ajaran : <strong>{sekolah.tahunAjaran}</strong>
          </span>
          <span>
            Wali Kelas : <strong>{activeKelas.waliKelas || '-'}</strong>
          </span>
        </div>

        {/* Table */}
        {dataset.rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-xs text-slate-500">
            <Users className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            Belum ada siswa terdaftar di kelas <strong>{activeKelas.nama}</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-400 text-[11px] text-slate-900">
              <thead>
                <tr className="bg-[#0f4494] text-white">
                  <th className="border border-slate-400 px-1.5 py-2 text-center w-8">No</th>
                  {showNis && (
                    <th className="border border-slate-400 px-2 py-2 text-center whitespace-nowrap">
                      NIS / NISN
                    </th>
                  )}
                  <th className="border border-slate-400 px-2.5 py-2 text-left min-w-[170px]">
                    Nama Peserta Didik
                  </th>
                  <th className="border border-slate-400 px-1.5 py-2 text-center w-8">L/P</th>
                  {dataset.sortedMapel.map((m) => (
                    <th
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center leading-tight min-w-[44px]"
                      title={`${m.nama} (KKTP ${m.kktp})`}
                    >
                      <div className="font-bold">{m.kode}</div>
                      <div className="text-[9.5px] font-normal text-blue-100">({m.kktp})</div>
                    </th>
                  ))}
                  <th className="border border-slate-400 px-2 py-2 text-center">Jumlah</th>
                  <th className="border border-slate-400 px-2 py-2 text-center leading-tight">
                    Rata-
                    <br />
                    rata
                  </th>
                  {showRank && (
                    <th className="border border-slate-400 px-1.5 py-2 text-center">Rank</th>
                  )}
                  {showAbsensi && (
                    <>
                      <th className="border border-slate-400 px-1.5 py-2 text-center w-7" title="Sakit">
                        S
                      </th>
                      <th className="border border-slate-400 px-1.5 py-2 text-center w-7" title="Izin">
                        I
                      </th>
                      <th
                        className="border border-slate-400 px-1.5 py-2 text-center w-7"
                        title="Tanpa Keterangan (Alpa)"
                      >
                        A
                      </th>
                    </>
                  )}
                  {showKeterangan && (
                    <th className="border border-slate-400 px-2 py-2 text-center whitespace-nowrap">
                      Keterangan
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.siswa.id} className="even:bg-slate-50/70">
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">
                      {row.no}
                    </td>
                    {showNis && (
                      <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[10px] leading-tight whitespace-nowrap">
                        <div>{row.siswa.nis || '-'}</div>
                        <div className="text-slate-500">{row.siswa.nisn || '-'}</div>
                      </td>
                    )}
                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                      {row.siswa.nama}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center">
                      {row.siswa.jenisKelamin}
                    </td>
                    {dataset.sortedMapel.map((m) => {
                      const val = row.grades[m.id];
                      const belowKktp = val !== null && val < m.kktp;
                      return (
                        <td
                          key={m.id}
                          className={`border border-slate-300 px-1.5 py-1.5 text-center tabular-nums ${
                            belowKktp ? 'bg-rose-50/80 font-bold text-rose-700' : ''
                          }`}
                        >
                          {val !== null ? val : '-'}
                        </td>
                      );
                    })}
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold tabular-nums">
                      {row.filledCount > 0 ? row.total : '-'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-bold tabular-nums text-[#0f4494]">
                      {row.filledCount > 0 ? row.rataRata.toFixed(1) : '-'}
                    </td>
                    {showRank && (
                      <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold tabular-nums">
                        {row.peringkat ?? '-'}
                      </td>
                    )}
                    {showAbsensi && (
                      <>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">
                          {row.sakit}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">
                          {row.izin}
                        </td>
                        <td className="border border-slate-300 px-1.5 py-1.5 text-center tabular-nums">
                          {row.tanpaKeterangan}
                        </td>
                      </>
                    )}
                    {showKeterangan && (
                      <td className="border border-slate-300 px-2 py-1.5 text-center text-[10.5px] whitespace-nowrap">
                        {row.statusNaikKelas}
                      </td>
                    )}
                  </tr>
                ))}

                {/* Summary Rows */}
                <tr className="bg-slate-100 font-semibold">
                  <td
                    colSpan={summaryColSpan}
                    className="border border-slate-400 px-2.5 py-1.5 text-right"
                  >
                    Rata-rata Kelas
                  </td>
                  {dataset.sortedMapel.map((m) => (
                    <td
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums"
                    >
                      {dataset.mapelStats[m.id]?.rataRata !== null
                        ? dataset.mapelStats[m.id].rataRata!.toFixed(1)
                        : '-'}
                    </td>
                  ))}
                  <td className="border border-slate-400 px-2 py-1.5 text-center">-</td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums text-[#0f4494]">
                    {dataset.rataRataKelas !== null ? dataset.rataRataKelas.toFixed(1) : '-'}
                  </td>
                  {showRank && (
                    <td className="border border-slate-400 px-1.5 py-1.5 text-center">-</td>
                  )}
                  {showAbsensi && (
                    <>
                      <td className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums">
                        {dataset.totalSakit}
                      </td>
                      <td className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums">
                        {dataset.totalIzin}
                      </td>
                      <td className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums">
                        {dataset.totalAlpa}
                      </td>
                    </>
                  )}
                  {showKeterangan && <td className="border border-slate-400 px-2 py-1.5" />}
                </tr>

                <tr className="bg-slate-100 font-semibold">
                  <td
                    colSpan={summaryColSpan}
                    className="border border-slate-400 px-2.5 py-1.5 text-right"
                  >
                    Nilai Tertinggi
                  </td>
                  {dataset.sortedMapel.map((m) => (
                    <td
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums"
                    >
                      {dataset.mapelStats[m.id]?.tertinggi ?? '-'}
                    </td>
                  ))}
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {dataset.totalTertinggi ?? '-'}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {dataset.rataTertinggi !== null ? dataset.rataTertinggi.toFixed(1) : '-'}
                  </td>
                  {showRank && (
                    <td className="border border-slate-400 px-1.5 py-1.5 text-center">-</td>
                  )}
                  {showAbsensi && (
                    <td colSpan={3} className="border border-slate-400 px-1.5 py-1.5 text-center">
                      -
                    </td>
                  )}
                  {showKeterangan && <td className="border border-slate-400 px-2 py-1.5" />}
                </tr>

                <tr className="bg-slate-100 font-semibold">
                  <td
                    colSpan={summaryColSpan}
                    className="border border-slate-400 px-2.5 py-1.5 text-right"
                  >
                    Nilai Terendah
                  </td>
                  {dataset.sortedMapel.map((m) => (
                    <td
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums"
                    >
                      {dataset.mapelStats[m.id]?.terendah ?? '-'}
                    </td>
                  ))}
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {dataset.totalTerendah ?? '-'}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {dataset.rataTerendah !== null ? dataset.rataTerendah.toFixed(1) : '-'}
                  </td>
                  {showRank && (
                    <td className="border border-slate-400 px-1.5 py-1.5 text-center">-</td>
                  )}
                  {showAbsensi && (
                    <td colSpan={3} className="border border-slate-400 px-1.5 py-1.5 text-center">
                      -
                    </td>
                  )}
                  {showKeterangan && <td className="border border-slate-400 px-2 py-1.5" />}
                </tr>

                <tr className="bg-slate-100 font-semibold">
                  <td
                    colSpan={summaryColSpan}
                    className="border border-slate-400 px-2.5 py-1.5 text-right"
                  >
                    Tuntas (≥ KKTP)
                  </td>
                  {dataset.sortedMapel.map((m) => {
                    const stat = dataset.mapelStats[m.id];
                    return (
                      <td
                        key={m.id}
                        className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums"
                      >
                        {stat && stat.filledCount > 0 ? stat.tuntasCount : '-'}
                      </td>
                    );
                  })}
                  <td className="border border-slate-400 px-2 py-1.5 text-center">-</td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center">-</td>
                  {showRank && (
                    <td className="border border-slate-400 px-1.5 py-1.5 text-center">-</td>
                  )}
                  {showAbsensi && (
                    <td colSpan={3} className="border border-slate-400 px-1.5 py-1.5 text-center">
                      -
                    </td>
                  )}
                  {showKeterangan && <td className="border border-slate-400 px-2 py-1.5" />}
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Mapel Legend */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[10.5px] leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-700">Keterangan Kode Mapel: </span>
          {dataset.sortedMapel
            .map((m) => `${m.kode} = ${m.nama} (KKTP ${m.kktp})`)
            .join(' • ')}
          <span className="ml-2 text-rose-700 font-medium">
            (Nilai merah = di bawah KKTP)
          </span>
        </div>

        {/* Official Two-Column Signatures */}
        <div className="grid grid-cols-2 gap-8 pt-4 text-[12px] text-slate-900">
          <div className="pl-4 sm:pl-12">
            <p>Mengetahui,</p>
            <p>Kepala Sekolah,</p>
            <div className="h-16" />
            <p className="font-bold underline">{sekolah.kepalaSekolah || '........................'}</p>
            <p className="text-[11px] tabular-nums">NIP. {sekolah.nipKepalaSekolah || '-'}</p>
          </div>

          <div className="pl-4 sm:pl-20">
            <p>{tanggalLabel}</p>
            <p>Wali Kelas {activeKelas.nama},</p>
            <div className="h-16" />
            <p className="font-bold underline">{activeKelas.waliKelas || '........................'}</p>
            <p className="text-[11px] tabular-nums">NIP. {activeKelas.nipWaliKelas || '-'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
