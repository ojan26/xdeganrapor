import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Save, Trash2, Users } from 'lucide-react';
import type {
  Kelas,
  KurikulumType,
  MataPelajaran,
  SekolahInfo,
  SemesterType,
} from '../types/erapor';
import { getFaseByTingkat } from '../utils/gradeHelpers';

interface SekolahKelasViewProps {
  sekolah: SekolahInfo;
  kelasList: Kelas[];
  mapelList: MataPelajaran[];
  selectedKelasId?: string;
  onSelectKelas?: (id: string) => void;
  onSaveSekolah: (next: SekolahInfo) => void;
  onSaveKelasList: (next: Kelas[]) => void;
  onSaveMapelList: (next: MataPelajaran[]) => void;
}

export function SekolahKelasView({
  sekolah,
  kelasList,
  mapelList,
  selectedKelasId,
  onSelectKelas,
  onSaveSekolah,
  onSaveKelasList,
  onSaveMapelList,
}: SekolahKelasViewProps) {
  const [subTab, setSubTab] = useState<'sekolah' | 'kelas' | 'mapel'>('sekolah');
  const [formSekolah, setFormSekolah] = useState<SekolahInfo>(sekolah);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setFormSekolah(sekolah);
  }, [sekolah]);

  // Quick multi-kelas state inside Profile tab
  const [quickKelasNama, setQuickKelasNama] = useState('');
  const [quickKelasTingkat, setQuickKelasTingkat] = useState<number>(1);
  const [showQuickAddKelas, setShowQuickAddKelas] = useState(false);

  // Kelas editor state
  const [editingKelasId, setEditingKelasId] = useState<string | null>(null);
  const [kelasNama, setKelasNama] = useState('');
  const [kelasTingkat, setKelasTingkat] = useState<number>(1);
  const [kelasWali, setKelasWali] = useState('');
  const [kelasNipWali, setKelasNipWali] = useState('');
  const [kelasDapodikId, setKelasDapodikId] = useState('');
  const [showKelasForm, setShowKelasForm] = useState(false);

  // Mapel editor state
  const [editingMapelId, setEditingMapelId] = useState<string | null>(null);
  const [mapelKode, setMapelKode] = useState('');
  const [mapelNama, setMapelNama] = useState('');
  const [mapelKelompok, setMapelKelompok] = useState<'Wajib' | 'Muatan Lokal'>('Wajib');
  const [mapelKktp, setMapelKktp] = useState<number>(75);
  const [mapelTpText, setMapelTpText] = useState('');
  const [showMapelForm, setShowMapelForm] = useState(false);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleSekolahSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSekolah(formSekolah);
    flashNotice('Profil sekolah, data kepala sekolah, dan data wali kelas berhasil disimpan.');
  };

  const handleApplyWaliToAll = () => {
    const nama = (formSekolah.waliKelasUtama || '').trim();
    const nip = (formSekolah.nipWaliKelasUtama || '').trim();
    if (!nama) {
      flashNotice('Isi Nama Wali Kelas Utama terlebih dahulu sebelum diterapkan.');
      return;
    }
    onSaveSekolah(formSekolah);
    onSaveKelasList(
      kelasList.map((k) => ({
        ...k,
        waliKelas: nama,
        nipWaliKelas: nip,
      }))
    );
    flashNotice(`Data wali kelas "${nama}" diterapkan ke ${kelasList.length} kelas.`);
  };

  const handleInlineUpdateKelasWali = (
    kelasId: string,
    field: 'waliKelas' | 'nipWaliKelas',
    value: string
  ) => {
    onSaveKelasList(
      kelasList.map((k) => (k.id === kelasId ? { ...k, [field]: value } : k))
    );
  };

  const handleQuickAddKelas = () => {
    const nama = quickKelasNama.trim() || `Kelas ${quickKelasTingkat}`;
    const newKelas: Kelas = {
      id: `kls-${Date.now()}`,
      nama,
      tingkat: quickKelasTingkat,
      fase: getFaseByTingkat(quickKelasTingkat),
      waliKelas: (formSekolah.waliKelasUtama || '').trim() || '-',
      nipWaliKelas: (formSekolah.nipWaliKelasUtama || '').trim(),
    };
    onSaveKelasList([...kelasList, newKelas]);
    setQuickKelasNama('');
    setShowQuickAddKelas(false);
    flashNotice(`Kelas "${nama}" berhasil ditambahkan.`);
  };

  const handleCreateAllClasses1To6 = () => {
    const existingTingkat = new Set(kelasList.map((k) => k.tingkat));
    const waliDefault = (formSekolah.waliKelasUtama || '').trim() || '-';
    const nipDefault = (formSekolah.nipWaliKelasUtama || '').trim();
    const additions: Kelas[] = [];
    for (let t = 1; t <= 6; t++) {
      if (!existingTingkat.has(t)) {
        additions.push({
          id: `kls-${t}-${Date.now()}`,
          nama: `Kelas ${t}`,
          tingkat: t,
          fase: getFaseByTingkat(t),
          waliKelas: waliDefault,
          nipWaliKelas: nipDefault,
        });
      }
    }
    if (additions.length === 0) {
      flashNotice('Semua tingkat Kelas 1 s.d. Kelas 6 sudah tersedia.');
      return;
    }
    onSaveKelasList([...kelasList, ...additions].sort((a, b) => a.tingkat - b.tingkat));
    flashNotice(`Berhasil menambahkan ${additions.length} kelas baru (multi-kelas siap digunakan).`);
  };

  const openNewKelas = () => {
    setEditingKelasId(null);
    setKelasNama('');
    setKelasTingkat(1);
    setKelasWali('');
    setKelasNipWali('');
    setKelasDapodikId('');
    setShowKelasForm(true);
  };

  const openEditKelas = (k: Kelas) => {
    setEditingKelasId(k.id);
    setKelasNama(k.nama);
    setKelasTingkat(k.tingkat);
    setKelasWali(k.waliKelas);
    setKelasNipWali(k.nipWaliKelas);
    setKelasDapodikId(k.dapodikRombelId || '');
    setShowKelasForm(true);
  };

  const handleSaveKelas = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kelasNama.trim()) return;
    const fase = getFaseByTingkat(kelasTingkat);
    if (editingKelasId) {
      onSaveKelasList(
        kelasList.map((k) =>
          k.id === editingKelasId
            ? {
                ...k,
                nama: kelasNama.trim(),
                tingkat: kelasTingkat,
                fase,
                waliKelas: kelasWali.trim() || '-',
                nipWaliKelas: kelasNipWali.trim(),
                dapodikRombelId: kelasDapodikId.trim() || undefined,
              }
            : k
        )
      );
    } else {
      const newKelas: Kelas = {
        id: `kls-${Date.now()}`,
        nama: kelasNama.trim(),
        tingkat: kelasTingkat,
        fase,
        waliKelas: kelasWali.trim() || '-',
        nipWaliKelas: kelasNipWali.trim(),
        dapodikRombelId: kelasDapodikId.trim() || undefined,
      };
      onSaveKelasList([...kelasList, newKelas]);
    }
    setShowKelasForm(false);
  };

  const handleDeleteKelas = (id: string) => {
    onSaveKelasList(kelasList.filter((k) => k.id !== id));
  };

  const openNewMapel = () => {
    setEditingMapelId(null);
    setMapelKode('');
    setMapelNama('');
    setMapelKelompok('Wajib');
    setMapelKktp(75);
    setMapelTpText('');
    setShowMapelForm(true);
  };

  const openEditMapel = (m: MataPelajaran) => {
    setEditingMapelId(m.id);
    setMapelKode(m.kode);
    setMapelNama(m.nama);
    setMapelKelompok(m.kelompok);
    setMapelKktp(m.kktp);
    setMapelTpText(m.tpList.map((t) => `${t.tingkat}|${t.deskripsi}`).join('\n'));
    setShowMapelForm(true);
  };

  const handleSaveMapel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapelNama.trim() || !mapelKode.trim()) return;

    const parsedTps = mapelTpText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|');
        const tingkat = parts.length > 1 ? Math.min(6, Math.max(1, Number(parts[0]) || 4)) : 4;
        const deskripsi = parts.length > 1 ? parts.slice(1).join('|').trim() : line;
        return {
          id: `tp-${Date.now()}-${idx}`,
          tingkat,
          kode: `TP.${tingkat}.${idx + 1}`,
          deskripsi,
        };
      });

    if (editingMapelId) {
      onSaveMapelList(
        mapelList.map((m) =>
          m.id === editingMapelId
            ? {
                ...m,
                kode: mapelKode.trim().toUpperCase(),
                nama: mapelNama.trim(),
                kelompok: mapelKelompok,
                kktp: Number(mapelKktp) || 75,
                tpList: parsedTps,
              }
            : m
        )
      );
    } else {
      const nextUrutan = mapelList.length > 0 ? Math.max(...mapelList.map((m) => m.urutan)) + 1 : 1;
      onSaveMapelList([
        ...mapelList,
        {
          id: `mpl-${Date.now()}`,
          kode: mapelKode.trim().toUpperCase(),
          nama: mapelNama.trim(),
          kelompok: mapelKelompok,
          urutan: nextUrutan,
          kktp: Number(mapelKktp) || 75,
          tpList: parsedTps,
        },
      ]);
    }
    setShowMapelForm(false);
  };

  const handleDeleteMapel = (id: string) => {
    onSaveMapelList(mapelList.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Sekolah, Kelas & Mata Pelajaran</h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur identitas satuan pendidikan, tahun ajaran aktif, rombongan belajar, dan struktur mata pelajaran SD.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('sekolah')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'sekolah' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Profil Sekolah
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kelas')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'kelas' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rombel ({kelasList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('mapel')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'mapel' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mata Pelajaran ({mapelList.length})
          </button>
        </div>
      </div>

      {subTab === 'sekolah' && (
        <form onSubmit={handleSekolahSubmit} className="space-y-5">
          {/* Card 1: Identitas Satuan Pendidikan */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Identitas Satuan Pendidikan</h2>
              <p className="text-xs text-slate-500">
                Digunakan pada header rapor, lembar Identitas Sekolah, dan Cover.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nama Sekolah</label>
                <input
                  type="text"
                  required
                  value={formSekolah.namaSekolah}
                  onChange={(e) => setFormSekolah({ ...formSekolah, namaSekolah: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">NPSN</label>
                <input
                  type="text"
                  value={formSekolah.npsn}
                  onChange={(e) => setFormSekolah({ ...formSekolah, npsn: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">NSS / NIS</label>
                <input
                  type="text"
                  value={formSekolah.nss}
                  onChange={(e) => setFormSekolah({ ...formSekolah, nss: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Alamat Jalan</label>
                <input
                  type="text"
                  value={formSekolah.alamat}
                  onChange={(e) => setFormSekolah({ ...formSekolah, alamat: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Desa / Kelurahan</label>
                <input
                  type="text"
                  value={formSekolah.kelurahan}
                  onChange={(e) => setFormSekolah({ ...formSekolah, kelurahan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kecamatan</label>
                <input
                  type="text"
                  value={formSekolah.kecamatan}
                  onChange={(e) => setFormSekolah({ ...formSekolah, kecamatan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kabupaten / Kota</label>
                <input
                  type="text"
                  value={formSekolah.kabupatenKota}
                  onChange={(e) => setFormSekolah({ ...formSekolah, kabupatenKota: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Provinsi</label>
                <input
                  type="text"
                  value={formSekolah.provinsi}
                  onChange={(e) => setFormSekolah({ ...formSekolah, provinsi: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Website</label>
                <input
                  type="text"
                  value={formSekolah.website}
                  onChange={(e) => setFormSekolah({ ...formSekolah, website: e.target.value })}
                  placeholder="http://"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">E-mail</label>
                <input
                  type="email"
                  value={formSekolah.email}
                  onChange={(e) => setFormSekolah({ ...formSekolah, email: e.target.value })}
                  placeholder="sdn@sekolah.sch.id"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Data Kepala Sekolah */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Data Kepala Sekolah &amp; Penerbitan Rapor</h2>
              <p className="text-xs text-slate-500">
                Otomatis tercetak pada tanda tangan rapor PDF dan lembar Identitas Peserta Didik.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Kepala Sekolah (beserta gelar)
                </label>
                <input
                  type="text"
                  value={formSekolah.kepalaSekolah}
                  onChange={(e) => setFormSekolah({ ...formSekolah, kepalaSekolah: e.target.value })}
                  placeholder="Contoh: Dulmawi Arsi, M.Pd"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={formSekolah.nipKepalaSekolah}
                  onChange={(e) => setFormSekolah({ ...formSekolah, nipKepalaSekolah: e.target.value })}
                  placeholder="Masukkan 18 digit NIP"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kurikulum</label>
                <select
                  value={formSekolah.kurikulum}
                  onChange={(e) => setFormSekolah({ ...formSekolah, kurikulum: e.target.value as KurikulumType })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                >
                  <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                  <option value="Kurikulum 2013">Kurikulum 2013</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tahun Ajaran</label>
                <input
                  type="text"
                  value={formSekolah.tahunAjaran}
                  onChange={(e) => setFormSekolah({ ...formSekolah, tahunAjaran: e.target.value })}
                  placeholder="2026/2027"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Semester Aktif</label>
                <select
                  value={formSekolah.semester}
                  onChange={(e) => setFormSekolah({ ...formSekolah, semester: e.target.value as SemesterType })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal Rapor</label>
                <input
                  type="date"
                  value={formSekolah.tanggalRapor}
                  onChange={(e) => setFormSekolah({ ...formSekolah, tanggalRapor: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tempat Terbit Rapor</label>
                <input
                  type="text"
                  value={formSekolah.tempatTerbit}
                  onChange={(e) => setFormSekolah({ ...formSekolah, tempatTerbit: e.target.value })}
                  placeholder="Contoh: Sumenep"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Data Wali Kelas & Pengaturan Multi-Kelas */}
          <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-xs space-y-5">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0f4494]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Data Wali Kelas &amp; Pengelolaan Multi-Kelas
                  </h2>
                  <p className="text-xs text-slate-500">
                    Satu guru/operator dapat mengelola beberapa kelas sekaligus. Isi wali kelas utama untuk diterapkan ke semua kelas, atau ubah nama wali kelas per rombel di bawah.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCreateAllClasses1To6}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0f4494] hover:bg-blue-100 whitespace-nowrap"
                >
                  + Paket Kelas 1–6
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickAddKelas((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0f4494] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Kelas
                </button>
              </div>
            </div>

            {/* Wali Kelas Utama */}
            <div className="grid grid-cols-1 gap-4 items-end md:grid-cols-[1.2fr_1fr_auto] rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Wali Kelas / Guru Utama
                </label>
                <input
                  type="text"
                  value={formSekolah.waliKelasUtama || ''}
                  onChange={(e) => setFormSekolah({ ...formSekolah, waliKelasUtama: e.target.value })}
                  placeholder="Contoh: Homsiatul Falah, S.Pd"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NIP Wali Kelas Utama
                </label>
                <input
                  type="text"
                  value={formSekolah.nipWaliKelasUtama || ''}
                  onChange={(e) => setFormSekolah({ ...formSekolah, nipWaliKelasUtama: e.target.value })}
                  placeholder="198310112021212003"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0f4494] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyWaliToAll}
                className="rounded-lg border border-[#0f4494] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f4494] hover:bg-blue-50 whitespace-nowrap"
              >
                Terapkan ke Semua Kelas
              </button>
            </div>

            {showQuickAddKelas && (
              <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Kelas Baru
                  </label>
                  <input
                    type="text"
                    value={quickKelasNama}
                    onChange={(e) => setQuickKelasNama(e.target.value)}
                    placeholder={`Contoh: Kelas ${quickKelasTingkat}`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:w-44">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tingkat SD
                  </label>
                  <select
                    value={quickKelasTingkat}
                    onChange={(e) => setQuickKelasTingkat(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6].map((t) => (
                      <option key={t} value={t}>
                        Kelas {t} (Fase {getFaseByTingkat(t)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleQuickAddKelas}
                    className="rounded-lg bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473]"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickAddKelas(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {/* Table of all classes with inline editable Wali Kelas */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#0f4494] text-white">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Kelas / Rombel</th>
                    <th className="px-3 py-2.5 font-semibold">Tingkat / Fase</th>
                    <th className="px-3 py-2.5 font-semibold">Nama Wali Kelas</th>
                    <th className="px-3 py-2.5 font-semibold">NIP Wali Kelas</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Kelas Aktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {kelasList.map((k) => {
                    const isActive = selectedKelasId === k.id;
                    return (
                      <tr key={k.id} className={isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{k.nama}</td>
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          Kelas {k.tingkat} · Fase {k.fase}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={k.waliKelas}
                            onChange={(e) =>
                              handleInlineUpdateKelasWali(k.id, 'waliKelas', e.target.value)
                            }
                            placeholder="Nama wali kelas"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={k.nipWaliKelas}
                            onChange={(e) =>
                              handleInlineUpdateKelasWali(k.id, 'nipWaliKelas', e.target.value)
                            }
                            placeholder="NIP"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#0f4494] focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {onSelectKelas && (
                            <button
                              type="button"
                              onClick={() => onSelectKelas(k.id)}
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                isActive
                                  ? 'bg-[#0b9669] text-white'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0f4494] hover:text-[#0f4494]'
                              }`}
                            >
                              {isActive && <Check className="h-3 w-3" />}
                              {isActive ? 'Aktif' : 'Pilih'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {kelasList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Belum ada kelas. Klik &ldquo;+ Paket Kelas 1–6&rdquo; atau &ldquo;Tambah Kelas&rdquo; untuk memulai.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-xs">
            <p className="text-xs font-medium text-emerald-700">{savedNotice ?? ''}</p>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4494] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              Simpan Profil Sekolah &amp; Wali Kelas
            </button>
          </div>
        </form>
      )}

      {subTab === 'kelas' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewKelas}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white hover:bg-blue-900 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Rombel / Kelas
            </button>
          </div>

          {showKelasForm && (
            <form onSubmit={handleSaveKelas} className="rounded-xl border border-slate-300 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingKelasId ? 'Ubah Data Rombongan Belajar' : 'Tambah Rombongan Belajar Baru'}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kelas / Rombel</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Kelas IV-A"
                    value={kelasNama}
                    onChange={(e) => setKelasNama(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tingkat Kelas SD</label>
                  <select
                    value={kelasTingkat}
                    onChange={(e) => setKelasTingkat(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6].map((t) => (
                      <option key={t} value={t}>
                        Kelas {t} (Fase {getFaseByTingkat(t)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ID Rombel Dapodik (Opsional)</label>
                  <input
                    type="text"
                    value={kelasDapodikId}
                    onChange={(e) => setKelasDapodikId(e.target.value)}
                    placeholder="Otomatis terisi saat tarik Dapodik"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Wali Kelas</label>
                  <input
                    type="text"
                    required
                    value={kelasWali}
                    onChange={(e) => setKelasWali(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIP Wali Kelas</label>
                  <input
                    type="text"
                    value={kelasNipWali}
                    onChange={(e) => setKelasNipWali(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowKelasForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900"
                >
                  Simpan Kelas
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Nama Rombel</th>
                  <th className="px-4 py-3">Tingkat / Fase</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3">NIP</th>
                  <th className="px-4 py-3">ID Dapodik</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kelasList.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{k.nama}</td>
                    <td className="px-4 py-3 text-slate-600">
                      Kelas {k.tingkat} · Fase {k.fase}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{k.waliKelas}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.nipWaliKelas || '-'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{k.dapodikRombelId || '-'}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditKelas(k)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Ubah kelas"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteKelas(k.id)}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="Hapus kelas"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {kelasList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      Belum ada data kelas. Klik &ldquo;Tambah Rombel / Kelas&rdquo; atau sinkronkan dari Dapodik.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'mapel' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewMapel}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white hover:bg-blue-900 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Mata Pelajaran
            </button>
          </div>

          {showMapelForm && (
            <form onSubmit={handleSaveMapel} className="rounded-xl border border-slate-300 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingMapelId ? 'Ubah Mata Pelajaran & Tujuan Pembelajaran' : 'Tambah Mata Pelajaran'}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kode Mapel</label>
                  <input
                    type="text"
                    required
                    value={mapelKode}
                    onChange={(e) => setMapelKode(e.target.value)}
                    placeholder="MTK"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Mata Pelajaran</label>
                  <input
                    type="text"
                    required
                    value={mapelNama}
                    onChange={(e) => setMapelNama(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">KKTP (Batas Tuntas)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={mapelKktp}
                    onChange={(e) => setMapelKktp(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelompok</label>
                  <select
                    value={mapelKelompok}
                    onChange={(e) => setMapelKelompok(e.target.value as 'Wajib' | 'Muatan Lokal')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Wajib">Wajib</option>
                    <option value="Muatan Lokal">Muatan Lokal</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Daftar Tujuan Pembelajaran (Format per baris: <span className="font-mono">Tingkat|Deskripsi</span>, misal: <span className="font-mono">4|memahami pecahan senilai</span>)
                  </label>
                  <textarea
                    rows={3}
                    value={mapelTpText}
                    onChange={(e) => setMapelTpText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapelForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900"
                >
                  Simpan Mapel
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-4 py-3">Kelompok</th>
                  <th className="px-4 py-3 text-right">KKTP</th>
                  <th className="px-4 py-3 text-right">Jumlah TP</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...mapelList]
                  .sort((a, b) => a.urutan - b.urutan)
                  .map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">{m.kode}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{m.nama}</td>
                      <td className="px-4 py-3 text-slate-600">{m.kelompok}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">{m.kktp}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">{m.tpList.length}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditMapel(m)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Ubah mata pelajaran"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMapel(m.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="Hapus mata pelajaran"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
