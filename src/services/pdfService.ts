import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CatatanSiswa,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { formatTanggalIndonesia, getSemesterNumber } from '../utils/gradeHelpers';

export interface RaporRenderData {
  sekolah: SekolahInfo;
  kelas: Kelas;
  siswa: Siswa;
  mapelList: MataPelajaran[];
  nilaiList: NilaiRapor[];
  catatan: CatatanSiswa | undefined;
}

const MARGIN_X = 18;
const HEADER_FILL: [number, number, number] = [226, 226, 226];
const BORDER_COLOR: [number, number, number] = [20, 20, 20];
const TEXT_COLOR: [number, number, number] = [15, 15, 15];

function drawPageIdentityHeader(doc: jsPDF, data: RaporRenderData): number {
  const { sekolah, kelas, siswa } = data;
  let y = 18;
  const leftLabelX = MARGIN_X;
  const leftColonX = MARGIN_X + 34;
  const leftValX = MARGIN_X + 37.5;
  const rightLabelX = MARGIN_X + 112;
  const rightColonX = MARGIN_X + 138;
  const rightValX = MARGIN_X + 141.5;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFontSize(9.5);

  const rows: Array<[string, string, string, string]> = [
    ['Nama Murid', siswa.nama.toUpperCase(), 'Kelas', kelas.nama],
    ['NIS/NISN', `${siswa.nis} / ${siswa.nisn}`, 'Fase', kelas.fase],
    ['Sekolah', sekolah.namaSekolah.toUpperCase(), 'Semester', getSemesterNumber(sekolah.semester)],
    ['Alamat', sekolah.alamat || '-', 'Tahun Ajaran', sekolah.tahunAjaran],
  ];

  for (const [lLabel, lVal, rLabel, rVal] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.text(lLabel, leftLabelX, y);
    doc.text(':', leftColonX, y);
    doc.text(lVal, leftValX, y, { maxWidth: 70 });

    doc.text(rLabel, rightLabelX, y);
    doc.text(':', rightColonX, y);
    doc.text(rVal, rightValX, y, { maxWidth: 36 });
    y += 5.2;
  }

  return y;
}

function drawPageFooter(doc: jsPDF, data: RaporRenderData, pageNumber: number): void {
  const { kelas, siswa } = data;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const footerLineY = pageHeight - 17;
  const footerTextY = pageHeight - 12;

  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, footerLineY, pageWidth - MARGIN_X, footerLineY);

  doc.setTextColor(...TEXT_COLOR);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  const leftText = `${kelas.nama}  |  ${siswa.nama.toUpperCase()}  |  ${siswa.nis || '-'}`;
  doc.text(leftText, MARGIN_X, footerTextY);

  doc.setFont('helvetica', 'normal');
  doc.text(`Halaman   :   ${pageNumber}`, pageWidth - MARGIN_X, footerTextY, { align: 'right' });
}

function buildCapaianText(entry: NilaiRapor | undefined): string {
  const parts: string[] = [];
  if (entry?.deskripsiTercapai?.trim()) {
    parts.push(entry.deskripsiTercapai.trim());
  }
  if (entry?.deskripsiPerluBimbingan?.trim()) {
    parts.push(entry.deskripsiPerluBimbingan.trim());
  }
  return parts.length > 0 ? parts.join(' ') : '-';
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (doc as any).lastAutoTable?.finalY ?? fallback;
}

function renderKetidakhadiranDanCatatan(
  doc: jsPDF,
  startY: number,
  contentWidth: number,
  catatan: CatatanSiswa | undefined
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const gap = 8;
  const leftBoxW = 58;
  const rightBoxX = MARGIN_X + leftBoxW + gap;
  const rightBoxW = contentWidth - leftBoxW - gap;

  const sakit = catatan?.sakit ?? 0;
  const izin = catatan?.izin ?? 0;
  const alpa = catatan?.tanpaKeterangan ?? 0;
  const noteText =
    catatan?.catatanWaliKelas?.trim() ||
    'Dorong semangat belajarmu ke tingkat yang lebih tinggi agar prestasi gemilang bisa kamu raih di masa depan.';

  const rowHeight = 7.2;
  const headHeight = 7.5;
  const leftTotalBodyHeight = rowHeight * 3;

  // Left Box: Ketidakhadiran
  autoTable(doc, {
    startY,
    margin: { left: MARGIN_X, right: pageWidth - (MARGIN_X + leftBoxW) },
    head: [[{ content: 'Ketidakhadiran', colSpan: 2 }]],
    body: [
      ['Sakit', `:  ${sakit} hari`],
      ['Izin', `:  ${izin} hari`],
      ['Tanpa Keterangan', `:  ${alpa} hari`],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: { top: 1.8, right: 2.5, bottom: 1.8, left: 2.5 },
      valign: 'middle',
      minCellHeight: rowHeight,
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      minCellHeight: headHeight,
    },
    columnStyles: {
      0: { cellWidth: 32, halign: 'left' },
      1: { cellWidth: leftBoxW - 32, halign: 'left' },
    },
  });

  const leftBottom = getLastTableY(doc, startY + headHeight + leftTotalBodyHeight);
  const targetBodyHeight = Math.max(leftTotalBodyHeight, leftBottom - startY - headHeight);

  // Right Box: Catatan Wali Kelas
  autoTable(doc, {
    startY,
    margin: { left: rightBoxX, right: MARGIN_X },
    head: [['Catatan Wali Kelas']],
    body: [[noteText]],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: { top: 2.5, right: 3.5, bottom: 2.5, left: 3.5 },
      valign: 'middle',
      halign: 'left',
      minCellHeight: targetBodyHeight,
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      minCellHeight: headHeight,
    },
    columnStyles: {
      0: { cellWidth: rightBoxW },
    },
  });

  const rightBottom = getLastTableY(doc, startY + headHeight + targetBodyHeight);
  return Math.max(leftBottom, rightBottom);
}

function renderSingleStudentRapor(doc: jsPDF, data: RaporRenderData, isFirstPage: boolean): void {
  if (!isFirstPage) {
    doc.addPage('a4', 'portrait');
  }

  const { sekolah, kelas, mapelList, nilaiList, catatan } = data;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN_X * 2;
  const footerSafeBottom = pageHeight - 23;

  // ==========================
  // HALAMAN 1
  // ==========================
  let cursorY = drawPageIdentityHeader(doc, data);
  cursorY += 4.5;

  // Judul Utama
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...TEXT_COLOR);
  doc.text('LAPORAN HASIL BELAJAR', pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 4.5;

  // Tabel Mata Pelajaran
  const sortedMapel = [...mapelList].sort((a, b) => a.urutan - b.urutan);
  const nilaiBody = sortedMapel.map((mpl, index) => {
    const entry = nilaiList.find((n) => n.mapelId === mpl.id);
    const nilaiStr = entry && entry.nilaiAkhir > 0 ? String(entry.nilaiAkhir) : '-';
    return [String(index + 1), mpl.nama, nilaiStr, buildCapaianText(entry)];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
    body: nilaiBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: { top: 2.4, right: 2.8, bottom: 2.4, left: 2.8 },
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 8,
    },
    columnStyles: {
      0: { cellWidth: 9.5, halign: 'center' },
      1: { cellWidth: 40, halign: 'left' },
      2: { cellWidth: 19.5, halign: 'center' },
      3: { cellWidth: contentWidth - 69, halign: 'left' },
    },
  });

  cursorY = getLastTableY(doc, cursorY + 60) + 5;

  // Kotak Kokurikuler
  const kokurikulerText =
    catatan?.kokurikuler?.trim() ||
    'Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan melalui kegiatan kokurikuler sekolah.';

  autoTable(doc, {
    startY: cursorY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['Kokurikuler']],
    body: [[kokurikulerText]],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: { top: 3.2, right: 3.5, bottom: 3.2, left: 3.5 },
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      valign: 'middle',
      halign: 'left',
      minCellHeight: 15,
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 7.5,
    },
    columnStyles: {
      0: { cellWidth: contentWidth },
    },
  });

  cursorY = getLastTableY(doc, cursorY + 25) + 5;

  // Tabel Ekstrakurikuler (3 kolom: No, Ekstrakurikuler, Keterangan)
  const ekskulRows =
    catatan && catatan.ekskul.length > 0
      ? catatan.ekskul.map((ek, idx) => [String(idx + 1), ek.nama, ek.keterangan || '-'])
      : [['1', '-', 'Belum ada data kegiatan ekstrakurikuler pada semester ini.']];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['No', 'Ekstrakurikuler', 'Keterangan']],
    body: ekskulRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: { top: 2.3, right: 3, bottom: 2.3, left: 3 },
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 7.5,
    },
    columnStyles: {
      0: { cellWidth: 9.5, halign: 'center' },
      1: { cellWidth: 46, halign: 'left' },
      2: { cellWidth: contentWidth - 55.5, halign: 'left' },
    },
  });

  cursorY = getLastTableY(doc, cursorY + 22) + 5;

  // Cek apakah Ketidakhadiran & Catatan Wali Kelas muat di Halaman 1
  const estimatedBottomBlockHeight = 31;
  const moveNotesToPage2 = cursorY + estimatedBottomBlockHeight > footerSafeBottom;

  if (!moveNotesToPage2) {
    renderKetidakhadiranDanCatatan(doc, cursorY, contentWidth, catatan);
  }

  drawPageFooter(doc, data, 1);

  // ==========================
  // HALAMAN 2
  // ==========================
  doc.addPage('a4', 'portrait');
  let p2Y = drawPageIdentityHeader(doc, data);
  p2Y += 3;

  if (moveNotesToPage2) {
    p2Y = renderKetidakhadiranDanCatatan(doc, p2Y, contentWidth, catatan) + 5;
  }

  // Kotak Tanggapan Orang Tua/Wali Murid
  autoTable(doc, {
    startY: p2Y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    head: [['Tanggapan Orang Tua/Wali Murid']],
    body: [[catatan?.tanggapanOrangTua?.trim() || ' ']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: 3,
      valign: 'top',
      minCellHeight: 24,
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 7.5,
    },
    columnStyles: {
      0: { cellWidth: contentWidth },
    },
  });

  p2Y = getLastTableY(doc, p2Y + 32) + 5;

  // Keputusan Kenaikan Kelas (jika Semester Genap atau status ditentukan)
  if (sekolah.semester === 'Genap' || (catatan && catatan.statusNaikKelas !== 'Proses Semester')) {
    const statusLabel =
      catatan?.statusNaikKelas === 'Lulus'
        ? 'Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan LULUS.'
        : catatan?.statusNaikKelas === 'Tinggal Kelas'
        ? 'Berdasarkan hasil evaluasi pembelajaran, peserta didik belum dapat naik kelas.'
        : `Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan NAIK KE KELAS ${Math.min(
            6,
            kelas.tingkat + 1
          )}.`;

    autoTable(doc, {
      startY: p2Y,
      margin: { left: MARGIN_X, right: MARGIN_X },
      head: [['Keputusan']],
      body: [[statusLabel]],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: TEXT_COLOR,
        lineColor: BORDER_COLOR,
        lineWidth: 0.25,
        cellPadding: 3,
        fontStyle: 'bold',
      },
      headStyles: {
        fillColor: HEADER_FILL,
        textColor: TEXT_COLOR,
        fontStyle: 'bold',
        fontSize: 8.8,
        halign: 'center',
        minCellHeight: 7,
      },
    });
    p2Y = getLastTableY(doc, p2Y + 18) + 6;
  } else {
    p2Y += 2;
  }

  // Blok Tanda Tangan 3 Kolom Sejajar
  const sigTop = p2Y + 2;
  const col1X = MARGIN_X;
  const col2X = pageWidth / 2;
  const col3X = pageWidth - MARGIN_X - 28;
  const dateLine = `${sekolah.tempatTerbit || sekolah.kabupatenKota}, ${formatTanggalIndonesia(
    sekolah.tanggalRapor
  )}`;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');

  // Kolom Kiri: Orang Tua Murid
  doc.text('Orang Tua Murid', col1X, sigTop + 4.5);
  doc.text('...................................', col1X, sigTop + 26);

  const showDigitalSig = sekolah.tampilkanTtdDigital !== false;
  const detectImageFormat = (dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' => {
    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) return 'JPEG';
    if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
    return 'PNG';
  };

  // Kolom Tengah: Kepala Sekolah (+ Stempel)
  doc.text('Kepala Sekolah', col2X, sigTop + 4.5, { align: 'center' });
  if (showDigitalSig && sekolah.stempelSekolahDataUrl) {
    try {
      doc.addImage(
        sekolah.stempelSekolahDataUrl,
        detectImageFormat(sekolah.stempelSekolahDataUrl),
        col2X - 24,
        sigTop + 4.5,
        22,
        22,
        undefined,
        'FAST'
      );
    } catch {
      // Abaikan jika gambar stempel tidak valid
    }
  }
  if (showDigitalSig && sekolah.ttdKepalaSekolahDataUrl) {
    try {
      doc.addImage(
        sekolah.ttdKepalaSekolahDataUrl,
        detectImageFormat(sekolah.ttdKepalaSekolahDataUrl),
        col2X - 16,
        sigTop + 6.5,
        32,
        16,
        undefined,
        'FAST'
      );
    } catch {
      // Abaikan jika gambar TTD KS tidak valid
    }
  }
  const ksName = sekolah.kepalaSekolah || '........................';
  doc.setFont('helvetica', 'bold');
  doc.text(ksName, col2X, sigTop + 25.5, { align: 'center' });
  const ksWidth = doc.getTextWidth(ksName);
  doc.setLineWidth(0.3);
  doc.line(col2X - ksWidth / 2, sigTop + 26.2, col2X + ksWidth / 2, sigTop + 26.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP.  ${sekolah.nipKepalaSekolah || '-'}`, col2X, sigTop + 30.2, { align: 'center' });

  // Kolom Kanan: Wali Kelas
  doc.text(dateLine, col3X, sigTop, { align: 'center' });
  doc.text('Wali Kelas', col3X, sigTop + 4.5, { align: 'center' });
  if (showDigitalSig && kelas.ttdWaliKelasDataUrl) {
    try {
      doc.addImage(
        kelas.ttdWaliKelasDataUrl,
        detectImageFormat(kelas.ttdWaliKelasDataUrl),
        col3X - 16,
        sigTop + 6.5,
        32,
        16,
        undefined,
        'FAST'
      );
    } catch {
      // Abaikan jika gambar TTD wali kelas tidak valid
    }
  }
  const wkName = kelas.waliKelas || '........................';
  doc.setFont('helvetica', 'bold');
  doc.text(wkName, col3X, sigTop + 25.5, { align: 'center' });
  const wkWidth = doc.getTextWidth(wkName);
  doc.line(col3X - wkWidth / 2, sigTop + 26.2, col3X + wkWidth / 2, sigTop + 26.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP.  ${kelas.nipWaliKelas || '-'}`, col3X, sigTop + 30.2, { align: 'center' });

  drawPageFooter(doc, data, 2);
}

export function exportSingleRaporPdf(data: RaporRenderData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderSingleStudentRapor(doc, data, true);
  const safeName = data.siswa.nama.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Rapor_${safeName}_${data.sekolah.semester}_${data.sekolah.tahunAjaran.replace('/', '-')}.pdf`);
}

export function exportBatchClassRaporPdf(
  items: RaporRenderData[],
  kelasNama: string,
  sekolah: SekolahInfo
): void {
  if (items.length === 0) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  items.forEach((item, idx) => {
    renderSingleStudentRapor(doc, item, idx === 0);
  });
  const safeClass = kelasNama.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Rapor_Massal_${safeClass}_${sekolah.semester}_${sekolah.tahunAjaran.replace('/', '-')}.pdf`);
}
