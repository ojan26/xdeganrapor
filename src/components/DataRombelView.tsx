import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightCircle,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CatatanSiswa, Kelas, SekolahInfo, Siswa } from '../types/erapor';
import { readSignatureImageAsDataUrl } from '../utils/catatanHelpers';
import { buildCatatanId, getFaseByTingkat } from '../utils/gradeHelpers';

interface DataRombelViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  siswaList: Siswa[];
  catatanList?: CatatanSiswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveKelasList: (next: Kelas[]) => void;
  onSaveSiswaList: (next: Siswa[]) => void;
  onSaveKelasAndSiswa: (nextKelas: Kelas[], nextSiswa: Siswa[]) => void;
  onSavePromotionData?: (
    nextKelas: Kelas[],
    nextSiswa: Siswa[],
    nextCatatan: CatatanSiswa[]
  ) => void;
}

export function DataRombelView({
  sekolah,
  kelasList,
  siswaList,
  catatanList = [],
  selectedKelasId,
  onSelectKelas,
  onSaveKelasList,
  onSaveSiswaList,
  onSaveKelasAndSiswa,
  onSavePromotionData,
}: DataRombelViewProps) {
  const [searchRombel, setSearchRombel] = useState('');
  const [searchMember, setSearchMember] = useState('');
  const [detailTab, setDetailTab] = useState<'anggota' | 'wali'>('anggota');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Rombel Add/Edit Modal
  const [showRombelModal, setShowRombelModal] = useState(false);
  const [editingRombelId, setEditingRombelId] = useState<string | null>(null);
  const [modalNama, setModalNama] = useState('');
  const [modalTingkat, setModalTingkat] = useState<number>(1);
  const [modalWali, setModalWali] = useState('');
  const [modalNipWali, setModalNipWali] = useState('');
  const [modalDapodikId, setModalDapodikId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline Wali Kelas & Info form for active rombel
  const activeKelas = kelasList.find((k) => k.id === selectedKelasId) ?? kelasList[0];
  const [editNama, setEditNama] = useState('');
  const [editTingkat, setEditTingkat] = useState<number>(1);
  const [editWali, setEditWali] = useState('');
  const [editNipWali, setEditNipWali] = useState('');
  const [editDapodikId, setEditDapodikId] = useState('');

  useEffect(() => {
    if (activeKelas) {
      setEditNama(activeKelas.nama);
      setEditTingkat(activeKelas.tingkat);
      setEditWali(activeKelas.waliKelas);
      setEditNipWali(activeKelas.nipWaliKelas);
      setEditDapodikId(activeKelas.dapodikRombelId ?? '');
    }
  }, [activeKelas]);

  // Assign existing students modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignFilter, setAssignFilter] = useState<'unassigned' | 'all'>('unassigned');
  const [assignSearch, setAssignSearch] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());

  // Quick add new student modal
  const [showQuickStudentModal, setShowQuickStudentModal] = useState(false);
  const [qsNama, setQsNama] = useState('');
  const [qsJk, setQsJk] = useState<'L' | 'P'>('L');
  const [qsNis, setQsNis] = useState('');
  const [qsNisn, setQsNisn] = useState('');

  // Naik Kelas Otomatis modal wizard
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [promoteTargets, setPromoteTargets] = useState<Record<string, string>>({});
  const [updateCatatanStatus, setUpdateCatatanStatus] = useState(true);

  const flashNotice = (text: string, type: 'ok' | 'err' = 'ok') => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3500);
  };

  const kelasIdSet = useMemo(() => new Set(kelasList.map((k) => k.id)), [kelasList]);

  const unassignedStudents = useMemo(
    () => siswaList.filter((s) => !s.kelasId || !kelasIdSet.has(s.kelasId)),
    [siswaList, kelasIdSet]
  );

  const missingWaliCount = useMemo(
    () =>
      kelasList.filter((k) => !k.waliKelas || k.waliKelas.trim() === '' || k.waliKelas === '-')
        .length,
    [kelasList]
  );

  const filteredRombel = useMemo(() => {
    const q = searchRombel.trim().toLowerCase();
    const sorted = [...kelasList].sort(
      (a, b) => a.tingkat - b.tingkat || a.nama.localeCompare(b.nama, 'id')
    );
    if (!q) return sorted;
    return sorted.filter(
      (k) =>
        k.nama.toLowerCase().includes(q) ||
        (k.waliKelas || '').toLowerCase().includes(q) ||
        `kelas ${k.tingkat}`.includes(q)
    );
  }, [kelasList, searchRombel]);

  const activeMembers = useMemo(() => {
    if (!activeKelas) return [];
    return siswaList
      .filter((s) => s.kelasId === activeKelas.id)
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [siswaList, activeKelas]);

  const visibleMembers = useMemo(() => {
    const q = searchMember.trim().toLowerCase();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q)
    );
  }, [activeMembers, searchMember]);

  const activeMale = activeMembers.filter((s) => s.jenisKelamin === 'L').length;
  const activeFemale = activeMembers.filter((s) => s.jenisKelamin === 'P').length;

  const candidateStudents = useMemo(() => {
    if (!activeKelas) return [];
    const pool =
      assignFilter === 'unassigned'
        ? unassignedStudents
        : siswaList.filter((s) => s.kelasId !== activeKelas.id);
    const q = assignSearch.trim().toLowerCase();
    const sorted = [...pool].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    if (!q) return sorted;
    return sorted.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q)
    );
  }, [activeKelas, assignFilter, assignSearch, siswaList, unassignedStudents]);

  // Modal handlers for adding/editing rombel
  const openNewRombel = () => {
    setEditingRombelId(null);
    setModalNama('');
    setModalTingkat(1);
    setModalWali((sekolah.waliKelasUtama || '').trim());
    setModalNipWali((sekolah.nipWaliKelasUtama || '').trim());
    setModalDapodikId('');
    setShowRombelModal(true);
  };

  const openEditRombel = (k: Kelas) => {
    setEditingRombelId(k.id);
    setModalNama(k.nama);
    setModalTingkat(k.tingkat);
    setModalWali(k.waliKelas);
    setModalNipWali(k.nipWaliKelas);
    setModalDapodikId(k.dapodikRombelId ?? '');
    setShowRombelModal(true);
  };

  const handleSaveRombelModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNama = modalNama.trim() || `Kelas ${modalTingkat}`;
    const cleanWali = modalWali.trim() || '-';
    const cleanNip = modalNipWali.trim();
    const cleanDapodik = modalDapodikId.trim() || undefined;

    if (editingRombelId) {
      const next = kelasList.map((k) =>
        k.id === editingRombelId
          ? {
              ...k,
              nama: cleanNama,
              tingkat: modalTingkat,
              fase: getFaseByTingkat(modalTingkat),
              waliKelas: cleanWali,
              nipWaliKelas: cleanNip,
              dapodikRombelId: cleanDapodik,
            }
          : k
      );
      onSaveKelasList(next);
      flashNotice(`Data rombel "${cleanNama}" berhasil diperbarui.`);
    } else {
      const newKelas: Kelas = {
        id: `kls-${Date.now()}`,
        nama: cleanNama,
        tingkat: modalTingkat,
        fase: getFaseByTingkat(modalTingkat),
        waliKelas: cleanWali,
        nipWaliKelas: cleanNip,
        dapodikRombelId: cleanDapodik,
      };
      onSaveKelasList([...kelasList, newKelas]);
      onSelectKelas(newKelas.id);
      flashNotice(`Rombel baru "${cleanNama}" berhasil ditambahkan.`);
    }
    setShowRombelModal(false);
  };

  const handleDeleteRombel = (id: string) => {
    const target = kelasList.find((k) => k.id === id);
    const nextKelas = kelasList.filter((k) => k.id !== id);
    // Keep student records intact — move members to unassigned
    const nextSiswa = siswaList.map((s) => (s.kelasId === id ? { ...s, kelasId: '' } : s));
    onSaveKelasAndSiswa(nextKelas, nextSiswa);
    setConfirmDeleteId(null);
    if (selectedKelasId === id) {
      onSelectKelas(nextKelas[0]?.id ?? '');
    }
    if (target) {
      const affected = siswaList.filter((s) => s.kelasId === id).length;
      flashNotice(
        affected > 0
          ? `Rombel "${target.nama}" dihapus. ${affected} siswa dipindahkan ke daftar "Belum Masuk Rombel" (data siswa tetap aman).`
          : `Rombel "${target.nama}" berhasil dihapus.`
      );
    }
  };

  const handleCreatePaket1To6 = () => {
    const existingTingkat = new Set(kelasList.map((k) => k.tingkat));
    const additions: Kelas[] = [];
    const defaultWali = (sekolah.waliKelasUtama || '').trim() || '-';
    const defaultNip = (sekolah.nipWaliKelasUtama || '').trim();
    const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

    for (let t = 1; t <= 6; t++) {
      if (!existingTingkat.has(t)) {
        additions.push({
          id: `kls-paket-${t}-${Date.now()}`,
          nama: `Kelas ${roman[t]}-A`,
          tingkat: t,
          fase: getFaseByTingkat(t),
          waliKelas: defaultWali,
          nipWaliKelas: defaultNip,
        });
      }
    }

    if (additions.length === 0) {
      flashNotice('Semua tingkat Kelas 1 sampai 6 sudah terdaftar.');
      return;
    }

    const next = [...kelasList, ...additions].sort((a, b) => a.tingkat - b.tingkat);
    onSaveKelasList(next);
    if (!activeKelas && additions.length > 0) {
      onSelectKelas(additions[0].id);
    }
    flashNotice(`${additions.length} rombel baru (paket Kelas 1–6) berhasil dibuat.`);
  };

  // Save inline wali kelas & info for active rombel
  const handleSaveInlineInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKelas) return;
    const cleanNama = editNama.trim() || activeKelas.nama;
    const next = kelasList.map((k) =>
      k.id === activeKelas.id
        ? {
            ...k,
            nama: cleanNama,
            tingkat: editTingkat,
            fase: getFaseByTingkat(editTingkat),
            waliKelas: editWali.trim() || '-',
            nipWaliKelas: editNipWali.trim(),
            dapodikRombelId: editDapodikId.trim() || undefined,
          }
        : k
    );
    onSaveKelasList(next);
    flashNotice(`Pengaturan rombel & wali kelas "${cleanNama}" berhasil disimpan.`);
  };

  const handleApplyWaliToAll = () => {
    const nama = editWali.trim();
    const nip = editNipWali.trim();
    if (!nama || nama === '-') {
      flashNotice('Isi Nama Wali Kelas terlebih dahulu sebelum diterapkan ke semua rombel.', 'err');
      return;
    }
    onSaveKelasList(
      kelasList.map((k) => ({
        ...k,
        waliKelas: nama,
        nipWaliKelas: nip,
      }))
    );
    flashNotice(`Wali kelas "${nama}" diterapkan ke ${kelasList.length} rombel.`);
  };

  // Member management
  const handleMoveStudent = (siswaId: string, targetKelasId: string) => {
    const targetNama =
      targetKelasId === ''
        ? 'Belum Masuk Rombel'
        : kelasList.find((k) => k.id === targetKelasId)?.nama ?? 'rombel tujuan';
    const student = siswaList.find((s) => s.id === siswaId);
    onSaveSiswaList(
      siswaList.map((s) => (s.id === siswaId ? { ...s, kelasId: targetKelasId } : s))
    );
    if (student) {
      flashNotice(`"${student.nama}" dipindahkan ke ${targetNama}.`);
    }
  };

  const openAssignModal = (initialFilter: 'unassigned' | 'all' = 'unassigned') => {
    setAssignFilter(
      initialFilter === 'unassigned' && unassignedStudents.length === 0 ? 'all' : initialFilter
    );
    setAssignSearch('');
    setSelectedStudentIds(new Set());
    setShowAssignModal(true);
  };

  const toggleSelectStudent = (id: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllCandidates = () => {
    const allSelected =
      candidateStudents.length > 0 && candidateStudents.every((s) => selectedStudentIds.has(s.id));
    if (allSelected) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(candidateStudents.map((s) => s.id)));
    }
  };

  const handleConfirmAssign = () => {
    if (!activeKelas || selectedStudentIds.size === 0) return;
    onSaveSiswaList(
      siswaList.map((s) =>
        selectedStudentIds.has(s.id) ? { ...s, kelasId: activeKelas.id } : s
      )
    );
    flashNotice(
      `${selectedStudentIds.size} siswa berhasil dimasukkan ke rombel ${activeKelas.nama}.`
    );
    setShowAssignModal(false);
    setSelectedStudentIds(new Set());
  };

  const handleQuickAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKelas || !qsNama.trim()) return;
    const newStudent: Siswa = {
      id: `sis-${Date.now()}`,
      kelasId: activeKelas.id,
      nis: qsNis.trim() || '-',
      nisn: qsNisn.trim() || '-',
      nama: qsNama.trim(),
      jenisKelamin: qsJk,
      tempatLahir: sekolah.tempatTerbit || sekolah.kabupatenKota || '-',
      tanggalLahir: '2016-01-01',
      agama: 'Islam',
      alamat: '-',
      namaAyah: '-',
      namaIbu: '-',
    };
    onSaveSiswaList([...siswaList, newStudent]);
    setQsNama('');
    setQsNis('');
    setQsNisn('');
    setQsJk('L');
    setShowQuickStudentModal(false);
    flashNotice(`Siswa baru "${newStudent.nama}" ditambahkan ke ${activeKelas.nama}.`);
  };

  const handleUploadWaliSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeKelas) return;
    try {
      const dataUrl = await readSignatureImageAsDataUrl(file, 520, 320);
      const next = kelasList.map((k) =>
        k.id === activeKelas.id ? { ...k, ttdWaliKelasDataUrl: dataUrl } : k
      );
      onSaveKelasList(next);
      flashNotice(`Tanda tangan wali kelas ${activeKelas.nama} berhasil disimpan.`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal membaca file gambar.', 'err');
    }
  };

  const handleRemoveWaliSignature = () => {
    if (!activeKelas) return;
    const next = kelasList.map((k) =>
      k.id === activeKelas.id ? { ...k, ttdWaliKelasDataUrl: undefined } : k
    );
    onSaveKelasList(next);
    flashNotice(`Tanda tangan wali kelas ${activeKelas.nama} dihapus.`);
  };

  const sortedKelasForPromo = useMemo(
    () => [...kelasList].sort((a, b) => a.tingkat - b.tingkat || a.nama.localeCompare(b.nama, 'id')),
    [kelasList]
  );

  const openPromoteModal = () => {
    const defaults: Record<string, string> = {};
    for (const k of sortedKelasForPromo) {
      if (k.tingkat >= 6) {
        defaults[k.id] = '__LULUS__';
      } else {
        const nextTingkat = k.tingkat + 1;
        const candidate = sortedKelasForPromo.find((target) => target.tingkat === nextTingkat);
        defaults[k.id] = candidate ? candidate.id : `__CREATE_${nextTingkat}__`;
      }
    }
    setPromoteTargets(defaults);
    setUpdateCatatanStatus(true);
    setShowPromoteModal(true);
  };

  const handleConfirmPromote = () => {
    const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
    const nextKelas = [...kelasList];
    const createdByTingkat = new Map<number, string>();
    const targetIdMap = new Map<string, string>();
    const studentStatusMap = new Map<string, 'Naik Kelas' | 'Lulus'>();

    for (const src of sortedKelasForPromo) {
      const choice = promoteTargets[src.id] ?? '__SKIP__';
      if (choice === '__SKIP__') continue;

      if (choice === '__LULUS__') {
        targetIdMap.set(src.id, '__LULUS__');
      } else if (choice.startsWith('__CREATE_')) {
        const t = Number(choice.replace('__CREATE_', '').replace('__', '')) || Math.min(6, src.tingkat + 1);
        let newId = createdByTingkat.get(t);
        if (!newId) {
          newId = `kls-auto-${t}-${Date.now()}`;
          nextKelas.push({
            id: newId,
            nama: `Kelas ${roman[t] || t}-A`,
            tingkat: t,
            fase: getFaseByTingkat(t),
            waliKelas: '-',
            nipWaliKelas: '',
          });
          createdByTingkat.set(t, newId);
        }
        targetIdMap.set(src.id, newId);
      } else {
        targetIdMap.set(src.id, choice);
      }
    }

    let promotedCount = 0;
    let graduatedCount = 0;
    const nextSiswa = siswaList.map((s) => {
      const mapped = targetIdMap.get(s.kelasId);
      if (!mapped) return s;
      if (mapped === '__LULUS__') {
        graduatedCount++;
        studentStatusMap.set(s.id, 'Lulus');
        return s;
      }
      if (mapped !== s.kelasId) {
        promotedCount++;
        studentStatusMap.set(s.id, 'Naik Kelas');
        return { ...s, kelasId: mapped };
      }
      return s;
    });

    const nextCatatanMap = new Map(catatanList.map((c) => [c.id, c]));
    if (updateCatatanStatus && studentStatusMap.size > 0) {
      const now = new Date().toISOString();
      studentStatusMap.forEach((status, siswaId) => {
        const id = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, siswaId);
        const existing = nextCatatanMap.get(id);
        if (existing) {
          nextCatatanMap.set(id, { ...existing, statusNaikKelas: status, updatedAt: now });
        } else {
          nextCatatanMap.set(id, {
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
            statusNaikKelas: status,
            updatedAt: now,
          });
        }
      });
    }

    const sortedNextKelas = nextKelas.sort(
      (a, b) => a.tingkat - b.tingkat || a.nama.localeCompare(b.nama, 'id')
    );

    if (onSavePromotionData) {
      onSavePromotionData(sortedNextKelas, nextSiswa, Array.from(nextCatatanMap.values()));
    } else {
      onSaveKelasAndSiswa(sortedNextKelas, nextSiswa);
    }

    setShowPromoteModal(false);
    const createdText =
      createdByTingkat.size > 0 ? ` (${createdByTingkat.size} rombel baru dibuat otomatis)` : '';
    flashNotice(
      `Kenaikan kelas selesai: ${promotedCount} siswa dipindahkan naik kelas, ${graduatedCount} siswa kelas 6 ditandai Lulus${createdText}.`
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & KPI Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              Data Rombel (Rombongan Belajar)
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola daftar kelas, atur wali kelas, serta masukkan atau pindahkan anggota siswa antar rombel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPromoteModal}
              disabled={kelasList.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap"
            >
              <ArrowRightCircle className="h-3.5 w-3.5" />
              Naik Kelas Otomatis
            </button>
            <button
              type="button"
              onClick={handleCreatePaket1To6}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5" />
              Buat Paket Kelas 1–6
            </button>
            <button
              type="button"
              onClick={openNewRombel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Rombel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-slate-100 pt-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Total Rombel</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{kelasList.length}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Total Siswa</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{siswaList.length}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Belum Masuk Rombel</p>
            <p
              className={`text-lg font-bold tabular-nums ${
                unassignedStudents.length > 0 ? 'text-amber-600' : 'text-emerald-700'
              }`}
            >
              {unassignedStudents.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Belum Ada Wali Kelas</p>
            <p
              className={`text-lg font-bold tabular-nums ${
                missingWaliCount > 0 ? 'text-amber-600' : 'text-emerald-700'
              }`}
            >
              {missingWaliCount}
            </p>
          </div>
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

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Rombel List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchRombel}
                onChange={(e) => setSearchRombel(e.target.value)}
                placeholder="Cari rombel atau wali kelas..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
              />
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
              {filteredRombel.map((k) => {
                const count = siswaList.filter((s) => s.kelasId === k.id).length;
                const isSelected = activeKelas?.id === k.id;
                const noWali = !k.waliKelas || k.waliKelas.trim() === '' || k.waliKelas === '-';
                return (
                  <div
                    key={k.id}
                    onClick={() => onSelectKelas(k.id)}
                    className={`rounded-xl border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0f4494] bg-blue-50/70 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-bold truncate ${
                              isSelected ? 'text-[#0f4494]' : 'text-slate-900'
                            }`}
                          >
                            {k.nama}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                            Fase {k.fase}
                          </span>
                        </div>
                        <p
                          className={`mt-0.5 text-[11.5px] truncate ${
                            noWali ? 'text-amber-600 font-medium' : 'text-slate-600'
                          }`}
                        >
                          {noWali ? 'Wali kelas belum diatur' : k.waliKelas}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {confirmDeleteId === k.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteRombel(k.id)}
                              className="rounded bg-red-700 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-red-800"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[10.5px] font-medium text-slate-600"
                            >
                              Batal
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditRombel(k)}
                              className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-[#0f4494]"
                              title="Edit rombel & wali kelas"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(k.id)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Hapus rombel"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Tingkat {k.tingkat}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                        <Users className="h-3 w-3 text-[#0f4494]" />
                        {count} siswa
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredRombel.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500">
                  Belum ada rombel yang sesuai. Klik <strong>Tambah Rombel</strong> untuk membuat kelas baru.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Active Rombel Details */}
        <div className="lg:col-span-8">
          {!activeKelas ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3">
              <Layers className="mx-auto h-9 w-9 text-slate-300" />
              <h2 className="text-base font-bold text-slate-900">Belum Ada Rombel Dipilih</h2>
              <p className="text-xs text-slate-500">
                Tambahkan kelas pertama Anda atau gunakan tombol <strong>Buat Paket Kelas 1–6</strong> di atas.
              </p>
              <button
                type="button"
                onClick={openNewRombel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
              >
                <Plus className="h-4 w-4" />
                Tambah Rombel Pertama
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {/* Active Rombel Header */}
              <div className="border-b border-slate-200 px-5 py-4 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-slate-900">
                        {activeKelas.nama}
                      </h2>
                      <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0f4494]">
                        Tingkat {activeKelas.tingkat} · Fase {activeKelas.fase}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Wali Kelas: <strong>{activeKelas.waliKelas || '-'}</strong>
                      {activeKelas.nipWaliKelas ? ` (NIP. ${activeKelas.nipWaliKelas})` : ''}
                      {' · '}
                      <span className="tabular-nums">
                        {activeMembers.length} siswa (L: {activeMale}, P: {activeFemale})
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openAssignModal('unassigned')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Tambah Anggota
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuickStudentModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Siswa Baru
                    </button>
                  </div>
                </div>

                {/* Sub-tabs */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailTab('anggota')}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      detailTab === 'anggota'
                        ? 'bg-[#0f4494] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Anggota Kelas ({activeMembers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('wali')}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      detailTab === 'wali'
                        ? 'bg-[#0f4494] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Pengaturan Wali Kelas &amp; Rombel
                  </button>
                </div>
              </div>

              {/* Tab 1: Anggota Kelas */}
              {detailTab === 'anggota' && (
                <div className="p-5 space-y-4">
                  {unassignedStudents.length > 0 && (
                    <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        Terdapat <strong>{unassignedStudents.length} siswa</strong> yang belum tergabung di rombel mana pun.
                      </span>
                      <button
                        type="button"
                        onClick={() => openAssignModal('unassigned')}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-amber-700 self-start sm:self-auto whitespace-nowrap"
                      >
                        Masukkan ke {activeKelas.nama}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative w-full sm:w-72">
                      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchMember}
                        onChange={(e) => setSearchMember(e.target.value)}
                        placeholder="Cari nama, NIS, atau NISN anggota..."
                        className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>
                    <p className="text-[11.5px] text-slate-500">
                      Menampilkan {visibleMembers.length} dari {activeMembers.length} anggota
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <tr>
                          <th className="w-10 px-3 py-2.5 text-center">No</th>
                          <th className="px-3 py-2.5">Nama Siswa</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">NIS / NISN</th>
                          <th className="w-12 px-2 py-2.5 text-center">L/P</th>
                          <th className="px-3 py-2.5">Pindah Rombel</th>
                          <th className="w-24 px-3 py-2.5 text-center">Keluarkan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleMembers.map((s, idx) => (
                          <tr key={s.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 text-center text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">{s.nama}</td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                              {s.nis || '-'} / {s.nisn || '-'}
                            </td>
                            <td className="px-2 py-2.5 text-center font-medium text-slate-700">
                              {s.jenisKelamin}
                            </td>
                            <td className="px-3 py-2">
                              <select
                                value={s.kelasId}
                                onChange={(e) => handleMoveStudent(s.id, e.target.value)}
                                className="w-full max-w-[160px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11.5px] text-slate-800 focus:border-[#0f4494] focus:outline-none"
                              >
                                {kelasList.map((k) => (
                                  <option key={k.id} value={k.id}>
                                    {k.nama}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleMoveStudent(s.id, '')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                title="Keluarkan dari rombel (data siswa tetap aman)"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                Keluarkan
                              </button>
                            </td>
                          </tr>
                        ))}

                        {visibleMembers.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                              {activeMembers.length === 0
                                ? `Belum ada anggota di rombel ${activeKelas.nama}. Klik "Tambah Anggota" atau "Siswa Baru".`
                                : 'Tidak ada siswa yang sesuai pencarian.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 2: Pengaturan Wali Kelas & Rombel */}
              {detailTab === 'wali' && (
                <form onSubmit={handleSaveInlineInfo} className="p-5 space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Rombel / Kelas
                      </label>
                      <input
                        type="text"
                        required
                        value={editNama}
                        onChange={(e) => setEditNama(e.target.value)}
                        placeholder="Contoh: Kelas IV-A"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tingkat (Fase Otomatis: Fase {getFaseByTingkat(editTingkat)})
                      </label>
                      <select
                        value={editTingkat}
                        onChange={(e) => setEditTingkat(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6].map((t) => (
                          <option key={t} value={t}>
                            Kelas {t} (Fase {getFaseByTingkat(t)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Wali Kelas
                      </label>
                      <input
                        type="text"
                        value={editWali}
                        onChange={(e) => setEditWali(e.target.value)}
                        placeholder="Contoh: Budi Santoso, S.Pd.SD."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        NIP Wali Kelas
                      </label>
                      <input
                        type="text"
                        value={editNipWali}
                        onChange={(e) => setEditNipWali(e.target.value)}
                        placeholder="Masukkan 18 digit NIP (opsional)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ID Rombel Dapodik (Opsional)
                      </label>
                      <input
                        type="text"
                        value={editDapodikId}
                        onChange={(e) => setEditDapodikId(e.target.value)}
                        placeholder="Terisi otomatis saat sinkronisasi WebService Dapodik"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#0f4494] focus:outline-none"
                      />
                    </div>

                    {/* TTD Digital Wali Kelas */}
                    <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white overflow-hidden p-1">
                        {activeKelas.ttdWaliKelasDataUrl ? (
                          <img
                            src={activeKelas.ttdWaliKelasDataUrl}
                            alt={`TTD Wali Kelas ${activeKelas.nama}`}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-400 text-center">Belum ada TTD</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-xs font-semibold text-slate-800">
                          Tanda Tangan Digital Wali Kelas {activeKelas.nama} (Opsional)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Gunakan gambar PNG transparan. Otomatis tampil saat mencetak rapor jika opsi TTD digital diaktifkan.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0f4494] hover:bg-blue-100">
                            <Upload className="h-3 w-3" />
                            Unggah TTD (PNG)
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={handleUploadWaliSignature}
                              className="hidden"
                            />
                          </label>
                          {activeKelas.ttdWaliKelasDataUrl && (
                            <button
                              type="button"
                              onClick={handleRemoveWaliSignature}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={handleApplyWaliToAll}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Terapkan Wali Kelas ke Semua Rombel
                    </button>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4494] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Simpan Perubahan Rombel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Tambah / Edit Rombel */}
      {showRombelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowRombelModal(false)}
        >
          <form
            onSubmit={handleSaveRombelModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingRombelId ? 'Ubah Data Rombel & Wali Kelas' : 'Tambah Rombel Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowRombelModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Rombel / Kelas
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={modalNama}
                  onChange={(e) => setModalNama(e.target.value)}
                  placeholder="Contoh: Kelas I-A, Kelas IV-B"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tingkat Kelas (Fase Otomatis: Fase {getFaseByTingkat(modalTingkat)})
                </label>
                <select
                  value={modalTingkat}
                  onChange={(e) => setModalTingkat(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((t) => (
                    <option key={t} value={t}>
                      Kelas {t} — Fase {getFaseByTingkat(t)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Wali Kelas
                </label>
                <input
                  type="text"
                  value={modalWali}
                  onChange={(e) => setModalWali(e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIP Wali Kelas
                </label>
                <input
                  type="text"
                  value={modalNipWali}
                  onChange={(e) => setModalNipWali(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ID Rombel Dapodik (Opsional)
                </label>
                <input
                  type="text"
                  value={modalDapodikId}
                  onChange={(e) => setModalDapodikId(e.target.value)}
                  placeholder="Kosongkan jika belum terhubung Dapodik"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowRombelModal(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
              >
                {editingRombelId ? 'Simpan Perubahan' : 'Simpan Rombel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Assign Existing Students to Active Rombel */}
      {showAssignModal && activeKelas && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowAssignModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tambah Anggota ke {activeKelas.nama}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Centang siswa yang ingin dimasukkan atau dipindahkan ke rombel ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-3">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setAssignFilter('unassigned')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    assignFilter === 'unassigned'
                      ? 'bg-[#0f4494] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  Belum Masuk Rombel ({unassignedStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAssignFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    assignFilter === 'all'
                      ? 'bg-[#0f4494] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  Pindah dari Rombel Lain
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Cari nama / NISN..."
                  className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-3">
              {candidateStudents.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  {assignFilter === 'unassigned'
                    ? 'Semua siswa sudah terdaftar di rombel. Pilih tab "Pindah dari Rombel Lain" atau gunakan tombol "Siswa Baru".'
                    : 'Tidak ada siswa lain yang dapat dipindahkan.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        candidateStudents.length > 0 &&
                        candidateStudents.every((s) => selectedStudentIds.has(s.id))
                      }
                      onChange={handleSelectAllCandidates}
                      className="rounded border-slate-300 accent-[#0f4494]"
                    />
                    <span>Pilih Semua ({candidateStudents.length} siswa)</span>
                  </label>

                  {candidateStudents.map((s) => {
                    const currentKelas = kelasList.find((k) => k.id === s.kelasId);
                    const checked = selectedStudentIds.has(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                          checked
                            ? 'border-[#0f4494] bg-blue-50/70'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectStudent(s.id)}
                            className="rounded border-slate-300 accent-[#0f4494]"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{s.nama}</p>
                            <p className="font-mono text-[10.5px] text-slate-500">
                              NIS: {s.nis || '-'} · NISN: {s.nisn || '-'} · {s.jenisKelamin}
                            </p>
                          </div>
                        </div>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 shrink-0">
                          {currentKelas ? currentKelas.nama : 'Belum Masuk Rombel'}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
              <span className="text-xs text-slate-600">
                Terpilih: <strong>{selectedStudentIds.size}</strong> siswa
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={selectedStudentIds.size === 0}
                  onClick={handleConfirmAssign}
                  className="rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] disabled:opacity-50"
                >
                  Masukkan ke {activeKelas.nama}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Quick Add New Student Directly into Active Rombel */}
      {showQuickStudentModal && activeKelas && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowQuickStudentModal(false)}
        >
          <form
            onSubmit={handleQuickAddStudent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tambah Siswa Baru ke {activeKelas.nama}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Biodata lengkap lainnya dapat dilengkapi di menu Data Siswa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickStudentModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Siswa
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={qsNama}
                  onChange={(e) => setQsNama(e.target.value)}
                  placeholder="Contoh: Ahmad Fajar Pratama"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={qsJk}
                    onChange={(e) => setQsJk(e.target.value as 'L' | 'P')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIS (Opsional)
                  </label>
                  <input
                    type="text"
                    value={qsNis}
                    onChange={(e) => setQsNis(e.target.value)}
                    placeholder="Nomor induk"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NISN (Opsional)
                </label>
                <input
                  type="text"
                  value={qsNisn}
                  onChange={(e) => setQsNisn(e.target.value)}
                  placeholder="10 digit NISN"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowQuickStudentModal(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
              >
                Simpan ke {activeKelas.nama}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Naik Kelas Otomatis Wizard */}
      {showPromoteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowPromoteModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Naik Kelas Otomatis (Tahun Ajaran Baru)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pindahkan rombongan belajar sekaligus satu klik. Kelas 6 otomatis dapat ditandai <strong>Lulus</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPromoteModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[11.5px] text-amber-900">
                Disarankan melakukan <strong>Backup PC (.json)</strong> terlebih dahulu sebelum menjalankan kenaikan kelas massal agar arsip semester sebelumnya aman.
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5">Rombel Asal</th>
                      <th className="px-3 py-2.5 text-center whitespace-nowrap">Jumlah Siswa</th>
                      <th className="px-3.5 py-2.5">Tujuan Kenaikan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedKelasForPromo.map((k) => {
                      const count = siswaList.filter((s) => s.kelasId === k.id).length;
                      const nextTingkat = Math.min(6, k.tingkat + 1);
                      return (
                        <tr key={k.id}>
                          <td className="px-3.5 py-2.5">
                            <p className="font-semibold text-slate-900">{k.nama}</p>
                            <p className="text-[10.5px] text-slate-500">
                              Tingkat {k.tingkat} · Fase {k.fase}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-center font-semibold text-slate-700 tabular-nums">
                            {count} siswa
                          </td>
                          <td className="px-3.5 py-2.5">
                            <select
                              value={promoteTargets[k.id] ?? '__SKIP__'}
                              onChange={(e) =>
                                setPromoteTargets((prev) => ({
                                  ...prev,
                                  [k.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                            >
                              {k.tingkat >= 6 && (
                                <option value="__LULUS__">Tandai Lulus (Tetap di arsip {k.nama})</option>
                              )}
                              {k.tingkat < 6 && (
                                <option value={`__CREATE_${nextTingkat}__`}>
                                  Buat rombel baru Kelas {nextTingkat} otomatis
                                </option>
                              )}
                              {sortedKelasForPromo
                                .filter((target) => target.id !== k.id)
                                .map((target) => (
                                  <option key={target.id} value={target.id}>
                                    Naik ke {target.nama} (Tingkat {target.tingkat})
                                  </option>
                                ))}
                              <option value="__SKIP__">Lewati / Jangan pindahkan</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <label className="inline-flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updateCatatanStatus}
                  onChange={(e) => setUpdateCatatanStatus(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0f4494]"
                />
                <span>
                  Perbarui juga status <strong>Naik Kelas / Lulus</strong> pada catatan rapor semester{' '}
                  <strong>{sekolah.semester} {sekolah.tahunAjaran}</strong>.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowPromoteModal(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmPromote}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <ArrowRightCircle className="h-4 w-4" />
                Proses Kenaikan Kelas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
