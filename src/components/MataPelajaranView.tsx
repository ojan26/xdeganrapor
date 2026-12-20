import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { MataPelajaran } from '../types/erapor';

interface MataPelajaranViewProps {
  mapelList: MataPelajaran[];
  onSaveMapelList: (next: MataPelajaran[]) => void;
  onOpenTp: (mapelId: string) => void;
}

export function MataPelajaranView({
  mapelList,
  onSaveMapelList,
  onOpenTp,
}: MataPelajaranViewProps) {
  const [search, setSearch] = useState('');
  const [filterKelompok, setFilterKelompok] = useState<'all' | 'Wajib' | 'Muatan Lokal'>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [kelompok, setKelompok] = useState<'Wajib' | 'Muatan Lokal'>('Wajib');
  const [kktp, setKktp] = useState<number>(75);
  const [urutan, setUrutan] = useState<number>(1);

  const sortedMapel = useMemo(
    () => [...mapelList].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama)),
    [mapelList]
  );

  const filteredMapel = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedMapel.filter((m) => {
      const matchKelompok = filterKelompok === 'all' || m.kelompok === filterKelompok;
      const matchSearch =
        !q || m.nama.toLowerCase().includes(q) || m.kode.toLowerCase().includes(q);
      return matchKelompok && matchSearch;
    });
  }, [sortedMapel, search, filterKelompok]);

  const totalWajib = mapelList.filter((m) => m.kelompok === 'Wajib').length;
  const totalMulok = mapelList.filter((m) => m.kelompok === 'Muatan Lokal').length;
  const totalTp = mapelList.reduce((acc, m) => acc + m.tpList.length, 0);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  };

  const openNew = () => {
    setEditingId(null);
    setKode('');
    setNama('');
    setKelompok('Wajib');
    setKktp(75);
    setUrutan(sortedMapel.length > 0 ? Math.max(...sortedMapel.map((m) => m.urutan)) + 1 : 1);
    setShowForm(true);
    setConfirmDeleteId(null);
  };

  const openEdit = (m: MataPelajaran) => {
    setEditingId(m.id);
    setKode(m.kode);
    setNama(m.nama);
    setKelompok(m.kelompok);
    setKktp(m.kktp);
    setUrutan(m.urutan);
    setShowForm(true);
    setConfirmDeleteId(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !nama.trim()) return;

    const cleanKode = kode.trim().toUpperCase();
    const cleanNama = nama.trim();
    const cleanKktp = Math.min(100, Math.max(0, Number(kktp) || 75));
    const cleanUrutan = Math.max(1, Number(urutan) || 1);

    if (editingId) {
      const next = mapelList.map((m) =>
        m.id === editingId
          ? {
              ...m,
              kode: cleanKode,
              nama: cleanNama,
              kelompok,
              kktp: cleanKktp,
              urutan: cleanUrutan,
            }
          : m
      );
      onSaveMapelList(next);
      flashNotice(`Mata pelajaran "${cleanNama}" berhasil diperbarui.`);
    } else {
      const newItem: MataPelajaran = {
        id: `mpl-${Date.now()}`,
        kode: cleanKode,
        nama: cleanNama,
        kelompok,
        urutan: cleanUrutan,
        kktp: cleanKktp,
        tpList: [],
      };
      onSaveMapelList([...mapelList, newItem]);
      flashNotice(`Mata pelajaran "${cleanNama}" berhasil ditambahkan.`);
    }

    setShowForm(false);
  };

  const handleDelete = (id: string) => {
    const target = mapelList.find((m) => m.id === id);
    const remaining = mapelList
      .filter((m) => m.id !== id)
      .sort((a, b) => a.urutan - b.urutan)
      .map((m, idx) => ({ ...m, urutan: idx + 1 }));
    onSaveMapelList(remaining);
    setConfirmDeleteId(null);
    if (target) {
      flashNotice(`Mata pelajaran "${target.nama}" telah dihapus.`);
    }
  };

  const handleMove = (id: string, direction: 'up' | 'down') => {
    const idx = sortedMapel.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sortedMapel.length) return;

    const reordered = [...sortedMapel];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const normalized = reordered.map((m, index) => ({
      ...m,
      urutan: index + 1,
    }));
    onSaveMapelList(normalized);
  };

  const canReorder = filterKelompok === 'all' && search.trim() === '';

  return (
    <div className="space-y-5">
      {/* Header & Summary Card */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
              Data Mata Pelajaran
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola daftar mata pelajaran, kelompok Wajib atau Muatan Lokal, batas KKTP, dan urutan tampil pada cetak rapor.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Tambah Mata Pelajaran
          </button>
        </div>

        {/* Summary Numbers */}
        <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 text-center">
          <div className="py-3 px-4">
            <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">{totalWajib}</p>
            <p className="text-[11px] font-medium text-slate-500">Mapel Wajib</p>
          </div>
          <div className="py-3 px-4">
            <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">{totalMulok}</p>
            <p className="text-[11px] font-medium text-slate-500">Muatan Lokal</p>
          </div>
          <div className="py-3 px-4">
            <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">{totalTp}</p>
            <p className="text-[11px] font-medium text-slate-500">Total TP Terdaftar</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `Semua (${mapelList.length})`],
                ['Wajib', `Wajib (${totalWajib})`],
                ['Muatan Lokal', `Muatan Lokal (${totalMulok})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterKelompok(val)}
                className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterKelompok === val
                    ? 'border-[#0f4494] bg-[#0f4494] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama mapel..."
              className="w-full rounded border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
            />
          </div>
        </div>

        {notice && (
          <div className="border-t border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        )}
      </div>

      {/* Add / Edit Modal Dialog */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingId ? 'Ubah Data Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perubahan langsung tersimpan ke database offline dan tampil di rapor &amp; leger.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode Mapel
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={kode}
                  onChange={(e) => setKode(e.target.value)}
                  placeholder="MTK"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelompok
                </label>
                <select
                  value={kelompok}
                  onChange={(e) => setKelompok(e.target.value as 'Wajib' | 'Muatan Lokal')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0f4494] focus:outline-none"
                >
                  <option value="Wajib">Wajib</option>
                  <option value="Muatan Lokal">Muatan Lokal</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Mata Pelajaran
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Bahasa Madura"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  KKTP (Batas Tuntas)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={kktp}
                  onChange={(e) => setKktp(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Urutan Rapor
                </label>
                <input
                  type="number"
                  min={1}
                  value={urutan}
                  onChange={(e) => setUrutan(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Mata Pelajaran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-x-auto p-4 sm:p-6">
        <table className="w-full border-collapse border border-slate-300 text-sm">
          <thead className="bg-[#0f4494] text-white">
            <tr>
              <th className="w-24 border border-white/25 px-3 py-2.5 text-center font-semibold">
                Urutan
              </th>
              <th className="w-24 border border-white/25 px-3 py-2.5 text-left font-semibold">
                Kode
              </th>
              <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                Nama Mata Pelajaran
              </th>
              <th className="w-32 border border-white/25 px-3 py-2.5 text-left font-semibold">
                Kelompok
              </th>
              <th className="w-20 border border-white/25 px-3 py-2.5 text-center font-semibold">
                KKTP
              </th>
              <th className="w-28 border border-white/25 px-3 py-2.5 text-center font-semibold">
                Kelola TP
              </th>
              <th className="w-32 border border-white/25 px-3 py-2.5 text-center font-semibold">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredMapel.map((m, idx) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="border border-slate-300 px-2 py-2 text-center">
                  <div className="inline-flex items-center gap-1">
                    <span className="w-5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                      {m.urutan}
                    </span>
                    {canReorder && (
                      <div className="inline-flex flex-col">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMove(m.id, 'up')}
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-25"
                          title="Geser ke atas"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filteredMapel.length - 1}
                          onClick={() => handleMove(m.id, 'down')}
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-25"
                          title="Geser ke bawah"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </td>
                <td className="border border-slate-300 px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                  {m.kode}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 font-medium text-slate-900">
                  {m.nama}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-xs text-slate-700">
                  {m.kelompok}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-center font-mono text-xs font-semibold text-slate-800 tabular-nums">
                  {m.kktp}
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => onOpenTp(m.id)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0f4494] hover:bg-[#0f4494] hover:text-white transition-colors whitespace-nowrap tabular-nums"
                  >
                    {m.tpList.length} TP
                  </button>
                </td>
                <td className="border border-slate-300 px-3 py-2.5 text-center">
                  {confirmDeleteId === m.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="rounded bg-red-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#0f4494] transition-colors cursor-pointer"
                        title="Ubah mata pelajaran"
                        aria-label={`Ubah ${m.nama}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(m.id)}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        title="Hapus mata pelajaran"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}

            {filteredMapel.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="border border-slate-300 px-4 py-10 text-center text-sm text-slate-500"
                >
                  Tidak ada mata pelajaran yang sesuai dengan pencarian atau filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
