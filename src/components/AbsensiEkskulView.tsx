import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CatatanSiswa,
  EkskulItem,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import {
  CATATAN_WALI_PRESETS,
  generateCatatanWaliKelasOtomatis,
} from '../utils/catatanHelpers';
import {
  downloadCatatanExcelTemplate,
  importCatatanFromExcelFile,
} from '../utils/excelHelpers';
import { buildCatatanId } from '../utils/gradeHelpers';
import { getMapelForKelas } from '../utils/mapelHelpers';

interface AbsensiEkskulViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  catatanList: CatatanSiswa[];
  mapelList?: MataPelajaran[];
  nilaiList?: NilaiRapor[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveCatatanList: (next: CatatanSiswa[]) => void;
}

export function AbsensiEkskulView({
  sekolah,
  kelasList,
  siswaList,
  catatanList,
  mapelList = [],
  nilaiList = [],
  selectedKelasId,
  onSelectKelas,
  onSaveCatatanList,
}: AbsensiEkskulViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const studentsInClass = activeKelas
    ? siswaList.filter((s) => s.kelasId === activeKelas.id)
    : [];

  const getOrCreateCatatan = (siswaId: string): CatatanSiswa => {
    const id = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, siswaId);
    const found = catatanList.find((c) => c.id === id);
    if (found) return found;
    return {
      id,
      siswaId,
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      sakit: 0,
      izin: 0,
      tanpaKeterangan: 0,
      ekskul: [],
      kokurikuler: '',
      catatanWaliKelas: '',
      tanggapanOrangTua: '',
      statusNaikKelas: 'Proses Semester',
      updatedAt: new Date().toISOString(),
    };
  };

  const upsertCatatan = (updated: CatatanSiswa) => {
    const stamped = { ...updated, updatedAt: new Date().toISOString() };
    const exists = catatanList.some((c) => c.id === stamped.id);
    if (exists) {
      onSaveCatatanList(catatanList.map((c) => (c.id === stamped.id ? stamped : c)));
    } else {
      onSaveCatatanList([...catatanList, stamped]);
    }
  };

  const handleAddEkskul = (siswaId: string) => {
    const current = getOrCreateCatatan(siswaId);
    const nextItem: EkskulItem = {
      id: `eks-${Date.now()}`,
      nama: 'Pramuka',
      predikat: 'Baik',
      keterangan: 'Aktif dalam kegiatan, memiliki semangat yang baik dalam melakukan latihan kepramukaan.',
    };
    upsertCatatan({
      ...current,
      ekskul: [...current.ekskul, nextItem],
    });
  };

  const handleUpdateEkskul = (
    siswaId: string,
    eksId: string,
    patch: Partial<EkskulItem>
  ) => {
    const current = getOrCreateCatatan(siswaId);
    upsertCatatan({
      ...current,
      ekskul: current.ekskul.map((e) => (e.id === eksId ? { ...e, ...patch } : e)),
    });
  };

  const handleDeleteEkskul = (siswaId: string, eksId: string) => {
    const current = getOrCreateCatatan(siswaId);
    upsertCatatan({
      ...current,
      ekskul: current.ekskul.filter((e) => e.id !== eksId),
    });
  };

  const handleDownloadTemplate = () => {
    if (!activeKelas) return;
    downloadCatatanExcelTemplate(
      sekolah,
      activeKelas,
      studentsInClass,
      catatanList
    );
    setNotice({
      type: 'ok',
      text: `Template Excel ${activeKelas.nama} berhasil diunduh. Silakan isi lalu unggah kembali melalui tombol Import Excel.`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setNotice(null);
    try {
      const { nextList, imported, skipped } = await importCatatanFromExcelFile(
        file,
        sekolah,
        siswaList,
        catatanList
      );
      if (imported === 0) {
        setNotice({
          type: 'err',
          text: 'Tidak ada baris siswa yang cocok. Pastikan kolom NISN, NIS, atau Nama Siswa sesuai dengan Data Siswa.',
        });
      } else {
        onSaveCatatanList(nextList);
        const skippedMsg =
          skipped > 0 ? ` (${skipped} baris dilewati karena siswa tidak ditemukan)` : '';
        setNotice({
          type: 'ok',
          text: `Berhasil mengimpor data Ekskul, Absensi & Catatan untuk ${imported} siswa${skippedMsg}.`,
        });
      }
    } catch {
      setNotice({
        type: 'err',
        text: 'Gagal membaca file Excel/CSV. Gunakan template .xlsx yang disediakan.',
      });
    } finally {
      setImporting(false);
    }
  };

  const buildAutoNoteForStudent = (siswa: Siswa, cat: CatatanSiswa): string => {
    const classMapel = activeKelas ? getMapelForKelas(mapelList, activeKelas.id) : mapelList;
    const mapelIds = new Set(classMapel.map((m) => m.id));
    const sNilai = nilaiList.filter(
      (n) =>
        n.siswaId === siswa.id &&
        n.tahunAjaran === sekolah.tahunAjaran &&
        n.semester === sekolah.semester &&
        (mapelIds.size === 0 || mapelIds.has(n.mapelId)) &&
        n.nilaiAkhir > 0
    );
    const avgNilai =
      sNilai.length > 0
        ? sNilai.reduce((sum, n) => sum + n.nilaiAkhir, 0) / sNilai.length
        : 0;
    return generateCatatanWaliKelasOtomatis({
      namaSiswa: siswa.nama,
      avgNilai,
      filledCount: sNilai.length,
      sakit: cat.sakit,
      izin: cat.izin,
      alpa: cat.tanpaKeterangan,
      hasKokurikuler: Boolean(cat.kokurikuler?.trim()),
      statusNaikKelas: cat.statusNaikKelas,
      semester: sekolah.semester,
    });
  };

  const handleAutoGenerateSingle = (siswa: Siswa) => {
    const current = getOrCreateCatatan(siswa.id);
    const generated = buildAutoNoteForStudent(siswa, current);
    upsertCatatan({ ...current, catatanWaliKelas: generated });
  };

  const handleAutoGenerateBulk = (onlyEmpty: boolean) => {
    if (studentsInClass.length === 0) return;
    const now = new Date().toISOString();
    const map = new Map(catatanList.map((c) => [c.id, c]));
    let updatedCount = 0;

    for (const siswa of studentsInClass) {
      const current = getOrCreateCatatan(siswa.id);
      if (onlyEmpty && current.catatanWaliKelas.trim().length > 0) {
        continue;
      }
      const nextNote = buildAutoNoteForStudent(siswa, current);
      map.set(current.id, {
        ...current,
        catatanWaliKelas: nextNote,
        updatedAt: now,
      });
      updatedCount++;
    }

    if (updatedCount === 0) {
      setNotice({
        type: 'ok',
        text: 'Semua siswa di kelas ini sudah memiliki catatan wali kelas.',
      });
      return;
    }

    onSaveCatatanList(Array.from(map.values()));
    setNotice({
      type: 'ok',
      text: onlyEmpty
        ? `Catatan wali kelas otomatis disusun untuk ${updatedCount} siswa yang masih kosong.`
        : `Catatan wali kelas otomatis diperbarui untuk seluruh ${updatedCount} siswa di ${activeKelas?.nama ?? 'kelas ini'}.`,
    });
  };

  if (!activeKelas) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Belum ada rombongan belajar terdaftar.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Ekstrakurikuler, Absensi &amp; Catatan
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Semester {sekolah.semester} · Tahun Ajaran {sekolah.tahunAjaran} · {studentsInClass.length} siswa di {activeKelas.nama}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeKelas.id}
              onChange={(e) => onSelectKelas(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Excel Template & Import Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh Template Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            {importing ? 'Mengimpor...' : 'Import Excel / CSV'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportFile}
            className="hidden"
          />

          <div className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={() => handleAutoGenerateBulk(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Susun Catatan Kosong
          </button>

          <button
            type="button"
            onClick={() => handleAutoGenerateBulk(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0f4494]" />
            Susun Semua Catatan
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500">
          Template Excel otomatis memuat daftar siswa &amp; data tersimpan. Fitur <strong>Susun Catatan Otomatis</strong> menyesuaikan kalimat berdasarkan rata-rata nilai, absensi (S/I/A), kokurikuler, dan status kenaikan siswa — tetap bisa Anda edit manual kapan saja.
        </p>

        {notice && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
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
      </div>

      <div className="space-y-4">
        {studentsInClass.map((s) => {
          const cat = getOrCreateCatatan(s.id);
          return (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{s.nama}</h3>
                  <p className="font-mono text-xs text-slate-500">
                    NISN: {s.nisn} · NIS: {s.nis}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    Sakit
                    <input
                      type="number"
                      min={0}
                      value={cat.sakit}
                      onChange={(e) =>
                        upsertCatatan({ ...cat, sakit: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1 text-center font-mono text-xs text-slate-900"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    Izin
                    <input
                      type="number"
                      min={0}
                      value={cat.izin}
                      onChange={(e) =>
                        upsertCatatan({ ...cat, izin: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1 text-center font-mono text-xs text-slate-900"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    Alpa
                    <input
                      type="number"
                      min={0}
                      value={cat.tanpaKeterangan}
                      onChange={(e) =>
                        upsertCatatan({
                          ...cat,
                          tanpaKeterangan: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1 text-center font-mono text-xs text-slate-900"
                    />
                  </label>

                  <select
                    value={cat.statusNaikKelas}
                    onChange={(e) =>
                      upsertCatatan({
                        ...cat,
                        statusNaikKelas: e.target.value as CatatanSiswa['statusNaikKelas'],
                      })
                    }
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                  >
                    <option value="Proses Semester">Proses Semester</option>
                    <option value="Naik Kelas">Naik Kelas</option>
                    <option value="Tinggal Kelas">Tinggal Kelas</option>
                    <option value="Lulus">Lulus</option>
                  </select>
                </div>
              </div>

              {/* Ekstrakurikuler */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Ekstrakurikuler (ditampilkan 2 kolom di rapor: Ekstrakurikuler &amp; Keterangan)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddEkskul(s.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4494] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Ekskul
                  </button>
                </div>

                {cat.ekskul.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada ekstrakurikuler tercatat.</p>
                ) : (
                  <div className="space-y-2">
                    {cat.ekskul.map((ek) => (
                      <div key={ek.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
                        <input
                          type="text"
                          value={ek.nama}
                          onChange={(e) =>
                            handleUpdateEkskul(s.id, ek.id, { nama: e.target.value })
                          }
                          placeholder="Nama Ekskul (mis. Pramuka)"
                          className="sm:col-span-4 rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          value={ek.keterangan}
                          onChange={(e) =>
                            handleUpdateEkskul(s.id, ek.id, { keterangan: e.target.value })
                          }
                          placeholder="Keterangan capaian kegiatan"
                          className="sm:col-span-7 rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDeleteEkskul(s.id, ek.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            title="Hapus ekskul"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Catatan Wali Kelas & Tanggapan Orang Tua */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700">
                      Catatan Wali Kelas
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAutoGenerateSingle(s)}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#0f4494] hover:bg-blue-100"
                      >
                        <Sparkles className="h-3 w-3" />
                        Susun Otomatis
                      </button>
                      <select
                        value=""
                        onChange={(e) => {
                          const chosen = CATATAN_WALI_PRESETS.find((p) => p.id === e.target.value);
                          if (chosen) {
                            upsertCatatan({ ...cat, catatanWaliKelas: chosen.teks });
                          }
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] text-slate-700 focus:border-[#0f4494] focus:outline-none"
                      >
                        <option value="">Bank Kalimat...</option>
                        {CATATAN_WALI_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            [{p.kategori}] {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={cat.catatanWaliKelas}
                    onChange={(e) =>
                      upsertCatatan({ ...cat, catatanWaliKelas: e.target.value })
                    }
                    placeholder="Dorong semangat belajarmu ke tingkat yang lebih tinggi..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggapan Orang Tua/Wali Murid (opsional, kosongkan untuk tulis tangan)
                  </label>
                  <textarea
                    rows={2}
                    value={cat.tanggapanOrangTua ?? ''}
                    onChange={(e) =>
                      upsertCatatan({ ...cat, tanggapanOrangTua: e.target.value })
                    }
                    placeholder="Biarkan kosong jika ingin ditulis tangan saat pembagian rapor..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          );
        })}

        {studentsInClass.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada siswa di {activeKelas.nama}.
          </div>
        )}
      </div>
    </div>
  );
}
