import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileStack,
  Printer,
  Stamp,
} from 'lucide-react';
import {
  exportBatchClassRaporPdf,
  exportSingleRaporPdf,
  type RaporRenderData,
} from '../services/pdfService';
import type {
  CatatanSiswa,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { formatTanggalIndonesia, getSemesterNumber } from '../utils/gradeHelpers';

interface CetakRaporViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  catatanList: CatatanSiswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveSekolah?: (next: SekolahInfo) => void;
}

function IdentityHeader({
  sekolah,
  kelas,
  siswa,
}: {
  sekolah: SekolahInfo;
  kelas: Kelas;
  siswa: Siswa;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-1 text-[12px] leading-snug text-black sm:grid-cols-[1.55fr_1fr]">
      <div className="space-y-0.5">
        <div className="grid grid-cols-[98px_10px_1fr]">
          <span>Nama Murid</span>
          <span>:</span>
          <span>{siswa.nama.toUpperCase()}</span>
        </div>
        <div className="grid grid-cols-[98px_10px_1fr]">
          <span>NIS/NISN</span>
          <span>:</span>
          <span className="tabular-nums">
            {siswa.nis} / {siswa.nisn}
          </span>
        </div>
        <div className="grid grid-cols-[98px_10px_1fr]">
          <span>Sekolah</span>
          <span>:</span>
          <span>{sekolah.namaSekolah.toUpperCase()}</span>
        </div>
        <div className="grid grid-cols-[98px_10px_1fr]">
          <span>Alamat</span>
          <span>:</span>
          <span>{sekolah.alamat || '-'}</span>
        </div>
      </div>

      <div className="space-y-0.5">
        <div className="grid grid-cols-[90px_10px_1fr]">
          <span>Kelas</span>
          <span>:</span>
          <span>{kelas.nama}</span>
        </div>
        <div className="grid grid-cols-[90px_10px_1fr]">
          <span>Fase</span>
          <span>:</span>
          <span>{kelas.fase}</span>
        </div>
        <div className="grid grid-cols-[90px_10px_1fr]">
          <span>Semester</span>
          <span>:</span>
          <span className="tabular-nums">{getSemesterNumber(sekolah.semester)}</span>
        </div>
        <div className="grid grid-cols-[90px_10px_1fr]">
          <span>Tahun Ajaran</span>
          <span>:</span>
          <span className="tabular-nums">{sekolah.tahunAjaran}</span>
        </div>
      </div>
    </div>
  );
}

function SheetFooter({
  kelas,
  siswa,
  pageNumber,
}: {
  kelas: Kelas;
  siswa: Siswa;
  pageNumber: number;
}) {
  return (
    <div className="mt-auto pt-3 border-t border-black flex items-center justify-between text-[10.5px] text-black">
      <span className="italic">
        {kelas.nama} &nbsp;|&nbsp; {siswa.nama.toUpperCase()} &nbsp;|&nbsp; {siswa.nis || '-'}
      </span>
      <span className="tabular-nums">Halaman &nbsp;:&nbsp; {pageNumber}</span>
    </div>
  );
}

export function CetakRaporView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  catatanList,
  selectedKelasId,
  onSelectKelas,
  onSaveSekolah,
}: CetakRaporViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const studentsInClass = useMemo(
    () => (activeKelas ? siswaList.filter((s) => s.kelasId === activeKelas.id) : []),
    [activeKelas, siswaList]
  );

  const [selectedSiswaId, setSelectedSiswaId] = useState<string>('');
  const [checklistOpen, setChecklistOpen] = useState(true);
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'ready' | 'incomplete'>('all');
  const [localShowDigitalSig, setLocalShowDigitalSig] = useState<boolean>(
    sekolah.tampilkanTtdDigital !== false
  );

  const showDigitalSig = onSaveSekolah
    ? sekolah.tampilkanTtdDigital !== false
    : localShowDigitalSig;

  const activeSiswa =
    studentsInClass.find((s) => s.id === selectedSiswaId) ?? studentsInClass[0];

  const sortedMapel = useMemo(
    () => [...mapelList].sort((a, b) => a.urutan - b.urutan),
    [mapelList]
  );

  const readinessItems = useMemo(() => {
    const mapelIds = new Set(sortedMapel.map((m) => m.id));
    return studentsInClass.map((s) => {
      const sNilai = nilaiList.filter(
        (n) =>
          n.siswaId === s.id &&
          n.tahunAjaran === sekolah.tahunAjaran &&
          n.semester === sekolah.semester &&
          mapelIds.has(n.mapelId)
      );
      const filledNilai = sNilai.filter((n) => n.nilaiAkhir > 0).length;
      const nilaiLengkap = sortedMapel.length > 0 && filledNilai >= sortedMapel.length;
      const filledDeskripsi = sNilai.filter(
        (n) => Boolean(n.deskripsiTercapai?.trim() || n.deskripsiPerluBimbingan?.trim())
      ).length;
      const deskripsiLengkap = sortedMapel.length > 0 && filledDeskripsi >= sortedMapel.length;

      const cat = catatanList.find(
        (c) =>
          c.siswaId === s.id &&
          c.tahunAjaran === sekolah.tahunAjaran &&
          c.semester === sekolah.semester
      );
      const kokurikulerAda = Boolean(cat?.kokurikuler?.trim());
      const absensiCatatanAda = Boolean(cat && cat.catatanWaliKelas?.trim().length > 0);
      const ready = nilaiLengkap && deskripsiLengkap && kokurikulerAda && absensiCatatanAda;

      return {
        siswa: s,
        filledNilai,
        totalMapel: sortedMapel.length,
        nilaiLengkap,
        filledDeskripsi,
        deskripsiLengkap,
        kokurikulerAda,
        absensiCatatanAda,
        ready,
      };
    });
  }, [studentsInClass, sortedMapel, nilaiList, catatanList, sekolah.tahunAjaran, sekolah.semester]);

  const readyCount = readinessItems.filter((item) => item.ready).length;
  const incompleteCount = readinessItems.length - readyCount;
  const visibleReadiness = readinessItems.filter((item) => {
    if (readinessFilter === 'ready') return item.ready;
    if (readinessFilter === 'incomplete') return !item.ready;
    return true;
  });

  const hasAnyDigitalSigAsset = Boolean(
    sekolah.ttdKepalaSekolahDataUrl ||
      sekolah.stempelSekolahDataUrl ||
      activeKelas?.ttdWaliKelasDataUrl
  );

  const effectiveSekolah = useMemo(
    () => ({ ...sekolah, tampilkanTtdDigital: showDigitalSig }),
    [sekolah, showDigitalSig]
  );

  const handleToggleDigitalSig = (checked: boolean) => {
    setLocalShowDigitalSig(checked);
    if (onSaveSekolah) {
      onSaveSekolah({ ...sekolah, tampilkanTtdDigital: checked });
    }
  };

  const buildRenderData = (siswa: Siswa): RaporRenderData | null => {
    if (!activeKelas) return null;
    const studentNilai = nilaiList.filter(
      (n) =>
        n.siswaId === siswa.id &&
        n.tahunAjaran === sekolah.tahunAjaran &&
        n.semester === sekolah.semester
    );
    const studentCatatan = catatanList.find(
      (c) =>
        c.siswaId === siswa.id &&
        c.tahunAjaran === sekolah.tahunAjaran &&
        c.semester === sekolah.semester
    );
    return {
      sekolah: effectiveSekolah,
      kelas: activeKelas,
      siswa,
      mapelList: sortedMapel,
      nilaiList: studentNilai,
      catatan: studentCatatan,
    };
  };

  const activeData = activeSiswa ? buildRenderData(activeSiswa) : null;

  const handleDownloadSinglePdf = () => {
    if (!activeData) return;
    exportSingleRaporPdf(activeData);
  };

  const handleDownloadBatchPdf = () => {
    if (!activeKelas || studentsInClass.length === 0) return;
    const items = studentsInClass
      .map((s) => buildRenderData(s))
      .filter((x): x is RaporRenderData => x !== null);
    exportBatchClassRaporPdf(items, activeKelas.nama, effectiveSekolah);
  };

  const handleDirectPrint = () => {
    window.print();
  };

  if (!activeKelas || !activeSiswa || !activeData) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Pilih kelas yang memiliki peserta didik untuk melihat pratinjau dan mencetak PDF rapor.
      </div>
    );
  }

  const { nilaiList: studentNilai, catatan } = activeData;
  const kokurikulerText =
    catatan?.kokurikuler?.trim() ||
    'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan melalui kegiatan kokurikuler sekolah.';

  const showKeputusan =
    sekolah.semester === 'Genap' || (catatan && catatan.statusNaikKelas !== 'Proses Semester');

  return (
    <div className="space-y-6">
      {/* Control Bar (hidden on print) */}
      <div className="no-print flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cetak & Ekspor PDF Rapor SD</h1>
          <p className="mt-1 text-sm text-slate-600">
            Format 2 halaman A4 sesuai contoh Laporan Hasil Belajar (dilengkapi Kokurikuler, Ekstrakurikuler, Ketidakhadiran, Catatan Wali Kelas, Tanggapan Orang Tua, dan 3 tanda tangan sejajar).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadSinglePdf}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh PDF Siswa Ini
          </button>
          <button
            type="button"
            onClick={handleDownloadBatchPdf}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileStack className="h-4 w-4" />
            Unduh PDF 1 Kelas ({studentsInClass.length})
          </button>
          <button
            type="button"
            onClick={handleDirectPrint}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Langsung (A4)
          </button>
        </div>
      </div>

      {/* Selector Bar & Digital Signature Toggle (hidden on print) */}
      <div className="no-print space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Pilih Rombel / Kelas
            </label>
            <select
              value={activeKelas.id}
              onChange={(e) => {
                onSelectKelas(e.target.value);
                setSelectedSiswaId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Pilih Peserta Didik
            </label>
            <select
              value={activeSiswa.id}
              onChange={(e) => setSelectedSiswaId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {studentsInClass.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx + 1}. {s.nama} ({s.nisn})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Digital Signature Quick Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showDigitalSig}
              onChange={(e) => handleToggleDigitalSig(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#0f4494]"
            />
            <Stamp className="h-3.5 w-3.5 text-[#0f4494]" />
            Tampilkan Tanda Tangan &amp; Stempel Digital pada rapor
          </label>
          <span className="text-[11px] text-slate-500">
            {hasAnyDigitalSigAsset
              ? showDigitalSig
                ? 'Aktif — gambar TTD/stempel otomatis dicetak.'
                : 'Disembunyikan — siap untuk tanda tangan basah.'
              : 'Belum ada gambar TTD/stempel. Unggah di menu Profile & Data Rombel.'}
          </span>
        </div>

        {/* Collapsible Checklist Kesiapan Cetak Rapor */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setChecklistOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              {incompleteCount === 0 ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
              )}
              <span className="text-xs font-bold text-slate-900">
                Checklist Kesiapan Cetak Rapor — {activeKelas.nama}
              </span>
              <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
                Siap Cetak: {readyCount}/{readinessItems.length}
              </span>
              {incompleteCount > 0 && (
                <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                  Perlu Dilengkapi: {incompleteCount}
                </span>
              )}
            </div>
            {checklistOpen ? (
              <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
            )}
          </button>

          {checklistOpen && (
            <div className="border-t border-slate-200 px-4 py-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReadinessFilter('all')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      readinessFilter === 'all'
                        ? 'bg-[#0f4494] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Semua ({readinessItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadinessFilter('ready')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      readinessFilter === 'ready'
                        ? 'bg-emerald-700 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Siap Cetak ({readyCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadinessFilter('incomplete')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      readinessFilter === 'incomplete'
                        ? 'bg-amber-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Perlu Dilengkapi ({incompleteCount})
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Klik nama siswa untuk membuka pratinjau rapornya.
                </p>
              </div>

              <div className="max-h-60 overflow-y-auto overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-[11.5px]">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-2.5 py-2 text-center whitespace-nowrap">Nilai Mapel</th>
                      <th className="px-2.5 py-2 text-center whitespace-nowrap">Deskripsi TP</th>
                      <th className="px-2.5 py-2 text-center whitespace-nowrap">Kokurikuler</th>
                      <th className="px-2.5 py-2 text-center whitespace-nowrap">Absensi &amp; Catatan</th>
                      <th className="px-3 py-2 text-center whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleReadiness.map((item) => {
                      const isCurrent = item.siswa.id === activeSiswa.id;
                      return (
                        <tr
                          key={item.siswa.id}
                          onClick={() => setSelectedSiswaId(item.siswa.id)}
                          className={`cursor-pointer transition-colors ${
                            isCurrent ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {item.siswa.nama}
                          </td>
                          <td className="px-2.5 py-2 text-center tabular-nums">
                            <span
                              className={
                                item.nilaiLengkap
                                  ? 'font-semibold text-emerald-700'
                                  : 'font-semibold text-amber-700'
                              }
                            >
                              {item.filledNilai}/{item.totalMapel}
                            </span>
                          </td>
                          <td className="px-2.5 py-2 text-center tabular-nums">
                            <span
                              className={
                                item.deskripsiLengkap
                                  ? 'font-semibold text-emerald-700'
                                  : 'font-semibold text-amber-700'
                              }
                            >
                              {item.filledDeskripsi}/{item.totalMapel}
                            </span>
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            {item.kokurikulerAda ? (
                              <span className="font-semibold text-emerald-700">Lengkap</span>
                            ) : (
                              <span className="text-amber-700">Kosong</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            {item.absensiCatatanAda ? (
                              <span className="font-semibold text-emerald-700">Lengkap</span>
                            ) : (
                              <span className="text-amber-700">Kosong</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {item.ready ? (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="h-3 w-3" />
                                Siap Cetak
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 border border-amber-200">
                                <AlertCircle className="h-3 w-3" />
                                Belum Lengkap
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {visibleReadiness.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-5 text-center text-slate-500">
                          Tidak ada siswa dalam filter ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dua Halaman A4 Preview */}
      <div className="space-y-6">
        {/* ================= HALAMAN 1 ================= */}
        <div className="print-sheet print-page-break mx-auto flex min-h-[297mm] max-w-[210mm] flex-col border border-slate-300 bg-white px-10 py-10 text-black shadow-xs sm:px-14 sm:py-12">
          <IdentityHeader sekolah={sekolah} kelas={activeKelas} siswa={activeSiswa} />

          <h2 className="mt-5 mb-3 text-center text-[15px] font-bold tracking-wide uppercase">
            Laporan Hasil Belajar
          </h2>

          {/* Tabel Nilai Mata Pelajaran */}
          <table className="w-full border-collapse border border-black text-[11px] leading-snug">
            <thead>
              <tr className="bg-[#e2e2e2]">
                <th className="w-9 border border-black px-2 py-2 text-center font-bold">No</th>
                <th className="w-40 border border-black px-2.5 py-2 text-center font-bold">
                  Mata Pelajaran
                </th>
                <th className="w-20 border border-black px-2 py-2 text-center font-bold">
                  Nilai Akhir
                </th>
                <th className="border border-black px-2.5 py-2 text-center font-bold">
                  Capaian Kompetensi
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedMapel.map((mpl, idx) => {
                const entry = studentNilai.find((n) => n.mapelId === mpl.id);
                const capaian = [
                  entry?.deskripsiTercapai?.trim(),
                  entry?.deskripsiPerluBimbingan?.trim(),
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <tr key={mpl.id}>
                    <td className="border border-black px-2 py-2 text-center align-middle tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black px-2.5 py-2 align-middle">{mpl.nama}</td>
                    <td className="border border-black px-2 py-2 text-center align-middle tabular-nums">
                      {entry && entry.nilaiAkhir > 0 ? entry.nilaiAkhir : '-'}
                    </td>
                    <td className="border border-black px-2.5 py-2 align-middle">
                      {capaian || '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Kotak Kokurikuler */}
          <div className="mt-4 border border-black text-[11px] leading-snug">
            <div className="border-b border-black bg-[#e2e2e2] px-3 py-1.5 text-center font-bold">
              Kokurikuler
            </div>
            <div className="px-3 py-3">{kokurikulerText}</div>
          </div>

          {/* Tabel Ekstrakurikuler (3 kolom) */}
          <table className="mt-4 w-full border-collapse border border-black text-[11px] leading-snug">
            <thead>
              <tr className="bg-[#e2e2e2]">
                <th className="w-9 border border-black px-2 py-1.5 text-center font-bold">No</th>
                <th className="w-44 border border-black px-2.5 py-1.5 text-center font-bold">
                  Ekstrakurikuler
                </th>
                <th className="border border-black px-2.5 py-1.5 text-center font-bold">
                  Keterangan
                </th>
              </tr>
            </thead>
            <tbody>
              {catatan && catatan.ekskul.length > 0 ? (
                catatan.ekskul.map((ek, idx) => (
                  <tr key={ek.id}>
                    <td className="border border-black px-2 py-2 text-center align-middle tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-black px-2.5 py-2 align-middle">{ek.nama}</td>
                    <td className="border border-black px-2.5 py-2 align-middle">
                      {ek.keterangan || '-'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="border border-black px-2 py-2 text-center">1</td>
                  <td className="border border-black px-2.5 py-2">-</td>
                  <td className="border border-black px-2.5 py-2">
                    Belum ada data kegiatan ekstrakurikuler pada semester ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Ketidakhadiran & Catatan Wali Kelas berdampingan */}
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-[200px_1fr] items-stretch text-[11px] leading-snug">
            <table className="w-full border-collapse border border-black">
              <thead>
                <tr className="bg-[#e2e2e2]">
                  <th colSpan={2} className="border border-black px-2.5 py-1.5 text-center font-bold">
                    Ketidakhadiran
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-black px-2.5 py-1.5">Sakit</td>
                  <td className="border border-black px-2.5 py-1.5 tabular-nums whitespace-nowrap">
                    : &nbsp;{catatan?.sakit ?? 0} hari
                  </td>
                </tr>
                <tr>
                  <td className="border border-black px-2.5 py-1.5">Izin</td>
                  <td className="border border-black px-2.5 py-1.5 tabular-nums whitespace-nowrap">
                    : &nbsp;{catatan?.izin ?? 0} hari
                  </td>
                </tr>
                <tr>
                  <td className="border border-black px-2.5 py-1.5">Tanpa Keterangan</td>
                  <td className="border border-black px-2.5 py-1.5 tabular-nums whitespace-nowrap">
                    : &nbsp;{catatan?.tanpaKeterangan ?? 0} hari
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="flex flex-col border border-black">
              <div className="border-b border-black bg-[#e2e2e2] px-3 py-1.5 text-center font-bold">
                Catatan Wali Kelas
              </div>
              <div className="flex flex-1 items-center px-3 py-2.5">
                {catatan?.catatanWaliKelas?.trim() ||
                  'Dorong semangat belajarmu ke tingkat yang lebih tinggi agar prestasi gemilang bisa kamu raih di masa depan.'}
              </div>
            </div>
          </div>

          <div className="pt-8 mt-auto">
            <SheetFooter kelas={activeKelas} siswa={activeSiswa} pageNumber={1} />
          </div>
        </div>

        {/* ================= HALAMAN 2 ================= */}
        <div className="print-sheet mx-auto flex min-h-[297mm] max-w-[210mm] flex-col border border-slate-300 bg-white px-10 py-10 text-black shadow-xs sm:px-14 sm:py-12">
          <IdentityHeader sekolah={sekolah} kelas={activeKelas} siswa={activeSiswa} />

          {/* Tanggapan Orang Tua/Wali Murid */}
          <div className="mt-4 border border-black text-[11px] leading-snug">
            <div className="border-b border-black bg-[#e2e2e2] px-3 py-1.5 text-center font-bold">
              Tanggapan Orang Tua/Wali Murid
            </div>
            <div className="min-h-[90px] px-3 py-2.5 whitespace-pre-line">
              {catatan?.tanggapanOrangTua?.trim() || ''}
            </div>
          </div>

          {/* Keputusan Kenaikan Kelas (jika semester genap / status diisi) */}
          {showKeputusan && (
            <div className="mt-4 border border-black text-[11px] leading-snug">
              <div className="border-b border-black bg-[#e2e2e2] px-3 py-1.5 text-center font-bold">
                Keputusan
              </div>
              <div className="px-3 py-2.5 font-semibold">
                {catatan?.statusNaikKelas === 'Lulus'
                  ? 'Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan LULUS.'
                  : catatan?.statusNaikKelas === 'Tinggal Kelas'
                  ? 'Berdasarkan hasil evaluasi pembelajaran, peserta didik belum dapat naik kelas.'
                  : `Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan NAIK KE KELAS ${Math.min(
                      6,
                      activeKelas.tingkat + 1
                    )}.`}
              </div>
            </div>
          )}

          {/* 3-Column Signature Block */}
          <div className="mt-8 grid grid-cols-3 gap-4 text-[11.5px] leading-snug">
            <div className="pt-4 text-left">
              <p>Orang Tua Murid</p>
              <div className="h-16" />
              <p className="tracking-wider">.................................</p>
            </div>

            <div className="pt-4 text-center">
              <p>Kepala Sekolah</p>
              <div className="relative h-16 flex items-center justify-center">
                {showDigitalSig && sekolah.stempelSekolahDataUrl && (
                  <img
                    src={sekolah.stempelSekolahDataUrl}
                    alt="Stempel Sekolah"
                    className="pointer-events-none absolute -left-2 top-0 h-20 w-20 object-contain opacity-90"
                  />
                )}
                {showDigitalSig && sekolah.ttdKepalaSekolahDataUrl && (
                  <img
                    src={sekolah.ttdKepalaSekolahDataUrl}
                    alt="TTD Kepala Sekolah"
                    className="relative z-10 h-14 max-w-[140px] object-contain"
                  />
                )}
              </div>
              <p className="font-bold underline">
                {sekolah.kepalaSekolah || '........................'}
              </p>
              <p className="tabular-nums">NIP. &nbsp;{sekolah.nipKepalaSekolah || '-'}</p>
            </div>

            <div className="text-center">
              <p>
                {sekolah.tempatTerbit || sekolah.kabupatenKota},{' '}
                {formatTanggalIndonesia(sekolah.tanggalRapor)}
              </p>
              <p>Wali Kelas</p>
              <div className="h-16 flex items-center justify-center">
                {showDigitalSig && activeKelas.ttdWaliKelasDataUrl && (
                  <img
                    src={activeKelas.ttdWaliKelasDataUrl}
                    alt="TTD Wali Kelas"
                    className="h-14 max-w-[140px] object-contain"
                  />
                )}
              </div>
              <p className="font-bold underline">
                {activeKelas.waliKelas || '........................'}
              </p>
              <p className="tabular-nums">NIP. &nbsp;{activeKelas.nipWaliKelas || '-'}</p>
            </div>
          </div>

          <div className="pt-8 mt-auto">
            <SheetFooter kelas={activeKelas} siswa={activeSiswa} pageNumber={2} />
          </div>
        </div>
      </div>
    </div>
  );
}
