import type {
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { buildNilaiId, calculateClassProgress } from '../utils/gradeHelpers';

interface RekapBaseProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
}

export function NilaiTersimpanView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  selectedKelasId,
  onSelectKelas,
}: RekapBaseProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const students = activeKelas ? siswaList.filter((s) => s.kelasId === activeKelas.id) : [];

  if (!activeKelas) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Belum ada rombongan belajar terdaftar.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Nilai Tersimpan (Leger Kelas)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Rekap seluruh nilai akhir rapor siswa yang sudah tersimpan di database offline PC · Semester {sekolah.semester} {sekolah.tahunAjaran}
          </p>
        </div>
        <div className="grid grid-cols-1 items-center gap-2 px-6 py-3.5 sm:grid-cols-[180px_1fr]">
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
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 shadow-xs overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse border border-slate-300 text-xs">
          <thead className="bg-[#0f4494] text-white">
            <tr>
              <th className="w-10 border border-white/25 px-2 py-2.5 text-center font-semibold">No</th>
              <th className="min-w-[180px] border border-white/25 px-3 py-2.5 text-left font-semibold">
                Nama Siswa
              </th>
              {sortedMapel.map((m) => (
                <th
                  key={m.id}
                  className="border border-white/25 px-2 py-2.5 text-center font-semibold"
                  title={m.nama}
                >
                  {m.kode}
                </th>
              ))}
              <th className="w-16 border border-white/25 px-2 py-2.5 text-center font-semibold">
                Jumlah
              </th>
              <th className="w-16 border border-white/25 px-2 py-2.5 text-center font-semibold">
                Rata²
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((s, idx) => {
              const scores = sortedMapel.map((m) => {
                const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, s.id, m.id);
                return nilaiList.find((n) => n.id === id)?.nilaiAkhir ?? 0;
              });
              const filled = scores.filter((v) => v > 0);
              const total = filled.reduce((a, b) => a + b, 0);
              const avg = filled.length > 0 ? (total / filled.length).toFixed(1) : '-';

              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-medium text-slate-900">
                    {s.nama.toUpperCase()}
                  </td>
                  {scores.map((val, i) => (
                    <td
                      key={sortedMapel[i].id}
                      className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums text-slate-800"
                    >
                      {val > 0 ? val : '-'}
                    </td>
                  ))}
                  <td className="border border-slate-300 px-2 py-2 text-center font-mono font-semibold tabular-nums">
                    {filled.length > 0 ? total : '-'}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 text-center font-mono font-semibold tabular-nums text-[#0f4494]">
                    {avg}
                  </td>
                </tr>
              );
            })}
            {students.length === 0 && (
              <tr>
                <td
                  colSpan={sortedMapel.length + 4}
                  className="border border-slate-300 px-4 py-8 text-center text-sm text-slate-500"
                >
                  Belum ada peserta didik di {activeKelas.nama}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CekPenilaianView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  selectedKelasId,
  onSelectKelas,
  mode = 'kelas',
}: RekapBaseProps & { mode?: 'sekolah' | 'kelas' }) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            {mode === 'sekolah' ? 'Cek Penilaian per Mapel' : 'Cek Penilaian Kelas'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Pantau kelengkapan input nilai dan deskripsi capaian kompetensi · Semester {sekolah.semester} {sekolah.tahunAjaran}
          </p>
        </div>

        <div className="grid grid-cols-1 items-center gap-2 px-6 py-3.5 sm:grid-cols-[180px_1fr]">
          <label className="text-sm font-semibold text-slate-800">Pilih Kelas</label>
          <select
            value={activeKelas?.id ?? ''}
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
      </div>

      {activeKelas && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 shadow-xs overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead className="bg-[#0f4494] text-white">
              <tr>
                <th className="w-12 border border-white/25 px-3 py-2.5 text-center font-semibold">No</th>
                <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                  Mata Pelajaran
                </th>
                <th className="w-32 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Nilai Terisi
                </th>
                <th className="w-36 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Deskripsi Terisi
                </th>
                <th className="w-32 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const students = siswaList.filter((s) => s.kelasId === activeKelas.id);
                const total = students.length;
                return sortedMapel.map((m, idx) => {
                  const scored = students.filter((s) => {
                    const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, s.id, m.id);
                    const n = nilaiList.find((x) => x.id === id);
                    return n && n.nilaiAkhir > 0;
                  }).length;
                  const described = students.filter((s) => {
                    const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, s.id, m.id);
                    const n = nilaiList.find((x) => x.id === id);
                    return n && n.deskripsiTercapai.trim().length > 0;
                  }).length;
                  const complete = total > 0 && scored === total && described === total;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="border border-slate-300 px-3 py-2.5 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2.5 font-medium text-slate-900">
                        {m.nama}
                      </td>
                      <td className="border border-slate-300 px-3 py-2.5 text-center font-mono tabular-nums">
                        {scored} / {total}
                      </td>
                      <td className="border border-slate-300 px-3 py-2.5 text-center font-mono tabular-nums">
                        {described} / {total}
                      </td>
                      <td className="border border-slate-300 px-3 py-2.5 text-center text-xs font-semibold">
                        <span className={complete ? 'text-emerald-700' : 'text-amber-700'}>
                          {complete ? 'Lengkap' : 'Belum Lengkap'}
                        </span>
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PerkembanganNilaiView({
  sekolah,
  kelasList,
  siswaList,
  mapelList,
  nilaiList,
  selectedKelasId,
  onSelectKelas,
}: RekapBaseProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const students = activeKelas ? siswaList.filter((s) => s.kelasId === activeKelas.id) : [];

  const rows = students.map((s) => {
    const entries = sortedMapel
      .map((m) => {
        const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, s.id, m.id);
        const val = nilaiList.find((n) => n.id === id)?.nilaiAkhir ?? 0;
        return { mapel: m.nama, nilai: val };
      })
      .filter((x) => x.nilai > 0);
    const avg =
      entries.length > 0
        ? entries.reduce((sum, x) => sum + x.nilai, 0) / entries.length
        : 0;
    const sorted = [...entries].sort((a, b) => b.nilai - a.nilai);
    return {
      siswa: s,
      avg,
      highest: sorted[0] ?? null,
      lowest: sorted[sorted.length - 1] ?? null,
      count: entries.length,
    };
  });

  const progress = activeKelas
    ? calculateClassProgress(
        activeKelas,
        siswaList,
        mapelList,
        nilaiList,
        sekolah.tahunAjaran,
        sekolah.semester
      )
    : null;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Perkembangan Nilai Siswa
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Ringkasan rata-rata capaian, mapel tertinggi, dan mapel terendah tiap siswa
            {progress && progress.rataRataKelas > 0
              ? ` · Rata-rata kelas: ${progress.rataRataKelas.toFixed(1)}`
              : ''}
          </p>
        </div>
        <div className="grid grid-cols-1 items-center gap-2 px-6 py-3.5 sm:grid-cols-[180px_1fr]">
          <label className="text-sm font-semibold text-slate-800">Pilih Kelas</label>
          <select
            value={activeKelas?.id ?? ''}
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
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 shadow-xs overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse border border-slate-300 text-sm">
          <thead className="bg-[#0f4494] text-white">
            <tr>
              <th className="w-12 border border-white/25 px-3 py-2.5 text-center font-semibold">No</th>
              <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">Nama Siswa</th>
              <th className="w-48 border border-white/25 px-3 py-2.5 text-left font-semibold">
                Rata-rata Capaian
              </th>
              <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                Nilai Tertinggi
              </th>
              <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                Perlu Perhatian
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.siswa.id} className="hover:bg-slate-50">
                <td className="border border-slate-300 px-3 py-2.5 text-center font-mono tabular-nums">
                  {idx + 1}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 font-medium text-slate-900">
                  {r.siswa.nama.toUpperCase()}
                </td>
                <td className="border border-slate-300 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0f4494]"
                        style={{ width: `${Math.min(100, Math.round(r.avg))}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums">
                      {r.count > 0 ? r.avg.toFixed(1) : '-'}
                    </span>
                  </div>
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-xs text-slate-700">
                  {r.highest ? (
                    <>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {r.highest.nilai}
                      </span>{' '}
                      · {r.highest.mapel}
                    </>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-xs text-slate-700">
                  {r.lowest ? (
                    <>
                      <span className="font-mono font-semibold text-amber-700 tabular-nums">
                        {r.lowest.nilai}
                      </span>{' '}
                      · {r.lowest.mapel}
                    </>
                  ) : (
                    '-'
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="border border-slate-300 px-4 py-8 text-center text-sm text-slate-500"
                >
                  Belum ada peserta didik di kelas ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
