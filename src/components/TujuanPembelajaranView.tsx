import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { mergeBankTpsIntoMapelList } from '../data/tpBankSd';
import type { Kelas, MataPelajaran, TujuanPembelajaran } from '../types/erapor';
import { getMapelForKelas } from '../utils/mapelHelpers';

function isManualTp(tp: TujuanPembelajaran): boolean {
  return /^tp-\d+$/.test(tp.id);
}

interface TujuanPembelajaranViewProps {
  kelasList: Kelas[];
  mapelList: MataPelajaran[];
  selectedKelasId?: string;
  onSelectKelas?: (kelasId: string) => void;
  initialMapelId?: string;
  isActivated?: boolean;
  onOpenActivation?: () => void;
  onSaveMapelList: (next: MataPelajaran[]) => void;
}

export function TujuanPembelajaranView({
  kelasList,
  mapelList,
  selectedKelasId,
  onSelectKelas,
  initialMapelId,
  isActivated = false,
  onOpenActivation,
  onSaveMapelList,
}: TujuanPembelajaranViewProps) {
  const hasRombel = kelasList.length > 0;
  const [fallbackTingkat, setFallbackTingkat] = useState<number>(1);
  const [internalKelasId, setInternalKelasId] = useState<string>(
    selectedKelasId && kelasList.some((k) => k.id === selectedKelasId)
      ? selectedKelasId
      : kelasList[0]?.id ?? ''
  );

  const activeKelasId =
    selectedKelasId && kelasList.some((k) => k.id === selectedKelasId)
      ? selectedKelasId
      : kelasList.some((k) => k.id === internalKelasId)
      ? internalKelasId
      : kelasList[0]?.id ?? '';

  const activeKelas = hasRombel
    ? kelasList.find((k) => k.id === activeKelasId) ?? kelasList[0]
    : undefined;
  const selectedTingkat = activeKelas ? activeKelas.tingkat : fallbackTingkat;
  const kelasLabel = activeKelas ? activeKelas.nama : `Kelas ${fallbackTingkat}`;

  const sortedMapel = useMemo(
    () =>
      activeKelas
        ? getMapelForKelas(mapelList, activeKelas.id)
        : [...mapelList].sort((a, b) => a.urutan - b.urutan),
    [mapelList, activeKelas]
  );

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
  const [aktifForm, setAktifForm] = useState(true);
  const [filterAktif, setFilterAktif] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleChangeKelas = (nextVal: string) => {
    if (hasRombel) {
      setInternalKelasId(nextVal);
      onSelectKelas?.(nextVal);
    } else {
      setFallbackTingkat(Number(nextVal));
    }
  };

  if (!activeMapel) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        {activeKelas
          ? `Belum ada mata pelajaran aktif untuk ${activeKelas.nama}. Tambahkan di menu Data Mata Pelajaran.`
          : 'Belum ada data mata pelajaran terdaftar.'}
      </div>
    );
  }

  const tpAllForTingkat = activeMapel.tpList.filter((t) => t.tingkat === selectedTingkat);
  const activeCount = tpAllForTingkat.filter((t) => t.aktif !== false).length;
  const inactiveCount = tpAllForTingkat.length - activeCount;

  const tpFiltered = tpAllForTingkat.filter((t) => {
    const isChecked = t.aktif !== false;
    const matchStatus =
      filterAktif === 'all' || (filterAktif === 'active' ? isChecked : !isChecked);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || t.kode.toLowerCase().includes(q) || t.deskripsi.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const isAllVisibleChecked =
    tpFiltered.length > 0 && tpFiltered.every((t) => t.aktif !== false);

  const isTpLocked = (tp: TujuanPembelajaran) => !isActivated && !isManualTp(tp);

  const handleToggleTp = (tp: TujuanPembelajaran) => {
    if (isTpLocked(tp)) {
      onOpenActivation?.();
      return;
    }
    onSaveMapelList(
      mapelList.map((m) => {
        if (m.id !== activeMapel.id) return m;
        return {
          ...m,
          tpList: m.tpList.map((t) =>
            t.id === tp.id ? { ...t, aktif: t.aktif === false ? true : false } : t
          ),
        };
      })
    );
  };

  const handleSetAllForTingkat = (nextAktif: boolean) => {
    if (!isActivated && nextAktif) {
      onOpenActivation?.();
      return;
    }
    onSaveMapelList(
      mapelList.map((m) => {
        if (m.id !== activeMapel.id) return m;
        return {
          ...m,
          tpList: m.tpList.map((t) =>
            t.tingkat === selectedTingkat && (isActivated || isManualTp(t))
              ? { ...t, aktif: nextAktif }
              : t
          ),
        };
      })
    );
    flashNotice(
      nextAktif
        ? `Semua TP ${activeMapel.nama} (${kelasLabel}) dicentang dan aktif di Input Nilai Rapor.`
        : `Semua centang TP ${activeMapel.nama} (${kelasLabel}) dikosongkan.`
    );
  };

  const handleLoadRefsCurrent = () => {
    if (!isActivated) {
      onOpenActivation?.();
      return;
    }
    const { nextList, addedCount } = mergeBankTpsIntoMapelList(mapelList, {
      mapelId: activeMapel.id,
      tingkat: selectedTingkat,
      autoCheckIfEmpty: true,
    });
    if (addedCount > 0) {
      onSaveMapelList(nextList);
      flashNotice(
        `${addedCount} referensi TP Kurikulum Merdeka ditambahkan untuk ${activeMapel.nama} (${kelasLabel}).`
      );
    } else {
      flashNotice(
        `Seluruh referensi TP untuk ${activeMapel.nama} (${kelasLabel}) sudah tersedia.`
      );
    }
  };

  const handleLoadRefsAll = () => {
    if (!isActivated) {
      onOpenActivation?.();
      return;
    }
    const { nextList, addedCount } = mergeBankTpsIntoMapelList(mapelList, {
      autoCheckIfEmpty: true,
    });
    if (addedCount > 0) {
      onSaveMapelList(nextList);
      flashNotice(
        `${addedCount} referensi TP Kurikulum Merdeka (Kelas 1–6) berhasil dimuat ke seluruh mata pelajaran.`
      );
    } else {
      flashNotice('Seluruh bank referensi TP Kelas 1–6 sudah lengkap.');
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setKode(`TP.${selectedTingkat}.${tpAllForTingkat.length + 1}`);
    setDeskripsi('');
    setAktifForm(true);
    setShowForm(true);
  };

  const openEdit = (tp: TujuanPembelajaran) => {
    setEditingId(tp.id);
    setKode(tp.kode);
    setDeskripsi(tp.deskripsi);
    setAktifForm(tp.aktif !== false);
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
              ? {
                  ...t,
                  kode: kode.trim() || t.kode,
                  deskripsi: deskripsi.trim(),
                  aktif: aktifForm,
                }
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
            kode: kode.trim() || `TP.${selectedTingkat}.${tpAllForTingkat.length + 1}`,
            deskripsi: deskripsi.trim(),
            aktif: aktifForm,
          },
        ],
      };
    });

    onSaveMapelList(nextMapelList);
    setShowForm(false);
    flashNotice(
      editingId
        ? 'Tujuan Pembelajaran berhasil diperbarui.'
        : 'Tujuan Pembelajaran baru berhasil ditambahkan.'
    );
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
      {/* Header & Filters */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
              Data Tujuan Pembelajaran (TP)
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Centang TP yang ingin dipakai — hanya TP yang dicentang yang akan muncul di menu <strong>Input Nilai Rapor</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadRefsAll}
            className={`inline-flex items-center gap-1.5 rounded border px-3.5 py-2 text-xs font-semibold whitespace-nowrap self-start sm:self-auto ${
              isActivated
                ? 'border-blue-200 bg-blue-50 text-[#0f4494] hover:bg-blue-100'
                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
            title={
              isActivated
                ? 'Tambahkan referensi TP Kurikulum Merdeka yang belum ada untuk Kelas 1–6'
                : 'Aktifkan terlebih dahulu untuk membuka bank TP Kelas 1–6'
            }
          >
            {isActivated ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {isActivated ? 'Muat Semua TP (Kelas 1–6)' : 'Aktifkan Bank TP (Kelas 1–6)'}
          </button>
        </div>

        {!isActivated && (
          <div className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50/90 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs text-amber-950">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                <strong>Bank Referensi TP Terkunci.</strong> Aktivasi lisensi perangkat diperlukan
                untuk melihat, mencentang, dan memuat seluruh daftar TP otomatis Kelas 1–6. Anda
                tetap dapat menambah TP manual lewat tombol <strong>Tambah TP</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenActivation?.()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0f4494] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Aktifkan Fitur
            </button>
          </div>
        )}

        <div className="divide-y divide-slate-200 px-6">
          <div className="grid grid-cols-1 items-center gap-2 py-3.5 sm:grid-cols-[180px_1fr]">
            <label htmlFor="tp-kelas" className="text-sm font-semibold text-slate-800">
              Pilih Kelas
            </label>
            <select
              id="tp-kelas"
              value={activeKelas ? activeKelas.id : String(fallbackTingkat)}
              onChange={(e) => handleChangeKelas(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {hasRombel
                ? kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))
                : [1, 2, 3, 4, 5, 6].map((t) => (
                    <option key={t} value={String(t)}>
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
              {sortedMapel.map((m) => {
                const allCount = m.tpList.filter((t) => t.tingkat === selectedTingkat).length;
                const checkedCount = m.tpList.filter(
                  (t) => t.tingkat === selectedTingkat && t.aktif !== false
                ).length;
                return (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({checkedCount}/{allCount} TP aktif)
                  </option>
                );
              })}
            </select>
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
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingId ? 'Ubah Tujuan Pembelajaran' : 'Tambah Tujuan Pembelajaran Baru'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeMapel.nama} · {kelasLabel}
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

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode TP</label>
                <input
                  type="text"
                  value={kode}
                  onChange={(e) => setKode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deskripsi Tujuan Pembelajaran
                </label>
                <textarea
                  rows={3}
                  required
                  autoFocus
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: memahami ide pokok dan ide pendukung pada teks informatif maupun teks narasi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f4494] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Tulis dengan huruf kecil di awal agar rapi saat digabung otomatis ke kalimat deskripsi rapor.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2.5 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={aktifForm}
                  onChange={(e) => setAktifForm(e.target.checked)}
                  className="h-4 w-4 accent-[#0f4494]"
                />
                <span>Langsung centang (tampilkan di menu Input Nilai Rapor)</span>
              </label>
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
                {editingId ? 'Simpan Perubahan' : 'Simpan TP'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main TP Bank Card */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 tabular-nums">
              {activeCount} / {tpAllForTingkat.length} TP dicentang
            </span>
            <span className="text-xs text-slate-500">
              {activeMapel.nama} · {kelasLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSetAllForTingkat(true)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              <CheckSquare className="h-3.5 w-3.5 text-[#0f4494]" />
              Centang Semua
            </button>
            <button
              type="button"
              onClick={() => handleSetAllForTingkat(false)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Square className="h-3.5 w-3.5 text-slate-500" />
              Kosongkan
            </button>
            <button
              type="button"
              onClick={handleLoadRefsCurrent}
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-[11px] font-semibold ${
                isActivated
                  ? 'border-blue-200 bg-white text-[#0f4494] hover:bg-blue-50'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {isActivated ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Muat Referensi
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 rounded bg-[#0f4494] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah TP
            </button>
          </div>
        </div>

        {/* Filter & Search Row */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50/70 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `Semua (${tpAllForTingkat.length})`],
                ['active', `Dicentang (${activeCount})`],
                ['inactive', `Belum Dicentang (${inactiveCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterAktif(val)}
                className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  filterAktif === val
                    ? 'border-[#0f4494] bg-[#0f4494] text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari deskripsi atau kode TP..."
              className="w-full rounded border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="p-4 sm:p-6 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead className="bg-[#0f4494] text-white">
              <tr>
                <th className="w-16 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1" title="Centang / kosongkan semua yang tampil">
                    <input
                      type="checkbox"
                      checked={isAllVisibleChecked}
                      onChange={(e) => {
                        if (!isActivated) {
                          onOpenActivation?.();
                          return;
                        }
                        const checked = e.target.checked;
                        const visibleIds = new Set(tpFiltered.map((t) => t.id));
                        onSaveMapelList(
                          mapelList.map((m) =>
                            m.id !== activeMapel.id
                              ? m
                              : {
                                  ...m,
                                  tpList: m.tpList.map((t) =>
                                    visibleIds.has(t.id) ? { ...t, aktif: checked } : t
                                  ),
                                }
                          )
                        );
                      }}
                      className="h-4 w-4 accent-white"
                    />
                  </label>
                </th>
                <th className="w-12 border border-white/25 px-3 py-2.5 text-center font-semibold">No</th>
                <th className="w-24 border border-white/25 px-3 py-2.5 text-left font-semibold">Kode</th>
                <th className="border border-white/25 px-3 py-2.5 text-left font-semibold">
                  Deskripsi Tujuan Pembelajaran
                </th>
                <th className="w-32 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Status
                </th>
                <th className="w-24 border border-white/25 px-3 py-2.5 text-center font-semibold">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {tpFiltered.map((tp, idx) => {
                const isChecked = tp.aktif !== false;
                const locked = isTpLocked(tp);
                return (
                  <tr
                    key={tp.id}
                    className={`transition-colors ${
                      locked
                        ? 'bg-slate-50/70 hover:bg-amber-50/40'
                        : isChecked
                        ? 'bg-blue-50/35 hover:bg-blue-50/60'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="border border-slate-300 px-3 py-2.5 text-center">
                      {locked ? (
                        <button
                          type="button"
                          onClick={() => onOpenActivation?.()}
                          title="Aktifkan untuk menggunakan referensi TP ini"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleTp(tp)}
                          aria-label={`Gunakan ${tp.kode} di Input Nilai Rapor`}
                          className="h-4 w-4 cursor-pointer accent-[#0f4494]"
                        />
                      )}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-center font-mono text-slate-600 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                      {tp.kode}
                    </td>
                    <td
                      className="border border-slate-300 px-3 py-2.5 text-slate-800 cursor-pointer"
                      onClick={() => handleToggleTp(tp)}
                    >
                      {locked ? (
                        <div className="flex items-center justify-between gap-3">
                          <span className="blur-[3px] select-none text-slate-500 line-clamp-1">
                            {tp.deskripsi}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold text-amber-800">
                            Klik untuk aktivasi
                          </span>
                        </div>
                      ) : (
                        tp.deskripsi
                      )}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-center">
                      {locked ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800 whitespace-nowrap">
                          <Lock className="h-3 w-3" />
                          Terkunci
                        </span>
                      ) : isChecked ? (
                        <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 whitespace-nowrap">
                          Aktif di Rapor
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-500 whitespace-nowrap">
                          Referensi
                        </span>
                      )}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-center">
                      <div className="inline-flex items-center gap-1">
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => openEdit(tp)}
                            className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#0f4494] transition-colors"
                            title="Ubah TP"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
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
                );
              })}
              {tpFiltered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-slate-300 px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {tpAllForTingkat.length === 0
                      ? `Belum ada TP untuk ${activeMapel.nama} ${kelasLabel}. Klik "Muat Referensi" atau "Tambah TP".`
                      : 'Tidak ada TP yang cocok dengan filter atau pencarian.'}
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
