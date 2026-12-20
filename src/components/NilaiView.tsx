import { useRef, useState } from 'react';
import { AlignLeft, ArrowLeft, Download, Plus, RotateCcw, Upload } from 'lucide-react';
import type {
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
  TujuanPembelajaran,
} from '../types/erapor';
import {
  downloadNilaiExcelTemplate,
  importNilaiFromExcelFile,
} from '../utils/excelHelpers';
import {
  buildDeskripsiFromTpSelection,
  buildNilaiId,
  generateDeskripsiOtomatis,
} from '../utils/gradeHelpers';

interface NilaiViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveNilaiList: (next: NilaiRapor[]) => void;
  onSaveMapelList?: (next: MataPelajaran[]) => void;
}

export function NilaiView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  selectedKelasId,
  onSelectKelas,
  onSaveNilaiList,
  onSaveMapelList,
}: NilaiViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const [selectedMapelId, setSelectedMapelId] = useState<string>(sortedMapel[0]?.id ?? '');
  const activeMapel = sortedMapel.find((m) => m.id === selectedMapelId) ?? sortedMapel[0];
  const [viewMode, setViewMode] = useState<'input' | 'deskripsi'>('input');
  const [showAddTpForm, setShowAddTpForm] = useState(false);
  const [newTpText, setNewTpText] = useState('');
  const [excelNotice, setExcelNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const studentsInClass = activeKelas
    ? siswaList.filter((s) => s.kelasId === activeKelas.id)
    : [];

  const relevantTps: TujuanPembelajaran[] = (() => {
    if (!activeMapel || !activeKelas) return [];
    return activeMapel.tpList.filter(
      (t) => t.tingkat === activeKelas.tingkat && t.aktif !== false
    );
  })();

  const getOrCreateEntry = (siswaId: string): NilaiRapor => {
    const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, siswaId, activeMapel.id);
    const found = nilaiList.find((n) => n.id === id);
    if (found) return found;
    return {
      id,
      siswaId,
      mapelId: activeMapel.id,
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      sumatif1: null,
      sumatif2: null,
      sumatif3: null,
      sumatif4: null,
      sas: null,
      nilaiAkhir: 0,
      manualOverride: true,
      tpOptimalIds: [],
      tpPerluPeningkatanIds: [],
      deskripsiTercapai: '',
      deskripsiPerluBimbingan: '',
      updatedAt: new Date().toISOString(),
    };
  };

  const upsertEntry = (updated: NilaiRapor) => {
    const exists = nilaiList.some((n) => n.id === updated.id);
    const stamped: NilaiRapor = { ...updated, updatedAt: new Date().toISOString() };
    if (exists) {
      onSaveNilaiList(nilaiList.map((n) => (n.id === stamped.id ? stamped : n)));
    } else {
      onSaveNilaiList([...nilaiList, stamped]);
    }
  };

  const parseScoreInput = (val: string): number => {
    if (val.trim() === '') return 0;
    const num = Number(val);
    if (Number.isNaN(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const handleNilaiChange = (siswaId: string, rawValue: string) => {
    if (!activeMapel) return;
    const current = getOrCreateEntry(siswaId);
    const nextNilai = parseScoreInput(rawValue);
    const optIds = current.tpOptimalIds ?? [];
    const perluIds = current.tpPerluPeningkatanIds ?? [];

    let nextDescTercapai = current.deskripsiTercapai;
    let nextDescPerlu = current.deskripsiPerluBimbingan;

    if (optIds.length > 0 || perluIds.length > 0) {
      const rebuilt = buildDeskripsiFromTpSelection(
        optIds,
        perluIds,
        relevantTps,
        nextNilai,
        activeMapel.kktp
      );
      nextDescTercapai = rebuilt.tercapai;
      nextDescPerlu = rebuilt.perluBimbingan;
    }

    upsertEntry({
      ...current,
      manualOverride: true,
      nilaiAkhir: nextNilai,
      deskripsiTercapai: nextDescTercapai,
      deskripsiPerluBimbingan: nextDescPerlu,
    });
  };

  const handleToggleTp = (
    siswaId: string,
    tpId: string,
    bucket: 'optimal' | 'perlu'
  ) => {
    if (!activeMapel) return;
    const current = getOrCreateEntry(siswaId);
    let optIds = [...(current.tpOptimalIds ?? [])];
    let perluIds = [...(current.tpPerluPeningkatanIds ?? [])];

    if (bucket === 'optimal') {
      if (optIds.includes(tpId)) {
        optIds = optIds.filter((id) => id !== tpId);
      } else {
        optIds.push(tpId);
        perluIds = perluIds.filter((id) => id !== tpId);
      }
    } else {
      if (perluIds.includes(tpId)) {
        perluIds = perluIds.filter((id) => id !== tpId);
      } else {
        perluIds.push(tpId);
        optIds = optIds.filter((id) => id !== tpId);
      }
    }

    const rebuilt = buildDeskripsiFromTpSelection(
      optIds,
      perluIds,
      relevantTps,
      current.nilaiAkhir,
      activeMapel.kktp
    );

    upsertEntry({
      ...current,
      tpOptimalIds: optIds,
      tpPerluPeningkatanIds: perluIds,
      deskripsiTercapai: rebuilt.tercapai,
      deskripsiPerluBimbingan: rebuilt.perluBimbingan,
    });
  };

  const handleResetDeskripsiSingle = (siswaId: string) => {
    if (!activeMapel || !activeKelas) return;
    const current = getOrCreateEntry(siswaId);
    const optIds = current.tpOptimalIds ?? [];
    const perluIds = current.tpPerluPeningkatanIds ?? [];

    if (optIds.length > 0 || perluIds.length > 0) {
      const rebuilt = buildDeskripsiFromTpSelection(
        optIds,
        perluIds,
        relevantTps,
        current.nilaiAkhir,
        activeMapel.kktp
      );
      upsertEntry({
        ...current,
        deskripsiTercapai: rebuilt.tercapai,
        deskripsiPerluBimbingan: rebuilt.perluBimbingan,
      });
      return;
    }

    const auto = generateDeskripsiOtomatis(current.nilaiAkhir, activeMapel, activeKelas.tingkat);
    upsertEntry({
      ...current,
      deskripsiTercapai: auto.tercapai,
      deskripsiPerluBimbingan: auto.perluBimbingan,
    });
  };

  const handleAddQuickTp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveMapelList || !activeMapel || !activeKelas || !newTpText.trim()) return;
    const nextTp: TujuanPembelajaran = {
      id: `tp-${Date.now()}`,
      tingkat: activeKelas.tingkat,
      kode: `TP.${activeKelas.tingkat}.${activeMapel.tpList.filter((t) => t.tingkat === activeKelas.tingkat).length + 1}`,
      deskripsi: newTpText.trim(),
      aktif: true,
    };
    onSaveMapelList(
      mapelList.map((m) =>
        m.id === activeMapel.id ? { ...m, tpList: [...m.tpList, nextTp] } : m
      )
    );
    setNewTpText('');
    setShowAddTpForm(false);
  };

  const handleImportExcelInline = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeKelas || !activeMapel) return;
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
        setExcelNotice('Tidak ada nilai siswa yang cocok ditemukan pada file Excel.');
      } else {
        onSaveNilaiList(nextList);
        setExcelNotice(`Berhasil mengimpor ${imported} nilai siswa dari Excel.`);
      }
    } catch {
      setExcelNotice('Gagal membaca file Excel/CSV.');
    } finally {
      e.target.value = '';
      setTimeout(() => setExcelNotice(null), 4000);
    }
  };

  if (!activeKelas || !activeMapel) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-medium text-slate-800">
          Pastikan data Kelas dan Mata Pelajaran sudah tersedia terlebih dahulu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Card 1: Pilih Kelas & Pilih Mapel */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Input Nilai Akhir Rapor Siswa
          </h1>
        </div>

        <div className="divide-y divide-slate-200 px-6">
          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label htmlFor="select-kelas" className="text-sm font-semibold text-slate-800">
              Pilih Kelas
            </label>
            <select
              id="select-kelas"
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
            <label htmlFor="select-mapel" className="text-sm font-semibold text-slate-800">
              Pilih Mapel
            </label>
            <select
              id="select-mapel"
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

      {/* Card 2: Tabel Input Nilai & Deskripsi TP */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>
              Semester {sekolah.semester} · {sekolah.tahunAjaran} · KKTP{' '}
              <span className="font-mono font-semibold text-slate-800">{activeMapel.kktp}</span>
            </span>
            {onSaveMapelList && viewMode === 'input' && (
              <button
                type="button"
                onClick={() => setShowAddTpForm((v) => !v)}
                className="inline-flex items-center gap-1 font-medium text-[#0f4494] hover:underline whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah TP Kelas {activeKelas.tingkat}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                downloadNilaiExcelTemplate(sekolah, activeKelas, activeMapel, studentsInClass, nilaiList)
              }
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#0f4494]" />
              Template Excel
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#0f4494]" />
              Impor Excel
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              onChange={handleImportExcelInline}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'input' ? 'deskripsi' : 'input')}
              className="inline-flex items-center gap-2 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0b3473] whitespace-nowrap shrink-0"
            >
              {viewMode === 'input' ? (
                <>
                  <AlignLeft className="h-4 w-4" />
                  Lihat dan Edit Deskripsi
                </>
              ) : (
                <>
                  <ArrowLeft className="h-4 w-4" />
                  Kembali ke Input Nilai
                </>
              )}
            </button>
          </div>
        </div>

        {excelNotice && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-medium text-emerald-900">
            {excelNotice}
          </div>
        )}

        {showAddTpForm && onSaveMapelList && (
          <form
            onSubmit={handleAddQuickTp}
            className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              required
              value={newTpText}
              onChange={(e) => setNewTpText(e.target.value)}
              placeholder={`Tuliskan Tujuan Pembelajaran baru untuk ${activeMapel.nama} (${activeKelas.nama})...`}
              className="flex-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="rounded bg-[#0f4494] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0b3473]"
              >
                Simpan TP
              </button>
              <button
                type="button"
                onClick={() => setShowAddTpForm(false)}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        <div className="p-4 sm:p-6 overflow-x-auto">
          {viewMode === 'input' ? (
            <table className="w-full min-w-[820px] border-collapse border border-slate-300 text-sm">
              <thead className="bg-[#0f4494] text-white">
                <tr>
                  <th
                    rowSpan={2}
                    className="w-12 border border-white/25 px-3 py-3 text-left font-semibold"
                  >
                    No
                  </th>
                  <th
                    rowSpan={2}
                    className="w-56 border border-white/25 px-3 py-3 text-left font-semibold"
                  >
                    Nama Siswa
                  </th>
                  <th
                    rowSpan={2}
                    className="w-36 border border-white/25 px-3 py-3 text-left font-semibold"
                  >
                    NISN / NIS
                  </th>
                  <th
                    colSpan={3}
                    className="border border-white/25 px-3 py-2.5 text-left font-semibold"
                  >
                    Nilai Rapor dan Deskripsi Capaian Kompetensi Siswa
                  </th>
                </tr>
                <tr>
                  <th className="w-32 border border-white/25 px-3 py-2.5 text-left font-semibold">
                    Nilai
                  </th>
                  <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                    TP Yang diukur dan Tercapai dengan Optimal
                  </th>
                  <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                    TP yang diukur dan Perlu Peningkatan
                  </th>
                </tr>
              </thead>
              <tbody>
                {studentsInClass.map((s, idx) => {
                  const entry = getOrCreateEntry(s.id);
                  const optIds = entry.tpOptimalIds ?? [];
                  const perluIds = entry.tpPerluPeningkatanIds ?? [];

                  return (
                    <tr key={s.id} className="align-top hover:bg-slate-50/70">
                      <td className="border border-slate-300 px-3 py-3 font-mono text-sm text-slate-700 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 font-medium text-slate-900">
                        {s.nama.toUpperCase()}
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-sm text-slate-700 tabular-nums">
                        {s.nisn || '-'} / {s.nis || '-'}
                      </td>
                      <td className="border border-slate-300 px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={entry.nilaiAkhir > 0 ? entry.nilaiAkhir : ''}
                          onChange={(e) => handleNilaiChange(s.id, e.target.value)}
                          placeholder=""
                          aria-label={`Nilai ${s.nama}`}
                          className="h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 tabular-nums focus:border-[#0f4494] focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-300 px-3 py-3">
                        {relevantTps.length === 0 ? (
                          <span className="text-xs text-amber-700">
                            Belum ada TP yang dicentang untuk kelas &amp; mapel ini. Centang TP di menu Tujuan Pembelajaran.
                          </span>
                        ) : (
                          <div className="space-y-2">
                            {relevantTps.map((tp) => (
                              <label
                                key={tp.id}
                                className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug text-slate-800"
                              >
                                <input
                                  type="checkbox"
                                  checked={optIds.includes(tp.id)}
                                  onChange={() => handleToggleTp(s.id, tp.id, 'optimal')}
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0f4494]"
                                />
                                <span>{tp.deskripsi}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-300 px-3 py-3">
                        {relevantTps.length === 0 ? (
                          <span className="text-xs text-amber-700">
                            Belum ada TP yang dicentang di menu Tujuan Pembelajaran.
                          </span>
                        ) : (
                          <div className="space-y-2">
                            {relevantTps.map((tp) => (
                              <label
                                key={tp.id}
                                className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug text-slate-800"
                              >
                                <input
                                  type="checkbox"
                                  checked={perluIds.includes(tp.id)}
                                  onChange={() => handleToggleTp(s.id, tp.id, 'perlu')}
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0f4494]"
                                />
                                <span>{tp.deskripsi}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {studentsInClass.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-300 px-5 py-10 text-center text-sm text-slate-500"
                    >
                      Belum ada peserta didik di {activeKelas.nama}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[780px] border-collapse border border-slate-300 text-sm">
              <thead className="bg-[#0f4494] text-white">
                <tr>
                  <th className="w-12 border border-white/25 px-3 py-3 text-left font-semibold">
                    No
                  </th>
                  <th className="w-52 border border-white/25 px-3 py-3 text-left font-semibold">
                    Nama Siswa
                  </th>
                  <th className="w-20 border border-white/25 px-3 py-3 text-center font-semibold">
                    Nilai
                  </th>
                  <th className="border border-white/25 px-3 py-3 text-left font-semibold">
                    Deskripsi Capaian Tercapai
                  </th>
                  <th className="border border-white/25 px-3 py-3 text-left font-semibold">
                    Deskripsi Perlu Peningkatan
                  </th>
                  <th className="w-28 border border-white/25 px-3 py-3 text-center font-semibold">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {studentsInClass.map((s, idx) => {
                  const entry = getOrCreateEntry(s.id);
                  return (
                    <tr key={s.id} className="align-top hover:bg-slate-50/70">
                      <td className="border border-slate-300 px-3 py-3 font-mono text-slate-700 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-3">
                        <div className="font-medium text-slate-900">{s.nama.toUpperCase()}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {s.nisn || '-'} / {s.nis || '-'}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-3 py-3 text-center font-mono font-semibold text-slate-900 tabular-nums">
                        {entry.nilaiAkhir > 0 ? entry.nilaiAkhir : '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2.5">
                        <textarea
                          rows={3}
                          value={entry.deskripsiTercapai}
                          onChange={(e) =>
                            upsertEntry({ ...entry, deskripsiTercapai: e.target.value })
                          }
                          placeholder="Deskripsi capaian kompetensi yang telah dikuasai..."
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#0f4494] focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2.5">
                        <textarea
                          rows={3}
                          value={entry.deskripsiPerluBimbingan}
                          onChange={(e) =>
                            upsertEntry({ ...entry, deskripsiPerluBimbingan: e.target.value })
                          }
                          placeholder="Deskripsi yang perlu peningkatan (kosongkan jika tidak ada)..."
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#0f4494] focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-300 px-2.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleResetDeskripsiSingle(s.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          title="Susun ulang deskripsi dari TP"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Dari TP
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {studentsInClass.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-300 px-5 py-10 text-center text-sm text-slate-500"
                    >
                      Belum ada peserta didik di {activeKelas.nama}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
