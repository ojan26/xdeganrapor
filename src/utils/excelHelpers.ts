import * as XLSX from 'xlsx';
import type {
  CatatanSiswa,
  EkskulItem,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { buildCatatanId, buildNilaiId, generateDeskripsiOtomatis } from './gradeHelpers';

function normalizeKey(raw: string): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function excelSerialToIso(val: unknown): string {
  if (val == null || val === '') return '';
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    // Convert Excel serial date to YYYY-MM-DD
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  // Support DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return str;
}

function pickField(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const target = normalizeKey(cand);
    const match = entries.find(([k]) => normalizeKey(k) === target);
    if (match && match[1] != null && String(match[1]).trim() !== '') {
      return String(match[1]).trim();
    }
  }
  return '';
}

function pickRaw(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const target = normalizeKey(cand);
    const match = entries.find(([k]) => normalizeKey(k) === target);
    if (match && match[1] != null && String(match[1]).trim() !== '') {
      return match[1];
    }
  }
  return undefined;
}

async function readSheetRows(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
}

export function downloadSiswaExcelTemplate(kelasList: Kelas[]): void {
  const sampleKelas = kelasList[0]?.nama ?? 'Kelas 1';
  const rows = [
    {
      NIS: '1654',
      NISN: '3194658055',
      'Nama Lengkap': 'AHMAD HANDIAKSAH AIRLANGGA',
      'JK (L/P)': 'L',
      'Tempat Lahir': 'Sumenep',
      'Tanggal Lahir (YYYY-MM-DD)': '2018-04-12',
      Agama: 'Islam',
      'Status dalam Keluarga': 'Anak Kandung',
      'Anak ke': '1',
      Alamat: 'Jl. Busrut No.34, Pasongsongan, Sumenep',
      'No Telepon': '',
      'Sekolah Asal': 'TK Tunas Bangsa',
      'Diterima di Kelas': 'I',
      'Tanggal Diterima (YYYY-MM-DD)': '2025-07-14',
      'Nama Ayah': 'SULIMAN',
      'Pekerjaan Ayah': 'Wiraswasta',
      'Nama Ibu': 'SITI FATIMAH',
      'Pekerjaan Ibu': 'Tidak bekerja',
      'Alamat Orang Tua': 'Jl. Busrut No.34, Pasongsongan, Sumenep',
      'No Telepon Orang Tua': '',
      'Nama Wali': '',
      'Pekerjaan Wali': '',
      'Alamat Wali': '',
      'Nama Kelas': sampleKelas,
    },
  ];

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
    { wch: 9 },
    { wch: 15 },
    { wch: 22 },
    { wch: 10 },
    { wch: 20 },
    { wch: 9 },
    { wch: 24 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 24 },
    { wch: 18 },
    { wch: 15 },
    { wch: 18 },
    { wch: 15 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 15 },
    { wch: 22 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
  XLSX.writeFile(wb, 'Template_Import_Data_Siswa_SD.xlsx');
}

export async function importSiswaFromExcelFile(
  file: File,
  existingList: Siswa[],
  kelasList: Kelas[],
  defaultKelasId: string
): Promise<{ nextList: Siswa[]; added: number; updated: number }> {
  const rows = await readSheetRows(file);
  if (rows.length === 0) {
    return { nextList: existingList, added: 0, updated: 0 };
  }

  const nextList = [...existingList];
  const indexByNisn = new Map<string, number>();
  const indexByNis = new Map<string, number>();

  nextList.forEach((s, idx) => {
    if (s.nisn && s.nisn !== '-') indexByNisn.set(s.nisn.trim(), idx);
    if (s.nis && s.nis !== '-') indexByNis.set(s.nis.trim(), idx);
  });

  let added = 0;
  let updated = 0;

  rows.forEach((row, i) => {
    const nama = pickField(row, ['Nama Lengkap', 'Nama Siswa', 'Nama Peserta Didik', 'Nama']);
    if (!nama) return;

    const nis = pickField(row, ['NIS', 'Nomor Induk', 'No Induk', 'NIPD']);
    const nisn = pickField(row, ['NISN']);
    const jkRaw = pickField(row, ['JK (L/P)', 'JK', 'Jenis Kelamin', 'L/P', 'Gender']);
    const jenisKelamin: 'L' | 'P' = jkRaw.toUpperCase().startsWith('P') ? 'P' : 'L';
    const tempatLahir = pickField(row, ['Tempat Lahir', 'Tmp Lahir']);
    const tglLahirRaw = pickRaw(row, [
      'Tanggal Lahir (YYYY-MM-DD)',
      'Tanggal Lahir',
      'Tgl Lahir',
    ]);
    const tanggalLahir = excelSerialToIso(tglLahirRaw);
    const agama = pickField(row, ['Agama']);
    const statusDalamKeluarga = pickField(row, ['Status dalam Keluarga', 'Status Keluarga']);
    const anakKe = pickField(row, ['Anak ke', 'Anak Ke-']);
    const alamat = pickField(row, ['Alamat', 'Alamat Peserta Didik', 'Alamat Rumah']);
    const nomorTelepon = pickField(row, ['No Telepon', 'Nomor Telepon', 'Nomor Telepon Rumah', 'Telp', 'HP']);
    const sekolahAsal = pickField(row, ['Sekolah Asal', 'Asal Sekolah', 'TK/RA']);
    const diterimaDiKelas = pickField(row, ['Diterima di Kelas', 'Di Kelas']);
    const tglDiterimaRaw = pickRaw(row, ['Tanggal Diterima (YYYY-MM-DD)', 'Tanggal Diterima', 'Pada Tanggal']);
    const tanggalDiterima = excelSerialToIso(tglDiterimaRaw);
    const namaAyah = pickField(row, ['Nama Ayah', 'Ayah']);
    const pekerjaanAyah = pickField(row, ['Pekerjaan Ayah']);
    const namaIbu = pickField(row, ['Nama Ibu', 'Ibu']);
    const pekerjaanIbu = pickField(row, ['Pekerjaan Ibu']);
    const alamatOrangTua = pickField(row, ['Alamat Orang Tua', 'Alamat Ortu']);
    const teleponOrangTua = pickField(row, ['No Telepon Orang Tua', 'Telepon Orang Tua', 'Telp Ortu']);
    const namaWali = pickField(row, ['Nama Wali', 'Nama Wali Siswa', 'Wali']);
    const pekerjaanWali = pickField(row, ['Pekerjaan Wali']);
    const alamatWali = pickField(row, ['Alamat Wali', 'Alamat Wali Peserta Didik']);
    const namaKelas = pickField(row, ['Nama Kelas', 'Kelas', 'Rombel']);

    const matchedKelas = kelasList.find(
      (k) => namaKelas && k.nama.toLowerCase() === namaKelas.toLowerCase()
    );
    const kelasId = matchedKelas?.id ?? defaultKelasId;

    const existingIdx =
      (nisn && indexByNisn.has(nisn) ? indexByNisn.get(nisn) : undefined) ??
      (nis && indexByNis.has(nis) ? indexByNis.get(nis) : undefined);

    if (existingIdx !== undefined) {
      const prev = nextList[existingIdx];
      nextList[existingIdx] = {
        ...prev,
        kelasId: matchedKelas?.id ?? prev.kelasId,
        nis: nis || prev.nis,
        nisn: nisn || prev.nisn,
        nama: nama || prev.nama,
        jenisKelamin: jkRaw ? jenisKelamin : prev.jenisKelamin,
        tempatLahir: tempatLahir || prev.tempatLahir,
        tanggalLahir: tanggalLahir || prev.tanggalLahir,
        agama: agama || prev.agama,
        statusDalamKeluarga: statusDalamKeluarga || prev.statusDalamKeluarga,
        anakKe: anakKe || prev.anakKe,
        alamat: alamat || prev.alamat,
        nomorTelepon: nomorTelepon || prev.nomorTelepon,
        sekolahAsal: sekolahAsal || prev.sekolahAsal,
        diterimaDiKelas: diterimaDiKelas || prev.diterimaDiKelas,
        tanggalDiterima: tanggalDiterima || prev.tanggalDiterima,
        namaAyah: namaAyah || prev.namaAyah,
        pekerjaanAyah: pekerjaanAyah || prev.pekerjaanAyah,
        namaIbu: namaIbu || prev.namaIbu,
        pekerjaanIbu: pekerjaanIbu || prev.pekerjaanIbu,
        alamatOrangTua: alamatOrangTua || prev.alamatOrangTua,
        teleponOrangTua: teleponOrangTua || prev.teleponOrangTua,
        namaWali: namaWali || prev.namaWali,
        pekerjaanWali: pekerjaanWali || prev.pekerjaanWali,
        alamatWali: alamatWali || prev.alamatWali,
      };
      updated++;
    } else {
      const newItem: Siswa = {
        id: `sis-xls-${Date.now()}-${i}`,
        kelasId,
        nis: nis || '-',
        nisn: nisn || '-',
        nama,
        jenisKelamin,
        tempatLahir: tempatLahir || '-',
        tanggalLahir: tanggalLahir || '2016-01-01',
        agama: agama || 'Islam',
        statusDalamKeluarga: statusDalamKeluarga || 'Anak Kandung',
        anakKe: anakKe || undefined,
        alamat: alamat || '-',
        nomorTelepon: nomorTelepon || undefined,
        sekolahAsal: sekolahAsal || undefined,
        diterimaDiKelas: diterimaDiKelas || 'I',
        tanggalDiterima: tanggalDiterima || undefined,
        namaAyah: namaAyah || '-',
        pekerjaanAyah: pekerjaanAyah || undefined,
        namaIbu: namaIbu || '-',
        pekerjaanIbu: pekerjaanIbu || undefined,
        alamatOrangTua: alamatOrangTua || alamat || undefined,
        teleponOrangTua: teleponOrangTua || undefined,
        namaWali: namaWali || undefined,
        pekerjaanWali: pekerjaanWali || undefined,
        alamatWali: alamatWali || undefined,
      };
      const newIdx = nextList.length;
      nextList.push(newItem);
      if (nisn && nisn !== '-') indexByNisn.set(nisn, newIdx);
      if (nis && nis !== '-') indexByNis.set(nis, newIdx);
      added++;
    }
  });

  return { nextList, added, updated };
}

export function downloadNilaiExcelTemplate(
  sekolah: SekolahInfo,
  kelas: Kelas,
  mapel: MataPelajaran,
  studentsInClass: Siswa[],
  nilaiList: NilaiRapor[]
): void {
  const rows = studentsInClass.map((s, idx) => {
    const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, s.id, mapel.id);
    const existing = nilaiList.find((n) => n.id === id);
    return {
      No: idx + 1,
      NISN: s.nisn,
      NIS: s.nis,
      'Nama Siswa': s.nama,
      'Nilai Akhir': existing && existing.nilaiAkhir > 0 ? existing.nilaiAkhir : '',
      'Deskripsi Tercapai': existing?.deskripsiTercapai || '',
      'Deskripsi Perlu Peningkatan': existing?.deskripsiPerluBimbingan || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 15 },
    { wch: 10 },
    { wch: 30 },
    { wch: 13 },
    { wch: 48 },
    { wch: 44 },
  ];

  const wb = XLSX.utils.book_new();
  const safeSheet = mapel.kode.slice(0, 28) || 'Nilai';
  XLSX.utils.book_append_sheet(wb, ws, safeSheet);
  const safeFile = `Template_Nilai_${kelas.nama.replace(/\s+/g, '_')}_${mapel.kode}.xlsx`;
  XLSX.writeFile(wb, safeFile);
}

export async function importNilaiFromExcelFile(
  file: File,
  sekolah: SekolahInfo,
  kelas: Kelas,
  mapel: MataPelajaran,
  siswaList: Siswa[],
  nilaiList: NilaiRapor[]
): Promise<{ nextList: NilaiRapor[]; imported: number }> {
  const rows = await readSheetRows(file);
  if (rows.length === 0) {
    return { nextList: nilaiList, imported: 0 };
  }

  const byNisn = new Map(siswaList.map((s) => [s.nisn.trim(), s]));
  const byNis = new Map(siswaList.map((s) => [s.nis.trim(), s]));
  const byNama = new Map(siswaList.map((s) => [s.nama.trim().toLowerCase(), s]));

  const nextMap = new Map(nilaiList.map((n) => [n.id, n]));
  const now = new Date().toISOString();
  let imported = 0;

  for (const row of rows) {
    const nisn = pickField(row, ['NISN']);
    const nis = pickField(row, ['NIS', 'Nomor Induk', 'No Induk']);
    const nama = pickField(row, ['Nama Siswa', 'Nama Peserta Didik', 'Nama Lengkap', 'Nama']);

    const siswa =
      (nisn && byNisn.get(nisn)) ||
      (nis && byNis.get(nis)) ||
      (nama && byNama.get(nama.toLowerCase()));
    if (!siswa) continue;

    const rawScore = pickRaw(row, [
      'Nilai Akhir',
      'Nilai Rapor',
      'Nilai',
      'Skor',
      'Angka',
    ]);
    if (rawScore === undefined || String(rawScore).trim() === '') continue;
    const normalizedScore = Number(String(rawScore).replace(',', '.'));
    if (Number.isNaN(normalizedScore)) continue;
    const nilaiAkhir = Math.min(100, Math.max(0, Math.round(normalizedScore)));

    const descTercapai = pickField(row, [
      'Deskripsi Tercapai',
      'Capaian Optimal',
      'Deskripsi Optimal',
      'Capaian Kompetensi',
    ]);
    const descPerlu = pickField(row, [
      'Deskripsi Perlu Peningkatan',
      'Perlu Peningkatan',
      'Perlu Bimbingan',
    ]);

    const id = buildNilaiId(sekolah.tahunAjaran, sekolah.semester, siswa.id, mapel.id);
    const existing = nextMap.get(id);
    const auto = generateDeskripsiOtomatis(nilaiAkhir, mapel, kelas.tingkat);

    nextMap.set(id, {
      id,
      siswaId: siswa.id,
      mapelId: mapel.id,
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      sumatif1: existing?.sumatif1 ?? null,
      sumatif2: existing?.sumatif2 ?? null,
      sumatif3: existing?.sumatif3 ?? null,
      sumatif4: existing?.sumatif4 ?? null,
      sas: existing?.sas ?? null,
      nilaiAkhir,
      manualOverride: true,
      tpOptimalIds: existing?.tpOptimalIds ?? [],
      tpPerluPeningkatanIds: existing?.tpPerluPeningkatanIds ?? [],
      deskripsiTercapai: descTercapai || auto.tercapai,
      deskripsiPerluBimbingan: descPerlu || '',
      updatedAt: now,
    });
    imported++;
  }

  return { nextList: Array.from(nextMap.values()), imported };
}

function normalizeStatusKenaikan(
  raw: string,
  fallback: CatatanSiswa['statusNaikKelas']
): CatatanSiswa['statusNaikKelas'] {
  const val = raw.trim().toLowerCase();
  if (!val) return fallback;
  if (val.includes('lulus')) return 'Lulus';
  if (val.includes('tinggal') || val.includes('tidak naik')) return 'Tinggal Kelas';
  if (val.includes('naik')) return 'Naik Kelas';
  if (val.includes('proses')) return 'Proses Semester';
  return fallback;
}

export function downloadCatatanExcelTemplate(
  sekolah: SekolahInfo,
  kelas: Kelas,
  siswaInClass: Siswa[],
  catatanList: CatatanSiswa[],
  defaultKokurikulerTemplate: string
): void {
  const catatanById = new Map(catatanList.map((c) => [c.id, c]));

  const rows = siswaInClass.map((s, idx) => {
    const id = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
    const cat = catatanById.get(id);
    const ek1 = cat?.ekskul?.[0];
    const ek2 = cat?.ekskul?.[1];
    const ek3 = cat?.ekskul?.[2];

    return {
      No: idx + 1,
      NISN: s.nisn,
      NIS: s.nis,
      'Nama Siswa': s.nama,
      Sakit: cat?.sakit ?? 0,
      Izin: cat?.izin ?? 0,
      Alpa: cat?.tanpaKeterangan ?? 0,
      'Status Kenaikan': cat?.statusNaikKelas ?? 'Proses Semester',
      Kokurikuler: cat?.kokurikuler || defaultKokurikulerTemplate,
      'Ekskul 1': ek1?.nama ?? (idx === 0 && !cat ? 'Pramuka' : ''),
      'Keterangan Ekskul 1':
        ek1?.keterangan ??
        (idx === 0 && !cat
          ? 'Aktif dalam kegiatan, memiliki semangat yang baik dalam melakukan latihan kepramukaan.'
          : ''),
      'Ekskul 2': ek2?.nama ?? '',
      'Keterangan Ekskul 2': ek2?.keterangan ?? '',
      'Ekskul 3': ek3?.nama ?? '',
      'Keterangan Ekskul 3': ek3?.keterangan ?? '',
      'Catatan Wali Kelas': cat?.catatanWaliKelas ?? '',
      'Tanggapan Orang Tua': cat?.tanggapanOrangTua ?? '',
    };
  });

  if (rows.length === 0) {
    rows.push({
      No: 1,
      NISN: '0154829101',
      NIS: '232404001',
      'Nama Siswa': 'CONTOH NAMA SISWA',
      Sakit: 0,
      Izin: 0,
      Alpa: 0,
      'Status Kenaikan': 'Proses Semester',
      Kokurikuler: defaultKokurikulerTemplate,
      'Ekskul 1': 'Pramuka',
      'Keterangan Ekskul 1':
        'Aktif dalam kegiatan, memiliki semangat yang baik dalam melakukan latihan kepramukaan.',
      'Ekskul 2': 'Baca Tulis Quran',
      'Keterangan Ekskul 2':
        'Sudah dapat membaca dan menghafal surat-surat pendek dengan baik dan lancar.',
      'Ekskul 3': '',
      'Keterangan Ekskul 3': '',
      'Catatan Wali Kelas':
        'Tetap pertahankan semangat belajar dan sikap disiplin di sekolah.',
      'Tanggapan Orang Tua': '',
    });
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 11 },
    { wch: 28 },
    { wch: 7 },
    { wch: 7 },
    { wch: 7 },
    { wch: 18 },
    { wch: 50 },
    { wch: 18 },
    { wch: 40 },
    { wch: 18 },
    { wch: 40 },
    { wch: 18 },
    { wch: 40 },
    { wch: 40 },
    { wch: 32 },
  ];

  const guideRows = [
    { Kolom: 'NISN / NIS / Nama Siswa', Keterangan: 'Dipakai untuk mencocokkan data siswa otomatis. Jangan ubah ketiga kolom ini.' },
    { Kolom: 'Sakit / Izin / Alpa', Keterangan: 'Isi angka bulat 0 atau lebih (jumlah hari ketidakhadiran).' },
    { Kolom: 'Status Kenaikan', Keterangan: 'Pilihan: Proses Semester, Naik Kelas, Tinggal Kelas, atau Lulus.' },
    { Kolom: 'Kokurikuler', Keterangan: 'Deskripsi capaian penguatan profil lulusan / kegiatan kokurikuler.' },
    { Kolom: 'Ekskul 1..3 & Keterangan Ekskul 1..3', Keterangan: 'Kosongkan jika siswa tidak mengikuti. Dapat juga menambah kolom Ekskul 4 / 5 bila perlu.' },
    { Kolom: 'Catatan Wali Kelas', Keterangan: 'Pesan motivasi/evaluasi wali kelas untuk ditampilkan pada rapor.' },
    { Kolom: 'Tanggapan Orang Tua', Keterangan: 'Opsional. Kosongkan bila ingin ditulis tangan saat pembagian rapor.' },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 34 }, { wch: 74 }];

  const wb = XLSX.utils.book_new();
  const safeSheet = `Catatan_${kelas.nama.replace(/[^a-zA-Z0-9]/g, '_')}`.slice(0, 28);
  XLSX.utils.book_append_sheet(wb, ws, safeSheet || 'Catatan');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');

  const safeFile = `Template_Kokurikuler_Ekskul_Absensi_${kelas.nama.replace(/\s+/g, '_')}.xlsx`;
  XLSX.writeFile(wb, safeFile);
}

export async function importCatatanFromExcelFile(
  file: File,
  sekolah: SekolahInfo,
  siswaList: Siswa[],
  catatanList: CatatanSiswa[]
): Promise<{ nextList: CatatanSiswa[]; imported: number; skipped: number }> {
  const rows = await readSheetRows(file);
  if (rows.length === 0) {
    return { nextList: catatanList, imported: 0, skipped: 0 };
  }

  const byNisn = new Map(siswaList.map((s) => [s.nisn.trim(), s]));
  const byNis = new Map(siswaList.map((s) => [s.nis.trim(), s]));
  const byNama = new Map(siswaList.map((s) => [s.nama.trim().toLowerCase(), s]));

  const nextMap = new Map(catatanList.map((c) => [c.id, c]));
  const now = new Date().toISOString();
  let imported = 0;
  let skipped = 0;

  const hasAnyKey = (row: Record<string, unknown>, candidates: string[]): boolean => {
    const normalizedKeys = new Set(Object.keys(row).map(normalizeKey));
    return candidates.some((c) => normalizedKeys.has(normalizeKey(c)));
  };

  for (const row of rows) {
    const nisn = pickField(row, ['NISN']);
    const nis = pickField(row, ['NIS', 'Nomor Induk', 'No Induk']);
    const nama = pickField(row, ['Nama Siswa', 'Nama Peserta Didik', 'Nama Lengkap', 'Nama']);

    const siswa =
      (nisn && byNisn.get(nisn)) ||
      (nis && byNis.get(nis)) ||
      (nama && byNama.get(nama.toLowerCase()));

    if (!siswa) {
      if (nisn || nis || nama) skipped++;
      continue;
    }

    const id = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, siswa.id);
    const existing = nextMap.get(id);

    const parseCount = (val: unknown, fallback: number): number => {
      if (val === undefined || val === null || String(val).trim() === '') return fallback;
      const num = Number(String(val).replace(',', '.'));
      if (Number.isNaN(num)) return fallback;
      return Math.max(0, Math.round(num));
    };

    const sakit = parseCount(pickRaw(row, ['Sakit', 'S']), existing?.sakit ?? 0);
    const izin = parseCount(pickRaw(row, ['Izin', 'I']), existing?.izin ?? 0);
    const tanpaKeterangan = parseCount(
      pickRaw(row, ['Alpa', 'Alpha', 'Tanpa Keterangan', 'A']),
      existing?.tanpaKeterangan ?? 0
    );

    const statusKeys = ['Status Kenaikan', 'Status', 'Naik Kelas', 'Keputusan'];
    const rawStatus = pickField(row, statusKeys);
    const statusNaikKelas = normalizeStatusKenaikan(
      rawStatus,
      existing?.statusNaikKelas ?? 'Proses Semester'
    );

    const kokKeys = ['Kokurikuler', 'Deskripsi Kokurikuler', 'Profil Lulusan', 'P5'];
    const kokurikuler = hasAnyKey(row, kokKeys)
      ? pickField(row, kokKeys)
      : existing?.kokurikuler ?? '';

    const catKeys = ['Catatan Wali Kelas', 'Catatan Wali', 'Catatan'];
    const catatanWaliKelas = hasAnyKey(row, catKeys)
      ? pickField(row, catKeys)
      : existing?.catatanWaliKelas ?? '';

    const tanggapanKeys = ['Tanggapan Orang Tua', 'Tanggapan Wali', 'Tanggapan'];
    const tanggapanOrangTua = hasAnyKey(row, tanggapanKeys)
      ? pickField(row, tanggapanKeys)
      : existing?.tanggapanOrangTua ?? '';

    // Check whether the spreadsheet includes any ekskul columns
    let sheetHasEkskulCols = false;
    const parsedEkskul: EkskulItem[] = [];
    for (let i = 1; i <= 5; i++) {
      const nameKeys = [`Ekskul ${i}`, `Ekstrakurikuler ${i}`, `Nama Ekskul ${i}`];
      const ketKeys = [
        `Keterangan Ekskul ${i}`,
        `Ket Ekskul ${i}`,
        `Deskripsi Ekskul ${i}`,
        `Keterangan Ekstrakurikuler ${i}`,
      ];
      const predKeys = [`Predikat Ekskul ${i}`, `Nilai Ekskul ${i}`];

      if (hasAnyKey(row, nameKeys) || hasAnyKey(row, ketKeys)) {
        sheetHasEkskulCols = true;
      }
      const ekNama = pickField(row, nameKeys);
      const ekKet = pickField(row, ketKeys);
      const ekPredRaw = pickField(row, predKeys).toLowerCase();
      let predikat: EkskulItem['predikat'] = 'Baik';
      if (ekPredRaw.includes('sangat')) predikat = 'Sangat Baik';
      else if (ekPredRaw.includes('cukup') || ekPredRaw.includes('kurang')) predikat = 'Cukup';

      if (ekNama || ekKet) {
        parsedEkskul.push({
          id: `eks-${Date.now()}-${imported}-${i}`,
          nama: ekNama || `Ekskul ${i}`,
          predikat,
          keterangan: ekKet,
        });
      }
    }

    nextMap.set(id, {
      id,
      siswaId: siswa.id,
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      sakit,
      izin,
      tanpaKeterangan,
      ekskul: sheetHasEkskulCols ? parsedEkskul : existing?.ekskul ?? [],
      kokurikuler,
      catatanWaliKelas,
      tanggapanOrangTua,
      statusNaikKelas,
      tinggiBadanCm: existing?.tinggiBadanCm,
      beratBadanKg: existing?.beratBadanKg,
      updatedAt: now,
    });
    imported++;
  }

  return { nextList: Array.from(nextMap.values()), imported, skipped };
}
