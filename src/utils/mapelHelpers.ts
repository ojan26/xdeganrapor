import type { Kelas, MataPelajaran } from '../types/erapor';

/** Mengecek apakah mata pelajaran aktif pada kelas tertentu. */
export function isMapelInKelas(mapel: MataPelajaran, kelasId: string): boolean {
  if (!kelasId) return true;
  if (!mapel.kelasIds) return true;
  return mapel.kelasIds.includes(kelasId);
}

/** Mengambil nilai KKTP efektif untuk kelas tertentu. */
export function getMapelKktpForKelas(mapel: MataPelajaran, kelasId: string): number {
  if (kelasId && mapel.kktpPerKelas && typeof mapel.kktpPerKelas[kelasId] === 'number') {
    return mapel.kktpPerKelas[kelasId];
  }
  return mapel.kktp;
}

/** Mengambil urutan rapor efektif untuk kelas tertentu. */
export function getMapelUrutanForKelas(mapel: MataPelajaran, kelasId: string): number {
  if (kelasId && mapel.urutanPerKelas && typeof mapel.urutanPerKelas[kelasId] === 'number') {
    return mapel.urutanPerKelas[kelasId];
  }
  return mapel.urutan;
}

/**
 * Mengembalikan daftar mata pelajaran yang aktif di kelas tertentu,
 * dengan `kktp` dan `urutan` sudah disesuaikan untuk kelas tersebut dan terurut.
 */
export function getMapelForKelas(
  mapelList: MataPelajaran[],
  kelasId: string
): MataPelajaran[] {
  if (!kelasId) {
    return [...mapelList].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama));
  }
  return mapelList
    .filter((m) => isMapelInKelas(m, kelasId))
    .map((m) => ({
      ...m,
      kktp: getMapelKktpForKelas(m, kelasId),
      urutan: getMapelUrutanForKelas(m, kelasId),
    }))
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama));
}

/** Mengaktifkan atau menonaktifkan sebuah mapel di kelas tertentu tanpa mengubah kelas lain. */
export function setMapelActiveInKelas(
  mapelList: MataPelajaran[],
  mapelId: string,
  kelasId: string,
  allKelasIds: string[],
  active: boolean
): MataPelajaran[] {
  return mapelList.map((m) => {
    if (m.id !== mapelId) return m;
    const baseIds = m.kelasIds ? [...m.kelasIds] : [...allKelasIds];
    const set = new Set(baseIds);
    if (active) {
      set.add(kelasId);
    } else {
      set.delete(kelasId);
    }
    return {
      ...m,
      kelasIds: Array.from(set),
    };
  });
}

/** Menyalin susunan mapel aktif, KKTP, dan urutan dari kelas sumber ke kelas tujuan. */
export function copyMapelConfigFromKelas(
  mapelList: MataPelajaran[],
  sourceKelasId: string,
  targetKelasId: string,
  allKelasIds: string[]
): MataPelajaran[] {
  if (!sourceKelasId || !targetKelasId || sourceKelasId === targetKelasId) return mapelList;
  return mapelList.map((m) => {
    const activeInSource = isMapelInKelas(m, sourceKelasId);
    const baseIds = m.kelasIds ? [...m.kelasIds] : [...allKelasIds];
    const set = new Set(baseIds);
    if (activeInSource) {
      set.add(targetKelasId);
    } else {
      set.delete(targetKelasId);
    }
    const nextKktpMap = { ...(m.kktpPerKelas ?? {}) };
    const nextUrutanMap = { ...(m.urutanPerKelas ?? {}) };
    if (activeInSource) {
      nextKktpMap[targetKelasId] = getMapelKktpForKelas(m, sourceKelasId);
      nextUrutanMap[targetKelasId] = getMapelUrutanForKelas(m, sourceKelasId);
    }
    return {
      ...m,
      kelasIds: Array.from(set),
      kktpPerKelas: Object.keys(nextKktpMap).length > 0 ? nextKktpMap : undefined,
      urutanPerKelas: Object.keys(nextUrutanMap).length > 0 ? nextUrutanMap : undefined,
    };
  });
}

/** Menerapkan susunan awal SD Kurikulum Merdeka berdasarkan tingkat kelas (1-2 vs 3-6). */
export function applySdPresetToKelas(
  mapelList: MataPelajaran[],
  kelas: Kelas,
  allKelasIds: string[]
): MataPelajaran[] {
  const isFaseA = kelas.tingkat <= 2;
  return mapelList.map((m) => {
    const upperKode = m.kode.toUpperCase();
    const upperNama = m.nama.toUpperCase();
    const isIpas = upperKode === 'IPAS' || upperNama.includes('IPAS') || upperNama.includes('ILMU PENGETAHUAN ALAM');
    const isBig = upperKode === 'BIG' || upperNama.includes('BAHASA INGGRIS');

    let shouldEnable = true;
    if (isFaseA && (isIpas || isBig)) {
      shouldEnable = false;
    }

    const baseIds = m.kelasIds ? [...m.kelasIds] : [...allKelasIds];
    const set = new Set(baseIds);
    if (shouldEnable) {
      set.add(kelas.id);
    } else {
      set.delete(kelas.id);
    }
    return {
      ...m,
      kelasIds: Array.from(set),
    };
  });
}

/** Label ringkas cakupan kelas sebuah mapel. */
export function formatMapelKelasScope(
  mapel: MataPelajaran,
  kelasList: Kelas[]
): string {
  if (!mapel.kelasIds || kelasList.length === 0) return 'Semua Kelas';
  const validIds = mapel.kelasIds.filter((id) => kelasList.some((k) => k.id === id));
  if (validIds.length === 0) return 'Belum dipasang';
  if (validIds.length === kelasList.length) return 'Semua Kelas';
  return validIds
    .map((id) => kelasList.find((k) => k.id === id)?.nama ?? '')
    .filter(Boolean)
    .join(', ');
}
