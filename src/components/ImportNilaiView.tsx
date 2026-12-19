import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { Kelas, MataPelajaran, NilaiRapor, SekolahInfo, Siswa } from '../types/erapor';
import {
  downloadNilaiExcelTemplate,
  importNilaiFromExcelFile,
} from '../utils/excelHelpers';

interface ImportNilaiViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveNilaiList: (next: NilaiRapor[]) => void;
}

export function ImportNilaiView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  selectedKelasId,
  onSelectKelas,
  onSaveNilaiList,
}: ImportNilaiViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const [selectedMapelId, setSelectedMapelId] = useState<string>(sortedMapel[0]?.id ?? '');
  const activeMapel = sortedMapel.find((m) => m.id === selectedMapelId) ?? sortedMapel[0];
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!activeKelas || !activeMapel) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Pastikan data Kelas dan Mata Pelajaran sudah tersedia terlebih dahulu.
      </div>
    );
  }

  const studentsInClass = siswaList.filter((s) => s.kelasId === activeKelas.id);

  const handleDownloadExcel = () => {
    downloadNilaiExcelTemplate(sekolah, activeKelas, activeMapel, studentsInClass, nilaiList);
  };

  const handleUploadExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { nextList, imported } = await importNilaiFromExcelFile(
        file,
        sekolah,
        activeKelas,
        activeMapel,
        siswaList,
        nilaiList
      );

      if (imported === 0) {
        setNotice({
          ok: false,
          text: 'Tidak ada nilai siswa yang cocok ditemukan. Pastikan NISN/NIS/Nama dan kolom Nilai Akhir terisi.',
        });
        return;
      }

      onSaveNilaiList(nextList);
      setNotice({
        ok: true,
        text: `Berhasil mengimpor ${imported} nilai siswa untuk ${activeMapel.nama} (${activeKelas.nama}) ke database offline PC.`,
      });
    } catch {
      setNotice({
        ok: false,
        text: 'Gagal membaca file. Pastikan menggunakan format Excel (.xlsx / .xls) atau CSV yang valid.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Import Nilai Rapor (Excel / CSV)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Unduh format Excel (.xlsx) yang sudah berisi daftar siswa, isi nilai di Microsoft Excel atau LibreOffice Calc, lalu unggah kembali ke database offline PC.
          </p>
        </div>

        <div className="divide-y divide-slate-200 px-6">
          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label className="text-sm font-semibold text-slate-800">Pilih Kelas</label>
            <select
              value={activeKelas.id}
              onChange={(e) => onSelectKelas(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label className="text-sm font-semibold text-slate-800">Pilih Mapel</label>
            <select
              value={activeMapel.id}
              onChange={(e) => setSelectedMapelId(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {sortedMapel.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            notice.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-[#0f4494]" />
            Unduh Template Excel (.xlsx) ({studentsInClass.length} Siswa)
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473]"
          >
            <Upload className="h-4 w-4" />
            Unggah File Excel / CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={handleUploadExcel}
            className="hidden"
          />
        </div>

        <div className="flex items-start gap-2.5 rounded border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#0f4494] mt-0.5" />
          <p>
            Format file yang didukung: <strong className="text-slate-800">.xlsx, .xls, dan .csv</strong>. Kolom utama:{' '}
            <span className="font-mono text-slate-800">NISN, NIS, Nama Siswa, Nilai Akhir, Deskripsi Tercapai, Deskripsi Perlu Peningkatan</span>. Jika kolom deskripsi dikosongkan, sistem otomatis membuatnya dari Tujuan Pembelajaran (TP) mata pelajaran.
          </p>
        </div>
      </div>
    </div>
  );
}
