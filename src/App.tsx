/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  BookText,
  Check,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  Contact,
  Copy,
  Database,
  Download,
  FilePlus2,
  FileText,
  GraduationCap,
  Heart,
  KeyRound,
  Laptop,
  Layers,
  LayoutDashboard,
  Library,
  Link2,
  Menu,
  Settings,
  ShieldCheck,
  Table2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { ActivationModal } from './components/ActivationModal';
import { DesktopUpdateBanner } from './components/DesktopUpdateWidget';
import { DonasiBannerCard, DonasiModal } from './components/DonasiModal';
import { GeneratorKodeView } from './components/GeneratorKodeView';
import {
  OfflineIndicator,
  PWA_DISMISS_KEY,
  PWAInstallButton,
  PWAInstallModal,
} from './components/PWAInstallModal';
import { WhatsAppFloatingWidget } from './components/WhatsAppChatButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  clearStoredActivation,
  getOrCreateLocalDeviceId,
  isOwnerNpsn,
  normalizeNpsnClient,
  readStoredActivation,
  syncDeviceIdFromDesktop,
  verifyActivationOnline,
  type StoredActivation,
} from './services/activationService';
import { AbsensiEkskulView } from './components/AbsensiEkskulView';
import { CetakCoverView } from './components/CetakCoverView';
import { CetakLegerView } from './components/CetakLegerView';
import { CetakRaporView } from './components/CetakRaporView';
import { DapodikView } from './components/DapodikView';
import { DatabaseOfflineView } from './components/DatabaseOfflineView';
import { DataRombelView } from './components/DataRombelView';
import { ImportNilaiView } from './components/ImportNilaiView';
import { KokurikulerView } from './components/KokurikulerView';
import { MataPelajaranView } from './components/MataPelajaranView';
import {
  CekPenilaianView,
  NilaiTersimpanView,
  PerkembanganNilaiView,
} from './components/NilaiRekapViews';
import { NilaiView } from './components/NilaiView';
import { RingkasanView } from './components/RingkasanView';
import { SekolahKelasView } from './components/SekolahKelasView';
import { SemesterSwitcher } from './components/SemesterSwitcher';
import { SiswaView } from './components/SiswaView';
import { TujuanPembelajaranView } from './components/TujuanPembelajaranView';
import { TutWuriLogo } from './components/TutWuriLogo';
import {
  clearToEmptyDatabase,
  downloadDatabaseBackupFile,
  loadOfflineDatabase,
  resetToSampleDatabase,
  saveOfflineDatabase,
} from './db/localDb';
import { getMapelForKelas } from './utils/mapelHelpers';
import type {
  ActiveTab,
  CatatanSiswa,
  DapodikConfig,
  DapodikSyncLog,
  ERaporDatabaseSnapshot,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  SemesterPeriod,
  Siswa,
} from './types/erapor';

const TAB_LABELS: Record<ActiveTab, string> = {
  ringkasan: 'Ringkasan',
  sekolah: 'Profile',
  rombel: 'Data Rombel',
  mapel: 'Data Mata Pelajaran',
  tp: 'Tujuan Pembelajaran',
  siswa: 'Data Siswa',
  nilai: 'Input Nilai Rapor',
  import_nilai: 'Import Nilai Rapor',
  nilai_tersimpan: 'Nilai Tersimpan',
  kokurikuler_input: 'Input Nilai Kokurikuler',
  kokurikuler_import: 'Import Nilai Kokurikuler',
  kokurikuler_deskripsi: 'Deskripsi Kokurikuler',
  ekskul: 'Ekskul, Absensi & Catatan',
  cek_penilaian: 'Cek Penilaian',
  absensi: 'Ekskul, Absensi & Catatan',
  cek_penilaian_kelas: 'Cek Penilaian Kelas',
  perkembangan_nilai: 'Perkembangan Nilai',
  cetak_cover: 'Cover & Pelengkap',
  cetak_leger: 'Cetak Leger',
  cetak: 'Cetak Rapor PDF',
  dapodik: 'Koneksi Dapodik',
  database: 'Database Offline',
  generator_kode: 'Generator Kode Aktivasi',
};

const LAST_BACKUP_KEY = 'erapor_last_backup_at_v1';
const BACKUP_REMINDER_DISMISS_KEY = 'erapor_backup_remind_dismiss_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export default function App() {
  const [snapshot, setSnapshot] = useState<ERaporDatabaseSnapshot | null>(null);
  const [storageEngine, setStorageEngine] = useState<'IndexedDB' | 'LocalStorage'>('IndexedDB');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('ringkasan');
  const [selectedKelasId, setSelectedKelasId] = useState<string>('all');
  const [tpInitialMapelId, setTpInitialMapelId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [donasiOpen, setDonasiOpen] = useState(false);
  const [activationModalOpen, setActivationModalOpen] = useState(false);
  const [deviceId, setDeviceId] = useState<string>(() => getOrCreateLocalDeviceId());
  const [storedActivation, setStoredActivation] = useState<StoredActivation | null>(() =>
    readStoredActivation()
  );
  const [lastBackupAt, setLastBackupAt] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(LAST_BACKUP_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [backupDismissedAt, setBackupDismissedAt] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(BACKUP_REMINDER_DISMISS_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const pwa = usePWAInstall();

  const [openInputGroup, setOpenInputGroup] = useState(true);
  const [openKokurikulerGroup, setOpenKokurikulerGroup] = useState(true);
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);

  const handleCopyDeviceId = async () => {
    if (!deviceId) return;
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopiedDeviceId(true);
      window.setTimeout(() => setCopiedDeviceId(false), 1800);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = deviceId;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopiedDeviceId(true);
        window.setTimeout(() => setCopiedDeviceId(false), 1800);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const recordBackupDownloaded = () => {
    const now = Date.now();
    setLastBackupAt(now);
    try {
      window.localStorage.setItem(LAST_BACKUP_KEY, String(now));
    } catch {
      // Ignore storage access errors
    }
  };

  const dismissBackupReminder = () => {
    const now = Date.now();
    setBackupDismissedAt(now);
    try {
      window.localStorage.setItem(BACKUP_REMINDER_DISMISS_KEY, String(now));
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    let mounted = true;
    loadOfflineDatabase().then(({ snapshot: loaded, storageEngine: engine }) => {
      if (!mounted) return;
      setSnapshot(loaded);
      setStorageEngine(engine);
      if (loaded.kelas.length > 0) {
        setSelectedKelasId(loaded.kelas[0].id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Sync machine-bound Device ID when running inside Electron desktop app
  useEffect(() => {
    let mounted = true;
    syncDeviceIdFromDesktop(deviceId).then((resolvedId) => {
      if (mounted && resolvedId && resolvedId !== deviceId) {
        setDeviceId(resolvedId);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentSchoolNpsn = normalizeNpsnClient(snapshot?.sekolah.npsn);
  const isOwnerFullAccess = isOwnerNpsn(currentSchoolNpsn);
  const isDeviceActivated =
    isOwnerFullAccess ||
    Boolean(
      storedActivation &&
        deviceId &&
        storedActivation.deviceId === deviceId &&
        storedActivation.code.length > 0
    );

  // Re-verify stored device activation online (graceful offline fallback; skipped for NPSN 20530923)
  useEffect(() => {
    if (isOwnerFullAccess || !deviceId || !storedActivation) return;
    if (storedActivation.deviceId !== deviceId) return;
    let cancelled = false;
    verifyActivationOnline(deviceId, storedActivation.code).then((res) => {
      if (cancelled) return;
      if (!res.offline && !res.valid) {
        clearStoredActivation();
        setStoredActivation(null);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, isOwnerFullAccess]);

  // If user switches away from owner NPSN while viewing generator, return to Ringkasan
  useEffect(() => {
    if (activeTab === 'generator_kode' && snapshot && !isOwnerNpsn(snapshot.sekolah.npsn)) {
      setActiveTab('ringkasan');
    }
  }, [activeTab, snapshot]);

  useEffect(() => {
    if (pwa.isInstalled) return;
    const params = new URLSearchParams(window.location.search);
    const forceInstallView = params.get('install') === '1';
    if (!forceInstallView) {
      try {
        const dismissedAt = Number(window.localStorage.getItem(PWA_DISMISS_KEY) || '0');
        const oneDayMs = 24 * 60 * 60 * 1000;
        if (dismissedAt && Date.now() - dismissedAt < oneDayMs) {
          return;
        }
      } catch {
        // Ignore storage access errors
      }
    }
    const timer = window.setTimeout(() => {
      setPwaModalOpen(true);
    }, forceInstallView ? 300 : 2200);
    return () => window.clearTimeout(timer);
  }, [pwa.isInstalled]);

  const handleClosePwaModal = (suppressForDay?: boolean) => {
    setPwaModalOpen(false);
    if (suppressForDay) {
      try {
        window.localStorage.setItem(PWA_DISMISS_KEY, String(Date.now()));
      } catch {
        // Ignore storage access errors
      }
    }
  };

  const handleInstallButtonClick = async () => {
    if (pwa.isInstallable) {
      const outcome = await pwa.install();
      if (outcome === 'accepted' || outcome === 'dismissed') {
        return;
      }
    }
    setPwaModalOpen(true);
  };

  const persistSnapshot = (next: ERaporDatabaseSnapshot) => {
    setSnapshot(next);
    saveOfflineDatabase(next).then((engine) => {
      setStorageEngine(engine);
      setLastSavedAt(new Date().toISOString());
    });
  };

  const upsertSemesterList = (
    currentList: SemesterPeriod[] | undefined,
    items: SemesterPeriod[]
  ): SemesterPeriod[] => {
    const map = new Map<string, SemesterPeriod>();
    for (const entry of currentList ?? []) {
      const ta = entry.tahunAjaran.trim();
      if (!ta) continue;
      map.set(`${ta}__${entry.semester}`, {
        tahunAjaran: ta,
        semester: entry.semester,
        tanggalRapor: entry.tanggalRapor,
      });
    }
    for (const entry of items) {
      const ta = entry.tahunAjaran.trim();
      if (!ta) continue;
      const key = `${ta}__${entry.semester}`;
      const prev = map.get(key);
      map.set(key, {
        tahunAjaran: ta,
        semester: entry.semester,
        tanggalRapor: entry.tanggalRapor ?? prev?.tanggalRapor,
      });
    }
    return Array.from(map.values());
  };

  const handleSwitchSemester = (period: SemesterPeriod) => {
    if (!snapshot) return;
    const targetTa = period.tahunAjaran.trim();
    if (!targetTa) return;
    if (
      snapshot.sekolah.tahunAjaran === targetTa &&
      snapshot.sekolah.semester === period.semester
    ) {
      return;
    }

    const updatedList = upsertSemesterList(snapshot.sekolah.daftarSemester, [
      {
        tahunAjaran: snapshot.sekolah.tahunAjaran,
        semester: snapshot.sekolah.semester,
        tanggalRapor: snapshot.sekolah.tanggalRapor,
      },
      {
        tahunAjaran: targetTa,
        semester: period.semester,
        tanggalRapor: period.tanggalRapor,
      },
    ]);

    const savedTarget = updatedList.find(
      (p) => p.tahunAjaran === targetTa && p.semester === period.semester
    );

    persistSnapshot({
      ...snapshot,
      sekolah: {
        ...snapshot.sekolah,
        tahunAjaran: targetTa,
        semester: period.semester,
        tanggalRapor: savedTarget?.tanggalRapor ?? snapshot.sekolah.tanggalRapor,
        daftarSemester: updatedList,
      },
    });
  };

  const handleAddSemester = (period: SemesterPeriod) => {
    if (!snapshot) return;
    const targetTa = period.tahunAjaran.trim();
    if (!targetTa) return;

    const updatedList = upsertSemesterList(snapshot.sekolah.daftarSemester, [
      {
        tahunAjaran: snapshot.sekolah.tahunAjaran,
        semester: snapshot.sekolah.semester,
        tanggalRapor: snapshot.sekolah.tanggalRapor,
      },
      {
        tahunAjaran: targetTa,
        semester: period.semester,
        tanggalRapor: period.tanggalRapor,
      },
    ]);

    persistSnapshot({
      ...snapshot,
      sekolah: {
        ...snapshot.sekolah,
        tahunAjaran: targetTa,
        semester: period.semester,
        tanggalRapor: period.tanggalRapor ?? snapshot.sekolah.tanggalRapor,
        daftarSemester: updatedList,
      },
    });
  };

  const handleRemoveSemester = (period: SemesterPeriod) => {
    if (!snapshot) return;
    const targetTa = period.tahunAjaran.trim();
    const filtered = (snapshot.sekolah.daftarSemester ?? []).filter(
      (p) => !(p.tahunAjaran.trim() === targetTa && p.semester === period.semester)
    );
    persistSnapshot({
      ...snapshot,
      sekolah: {
        ...snapshot.sekolah,
        daftarSemester: filtered,
      },
    });
  };

  const handleNavigate = (tab: ActiveTab, kelasId?: string) => {
    if (kelasId) {
      setSelectedKelasId(kelasId);
    } else if (
      tab !== 'siswa' &&
      snapshot &&
      snapshot.kelas.length > 0 &&
      selectedKelasId === 'all'
    ) {
      setSelectedKelasId(snapshot.kelas[0].id);
    }
    if (tab === 'nilai' || tab === 'import_nilai') setOpenInputGroup(true);
    if (
      tab === 'kokurikuler_input' ||
      tab === 'kokurikuler_import' ||
      tab === 'kokurikuler_deskripsi'
    ) {
      setOpenKokurikulerGroup(true);
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  if (!snapshot) {
    return (
      <div className="portal-dot-bg flex min-h-screen items-center justify-center text-slate-600">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-6 text-center shadow-sm space-y-1.5">
          <p className="text-sm font-semibold text-[#0f4494]">Memuat X-Degan Rapor...</p>
          <p className="text-xs text-slate-500">Membuka penyimpanan lokal IndexedDB</p>
        </div>
      </div>
    );
  }

  const isInputGroupActive = activeTab === 'nilai' || activeTab === 'import_nilai';
  const isKokurikulerGroupActive =
    activeTab === 'kokurikuler_input' ||
    activeTab === 'kokurikuler_import' ||
    activeTab === 'kokurikuler_deskripsi';

  const simpleItemClass = (active: boolean) =>
    `flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all whitespace-nowrap ${
      active
        ? 'bg-white font-semibold text-[#0f4494] shadow-sm'
        : 'text-white/80 hover:bg-white/10 hover:text-white'
    }`;

  const groupParentClass = (active: boolean, expanded: boolean) =>
    `flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all whitespace-nowrap ${
      active
        ? 'bg-white font-semibold text-[#0f4494] shadow-sm'
        : expanded
        ? 'bg-white/12 font-semibold text-white'
        : 'text-white/80 hover:bg-white/10 hover:text-white'
    }`;

  const subItemClass = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2 text-left text-[13px] transition-colors whitespace-nowrap ${
      active
        ? 'bg-white/20 font-semibold text-white'
        : 'text-white/75 hover:bg-white/10 hover:text-white'
    }`;

  const effectiveKelasId =
    selectedKelasId !== 'all' && snapshot.kelas.some((k) => k.id === selectedKelasId)
      ? selectedKelasId
      : snapshot.kelas[0]?.id ?? '';

  const activeKelasMapel = getMapelForKelas(snapshot.mapel, effectiveKelasId);

  const schoolLocation = [snapshot.sekolah.kecamatan, snapshot.sekolah.kabupatenKota]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="portal-dot-bg min-h-screen text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Deep Royal Blue Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[256px] shrink-0 bg-gradient-to-b from-[#13479a] via-[#0d3b83] to-[#08285c] text-white flex flex-col shadow-lg transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top White School Card & Brand */}
        <div className="px-3.5 pt-4 pb-3 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-1 items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-slate-900 shadow-sm min-w-0">
              <TutWuriLogo src={snapshot.sekolah.logoDataUrl} className="h-9 w-9 shrink-0" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[11.5px] font-bold uppercase tracking-tight text-[#0f4494]">
                  {snapshot.sekolah.namaSekolah}
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  {schoolLocation || `NPSN ${snapshot.sekolah.npsn || '-'}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 lg:hidden shrink-0"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="text-center leading-tight">
            <p className="font-display text-[14.5px] font-bold tracking-wide text-white">
              X-Degan Rapor <span className="text-[11px] font-medium text-blue-200/85">v1.2.6</span>
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-blue-200/80">
              TA {snapshot.sekolah.tahunAjaran} · Semester {snapshot.sekolah.semester}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleNavigate('ringkasan')}
            className={simpleItemClass(activeTab === 'ringkasan')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              <span className="truncate">Ringkasan</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('sekolah')}
            className={simpleItemClass(activeTab === 'sekolah')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Contact className="h-4 w-4 shrink-0" />
              <span className="truncate">Profile</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('rombel')}
            className={simpleItemClass(activeTab === 'rombel')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Layers className="h-4 w-4 shrink-0" />
              <span className="truncate">Data Rombel</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('siswa')}
            className={simpleItemClass(activeTab === 'siswa')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Users className="h-4 w-4 shrink-0" />
              <span className="truncate">Data Siswa</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('absensi')}
            className={simpleItemClass(activeTab === 'absensi' || activeTab === 'ekskul')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">Ekskul &amp; Absensi</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('mapel')}
            className={simpleItemClass(activeTab === 'mapel')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Library className="h-4 w-4 shrink-0" />
              <span className="truncate">Data Mata Pelajaran</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('tp')}
            className={simpleItemClass(activeTab === 'tp')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <FilePlus2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Tujuan Pembelajaran</span>
            </span>
          </button>

          {/* Expandable Input Nilai Rapor */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setOpenInputGroup((v) => !v)}
              className={groupParentClass(isInputGroupActive, openInputGroup)}
            >
              <span className="flex items-center gap-3 min-w-0">
                <BookText className="h-4 w-4 shrink-0" />
                <span className="truncate">Input Nilai Rapor</span>
              </span>
              {openInputGroup ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-80" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-70" />
              )}
            </button>

            {openInputGroup && (
              <div className="mt-1 space-y-0.5 rounded-xl bg-black/15 p-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('nilai')}
                  className={subItemClass(activeTab === 'nilai')}
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Input Nilai Rapor</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('import_nilai')}
                  className={subItemClass(activeTab === 'import_nilai')}
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Import Nilai Rapor</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('nilai_tersimpan')}
            className={simpleItemClass(activeTab === 'nilai_tersimpan')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <BookMarked className="h-4 w-4 shrink-0" />
              <span className="truncate">Nilai Tersimpan</span>
            </span>
          </button>

          {/* Expandable Nilai Kokurikuler */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setOpenKokurikulerGroup((v) => !v)}
              className={groupParentClass(isKokurikulerGroupActive, openKokurikulerGroup)}
            >
              <span className="flex items-center gap-3 min-w-0">
                <ClipboardCheck className="h-4 w-4 shrink-0" />
                <span className="truncate">Nilai Kokurikuler</span>
              </span>
              {openKokurikulerGroup ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-80" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 opacity-70" />
              )}
            </button>

            {openKokurikulerGroup && (
              <div className="mt-1 space-y-0.5 rounded-xl bg-black/15 p-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('kokurikuler_input')}
                  className={subItemClass(activeTab === 'kokurikuler_input')}
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Input Nilai Kokurikuler</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('kokurikuler_import')}
                  className={subItemClass(activeTab === 'kokurikuler_import')}
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Import Nilai Kokurikuler</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('kokurikuler_deskripsi')}
                  className={subItemClass(activeTab === 'kokurikuler_deskripsi')}
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Deskripsi Kokurikuler</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('cek_penilaian')}
            className={simpleItemClass(activeTab === 'cek_penilaian')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span className="truncate">Cek Penilaian</span>
            </span>
          </button>

          {/* Section: Menu Wali Kelas */}
          <div className="px-3 pt-4 pb-1 text-[10.5px] font-semibold uppercase tracking-widest text-blue-200/50">
            Menu Wali Kelas
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('cek_penilaian_kelas')}
            className={simpleItemClass(activeTab === 'cek_penilaian_kelas')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span className="truncate">Cek Penilaian Kelas</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('perkembangan_nilai')}
            className={simpleItemClass(activeTab === 'perkembangan_nilai')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span className="truncate">Perkembangan Nilai</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('cetak_cover')}
            className={simpleItemClass(activeTab === 'cetak_cover')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <BookOpen className="h-4 w-4 shrink-0" />
              <span className="truncate">Cover &amp; Pelengkap</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('cetak_leger')}
            className={simpleItemClass(activeTab === 'cetak_leger')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Table2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Cetak Leger</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('cetak')}
            className={simpleItemClass(activeTab === 'cetak')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <FileText className="h-4 w-4 shrink-0" />
              <span className="truncate">Cetak Rapor PDF</span>
            </span>
          </button>

          {/* Section: Sistem & Dapodik */}
          <div className="px-3 pt-4 pb-1 text-[10.5px] font-semibold uppercase tracking-widest text-blue-200/50">
            Sistem &amp; Dapodik
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('dapodik')}
            className={simpleItemClass(activeTab === 'dapodik')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Link2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Koneksi Dapodik</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('database')}
            className={simpleItemClass(activeTab === 'database')}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Database className="h-4 w-4 shrink-0" />
              <span className="truncate">Database Offline</span>
            </span>
          </button>

          {isOwnerNpsn(snapshot.sekolah.npsn) && (
            <button
              type="button"
              onClick={() => handleNavigate('generator_kode')}
              className={simpleItemClass(activeTab === 'generator_kode')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <KeyRound className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate">Generator Kode</span>
              </span>
            </button>
          )}
        </nav>

        {/* Bottom Profile & Quick Actions */}
        <div className="border-t border-white/10 bg-black/15 p-3.5 space-y-2.5">
          {/* Device ID & License Card */}
          <div className="rounded-xl border border-white/15 bg-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-blue-200/85">
                <Laptop className="h-3 w-3 shrink-0" />
                ID Device
              </span>
              <span
                className={`text-[10px] font-semibold ${
                  isDeviceActivated ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {isOwnerFullAccess ? 'Pemilik' : isDeviceActivated ? 'Aktif' : 'Belum Aktif'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5 rounded-lg bg-black/20 px-2 py-1.5">
              <span
                className="min-w-0 truncate font-mono text-[11px] font-bold tracking-wider text-white select-all"
                title={deviceId}
              >
                {deviceId || 'Memuat...'}
              </span>
              <button
                type="button"
                onClick={handleCopyDeviceId}
                disabled={!deviceId}
                title="Salin ID Device"
                aria-label="Salin ID Device"
                className="inline-flex shrink-0 items-center justify-center rounded-md bg-white/15 p-1 text-white hover:bg-white/25 transition-colors disabled:opacity-50"
              >
                {copiedDeviceId ? (
                  <Check className="h-3 w-3 text-emerald-300" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivationModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-1 text-[10.5px] font-medium text-blue-100 hover:bg-white/20 hover:text-white transition-colors"
            >
              <ShieldCheck className="h-3 w-3 shrink-0" />
              {isDeviceActivated ? 'Lihat Status Lisensi' : 'Verifikasi / Aktivasi'}
            </button>
          </div>
          <div className="min-w-0 leading-snug">
            <p className="truncate text-[10.5px] text-blue-200/75">
              {snapshot.sekolah.namaSekolah} · {storageEngine}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleNavigate('sekolah')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-2 text-[11.5px] font-medium text-white hover:bg-white/20 transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              Profil
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('database')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-2 text-[11.5px] font-medium text-white hover:bg-white/20 transition-colors"
            >
              <Database className="h-3.5 w-3.5" />
              Database
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setDonasiOpen(true);
              setMobileMenuOpen(false);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2 text-[11.5px] font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors"
          >
            <Heart className="h-3.5 w-3.5 text-rose-300 fill-rose-300 shrink-0" />
            Donasi Pengembangan
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Crisp White Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display text-[15px] font-bold text-slate-900 truncate">
                {TAB_LABELS[activeTab] ?? 'Ringkasan'}
              </span>
              <span className="hidden xl:inline-flex items-center rounded-full bg-[#0f4494] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white whitespace-nowrap">
                {snapshot.sekolah.namaSekolah}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {snapshot.kelas.length > 0 && (
              <label
                className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/90 px-2.5 py-1.5 text-xs text-[#0f4494] shrink-0"
                title="Ganti kelas aktif (Multi-Kelas)"
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                <span className="sr-only">Pilih kelas aktif</span>
                <select
                  value={activeTab === 'siswa' ? selectedKelasId : effectiveKelasId}
                  onChange={(e) => setSelectedKelasId(e.target.value)}
                  className="bg-transparent font-semibold text-[#0f4494] focus:outline-none cursor-pointer max-w-[115px] sm:max-w-[165px] truncate"
                >
                  {activeTab === 'siswa' && <option value="all">Semua Kelas</option>}
                  {snapshot.kelas.map((k) => {
                    const count = snapshot.siswa.filter((s) => s.kelasId === k.id).length;
                    return (
                      <option key={k.id} value={k.id}>
                        {k.nama} ({count})
                      </option>
                    );
                  })}
                </select>
              </label>
            )}

            <PWAInstallButton
              onClick={handleInstallButtonClick}
              isInstalled={pwa.isInstalled}
              isInstallable={pwa.isInstallable}
            />

            <button
              type="button"
              onClick={() => {
                downloadDatabaseBackupFile(snapshot);
                recordBackupDownloaded();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Backup PC (.json)</span>
              <span className="sr-only sm:hidden">Backup</span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Tersimpan Lokal</span>
            </div>

            <SemesterSwitcher
              sekolah={snapshot.sekolah}
              nilai={snapshot.nilai}
              catatan={snapshot.catatan}
              onSwitchSemester={handleSwitchSemester}
              onAddSemester={handleAddSemester}
              onRemoveSemester={handleRemoveSemester}
            />
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-6 sm:pb-24">
          <div className="mx-auto max-w-6xl space-y-5">
            <DesktopUpdateBanner />
            {snapshot.siswa.length > 0 &&
              (lastBackupAt === 0 || Date.now() - lastBackupAt >= SEVEN_DAYS_MS) &&
              (backupDismissedAt === 0 || Date.now() - backupDismissedAt >= THREE_DAYS_MS) && (
                <div className="no-print flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <p>
                      {lastBackupAt === 0 ? (
                        <>
                          <strong>Pengingat Backup:</strong> Anda belum pernah mencadangkan data rapor ke komputer. Simpan file cadangan (.json) secara berkala agar data tetap aman.
                        </>
                      ) : (
                        <>
                          <strong>Pengingat Backup:</strong> Sudah lebih dari{' '}
                          {Math.floor((Date.now() - lastBackupAt) / (24 * 60 * 60 * 1000))} hari sejak backup terakhir. Disarankan menyimpan cadangan terbaru (.json).
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        downloadDatabaseBackupFile(snapshot);
                        recordBackupDownloaded();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Backup Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={dismissBackupReminder}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                    >
                      Nanti Saja
                    </button>
                  </div>
                </div>
              )}
            <DonasiBannerCard onOpenDonasi={() => setDonasiOpen(true)} />
            {activeTab === 'ringkasan' && (
              <RingkasanView
                snapshot={snapshot}
                storageEngine={storageEngine}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'sekolah' && (
              <SekolahKelasView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                mapelList={snapshot.mapel}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveSekolah={(sekolah: SekolahInfo) =>
                  persistSnapshot({
                    ...snapshot,
                    sekolah,
                    dapodikConfig: {
                      ...snapshot.dapodikConfig,
                      npsn: sekolah.npsn || snapshot.dapodikConfig.npsn,
                    },
                  })
                }
                onSaveKelasList={(kelas: Kelas[]) => persistSnapshot({ ...snapshot, kelas })}
                onSaveMapelList={(mapel: MataPelajaran[]) => persistSnapshot({ ...snapshot, mapel })}
              />
            )}

            {activeTab === 'rombel' && (
              <DataRombelView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                catatanList={snapshot.catatan}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveKelasList={(kelas: Kelas[]) => persistSnapshot({ ...snapshot, kelas })}
                onSaveSiswaList={(siswa: Siswa[]) => persistSnapshot({ ...snapshot, siswa })}
                onSaveKelasAndSiswa={(kelas: Kelas[], siswa: Siswa[]) =>
                  persistSnapshot({ ...snapshot, kelas, siswa })
                }
                onSavePromotionData={(kelas: Kelas[], siswa: Siswa[], catatan: CatatanSiswa[]) =>
                  persistSnapshot({ ...snapshot, kelas, siswa, catatan })
                }
              />
            )}

            {activeTab === 'mapel' && (
              <MataPelajaranView
                kelasList={snapshot.kelas}
                mapelList={snapshot.mapel}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveMapelList={(mapel: MataPelajaran[]) => persistSnapshot({ ...snapshot, mapel })}
                onOpenTp={(mapelId: string) => {
                  setTpInitialMapelId(mapelId);
                  handleNavigate('tp');
                }}
              />
            )}

            {activeTab === 'tp' && (
              <TujuanPembelajaranView
                kelasList={snapshot.kelas}
                mapelList={snapshot.mapel}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                initialMapelId={tpInitialMapelId}
                isActivated={isDeviceActivated}
                onOpenActivation={() => setActivationModalOpen(true)}
                onSaveMapelList={(mapel: MataPelajaran[]) => persistSnapshot({ ...snapshot, mapel })}
              />
            )}

            {activeTab === 'siswa' && (
              <SiswaView
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                selectedKelasId={selectedKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveSiswaList={(siswa: Siswa[]) => persistSnapshot({ ...snapshot, siswa })}
              />
            )}

            {activeTab === 'nilai' && (
              <NilaiView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveNilaiList={(nilai: NilaiRapor[]) => persistSnapshot({ ...snapshot, nilai })}
                onSaveMapelList={(updatedClassMapel: MataPelajaran[]) => {
                  const tpMap = new Map(updatedClassMapel.map((m) => [m.id, m.tpList]));
                  const merged = snapshot.mapel.map((m) =>
                    tpMap.has(m.id) ? { ...m, tpList: tpMap.get(m.id)! } : m
                  );
                  persistSnapshot({ ...snapshot, mapel: merged });
                }}
              />
            )}

            {activeTab === 'import_nilai' && (
              <ImportNilaiView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveNilaiList={(nilai: NilaiRapor[]) => persistSnapshot({ ...snapshot, nilai })}
              />
            )}

            {activeTab === 'nilai_tersimpan' && (
              <NilaiTersimpanView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
              />
            )}

            {(activeTab === 'kokurikuler_input' ||
              activeTab === 'kokurikuler_import' ||
              activeTab === 'kokurikuler_deskripsi') && (
              <KokurikulerView
                mode={
                  activeTab === 'kokurikuler_input'
                    ? 'input'
                    : activeTab === 'kokurikuler_import'
                    ? 'import'
                    : 'deskripsi'
                }
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                catatanList={snapshot.catatan}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveCatatanList={(catatan: CatatanSiswa[]) =>
                  persistSnapshot({ ...snapshot, catatan })
                }
                onNavigateMode={(nextMode) =>
                  handleNavigate(
                    nextMode === 'input'
                      ? 'kokurikuler_input'
                      : nextMode === 'import'
                      ? 'kokurikuler_import'
                      : 'kokurikuler_deskripsi'
                  )
                }
                isActivated={isDeviceActivated}
                onOpenActivation={() => setActivationModalOpen(true)}
              />
            )}

            {(activeTab === 'absensi' || activeTab === 'ekskul') && (
              <AbsensiEkskulView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                catatanList={snapshot.catatan}
                mapelList={snapshot.mapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveCatatanList={(catatan: CatatanSiswa[]) =>
                  persistSnapshot({ ...snapshot, catatan })
                }
              />
            )}

            {activeTab === 'cek_penilaian' && (
              <CekPenilaianView
                mode="sekolah"
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={snapshot.mapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
              />
            )}

            {activeTab === 'cek_penilaian_kelas' && (
              <CekPenilaianView
                mode="kelas"
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
              />
            )}

            {activeTab === 'perkembangan_nilai' && (
              <PerkembanganNilaiView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
              />
            )}

            {activeTab === 'cetak_cover' && (
              <CetakCoverView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveSekolah={(sekolah: SekolahInfo) =>
                  persistSnapshot({
                    ...snapshot,
                    sekolah,
                  })
                }
              />
            )}

            {activeTab === 'cetak_leger' && (
              <CetakLegerView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                catatanList={snapshot.catatan}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
              />
            )}

            {activeTab === 'cetak' && (
              <CetakRaporView
                sekolah={snapshot.sekolah}
                kelasList={snapshot.kelas}
                siswaList={snapshot.siswa}
                mapelList={activeKelasMapel}
                nilaiList={snapshot.nilai}
                catatanList={snapshot.catatan}
                selectedKelasId={effectiveKelasId}
                onSelectKelas={setSelectedKelasId}
                onSaveSekolah={(sekolah: SekolahInfo) =>
                  persistSnapshot({ ...snapshot, sekolah })
                }
              />
            )}

            {activeTab === 'dapodik' && (
              <DapodikView
                snapshot={snapshot}
                onSaveConfig={(dapodikConfig: DapodikConfig) =>
                  persistSnapshot({ ...snapshot, dapodikConfig })
                }
                onApplyDapodikSync={(patch: {
                  sekolah?: SekolahInfo;
                  kelas?: Kelas[];
                  siswa?: Siswa[];
                  log: DapodikSyncLog;
                  lastSyncAt?: string;
                }) => {
                  const nextKelas = patch.kelas ?? snapshot.kelas;
                  persistSnapshot({
                    ...snapshot,
                    sekolah: patch.sekolah ?? snapshot.sekolah,
                    kelas: nextKelas,
                    siswa: patch.siswa ?? snapshot.siswa,
                    dapodikConfig: patch.lastSyncAt
                      ? { ...snapshot.dapodikConfig, lastSyncAt: patch.lastSyncAt }
                      : snapshot.dapodikConfig,
                    dapodikLogs: [patch.log, ...snapshot.dapodikLogs].slice(0, 50),
                  });
                }}
              />
            )}

            {activeTab === 'database' && (
              <DatabaseOfflineView
                snapshot={snapshot}
                storageEngine={storageEngine}
                lastSavedAt={lastSavedAt}
                onRestoreSnapshot={async (next: ERaporDatabaseSnapshot) => {
                  const engine = await saveOfflineDatabase(next);
                  setStorageEngine(engine);
                  setSnapshot(next);
                  setLastSavedAt(new Date().toISOString());
                  if (next.kelas.length > 0) {
                    setSelectedKelasId(next.kelas[0].id);
                  }
                }}
                onResetSample={async () => {
                  const fresh = await resetToSampleDatabase();
                  setSnapshot(fresh);
                  setLastSavedAt(new Date().toISOString());
                  if (fresh.kelas.length > 0) {
                    setSelectedKelasId(fresh.kelas[0].id);
                  }
                }}
                onClearEmpty={async () => {
                  const empty = await clearToEmptyDatabase();
                  setSnapshot(empty);
                  setLastSavedAt(new Date().toISOString());
                  setSelectedKelasId('all');
                }}
                onBackupDownloaded={recordBackupDownloaded}
              />
            )}

            {activeTab === 'generator_kode' && (
              <GeneratorKodeView
                currentDeviceId={deviceId}
                currentNpsn={snapshot.sekolah.npsn}
                currentNamaSekolah={snapshot.sekolah.namaSekolah}
                onSelfActivated={(activatedDeviceId, code) =>
                  setStoredActivation({
                    deviceId: activatedDeviceId,
                    code,
                    verifiedAt: new Date().toISOString(),
                  })
                }
              />
            )}
          </div>
        </main>
      </div>

      <ActivationModal
        open={activationModalOpen}
        onClose={() => setActivationModalOpen(false)}
        deviceId={deviceId}
        namaSekolah={snapshot.sekolah.namaSekolah}
        npsn={snapshot.sekolah.npsn}
        isActivated={isDeviceActivated}
        isOwnerFullAccess={isOwnerFullAccess}
        activatedCode={
          storedActivation && storedActivation.deviceId === deviceId
            ? storedActivation.code
            : undefined
        }
        onActivated={(activatedDeviceId, code) =>
          setStoredActivation({
            deviceId: activatedDeviceId,
            code,
            verifiedAt: new Date().toISOString(),
          })
        }
        onOpenDonasi={() => setDonasiOpen(true)}
      />
      <DonasiModal open={donasiOpen} onClose={() => setDonasiOpen(false)} />
      <PWAInstallModal
        open={pwaModalOpen}
        onClose={handleClosePwaModal}
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        isSafariDesktop={pwa.isSafariDesktop}
        isInIframe={pwa.isInIframe}
        topLevelInstallUrl={pwa.topLevelInstallUrl}
        onInstall={pwa.install}
      />
      <OfflineIndicator />
      <WhatsAppFloatingWidget />
    </div>
  );
}
