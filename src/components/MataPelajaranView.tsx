import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type { Kelas, MataPelajaran } from '../types/erapor';
import {
  applySdPresetToKelas,
  copyMapelConfigFromKelas,
  formatMapelKelasScope,
  getMapelForKelas,
  getMapelKktpForKelas,
  getMapelUrutanForKelas,
  isMapelInKelas,
  setMapelActiveInKelas,
} from '../utils/mapelHelpers';

interface MataPelajaranViewProps {
  kelasList: Kelas[];
  mapelList: MataPelajaran[];
  selectedKelasId: string;
  onSelectKelas: (kelasId: string) => void;
  onSaveMapelList: (next: MataPelajaran[]) => void;
  onOpenTp: (mapelId: string) => void;
}

export function MataPelajaranView({
  kelasList,
  mapelList,
  selectedKelasId,
  onSelectKelas,
  onSaveMapelList,
  onOpenTp,
}: MataPelajaranViewProps) {
  const [showAllScope, setShowAllScope] = useState(false);
  const [search, setSearch] = useState('');
  const [filterKelompok, setFilterKelompok] = useState<'all' | 'Wajib' | 'Muatan Lokal'>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copySourceKelasId, setCopySourceKelasId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [kelompok, setKelompok] = useState<'Wajib' | 'Muatan Lokal'>('Wajib');
  const [kktp, setKktp] = useState<number>(75);
  const [urutan, setUrutan] = useState<number>(1);
  const [formKelasIds, setFormKelasIds] = useState<string[]>([]);

  const allKelasIds = useMemo(() => kelasList.map((k) => k.id), [kelasList]);
  const isAllScope = showAllScope || kelasList.length === 0;
  const activeKelas = isAllScope
    ? undefined
    : kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];

  const sortedMapel = useMemo(() => {
    if (activeKelas) {
      return getMapelForKelas(mapelList, activeKelas.id);
    }
    return [...mapelList].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama));
  }, [mapelList, activeKelas]);

  const inactiveMapelInClass = useMemo(() => {
    if (!activeKelas) return [];
    return mapelList
      .filter((m) => !isMapelInKelas(m, activeKelas.id))
      .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama));
  }, [mapelList, activeKelas]);

  const filteredMapel = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedMapel.filter((m) => {
      const matchKelompok = filterKelompok === 'all' || m.kelompok === filterKelompok;
      const matchSearch =
        !q || m.nama.toLowerCase().includes(q) || m.kode.toLowerCase().includes(q);
      return matchKelompok && matchSearch;
    });
  }, [sortedMapel, search, filterKelompok]);

  const totalWajib = sortedMapel.filter((m) => m.kelompok === 'Wajib').length;
  const totalMulok = sortedMapel.filter((m) => m.kelompok === 'Muatan Lokal').length;
  const totalTp = sortedMapel.reduce((acc, m) => acc + m.tpList.length, 0);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handleSelectScope = (nextScope: string) => {
    setConfirmDeleteId(null);
    if (nextScope === 'all') {
      setShowAllScope(true);
    } else {
      setShowAllScope(false);
      onSelectKelas(nextScope);
    }
  };

  const openNew = () => {
    setEditingId(null);
    setKode('');
    setNama('');
    setKelompok('Wajib');
    setKktp(75);
    setUrutan(sortedMapel.length > 0 ? Math.max(...sortedMapel.map((m) => m.urutan)) + 1 : 1);
    setFormKelasIds(activeKelas ? [activeKelas.id] : [...allKelasIds]);
    setShowForm(true);
    setConfirmDeleteId(null);
  };

  const openEdit = (m: MataPelajaran) => {
    const master = mapelList.find((item) => item.id === m.id) ?? m;
    setEditingId(master.id);
    setKode(master.kode);
    setNama(master.nama);
    setKelompok(master.kelompok);
    setKktp(activeKelas ? getMapelKktpForKelas(master, activeKelas.id) : master.kktp);
    setUrutan(activeKelas ? getMapelUrutanForKelas(master, activeKelas.id) : master.urutan);
    setFormKelasIds(master.kelasIds ? [...master.kelasIds] : [...allKelasIds]);
    setShowForm(true);
    setConfirmDeleteId(null);
  };

  const toggleFormKelas = (kelasId: string) => {
    setFormKelasIds((prev) =>
      prev.includes(kelasId) ? prev.filter((id) => id !== kelasId) : [...prev, kelasId]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !nama.trim()) return;

    const cleanKode = kode.trim().toUpperCase();
    const cleanNama = nama.trim();
    const cleanKktp = Math.min(100, Math.max(0, Number(kktp) || 75));
    const cleanUrutan = Math.max(1, Number(urutan) || 1);
    const normalizedKelasIds =
      kelasList.length === 0
        ? undefined
        : formKelasIds.length === allKelasIds.length &&
          allKelasIds.every((id) => formKelasIds.includes(id))
        ? undefined
        : formKelasIds;

    if (editingId) {
      const next = mapelList.map((m) => {
        if (m.id !== editingId) return m;
        const nextKktpMap = { ...(m.kktpPerKelas ?? {}) };
        const nextUrutanMap = { ...(m.urutanPerKelas ?? {}) };
        if (activeKelas) {
          nextKktpMap[activeKelas.id] = cleanKktp;
          nextUrutanMap[activeKelas.id] = cleanUrutan;
        }
        return {
          ...m,
          kode: cleanKode,
          nama: cleanNama,
          kelompok,
          kktp: activeKelas ? m.kktp : cleanKktp,
          urutan: activeKelas ? m.urutan : cleanUrutan,
          kelasIds: normalizedKelasIds,
          kktpPerKelas: Object.keys(nextKktpMap).length > 0 ? nextKktpMap : undefined,
          urutanPerKelas: Object.keys(nextUrutanMap).length > 0 ? nextUrutanMap : undefined,
        };
      });
      onSaveMapelList(next);
      flashNotice(
        activeKelas
          ? `Mata pelajaran "${cleanNama}" berhasil diperbarui untuk ${activeKelas.nama}.`
          : `Mata pelajaran "${cleanNama}" berhasil diperbarui.`
      );
    } else {
      const newItem: MataPelajaran = {
        id: `mpl-${Date.now()}`,
        kode: cleanKode,
        nama: cleanNama,
        kelompok,
        urutan: cleanUrutan,
        kktp: cleanKktp,
        tpList: [],
        kelasIds: normalizedKelasIds,
        kktpPerKelas: activeKelas ? { [activeKelas.id]: cleanKktp } : undefined,
        urutanPerKelas: activeKelas ? { [activeKelas.id]: cleanUrutan } : undefined,
      };
      onSaveMapelList([...mapelList, newItem]);
      flashNotice(
        activeKelas
          ? `Mata pelajaran "${cleanNama}" ditambahkan untuk ${activeKelas.nama}.`
          : `Mata pelajaran "${cleanNama}" berhasil ditambahkan.`
      );
    }

    setShowForm(false);
  };

  const handleRemoveFromClass = (mapelId: string) => {
    if (!activeKelas) return;
    const target = mapelList.find((m) => m.id === mapelId);
    const next = setMapelActiveInKelas(mapelList, mapelId, activeKelas.id, allKelasIds, false);
    onSaveMapelList(next);
    setConfirmDeleteId(null);
    if (target) {
      flashNotice(`"${target.nama}" dilepas dari ${activeKelas.nama} (tetap aman di kelas lain).`);
    }
  };

  const handleActivateInClass = (mapelId: string) => {
    if (!activeKelas) return;
    const target = mapelList.find((m) => m.id === mapelId);
    const nextOrder =
      sortedMapel.length > 0 ? Math.max(...sortedMapel.map((m) => m.urutan)) + 1 : 1;
    const next = setMapelActiveInKelas(mapelList, mapelId, activeKelas.id, allKelasIds, true).map(
      (m) => {
        if (m.id !== mapelId) return m;
        return {
          ...m,
          urutanPerKelas: { ...(m.urutanPerKelas ?? {}), [activeKelas.id]: nextOrder },
        };
      }
    );
    onSaveMapelList(next);
    if (target) {
      flashNotice(`"${target.nama}" diaktifkan di ${activeKelas.nama}.`);
    }
  };

  const handleDeletePermanent = (id: string) => {
    const target = mapelList.find((m) => m.id === id);
    const remaining = mapelList
      .filter((m) => m.id !== id)
      .sort((a, b) => a.urutan - b.urutan)
      .map((m, idx) => ({ ...m, urutan: idx + 1 }));
    onSaveMapelList(remaining);
    setConfirmDeleteId(null);
    if (target) {
      flashNotice(`Mata pelajaran "${target.nama}" telah dihapus permanen dari semua kelas.`);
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

    if (activeKelas) {
      const orderById = new Map(reordered.map((m, index) => [m.id, index + 1]));
      const next = mapelList.map((m) => {
        const newPos = orderById.get(m.id);
        if (!newPos) return m;
        return {
          ...m,
          urutanPerKelas: { ...(m.urutanPerKelas ?? {}), [activeKelas.id]: newPos },
        };
      });
      onSaveMapelList(next);
    } else {
      const orderById = new Map(reordered.map((m, index) => [m.id, index + 1]));
      const next = mapelList.map((m) => {
        const newPos = orderById.get(m.id);
        return newPos ? { ...m, urutan: newPos } : m;
      });
      onSaveMapelList(next);
    }
  };

  const handleCopyFromClass = () => {
    if (!activeKelas || !copySourceKelasId) return;
    const sourceKelas = kelasList.find((k) => k.id === copySourceKelasId);
    const next = copyMapelConfigFromKelas(
      mapelList,
      copySourceKelasId,
      activeKelas.id,
      allKelasIds
    );
    onSaveMapelList(next);
    setCopySourceKelasId('');
    if (sourceKelas) {
      flashNotice(
        `Susunan mapel, KKTP, dan urutan dari ${sourceKelas.nama} berhasil disalin ke ${activeKelas.nama}.`
      );
    }
  };

  const handleApplyPreset = () => {
    if (!activeKelas) return;
    const next = applySdPresetToKelas(mapelList, activeKelas, allKelasIds);
    onSaveMapelList(next);
    flashNotice(
      activeKelas.tingkat <= 2
        ? `Preset Fase A (Kelas 1–2) diterapkan ke ${activeKelas.nama}: IPAS & Bahasa Inggris dinonaktifkan.`
        : `Preset Fase B/C (Kelas 3–6) diterapkan ke ${activeKelas.nama}: seluruh mapel SD diaktifkan.`
    );
  };

  const otherClasses = kelasList.filter((k) => k.id !== activeKelas?.id);
  const canReorder = filterKelompok === 'all' && search.trim() === '';

  return (
    <div className="space-y-5">
      {/* Header & Class Tabs Card */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
              Data Mata Pelajaran Per Kelas
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Atur daftar mapel, batas KKTP, dan urutan tampil rapor secara terpisah untuk setiap kelas.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            {activeKelas ? `Tambah Mapel ${activeKelas.nama}` : 'Tambah Mata Pelajaran'}
          </button>
        </div>

        {/* Class Selector Tabs */}
        {kelasList.length > 0 && (
          <div className="border-b border-slate-200 bg-slate-50/80 px-6 py-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 mr-1 shrink-0">
                <Layers className="h-3.5 w-3.5 text-[#0f4494]" />
                Pilih Kelas:
              </span>
              {kelasList.map((k) => {
                const count = getMapelForKelas(mapelList, k.id).length;
                const active = activeKelas?.id === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => handleSelectScope(k.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0f4494] bg-[#0f4494] text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-blue-50 hover:border-blue-300'
                    }`}
                  >
                    <span>{k.nama}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleSelectScope('all')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isAllScope
                    ? 'border-[#0f4494] bg-[#0f4494] text-white shadow-xs'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Semua Kelas</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    isAllScope ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {mapelList.length}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Per-class quick tools */}
        {activeKelas && (
          <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-blue-50/40 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-700">
              Sedang mengatur mapel untuk{' '}
              <strong className="text-[#0f4494]">
                {activeKelas.nama} (Tingkat {activeKelas.tingkat} · Fase {activeKelas.fase})
              </strong>
              . Perubahan urutan, KKTP, atau lepas mapel tidak memengaruhi kelas lain.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleApplyPreset}
                className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0f4494] hover:bg-blue-50 transition-colors whitespace-nowrap"
                title={`Terapkan susunan mapel Kurikulum Merdeka untuk Kelas ${activeKelas.tingkat}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Preset Fase {activeKelas.fase}
              </button>

              {otherClasses.length > 0 && (
                <div className="inline-flex items-center gap-1">
                  <select
                    value={copySourceKelasId}
                    onChange={(e) => setCopySourceKelasId(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 focus:border-[#0f4494] focus:outline-none"
                  >
                    <option value="">Salin dari kelas...</option>
                    {otherClasses.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama} ({getMapelForKelas(mapelList, k.id).length} mapel)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!copySourceKelasId}
                    onClick={handleCopyFromClass}
                    className="inline-flex items-center gap-1 rounded bg-[#0f4494] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0b3473] disabled:opacity-40 whitespace-nowrap"
                  >
                    <Copy className="h-3 w-3" />
                    Salin
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Summary Numbers */}
        <div
          className={`grid divide-x divide-slate-200 border-b border-slate-200 text-center ${
            activeKelas ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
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
          {activeKelas && (
            <div className="py-3 px-4">
              <p className="font-mono text-lg font-bold text-amber-600 tabular-nums">
                {inactiveMapelInClass.length}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Tidak Aktif di Kelas Ini</p>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `Semua (${sortedMapel.length})`],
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
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingId ? 'Ubah Data Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeKelas
                    ? `KKTP & urutan disimpan khusus untuk ${activeKelas.nama}.`
                    : 'Perubahan langsung tersimpan ke database offline dan tampil di rapor & leger.'}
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
                  {activeKelas ? `KKTP ${activeKelas.nama}` : 'KKTP (Batas Tuntas)'}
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
                  {activeKelas ? `Urutan Rapor ${activeKelas.nama}` : 'Urutan Rapor'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={urutan}
                  onChange={(e) => setUrutan(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              {kelasList.length > 0 && (
                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-800">
                      Berlaku di Kelas
                    </label>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setFormKelasIds([...allKelasIds])}
                        className="text-[#0f4494] hover:underline"
                      >
                        Pilih Semua
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setFormKelasIds(activeKelas ? [activeKelas.id] : [])}
                        className="text-slate-600 hover:underline"
                      >
                        {activeKelas ? `Hanya ${activeKelas.nama}` : 'Kosongkan'}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {kelasList.map((k) => {
                      const checked = formKelasIds.includes(k.id);
                      return (
                        <label
                          key={k.id}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            checked
                              ? 'border-[#0f4494] bg-blue-50 text-[#0f4494]'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFormKelas(k.id)}
                            className="accent-[#0f4494]"
                          />
                          {k.nama}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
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
              {isAllScope && (
                <th className="w-44 border border-white/25 px-3 py-2.5 text-left font-semibold">
                  Cakupan Kelas
                </th>
              )}
              <th className="w-20 border border-white/25 px-3 py-2.5 text-center font-semibold">
                KKTP
              </th>
              <th className="w-28 border border-white/25 px-3 py-2.5 text-center font-semibold">
                Kelola TP
              </th>
              <th className="w-36 border border-white/25 px-3 py-2.5 text-center font-semibold">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredMapel.map((m, idx) => {
              const master = mapelList.find((item) => item.id === m.id) ?? m;
              return (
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
                  {isAllScope && (
                    <td className="border border-slate-300 px-3 py-2.5 text-xs text-slate-600">
                      {formatMapelKelasScope(master, kelasList)}
                    </td>
                  )}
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
                          onClick={() =>
                            activeKelas ? handleRemoveFromClass(m.id) : handleDeletePermanent(m.id)
                          }
                          className="rounded bg-red-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
                        >
                          {activeKelas ? 'Lepas' : 'Hapus'}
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
                          title={
                            activeKelas
                              ? `Lepas dari ${activeKelas.nama}`
                              : 'Hapus permanen dari semua kelas'
                          }
                        >
                          {activeKelas ? (
                            <Unlink className="h-4 w-4" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}

            {filteredMapel.length === 0 && (
              <tr>
                <td
                  colSpan={isAllScope ? 8 : 7}
                  className="border border-slate-300 px-4 py-10 text-center text-sm text-slate-500"
                >
                  {activeKelas
                    ? `Belum ada mata pelajaran aktif di ${activeKelas.nama}. Klik "Tambah Mapel ${activeKelas.nama}" atau aktifkan mapel dari daftar di bawah.`
                    : 'Tidak ada mata pelajaran yang sesuai dengan pencarian atau filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Inactive Mapel available to enable in this class */}
      {activeKelas && inactiveMapelInClass.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Mapel Tersedia dari Kelas Lain ({inactiveMapelInClass.length})
            </h2>
            <p className="text-[11px] text-amber-800 mt-0.5">
              Klik tombol <strong>Aktifkan</strong> untuk menambahkan mata pelajaran ini ke {activeKelas.nama} tanpa membuat data ganda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {inactiveMapelInClass.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleActivateInClass(m.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-[#0f4494] hover:bg-blue-50 hover:text-[#0f4494] transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#0f4494]" />
                <span className="font-mono text-[11px] font-bold">{m.kode}</span>
                <span>{m.nama}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
