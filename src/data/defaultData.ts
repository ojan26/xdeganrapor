import type {
  CatatanSiswa,
  DapodikConfig,
  DapodikSyncLog,
  ERaporDatabaseSnapshot,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { getMapelForKelas } from '../utils/mapelHelpers';
import { buildTpListForMapel } from './tpBankSd';

export const DEFAULT_SEKOLAH: SekolahInfo = {
  id: 'primary',
  namaSekolah: 'UPTD SDN Pasongsongan 1',
  npsn: '',
  nss: '',
  alamat: 'Jl. Busrut No.34',
  kelurahan: 'Pasongsongan',
  kecamatan: 'Pasongsongan',
  kabupatenKota: 'Sumenep',
  provinsi: 'Jawa Timur',
  kodePos: '',
  email: '',
  website: '',
  kepalaSekolah: 'Dulmawi Arsi, M.Pd',
  nipKepalaSekolah: '',
  tahunAjaran: '2026/2027',
  semester: 'Ganjil',
  kurikulum: 'Kurikulum Merdeka',
  tempatTerbit: 'Sumenep',
  tanggalRapor: '2026-12-18',
};

export const DEFAULT_KELAS: Kelas[] = [
  {
    id: 'kls-1',
    nama: 'Kelas 1',
    tingkat: 1,
    fase: 'A',
    waliKelas: 'Siti Rahmawati, S.Pd.SD.',
    nipWaliKelas: '198903152015032004',
    dapodikRombelId: 'rmb-1-2026',
  },
  {
    id: 'kls-2',
    nama: 'Kelas 2',
    tingkat: 2,
    fase: 'A',
    waliKelas: 'Nur Ainiyah, S.Pd.',
    nipWaliKelas: '199104222019032008',
    dapodikRombelId: 'rmb-2-2026',
  },
  {
    id: 'kls-3',
    nama: 'Kelas 3',
    tingkat: 3,
    fase: 'B',
    waliKelas: 'Ahmad Hidayat, S.Pd.SD.',
    nipWaliKelas: '198608102011011009',
    dapodikRombelId: 'rmb-3-2026',
  },
  {
    id: 'kls-4',
    nama: 'Kelas 4',
    tingkat: 4,
    fase: 'B',
    waliKelas: 'Budi Santoso, S.Pd.SD.',
    nipWaliKelas: '198407122010011014',
    dapodikRombelId: 'rmb-4-2026',
  },
  {
    id: 'kls-5',
    nama: 'Kelas 5',
    tingkat: 5,
    fase: 'C',
    waliKelas: 'Ratna Dewi Lestari, S.Pd.',
    nipWaliKelas: '198811032014022003',
    dapodikRombelId: 'rmb-5-2026',
  },
  {
    id: 'kls-6',
    nama: 'Kelas 6',
    tingkat: 6,
    fase: 'C',
    waliKelas: 'Hendra Wijaya, S.Pd.SD.',
    nipWaliKelas: '198205192008011011',
    dapodikRombelId: 'rmb-6-2026',
  },
];

const FASE_BC_KELAS_IDS = ['kls-3', 'kls-4', 'kls-5', 'kls-6'];

export const DEFAULT_MAPEL: MataPelajaran[] = [
  {
    id: 'mpl-pai',
    kode: 'PAI',
    nama: 'Pendidikan Agama dan Budi Pekerti',
    kelompok: 'Wajib',
    urutan: 1,
    kktp: 75,
    tpList: buildTpListForMapel('PAI', 'pai', 3),
  },
  {
    id: 'mpl-ppkn',
    kode: 'PP',
    nama: 'Pendidikan Pancasila',
    kelompok: 'Wajib',
    urutan: 2,
    kktp: 75,
    tpList: buildTpListForMapel('PP', 'pp', 3),
  },
  {
    id: 'mpl-bindo',
    kode: 'BIN',
    nama: 'Bahasa Indonesia',
    kelompok: 'Wajib',
    urutan: 3,
    kktp: 75,
    tpList: buildTpListForMapel('BIN', 'bin', 3),
  },
  {
    id: 'mpl-mtk',
    kode: 'MTK',
    nama: 'Matematika',
    kelompok: 'Wajib',
    urutan: 4,
    kktp: 72,
    tpList: buildTpListForMapel('MTK', 'mtk', 3),
  },
  {
    id: 'mpl-ipas',
    kode: 'IPAS',
    nama: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    kelompok: 'Wajib',
    urutan: 5,
    kktp: 75,
    kelasIds: [...FASE_BC_KELAS_IDS],
    tpList: buildTpListForMapel('IPAS', 'ipas', 3),
  },
  {
    id: 'mpl-pjok',
    kode: 'PJOK',
    nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    kelompok: 'Wajib',
    urutan: 6,
    kktp: 75,
    tpList: buildTpListForMapel('PJOK', 'pjok', 3),
  },
  {
    id: 'mpl-seni',
    kode: 'SBK',
    nama: 'Seni Rupa',
    kelompok: 'Wajib',
    urutan: 7,
    kktp: 75,
    tpList: buildTpListForMapel('SBK', 'sbk', 3),
  },
  {
    id: 'mpl-bing',
    kode: 'BIG',
    nama: 'Bahasa Inggris',
    kelompok: 'Wajib',
    urutan: 8,
    kktp: 72,
    kelasIds: [...FASE_BC_KELAS_IDS],
    tpList: buildTpListForMapel('BIG', 'big', 3),
  },
  {
    id: 'mpl-mulok',
    kode: 'MLK',
    nama: 'Muatan Lokal (Bahasa Daerah)',
    kelompok: 'Muatan Lokal',
    urutan: 9,
    kktp: 75,
    tpList: buildTpListForMapel('MLK', 'mlk', 3),
  },
];

const SEED_STUDENTS: Array<{
  id: string;
  kelasId: string;
  tingkat: number;
  nis: string;
  nisn: string;
  nama: string;
  jk: 'L' | 'P';
  tglLahir: string;
  agama: string;
  alamat: string;
  ayah: string;
  ibu: string;
  kerjaAyah: string;
  kerjaIbu: string;
}> = [
  // Kelas 1
  { id: 'sis-1a', kelasId: 'kls-1', tingkat: 1, nis: '262701001', nisn: '0191000101', nama: 'Alif Pratama Putra', jk: 'L', tglLahir: '2019-03-14', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Fauzi Rahman', ibu: 'Siti Aminah', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-1b', kelasId: 'kls-1', tingkat: 1, nis: '262701002', nisn: '0191000102', nama: 'Kanza Azzahra Putri', jk: 'P', tglLahir: '2019-07-08', agama: 'Islam', alamat: 'Jl. Busrut, Pasongsongan, Sumenep', ayah: 'Rudi Hartono', ibu: 'Laila Sari', kerjaAyah: 'Karyawan Swasta', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-1c', kelasId: 'kls-1', tingkat: 1, nis: '262701003', nisn: '0191000103', nama: 'Rafa Mahendra', jk: 'L', tglLahir: '2019-11-21', agama: 'Islam', alamat: 'Desa Rajun, Kec. Pasongsongan, Sumenep', ayah: 'Arif Budiman', ibu: 'Wahyuni', kerjaAyah: 'Petani', kerjaIbu: 'Pedagang' },

  // Kelas 2
  { id: 'sis-2a', kelasId: 'kls-2', tingkat: 2, nis: '252602001', nisn: '0182000201', nama: 'Aulia Ramadhani', jk: 'P', tglLahir: '2018-04-05', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Mulyadi', ibu: 'Hasanatul', kerjaAyah: 'Nelayan', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-2b', kelasId: 'kls-2', tingkat: 2, nis: '252602002', nisn: '0182000202', nama: 'Daffa Rizky Alfarizi', jk: 'L', tglLahir: '2018-08-19', agama: 'Islam', alamat: 'Desa Panaongan, Kec. Pasongsongan, Sumenep', ayah: 'Junaidi', ibu: 'Fitria', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Guru' },
  { id: 'sis-2c', kelasId: 'kls-2', tingkat: 2, nis: '252602003', nisn: '0182000203', nama: 'Nayla Salsabila', jk: 'P', tglLahir: '2018-12-02', agama: 'Islam', alamat: 'Desa Campaka, Kec. Pasongsongan, Sumenep', ayah: 'Syamsul Arifin', ibu: 'Indah Permata', kerjaAyah: 'Pedagang', kerjaIbu: 'Ibu Rumah Tangga' },

  // Kelas 3
  { id: 'sis-3a', kelasId: 'kls-3', tingkat: 3, nis: '242503001', nisn: '0173000301', nama: 'Bintang Saputra', jk: 'L', tglLahir: '2017-02-17', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Heri Susanto', ibu: 'Ningsih', kerjaAyah: 'Pegawai Negeri', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-3b', kelasId: 'kls-3', tingkat: 3, nis: '242503002', nisn: '0173000302', nama: 'Citra Maharani', jk: 'P', tglLahir: '2017-06-29', agama: 'Islam', alamat: 'Jl. Busrut, Pasongsongan, Sumenep', ayah: 'Agus Salim', ibu: 'Kartika Dewi', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Karyawan Swasta' },
  { id: 'sis-3c', kelasId: 'kls-3', tingkat: 3, nis: '242503003', nisn: '0173000303', nama: 'Fikri Maulana', jk: 'L', tglLahir: '2017-10-11', agama: 'Islam', alamat: 'Desa Rajun, Kec. Pasongsongan, Sumenep', ayah: 'Moh. Zainal', ibu: 'Umi Kulsum', kerjaAyah: 'Petani', kerjaIbu: 'Pedagang' },

  // Kelas 4
  { id: 'sis-1', kelasId: 'kls-4', tingkat: 4, nis: '232404001', nisn: '0154829101', nama: 'Ahmad Fauzan Pratama', jk: 'L', tglLahir: '2016-04-12', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Hendra Pratama', ibu: 'Nurul Hidayah', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-2', kelasId: 'kls-4', tingkat: 4, nis: '232404002', nisn: '0154829102', nama: 'Aisyah Putri Ramadhani', jk: 'P', tglLahir: '2016-07-21', agama: 'Islam', alamat: 'Jl. Busrut, Pasongsongan, Sumenep', ayah: 'Rahmat Hidayat', ibu: 'Dewi Kusuma', kerjaAyah: 'Karyawan Swasta', kerjaIbu: 'Tidak bekerja' },
  { id: 'sis-3', kelasId: 'kls-4', tingkat: 4, nis: '232404003', nisn: '0154829103', nama: 'Bagas Aditya Nugroho', jk: 'L', tglLahir: '2016-02-05', agama: 'Kristen', alamat: 'Desa Rajun, Kec. Pasongsongan, Sumenep', ayah: 'Dwi Nugroho', ibu: 'Maria Christina', kerjaAyah: 'Pegawai Negeri', kerjaIbu: 'Guru' },

  // Kelas 5
  { id: 'sis-5', kelasId: 'kls-5', tingkat: 5, nis: '222305001', nisn: '0143918201', nama: 'Dimas Arya Saputra', jk: 'L', tglLahir: '2015-05-19', agama: 'Islam', alamat: 'Desa Campaka, Kec. Pasongsongan, Sumenep', ayah: 'Slamet Riyadi', ibu: 'Sri Wahyuni', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Tidak bekerja' },
  { id: 'sis-6', kelasId: 'kls-5', tingkat: 5, nis: '222305002', nisn: '0143918202', nama: 'Nadia Safira Azzahra', jk: 'P', tglLahir: '2015-11-08', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Fajar Sidik', ibu: 'Rina Marlina', kerjaAyah: 'Karyawan Swasta', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-5c', kelasId: 'kls-5', tingkat: 5, nis: '222305003', nisn: '0143918203', nama: 'Clarissa Angelica Tan', jk: 'P', tglLahir: '2015-09-14', agama: 'Katolik', alamat: 'Desa Panaongan, Kec. Pasongsongan, Sumenep', ayah: 'Andreas Tan', ibu: 'Yohana Wijaya', kerjaAyah: 'Pedagang', kerjaIbu: 'Wiraswasta' },

  // Kelas 6
  { id: 'sis-6a', kelasId: 'kls-6', tingkat: 6, nis: '212206001', nisn: '0135000601', nama: 'Farhan Dwi Kusuma', jk: 'L', tglLahir: '2014-01-24', agama: 'Islam', alamat: 'Desa Pasongsongan, Kec. Pasongsongan, Sumenep', ayah: 'Kusuma Hadi', ibu: 'Siti Fatimah', kerjaAyah: 'Wiraswasta', kerjaIbu: 'Ibu Rumah Tangga' },
  { id: 'sis-6b', kelasId: 'kls-6', tingkat: 6, nis: '212206002', nisn: '0135000602', nama: 'Kayla Anindya Putri', jk: 'P', tglLahir: '2014-05-30', agama: 'Islam', alamat: 'Jl. Busrut, Pasongsongan, Sumenep', ayah: 'Eko Prasetyo', ibu: 'Ratih Purnama', kerjaAyah: 'Pegawai Negeri', kerjaIbu: 'Guru' },
  { id: 'sis-6c', kelasId: 'kls-6', tingkat: 6, nis: '212206003', nisn: '0135000603', nama: 'Zidan Al-Farizi', jk: 'L', tglLahir: '2014-09-10', agama: 'Islam', alamat: 'Desa Campaka, Kec. Pasongsongan, Sumenep', ayah: 'Abdul Karim', ibu: 'Nur Hayati', kerjaAyah: 'Petani', kerjaIbu: 'Pedagang' },
];

export const DEFAULT_SISWA: Siswa[] = SEED_STUDENTS.map((s, idx) => ({
  id: s.id,
  kelasId: s.kelasId,
  nis: s.nis,
  nisn: s.nisn,
  nama: s.nama,
  jenisKelamin: s.jk,
  tempatLahir: 'Sumenep',
  tanggalLahir: s.tglLahir,
  agama: s.agama,
  statusDalamKeluarga: 'Anak Kandung',
  anakKe: String((idx % 2) + 1),
  alamat: s.alamat,
  nomorTelepon: '',
  sekolahAsal: 'TK Tunas Harapan',
  diterimaDiKelas: '1',
  tanggalDiterima: `${2027 - s.tingkat}-07-17`,
  namaAyah: s.ayah,
  namaIbu: s.ibu,
  alamatOrangTua: s.alamat,
  teleponOrangTua: '',
  pekerjaanAyah: s.kerjaAyah,
  pekerjaanIbu: s.kerjaIbu,
  dapodikPesertaDidikId: `pd-${s.nisn}`,
}));

function buildSampleNilai(): NilaiRapor[] {
  const now = new Date().toISOString();
  const result: NilaiRapor[] = [];

  DEFAULT_SISWA.forEach((siswa, sIdx) => {
    const kelas = DEFAULT_KELAS.find((k) => k.id === siswa.kelasId);
    const tingkat = kelas?.tingkat ?? 4;
    const classMapel = getMapelForKelas(DEFAULT_MAPEL, siswa.kelasId);

    classMapel.forEach((mpl, mIdx) => {
      const target = 78 + ((sIdx * 5 + mIdx * 3) % 17); // 78..94
      const s1 = Math.min(100, target - 2);
      const s2 = Math.min(100, target + 1);
      const s3 = Math.min(100, target);
      const s4 = Math.min(100, target + 1);
      const sas = target;
      const nilaiAkhir = Math.round((s1 + s2 + s3 + s4 + sas) / 5);

      const activeTps = mpl.tpList.filter((t) => t.tingkat === tingkat && t.aktif !== false);
      const tpFirst = activeTps[0] ?? mpl.tpList.find((t) => t.tingkat === tingkat);
      const tpSecond = activeTps[1] ?? tpFirst;
      const tpDesc = tpFirst
        ? tpFirst.deskripsi
        : `menguasai kompetensi dasar mata pelajaran ${mpl.nama}`;

      result.push({
        id: `2026/2027__Ganjil__${siswa.id}__${mpl.id}`,
        siswaId: siswa.id,
        mapelId: mpl.id,
        tahunAjaran: '2026/2027',
        semester: 'Ganjil',
        sumatif1: s1,
        sumatif2: s2,
        sumatif3: s3,
        sumatif4: s4,
        sas,
        nilaiAkhir,
        tpOptimalIds: tpFirst ? [tpFirst.id] : [],
        tpPerluPeningkatanIds: nilaiAkhir < 84 && tpSecond && tpSecond.id !== tpFirst?.id ? [tpSecond.id] : [],
        deskripsiTercapai: `Menunjukkan penguasaan yang baik dalam ${tpDesc}.`,
        deskripsiPerluBimbingan:
          nilaiAkhir < 84 && tpSecond
            ? `Perlu pendampingan lebih lanjut dalam ${tpSecond.deskripsi}.`
            : '',
        updatedAt: now,
      });
    });
  });

  return result;
}

function buildSampleCatatan(): CatatanSiswa[] {
  const now = new Date().toISOString();
  const sampleKokurikulerBaik =
    'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler Pohon Persahabatan. Pada dimensi keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa, ananda cakap dalam subdimensi hubungan dengan Tuhan Yang Maha Esa. Pada dimensi komunikasi, ananda cakap dalam subdimensi berbicara.';
  const sampleKokurikulerCukup =
    'Pada semester ini, ananda menunjukkan capaian yang cukup baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler Pohon Persahabatan. Pada dimensi keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa, ananda berkembang dalam subdimensi hubungan dengan Tuhan Yang Maha Esa. Pada dimensi komunikasi, ananda berkembang dalam subdimensi berbicara.';

  return DEFAULT_SISWA.map((siswa, idx) => {
    const kelas = DEFAULT_KELAS.find((k) => k.id === siswa.kelasId);
    const tingkat = kelas?.tingkat ?? 4;
    const isHigh = idx % 3 !== 2;

    return {
      id: `2026/2027__Ganjil__${siswa.id}`,
      siswaId: siswa.id,
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: idx % 4 === 0 ? 1 : 0,
      izin: idx % 5 === 0 ? 1 : 0,
      tanpaKeterangan: 0,
      ekskul: [
        {
          id: `eks-${siswa.id}-1`,
          nama: 'Pramuka',
          predikat: isHigh ? 'Sangat Baik' : 'Baik',
          keterangan: isHigh
            ? 'Aktif dan disiplin mengikuti latihan kepramukaan dengan semangat kerja sama yang baik.'
            : 'Mengikuti kegiatan kepramukaan secara tertib.',
        },
        ...(idx % 2 === 0
          ? [
              {
                id: `eks-${siswa.id}-2`,
                nama: tingkat <= 2 ? 'Menggambar & Mewarnai' : 'Baca Tulis Quran',
                predikat: 'Baik' as const,
                keterangan:
                  tingkat <= 2
                    ? 'Menunjukkan kreativitas dan kerapian dalam berkarya.'
                    : 'Sudah dapat membaca dan menghafal surat-surat pendek dengan baik.',
              },
            ]
          : []),
      ],
      kokurikuler: isHigh ? sampleKokurikulerBaik : sampleKokurikulerCukup,
      catatanWaliKelas: isHigh
        ? 'Tetap pertahankan pencapaianmu. Semangatmu dalam belajar dan sikap santunmu sangat dihargai!'
        : 'Terus tingkatkan semangat belajar dan ketelitian agar prestasi lebih gemilang di semester berikutnya.',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 112 + tingkat * 6 + (idx % 3),
      beratBadanKg: 19 + tingkat * 3 + (idx % 2),
      updatedAt: now,
    };
  });
}

export const DEFAULT_DAPODIK_CONFIG: DapodikConfig = {
  id: 'default',
  baseUrl: 'http://localhost:5774',
  npsn: '',
  token: '',
  mode: 'proxy',
  autoMapByNisn: true,
};

export const DEFAULT_DAPODIK_LOGS: DapodikSyncLog[] = [];

export function createInitialSnapshot(): ERaporDatabaseSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    sekolah: { ...DEFAULT_SEKOLAH },
    kelas: DEFAULT_KELAS.map((k) => ({ ...k })),
    siswa: DEFAULT_SISWA.map((s) => ({ ...s })),
    mapel: DEFAULT_MAPEL.map((m) => ({
      ...m,
      kelasIds: m.kelasIds ? [...m.kelasIds] : undefined,
      tpList: m.tpList.map((t) => ({ ...t })),
    })),
    nilai: buildSampleNilai(),
    catatan: buildSampleCatatan(),
    dapodikConfig: { ...DEFAULT_DAPODIK_CONFIG },
    dapodikLogs: [],
  };
}

export function createEmptySnapshot(): ERaporDatabaseSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    sekolah: {
      ...DEFAULT_SEKOLAH,
      namaSekolah: 'SD Negeri / Swasta',
      npsn: '',
      nss: '',
      alamat: '',
      kepalaSekolah: '',
      nipKepalaSekolah: '',
    },
    kelas: [],
    siswa: [],
    mapel: DEFAULT_MAPEL.map((m) => ({
      ...m,
      kelasIds: undefined,
      tpList: m.tpList.map((t) => ({ ...t })),
    })),
    nilai: [],
    catatan: [],
    dapodikConfig: { ...DEFAULT_DAPODIK_CONFIG, npsn: '' },
    dapodikLogs: [],
  };
}
