import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Kelas, MataPelajaran, TujuanPembelajaran } from '../types/erapor';

interface TujuanPembelajaranViewProps {
  kelasList: Kelas[];
  mapelList: MataPelajaran[];
  initialMapelId?: string;
  onSaveMapelList: (next: MataPelajaran[]) => void;
}

export function TujuanPembelajaranView({
  kelasList,
  mapelList,
  initialMapelId,
  onSaveMapelList,
}: TujuanPembelajaranViewProps) {
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const uniqueTingkat = Array.from(new Set(kelasList.map((k) => k.tingkat))).sort((a, b) => a - b);
  const tingkatOptions = uniqueTingkat.length > 0 ? uniqueTingkat : [1, 2, 3, 4, 5, 6];

  const [selectedTingkat, setSelectedTingkat] = useState<number>(tingkatOptions[0] ?? 1);
  const [selectedMapelId, setSelectedMapelId] = useState<string>(
    initialMapelId || (sortedMapel[0]?.id ?? '')
  );

  useEffect(() => {
    if (initialMapelId) {
      setSelectedMapelId(initialMapelId);
    }
  }, [initialMapelId]);

  const activeMapel = sortedMapel.find((m) => m.id === selectedMapelId) ?? sortedMapel[0];

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kode, setKode] = useState('');
  const [deskripsi, setDeskripsi] = useState('');

  if (!activeMapel) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Belum ada data mata pelajaran terdaftar.
      </div>
    );
  }

  const tpFiltered = activeMapel.tpList.filter((t) => t.tingkat === selectedTingkat);

  const openAdd = () => {
    setEditingId(null);
    setKode(`TP.${selectedTingkat}.${tpFiltered.length + 1}`);
    setDeskripsi('');
    setShowForm(true);
  };

  const openEdit = (tp: TujuanPembelajaran) => {
    setEditingId(tp.id);
    setKode(tp.kode);
    setDeskripsi(tp.deskripsi);
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deskripsi.trim()) return;

    const nextMapelList = mapelList.map((m) => {
      if (m.id !== activeMapel.id) return m;
      if (editingId) {
        return {
          ...m,
          tpList: m.tpList.map((t) =>
            t.id === editingId
              ? { ...t, kode: kode.trim() || t.kode, deskripsi: deskripsi.trim() }
              : t
          ),
        };
      }
      return {
        ...m,
        tpList: [
          ...m.tpList,
          {
            id: `tp-${Date.now()}`,
            tingkat: selectedTingkat,
            kode: kode.trim() || `TP.${selectedTingkat}.${tpFiltered.length + 1}`,
            deskripsi: deskripsi.trim(),
          },
        ],
      };
    });

    onSaveMapelList(nextMapelList);
    setShowForm(false);
  };

  const handleDelete = (tpId: string) => {
    onSaveMapelList(
      mapelList.map((m) =>
        m.id === activeMapel.id ? { ...m, tpList: m.tpList.filter((t) => t.id !== tpId) } : m
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Data Tujuan Pembelajaran (TP)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Kelola daftar TP per tingkat kelas dan mata pelajaran untuk otomatis dipakai di halaman Input Nilai Rapor.
          </p>
        </div>

        <div className="divide-y divide-slate-200 px-6">
          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label htmlFor="tp-tingkat" className="text-sm font-semibold text-slate-800">
              Pilih Tingkat Kelas
            </label>
            <select
              id="tp-tingkat"
              value={selectedTingkat}
              onChange={(e) => setSelectedTingkat(Number(e.target.value))}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((t) => (
                <option key={t} value={t}>
                  Kelas {t}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label htmlFor="tp-mapel" className="text-sm font-semibold text-slate-800">
              Pilih Mapel
            </label>
            <select
              id="tp-mapel"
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

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5">
          <p className="text-xs text-slate-500">
            Menampilkan <span className="font-mono font-semibold text-slate-800">{tpFiltered.length}</span> TP untuk{' '}
            <span className="font-medium text-slate-800">{activeMapel.nama}</span> Kelas {selectedTingkat}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah TP
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSave}
            className="border-b border-slate-200 bg-slate-50 px-6 py-4 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[160px_1fr]">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kode TP</label>
                <input
                  type="text"
                  value={kode}
                  onChange={(e) => setKode(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Tujuan Pembelajaran
                </label>
                <input
                  type="text"
                  required
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: mewarnai gambar dengan kombinasi warna primer dan sekunder"
                  className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded bg-[#0f4494] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473]"
              >
                Simpan TP
              </button>
            </div>
          </form>
        )}

        <div className="p-4 sm:p-6 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead className="bg-[#0f4494] text-white">
              <tr>
                <th className="w-12 border border-white/25 px-3 py-2.5 text-left font-semibold">No</th>
                <th className="w-28 border border-white/25 px-3 py-2.5 text-left font-semibold">Kode</th>
                <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                  Deskripsi Tujuan Pembelajaran
                </th>
                <th className="w-24 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {tpFiltered.map((tp, idx) => (
                <tr key={tp.id} className="hover:bg-slate-50">
                  <td className="border border-slate-300 px-3 py-2.5 font-mono text-slate-600 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 font-mono text-xs font-medium text-slate-800">
                    {tp.kode}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 text-slate-800">
                    {tp.deskripsi}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(tp)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        title="Ubah TP"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tp.id)}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        title="Hapus TP"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {tpFiltered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="border border-slate-300 px-4 py-8 text-center text-sm text-slate-500"
                  >
                    Belum ada Tujuan Pembelajaran untuk {activeMapel.nama} Kelas {selectedTingkat}. Klik &ldquo;Tambah TP&rdquo; untuk menambahkan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
