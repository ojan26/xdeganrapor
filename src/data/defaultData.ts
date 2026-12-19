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

export const DEFAULT_SEKOLAH: SekolahInfo = {
  id: 'primary',
  namaSekolah: 'SD Negeri 01 Nusantara',
  npsn: '20104512',
  nss: '101016004012',
  alamat: 'Jl. Pendidikan Raya No. 14',
  kelurahan: 'Menteng',
  kecamatan: 'Menteng',
  kabupatenKota: 'Jakarta Pusat',
  provinsi: 'DKI Jakarta',
  kodePos: '10310',
  email: 'info@sdn01nusantara.sch.id',
  website: 'https://sdn01nusantara.sch.id',
  kepalaSekolah: 'Dra. Hj. Siti Aminah, M.Pd.',
  nipKepalaSekolah: '196905141994032005',
  tahunAjaran: '2026/2027',
  semester: 'Ganjil',
  kurikulum: 'Kurikulum Merdeka',
  tempatTerbit: 'Jakarta Pusat',
  tanggalRapor: '2026-12-18',
};

export const DEFAULT_KELAS: Kelas[] = [
  {
    id: 'kls-4a',
    nama: 'Kelas IV-A',
    tingkat: 4,
    fase: 'B',
    waliKelas: 'Budi Santoso, S.Pd.SD.',
    nipWaliKelas: '198407122010011014',
    dapodikRombelId: 'rmb-4a-2026',
  },
  {
    id: 'kls-5a',
    nama: 'Kelas V-A',
    tingkat: 5,
    fase: 'C',
    waliKelas: 'Ratna Dewi Lestari, S.Pd.',
    nipWaliKelas: '198811032014022003',
    dapodikRombelId: 'rmb-5a-2026',
  },
];

export const DEFAULT_MAPEL: MataPelajaran[] = [
  {
    id: 'mpl-pai',
    kode: 'PAI',
    nama: 'Pendidikan Agama dan Budi Pekerti',
    kelompok: 'Wajib',
    urutan: 1,
    kktp: 75,
    tpList: [
      { id: 'tp-pai-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'membaca dan memahami pesan pokok QS. Al-Hujurat ayat 13 tentang keragaman' },
      { id: 'tp-pai-2', tingkat: 4, kode: 'TP.4.2', deskripsi: 'meneladani Asmaulhusna Al-Malik, Al-Aziz, Al-Quddus, As-Salam, dan Al-Mu’min dalam perilaku sehari-hari' },
      { id: 'tp-pai-3', tingkat: 5, kode: 'TP.5.1', deskripsi: 'memahami makna hidup saling menghormati dan tugas manusia sebagai khalifah di bumi' },
    ],
  },
  {
    id: 'mpl-ppkn',
    kode: 'PP',
    nama: 'Pendidikan Pancasila',
    kelompok: 'Wajib',
    urutan: 2,
    kktp: 75,
    tpList: [
      { id: 'tp-pp-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'mengidentifikasi makna sila-sila Pancasila dan penerapannya di lingkungan sekolah dan keluarga' },
      { id: 'tp-pp-2', tingkat: 4, kode: 'TP.4.2', deskripsi: 'melaksanakan hak dan kewajiban sebagai anggota keluarga, warga sekolah, dan masyarakat' },
      { id: 'tp-pp-3', tingkat: 5, kode: 'TP.5.1', deskripsi: 'menunjukkan sikap gotong royong serta menghargai keberagaman budaya di Indonesia' },
    ],
  },
  {
    id: 'mpl-bindo',
    kode: 'BIN',
    nama: 'Bahasa Indonesia',
    kelompok: 'Wajib',
    urutan: 3,
    kktp: 75,
    tpList: [
      { id: 'tp-bin-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'memahami ide pokok dan ide pendukung pada teks informatif maupun teks narasi' },
      { id: 'tp-bin-2', tingkat: 4, kode: 'TP.4.2', deskripsi: 'menulis kalimat efektif dengan struktur SPOK serta tanda baca yang tepat' },
      { id: 'tp-bin-3', tingkat: 5, kode: 'TP.5.1', deskripsi: 'menyusun teks eksplanasi dan ringkasan bacaan secara runtut dan komunikatif' },
    ],
  },
  {
    id: 'mpl-mtk',
    kode: 'MTK',
    nama: 'Matematika',
    kelompok: 'Wajib',
    urutan: 4,
    kktp: 72,
    tpList: [
      { id: 'tp-mtk-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'melakukan operasi hitung bilangan cacah sampai 10.000 serta pecahan senilai' },
      { id: 'tp-mtk-2', tingkat: 4, kode: 'TP.4.2', deskripsi: 'mengukur dan menghitung luas serta keliling bangun datar persegi dan persegi panjang' },
      { id: 'tp-mtk-3', tingkat: 5, kode: 'TP.5.1', deskripsi: 'menyelesaikan masalah perkalian dan pembagian pecahan serta desimal dalam konteks sehari-hari' },
    ],
  },
  {
    id: 'mpl-ipas',
    kode: 'IPAS',
    nama: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    kelompok: 'Wajib',
    urutan: 5,
    kktp: 75,
    tpList: [
      { id: 'tp-ipas-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'menganalisis bagian tubuh tumbuhan serta proses fotosintesis bagi kehidupan' },
      { id: 'tp-ipas-2', tingkat: 4, kode: 'TP.4.2', deskripsi: 'menjelaskan wujud zat, perubahannya, dan pemanfaatan gaya dalam kehidupan sehari-hari' },
      { id: 'tp-ipas-3', tingkat: 5, kode: 'TP.5.1', deskripsi: 'mengidentifikasi sistem pernapasan, pencernaan manusia, dan keseimbangan ekosistem' },
    ],
  },
  {
    id: 'mpl-pjok',
    kode: 'PJOK',
    nama: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    kelompok: 'Wajib',
    urutan: 6,
    kktp: 75,
    tpList: [
      { id: 'tp-pjok-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'mempraktikkan variasi gerak dasar lokomotor, nonlokomotor, dan manipulatif dengan koordinasi baik' },
      { id: 'tp-pjok-2', tingkat: 5, kode: 'TP.5.1', deskripsi: 'menerapkan pola gerak kebugaran jasmani dan menjaga kebersihan serta kesehatan reproduksi' },
    ],
  },
  {
    id: 'mpl-seni',
    kode: 'SBK',
    nama: 'Seni Rupa',
    kelompok: 'Wajib',
    urutan: 7,
    kktp: 75,
    tpList: [
      { id: 'tp-seni-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'mengenal unsur rupa garis, bentuk, tekstur, dan warna serta menerapkannya dalam karya gambar dekoratif' },
      { id: 'tp-seni-2', tingkat: 5, kode: 'TP.5.1', deskripsi: 'berkarya seni rupa dua dan tiga dimensi dengan memanfaatkan bahan alam atau daur ulang' },
    ],
  },
  {
    id: 'mpl-bing',
    kode: 'BIG',
    nama: 'Bahasa Inggris',
    kelompok: 'Wajib',
    urutan: 8,
    kktp: 72,
    tpList: [
      { id: 'tp-bing-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'mengungkapkan aktivitas sehari-hari dan angka dalam bahasa Inggris sederhana secara lisan dan tulis' },
      { id: 'tp-bing-2', tingkat: 5, kode: 'TP.5.1', deskripsi: 'mendeskripsikan makanan, rasa, dan waktu dalam kalimat bahasa Inggris sederhana' },
    ],
  },
  {
    id: 'mpl-mulok',
    kode: 'MLK',
    nama: 'Muatan Lokal (Bahasa Daerah)',
    kelompok: 'Muatan Lokal',
    urutan: 9,
    kktp: 75,
    tpList: [
      { id: 'tp-mlk-1', tingkat: 4, kode: 'TP.4.1', deskripsi: 'memahami kosakata santun dan cerita rakyat daerah setempat dengan pelafalan yang tepat' },
    ],
  },
];

export const DEFAULT_SISWA: Siswa[] = [
  {
    id: 'sis-1',
    kelasId: 'kls-4a',
    nis: '232404001',
    nisn: '0154829101',
    nama: 'Ahmad Fauzan Pratama',
    jenisKelamin: 'L',
    tempatLahir: 'Jakarta',
    tanggalLahir: '2016-04-12',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamat: 'Jl. Cempaka Putih Tengah No. 8, Jakarta Pusat',
    nomorTelepon: '',
    sekolahAsal: 'TK Tunas Harapan',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2023-07-17',
    namaAyah: 'Hendra Pratama',
    namaIbu: 'Nurul Hidayah',
    alamatOrangTua: 'Jl. Cempaka Putih Tengah No. 8, Jakarta Pusat',
    teleponOrangTua: '',
    pekerjaanAyah: 'Wiraswasta',
    pekerjaanIbu: 'Ibu Rumah Tangga',
    dapodikPesertaDidikId: 'pd-0154829101',
  },
  {
    id: 'sis-2',
    kelasId: 'kls-4a',
    nis: '232404002',
    nisn: '0154829102',
    nama: 'Aisyah Putri Ramadhani',
    jenisKelamin: 'P',
    tempatLahir: 'Bekasi',
    tanggalLahir: '2016-07-21',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '2',
    alamat: 'Jl. Kramat Kwitang II No. 19, Jakarta Pusat',
    sekolahAsal: 'RA Al-Ikhlas',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2023-07-17',
    namaAyah: 'Rahmat Hidayat',
    namaIbu: 'Dewi Kusuma',
    alamatOrangTua: 'Jl. Kramat Kwitang II No. 19, Jakarta Pusat',
    pekerjaanAyah: 'Karyawan Swasta',
    pekerjaanIbu: 'Tidak bekerja',
    dapodikPesertaDidikId: 'pd-0154829102',
  },
  {
    id: 'sis-3',
    kelasId: 'kls-4a',
    nis: '232404003',
    nisn: '0154829103',
    nama: 'Bagas Aditya Nugroho',
    jenisKelamin: 'L',
    tempatLahir: 'Jakarta',
    tanggalLahir: '2016-02-05',
    agama: 'Kristen',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamat: 'Jl. Salemba Raya Gg. IV No. 5, Jakarta Pusat',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2023-07-17',
    namaAyah: 'Dwi Nugroho',
    namaIbu: 'Maria Christina',
    alamatOrangTua: 'Jl. Salemba Raya Gg. IV No. 5, Jakarta Pusat',
    pekerjaanAyah: 'Pegawai Negeri',
    pekerjaanIbu: 'Guru',
    dapodikPesertaDidikId: 'pd-0154829103',
  },
  {
    id: 'sis-4',
    kelasId: 'kls-4a',
    nis: '232404004',
    nisn: '0154829104',
    nama: 'Clarissa Angelica Tan',
    jenisKelamin: 'P',
    tempatLahir: 'Jakarta',
    tanggalLahir: '2016-09-14',
    agama: 'Katolik',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamat: 'Jl. Cikini Raya No. 42, Jakarta Pusat',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2023-07-17',
    namaAyah: 'Andreas Tan',
    namaIbu: 'Yohana Wijaya',
    alamatOrangTua: 'Jl. Cikini Raya No. 42, Jakarta Pusat',
    pekerjaanAyah: 'Pedagang',
    pekerjaanIbu: 'Wiraswasta',
    dapodikPesertaDidikId: 'pd-0154829104',
  },
  {
    id: 'sis-5',
    kelasId: 'kls-5a',
    nis: '222305001',
    nisn: '0143918201',
    nama: 'Dimas Arya Saputra',
    jenisKelamin: 'L',
    tempatLahir: 'Depok',
    tanggalLahir: '2015-05-19',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '2',
    alamat: 'Jl. Johar Baru III No. 11, Jakarta Pusat',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2022-07-18',
    namaAyah: 'Slamet Riyadi',
    namaIbu: 'Sri Wahyuni',
    alamatOrangTua: 'Jl. Johar Baru III No. 11, Jakarta Pusat',
    pekerjaanAyah: 'Wiraswasta',
    pekerjaanIbu: 'Tidak bekerja',
    dapodikPesertaDidikId: 'pd-0143918201',
  },
  {
    id: 'sis-6',
    kelasId: 'kls-5a',
    nis: '222305002',
    nisn: '0143918202',
    nama: 'Nadia Safira Azzahra',
    jenisKelamin: 'P',
    tempatLahir: 'Jakarta',
    tanggalLahir: '2015-11-08',
    agama: 'Islam',
    statusDalamKeluarga: 'Anak Kandung',
    anakKe: '1',
    alamat: 'Jl. Rawasari Selatan No. 27, Jakarta Pusat',
    diterimaDiKelas: 'I',
    tanggalDiterima: '2022-07-18',
    namaAyah: 'Fajar Sidik',
    namaIbu: 'Rina Marlina',
    alamatOrangTua: 'Jl. Rawasari Selatan No. 27, Jakarta Pusat',
    pekerjaanAyah: 'Karyawan Swasta',
    pekerjaanIbu: 'Ibu Rumah Tangga',
    dapodikPesertaDidikId: 'pd-0143918202',
  },
];

function buildSampleNilai(): NilaiRapor[] {
  const now = new Date().toISOString();
  const baseScores: Record<string, number[]> = {
    'sis-1': [88, 90, 86, 84, 87, 91, 89, 82, 85],
    'sis-2': [92, 91, 93, 88, 90, 88, 94, 89, 90],
    'sis-3': [84, 85, 80, 76, 82, 92, 86, 78, 81],
    'sis-4': [90, 89, 91, 93, 88, 86, 92, 94, 87],
    'sis-5': [85, 83, 84, 81, 86, 90, 84, 80, 83],
    'sis-6': [91, 92, 90, 87, 89, 88, 93, 88, 89],
  };

  const result: NilaiRapor[] = [];
  for (const siswa of DEFAULT_SISWA) {
    const kelas = DEFAULT_KELAS.find((k) => k.id === siswa.kelasId);
    const tingkat = kelas?.tingkat ?? 4;
    const scores = baseScores[siswa.id] ?? [85, 85, 85, 85, 85, 85, 85, 85, 85];

    DEFAULT_MAPEL.forEach((mpl, idx) => {
      const target = scores[idx] ?? 85;
      const s1 = Math.min(100, target - 2);
      const s2 = Math.min(100, target + 1);
      const s3 = Math.min(100, target);
      const s4 = Math.min(100, target + 1);
      const sas = target;
      const nilaiAkhir = Math.round((s1 + s2 + s3 + s4 + sas) / 5);

      const tpMatch = mpl.tpList.find((t) => t.tingkat === tingkat) ?? mpl.tpList[0];
      const tpDesc = tpMatch
        ? tpMatch.deskripsi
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
        deskripsiTercapai: `Menunjukkan penguasaan yang baik dalam ${tpDesc}.`,
        deskripsiPerluBimbingan:
          nilaiAkhir < 82
            ? `Perlu pendampingan lebih lanjut dalam berlatih konsistensi pada materi ${mpl.nama}.`
            : `Dapat meningkatkan ketelitian dalam latihan soal pemahaman lanjutan ${mpl.nama}.`,
        updatedAt: now,
      });
    });
  }
  return result;
}

function buildSampleCatatan(): CatatanSiswa[] {
  const now = new Date().toISOString();
  const sampleKokurikulerBaik =
    'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler Pohon Persahabatan. Pada dimensi keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa, ananda cakap dalam subdimensi hubungan dengan Tuhan Yang Maha Esa. Pada dimensi komunikasi, ananda cakap dalam subdimensi berbicara.';
  const sampleKokurikulerCukup =
    'Pada semester ini, ananda menunjukkan capaian yang cukup baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler Pohon Persahabatan. Pada dimensi keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa, ananda berkembang dalam subdimensi hubungan dengan Tuhan Yang Maha Esa. Pada dimensi komunikasi, ananda berkembang dalam subdimensi berbicara.';

  return [
    {
      id: '2026/2027__Ganjil__sis-1',
      siswaId: 'sis-1',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 1,
      izin: 0,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Aktif dalam kegiatan, memiliki semangat yang baik dalam melakukan latihan kepramukaan.' },
        { id: 'eks-2', nama: 'Baca Tulis Quran', predikat: 'Baik', keterangan: 'Sudah dapat membaca dan menghafal surat-surat pendek dengan baik dan lancar.' },
      ],
      kokurikuler: sampleKokurikulerBaik,
      catatanWaliKelas: 'Tetap pertahankan pencapaianmu. Semangatmu dalam belajar dan hasil prestasimu mencerminkan sikap positif yang sangat dihargai!',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 136,
      beratBadanKg: 31,
      updatedAt: now,
    },
    {
      id: '2026/2027__Ganjil__sis-2',
      siswaId: 'sis-2',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 0,
      izin: 1,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Disiplin dan mampu menjadi pemimpin regu dengan baik.' },
        { id: 'eks-3', nama: 'Seni Tari Tradisional', predikat: 'Sangat Baik', keterangan: 'Menguasai gerak tari kreasi daerah dengan luwes dan percaya diri.' },
      ],
      kokurikuler: sampleKokurikulerBaik,
      catatanWaliKelas: 'Tetap pertahankan pencapaianmu. Semangatmu dalam belajar dan hasil prestasimu mencerminkan sikap positif yang sangat dihargai!',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 134,
      beratBadanKg: 29,
      updatedAt: now,
    },
    {
      id: '2026/2027__Ganjil__sis-3',
      siswaId: 'sis-3',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 2,
      izin: 1,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Baik', keterangan: 'Mengikuti kegiatan kepramukaan secara tertib.' },
        { id: 'eks-4', nama: 'Pencak Silat', predikat: 'Sangat Baik', keterangan: 'Terampil mempraktikkan jurus dasar dan menjunjung kedisiplinan.' },
      ],
      kokurikuler: sampleKokurikulerCukup,
      catatanWaliKelas: 'Dorong semangat belajarmu ke tingkat yang lebih tinggi agar prestasi gemilang bisa kamu raih di masa depan.',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 139,
      beratBadanKg: 34,
      updatedAt: now,
    },
    {
      id: '2026/2027__Ganjil__sis-4',
      siswaId: 'sis-4',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 0,
      izin: 0,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Hadir penuh dan bertanggung jawab dalam tugas kelompok.' },
        { id: 'eks-5', nama: 'English Club', predikat: 'Sangat Baik', keterangan: 'Mampu berkomunikasi dengan kosakata bahasa Inggris secara percaya diri.' },
      ],
      kokurikuler: sampleKokurikulerBaik,
      catatanWaliKelas: 'Tetap pertahankan pencapaianmu. Rasa ingin tahu dan ketekunanmu dalam belajar patut dibanggakan!',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 135,
      beratBadanKg: 30,
      updatedAt: now,
    },
    {
      id: '2026/2027__Ganjil__sis-5',
      siswaId: 'sis-5',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 1,
      izin: 1,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Baik', keterangan: 'Aktif mengikuti latihan mingguan.' },
      ],
      kokurikuler: sampleKokurikulerBaik,
      catatanWaliKelas: 'Dorong semangat belajarmu ke tingkat yang lebih tinggi agar prestasi gemilang bisa kamu raih di masa depan.',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 143,
      beratBadanKg: 36,
      updatedAt: now,
    },
    {
      id: '2026/2027__Ganjil__sis-6',
      siswaId: 'sis-6',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      sakit: 0,
      izin: 0,
      tanpaKeterangan: 0,
      ekskul: [
        { id: 'eks-1', nama: 'Pramuka', predikat: 'Sangat Baik', keterangan: 'Menjadi teladan kedisiplinan di barung/regunya.' },
        { id: 'eks-6', nama: 'Dokter Kecil / UKS', predikat: 'Sangat Baik', keterangan: 'Sigap membantu kegiatan kesehatan sekolah.' },
      ],
      kokurikuler: sampleKokurikulerBaik,
      catatanWaliKelas: 'Tetap pertahankan pencapaianmu. Semangatmu dalam belajar dan membantu teman sangat menginspirasi!',
      statusNaikKelas: 'Proses Semester',
      tinggiBadanCm: 141,
      beratBadanKg: 33,
      updatedAt: now,
    },
  ];
}

export const DEFAULT_DAPODIK_CONFIG: DapodikConfig = {
  id: 'default',
  baseUrl: 'http://localhost:5774',
  npsn: '20104512',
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
    mapel: DEFAULT_MAPEL.map((m) => ({ ...m, tpList: m.tpList.map((t) => ({ ...t })) })),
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
    mapel: DEFAULT_MAPEL.map((m) => ({ ...m, tpList: m.tpList.map((t) => ({ ...t })) })),
    nilai: [],
    catatan: [],
    dapodikConfig: { ...DEFAULT_DAPODIK_CONFIG, npsn: '' },
    dapodikLogs: [],
  };
}
