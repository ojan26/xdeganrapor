import jsPDF from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  CatatanSiswa,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import {
  formatTanggalIndonesia,
  getSekolahAddressLine,
  getSemesterNumber,
} from '../utils/gradeHelpers';

export type LegerSortBy = 'nama' | 'nis' | 'rank';
export type LegerPaperSize = 'a4' | 'f4';

export interface LegerDisplayOptions {
  showNis: boolean;
  showRank: boolean;
  showAbsensi: boolean;
  showKeterangan: boolean;
  paperSize: LegerPaperSize;
  sortBy: LegerSortBy;
}

export interface LegerStudentRow {
  no: number;
  siswa: Siswa;
  grades: Record<string, number | null>;
  filledCount: number;
  total: number;
  rataRata: number;
  peringkat: number | null;
  sakit: number;
  izin: number;
  tanpaKeterangan: number;
  statusNaikKelas: string;
}

export interface LegerMapelStat {
  mapelId: string;
  rataRata: number | null;
  tertinggi: number | null;
  terendah: number | null;
  tuntasCount: number;
  filledCount: number;
}

export interface LegerDataset {
  sortedMapel: MataPelajaran[];
  rows: LegerStudentRow[];
  mapelStats: Record<string, LegerMapelStat>;
  rataRataKelas: number | null;
  totalTertinggi: number | null;
  totalTerendah: number | null;
  rataTertinggi: number | null;
  rataTerendah: number | null;
  totalSakit: number;
  totalIzin: number;
  totalAlpa: number;
}

export function buildLegerData(
  sekolah: SekolahInfo,
  kelas: Kelas,
  siswaList: Siswa[],
  mapelList: MataPelajaran[],
  nilaiList: NilaiRapor[],
  catatanList: CatatanSiswa[],
  sortBy: LegerSortBy = 'nama'
): LegerDataset {
  const sortedMapel = [...mapelList].sort((a, b) => {
    if (a.urutan !== b.urutan) return a.urutan - b.urutan;
    return a.nama.localeCompare(b.nama, 'id');
  });

  const students = siswaList.filter((s) => s.kelasId === kelas.id);

  // Lookup map: siswaId__mapelId -> NilaiRapor
  const nilaiLookup = new Map<string, NilaiRapor>();
  for (const n of nilaiList) {
    if (n.tahunAjaran === sekolah.tahunAjaran && n.semester === sekolah.semester) {
      nilaiLookup.set(`${n.siswaId}__${n.mapelId}`, n);
    }
  }

  // Lookup map: siswaId -> CatatanSiswa
  const catatanLookup = new Map<string, CatatanSiswa>();
  for (const c of catatanList) {
    if (c.tahunAjaran === sekolah.tahunAjaran && c.semester === sekolah.semester) {
      catatanLookup.set(c.siswaId, c);
    }
  }

  const baseRows: LegerStudentRow[] = students.map((siswa) => {
    const grades: Record<string, number | null> = {};
    let total = 0;
    let filledCount = 0;

    for (const m of sortedMapel) {
      const entry = nilaiLookup.get(`${siswa.id}__${m.id}`);
      const score = entry && entry.nilaiAkhir > 0 ? entry.nilaiAkhir : null;
      grades[m.id] = score;
      if (score !== null) {
        total += score;
        filledCount++;
      }
    }

    const rataRata = filledCount > 0 ? Math.round((total / filledCount) * 100) / 100 : 0;
    const catatan = catatanLookup.get(siswa.id);

    return {
      no: 0,
      siswa,
      grades,
      filledCount,
      total,
      rataRata,
      peringkat: null,
      sakit: catatan?.sakit ?? 0,
      izin: catatan?.izin ?? 0,
      tanpaKeterangan: catatan?.tanpaKeterangan ?? 0,
      statusNaikKelas:
        catatan?.statusNaikKelas && catatan.statusNaikKelas !== 'Proses Semester'
          ? catatan.statusNaikKelas
          : '-',
    };
  });

  // Compute competition ranking based on total score (ties share the same rank)
  const rankedPool = [...baseRows]
    .filter((r) => r.filledCount > 0)
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
      return a.siswa.nama.localeCompare(b.siswa.nama, 'id');
    });

  let currentRank = 0;
  for (let i = 0; i < rankedPool.length; i++) {
    const prev = i > 0 ? rankedPool[i - 1] : null;
    if (!prev || rankedPool[i].total !== prev.total || rankedPool[i].rataRata !== prev.rataRata) {
      currentRank = i + 1;
    }
    rankedPool[i].peringkat = currentRank;
  }

  // Sort for display/export
  const sortedRows = [...baseRows].sort((a, b) => {
    if (sortBy === 'rank') {
      const ra = a.peringkat ?? 999999;
      const rb = b.peringkat ?? 999999;
      if (ra !== rb) return ra - rb;
      return a.siswa.nama.localeCompare(b.siswa.nama, 'id');
    }
    if (sortBy === 'nis') {
      return (a.siswa.nis || '').localeCompare(b.siswa.nis || '', 'id', { numeric: true });
    }
    return a.siswa.nama.localeCompare(b.siswa.nama, 'id');
  });

  sortedRows.forEach((row, idx) => {
    row.no = idx + 1;
  });

  // Per-mapel statistics
  const mapelStats: Record<string, LegerMapelStat> = {};
  for (const m of sortedMapel) {
    const scores = sortedRows
      .map((r) => r.grades[m.id])
      .filter((v): v is number => v !== null);
    mapelStats[m.id] = {
      mapelId: m.id,
      rataRata:
        scores.length > 0
          ? Math.round((scores.reduce((acc, v) => acc + v, 0) / scores.length) * 10) / 10
          : null,
      tertinggi: scores.length > 0 ? Math.max(...scores) : null,
      terendah: scores.length > 0 ? Math.min(...scores) : null,
      tuntasCount: scores.filter((v) => v >= m.kktp).length,
      filledCount: scores.length,
    };
  }

  const filledStudents = sortedRows.filter((r) => r.filledCount > 0);
  const rataRataKelas =
    filledStudents.length > 0
      ? Math.round(
          (filledStudents.reduce((acc, r) => acc + r.rataRata, 0) / filledStudents.length) * 100
        ) / 100
      : null;

  const totals = filledStudents.map((r) => r.total);
  const averages = filledStudents.map((r) => r.rataRata);

  return {
    sortedMapel,
    rows: sortedRows,
    mapelStats,
    rataRataKelas,
    totalTertinggi: totals.length > 0 ? Math.max(...totals) : null,
    totalTerendah: totals.length > 0 ? Math.min(...totals) : null,
    rataTertinggi: averages.length > 0 ? Math.max(...averages) : null,
    rataTerendah: averages.length > 0 ? Math.min(...averages) : null,
    totalSakit: sortedRows.reduce((acc, r) => acc + r.sakit, 0),
    totalIzin: sortedRows.reduce((acc, r) => acc + r.izin, 0),
    totalAlpa: sortedRows.reduce((acc, r) => acc + r.tanpaKeterangan, 0),
  };
}

function sanitizeFileName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function exportLegerPdf(
  sekolah: SekolahInfo,
  kelas: Kelas,
  dataset: LegerDataset,
  options: LegerDisplayOptions
): void {
  const format: [number, number] | 'a4' = options.paperSize === 'f4' ? [215, 330] : 'a4';
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 10;

  // Optional school logo
  let textStartX = marginX;
  if (sekolah.logoDataUrl && sekolah.logoDataUrl.startsWith('data:image/')) {
    try {
      const imgType = sekolah.logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(sekolah.logoDataUrl, imgType, marginX, 10, 15, 15);
      textStartX = marginX + 18;
    } catch {
      textStartX = marginX;
    }
  }

  // Official school header
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LEGER NILAI RAPOR PESERTA DIDIK', pageWidth / 2, 13, { align: 'center' });

  doc.setFontSize(10.5);
  doc.text(sekolah.namaSekolah.toUpperCase(), pageWidth / 2, 18.2, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const addressParts = [
    getSekolahAddressLine(sekolah),
    sekolah.npsn ? `NPSN: ${sekolah.npsn}` : '',
  ].filter(Boolean);
  if (addressParts.length > 0) {
    doc.text(addressParts.join('  |  '), pageWidth / 2, 22.5, {
      align: 'center',
      maxWidth: pageWidth - marginX * 2 - 30,
    });
  }

  // Divider line
  doc.setDrawColor(15, 68, 148);
  doc.setLineWidth(0.6);
  doc.line(marginX, 25.5, pageWidth - marginX, 25.5);
  doc.setLineWidth(0.2);
  doc.line(marginX, 26.4, pageWidth - marginX, 26.4);

  // Class metadata strip
  const metaY = 31;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Kelas / Fase : ${kelas.nama} / Fase ${kelas.fase}`, marginX, metaY);
  doc.text(
    `Semester : ${getSemesterNumber(sekolah.semester)} (${sekolah.semester})   |   Tahun Ajaran : ${sekolah.tahunAjaran}`,
    pageWidth / 2,
    metaY,
    { align: 'center' }
  );
  doc.text(`Wali Kelas : ${kelas.waliKelas || '-'}`, pageWidth - marginX, metaY, {
    align: 'right',
  });
  void textStartX;

  // Build table header
  const headRow: string[] = ['No'];
  if (options.showNis) headRow.push('NIS / NISN');
  headRow.push('Nama Peserta Didik', 'L/P');
  for (const m of dataset.sortedMapel) {
    headRow.push(`${m.kode}\n(${m.kktp})`);
  }
  headRow.push('Jumlah', 'Rata-\nrata');
  if (options.showRank) headRow.push('Rank');
  if (options.showAbsensi) headRow.push('S', 'I', 'A');
  if (options.showKeterangan) headRow.push('Ket.');

  // Track column indices for styling
  let colIdx = 0;
  const noCol = colIdx++;
  const nisCol = options.showNis ? colIdx++ : -1;
  const nameCol = colIdx++;
  const jkCol = colIdx++;
  const mapelStartCol = colIdx;
  const mapelCols = dataset.sortedMapel.map((m) => ({ col: colIdx++, kktp: m.kktp }));
  const totalCol = colIdx++;
  const avgCol = colIdx++;
  const rankCol = options.showRank ? colIdx++ : -1;
  const sCol = options.showAbsensi ? colIdx++ : -1;
  const iCol = options.showAbsensi ? colIdx++ : -1;
  const aCol = options.showAbsensi ? colIdx++ : -1;
  const ketCol = options.showKeterangan ? colIdx++ : -1;

  // Body rows
  const bodyRows: RowInput[] = dataset.rows.map((r) => {
    const row: Array<string | number> = [r.no];
    if (options.showNis) row.push(`${r.siswa.nis || '-'}\n${r.siswa.nisn || '-'}`);
    row.push(r.siswa.nama, r.siswa.jenisKelamin);
    for (const m of dataset.sortedMapel) {
      const val = r.grades[m.id];
      row.push(val !== null ? val : '-');
    }
    row.push(r.filledCount > 0 ? r.total : '-');
    row.push(r.filledCount > 0 ? r.rataRata.toFixed(1) : '-');
    if (options.showRank) row.push(r.peringkat ?? '-');
    if (options.showAbsensi) row.push(r.sakit, r.izin, r.tanpaKeterangan);
    if (options.showKeterangan) row.push(r.statusNaikKelas);
    return row;
  });

  // Summary rows
  const summaryLabelSpan = 2 + (options.showNis ? 1 : 0) + 1;
  const makeSummaryRow = (
    label: string,
    getMapelVal: (m: MataPelajaran) => string | number,
    totalVal: string | number,
    avgVal: string | number,
    absenVals?: [string | number, string | number, string | number]
  ): RowInput => {
    const row: RowInput = [
      {
        content: label,
        colSpan: summaryLabelSpan,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: [241, 245, 249] },
      },
      ...dataset.sortedMapel.map((m) => ({
        content: getMapelVal(m),
        styles: { halign: 'center' as const, fontStyle: 'bold' as const, fillColor: [241, 245, 249] as [number, number, number] },
      })),
      {
        content: totalVal,
        styles: { halign: 'center', fontStyle: 'bold', fillColor: [241, 245, 249] },
      },
      {
        content: avgVal,
        styles: { halign: 'center', fontStyle: 'bold', fillColor: [241, 245, 249] },
      },
    ];
    if (options.showRank) {
      row.push({ content: '-', styles: { halign: 'center', fillColor: [241, 245, 249] } });
    }
    if (options.showAbsensi) {
      row.push(
        { content: absenVals ? absenVals[0] : '-', styles: { halign: 'center', fillColor: [241, 245, 249] } },
        { content: absenVals ? absenVals[1] : '-', styles: { halign: 'center', fillColor: [241, 245, 249] } },
        { content: absenVals ? absenVals[2] : '-', styles: { halign: 'center', fillColor: [241, 245, 249] } }
      );
    }
    if (options.showKeterangan) {
      row.push({ content: '', styles: { fillColor: [241, 245, 249] } });
    }
    return row;
  };

  bodyRows.push(
    makeSummaryRow(
      'Rata-rata Kelas',
      (m) => {
        const s = dataset.mapelStats[m.id];
        return s?.rataRata !== null ? s.rataRata.toFixed(1) : '-';
      },
      dataset.rows.length > 0 && dataset.totalTertinggi !== null ? '-' : '-',
      dataset.rataRataKelas !== null ? dataset.rataRataKelas.toFixed(1) : '-',
      [dataset.totalSakit, dataset.totalIzin, dataset.totalAlpa]
    ),
    makeSummaryRow(
      'Nilai Tertinggi',
      (m) => dataset.mapelStats[m.id]?.tertinggi ?? '-',
      dataset.totalTertinggi ?? '-',
      dataset.rataTertinggi !== null ? dataset.rataTertinggi.toFixed(1) : '-'
    ),
    makeSummaryRow(
      'Nilai Terendah',
      (m) => dataset.mapelStats[m.id]?.terendah ?? '-',
      dataset.totalTerendah ?? '-',
      dataset.rataTerendah !== null ? dataset.rataTerendah.toFixed(1) : '-'
    ),
    makeSummaryRow(
      'Tuntas (≥ KKTP)',
      (m) => {
        const s = dataset.mapelStats[m.id];
        return s && s.filledCount > 0 ? s.tuntasCount : '-';
      },
      '-',
      '-'
    )
  );

  // Column widths tuned so everything fits gracefully on landscape page
  const columnStyles: Record<number, { cellWidth?: number; halign?: 'left' | 'center' | 'right' }> = {
    [noCol]: { cellWidth: 7, halign: 'center' },
    [nameCol]: { cellWidth: options.paperSize === 'f4' ? 48 : 42, halign: 'left' },
    [jkCol]: { cellWidth: 7, halign: 'center' },
    [totalCol]: { cellWidth: 12, halign: 'center' },
    [avgCol]: { cellWidth: 11, halign: 'center' },
  };
  if (nisCol !== -1) columnStyles[nisCol] = { cellWidth: 21, halign: 'center' };
  if (rankCol !== -1) columnStyles[rankCol] = { cellWidth: 9, halign: 'center' };
  if (sCol !== -1) {
    columnStyles[sCol] = { cellWidth: 6.5, halign: 'center' };
    columnStyles[iCol] = { cellWidth: 6.5, halign: 'center' };
    columnStyles[aCol] = { cellWidth: 6.5, halign: 'center' };
  }
  if (ketCol !== -1) columnStyles[ketCol] = { cellWidth: 18, halign: 'center' };

  const dynamicFontSize = dataset.sortedMapel.length >= 12 ? 6.4 : 7;

  autoTable(doc, {
    startY: 34,
    margin: { left: marginX, right: marginX, bottom: 12 },
    head: [headRow],
    body: bodyRows,
    theme: 'grid',
    styles: {
      fontSize: dynamicFontSize,
      cellPadding: 1.4,
      lineColor: [100, 116, 139],
      lineWidth: 0.15,
      textColor: [15, 23, 42],
      valign: 'middle',
      halign: 'center',
    },
    headStyles: {
      fillColor: [15, 68, 148],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: dynamicFontSize,
      halign: 'center',
      valign: 'middle',
    },
    columnStyles,
    didParseCell(hookData) {
      if (hookData.section !== 'body') return;
      if (hookData.row.index >= dataset.rows.length) return;
      if (hookData.column.index >= mapelStartCol && hookData.column.index < mapelStartCol + mapelCols.length) {
        const meta = mapelCols[hookData.column.index - mapelStartCol];
        const num = Number(hookData.cell.raw);
        if (!Number.isNaN(num) && hookData.cell.raw !== '-' && num < meta.kktp) {
          hookData.cell.styles.textColor = [185, 28, 28];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
      if (hookData.column.index === totalCol || hookData.column.index === avgCol || hookData.column.index === rankCol) {
        hookData.cell.styles.fontStyle = 'bold';
      }
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalY: number = ((doc as any).lastAutoTable?.finalY ?? 100) + 4;
  let cursorY = finalY;

  // Legend
  const legendText = dataset.sortedMapel
    .map((m) => `${m.kode} = ${m.nama} (KKTP ${m.kktp})`)
    .join('   •   ');
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  const legendLines = doc.splitTextToSize(`Keterangan Kode Mapel: ${legendText}`, pageWidth - marginX * 2);

  const requiredSpace = legendLines.length * 3 + 34;
  if (cursorY + requiredSpace > pageHeight - 8) {
    doc.addPage();
    cursorY = 14;
  }

  doc.text(legendLines, marginX, cursorY);
  cursorY += legendLines.length * 3 + 5;

  // Two-column signature block
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.2);
  const leftSigX = marginX + 26;
  const rightSigX = pageWidth - marginX - 58;
  const dateStr = `${sekolah.tempatTerbit || sekolah.kabupatenKota || '................'}, ${formatTanggalIndonesia(sekolah.tanggalRapor)}`;

  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', leftSigX, cursorY);
  doc.text(dateStr, rightSigX, cursorY);
  cursorY += 4.2;

  doc.text('Kepala Sekolah,', leftSigX, cursorY);
  doc.text(`Wali Kelas ${kelas.nama},`, rightSigX, cursorY);
  cursorY += 18;

  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.kepalaSekolah || '__________________________', leftSigX, cursorY);
  doc.text(kelas.waliKelas || '__________________________', rightSigX, cursorY);
  cursorY += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah || '-'}`, leftSigX, cursorY);
  doc.text(`NIP. ${kelas.nipWaliKelas || '-'}`, rightSigX, cursorY);

  const fileName = `leger_${sanitizeFileName(kelas.nama)}_${sekolah.semester.toLowerCase()}_${sanitizeFileName(sekolah.tahunAjaran)}.pdf`;
  doc.save(fileName);
}

export function exportLegerExcel(
  sekolah: SekolahInfo,
  kelas: Kelas,
  dataset: LegerDataset,
  options: LegerDisplayOptions
): void {
  const wb = XLSX.utils.book_new();

  const headerRow: string[] = ['No'];
  if (options.showNis) headerRow.push('NIS', 'NISN');
  headerRow.push('Nama Peserta Didik', 'L/P');
  for (const m of dataset.sortedMapel) {
    headerRow.push(`${m.kode} (KKTP ${m.kktp})`);
  }
  headerRow.push('Jumlah', 'Rata-rata');
  if (options.showRank) headerRow.push('Peringkat');
  if (options.showAbsensi) headerRow.push('Sakit (S)', 'Izin (I)', 'Alpa (A)');
  if (options.showKeterangan) headerRow.push('Keterangan');

  const aoa: Array<Array<string | number>> = [
    ['LEGER NILAI RAPOR PESERTA DIDIK'],
    [sekolah.namaSekolah.toUpperCase()],
    [getSekolahAddressLine(sekolah)],
    [
      `Kelas: ${kelas.nama} (Fase ${kelas.fase})`,
      '',
      `Semester: ${sekolah.semester} (${getSemesterNumber(sekolah.semester)})`,
      '',
      `Tahun Ajaran: ${sekolah.tahunAjaran}`,
      '',
      `Wali Kelas: ${kelas.waliKelas || '-'}`,
    ],
    [],
    headerRow,
  ];

  for (const r of dataset.rows) {
    const row: Array<string | number> = [r.no];
    if (options.showNis) row.push(r.siswa.nis || '', r.siswa.nisn || '');
    row.push(r.siswa.nama, r.siswa.jenisKelamin);
    for (const m of dataset.sortedMapel) {
      const val = r.grades[m.id];
      row.push(val !== null ? val : '');
    }
    row.push(r.filledCount > 0 ? r.total : '');
    row.push(r.filledCount > 0 ? r.rataRata : '');
    if (options.showRank) row.push(r.peringkat ?? '');
    if (options.showAbsensi) row.push(r.sakit, r.izin, r.tanpaKeterangan);
    if (options.showKeterangan) row.push(r.statusNaikKelas);
    aoa.push(row);
  }

  const padPrefix = options.showNis ? ['', '', '', ''] : ['', ''];
  const buildStatRow = (
    label: string,
    getVal: (m: MataPelajaran) => string | number,
    totalVal: string | number,
    avgVal: string | number,
    absen?: [number, number, number]
  ) => {
    const row: Array<string | number> = [label, ...padPrefix];
    for (const m of dataset.sortedMapel) row.push(getVal(m));
    row.push(totalVal, avgVal);
    if (options.showRank) row.push('');
    if (options.showAbsensi) row.push(...(absen ?? ['', '', '']));
    if (options.showKeterangan) row.push('');
    return row;
  };

  aoa.push(
    buildStatRow(
      'Rata-rata Kelas',
      (m) => dataset.mapelStats[m.id]?.rataRata ?? '',
      '',
      dataset.rataRataKelas ?? '',
      [dataset.totalSakit, dataset.totalIzin, dataset.totalAlpa]
    ),
    buildStatRow(
      'Nilai Tertinggi',
      (m) => dataset.mapelStats[m.id]?.tertinggi ?? '',
      dataset.totalTertinggi ?? '',
      dataset.rataTertinggi ?? ''
    ),
    buildStatRow(
      'Nilai Terendah',
      (m) => dataset.mapelStats[m.id]?.terendah ?? '',
      dataset.totalTerendah ?? '',
      dataset.rataTerendah ?? ''
    ),
    buildStatRow(
      'Jumlah Tuntas (>= KKTP)',
      (m) => dataset.mapelStats[m.id]?.tuntasCount ?? '',
      '',
      ''
    )
  );

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 5 },
    ...(options.showNis ? [{ wch: 11 }, { wch: 14 }] : []),
    { wch: 28 },
    { wch: 5 },
    ...dataset.sortedMapel.map(() => ({ wch: 12 })),
    { wch: 10 },
    { wch: 10 },
    ...(options.showRank ? [{ wch: 10 }] : []),
    ...(options.showAbsensi ? [{ wch: 9 }, { wch: 8 }, { wch: 8 }] : []),
    ...(options.showKeterangan ? [{ wch: 16 }] : []),
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Leger Nilai');

  const legendAoa: Array<Array<string | number>> = [
    ['Kode', 'Nama Mata Pelajaran', 'Kelompok', 'KKTP'],
    ...dataset.sortedMapel.map((m) => [m.kode, m.nama, m.kelompok, m.kktp]),
  ];
  const legendWs = XLSX.utils.aoa_to_sheet(legendAoa);
  legendWs['!cols'] = [{ wch: 10 }, { wch: 38 }, { wch: 16 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, legendWs, 'Keterangan Mapel');

  const fileName = `leger_${sanitizeFileName(kelas.nama)}_${sekolah.semester.toLowerCase()}_${sanitizeFileName(sekolah.tahunAjaran)}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
