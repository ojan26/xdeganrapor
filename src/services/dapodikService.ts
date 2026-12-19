import type {
  DapodikConfig,
  ERaporDatabaseSnapshot,
  Kelas,
  SekolahInfo,
  Siswa,
} from '../types/erapor';
import { getFaseByTingkat } from '../utils/gradeHelpers';

export interface DapodikResponse {
  ok: boolean;
  status: number;
  targetUrl?: string;
  data?: unknown;
  error?: string;
}

export function normalizeClientBaseUrl(rawBase: string): string {
  let candidate = rawBase.trim();
  if (!candidate) return '';
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `http://${candidate}`;
  }
  const parsed = new URL(candidate);
  // Strip accidental trailing /WebService or full endpoint suffix, and avoid URL.pathname returning '/'
  const cleanPath = parsed.pathname
    .replace(/\/+$/, '')
    .replace(/\/webservice(?:\/.*)?$/i, '')
    .replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}

export function buildNormalizedDapodikUrl(
  rawBase: string,
  endpoint: string,
  npsn: string
): string | null {
  try {
    const base = normalizeClientBaseUrl(rawBase);
    if (!base) return null;
    const ep = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = new URL(`${base}${ep}`);
    const trimmedNpsn = npsn.trim();
    if (trimmedNpsn && !url.searchParams.has('npsn')) {
      url.searchParams.set('npsn', trimmedNpsn);
    }
    return url.toString();
  } catch {
    return null;
  }
}

function cleanBearerToken(rawToken: string): string {
  return rawToken.trim().replace(/^bearer\s+/i, '').trim();
}

export async function callDapodikWebService(
  config: DapodikConfig,
  endpoint: string,
  method: 'GET' | 'POST' = 'GET',
  payload?: unknown
): Promise<DapodikResponse> {
  const trimmedNpsn = config.npsn.trim();
  const cleanToken = cleanBearerToken(config.token);

  if (!config.baseUrl.trim()) {
    return {
      ok: false,
      status: 0,
      error: 'URL Host Dapodik belum diisi. Contoh: http://localhost:5774',
    };
  }

  if (!trimmedNpsn) {
    return {
      ok: false,
      status: 0,
      error: 'NPSN Sekolah belum diisi. Masukkan 8 digit NPSN terlebih dahulu.',
    };
  }

  let normalizedBase: string;
  try {
    normalizedBase = normalizeClientBaseUrl(config.baseUrl);
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Format URL Host Dapodik tidak valid. Contoh: http://localhost:5774',
    };
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (config.mode === 'direct') {
    let url: URL;
    try {
      url = new URL(`${normalizedBase}${normalizedEndpoint}`);
      if (!url.searchParams.has('npsn')) {
        url.searchParams.set('npsn', trimmedNpsn);
      }
    } catch {
      return {
        ok: false,
        status: 0,
        error: 'URL endpoint Dapodik tidak valid.',
      };
    }

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      // Only attach Content-Type on POST to avoid unnecessary CORS preflight on GET
      if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
      }
      if (cleanToken) {
        headers['Authorization'] = `Bearer ${cleanToken}`;
      }
      const res = await fetch(url.toString(), {
        method,
        headers,
        body: method === 'POST' && payload !== undefined ? JSON.stringify(payload) : undefined,
      });
      const text = await res.text();
      const trimmed = text.trim();
      let data: unknown = text;
      let isJson = false;
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          data = JSON.parse(trimmed);
          isJson = true;
        } catch {
          // leave as raw text
        }
      }

      if (!res.ok) {
        let errorMsg = `HTTP ${res.status} dari server Dapodik.`;
        if (res.status === 401 || res.status === 403) {
          errorMsg = `Token WebService ditolak (HTTP ${res.status}). Periksa kembali Token di Pengaturan → Web Service Dapodik.`;
        } else if (res.status === 404) {
          errorMsg = `Endpoint ${normalizedEndpoint} tidak ditemukan (HTTP 404).`;
        }
        return {
          ok: false,
          status: res.status,
          targetUrl: url.toString(),
          data,
          error: errorMsg,
        };
      }

      if (!isJson && /^<!doctype html|^<html/i.test(trimmed)) {
        return {
          ok: false,
          status: res.status,
          targetUrl: url.toString(),
          error: 'Server mengembalikan HTML, bukan JSON WebService Dapodik. Pastikan port 5774 benar.',
        };
      }

      if (isJson && data && typeof data === 'object' && !Array.isArray(data)) {
        const obj = data as Record<string, unknown>;
        if (obj.success === false) {
          return {
            ok: false,
            status: res.status,
            targetUrl: url.toString(),
            data,
            error: String(obj.message || obj.error || 'Dapodik menolak permintaan. Periksa NPSN dan Token.'),
          };
        }
      }

      return {
        ok: true,
        status: res.status,
        targetUrl: url.toString(),
        data,
      };
    } catch (err) {
      const isHttpsPage =
        typeof window !== 'undefined' && window.location.protocol === 'https:';
      const isHttpTarget = url.protocol === 'http:';
      const detail = err instanceof Error ? err.message : String(err);
      const message =
        isHttpsPage && isHttpTarget
          ? `Browser memblokir akses dari halaman HTTPS ke Dapodik HTTP lokal (${url.host}) karena kebijakan keamanan Mixed Content / CORS / Private Network Access. Gunakan "Impor / Tempel JSON Dapodik" di bawah atau jalankan aplikasi X-Degan Rapor secara lokal di PC operator (http://localhost:3000).`
          : `Koneksi langsung diblokir browser (CORS) atau WebService Dapodik belum aktif di ${url.host}: ${detail}`;
      return {
        ok: false,
        status: 0,
        targetUrl: url.toString(),
        error: message,
      };
    }
  }

  try {
    const res = await fetch('/api/dapodik/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseUrl: normalizedBase,
        endpoint: normalizedEndpoint,
        npsn: trimmedNpsn,
        token: cleanToken,
        method,
        payload,
      }),
    });
    const result = (await res.json()) as DapodikResponse;
    return result;
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: `Gagal menghubungi jembatan server lokal (/api/dapodik/proxy): ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

function extractRows(data: unknown): Record<string, unknown>[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null);
  }
  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.rows)) {
      return obj.rows.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null);
    }
    if (Array.isArray(obj.data)) {
      return obj.data.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null);
    }
    if (obj.rows && typeof obj.rows === 'object' && !Array.isArray(obj.rows)) {
      return [obj.rows as Record<string, unknown>];
    }
    if (obj.nama || obj.npsn) {
      return [obj];
    }
  }
  return [];
}

function str(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  return String(val).trim();
}

export function mapDapodikSekolahToLocal(
  rawData: unknown,
  current: SekolahInfo
): SekolahInfo | null {
  const rows = extractRows(rawData);
  const item = rows[0];
  if (!item) return null;

  return {
    ...current,
    namaSekolah: str(item.nama || item.nama_sekolah, current.namaSekolah),
    npsn: str(item.npsn, current.npsn),
    nss: str(item.nss, current.nss),
    alamat: str(item.alamat_jalan || item.alamat, current.alamat),
    kelurahan: str(item.desa_kelurahan || item.kelurahan, current.kelurahan),
    kecamatan: str(item.kecamatan, current.kecamatan),
    kabupatenKota: str(item.kabupaten_kota || item.kabupaten, current.kabupatenKota),
    provinsi: str(item.provinsi, current.provinsi),
    kodePos: str(item.kode_pos, current.kodePos),
    email: str(item.email, current.email),
    website: str(item.website, current.website),
    kepalaSekolah: str(item.nama_kepala_sekolah || item.kepala_sekolah, current.kepalaSekolah),
    nipKepalaSekolah: str(item.nip_kepala_sekolah || item.nip_kepsek, current.nipKepalaSekolah),
  };
}

export function mapDapodikRombelToLocal(
  rawData: unknown,
  existingKelas: Kelas[]
): { merged: Kelas[]; added: number; updated: number } {
  const rows = extractRows(rawData);
  const byRombelId = new Map<string, Kelas>();
  const byName = new Map<string, Kelas>();

  for (const k of existingKelas) {
    if (k.dapodikRombelId) byRombelId.set(k.dapodikRombelId, k);
    byName.set(k.nama.toLowerCase(), k);
  }

  let added = 0;
  let updated = 0;
  const result = [...existingKelas];

  for (const row of rows) {
    // Skip non-class rombels (e.g., ekskul) when Dapodik supplies jenis_rombel
    const jenisRombel = str(row.jenis_rombel);
    const jenisRombelStr = str(row.jenis_rombel_str).toLowerCase();
    if (
      (jenisRombel && jenisRombel !== '1' && jenisRombel !== '13') ||
      (jenisRombelStr && !jenisRombelStr.includes('kelas') && !jenisRombelStr.includes('reguler'))
    ) {
      continue;
    }

    const rombelId = str(row.rombongan_belajar_id || row.rombel_id || row.id);
    const nama = str(row.nama || row.nama_rombel);
    if (!nama) continue;

    const rawTingkatStr = str(row.tingkat_pendidikan_id ?? row.tingkat_pendidikan_id_str ?? row.tingkat);
    const matchedDigit = rawTingkatStr.match(/[1-6]/);
    const rawTingkat = matchedDigit ? Number(matchedDigit[0]) : 1;
    const tingkat = Number.isFinite(rawTingkat) && rawTingkat >= 1 && rawTingkat <= 6 ? rawTingkat : 1;
    const waliKelas = str(row.ptk_id_str || row.wali_kelas || row.nama_wali_kelas, 'Belum Ditentukan');
    const nipWali = str(row.nip_wali_kelas || row.nip_ptk || row.nip, '');

    const existing = (rombelId && byRombelId.get(rombelId)) || byName.get(nama.toLowerCase());
    if (existing) {
      const idx = result.findIndex((k) => k.id === existing.id);
      if (idx !== -1) {
        result[idx] = {
          ...existing,
          nama,
          tingkat,
          fase: getFaseByTingkat(tingkat),
          waliKelas: waliKelas || existing.waliKelas,
          nipWaliKelas: nipWali || existing.nipWaliKelas,
          dapodikRombelId: rombelId || existing.dapodikRombelId,
        };
        updated++;
      }
    } else {
      const newKelas: Kelas = {
        id: `kls-dap-${rombelId || Date.now() + '-' + added}`,
        nama,
        tingkat,
        fase: getFaseByTingkat(tingkat),
        waliKelas,
        nipWaliKelas: nipWali,
        dapodikRombelId: rombelId || undefined,
      };
      result.push(newKelas);
      byName.set(nama.toLowerCase(), newKelas);
      if (rombelId) byRombelId.set(rombelId, newKelas);
      added++;
    }
  }

  return { merged: result, added, updated };
}

export function mapDapodikPesertaDidikToLocal(
  rawData: unknown,
  existingSiswa: Siswa[],
  kelasList: Kelas[]
): { merged: Siswa[]; added: number; updated: number } {
  const rows = extractRows(rawData);
  const byNisn = new Map<string, Siswa>();
  const byPdId = new Map<string, Siswa>();

  for (const s of existingSiswa) {
    if (s.nisn) byNisn.set(s.nisn, s);
    if (s.dapodikPesertaDidikId) byPdId.set(s.dapodikPesertaDidikId, s);
  }

  const defaultKelasId = kelasList[0]?.id ?? '';
  let added = 0;
  let updated = 0;
  const result = [...existingSiswa];

  for (const row of rows) {
    const nama = str(row.nama || row.nama_peserta_didik);
    if (!nama) continue;

    const pdId = str(row.peserta_didik_id || row.registrasi_id);
    const nisn = str(row.nisn);
    const nis = str(row.nipd || row.nis);
    const jkRaw = str(row.jenis_kelamin, 'L').toUpperCase();
    const jenisKelamin: 'L' | 'P' = jkRaw.startsWith('P') ? 'P' : 'L';
    const rombelId = str(row.rombongan_belajar_id);
    const rombelName = str(row.nama_rombel || row.rombongan_belajar_id_str || row.kelas);

    const matchedKelas =
      kelasList.find((k) => k.dapodikRombelId && k.dapodikRombelId === rombelId) ||
      kelasList.find((k) => k.nama.toLowerCase() === rombelName.toLowerCase());

    const kelasId = matchedKelas?.id ?? defaultKelasId;
    const existing = (pdId && byPdId.get(pdId)) || (nisn && byNisn.get(nisn));

    if (existing) {
      const idx = result.findIndex((s) => s.id === existing.id);
      if (idx !== -1) {
        result[idx] = {
          ...existing,
          nama,
          nis: nis || existing.nis,
          nisn: nisn || existing.nisn,
          jenisKelamin,
          tempatLahir: str(row.tempat_lahir, existing.tempatLahir),
          tanggalLahir: str(row.tanggal_lahir, existing.tanggalLahir),
          agama: str(row.agama_id_str || row.agama, existing.agama),
          alamat: str(row.alamat_jalan || row.alamat, existing.alamat),
          namaAyah: str(row.nama_ayah, existing.namaAyah),
          namaIbu: str(row.nama_ibu, existing.namaIbu),
          kelasId: matchedKelas ? matchedKelas.id : existing.kelasId,
          dapodikPesertaDidikId: pdId || existing.dapodikPesertaDidikId,
        };
        updated++;
      }
    } else {
      const newSiswa: Siswa = {
        id: `sis-dap-${Date.now()}-${added}-${Math.random().toString(36).slice(2, 6)}`,
        kelasId,
        nis: nis || '-',
        nisn: nisn || '-',
        nama,
        jenisKelamin,
        tempatLahir: str(row.tempat_lahir, '-'),
        tanggalLahir: str(row.tanggal_lahir, '2016-01-01'),
        agama: str(row.agama_id_str || row.agama, 'Islam'),
        alamat: str(row.alamat_jalan || row.alamat, '-'),
        namaAyah: str(row.nama_ayah, '-'),
        namaIbu: str(row.nama_ibu, '-'),
        dapodikPesertaDidikId: pdId || undefined,
      };
      result.push(newSiswa);
      if (nisn) byNisn.set(nisn, newSiswa);
      if (pdId) byPdId.set(pdId, newSiswa);
      added++;
    }
  }

  return { merged: result, added, updated };
}

export function importDapodikJsonPayload(
  rawInput: unknown,
  snapshot: ERaporDatabaseSnapshot
): {
  sekolah: SekolahInfo;
  kelas: Kelas[];
  siswa: Siswa[];
  totalImported: number;
  summary: string[];
} {
  let nextSekolah = snapshot.sekolah;
  let nextKelas = snapshot.kelas;
  let nextSiswa = snapshot.siswa;
  let totalImported = 0;
  const summary: string[] = [];

  if (!rawInput || typeof rawInput !== 'object') {
    return { sekolah: nextSekolah, kelas: nextKelas, siswa: nextSiswa, totalImported, summary };
  }

  const parsed = rawInput as Record<string, unknown>;
  const hasCombinedKeys =
    Boolean(parsed.sekolah) ||
    Boolean(parsed.rombongan_belajar) ||
    Boolean(parsed.rombel) ||
    Boolean(parsed.peserta_didik);

  if (hasCombinedKeys) {
    if (parsed.sekolah) {
      const s = mapDapodikSekolahToLocal(parsed.sekolah, nextSekolah);
      if (s) {
        nextSekolah = s;
        totalImported++;
        summary.push(`Sekolah: ${s.namaSekolah}`);
      }
    }
    if (parsed.rombongan_belajar || parsed.rombel) {
      const r = mapDapodikRombelToLocal(parsed.rombongan_belajar ?? parsed.rombel, nextKelas);
      nextKelas = r.merged;
      totalImported += r.added + r.updated;
      summary.push(`Rombel: +${r.added} / ${r.updated} diperbarui`);
    }
    if (parsed.peserta_didik) {
      const p = mapDapodikPesertaDidikToLocal(parsed.peserta_didik, nextSiswa, nextKelas);
      nextSiswa = p.merged;
      totalImported += p.added + p.updated;
      summary.push(`Siswa: +${p.added} / ${p.updated} diperbarui`);
    }
    return { sekolah: nextSekolah, kelas: nextKelas, siswa: nextSiswa, totalImported, summary };
  }

  // Auto-detect single Dapodik WebService response ({ rows: [...] } or array or object)
  const rows = extractRows(parsed.rows ?? parsed.data ?? rawInput);
  const sample = rows[0];
  if (sample) {
    if ('nisn' in sample || 'peserta_didik_id' in sample || 'nama_peserta_didik' in sample || 'nipd' in sample) {
      const p = mapDapodikPesertaDidikToLocal(rows, nextSiswa, nextKelas);
      nextSiswa = p.merged;
      totalImported += p.added + p.updated;
      summary.push(`Siswa: +${p.added} / ${p.updated} diperbarui`);
    } else if (
      'rombongan_belajar_id' in sample ||
      'tingkat_pendidikan_id' in sample ||
      'jenis_rombel' in sample ||
      'nama_rombel' in sample
    ) {
      const r = mapDapodikRombelToLocal(rows, nextKelas);
      nextKelas = r.merged;
      totalImported += r.added + r.updated;
      summary.push(`Rombel: +${r.added} / ${r.updated} diperbarui`);
    } else if ('npsn' in sample || 'nama_kepala_sekolah' in sample || 'kode_pos' in sample || 'bentuk_pendidikan_id' in sample) {
      const s = mapDapodikSekolahToLocal(rows, nextSekolah);
      if (s) {
        nextSekolah = s;
        totalImported++;
        summary.push(`Sekolah: ${s.namaSekolah}`);
      }
    } else {
      const p = mapDapodikPesertaDidikToLocal(rows, nextSiswa, nextKelas);
      nextSiswa = p.merged;
      totalImported += p.added + p.updated;
      summary.push(`Siswa: +${p.added} / ${p.updated} diperbarui`);
    }
  }

  return { sekolah: nextSekolah, kelas: nextKelas, siswa: nextSiswa, totalImported, summary };
}

export function buildDapodikNilaiPayload(snapshot: ERaporDatabaseSnapshot) {
  const { sekolah, kelas, siswa, mapel, nilai } = snapshot;
  const activeNilai = nilai.filter(
    (n) => n.tahunAjaran === sekolah.tahunAjaran && n.semester === sekolah.semester
  );

  const records = activeNilai
    .map((n) => {
      const s = siswa.find((item) => item.id === n.siswaId);
      const m = mapel.find((item) => item.id === n.mapelId);
      const k = kelas.find((item) => item.id === s?.kelasId);
      if (!s || !m) return null;
      return {
        npsn: sekolah.npsn,
        tahun_ajaran: sekolah.tahunAjaran,
        semester: sekolah.semester === 'Ganjil' ? 1 : 2,
        rombongan_belajar_id: k?.dapodikRombelId || k?.id || '',
        nama_rombel: k?.nama || '',
        peserta_didik_id: s.dapodikPesertaDidikId || '',
        nisn: s.nisn,
        nis: s.nis,
        nama_siswa: s.nama,
        kode_mapel: m.kode,
        nama_mapel: m.nama,
        nilai_akhir: n.nilaiAkhir,
        deskripsi_tercapai: n.deskripsiTercapai,
        deskripsi_perlu_bimbingan: n.deskripsiPerluBimbingan,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return {
    meta: {
      aplikasi: 'X-Degan Rapor',
      npsn: sekolah.npsn,
      nama_sekolah: sekolah.namaSekolah,
      tahun_ajaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
      generated_at: new Date().toISOString(),
      total_records: records.length,
    },
    nilai: records,
  };
}

export function downloadDapodikJsonPackage(snapshot: ERaporDatabaseSnapshot): number {
  const payload = buildDapodikNilaiPayload(snapshot);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `paket_nilai_dapodik_${snapshot.sekolah.npsn || 'sd'}_${snapshot.sekolah.semester.toLowerCase()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return payload.nilai.length;
}

export function downloadDapodikCsvPackage(snapshot: ERaporDatabaseSnapshot): number {
  const payload = buildDapodikNilaiPayload(snapshot);
  const headers = [
    'NPSN',
    'Tahun Ajaran',
    'Semester',
    'Rombongan Belajar ID',
    'Nama Rombel',
    'Peserta Didik ID',
    'NISN',
    'NIS',
    'Nama Siswa',
    'Kode Mapel',
    'Nama Mapel',
    'Nilai Akhir',
    'Deskripsi Tercapai',
    'Deskripsi Perlu Bimbingan',
  ];

  const escapeCsv = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    headers.join(','),
    ...payload.nilai.map((r) =>
      [
        r.npsn,
        r.tahun_ajaran,
        r.semester,
        r.rombongan_belajar_id,
        r.nama_rombel,
        r.peserta_didik_id,
        r.nisn,
        r.nis,
        r.nama_siswa,
        r.kode_mapel,
        r.nama_mapel,
        r.nilai_akhir,
        r.deskripsi_tercapai,
        r.deskripsi_perlu_bimbingan,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nilai_dapodik_${snapshot.sekolah.npsn || 'sd'}_${snapshot.sekolah.semester.toLowerCase()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return payload.nilai.length;
}
