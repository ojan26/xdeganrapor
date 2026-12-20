import { useRef, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Upload } from 'lucide-react';
import type { Kelas, MataPelajaran, NilaiRapor, SekolahInfo, Siswa } from '../types/erapor';
import {
  downloadNilaiExcelTemplate,
  importNilaiFromExcelFile,
} from '../utils/excelHelpers';
import { buildNilaiId } from '../utils/gradeHelpers';

interface PaketMapelJson {
  format: 'XDEGAN_PAKET_MAPEL_V1';
  exportedAt: string;
  tahunAjaran: string;
  semester: SekolahInfo['semester'];
  kelasNama: string;
  mapel: {
    id: string;
    kode: string;
    nama: string;
    kktp: number;
  };
  entries: Array<{
    nisn: string;
    nis: string;
    nama: string;
    sumatif1: number | null;
    sumatif2: number | null;
    sumatif3: number | null;
    sumatif4: number | null;
    sas: number | null;
    nilaiAkhir: number;
    manualOverride?: boolean;
    tpOptimalIds?: string[];
    tpPerluPeningkatanIds?: string[];
    deskripsiTercapai: string;
    deskripsiPerluBimbingan: string;
  }>;
}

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
  const jsonFileRef = useRef<HTMLInputElement | null>(null);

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

  const handleExportPaketJson = () => {
    const entries = studentsInClass.map((s) => {
      const existing = nilaiList.find(
        (n) =>
          n.siswaId === s.id &&
          n.mapelId === activeMapel.id &&
          n.tahunAjaran === sekolah.tahunAjaran &&
          n.semester === sekolah.semester
      );
      return {
        nisn: s.nisn || '',
        nis: s.nis || '',
        nama: s.nama,
        sumatif1: existing?.sumatif1 ?? null,
        sumatif2: existing?.sumatif2 ?? null,
        sumatif3: existing?.sumatif3 ?? null,
        sumatif4: existing?.sumatif4 ?? null,
        sas: existing?.sas ?? null,
        nilaiAkhir: existing?.nilaiAkhir ?? 0,
        manualOverride: existing?.manualOverride,
        tpOptimalIds: existing?.tpOptimalIds,
        tpPerluPeningkatanIds: existing?.tpPerluPeningkatanIds,
        deskripsiTercapai: existing?.deskripsiTercapai ?? '',
        deskripsiPerluBimbingan: existing?.deskripsiPerluBimbingan ?? '',
      };
    });

    const payload: PaketMapelJson = {
      format: 'XDEGAN_PAKET_MAPEL_V1',
      exportedAt: new Date().toISOString(),
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      kelasNama: activeKelas.nama,
      mapel: {
        id: activeMapel.id,
        kode: activeMapel.kode,
        nama: activeMapel.nama,
        kktp: activeMapel.kktp,
      },
      entries,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeClass = activeKelas.nama.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeMapel = activeMapel.kode.replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.href = url;
    a.download = `PaketNilai_${safeMapel}_${safeClass}_${sekolah.semester}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setNotice({
      ok: true,
      text: `Paket nilai ${activeMapel.nama} (${activeKelas.nama}, ${entries.length} siswa) berhasil diekspor ke file .json untuk dikirim ke Wali Kelas.`,
    });
  };

  const handleImportPaketJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<PaketMapelJson>;
      if (parsed.format !== 'XDEGAN_PAKET_MAPEL_V1' || !Array.isArray(parsed.entries)) {
        setNotice({
          ok: false,
          text: 'Format file bukan Paket Nilai Guru Mapel X-Degan Rapor (.json).',
        });
        return;
      }

      // Cari mapel tujuan berdasarkan kode/id/nama di paket, fallback ke mapel terpilih
      const targetMapel =
        mapelList.find(
          (m) =>
            (parsed.mapel?.id && m.id === parsed.mapel.id) ||
            (parsed.mapel?.kode && m.kode.toLowerCase() === parsed.mapel.kode.toLowerCase()) ||
            (parsed.mapel?.nama && m.nama.toLowerCase() === parsed.mapel.nama.toLowerCase())
        ) ?? activeMapel;

      const byNisn = new Map<string, Siswa>();
      const byNis = new Map<string, Siswa>();
      const byNama = new Map<string, Siswa>();
      for (const s of siswaList) {
        if (s.nisn && s.nisn.trim() && s.nisn !== '-') byNisn.set(s.nisn.trim(), s);
        if (s.nis && s.nis.trim() && s.nis !== '-') byNis.set(s.nis.trim(), s);
        byNama.set(s.nama.trim().toLowerCase(), s);
      }

      const mapNilai = new Map(nilaiList.map((n) => [n.id, n]));
      const now = new Date().toISOString();
      let imported = 0;
      let skipped = 0;

      for (const entry of parsed.entries) {
        const student =
          (entry.nisn && byNisn.get(entry.nisn.trim())) ||
          (entry.nis && byNis.get(entry.nis.trim())) ||
          (entry.nama && byNama.get(entry.nama.trim().toLowerCase()));

        if (!student) {
          skipped++;
          continue;
        }

        const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, student.id, targetMapel.id);
        mapNilai.set(id, {
          id,
          siswaId: student.id,
          mapelId: targetMapel.id,
          tahunAjaran: sekolah.tahunAjaran,
          semester: sekolah.semester,
          sumatif1: typeof entry.sumatif1 === 'number' ? entry.sumatif1 : null,
          sumatif2: typeof entry.sumatif2 === 'number' ? entry.sumatif2 : null,
          sumatif3: typeof entry.sumatif3 === 'number' ? entry.sumatif3 : null,
          sumatif4: typeof entry.sumatif4 === 'number' ? entry.sumatif4 : null,
          sas: typeof entry.sas === 'number' ? entry.sas : null,
          nilaiAkhir: typeof entry.nilaiAkhir === 'number' ? entry.nilaiAkhir : 0,
          manualOverride: Boolean(entry.manualOverride),
          tpOptimalIds: Array.isArray(entry.tpOptimalIds) ? entry.tpOptimalIds : undefined,
          tpPerluPeningkatanIds: Array.isArray(entry.tpPerluPeningkatanIds)
            ? entry.tpPerluPeningkatanIds
            : undefined,
          deskripsiTercapai: typeof entry.deskripsiTercapai === 'string' ? entry.deskripsiTercapai : '',
          deskripsiPerluBimbingan:
            typeof entry.deskripsiPerluBimbingan === 'string' ? entry.deskripsiPerluBimbingan : '',
          updatedAt: now,
        });
        imported++;
      }

      if (imported === 0) {
        setNotice({
          ok: false,
          text: 'Tidak ada siswa dalam paket JSON yang cocok dengan NISN/NIS/Nama di database saat ini.',
        });
        return;
      }

      onSaveNilaiList(Array.from(mapNilai.values()));
      const skipInfo = skipped > 0 ? ` (${skipped} siswa dilewati)` : '';
      setNotice({
        ok: true,
        text: `Berhasil menggabungkan ${imported} nilai mata pelajaran "${targetMapel.nama}" dari paket guru mapel tanpa menimpa mapel lainnya${skipInfo}.`,
      });
    } catch {
      setNotice({
        ok: false,
        text: 'Gagal membaca file paket JSON. Pastikan file tidak rusak.',
      });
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

      {/* Paket Kolaborasi Guru Mapel (.json) */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Paket Nilai Guru Mapel (.json) — Gabung Aman Tanpa Menimpa Mapel Lain
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cocok untuk kolaborasi Guru PAI, PJOK, Bahasa Inggris, atau Muatan Lokal. Nilai diekspor per 1 mata pelajaran lalu digabungkan oleh Wali Kelas berdasarkan NISN/NIS/Nama.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportPaketJson}
            className="inline-flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <FileJson className="h-4 w-4" />
            Export Paket {activeMapel.kode} ({activeKelas.nama})
          </button>

          <button
            type="button"
            onClick={() => jsonFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4 text-[#0f4494]" />
            Gabung Paket Nilai (.json)
          </button>
          <input
            ref={jsonFileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportPaketJson}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
