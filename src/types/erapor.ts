export type SemesterType = 'Ganjil' | 'Genap';
export type KurikulumType = 'Kurikulum Merdeka' | 'Kurikulum 2013';
export type FaseType = 'A' | 'B' | 'C';

export interface SemesterPeriod {
  tahunAjaran: string;
  semester: SemesterType;
  tanggalRapor?: string;
}

export interface SekolahInfo {
  id: 'primary';
  namaSekolah: string;
  npsn: string;
  nss: string;
  alamat: string;
  kelurahan: string;
  kecamatan: string;
  kabupatenKota: string;
  provinsi: string;
  kodePos: string;
  email: string;
  website: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  waliKelasUtama?: string;
  nipWaliKelasUtama?: string;
  tahunAjaran: string;
  semester: SemesterType;
  daftarSemester?: SemesterPeriod[];
  kurikulum: KurikulumType;
  tempatTerbit: string;
  tanggalRapor: string;
  logoDataUrl?: string;
  ttdKepalaSekolahDataUrl?: string;
  stempelSekolahDataUrl?: string;
  tampilkanTtdDigital?: boolean;
}

export interface Kelas {
  id: string;
  nama: string;
  tingkat: number; // 1..6
  fase: FaseType;
  waliKelas: string;
  nipWaliKelas: string;
  dapodikRombelId?: string;
  ttdWaliKelasDataUrl?: string;
}

export interface Siswa {
  id: string;
  kelasId: string;
  nis: string;
  nisn: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  namaWali?: string;
  statusDalamKeluarga?: string;
  anakKe?: string;
  nomorTelepon?: string;
  sekolahAsal?: string;
  diterimaDiKelas?: string;
  tanggalDiterima?: string;
  alamatOrangTua?: string;
  teleponOrangTua?: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamatWali?: string;
  teleponWali?: string;
  pekerjaanWali?: string;
  fotoDataUrl?: string;
  dapodikPesertaDidikId?: string;
}

export interface TujuanPembelajaran {
  id: string;
  tingkat: number;
  kode: string;
  deskripsi: string;
  /** Jika true atau undefined, TP dicentang dan muncul di menu Input Nilai Rapor. */
  aktif?: boolean;
}

export interface MataPelajaran {
  id: string;
  kode: string;
  nama: string;
  kelompok: 'Wajib' | 'Muatan Lokal';
  urutan: number;
  kktp: number;
  tpList: TujuanPembelajaran[];
  /** Daftar kelas tempat mapel ini aktif. Jika undefined, berlaku untuk semua kelas. */
  kelasIds?: string[];
  /** KKTP khusus per kelas (key = kelas.id) */
  kktpPerKelas?: Record<string, number>;
  /** Urutan tampil rapor khusus per kelas (key = kelas.id) */
  urutanPerKelas?: Record<string, number>;
}

export interface NilaiRapor {
  id: string;
  siswaId: string;
  mapelId: string;
  tahunAjaran: string;
  semester: SemesterType;
  sumatif1: number | null;
  sumatif2: number | null;
  sumatif3: number | null;
  sumatif4: number | null;
  sas: number | null;
  nilaiAkhir: number;
  manualOverride?: boolean;
  tpOptimalIds?: string[];
  tpPerluPeningkatanIds?: string[];
  deskripsiTercapai: string;
  deskripsiPerluBimbingan: string;
  updatedAt: string;
}

export interface EkskulItem {
  id: string;
  nama: string;
  predikat: 'Sangat Baik' | 'Baik' | 'Cukup';
  keterangan: string;
}

export type KokurikulerPredikat = 'SB' | 'B' | 'C' | 'PB';

export interface KokurikulerDetail {
  kegiatan: string;
  dimensiAktif: string[];
  nilaiDimensi: Record<string, KokurikulerPredikat>;
}

export interface CatatanSiswa {
  id: string;
  siswaId: string;
  tahunAjaran: string;
  semester: SemesterType;
  sakit: number;
  izin: number;
  tanpaKeterangan: number;
  ekskul: EkskulItem[];
  kokurikuler?: string;
  kokurikulerDetail?: KokurikulerDetail;
  catatanWaliKelas: string;
  tanggapanOrangTua?: string;
  statusNaikKelas: 'Proses Semester' | 'Naik Kelas' | 'Tinggal Kelas' | 'Lulus';
  tinggiBadanCm?: number;
  beratBadanKg?: number;
  updatedAt: string;
}

export interface DapodikConfig {
  id: 'default';
  baseUrl: string;
  npsn: string;
  token: string;
  mode: 'proxy' | 'direct';
  autoMapByNisn: boolean;
  lastSyncAt?: string;
}

export interface DapodikSyncLog {
  id: string;
  timestamp: string;
  action: string;
  endpoint: string;
  mode: 'proxy' | 'direct' | 'file';
  status: 'success' | 'error';
  recordCount: number;
  message: string;
}

export interface ERaporDatabaseSnapshot {
  version: number;
  exportedAt: string;
  sekolah: SekolahInfo;
  kelas: Kelas[];
  siswa: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRapor[];
  catatan: CatatanSiswa[];
  dapodikConfig: DapodikConfig;
  dapodikLogs: DapodikSyncLog[];
}

export type ActiveTab =
  | 'ringkasan'
  | 'sekolah'
  | 'rombel'
  | 'mapel'
  | 'tp'
  | 'siswa'
  | 'nilai'
  | 'import_nilai'
  | 'nilai_tersimpan'
  | 'kokurikuler_input'
  | 'kokurikuler_import'
  | 'kokurikuler_deskripsi'
  | 'ekskul'
  | 'cek_penilaian'
  | 'absensi'
  | 'cek_penilaian_kelas'
  | 'perkembangan_nilai'
  | 'cetak_cover'
  | 'cetak_leger'
  | 'cetak'
  | 'dapodik'
  | 'database'
  | 'generator_kode';
