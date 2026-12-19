import { Plus, Sparkles, Trash2 } from 'lucide-react';
import type {
  CatatanSiswa,
  EkskulItem,
  Kelas,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { buildCatatanId } from '../utils/gradeHelpers';

interface AbsensiEkskulViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  catatanList: CatatanSiswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveCatatanList: (next: CatatanSiswa[]) => void;
}

const DEFAULT_KOKURIKULER_TEMPLATE =
  'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler Pohon Persahabatan. Pada dimensi keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa, ananda cakap dalam subdimensi hubungan dengan Tuhan Yang Maha Esa. Pada dimensi komunikasi, ananda cakap dalam subdimensi berbicara.';

export function AbsensiEkskulView({
  sekolah,
  kelasList,
  siswaList,
  catatanList,
  selectedKelasId,
  onSelectKelas,
  onSaveCatatanList,
}: AbsensiEkskulViewProps) {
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

  const handleFillKokurikulerClass = () => {
    const nextMap = new Map(catatanList.map((c) => [c.id, c]));
    const now = new Date().toISOString();
    for (const s of studentsInClass) {
      const current = getOrCreateCatatan(s.id);
      if (!current.kokurikuler || !current.kokurikuler.trim()) {
        nextMap.set(current.id, {
          ...current,
          kokurikuler: DEFAULT_KOKURIKULER_TEMPLATE,
          updatedAt: now,
        });
      }
    }
    onSaveCatatanList(Array.from(nextMap.values()));
  };

  if (!activeKelas) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Belum ada rombongan belajar terdaftar.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Kokurikuler, Ekstrakurikuler, Absensi & Catatan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Semester {sekolah.semester} · Tahun Ajaran {sekolah.tahunAjaran}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleFillKokurikulerClass}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-700" />
            Isi Template Kokurikuler Kosong
          </button>
          <select
            value={activeKelas.id}
            onChange={(e) => onSelectKelas(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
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

              {/* Kokurikuler */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Kokurikuler (Penguatan Profil Lulusan)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      upsertCatatan({ ...cat, kokurikuler: DEFAULT_KOKURIKULER_TEMPLATE })
                    }
                    className="text-xs font-medium text-blue-800 hover:underline"
                  >
                    Gunakan Template
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={cat.kokurikuler ?? ''}
                  onChange={(e) => upsertCatatan({ ...cat, kokurikuler: e.target.value })}
                  placeholder="Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              {/* Ekstrakurikuler */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Ekstrakurikuler (ditampilkan 2 kolom di rapor: Ekstrakurikuler & Keterangan)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddEkskul(s.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:underline"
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Wali Kelas
                  </label>
                  <textarea
                    rows={2}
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
