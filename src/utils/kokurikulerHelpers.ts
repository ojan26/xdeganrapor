import * as XLSX from 'xlsx';
import type {
  CatatanSiswa,
  Kelas,
  KokurikulerDetail,
  KokurikulerPredikat,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { buildCatatanId } from './gradeHelpers';

export interface KokurikulerDimensiMeta {
  id: string;
  kode: string;
  nama: string;
  subdimensiDefault: string;
}

export const KOKURIKULER_DIMENSI_LIST: KokurikulerDimensiMeta[] = [
  {
    id: 'keimanan',
    kode: 'D1',
    nama: 'Keimanan dan Ketakwaan terhadap Tuhan YME',
    subdimensiDefault: 'hubungan dengan Tuhan Yang Maha Esa dan akhlak mulia',
  },
  {
    id: 'kewargaan',
    kode: 'D2',
    nama: 'Kewargaan',
    subdimensiDefault: 'kepedulian terhadap lingkungan dan menghargai keberagaman',
  },
  {
    id: 'penalaran_kritis',
    kode: 'D3',
    nama: 'Penalaran Kritis',
    subdimensiDefault: 'mengidentifikasi dan memecahkan masalah sederhana',
  },
  {
    id: 'kreativitas',
    kode: 'D4',
    nama: 'Kreativitas',
    subdimensiDefault: 'menghasilkan gagasan dan karya sederhana',
  },
  {
    id: 'kolaborasi',
    kode: 'D5',
    nama: 'Kolaborasi',
    subdimensiDefault: 'bekerja sama dan saling membantu dalam kelompok',
  },
  {
    id: 'kemandirian',
    kode: 'D6',
    nama: 'Kemandirian',
    subdimensiDefault: 'tanggung jawab dan menyelesaikan tugas secara mandiri',
  },
  {
    id: 'kesehatan',
    kode: 'D7',
    nama: 'Kesehatan',
    subdimensiDefault: 'menjaga kebersihan diri dan pola hidup sehat',
  },
  {
    id: 'komunikasi',
    kode: 'D8',
    nama: 'Komunikasi',
    subdimensiDefault: 'berbicara dan menyampaikan gagasan dengan santun',
  },
];

export const DEFAULT_KOKURIKULER_KEGIATAN = 'Pohon Persahabatan';
export const DEFAULT_DIMENSI_AKTIF = ['keimanan', 'kolaborasi', 'kemandirian', 'komunikasi'];

export const KOKURIKULER_PREDIKAT_META: Record<
  KokurikulerPredikat,
  { label: string; short: string; phrase: string; badgeClass: string }
> = {
  SB: {
    label: 'Sangat Baik',
    short: 'SB',
    phrase: 'sangat cakap',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  B: {
    label: 'Baik',
    short: 'B',
    phrase: 'cakap',
    badgeClass: 'border-blue-200 bg-blue-50 text-[#0f4494]',
  },
  C: {
    label: 'Cukup',
    short: 'C',
    phrase: 'mulai berkembang',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  PB: {
    label: 'Perlu Bimbingan',
    short: 'PB',
    phrase: 'perlu bimbingan',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

export function normalizeKokurikulerPredikat(raw: unknown): KokurikulerPredikat | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'SB' || s === 'SANGAT BAIK' || s === '4' || s === 'A') return 'SB';
  if (s === 'B' || s === 'BAIK' || s === '3' || s === 'BSH') return 'B';
  if (s === 'C' || s === 'CUKUP' || s === '2' || s === 'MB') return 'C';
  if (s === 'PB' || s === 'PERLU BIMBINGAN' || s === 'KURANG' || s === '1' || s === 'BB' || s === 'D') {
    return 'PB';
  }
  return null;
}

function getScoreValue(p: KokurikulerPredikat): number {
  if (p === 'SB') return 4;
  if (p === 'B') return 3;
  if (p === 'C') return 2;
  return 1;
}

export function getOverallPredikat(
  detail?: KokurikulerDetail
): KokurikulerPredikat | null {
  if (!detail) return null;
  const activeValues = detail.dimensiAktif
    .map((id) => detail.nilaiDimensi[id])
    .filter((v): v is KokurikulerPredikat => Boolean(v));
  if (activeValues.length === 0) return null;
  const avg =
    activeValues.reduce((sum, p) => sum + getScoreValue(p), 0) / activeValues.length;
  if (avg >= 3.5) return 'SB';
  if (avg >= 2.5) return 'B';
  if (avg >= 1.75) return 'C';
  return 'PB';
}

export function generateKokurikulerDeskripsi(detail: KokurikulerDetail): string {
  const kegiatan = detail.kegiatan.trim() || DEFAULT_KOKURIKULER_KEGIATAN;
  const entries = detail.dimensiAktif
    .map((id) => {
      const meta = KOKURIKULER_DIMENSI_LIST.find((d) => d.id === id);
      const predikat = detail.nilaiDimensi[id];
      if (!meta || !predikat) return null;
      return { meta, predikat };
    })
    .filter((e): e is { meta: KokurikulerDimensiMeta; predikat: KokurikulerPredikat } => e !== null);

  if (entries.length === 0) {
    return `Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan melalui kegiatan kokurikuler ${kegiatan}.`;
  }

  const overall = getOverallPredikat(detail) ?? 'B';
  const overallLabel = KOKURIKULER_PREDIKAT_META[overall].label.toLowerCase();
  const sentences = [
    `Pada semester ini, ananda menunjukkan capaian yang ${overallLabel} dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler ${kegiatan}.`,
  ];

  for (const { meta, predikat } of entries) {
    const phrase = KOKURIKULER_PREDIKAT_META[predikat].phrase;
    sentences.push(
      `Pada dimensi ${meta.nama.toLowerCase()}, ananda ${phrase} dalam ${meta.subdimensiDefault}.`
    );
  }

  return sentences.join(' ');
}

function sanitizeFileName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function downloadKokurikulerExcelTemplate(
  sekolah: SekolahInfo,
  kelas: Kelas,
  students: Siswa[],
  catatanList: CatatanSiswa[],
  kegiatanDefault: string,
  dimensiAktif: string[]
): void {
  const wb = XLSX.utils.book_new();
  const catatanMap = new Map(catatanList.map((c) => [c.id, c]));

  const headers = [
    'No',
    'NISN',
    'NIS',
    'Nama Siswa',
    'Kegiatan / Tema',
    ...KOKURIKULER_DIMENSI_LIST.map((d) => `${d.kode} - ${d.nama}`),
    'Deskripsi Kokurikuler',
  ];

  const rows: Array<Array<string | number>> = [headers];
  students.forEach((s, idx) => {
    const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
    const cat = catatanMap.get(catId);
    const detail = cat?.kokurikulerDetail;
    rows.push([
      idx + 1,
      s.nisn || '',
      s.nis || '',
      s.nama,
      detail?.kegiatan || kegiatanDefault || DEFAULT_KOKURIKULER_KEGIATAN,
      ...KOKURIKULER_DIMENSI_LIST.map((d) =>
        detail?.nilaiDimensi[d.id]
          ? detail.nilaiDimensi[d.id]
          : dimensiAktif.includes(d.id)
          ? 'B'
          : ''
      ),
      cat?.kokurikuler || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 10 },
    { wch: 28 },
    { wch: 24 },
    ...KOKURIKULER_DIMENSI_LIST.map(() => ({ wch: 14 })),
    { wch: 48 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Nilai Kokurikuler');

  const petunjuk: Array<Array<string>> = [
    ['PETUNJUK PENGISIAN TEMPLATE NILAI KOKURIKULER'],
    ['1. Jangan mengubah urutan/nama kolom header pada baris pertama.'],
    ['2. Cocokkan siswa berdasarkan NISN, NIS, atau Nama Siswa.'],
    ['3. Isi nilai tiap dimensi D1–D8 menggunakan kode: SB (Sangat Baik), B (Baik), C (Cukup), atau PB (Perlu Bimbingan).'],
    ['4. Kosongkan sel dimensi jika dimensi tersebut tidak dinilai pada semester ini.'],
    ['5. Jika kolom "Deskripsi Kokurikuler" dikosongkan, sistem akan menyusun deskripsi rapor otomatis dari nilai dimensi.'],
    ['6. Simpan file (.xlsx) lalu unggah melalui menu Nilai Kokurikuler → Import Nilai Kokurikuler.'],
    [],
    ['Kode', 'Nama Dimensi Profil Lulusan'],
    ...KOKURIKULER_DIMENSI_LIST.map((d) => [d.kode, d.nama]),
  ];
  const wsPetunjuk = XLSX.utils.aoa_to_sheet(petunjuk);
  wsPetunjuk['!cols'] = [{ wch: 10 }, { wch: 62 }];
  XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk');

  const fileName = `template_kokurikuler_${sanitizeFileName(kelas.nama)}_${sekolah.semester.toLowerCase()}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export function exportKokurikulerRekapExcel(
  sekolah: SekolahInfo,
  kelas: Kelas,
  students: Siswa[],
  catatanList: CatatanSiswa[]
): void {
  const wb = XLSX.utils.book_new();
  const catatanMap = new Map(catatanList.map((c) => [c.id, c]));

  const headers = [
    'No',
    'NISN',
    'NIS',
    'Nama Siswa',
    'Kegiatan / Tema',
    ...KOKURIKULER_DIMENSI_LIST.map((d) => `${d.kode} - ${d.nama}`),
    'Predikat Akhir',
    'Deskripsi Kokurikuler',
  ];

  const rows: Array<Array<string | number>> = [headers];
  students.forEach((s, idx) => {
    const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, s.id);
    const cat = catatanMap.get(catId);
    const detail = cat?.kokurikulerDetail;
    const overall = getOverallPredikat(detail);
    rows.push([
      idx + 1,
      s.nisn || '',
      s.nis || '',
      s.nama,
      detail?.kegiatan || '',
      ...KOKURIKULER_DIMENSI_LIST.map((d) => detail?.nilaiDimensi[d.id] || ''),
      overall ? `${overall} (${KOKURIKULER_PREDIKAT_META[overall].label})` : '',
      cat?.kokurikuler || '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 10 },
    { wch: 28 },
    { wch: 24 },
    ...KOKURIKULER_DIMENSI_LIST.map(() => ({ wch: 13 })),
    { wch: 18 },
    { wch: 52 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Kokurikuler');

  const fileName = `rekap_kokurikuler_${sanitizeFileName(kelas.nama)}_${sekolah.semester.toLowerCase()}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export async function importKokurikulerFromExcelFile(
  file: File,
  sekolah: SekolahInfo,
  siswaList: Siswa[],
  catatanList: CatatanSiswa[],
  defaultKegiatan: string
): Promise<{ nextList: CatatanSiswa[]; imported: number; skipped: number }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return { nextList: catatanList, imported: 0, skipped: 0 };

  const matrix = XLSX.utils.sheet_to_json<Array<string | number>>(sheet, {
    header: 1,
    defval: '',
  });
  if (matrix.length < 2) return { nextList: catatanList, imported: 0, skipped: 0 };

  const headerRow = matrix[0].map((cell) => String(cell ?? '').trim().toLowerCase());
  const findCol = (matchers: string[]) =>
    headerRow.findIndex((h) => matchers.some((m) => h.includes(m)));

  const nisnCol = findCol(['nisn']);
  const nisCol = findCol(['nis']);
  const namaCol = findCol(['nama siswa', 'nama murid', 'nama']);
  const kegiatanCol = findCol(['kegiatan', 'tema']);
  const deskripsiCol = findCol(['deskripsi', 'uraian']);

  const dimCols = KOKURIKULER_DIMENSI_LIST.map((d) => ({
    dimensi: d,
    col: headerRow.findIndex(
      (h) =>
        h.startsWith(d.kode.toLowerCase()) ||
        h.includes(d.nama.toLowerCase().slice(0, 12))
    ),
  }));

  const byNisn = new Map<string, Siswa>();
  const byNis = new Map<string, Siswa>();
  const byNama = new Map<string, Siswa>();
  for (const s of siswaList) {
    if (s.nisn && s.nisn !== '-') byNisn.set(s.nisn.trim().toLowerCase(), s);
    if (s.nis && s.nis !== '-') byNis.set(s.nis.trim().toLowerCase(), s);
    byNama.set(s.nama.trim().toLowerCase(), s);
  }

  const nextMap = new Map(catatanList.map((c) => [c.id, c]));
  const now = new Date().toISOString();
  let imported = 0;
  let skipped = 0;

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const nisn = nisnCol !== -1 ? String(row[nisnCol] ?? '').trim().toLowerCase() : '';
    const nis = nisCol !== -1 ? String(row[nisCol] ?? '').trim().toLowerCase() : '';
    const nama = namaCol !== -1 ? String(row[namaCol] ?? '').trim().toLowerCase() : '';

    const student =
      (nisn && byNisn.get(nisn)) || (nis && byNis.get(nis)) || (nama && byNama.get(nama));
    if (!student) {
      skipped++;
      continue;
    }

    const catId = buildCatatanId(sekolah.tahunAjaran, sekolah.semester, student.id);
    const existing: CatatanSiswa = nextMap.get(catId) ?? {
      id: catId,
      siswaId: student.id,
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
      updatedAt: now,
    };

    const rawKegiatan = kegiatanCol !== -1 ? String(row[kegiatanCol] ?? '').trim() : '';
    const nilaiDimensi: Record<string, KokurikulerPredikat> = {
      ...(existing.kokurikulerDetail?.nilaiDimensi ?? {}),
    };
    const dimensiAktifSet = new Set<string>(existing.kokurikulerDetail?.dimensiAktif ?? []);

    for (const { dimensi, col } of dimCols) {
      if (col === -1) continue;
      const cell = row[col];
      const normalized = normalizeKokurikulerPredikat(cell);
      if (normalized) {
        nilaiDimensi[dimensi.id] = normalized;
        dimensiAktifSet.add(dimensi.id);
      } else if (String(cell ?? '').trim() === '') {
        delete nilaiDimensi[dimensi.id];
        dimensiAktifSet.delete(dimensi.id);
      }
    }

    const detail: KokurikulerDetail = {
      kegiatan: rawKegiatan || existing.kokurikulerDetail?.kegiatan || defaultKegiatan || DEFAULT_KOKURIKULER_KEGIATAN,
      dimensiAktif:
        dimensiAktifSet.size > 0
          ? KOKURIKULER_DIMENSI_LIST.map((d) => d.id).filter((id) => dimensiAktifSet.has(id))
          : DEFAULT_DIMENSI_AKTIF,
      nilaiDimensi,
    };

    const rawDeskripsi = deskripsiCol !== -1 ? String(row[deskripsiCol] ?? '').trim() : '';
    const finalDeskripsi = rawDeskripsi || generateKokurikulerDeskripsi(detail);

    nextMap.set(catId, {
      ...existing,
      kokurikuler: finalDeskripsi,
      kokurikulerDetail: detail,
      updatedAt: now,
    });
    imported++;
  }

  return { nextList: Array.from(nextMap.values()), imported, skipped };
}
