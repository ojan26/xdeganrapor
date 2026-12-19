import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  getDefaultTutWuriPngDataUrl,
  getStudentSilhouettePngDataUrl,
  imageSrcToPngDataUrl,
} from '../components/TutWuriLogo';
import type { Kelas, SekolahInfo, Siswa } from '../types/erapor';
import { formatTanggalIndonesia } from '../utils/gradeHelpers';

export interface CoverPageSelection {
  cover: boolean;
  identitasSekolah: boolean;
  identitasSiswa: boolean;
  mutasiKeluar: boolean;
  mutasiMasuk: boolean;
}

export interface CoverRenderOptions {
  fillNamaMutasi: boolean;
}

export interface CoverStudentData {
  sekolah: SekolahInfo;
  kelas: Kelas;
  siswa: Siswa;
}

const TEXT_COLOR: [number, number, number] = [10, 10, 10];
const BORDER_COLOR: [number, number, number] = [20, 20, 20];
const HEADER_FILL: [number, number, number] = [245, 245, 245];

function formatPrefixed(prefix: string, val: string): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith(prefix.toLowerCase())) return trimmed;
  return `${prefix} ${trimmed}`;
}

function drawCoverPage(
  doc: jsPDF,
  data: CoverStudentData,
  logoPng: string | null
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  doc.setTextColor(...TEXT_COLOR);

  // Tut Wuri Handayani Logo
  if (logoPng) {
    const logoSize = 48;
    doc.addImage(logoPng, 'PNG', centerX - logoSize / 2, 24, logoSize, logoSize);
  }

  // SEKOLAH DASAR / ( SD )
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('SEKOLAH DASAR', centerX, 86, { align: 'center' });
  doc.text('( SD )', centerX, 96, { align: 'center' });

  // Nama Peserta Didik
  doc.setFontSize(12);
  doc.text('Nama Peserta Didik', centerX, 141, { align: 'center' });

  const boxW = 122;
  const boxH = 10.5;
  const boxX = centerX - boxW / 2;

  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.35);
  doc.rect(boxX, 145, boxW, boxH);
  doc.setFontSize(12);
  doc.text(data.siswa.nama.toUpperCase(), centerX, 151.8, {
    align: 'center',
    maxWidth: boxW - 6,
  });

  // NISN / NIS
  doc.setFontSize(12);
  doc.text('NISN / NIS', centerX, 171, { align: 'center' });

  doc.rect(boxX, 175, boxW, boxH);
  const nisnNis = `${data.siswa.nisn || '-'} / ${data.siswa.nis || '-'}`;
  doc.setFontSize(12);
  doc.text(nisnNis, centerX, 181.8, { align: 'center' });

  // Bottom Ministry Heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH', centerX, 229, { align: 'center' });
  doc.text('REPUBLIK INDONESIA', centerX, 240, { align: 'center' });
}

function drawIdentitasSekolahPage(doc: jsPDF, data: CoverStudentData): void {
  const { sekolah } = data;
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('SEKOLAH DASAR', centerX, 29, { align: 'center' });
  doc.text('( SD )', centerX, 37.5, { align: 'center' });

  const rows: Array<[string, string]> = [
    ['Nama Sekolah', sekolah.namaSekolah.toUpperCase()],
    ['NPSN', sekolah.npsn || ''],
    ['NIS/NSS/NDS', sekolah.nss || ''],
    ['Alamat Sekolah', sekolah.alamat || ''],
    ['Kelurahan / Desa', sekolah.kelurahan || ''],
    ['Kecamatan', formatPrefixed('Kec.', sekolah.kecamatan)],
    ['Kota/Kabupaten', sekolah.kabupatenKota || ''],
    ['Provinsi', formatPrefixed('Prov.', sekolah.provinsi)],
    ['Website', sekolah.website || 'http://'],
    ['E-mail', sekolah.email || ''],
  ];

  const labelX = 31;
  const colonX = 68;
  const valX = 72;
  let y = 55;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  for (const [label, value] of rows) {
    doc.text(label, labelX, y);
    doc.text(':', colonX, y);
    const wrapped = doc.splitTextToSize(value, pageWidth - valX - 24);
    doc.text(wrapped, valX, y);
    y += Math.max(10, wrapped.length * 5.8 + 4);
  }
}

function drawIdentitasSiswaPage(
  doc: jsPDF,
  data: CoverStudentData,
  photoPng: string | null
): void {
  const { sekolah, siswa } = data;
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('IDENTITAS PESERTA DIDIK', centerX, 28, { align: 'center' });

  const ttl = [
    siswa.tempatLahir || '',
    siswa.tanggalLahir ? formatTanggalIndonesia(siswa.tanggalLahir) : '',
  ]
    .filter(Boolean)
    .join(', ');

  const items: Array<{ num: string; label: string; value: string; indent?: boolean }> = [
    { num: '1.', label: 'Nama Lengkap Peserta Didik', value: siswa.nama.toUpperCase() },
    { num: '2.', label: 'Nomor Induk/NISN', value: `${siswa.nis || '-'} / ${siswa.nisn || '-'}` },
    { num: '3.', label: 'Tempat ,Tanggal Lahir', value: ttl },
    { num: '4.', label: 'Jenis Kelamin', value: siswa.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki' },
    { num: '5.', label: 'Agama', value: siswa.agama || '' },
    { num: '6.', label: 'Status dalam Keluarga', value: siswa.statusDalamKeluarga || '' },
    { num: '7.', label: 'Anak ke', value: siswa.anakKe || '' },
    { num: '8.', label: 'Alamat Peserta Didik', value: siswa.alamat || '' },
    { num: '9.', label: 'Nomor Telepon Rumah', value: siswa.nomorTelepon || '' },
    { num: '10.', label: 'Sekolah Asal', value: siswa.sekolahAsal || '' },
    { num: '11.', label: 'Diterima di sekolah ini', value: '' },
    { num: '', label: 'Di kelas', value: siswa.diterimaDiKelas || 'I', indent: true },
    {
      num: '',
      label: 'Pada tanggal',
      value: siswa.tanggalDiterima ? formatTanggalIndonesia(siswa.tanggalDiterima) : '',
      indent: true,
    },
    { num: '12.', label: 'Nama Orang Tua', value: '', indent: false },
    { num: '', label: 'a. Ayah', value: (siswa.namaAyah || '').toUpperCase(), indent: true },
    { num: '', label: 'b. Ibu', value: (siswa.namaIbu || '').toUpperCase(), indent: true },
    { num: '13.', label: 'Alamat Orang Tua', value: siswa.alamatOrangTua || siswa.alamat || '' },
    { num: '', label: 'Nomor Telepon Rumah', value: siswa.teleponOrangTua || '', indent: true },
    { num: '14.', label: 'Pekerjaan Orang Tua :', value: '' },
    { num: '', label: 'a. Ayah', value: siswa.pekerjaanAyah || '', indent: true },
    { num: '', label: 'b. Ibu', value: siswa.pekerjaanIbu || '', indent: true },
    { num: '15.', label: 'Nama Wali Siswa', value: siswa.namaWali || '' },
    { num: '16.', label: 'Alamat Wali Peserta Didik', value: siswa.alamatWali || '' },
    { num: '', label: 'Nomor Telepon Rumah', value: siswa.teleponWali || '', indent: true },
    { num: '17.', label: 'Pekerjaan Wali Peserta Didik', value: siswa.pekerjaanWali || '' },
  ];

  const numX = 24;
  const labelX = 33;
  const colonX = 87;
  const valX = 91;
  let y = 44;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  for (const row of items) {
    if (row.num) doc.text(row.num, numX, y);
    doc.text(row.label, labelX, y);
    if (row.num !== '12.') {
      doc.text(':', colonX, y);
    }
    const wrapped = doc.splitTextToSize(row.value || '', pageWidth - valX - 18);
    if (row.value) {
      doc.text(wrapped, valX, y);
    }
    y += Math.max(6.8, wrapped.length * 4.8 + 2);
  }

  // Bottom photo (3x4 cm) + Principal signature
  const bottomY = Math.max(y + 10, 226);

  if (photoPng) {
    doc.addImage(photoPng, 'PNG', 66, bottomY, 27, 36);
  } else {
    doc.setFillColor(224, 224, 224);
    doc.rect(66, bottomY, 27, 36, 'F');
  }

  const sigX = 115;
  const dateText = siswa.tanggalDiterima
    ? formatTanggalIndonesia(siswa.tanggalDiterima)
    : formatTanggalIndonesia(sekolah.tanggalRapor);
  const city = sekolah.tempatTerbit || sekolah.kabupatenKota || '';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${city}, ${dateText}`, sigX, bottomY + 5);
  doc.text('Kepala Sekolah', sigX, bottomY + 10);

  const ksName = sekolah.kepalaSekolah || '........................';
  doc.setFont('helvetica', 'bold');
  doc.text(ksName, sigX, bottomY + 32);
  const ksW = doc.getTextWidth(ksName);
  doc.setLineWidth(0.3);
  doc.line(sigX, bottomY + 32.8, sigX + ksW, bottomY + 32.8);
  doc.setFontSize(9.5);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah || '-'}`, sigX, bottomY + 37);
}

function drawMutasiKeluarPage(
  doc: jsPDF,
  data: CoverStudentData,
  options: CoverRenderOptions
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const marginX = 20;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('KETERANGAN PINDAH SEKOLAH', centerX, 27, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const nameLine = options.fillNamaMutasi
    ? `Nama Peserta Didik   :   ${data.siswa.nama.toUpperCase()}`
    : 'Nama Peserta Didik   :   ................................................';
  doc.text(nameLine, marginX, 41);

  const sigBlockText = [
    '.........................................',
    'Kepala Sekolah,',
    '',
    '',
    '',
    '.........................................',
    'NIP.',
    'Orang Tua/Wali,',
    '',
    '',
    '',
    '.........................................',
  ].join('\n');

  autoTable(doc, {
    startY: 48,
    margin: { left: marginX, right: marginX },
    head: [
      [
        {
          content: 'KELUAR',
          colSpan: 4,
          styles: { halign: 'center', fontStyle: 'bold', fillColor: HEADER_FILL, fontSize: 10 },
        },
      ],
      [
        { content: 'Tanggal', styles: { halign: 'center' } },
        { content: 'Kelas yang\nditinggalkan', styles: { halign: 'center' } },
        { content: 'Sebab-sebab Keluar\natau Atas Permintaan\n(Tertulis)', styles: { halign: 'center' } },
        {
          content: 'Tanda Tangan Kepala Sekolah,\nStempel Sekolah, dan Tanda\nTangan Orang Tua/Wali',
          styles: { halign: 'center' },
        },
      ],
    ],
    body: [
      ['', '', '', sigBlockText],
      ['', '', '', sigBlockText],
      ['', '', '', sigBlockText],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: { top: 4, right: 3.5, bottom: 4, left: 3.5 },
      valign: 'top',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 9.5,
      valign: 'middle',
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
    },
    bodyStyles: {
      minCellHeight: 62,
    },
    columnStyles: {
      0: { cellWidth: 26 },
      1: { cellWidth: 30 },
      2: { cellWidth: 54 },
      3: { cellWidth: pageWidth - marginX * 2 - 110 },
    },
  });
}

function drawMutasiMasukPage(
  doc: jsPDF,
  data: CoverStudentData,
  options: CoverRenderOptions
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const marginX = 20;

  doc.setTextColor(...TEXT_COLOR);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('KETERANGAN PINDAH SEKOLAH', centerX, 27, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const nameLine = options.fillNamaMutasi
    ? `Nama Peserta Didik   :   ${data.siswa.nama.toUpperCase()}`
    : 'Nama Peserta Didik   :   ................................................';
  doc.text(nameLine, marginX, 41);

  const colNoText = ['1.', '2.', '3.', '4.', '', '', '5.'].join('\n\n');
  const colLabelText = [
    'Nama Siswa',
    'Nomor Induk',
    'Nama Sekolah',
    'Masuk di Sekolah ini:',
    'a. Tanggal',
    'b. Di Kelas',
    'Tahun Pelajaran',
  ].join('\n\n');
  const colLineText = [
    '_______________________',
    '_______________________',
    '_______________________',
    ' ',
    '_______________________',
    '_______________________',
    '_______________________',
  ].join('\n\n');
  const colSigText = [
    '.........................................',
    'Kepala Sekolah,',
    ' ',
    ' ',
    ' ',
    '.........................................',
    'NIP.',
  ].join('\n\n');

  autoTable(doc, {
    startY: 48,
    margin: { left: marginX, right: marginX },
    head: [
      [
        { content: 'NO', styles: { halign: 'center', fontStyle: 'bold', fillColor: HEADER_FILL } },
        {
          content: 'MASUK',
          colSpan: 3,
          styles: { halign: 'center', fontStyle: 'bold', fillColor: HEADER_FILL },
        },
      ],
    ],
    body: [
      [colNoText, colLabelText, colLineText, colSigText],
      [colNoText, colLabelText, colLineText, colSigText],
      [colNoText, colLabelText, colLineText, colSigText],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      textColor: TEXT_COLOR,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: { top: 5.5, right: 3.5, bottom: 5.5, left: 3.5 },
      valign: 'top',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: TEXT_COLOR,
      fontStyle: 'bold',
      fontSize: 10,
      minCellHeight: 9,
      valign: 'middle',
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
    },
    bodyStyles: {
      minCellHeight: 68,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 46 },
      2: { cellWidth: 56 },
      3: { cellWidth: pageWidth - marginX * 2 - 114 },
    },
  });
}

async function renderCoverForStudent(
  doc: jsPDF,
  data: CoverStudentData,
  pages: CoverPageSelection,
  options: CoverRenderOptions,
  logoPng: string | null,
  silhouettePng: string | null,
  hasRenderedBefore: boolean
): Promise<boolean> {
  let rendered = hasRenderedBefore;

  const ensurePage = () => {
    if (rendered) {
      doc.addPage('a4', 'portrait');
    }
    rendered = true;
  };

  if (pages.cover) {
    ensurePage();
    drawCoverPage(doc, data, logoPng);
  }

  if (pages.identitasSekolah) {
    ensurePage();
    drawIdentitasSekolahPage(doc, data);
  }

  if (pages.identitasSiswa) {
    ensurePage();
    const photoPng = data.siswa.fotoDataUrl
      ? await imageSrcToPngDataUrl(data.siswa.fotoDataUrl, 400)
      : silhouettePng;
    drawIdentitasSiswaPage(doc, data, photoPng);
  }

  if (pages.mutasiKeluar) {
    ensurePage();
    drawMutasiKeluarPage(doc, data, options);
  }

  if (pages.mutasiMasuk) {
    ensurePage();
    drawMutasiMasukPage(doc, data, options);
  }

  return rendered;
}

export async function exportSingleCoverPdf(
  data: CoverStudentData,
  pages: CoverPageSelection,
  options: CoverRenderOptions
): Promise<void> {
  if (
    !pages.cover &&
    !pages.identitasSekolah &&
    !pages.identitasSiswa &&
    !pages.mutasiKeluar &&
    !pages.mutasiMasuk
  ) {
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoPng = data.sekolah.logoDataUrl
    ? await imageSrcToPngDataUrl(data.sekolah.logoDataUrl, 512)
    : await getDefaultTutWuriPngDataUrl();
  const silhouettePng = await getStudentSilhouettePngDataUrl();

  await renderCoverForStudent(doc, data, pages, options, logoPng, silhouettePng, false);
  const safeName = data.siswa.nama.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Cover_Pelengkap_Rapor_${safeName}.pdf`);
}

export async function exportBatchCoverPdf(
  items: CoverStudentData[],
  kelasNama: string,
  pages: CoverPageSelection,
  options: CoverRenderOptions
): Promise<void> {
  if (items.length === 0) return;
  if (
    !pages.cover &&
    !pages.identitasSekolah &&
    !pages.identitasSiswa &&
    !pages.mutasiKeluar &&
    !pages.mutasiMasuk
  ) {
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const firstSekolah = items[0].sekolah;
  const logoPng = firstSekolah.logoDataUrl
    ? await imageSrcToPngDataUrl(firstSekolah.logoDataUrl, 512)
    : await getDefaultTutWuriPngDataUrl();
  const silhouettePng = await getStudentSilhouettePngDataUrl();

  let rendered = false;
  for (const item of items) {
    rendered = await renderCoverForStudent(doc, item, pages, options, logoPng, silhouettePng, rendered);
  }

  const safeClass = kelasNama.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Cover_Pelengkap_Massal_${safeClass}.pdf`);
}
