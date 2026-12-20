import type { CatatanSiswa, SemesterType } from '../types/erapor';

export interface CatatanPresetItem {
  id: string;
  kategori: 'Berprestasi' | 'Baik & Disiplin' | 'Perlu Motivasi' | 'Kehadiran' | 'Kenaikan & Kelulusan';
  label: string;
  teks: string;
}

export const CATATAN_WALI_PRESETS: CatatanPresetItem[] = [
  {
    id: 'preset-prestasi-1',
    kategori: 'Berprestasi',
    label: 'Konsisten Sangat Baik',
    teks: 'Pertahankan semangat belajar, ketekunan, dan sikap sopan santunmu. Prestasi yang kamu raih semester ini sangat membanggakan, teruslah menjadi teladan bagi teman-temanmu.',
  },
  {
    id: 'preset-prestasi-2',
    kategori: 'Berprestasi',
    label: 'Aktif & Kreatif',
    teks: 'Ananda menunjukkan rasa ingin tahu yang tinggi, aktif berdiskusi, dan mampu menyelesaikan tugas dengan sangat baik. Terus kembangkan potensi dan bakatmu di semester berikutnya.',
  },
  {
    id: 'preset-baik-1',
    kategori: 'Baik & Disiplin',
    label: 'Perkembangan Stabil',
    teks: 'Ananda mengikuti pembelajaran dengan baik dan menunjukkan sikap tanggung jawab terhadap tugas sekolah. Tingkatkan lagi ketelitian dan keberanian bertanya agar hasil belajar semakin maksimal.',
  },
  {
    id: 'preset-baik-2',
    kategori: 'Baik & Disiplin',
    label: 'Mandiri & Ramah',
    teks: 'Terima kasih atas sikap ramah, jujur, dan kerja sama yang baik bersama teman-teman di kelas. Terus pertahankan kebiasaan belajar teratur di rumah setiap hari.',
  },
  {
    id: 'preset-motivasi-1',
    kategori: 'Perlu Motivasi',
    label: 'Tingkatkan Fokus Belajar',
    teks: 'Ananda memiliki potensi besar untuk berkembang lebih baik. Biasakan mengulang pelajaran di rumah secara rutin dan jangan ragu berdiskusi dengan guru jika menemukan kesulitan.',
  },
  {
    id: 'preset-motivasi-2',
    kategori: 'Perlu Motivasi',
    label: 'Butuh Pendampingan Rumah',
    teks: 'Mohon dukungan dan pendampingan orang tua di rumah untuk membantu ananda lebih disiplin membaca serta berlatih soal. Dengan usaha bersama, prestasi ananda pasti meningkat.',
  },
  {
    id: 'preset-hadir-1',
    kategori: 'Kehadiran',
    label: 'Pengingat Kehadiran',
    teks: 'Tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi pelajaran maupun kegiatan bersama kelas. Jaga selalu kesehatan dan semangat belajar.',
  },
  {
    id: 'preset-naik-1',
    kategori: 'Kenaikan & Kelulusan',
    label: 'Selamat Naik Kelas',
    teks: 'Selamat atas kenaikan kelasmu! Jadikan pengalaman belajar tahun ini sebagai bekal untuk melangkah lebih percaya diri, lebih tekun, dan semakin berakhlak mulia di kelas berikutnya.',
  },
  {
    id: 'preset-lulus-1',
    kategori: 'Kenaikan & Kelulusan',
    label: 'Selamat Lulus SD',
    teks: 'Selamat atas kelulusan dari jenjang Sekolah Dasar. Semoga ilmu dan karakter baik yang telah ditanamkan menjadi bekal berharga untuk meraih cita-cita di jenjang berikutnya.',
  },
];

function getFirstName(fullName: string): string {
  const cleaned = fullName.trim().split(/\s+/)[0] || 'Ananda';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function generateCatatanWaliKelasOtomatis(params: {
  namaSiswa: string;
  avgNilai: number;
  filledCount: number;
  sakit: number;
  izin: number;
  alpa: number;
  hasKokurikuler: boolean;
  statusNaikKelas: CatatanSiswa['statusNaikKelas'];
  semester: SemesterType;
}): string {
  const {
    namaSiswa,
    avgNilai,
    filledCount,
    sakit,
    izin,
    alpa,
    hasKokurikuler,
    statusNaikKelas,
    semester,
  } = params;

  const panggilan = getFirstName(namaSiswa);
  const parts: string[] = [];

  // Kalimat capaian akademik
  if (filledCount === 0) {
    parts.push(
      `${panggilan} menunjukkan semangat dalam mengikuti kegiatan belajar di kelas pada semester ${semester.toLowerCase()} ini.`
    );
  } else if (avgNilai >= 88) {
    parts.push(
      `Selamat ${panggilan}, kamu meraih capaian belajar yang sangat membanggakan semester ini. Pertahankan ketekunan, kerendahan hati, dan sikap teladanmu.`
    );
  } else if (avgNilai >= 78) {
    parts.push(
      `${panggilan} mengikuti pembelajaran dengan baik dan menunjukkan perkembangan yang stabil. Tingkatkan lagi ketelitian serta kebiasaan belajar mandiri agar hasilnya semakin optimal.`
    );
  } else {
    parts.push(
      `${panggilan} memiliki potensi yang baik untuk terus berkembang. Biasakan mengulang materi pelajaran di rumah dengan pendampingan orang tua dan jangan ragu bertanya saat mengalami kesulitan.`
    );
  }

  // Kalimat kehadiran
  const totalAbsen = sakit + izin + alpa;
  if (alpa >= 3) {
    parts.push(
      'Tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi penting bersama teman-teman.'
    );
  } else if (sakit >= 4) {
    parts.push(
      'Jaga selalu kesehatan, pola istirahat, dan kebugaran tubuh agar dapat mengikuti kegiatan belajar dengan lancar.'
    );
  } else if (totalAbsen === 0) {
    parts.push('Terima kasih atas kedisiplinan kehadiran yang sangat baik sepanjang semester ini.');
  }

  // Tambahan kokurikuler
  if (hasKokurikuler && alpa < 3) {
    parts.push('Terus aktif berpartisipasi dalam kegiatan kokurikuler dan kerja sama positif di sekolah.');
  }

  // Kalimat penutup status kenaikan / kelulusan
  if (statusNaikKelas === 'Lulus') {
    parts.push('Selamat atas kelulusanmu, semoga sukses meraih cita-cita di jenjang pendidikan selanjutnya.');
  } else if (statusNaikKelas === 'Naik Kelas') {
    parts.push('Selamat naik kelas, semoga semakin semangat belajar dan berprestasi di tahun ajaran berikutnya.');
  } else if (statusNaikKelas === 'Tinggal Kelas') {
    parts.push('Tetap semangat dan jangan berkecil hati; jadikan kesempatan ini untuk memperkuat dasar belajarmu.');
  }

  return parts.join(' ');
}

const MAX_SIGNATURE_BYTES = 3 * 1024 * 1024; // 3 MB

export async function readSignatureImageAsDataUrl(
  file: File,
  maxWidth = 600,
  maxHeight = 320
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (PNG/JPG/WEBP). Disarankan PNG transparan.');
  }
  if (file.size > MAX_SIGNATURE_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 3 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  // Resize preserving PNG transparency to keep IndexedDB & JSON backup compact
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        resolve(rawDataUrl);
        return;
      }

      const scale = Math.min(1, maxWidth / width, maxHeight / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
