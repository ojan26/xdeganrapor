import { FormEvent, useMemo, useState } from 'react';
import { CalendarDays, Check, Plus, Trash2, X } from 'lucide-react';
import {
  CatatanSiswa,
  NilaiRapor,
  SekolahInfo,
  SemesterPeriod,
  SemesterType,
} from '../types/erapor';

interface SemesterSwitcherProps {
  sekolah: SekolahInfo;
  nilai: NilaiRapor[];
  catatan: CatatanSiswa[];
  onSwitchSemester: (period: SemesterPeriod) => void;
  onAddSemester: (period: SemesterPeriod) => void;
  onRemoveSemester: (period: SemesterPeriod) => void;
}

const makeKey = (tahunAjaran: string, semester: SemesterType) =>
  `${tahunAjaran.trim()}__${semester}`;

const parseTahunAwal = (tahunAjaran: string): number => {
  const match = tahunAjaran.match(/(\d{4})/);
  return match ? Number(match[1]) : new Date().getFullYear();
};

const suggestNextPeriod = (
  periods: SemesterPeriod[],
  currentTahunAjaran: string,
  currentSemester: SemesterType
): { tahunAjaran: string; semester: SemesterType } => {
  const existing = new Set(periods.map((p) => makeKey(p.tahunAjaran, p.semester)));
  const otherSem: SemesterType = currentSemester === 'Ganjil' ? 'Genap' : 'Ganjil';
  if (!existing.has(makeKey(currentTahunAjaran, otherSem))) {
    return { tahunAjaran: currentTahunAjaran, semester: otherSem };
  }

  let startYear = parseTahunAwal(currentTahunAjaran);
  for (let i = 1; i <= 10; i++) {
    const candidate = `${startYear + i}/${startYear + i + 1}`;
    if (!existing.has(makeKey(candidate, 'Ganjil'))) {
      return { tahunAjaran: candidate, semester: 'Ganjil' };
    }
    if (!existing.has(makeKey(candidate, 'Genap'))) {
      return { tahunAjaran: candidate, semester: 'Genap' };
    }
  }
  return { tahunAjaran: `${startYear + 1}/${startYear + 2}`, semester: 'Ganjil' };
};

export function SemesterSwitcher({
  sekolah,
  nilai,
  catatan,
  onSwitchSemester,
  onAddSemester,
  onRemoveSemester,
}: SemesterSwitcherProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [newTahunAjaran, setNewTahunAjaran] = useState('');
  const [newSemester, setNewSemester] = useState<SemesterType>('Ganjil');
  const [newTanggalRapor, setNewTanggalRapor] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const { periods, recordCounts } = useMemo(() => {
    const map = new Map<string, SemesterPeriod>();
    const counts = new Map<string, { nilai: number; catatan: number }>();

    const register = (p: SemesterPeriod) => {
      const ta = p.tahunAjaran.trim();
      if (!ta) return;
      const key = makeKey(ta, p.semester);
      const prev = map.get(key);
      map.set(key, {
        tahunAjaran: ta,
        semester: p.semester,
        tanggalRapor: p.tanggalRapor || prev?.tanggalRapor,
      });
    };

    const bump = (ta: string, sem: SemesterType, kind: 'nilai' | 'catatan') => {
      const cleanTa = ta.trim();
      if (!cleanTa) return;
      register({ tahunAjaran: cleanTa, semester: sem });
      const key = makeKey(cleanTa, sem);
      const cur = counts.get(key) || { nilai: 0, catatan: 0 };
      cur[kind] += 1;
      counts.set(key, cur);
    };

    // Periode aktif + pasangan Ganjil/Genap tahun berjalan
    register({
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      tanggalRapor: sekolah.tanggalRapor,
    });
    register({ tahunAjaran: sekolah.tahunAjaran, semester: 'Ganjil' });
    register({ tahunAjaran: sekolah.tahunAjaran, semester: 'Genap' });

    // Daftar semester yang pernah ditambahkan pengguna
    for (const saved of sekolah.daftarSemester ?? []) {
      register(saved);
    }

    // Semua semester yang sudah memiliki data nilai / catatan
    for (const n of nilai) bump(n.tahunAjaran, n.semester, 'nilai');
    for (const c of catatan) bump(c.tahunAjaran, c.semester, 'catatan');

    const sorted = Array.from(map.values()).sort((a, b) => {
      const yearDiff = parseTahunAwal(b.tahunAjaran) - parseTahunAwal(a.tahunAjaran);
      if (yearDiff !== 0) return yearDiff;
      const taCompare = b.tahunAjaran.localeCompare(a.tahunAjaran);
      if (taCompare !== 0) return taCompare;
      if (a.semester === b.semester) return 0;
      return a.semester === 'Genap' ? -1 : 1;
    });

    return { periods: sorted, recordCounts: counts };
  }, [sekolah.tahunAjaran, sekolah.semester, sekolah.tanggalRapor, sekolah.daftarSemester, nilai, catatan]);

  const activeKey = makeKey(sekolah.tahunAjaran, sekolah.semester);

  const openModal = () => {
    const suggestion = suggestNextPeriod(periods, sekolah.tahunAjaran, sekolah.semester);
    setNewTahunAjaran(suggestion.tahunAjaran);
    setNewSemester(suggestion.semester);
    setNewTanggalRapor('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSelectChange = (key: string) => {
    const target = periods.find((p) => makeKey(p.tahunAjaran, p.semester) === key);
    if (target) {
      onSwitchSemester(target);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTa = newTahunAjaran.trim();
    if (!cleanTa || !/^\d{4}\s*\/\s*\d{4}$/.test(cleanTa)) {
      setErrorMsg('Format Tahun Ajaran harus seperti 2026/2027.');
      return;
    }
    const normalizedTa = cleanTa.replace(/\s+/g, '');
    setErrorMsg('');
    onAddSemester({
      tahunAjaran: normalizedTa,
      semester: newSemester,
      tanggalRapor: newTanggalRapor.trim() || undefined,
    });
    setModalOpen(false);
  };

  const isSavedRemovable = (p: SemesterPeriod) => {
    const key = makeKey(p.tahunAjaran, p.semester);
    if (key === activeKey) return false;
    const count = recordCounts.get(key);
    if (count && (count.nilai > 0 || count.catatan > 0)) return false;
    return (sekolah.daftarSemester ?? []).some(
      (s) => makeKey(s.tahunAjaran, s.semester) === key
    );
  };

  return (
    <>
      <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2 sm:pl-3 shrink-0">
        <label
          className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/90 px-2.5 py-1.5 text-xs text-amber-800 shrink-0"
          title="Ganti Tahun Ajaran / Semester aktif"
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="sr-only">Pilih semester aktif</span>
          <select
            value={activeKey}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="bg-transparent font-semibold text-amber-900 focus:outline-none cursor-pointer max-w-[138px] sm:max-w-[175px] truncate"
          >
            {periods.map((p) => {
              const key = makeKey(p.tahunAjaran, p.semester);
              return (
                <option key={key} value={key}>
                  {p.tahunAjaran} · {p.semester}
                </option>
              );
            })}
          </select>
        </label>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 transition-colors shrink-0"
          title="Tambah atau kelola semester"
          aria-label="Tambah atau kelola semester"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f0fe] text-[#0f4494]">
                  <CalendarDays className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Ganti &amp; Tambah Semester
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Nilai dan catatan tersimpan terpisah tiap semester
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Form Tambah Semester */}
              <form onSubmit={handleSubmit} className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Tambah Semester Baru
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tahun Ajaran
                    </label>
                    <input
                      type="text"
                      value={newTahunAjaran}
                      onChange={(e) => setNewTahunAjaran(e.target.value)}
                      placeholder="2027/2028"
                      autoFocus
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none focus:ring-2 focus:ring-[#0f4494]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Semester
                    </label>
                    <select
                      value={newSemester}
                      onChange={(e) => setNewSemester(e.target.value as SemesterType)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none focus:ring-2 focus:ring-[#0f4494]/15"
                    >
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Tanggal Rapor (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newTanggalRapor}
                    onChange={(e) => setNewTanggalRapor(e.target.value)}
                    placeholder="Contoh: 19 Desember 2027"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none focus:ring-2 focus:ring-[#0f4494]/15"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-rose-600">{errorMsg}</p>
                )}

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c3779] transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Tambah &amp; Aktifkan Semester
                </button>
              </form>

              {/* Daftar Semester Tersedia */}
              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Pilih Semester ({periods.length})
                </p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {periods.map((p) => {
                    const key = makeKey(p.tahunAjaran, p.semester);
                    const isActive = key === activeKey;
                    const count = recordCounts.get(key) || { nilai: 0, catatan: 0 };
                    const canRemove = isSavedRemovable(p);

                    return (
                      <div
                        key={key}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                          isActive
                            ? 'border-[#0f4494] bg-blue-50/80'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSwitchSemester(p);
                            setModalOpen(false);
                          }}
                          className="flex flex-1 items-center justify-between gap-2 text-left min-w-0"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              TA {p.tahunAjaran} · {p.semester}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {count.nilai > 0 || count.catatan > 0
                                ? `${count.nilai} nilai · ${count.catatan} catatan`
                                : 'Belum ada data nilai'}
                              {p.tanggalRapor ? ` · ${p.tanggalRapor}` : ''}
                            </p>
                          </div>
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4494] px-2.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                              <Check className="h-3 w-3" />
                              Aktif
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-[#0f4494] shrink-0">
                              Pilih
                            </span>
                          )}
                        </button>

                        {canRemove && (
                          <button
                            type="button"
                            onClick={() => onRemoveSemester(p)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                            title="Hapus semester kosong ini dari daftar"
                            aria-label={`Hapus semester ${p.tahunAjaran} ${p.semester}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
