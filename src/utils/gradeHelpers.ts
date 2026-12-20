import type {
  FaseType,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  SemesterType,
  Siswa,
} from '../types/erapor';
import { getMapelForKelas } from './mapelHelpers';

export function computeNilaiAkhir(
  s1: number | null,
  s2: number | null,
  s3: number | null,
  s4: number | null,
  sas: number | null
): number {
  const parts = [s1, s2, s3, s4, sas].filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (parts.length === 0) return 0;
  const sum = parts.reduce((acc, val) => acc + val, 0);
  return Math.round(sum / parts.length);
}

export function getFaseByTingkat(tingkat: number): FaseType {
  if (tingkat <= 2) return 'A';
  if (tingkat <= 4) return 'B';
  return 'C';
}

export function getPredikatLabel(nilai: number, kktp: number): {
  huruf: 'A' | 'B' | 'C' | 'D';
  status: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';
  tuntas: boolean;
} {
  if (nilai >= 90) return { huruf: 'A', status: 'Sangat Baik', tuntas: true };
  if (nilai >= 80) return { huruf: 'B', status: 'Baik', tuntas: true };
  if (nilai >= kktp) return { huruf: 'C', status: 'Cukup', tuntas: true };
  return { huruf: 'D', status: 'Perlu Bimbingan', tuntas: false };
}

export function getSemesterNumber(semester: SemesterType): '1' | '2' {
  return semester === 'Genap' ? '2' : '1';
}

export function generateDeskripsiOtomatis(
  nilaiAkhir: number,
  mapel: MataPelajaran,
  tingkat: number
): { tercapai: string; perluBimbingan: string } {
  const activeByTingkat = mapel.tpList.filter((t) => t.tingkat === tingkat && t.aktif !== false);
  const byTingkat = mapel.tpList.filter((t) => t.tingkat === tingkat);
  const tps =
    activeByTingkat.length > 0
      ? activeByTingkat
      : byTingkat.length > 0
      ? byTingkat
      : mapel.tpList;
  const firstTp = tps[0]?.deskripsi ?? `memahami materi pokok ${mapel.nama}`;

  if (nilaiAkhir >= 80) {
    return {
      tercapai: `Mencapai Kompetensi dengan sangat baik dalam hal ${firstTp}.`,
      perluBimbingan: '',
    };
  }
  if (nilaiAkhir >= mapel.kktp) {
    return {
      tercapai: `Mencapai Kompetensi dengan baik dalam hal ${firstTp}.`,
      perluBimbingan: '',
    };
  }
  return {
    tercapai: `Perlu peningkatan dalam hal ${firstTp}.`,
    perluBimbingan: '',
  };
}

export function buildDeskripsiFromTpSelection(
  optimalIds: string[],
  perluIds: string[],
  tpList: { id: string; deskripsi: string }[],
  nilaiAkhir: number,
  kktp: number
): { tercapai: string; perluBimbingan: string } {
  const joinTexts = (ids: string[]) => {
    const texts = ids
      .map((id) => tpList.find((t) => t.id === id)?.deskripsi?.trim())
      .filter((t): t is string => Boolean(t));
    if (texts.length === 0) return '';
    if (texts.length === 1) return texts[0];
    if (texts.length === 2) return `${texts[0]} serta ${texts[1]}`;
    return `${texts.slice(0, -1).join(', ')}, serta ${texts[texts.length - 1]}`;
  };

  const optimalText = joinTexts(optimalIds);
  const perluText = joinTexts(perluIds);

  const tercapai = optimalText
    ? nilaiAkhir >= 80 || nilaiAkhir === 0
      ? `Mencapai Kompetensi dengan sangat baik dalam hal ${optimalText}.`
      : nilaiAkhir >= kktp
      ? `Mencapai Kompetensi dengan baik dalam hal ${optimalText}.`
      : `Menunjukkan pemahaman dalam hal ${optimalText}.`
    : '';

  const perluBimbingan = perluText ? `Perlu peningkatan dalam hal ${perluText}.` : '';

  return { tercapai, perluBimbingan };
}

export function buildNilaiId(
  tahunAjaran: string,
  semester: SemesterType,
  siswaId: string,
  mapelId: string
): string {
  return `${tahunAjaran}__${semester}__${siswaId}__${mapelId}`;
}

export function buildCatatanId(
  tahunAjaran: string,
  semester: SemesterType,
  siswaId: string
): string {
  return `${tahunAjaran}__${semester}__${siswaId}`;
}

export function formatTanggalIndonesia(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function calculateClassProgress(
  kelas: Kelas,
  siswaList: Siswa[],
  mapelList: MataPelajaran[],
  nilaiList: NilaiRapor[],
  tahunAjaran: string,
  semester: SemesterType
): {
  totalSiswa: number;
  expectedEntries: number;
  filledEntries: number;
  percentage: number;
  rataRataKelas: number;
} {
  const studentsInClass = siswaList.filter((s) => s.kelasId === kelas.id);
  const studentIds = new Set(studentsInClass.map((s) => s.id));
  const classMapel = getMapelForKelas(mapelList, kelas.id);
  const classMapelIds = new Set(classMapel.map((m) => m.id));
  const expectedEntries = studentsInClass.length * classMapel.length;

  const matchingNilai = nilaiList.filter(
    (n) =>
      n.tahunAjaran === tahunAjaran &&
      n.semester === semester &&
      studentIds.has(n.siswaId) &&
      classMapelIds.has(n.mapelId) &&
      n.nilaiAkhir > 0
  );

  const filledEntries = matchingNilai.length;
  const percentage = expectedEntries > 0 ? Math.round((filledEntries / expectedEntries) * 100) : 0;
  const rataRataKelas =
    matchingNilai.length > 0
      ? Math.round((matchingNilai.reduce((sum, n) => sum + n.nilaiAkhir, 0) / matchingNilai.length) * 10) / 10
      : 0;

  return {
    totalSiswa: studentsInClass.length,
    expectedEntries,
    filledEntries,
    percentage,
    rataRataKelas,
  };
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentVal += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentVal += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',' || ch === ';') {
        currentRow.push(currentVal.trim());
        currentVal = '';
      } else if (ch === '\n') {
        currentRow.push(currentVal.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentVal = '';
      } else {
        currentVal += ch;
      }
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function getSekolahAddressLine(s: SekolahInfo): string {
  const parts = [s.alamat, s.kelurahan ? `Kel. ${s.kelurahan}` : '', s.kecamatan ? `Kec. ${s.kecamatan}` : '', s.kabupatenKota, s.provinsi].filter(
    (p) => p && p.trim().length > 0
  );
  return parts.join(', ');
}
