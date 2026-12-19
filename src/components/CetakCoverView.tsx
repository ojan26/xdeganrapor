import { useMemo, useRef, useState } from 'react';
import { Download, FileStack, ImageUp, Printer, RotateCcw } from 'lucide-react';
import {
  exportBatchCoverPdf,
  exportSingleCoverPdf,
  type CoverPageSelection,
  type CoverStudentData,
} from '../services/coverPdfService';
import type { Kelas, SekolahInfo, Siswa } from '../types/erapor';
import { formatTanggalIndonesia } from '../utils/gradeHelpers';
import { StudentPhotoPlaceholder, TutWuriLogo } from './TutWuriLogo';

interface CetakCoverViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveSekolah: (next: SekolahInfo) => void;
}

function formatPrefixed(prefix: string, val: string): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith(prefix.toLowerCase())) return trimmed;
  return `${prefix} ${trimmed}`;
}

export function CetakCoverView({
  sekolah,
  kelasList,
  siswaList,
  selectedKelasId,
  onSelectKelas,
  onSaveSekolah,
}: CetakCoverViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const studentsInClass = useMemo(
    () => (activeKelas ? siswaList.filter((s) => s.kelasId === activeKelas.id) : []),
    [activeKelas, siswaList]
  );

  const [selectedSiswaId, setSelectedSiswaId] = useState<string>('');
  const [fillNamaMutasi, setFillNamaMutasi] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [pages, setPages] = useState<CoverPageSelection>({
    cover: true,
    identitasSekolah: true,
    identitasSiswa: true,
    mutasiKeluar: true,
    mutasiMasuk: true,
  });

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const activeSiswa =
    studentsInClass.find((s) => s.id === selectedSiswaId) ?? studentsInClass[0];

  const selectedKeys = (Object.keys(pages) as Array<keyof CoverPageSelection>).filter(
    (k) => pages[k]
  );
  const lastSelectedKey = selectedKeys[selectedKeys.length - 1];

  const togglePage = (key: keyof CoverPageSelection) => {
    setPages((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSaveSekolah({ ...sekolah, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetLogo = () => {
    onSaveSekolah({ ...sekolah, logoDataUrl: undefined });
  };

  const handleDownloadSingle = async () => {
    if (!activeKelas || !activeSiswa || selectedKeys.length === 0) return;
    setExporting(true);
    try {
      await exportSingleCoverPdf(
        { sekolah, kelas: activeKelas, siswa: activeSiswa },
        pages,
        { fillNamaMutasi }
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBatch = async () => {
    if (!activeKelas || studentsInClass.length === 0 || selectedKeys.length === 0) return;
    setExporting(true);
    try {
      const items: CoverStudentData[] = studentsInClass.map((s) => ({
        sekolah,
        kelas: activeKelas,
        siswa: s,
      }));
      await exportBatchCoverPdf(items, activeKelas.nama, pages, { fillNamaMutasi });
    } finally {
      setExporting(false);
    }
  };

  if (!activeKelas || !activeSiswa) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Pilih kelas yang memiliki peserta didik untuk mencetak Cover &amp; Pelengkap Rapor.
      </div>
    );
  }

  const ttl = [
    activeSiswa.tempatLahir || '',
    activeSiswa.tanggalLahir ? formatTanggalIndonesia(activeSiswa.tanggalLahir) : '',
  ]
    .filter(Boolean)
    .join(', ');

  const identitasSekolahRows: Array<[string, string]> = [
    ['Nama Sekolah', sekolah.namaSekolah.toUpperCase()],
    ['NPSN', sekolah.npsn || ''],
    ['NIS/NSS/NDS', sekolah.nss || ''],
    ['Alamat Sekolah', sekolah.alamat || ''],
    ['Kelurahan / Desa', sekolah.kelurahan || ''],
    ['Kecamatan', formatPrefixed('Kec.', sekolah.kecamatan)],
    ['Kota/Kabupaten', sekolah.kabupatenKota || ''],
    ['Provinsi', formatPrefixed('Prov.', sekolah.provinsi)],
    ['Website', sekolah.website || 'http://'],
    ['E-mail', sekolah.email || ''],
  ];

  const identitasSiswaRows: Array<{ num: string; label: string; value: string; noColon?: boolean }> = [
    { num: '1.', label: 'Nama Lengkap Peserta Didik', value: activeSiswa.nama.toUpperCase() },
    {
      num: '2.',
      label: 'Nomor Induk/NISN',
      value: `${activeSiswa.nis || '-'} / ${activeSiswa.nisn || '-'}`,
    },
    { num: '3.', label: 'Tempat ,Tanggal Lahir', value: ttl },
    {
      num: '4.',
      label: 'Jenis Kelamin',
      value: activeSiswa.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki',
    },
    { num: '5.', label: 'Agama', value: activeSiswa.agama || '' },
    { num: '6.', label: 'Status dalam Keluarga', value: activeSiswa.statusDalamKeluarga || '' },
    { num: '7.', label: 'Anak ke', value: activeSiswa.anakKe || '' },
    { num: '8.', label: 'Alamat Peserta Didik', value: activeSiswa.alamat || '' },
    { num: '9.', label: 'Nomor Telepon Rumah', value: activeSiswa.nomorTelepon || '' },
    { num: '10.', label: 'Sekolah Asal', value: activeSiswa.sekolahAsal || '' },
    { num: '11.', label: 'Diterima di sekolah ini', value: '' },
    { num: '', label: 'Di kelas', value: activeSiswa.diterimaDiKelas || 'I' },
    {
      num: '',
      label: 'Pada tanggal',
      value: activeSiswa.tanggalDiterima ? formatTanggalIndonesia(activeSiswa.tanggalDiterima) : '',
    },
    { num: '12.', label: 'Nama Orang Tua', value: '', noColon: true },
    { num: '', label: 'a. Ayah', value: (activeSiswa.namaAyah || '').toUpperCase() },
    { num: '', label: 'b. Ibu', value: (activeSiswa.namaIbu || '').toUpperCase() },
    {
      num: '13.',
      label: 'Alamat Orang Tua',
      value: activeSiswa.alamatOrangTua || activeSiswa.alamat || '',
    },
    { num: '', label: 'Nomor Telepon Rumah', value: activeSiswa.teleponOrangTua || '' },
    { num: '14.', label: 'Pekerjaan Orang Tua :', value: '' },
    { num: '', label: 'a. Ayah', value: activeSiswa.pekerjaanAyah || '' },
    { num: '', label: 'b. Ibu', value: activeSiswa.pekerjaanIbu || '' },
    { num: '15.', label: 'Nama Wali Siswa', value: activeSiswa.namaWali || '' },
    { num: '16.', label: 'Alamat Wali Peserta Didik', value: activeSiswa.alamatWali || '' },
    { num: '', label: 'Nomor Telepon Rumah', value: activeSiswa.teleponWali || '' },
    { num: '17.', label: 'Pekerjaan Wali Peserta Didik', value: activeSiswa.pekerjaanWali || '' },
  ];

  const pageClass = (key: keyof CoverPageSelection) =>
    `print-sheet ${
      lastSelectedKey !== key ? 'print-page-break' : ''
    } mx-auto flex min-h-[297mm] max-w-[210mm] flex-col border border-slate-300 bg-white text-black shadow-xs`;

  const tanggalKepalaSekolah = activeSiswa.tanggalDiterima
    ? formatTanggalIndonesia(activeSiswa.tanggalDiterima)
    : formatTanggalIndonesia(sekolah.tanggalRapor);

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="no-print flex flex-col gap-4 border-b border-slate-300/70 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold uppercase tracking-wide text-slate-900">
            Cetak Cover &amp; Pelengkap Rapor SD
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Format 5 halaman A4: Cover Tut Wuri Handayani, Identitas Sekolah, Identitas Peserta Didik (1–17 + Pas Foto 3×4), serta Keterangan Pindah Sekolah (Keluar &amp; Masuk).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting || selectedKeys.length === 0}
            onClick={handleDownloadSingle}
            className="inline-flex items-center gap-2 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Menyiapkan PDF...' : 'Unduh PDF Siswa Ini'}
          </button>
          <button
            type="button"
            disabled={exporting || selectedKeys.length === 0}
            onClick={handleDownloadBatch}
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <FileStack className="h-4 w-4" />
            Unduh PDF 1 Kelas ({studentsInClass.length})
          </button>
          <button
            type="button"
            disabled={selectedKeys.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Langsung (A4)
          </button>
        </div>
      </div>

      {/* Filters & Page Picker Card */}
      <div className="no-print rounded-md border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Rombel / Kelas
            </label>
            <select
              value={activeKelas.id}
              onChange={(e) => {
                onSelectKelas(e.target.value);
                setSelectedSiswaId('');
              }}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Peserta Didik
            </label>
            <select
              value={activeSiswa.id}
              onChange={(e) => setSelectedSiswaId(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {studentsInClass.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx + 1}. {s.nama} ({s.nisn})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Halaman yang dicetak */}
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Pilih Lembar:</span>
            {(
              [
                ['cover', '1. Cover'],
                ['identitasSekolah', '2. Identitas Sekolah'],
                ['identitasSiswa', '3. Identitas Peserta Didik'],
                ['mutasiKeluar', '4. Pindah (Keluar)'],
                ['mutasiMasuk', '5. Pindah (Masuk)'],
              ] as Array<[keyof CoverPageSelection, string]>
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pages[key]}
                  onChange={() => togglePage(key)}
                  className="h-3.5 w-3.5 accent-[#0f4494]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={fillNamaMutasi}
                onChange={(e) => setFillNamaMutasi(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0f4494]"
              />
              <span>Isi nama di lembar Pindah</span>
            </label>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadLogo}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ImageUp className="h-3.5 w-3.5" />
              Ganti Logo Cover
            </button>
            {sekolah.logoDataUrl && (
              <button
                type="button"
                onClick={handleResetLogo}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0f4494] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Logo Bawaan
              </button>
            )}
          </div>
        </div>
      </div>

      {selectedKeys.length === 0 && (
        <div className="rounded-md border border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          Centang minimal satu lembar untuk melihat pratinjau cetak.
        </div>
      )}

      {/* A4 Previews */}
      <div className="space-y-6">
        {/* ================= HALAMAN 1: COVER ================= */}
        {pages.cover && (
          <div className={`${pageClass('cover')} items-center justify-between px-12 py-20 sm:px-16 sm:py-24`}>
            <div className="flex flex-col items-center">
              <TutWuriLogo src={sekolah.logoDataUrl} className="h-44 w-44" />
              <div className="mt-10 text-center font-bold tracking-wide text-[24px] leading-snug">
                <p>SEKOLAH DASAR</p>
                <p>( SD )</p>
              </div>
            </div>

            <div className="w-full max-w-[460px] space-y-8 text-center">
              <div className="space-y-2">
                <p className="text-[16px] font-bold">Nama Peserta Didik</p>
                <div className="border border-black px-4 py-2.5 text-[16px] font-bold uppercase tracking-wide">
                  {activeSiswa.nama}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[16px] font-bold">NISN / NIS</p>
                <div className="border border-black px-4 py-2.5 text-[16px] font-bold tabular-nums">
                  {activeSiswa.nisn || '-'} / {activeSiswa.nis || '-'}
                </div>
              </div>
            </div>

            <div className="text-center font-bold text-[19px] leading-relaxed tracking-wide uppercase">
              <p>KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH</p>
              <p>REPUBLIK INDONESIA</p>
            </div>
          </div>
        )}

        {/* ================= HALAMAN 2: IDENTITAS SEKOLAH ================= */}
        {pages.identitasSekolah && (
          <div className={`${pageClass('identitasSekolah')} px-14 py-20 sm:px-20 sm:py-24`}>
            <div className="text-center font-bold text-[21px] leading-snug tracking-wide">
              <p>SEKOLAH DASAR</p>
              <p>( SD )</p>
            </div>

            <div className="mt-14 space-y-4 text-[15px] leading-relaxed">
              {identitasSekolahRows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[175px_16px_1fr]">
                  <span>{label}</span>
                  <span>:</span>
                  <span className="break-words">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= HALAMAN 3: IDENTITAS PESERTA DIDIK ================= */}
        {pages.identitasSiswa && (
          <div className={`${pageClass('identitasSiswa')} px-12 py-16 sm:px-16 sm:py-20`}>
            <h2 className="text-center font-bold text-[18px] tracking-wide uppercase">
              Identitas Peserta Didik
            </h2>

            <div className="mt-10 space-y-2 text-[13.5px] leading-snug">
              {identitasSiswaRows.map((row, idx) => (
                <div key={`${row.label}-${idx}`} className="grid grid-cols-[30px_225px_14px_1fr]">
                  <span>{row.num}</span>
                  <span>{row.label}</span>
                  <span>{row.noColon ? '' : ':'}</span>
                  <span className="break-words">{row.value}</span>
                </div>
              ))}
            </div>

            <div className="mt-14 grid grid-cols-[1fr_1fr] items-end gap-8">
              <div className="flex justify-center sm:justify-end sm:pr-10">
                <StudentPhotoPlaceholder
                  src={activeSiswa.fotoDataUrl}
                  className="h-[144px] w-[108px]"
                />
              </div>

              <div className="text-[13.5px] leading-snug">
                <p>
                  {sekolah.tempatTerbit || sekolah.kabupatenKota}, {tanggalKepalaSekolah}
                </p>
                <p>Kepala Sekolah</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {sekolah.kepalaSekolah || '........................'}
                </p>
                <p className="font-bold tabular-nums">NIP. {sekolah.nipKepalaSekolah || '-'}</p>
              </div>
            </div>
          </div>
        )}

        {/* ================= HALAMAN 4: KETERANGAN PINDAH SEKOLAH (KELUAR) ================= */}
        {pages.mutasiKeluar && (
          <div className={`${pageClass('mutasiKeluar')} px-12 py-14 sm:px-14 sm:py-16`}>
            <h2 className="text-center font-bold text-[18px] tracking-wide uppercase">
              Keterangan Pindah Sekolah
            </h2>

            <p className="mt-8 text-[13.5px]">
              Nama Peserta Didik &nbsp;:&nbsp;&nbsp;
              {fillNamaMutasi ? (
                <span className="font-semibold uppercase">{activeSiswa.nama}</span>
              ) : (
                <span>............................................................</span>
              )}
            </p>

            <table className="mt-4 w-full border-collapse border border-black text-[13px] leading-snug">
              <thead>
                <tr className="bg-[#f5f5f5]">
                  <th colSpan={4} className="border border-black py-2 text-center font-bold uppercase">
                    Keluar
                  </th>
                </tr>
                <tr>
                  <th className="w-[14%] border border-black px-2 py-2.5 text-center font-bold">
                    Tanggal
                  </th>
                  <th className="w-[17%] border border-black px-2 py-2.5 text-center font-bold">
                    Kelas yang ditinggalkan
                  </th>
                  <th className="w-[31%] border border-black px-2 py-2.5 text-center font-bold">
                    Sebab-sebab Keluar atau Atas Permintaan (Tertulis)
                  </th>
                  <th className="w-[38%] border border-black px-2 py-2.5 text-center font-bold">
                    Tanda Tangan Kepala Sekolah, Stempel Sekolah, dan Tanda Tangan Orang Tua/Wali
                  </th>
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td className="border border-black h-[220px]" />
                    <td className="border border-black" />
                    <td className="border border-black" />
                    <td className="border border-black p-4 align-top text-[12.5px]">
                      <p className="tracking-wider">....................................</p>
                      <p className="mt-0.5">Kepala Sekolah,</p>
                      <div className="h-14" />
                      <p className="tracking-wider">........................................</p>
                      <p className="mt-0.5">NIP.</p>
                      <p className="mt-2">Orang Tua/Wali,</p>
                      <div className="h-14" />
                      <p className="tracking-wider">........................................</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= HALAMAN 5: KETERANGAN PINDAH SEKOLAH (MASUK) ================= */}
        {pages.mutasiMasuk && (
          <div className={`${pageClass('mutasiMasuk')} px-12 py-14 sm:px-14 sm:py-16`}>
            <h2 className="text-center font-bold text-[18px] tracking-wide uppercase">
              Keterangan Pindah Sekolah
            </h2>

            <p className="mt-8 text-[13.5px]">
              Nama Peserta Didik &nbsp;:&nbsp;&nbsp;
              {fillNamaMutasi ? (
                <span className="font-semibold uppercase">{activeSiswa.nama}</span>
              ) : (
                <span>............................................................</span>
              )}
            </p>

            <table className="mt-4 w-full border-collapse border border-black text-[13px] leading-snug">
              <thead>
                <tr className="bg-[#f5f5f5]">
                  <th className="w-[7%] border border-black py-2 text-center font-bold uppercase">
                    No
                  </th>
                  <th colSpan={3} className="border border-black py-2 text-center font-bold uppercase">
                    Masuk
                  </th>
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td className="border border-black px-2 py-5 align-top text-center space-y-3">
                      <p>1.</p>
                      <p>2.</p>
                      <p>3.</p>
                      <p>4.</p>
                      <p className="opacity-0">.</p>
                      <p className="opacity-0">.</p>
                      <p>5.</p>
                    </td>
                    <td className="w-[26%] border border-black px-3 py-5 align-top space-y-3">
                      <p>Nama Siswa</p>
                      <p>Nomor Induk</p>
                      <p>Nama Sekolah</p>
                      <p>Masuk di Sekolah ini:</p>
                      <p className="pl-2">a. Tanggal</p>
                      <p className="pl-2">b. Di Kelas</p>
                      <p>Tahun Pelajaran</p>
                    </td>
                    <td className="w-[31%] border border-black px-3 py-5 align-top space-y-3">
                      <p className="border-b border-black h-[19px]" />
                      <p className="border-b border-black h-[19px]" />
                      <p className="border-b border-black h-[19px]" />
                      <p className="h-[19px]" />
                      <p className="border-b border-black h-[19px]" />
                      <p className="border-b border-black h-[19px]" />
                      <p className="border-b border-black h-[19px]" />
                    </td>
                    <td className="w-[36%] border border-black p-4 align-top text-[12.5px]">
                      <p className="tracking-wider">...................................</p>
                      <p className="mt-1">Kepala Sekolah,</p>
                      <div className="h-32" />
                      <p className="tracking-wider">...................................</p>
                      <p className="mt-1">NIP.</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
