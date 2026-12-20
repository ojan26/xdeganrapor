import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CatatanSiswa,
  Kelas,
  KokurikulerDetail,
  KokurikulerPredikat,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import {
  KOKURIKULER_BANK_SD,
  KOKURIKULER_KATEGORI_LIST,
  type KokurikulerKategori,
  type KokurikulerKegiatanRef,
} from '../data/kokurikulerBankSd';
import { buildCatatanId } from '../utils/gradeHelpers';
import {
  DEFAULT_DIMENSI_AKTIF,
  DEFAULT_KOKURIKULER_KEGIATAN,
  KOKURIKULER_DIMENSI_LIST,
  KOKURIKULER_PREDIKAT_META,
  downloadKokurikulerExcelTemplate,
  exportKokurikulerRekapExcel,
  generateKokurikulerDeskripsi,
  getOverallPredikat,
  importKokurikulerFromExcelFile,
} from '../utils/kokurikulerHelpers';

const STORAGE_KEY_CHECKED = 'erapor_kokurikuler_checked_v1';
const STORAGE_KEY_CUSTOM = 'erapor_kokurikuler_custom_v1';

const DIMENSI_KODE_MAP = new Map(KOKURIKULER_DIMENSI_LIST.map((d) => [d.id, d.kode]));

function readCheckedMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHECKED);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCheckedForKelas(kelasId: string, ids: string[]): void {
  try {
    const map = readCheckedMap();
    map[kelasId] = ids;
    localStorage.setItem(STORAGE_KEY_CHECKED, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function readCustomKegiatanList(): KokurikulerKegiatanRef[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomKegiatanList(items: KokurikulerKegiatanRef[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function inferCheckedIdsFromTema(
  tema: string,
  tingkat: number,
  bank: KokurikulerKegiatanRef[]
): string[] {
  const parts = tema
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return [];
  const matched: string[] = [];
  for (const part of parts) {
    const exactSameGrade = bank.find(
      (item) => item.tingkat === tingkat && item.judul.trim().toLowerCase() === part
    );
    const exactAnyGrade = bank.find((item) => item.judul.trim().toLowerCase() === part);
    const hit = exactSameGrade ?? exactAnyGrade;
    if (hit && !matched.includes(hit.id)) {
      matched.push(hit.id);
    }
  }
  return matched;
}

export type KokurikulerMode = 'input' | 'import' | 'deskripsi';

interface KokurikulerViewProps {
  mode: KokurikulerMode;
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  catatanList: CatatanSiswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveCatatanList: (next: CatatanSiswa[]) => void;
  onNavigateMode: (mode: KokurikulerMode) => void;
  isActivated?: boolean;
  onOpenActivation?: () => void;
}

const PREDIKAT_OPTIONS: KokurikulerPredikat[] = ['SB', 'B', 'C', 'PB'];

export function KokurikulerView({
  mode,
  sekolah,
  kelasList,
  siswaList,
  catatanList,
  selectedKelasId,
  onSelectKelas,
  onSaveCatatanList,
  onNavigateMode,
  isActivated = false,
  onOpenActivation,
}: KokurikulerViewProps) {
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const studentsInClass = useMemo(
    () => (activeKelas ? siswaList.filter((s) => s.kelasId === activeKelas.id) : []),
    [activeKelas, siswaList]
  );

  // Detect default kegiatan & active dimensions from existing records in this class
  const initialConfig = useMemo(() => {
    for (const s of studentsInClass) {
      const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
      const found = catatanList.find((c) => c.id === catId);
      if (found?.kokurikulerDetail) {
        return {
          kegiatan: found.kokurikulerDetail.kegiatan || DEFAULT_KOKURIKULER_KEGIATAN,
          dimensiAktif:
            found.kokurikulerDetail.dimensiAktif.length > 0
              ? found.kokurikulerDetail.dimensiAktif
              : DEFAULT_DIMENSI_AKTIF,
        };
      }
    }
    return {
      kegiatan: DEFAULT_KOKURIKULER_KEGIATAN,
      dimensiAktif: DEFAULT_DIMENSI_AKTIF,
    };
  }, [studentsInClass, catatanList, sekolah.tahunAjaran, sekolah.semester]);

  const [kegiatanTema, setKegiatanTema] = useState<string>(initialConfig.kegiatan);
  const [dimensiAktif, setDimensiAktif] = useState<string[]>(initialConfig.dimensiAktif);

  // Bank kegiatan kokurikuler (mode centang)
  const [customKegiatanList, setCustomKegiatanList] = useState<KokurikulerKegiatanRef[]>(() =>
    readCustomKegiatanList()
  );
  const allKegiatanBank = useMemo(
    () => [...customKegiatanList, ...KOKURIKULER_BANK_SD],
    [customKegiatanList]
  );

  const [checkedKegiatanIds, setCheckedKegiatanIds] = useState<string[]>(() => {
    if (!activeKelas) return [];
    const saved = readCheckedMap()[activeKelas.id];
    const bank = [...readCustomKegiatanList(), ...KOKURIKULER_BANK_SD];
    if (Array.isArray(saved)) {
      const validSet = new Set(bank.map((i) => i.id));
      return saved.filter((id) => validSet.has(id));
    }
    return inferCheckedIdsFromTema(initialConfig.kegiatan, activeKelas.tingkat, bank);
  });

  const [showKegiatanBank, setShowKegiatanBank] = useState<boolean>(true);
  const [showAllKelasBank, setShowAllKelasBank] = useState<boolean>(false);
  const [kegiatanKategoriFilter, setKegiatanKategoriFilter] = useState<'all' | KokurikulerKategori>(
    'all'
  );
  const [kegiatanSearch, setKegiatanSearch] = useState<string>('');
  const [newCustomJudul, setNewCustomJudul] = useState<string>('');
  const [newCustomKategori, setNewCustomKategori] = useState<KokurikulerKategori>('Karakter & Sosial');
  const [newCustomDeskripsi, setNewCustomDeskripsi] = useState<string>('');

  useEffect(() => {
    setKegiatanTema(initialConfig.kegiatan);
    setDimensiAktif(initialConfig.dimensiAktif);
    if (activeKelas) {
      const saved = readCheckedMap()[activeKelas.id];
      if (Array.isArray(saved)) {
        const validSet = new Set(allKegiatanBank.map((i) => i.id));
        setCheckedKegiatanIds(saved.filter((id) => validSet.has(id)));
      } else {
        setCheckedKegiatanIds(
          inferCheckedIdsFromTema(initialConfig.kegiatan, activeKelas.tingkat, allKegiatanBank)
        );
      }
    }
    // Sync when active class changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKelas?.id]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'filled' | 'empty'>('all');
  const [massTemplate, setMassTemplate] = useState(
    'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan melalui kegiatan kokurikuler {kegiatan}. Ananda aktif berpartisipasi, mampu bekerja sama dengan teman, dan menunjukkan sikap santun.'
  );
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedKegiatanItems = useMemo(() => {
    const map = new Map(allKegiatanBank.map((item) => [item.id, item]));
    return checkedKegiatanIds
      .map((id) => map.get(id))
      .filter((item): item is KokurikulerKegiatanRef => Boolean(item));
  }, [allKegiatanBank, checkedKegiatanIds]);

  const classBankCount = useMemo(
    () =>
      activeKelas
        ? allKegiatanBank.filter((item) => item.tingkat === activeKelas.tingkat).length
        : 0,
    [allKegiatanBank, activeKelas]
  );

  const filteredKegiatanBank = useMemo(() => {
    const q = kegiatanSearch.trim().toLowerCase();
    return allKegiatanBank.filter((item) => {
      if (!showAllKelasBank && activeKelas && item.tingkat !== activeKelas.tingkat) {
        return false;
      }
      if (kegiatanKategoriFilter !== 'all' && item.kategori !== kegiatanKategoriFilter) {
        return false;
      }
      if (
        q &&
        !item.judul.toLowerCase().includes(q) &&
        !item.deskripsiSingkat.toLowerCase().includes(q) &&
        !item.kategori.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allKegiatanBank, showAllKelasBank, activeKelas, kegiatanKategoriFilter, kegiatanSearch]);

  const applyCheckedIds = (nextIds: string[], bankOverride?: KokurikulerKegiatanRef[]) => {
    const bank = bankOverride ?? allKegiatanBank;
    setCheckedKegiatanIds(nextIds);
    if (activeKelas) {
      saveCheckedForKelas(activeKelas.id, nextIds);
    }
    const map = new Map(bank.map((i) => [i.id, i]));
    const titles = nextIds
      .map((id) => map.get(id)?.judul)
      .filter((t): t is string => Boolean(t));
    setKegiatanTema(titles.join(', '));
  };

  const handleToggleKegiatan = (id: string) => {
    const exists = checkedKegiatanIds.includes(id);
    const nextIds = exists
      ? checkedKegiatanIds.filter((itemId) => itemId !== id)
      : [...checkedKegiatanIds, id];
    applyCheckedIds(nextIds);
  };

  const handleCheckAllFiltered = () => {
    const nextSet = new Set(checkedKegiatanIds);
    for (const item of filteredKegiatanBank) {
      nextSet.add(item.id);
    }
    applyCheckedIds(Array.from(nextSet));
  };

  const handleClearCheckedKegiatan = () => {
    applyCheckedIds([]);
  };

  const handleApplySuggestedDimensi = () => {
    if (selectedKegiatanItems.length === 0) return;
    const suggestedSet = new Set<string>();
    for (const item of selectedKegiatanItems) {
      for (const dimId of item.dimensiDisarankan) {
        suggestedSet.add(dimId);
      }
    }
    const ordered = KOKURIKULER_DIMENSI_LIST.map((d) => d.id).filter((id) =>
      suggestedSet.has(id)
    );
    if (ordered.length > 0) {
      setDimensiAktif(ordered);
      const codes = ordered.map((id) => DIMENSI_KODE_MAP.get(id) ?? id).join(', ');
      setNotice({
        type: 'ok',
        text: `Dimensi Profil Lulusan disarankan (${codes}) diterapkan otomatis berdasarkan ${selectedKegiatanItems.length} kegiatan yang dicentang.`,
      });
    }
  };

  const handleAddCustomKegiatan = (e: React.FormEvent) => {
    e.preventDefault();
    const judul = newCustomJudul.trim();
    if (!judul || !activeKelas) return;
    const newItem: KokurikulerKegiatanRef = {
      id: `kok-custom-${Date.now()}`,
      tingkat: activeKelas.tingkat,
      judul,
      kategori: newCustomKategori,
      deskripsiSingkat:
        newCustomDeskripsi.trim() || `Kegiatan kokurikuler tambahan untuk ${activeKelas.nama}.`,
      dimensiDisarankan: [...dimensiAktif],
      isCustom: true,
    };
    const nextCustom = [newItem, ...customKegiatanList];
    const nextBank = [...nextCustom, ...KOKURIKULER_BANK_SD];
    setCustomKegiatanList(nextCustom);
    saveCustomKegiatanList(nextCustom);
    setNewCustomJudul('');
    setNewCustomDeskripsi('');
    applyCheckedIds([...checkedKegiatanIds, newItem.id], nextBank);
    setNotice({
      type: 'ok',
      text: `Kegiatan "${judul}" ditambahkan ke ${activeKelas.nama} dan langsung dicentang.`,
    });
  };

  const handleDeleteCustomKegiatan = (id: string) => {
    const target = customKegiatanList.find((c) => c.id === id);
    const nextCustom = customKegiatanList.filter((c) => c.id !== id);
    const nextBank = [...nextCustom, ...KOKURIKULER_BANK_SD];
    setCustomKegiatanList(nextCustom);
    saveCustomKegiatanList(nextCustom);
    if (checkedKegiatanIds.includes(id)) {
      applyCheckedIds(
        checkedKegiatanIds.filter((cid) => cid !== id),
        nextBank
      );
    }
    if (target) {
      setNotice({
        type: 'ok',
        text: `Kegiatan kustom "${target.judul}" dihapus.`,
      });
    }
  };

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

  const activeDimensiList = useMemo(
    () => KOKURIKULER_DIMENSI_LIST.filter((d) => dimensiAktif.includes(d.id)),
    [dimensiAktif]
  );

  const upsertMany = (updates: CatatanSiswa[]) => {
    const map = new Map(catatanList.map((c) => [c.id, c]));
    const now = new Date().toISOString();
    for (const item of updates) {
      map.set(item.id, { ...item, updatedAt: now });
    }
    onSaveCatatanList(Array.from(map.values()));
  };

  const handleToggleDimensi = (dimId: string) => {
    setDimensiAktif((prev) => {
      if (prev.includes(dimId)) {
        if (prev.length === 1) return prev; // Keep at least 1 active dimension
        return prev.filter((id) => id !== dimId);
      }
      const nextSet = new Set([...prev, dimId]);
      return KOKURIKULER_DIMENSI_LIST.map((d) => d.id).filter((id) => nextSet.has(id));
    });
  };

  const handleSetStudentDimensi = (
    siswaId: string,
    dimId: string,
    predikat: KokurikulerPredikat
  ) => {
    const cat = getOrCreateCatatan(siswaId);
    const nextDetail: KokurikulerDetail = {
      kegiatan: kegiatanTema.trim() || cat.kokurikulerDetail?.kegiatan || DEFAULT_KOKURIKULER_KEGIATAN,
      dimensiAktif,
      nilaiDimensi: {
        ...(cat.kokurikulerDetail?.nilaiDimensi ?? {}),
        [dimId]: predikat,
      },
    };
    upsertMany([
      {
        ...cat,
        kokurikulerDetail: nextDetail,
        kokurikuler: generateKokurikulerDeskripsi(nextDetail),
      },
    ]);
  };

  const handleBulkSetDimensi = (dimId: string, predikat: KokurikulerPredikat) => {
    const updates = studentsInClass.map((s) => {
      const cat = getOrCreateCatatan(s.id);
      const nextDetail: KokurikulerDetail = {
        kegiatan: kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN,
        dimensiAktif,
        nilaiDimensi: {
          ...(cat.kokurikulerDetail?.nilaiDimensi ?? {}),
          [dimId]: predikat,
        },
      };
      return {
        ...cat,
        kokurikulerDetail: nextDetail,
        kokurikuler: generateKokurikulerDeskripsi(nextDetail),
      };
    });
    upsertMany(updates);
    const dimName = KOKURIKULER_DIMENSI_LIST.find((d) => d.id === dimId)?.kode ?? dimId;
    setNotice({
      type: 'ok',
      text: `Nilai ${predikat} (${KOKURIKULER_PREDIKAT_META[predikat].label}) diterapkan pada dimensi ${dimName} untuk semua siswa ${activeKelas?.nama ?? ''}.`,
    });
  };

  const handleGenerateAllDescriptions = () => {
    const updates = studentsInClass.map((s) => {
      const cat = getOrCreateCatatan(s.id);
      const nilaiDimensi: Record<string, KokurikulerPredikat> = {
        ...(cat.kokurikulerDetail?.nilaiDimensi ?? {}),
      };
      for (const dimId of dimensiAktif) {
        if (!nilaiDimensi[dimId]) {
          nilaiDimensi[dimId] = 'B';
        }
      }
      const nextDetail: KokurikulerDetail = {
        kegiatan: kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN,
        dimensiAktif,
        nilaiDimensi,
      };
      return {
        ...cat,
        kokurikulerDetail: nextDetail,
        kokurikuler: generateKokurikulerDeskripsi(nextDetail),
      };
    });
    upsertMany(updates);
    setNotice({
      type: 'ok',
      text: `Deskripsi kokurikuler berhasil disusun otomatis untuk ${updates.length} siswa di ${activeKelas?.nama ?? ''} dan langsung terhubung ke Cetak Rapor.`,
    });
  };

  const handleUpdateDeskripsi = (siswaId: string, text: string) => {
    const cat = getOrCreateCatatan(siswaId);
    upsertMany([{ ...cat, kokurikuler: text }]);
  };

  const handleRegenerateSingle = (siswaId: string) => {
    const cat = getOrCreateCatatan(siswaId);
    const detail: KokurikulerDetail = cat.kokurikulerDetail ?? {
      kegiatan: kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN,
      dimensiAktif,
      nilaiDimensi: Object.fromEntries(dimensiAktif.map((id) => [id, 'B' as KokurikulerPredikat])),
    };
    upsertMany([
      {
        ...cat,
        kokurikulerDetail: detail,
        kokurikuler: generateKokurikulerDeskripsi(detail),
      },
    ]);
  };

  const handleApplyMassTemplate = (onlyEmpty: boolean) => {
    const updates: CatatanSiswa[] = [];
    let count = 0;
    for (const s of studentsInClass) {
      const cat = getOrCreateCatatan(s.id);
      if (onlyEmpty && cat.kokurikuler && cat.kokurikuler.trim().length > 0) continue;
      const text = massTemplate
        .replace(/\{kegiatan\}/gi, kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN)
        .replace(/\{nama\}/gi, s.nama);
      updates.push({ ...cat, kokurikuler: text });
      count++;
    }
    if (updates.length > 0) upsertMany(updates);
    setNotice({
      type: 'ok',
      text:
        count > 0
          ? `Template deskripsi diterapkan ke ${count} siswa di ${activeKelas?.nama ?? ''}.`
          : 'Semua siswa sudah memiliki deskripsi kokurikuler.',
    });
  };

  const handleDownloadTemplate = () => {
    if (!activeKelas) return;
    downloadKokurikulerExcelTemplate(
      sekolah,
      activeKelas,
      studentsInClass,
      catatanList,
      kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN,
      dimensiAktif
    );
    setNotice({
      type: 'ok',
      text: `Template Excel Nilai Kokurikuler (${activeKelas.nama}) berhasil diunduh.`,
    });
  };

  const handleExportRekap = () => {
    if (!activeKelas) return;
    exportKokurikulerRekapExcel(sekolah, activeKelas, studentsInClass, catatanList);
    setNotice({
      type: 'ok',
      text: `Rekap Excel Nilai Kokurikuler (${activeKelas.nama}) berhasil diunduh.`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setNotice(null);
    try {
      const { nextList, imported, skipped } = await importKokurikulerFromExcelFile(
        file,
        sekolah,
        siswaList,
        catatanList,
        kegiatanTema.trim() || DEFAULT_KOKURIKULER_KEGIATAN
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
          text: `Berhasil mengimpor nilai & deskripsi kokurikuler untuk ${imported} siswa${skippedMsg}.`,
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

  const filledCount = useMemo(
    () =>
      studentsInClass.filter((s) => {
        const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
        const cat = catatanList.find((c) => c.id === catId);
        return Boolean(cat?.kokurikuler && cat.kokurikuler.trim().length > 0);
      }).length,
    [studentsInClass, catatanList, sekolah.tahunAjaran, sekolah.semester]
  );

  const visibleStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentsInClass.filter((s) => {
      if (
        q &&
        !s.nama.toLowerCase().includes(q) &&
        !(s.nis || '').toLowerCase().includes(q) &&
        !(s.nisn || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (mode === 'deskripsi' && statusFilter !== 'all') {
        const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
        const cat = catatanList.find((c) => c.id === catId);
        const hasDesc = Boolean(cat?.kokurikuler && cat.kokurikuler.trim().length > 0);
        if (statusFilter === 'filled' && !hasDesc) return false;
        if (statusFilter === 'empty' && hasDesc) return false;
      }
      return true;
    });
  }, [studentsInClass, searchQuery, mode, statusFilter, catatanList, sekolah.tahunAjaran, sekolah.semester]);

  if (!activeKelas) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-slate-400" />
        Belum ada kelas terdaftar. Tambahkan kelas terlebih dahulu di menu <strong>Profile</strong>.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Sub-navigation Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {mode === 'input'
                ? 'Input Nilai Kokurikuler'
                : mode === 'import'
                ? 'Import Nilai Kokurikuler'
                : 'Deskripsi Kokurikuler'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {activeKelas.nama} · Semester {sekolah.semester} {sekolah.tahunAjaran} ·{' '}
              <strong className="text-[#0f4494]">
                {filledCount}/{studentsInClass.length}
              </strong>{' '}
              siswa sudah memiliki deskripsi rapor
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeKelas.id}
              onChange={(e) => onSelectKelas(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#0f4494] focus:outline-none"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode Switcher Pills */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
          {(
            [
              { id: 'input', label: 'Input Nilai Kokurikuler' },
              { id: 'import', label: 'Import Nilai Kokurikuler' },
              { id: 'deskripsi', label: 'Deskripsi Kokurikuler' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigateMode(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                mode === tab.id
                  ? 'bg-[#0f4494] text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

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

      {/* MODE 1: INPUT NILAI KOKURIKULER */}
      {mode === 'input' && (
        <div className="space-y-4">
          {/* Kegiatan & Active Dimensi Picker */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Nama Kegiatan / Tema Kokurikuler Semester Ini
                </span>
                <input
                  type="text"
                  value={kegiatanTema}
                  onChange={(e) => setKegiatanTema(e.target.value)}
                  placeholder="Centang pilihan di bawah atau ketik manual, contoh: Pohon Persahabatan..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowKegiatanBank((prev) => !prev)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                    isActivated
                      ? 'border-blue-200 bg-blue-50 text-[#0f4494] hover:bg-blue-100'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {isActivated ? (
                    <BookOpen className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  {showKegiatanBank
                    ? 'Sembunyikan Bank Kegiatan'
                    : isActivated
                    ? 'Pilih dari Bank Kegiatan'
                    : 'Bank Kegiatan (Terkunci)'}
                  {showKegiatanBank ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAllDescriptions}
                  disabled={studentsInClass.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Susun Deskripsi Semua Siswa
                </button>
              </div>
            </div>

            {/* Selected Kegiatan Removable Chips */}
            {selectedKegiatanItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/50 px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#0f4494]">
                  {selectedKegiatanItems.length} kegiatan dicentang:
                </span>
                {selectedKegiatanItems.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 shadow-2xs"
                  >
                    <span>{item.judul}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleKegiatan(item.id)}
                      aria-label={`Hapus pilihan ${item.judul}`}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleApplySuggestedDimensi}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0f4494] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0b3473]"
                  >
                    <Wand2 className="h-3 w-3" />
                    Terapkan Dimensi Disarankan
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCheckedKegiatan}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-rose-200 hover:text-rose-700"
                  >
                    Kosongkan Pilihan
                  </button>
                </div>
              </div>
            )}

            {/* Collapsible Checkbox-Mode Bank Kegiatan Kokurikuler (Kelas 1–6) */}
            {showKegiatanBank && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <CheckSquare className="h-4 w-4 text-[#0f4494]" />
                      Bank Kegiatan Kokurikuler SD (Mode Centang)
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setShowAllKelasBank(false)}
                        className={`rounded-md px-2.5 py-1 transition-colors ${
                          !showAllKelasBank
                            ? 'bg-[#0f4494] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Kelas {activeKelas.tingkat} ({classBankCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAllKelasBank(true)}
                        className={`rounded-md px-2.5 py-1 transition-colors ${
                          showAllKelasBank
                            ? 'bg-[#0f4494] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Semua Kelas 1–6 ({allKegiatanBank.length})
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px] sm:flex-none">
                      <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={kegiatanSearch}
                        onChange={(e) => setKegiatanSearch(e.target.value)}
                        placeholder="Cari kegiatan atau deskripsi..."
                        className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isActivated) {
                          onOpenActivation?.();
                          return;
                        }
                        handleCheckAllFiltered();
                      }}
                      disabled={filteredKegiatanBank.length === 0}
                      className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0f4494] hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      Centang ({filteredKegiatanBank.length})
                    </button>
                    {checkedKegiatanIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCheckedKegiatan}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:border-rose-200 hover:text-rose-700 whitespace-nowrap"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setKegiatanKategoriFilter('all')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      kegiatanKategoriFilter === 'all'
                        ? 'bg-slate-800 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Semua Kategori
                  </button>
                  {KOKURIKULER_KATEGORI_LIST.map((kat) => (
                    <button
                      key={kat}
                      type="button"
                      onClick={() => setKegiatanKategoriFilter(kat)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        kegiatanKategoriFilter === kat
                          ? 'bg-[#0f4494] text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {kat}
                    </button>
                  ))}
                </div>

                {!isActivated && (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5 text-xs text-amber-950">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <p className="leading-relaxed">
                        <strong>120 Pilihan Kegiatan Kokurikuler SD Terkunci.</strong> Aktifkan
                        dengan kode lisensi perangkat untuk membuka &amp; mencentang seluruh referensi
                        Kelas 1–6. Anda tetap bebas mengetik tema manual atau menambah kegiatan
                        sendiri di bawah.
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

                {/* Checkbox Activity Grid (Locked preview when not activated) */}
                <div className="relative">
                  <div
                    className={`max-h-[380px] overflow-y-auto pr-1 ${
                      !isActivated ? 'blur-[3px] pointer-events-none select-none opacity-65' : ''
                    }`}
                  >
                    {filteredKegiatanBank.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                        {filteredKegiatanBank.map((item) => {
                          const isChecked = checkedKegiatanIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                                isChecked
                                  ? 'border-[#0f4494] bg-blue-50/60 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50/60'
                              }`}
                            >
                              <input
                                type="checkbox"
                                id={`keg-chk-${item.id}`}
                                checked={isChecked}
                                onChange={() => {
                                  if (!isActivated && !item.isCustom) {
                                    onOpenActivation?.();
                                    return;
                                  }
                                  handleToggleKegiatan(item.id);
                                }}
                                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#0f4494]"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-start justify-between gap-1.5">
                                  <label
                                    htmlFor={`keg-chk-${item.id}`}
                                    className="cursor-pointer text-xs font-semibold leading-snug text-slate-900"
                                  >
                                    {item.judul}
                                  </label>
                                  {item.isCustom && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCustomKegiatan(item.id)}
                                      title="Hapus kegiatan kustom"
                                      className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                                <p className="text-[11px] leading-snug text-slate-600 line-clamp-2">
                                  {item.deskripsiSingkat}
                                </p>
                                <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
                                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-medium text-slate-600">
                                    {item.kategori}
                                  </span>
                                  {(showAllKelasBank || item.isCustom) && (
                                    <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-semibold text-[#0f4494]">
                                      {item.isCustom ? 'Kustom' : `Kelas ${item.tingkat}`}
                                    </span>
                                  )}
                                  <span className="font-mono font-semibold text-slate-500">
                                    {item.dimensiDisarankan
                                      .map((dId) => DIMENSI_KODE_MAP.get(dId) ?? dId)
                                      .join(', ')}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center text-xs text-slate-500">
                        Tidak ada kegiatan yang cocok dengan pencarian atau filter kategori.
                      </div>
                    )}
                  </div>

                  {!isActivated && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/35 p-4">
                      <div className="max-w-sm rounded-2xl border border-slate-200 bg-white/95 p-5 text-center shadow-lg space-y-3">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Daftar Kegiatan Terkunci
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            Masukkan kode aktivasi perangkat untuk membuka &amp; mencentang 120 pilihan
                            kegiatan kokurikuler SD (Kelas 1–6).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenActivation?.()}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Aktivasi Sekarang
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Inline Add Custom Activity Form */}
                <form
                  onSubmit={handleAddCustomKegiatan}
                  className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 md:grid-cols-[1.2fr_180px_1.3fr_auto]"
                >
                  <input
                    type="text"
                    value={newCustomJudul}
                    onChange={(e) => setNewCustomJudul(e.target.value)}
                    placeholder={`Tambah kegiatan sendiri untuk ${activeKelas.nama}...`}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                  <select
                    value={newCustomKategori}
                    onChange={(e) => setNewCustomKategori(e.target.value as KokurikulerKategori)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0f4494] focus:outline-none"
                  >
                    {KOKURIKULER_KATEGORI_LIST.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newCustomDeskripsi}
                    onChange={(e) => setNewCustomDeskripsi(e.target.value)}
                    placeholder="Deskripsi singkat (opsional)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newCustomJudul.trim()}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f4494] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah &amp; Centang
                  </button>
                </form>
              </div>
            )}

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">
                Pilih Dimensi Profil Lulusan yang Dinilai:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {KOKURIKULER_DIMENSI_LIST.map((d) => {
                  const checked = dimensiAktif.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-[11.5px] transition-colors ${
                        checked
                          ? 'border-blue-300 bg-blue-50/70 text-[#0f4494] font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleDimensi(d.id)}
                        className="mt-0.5 rounded border-slate-300 accent-[#0f4494]"
                      />
                      <span className="leading-snug">
                        <span className="font-mono font-bold">{d.kode}</span> · {d.nama}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
              <span className="font-semibold text-slate-600">Keterangan Predikat:</span>
              {PREDIKAT_OPTIONS.map((p) => (
                <span key={p}>
                  <strong className="text-slate-800">{p}</strong> = {KOKURIKULER_PREDIKAT_META[p].label}
                </span>
              ))}
            </div>
          </div>

          {/* Input Grid Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <span className="text-xs font-semibold text-slate-700">
                Tabel Penilaian Dimensi ({studentsInClass.length} Siswa)
              </span>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari siswa..."
                  className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-3 text-center w-10">No</th>
                    <th className="px-3 py-3 min-w-[200px]">Nama Siswa</th>
                    {activeDimensiList.map((d) => (
                      <th key={d.id} className="px-2 py-2 text-center min-w-[120px]">
                        <div className="font-bold text-slate-800">{d.kode}</div>
                        <div className="text-[10px] font-normal text-slate-500 line-clamp-1" title={d.nama}>
                          {d.nama}
                        </div>
                        <div className="mt-1 flex justify-center gap-0.5">
                          {PREDIKAT_OPTIONS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => handleBulkSetDimensi(d.id, p)}
                              title={`Set semua siswa ${d.kode} ke ${p}`}
                              className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[9px] font-semibold text-slate-600 hover:border-[#0f4494] hover:text-[#0f4494]"
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center whitespace-nowrap">Predikat Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStudents.map((s, idx) => {
                    const cat = getOrCreateCatatan(s.id);
                    const overall = getOverallPredikat(cat.kokurikulerDetail);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-center text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{s.nama}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">
                            NISN: {s.nisn || '-'}
                          </div>
                        </td>
                        {activeDimensiList.map((d) => {
                          const current = cat.kokurikulerDetail?.nilaiDimensi[d.id] ?? '';
                          return (
                            <td key={d.id} className="px-2 py-2 text-center">
                              <select
                                value={current}
                                onChange={(e) => {
                                  const val = e.target.value as KokurikulerPredikat;
                                  if (val) handleSetStudentDimensi(s.id, d.id, val);
                                }}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11.5px] font-semibold text-slate-800 focus:border-[#0f4494] focus:outline-none"
                              >
                                <option value="">-</option>
                                {PREDIKAT_OPTIONS.map((p) => (
                                  <option key={p} value={p}>
                                    {p} · {KOKURIKULER_PREDIKAT_META[p].label}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {overall ? (
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${KOKURIKULER_PREDIKAT_META[overall].badgeClass}`}
                            >
                              {overall} · {KOKURIKULER_PREDIKAT_META[overall].label}
                            </span>
                          ) : (
                            <span className="text-slate-400">Belum dinilai</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleStudents.length === 0 && (
                    <tr>
                      <td
                        colSpan={activeDimensiList.length + 3}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Tidak ada siswa yang sesuai di {activeKelas.nama}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: IMPORT NILAI KOKURIKULER */}
      {mode === 'import' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              1. Unduh Template &amp; Rekap Excel
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Template otomatis memuat daftar siswa kelas <strong>{activeKelas.nama}</strong>, kolom nilai dimensi <strong>D1–D8</strong> (<span className="font-mono">SB / B / C / PB</span>), tema kegiatan, dan kolom deskripsi rapor beserta lembar petunjuk.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={studentsInClass.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Unduh Template Kokurikuler (.xlsx)
              </button>
              <button
                type="button"
                onClick={handleExportRekap}
                disabled={studentsInClass.length === 0}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export Rekap (.xlsx)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              2. Unggah File Excel / CSV Kokurikuler
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Jika kolom <strong>Deskripsi Kokurikuler</strong> dibiarkan kosong di file Excel, aplikasi akan otomatis menyusun deskripsi rapor berdasarkan nilai dimensi <strong>D1–D8</strong> yang terisi.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4494] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {importing ? 'Mengimpor File...' : 'Pilih & Import File Excel / CSV'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Kode 8 Dimensi Profil Lulusan
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs text-slate-700">
              {KOKURIKULER_DIMENSI_LIST.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                  <span className="font-mono font-bold text-[#0f4494]">{d.kode}</span> — {d.nama}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: DESKRIPSI KOKURIKULER */}
      {mode === 'deskripsi' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Template Deskripsi Massal</h2>
                <p className="text-[11.5px] text-slate-500">
                  Gunakan <span className="font-mono font-semibold">{'{kegiatan}'}</span> untuk nama tema kegiatan atau <span className="font-mono font-semibold">{'{nama}'}</span> untuk nama siswa.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyMassTemplate(true)}
                  className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0f4494] hover:bg-blue-100"
                >
                  Isi Yang Kosong Saja
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyMassTemplate(false)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Terapkan ke Semua
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAllDescriptions}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Susun dari Nilai Dimensi
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={massTemplate}
              onChange={(e) => setMassTemplate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'filled' | 'empty')}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#0f4494] focus:outline-none"
              >
                <option value="all">Semua Siswa ({studentsInClass.length})</option>
                <option value="filled">Sudah Terisi ({filledCount})</option>
                <option value="empty">Belum Terisi ({studentsInClass.length - filledCount})</option>
              </select>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siswa..."
                className="rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {visibleStudents.map((s, idx) => {
              const cat = getOrCreateCatatan(s.id);
              const overall = getOverallPredikat(cat.kokurikulerDetail);
              const desc = cat.kokurikuler ?? '';
              return (
                <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-700 tabular-nums">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{s.nama}</p>
                        <p className="font-mono text-[10.5px] text-slate-500">
                          NISN: {s.nisn || '-'} · NIS: {s.nis || '-'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {overall && (
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${KOKURIKULER_PREDIKAT_META[overall].badgeClass}`}
                        >
                          {overall} · {KOKURIKULER_PREDIKAT_META[overall].label}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRegenerateSingle(s.id)}
                        className="text-xs font-semibold text-[#0f4494] hover:underline"
                      >
                        Susun Otomatis
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={desc}
                    onChange={(e) => handleUpdateDeskripsi(s.id, e.target.value)}
                    placeholder="Tulis deskripsi capaian kokurikuler siswa yang akan tampil di rapor..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                  <p className="text-right text-[10.5px] text-slate-400 tabular-nums">
                    {desc.length} karakter
                  </p>
                </div>
              );
            })}
            {visibleStudents.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Tidak ada siswa yang sesuai filter saat ini.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
