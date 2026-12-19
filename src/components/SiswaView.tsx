import { useRef, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { Kelas, Siswa } from '../types/erapor';
import {
  downloadSiswaExcelTemplate,
  importSiswaFromExcelFile,
} from '../utils/excelHelpers';

interface SiswaViewProps {
  kelasList: Kelas[];
  siswaList: Siswa[];
  selectedKelasId: string;
  onSelectKelas: (id: string) => void;
  onSaveSiswaList: (next: Siswa[]) => void;
}

const EMPTY_FORM: Omit<Siswa, 'id'> = {
  kelasId: '',
  nis: '',
  nisn: '',
  nama: '',
  jenisKelamin: 'L',
  tempatLahir: '',
  tanggalLahir: '2016-01-01',
  agama: 'Islam',
  alamat: '',
  namaAyah: '',
  namaIbu: '',
  namaWali: '',
  statusDalamKeluarga: 'Anak Kandung',
  anakKe: '',
  nomorTelepon: '',
  sekolahAsal: '',
  diterimaDiKelas: 'I',
  tanggalDiterima: '',
  alamatOrangTua: '',
  teleponOrangTua: '',
  pekerjaanAyah: '',
  pekerjaanIbu: '',
  alamatWali: '',
  teleponWali: '',
  pekerjaanWali: '',
  fotoDataUrl: '',
  dapodikPesertaDidikId: '',
};

export function SiswaView({
  kelasList,
  siswaList,
  selectedKelasId,
  onSelectKelas,
  onSaveSiswaList,
}: SiswaViewProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Siswa, 'id'>>(EMPTY_FORM);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSiswa = siswaList.filter((s) => {
    const matchClass = selectedKelasId === 'all' || s.kelasId === selectedKelasId;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.nama.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q);
    return matchClass && matchSearch;
  });

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      kelasId: selectedKelasId !== 'all' ? selectedKelasId : kelasList[0]?.id ?? '',
    });
    setShowForm(true);
  };

  const openEdit = (s: Siswa) => {
    setEditingId(s.id);
    setForm({
      kelasId: s.kelasId,
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      jenisKelamin: s.jenisKelamin,
      tempatLahir: s.tempatLahir,
      tanggalLahir: s.tanggalLahir,
      agama: s.agama,
      alamat: s.alamat,
      namaAyah: s.namaAyah,
      namaIbu: s.namaIbu,
      namaWali: s.namaWali || '',
      statusDalamKeluarga: s.statusDalamKeluarga || '',
      anakKe: s.anakKe || '',
      nomorTelepon: s.nomorTelepon || '',
      sekolahAsal: s.sekolahAsal || '',
      diterimaDiKelas: s.diterimaDiKelas || '',
      tanggalDiterima: s.tanggalDiterima || '',
      alamatOrangTua: s.alamatOrangTua || '',
      teleponOrangTua: s.teleponOrangTua || '',
      pekerjaanAyah: s.pekerjaanAyah || '',
      pekerjaanIbu: s.pekerjaanIbu || '',
      alamatWali: s.alamatWali || '',
      teleponWali: s.teleponWali || '',
      pekerjaanWali: s.pekerjaanWali || '',
      fotoDataUrl: s.fotoDataUrl || '',
      dapodikPesertaDidikId: s.dapodikPesertaDidikId || '',
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.kelasId) return;

    if (editingId) {
      onSaveSiswaList(
        siswaList.map((s) =>
          s.id === editingId
            ? {
                ...form,
                id: editingId,
                nama: form.nama.trim(),
                dapodikPesertaDidikId: form.dapodikPesertaDidikId?.trim() || undefined,
              }
            : s
        )
      );
    } else {
      const newSiswa: Siswa = {
        ...form,
        id: `sis-${Date.now()}`,
        nama: form.nama.trim(),
        dapodikPesertaDidikId: form.dapodikPesertaDidikId?.trim() || undefined,
      };
      onSaveSiswaList([...siswaList, newSiswa]);
    }
    setShowForm(false);
  };

  const handleDelete = (id: string) => {
    onSaveSiswaList(siswaList.filter((s) => s.id !== id));
  };

  const handleDownloadTemplateExcel = () => {
    downloadSiswaExcelTemplate(kelasList);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const defaultKelasId = selectedKelasId !== 'all' ? selectedKelasId : kelasList[0]?.id ?? '';
      const { nextList, added, updated } = await importSiswaFromExcelFile(
        file,
        siswaList,
        kelasList,
        defaultKelasId
      );
      if (added === 0 && updated === 0) {
        setImportNotice('Tidak ada baris siswa yang ditemukan pada file Excel/CSV tersebut.');
        return;
      }
      onSaveSiswaList(nextList);
      setImportNotice(
        `Impor Excel selesai: ${added} peserta didik baru ditambahkan, ${updated} data diperbarui.`
      );
    } catch {
      setImportNotice(
        'Gagal membaca file. Pastikan menggunakan format Excel (.xlsx / .xls) atau CSV yang valid.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const getKelasNama = (kelasId: string) => kelasList.find((k) => k.id === kelasId)?.nama ?? '-';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Peserta Didik</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola daftar siswa per rombongan belajar, impor dari Excel (.xlsx / .xls / .csv), atau sinkronkan langsung dari Dapodik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadTemplateExcel}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#0f4494]" />
            Template Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#0f4494]" />
            Impor Excel / CSV
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded bg-[#0f4494] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b3473] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <span>{importNotice}</span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="font-medium text-slate-500 hover:text-slate-900"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <select
            value={selectedKelasId}
            onChange={(e) => onSelectKelas(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            <option value="all">Semua Kelas ({siswaList.length})</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama} ({siswaList.filter((s) => s.kelasId === k.id).length})
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS, atau NISN..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-slate-300 bg-white p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Ubah Biodata Peserta Didik' : 'Tambah Peserta Didik Baru'}
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap Siswa</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rombongan Belajar</label>
              <select
                required
                value={form.kelasId}
                onChange={(e) => setForm({ ...form, kelasId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
              <input
                type="text"
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
              <input
                type="text"
                value={form.nisn}
                onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={form.jenisKelamin}
                onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tempat Lahir</label>
              <input
                type="text"
                value={form.tempatLahir}
                onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Lahir</label>
              <input
                type="date"
                value={form.tanggalLahir}
                onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Agama</label>
              <select
                value={form.agama}
                onChange={(e) => setForm({ ...form, agama: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Islam">Islam</option>
                <option value="Kristen">Kristen</option>
                <option value="Katolik">Katolik</option>
                <option value="Hindu">Hindu</option>
                <option value="Buddha">Buddha</option>
                <option value="Konghucu">Konghucu</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ayah</label>
              <input
                type="text"
                value={form.namaAyah}
                onChange={(e) => setForm({ ...form, namaAyah: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ibu</label>
              <input
                type="text"
                value={form.namaIbu}
                onChange={(e) => setForm({ ...form, namaIbu: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ID Peserta Didik Dapodik</label>
              <input
                type="text"
                value={form.dapodikPesertaDidikId || ''}
                onChange={(e) => setForm({ ...form, dapodikPesertaDidikId: e.target.value })}
                placeholder="Opsional"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Rumah Peserta Didik</label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Biodata Pelengkap Identitas Rapor */}
            <div className="md:col-span-3 border-t border-slate-200 pt-3 mt-1">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Biodata Pelengkap Rapor (Halaman Identitas Peserta Didik)
              </h4>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status dalam Keluarga</label>
              <input
                type="text"
                placeholder="Anak Kandung"
                value={form.statusDalamKeluarga || ''}
                onChange={(e) => setForm({ ...form, statusDalamKeluarga: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Anak ke-</label>
              <input
                type="text"
                placeholder="1"
                value={form.anakKe || ''}
                onChange={(e) => setForm({ ...form, anakKe: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon Rumah</label>
              <input
                type="text"
                value={form.nomorTelepon || ''}
                onChange={(e) => setForm({ ...form, nomorTelepon: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sekolah Asal (TK/RA)</label>
              <input
                type="text"
                value={form.sekolahAsal || ''}
                onChange={(e) => setForm({ ...form, sekolahAsal: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Diterima di Kelas</label>
              <input
                type="text"
                placeholder="I"
                value={form.diterimaDiKelas || ''}
                onChange={(e) => setForm({ ...form, diterimaDiKelas: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pada Tanggal</label>
              <input
                type="date"
                value={form.tanggalDiterima || ''}
                onChange={(e) => setForm({ ...form, tanggalDiterima: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pekerjaan Ayah</label>
              <input
                type="text"
                placeholder="Wiraswasta"
                value={form.pekerjaanAyah || ''}
                onChange={(e) => setForm({ ...form, pekerjaanAyah: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pekerjaan Ibu</label>
              <input
                type="text"
                placeholder="Tidak bekerja"
                value={form.pekerjaanIbu || ''}
                onChange={(e) => setForm({ ...form, pekerjaanIbu: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon Orang Tua</label>
              <input
                type="text"
                value={form.teleponOrangTua || ''}
                onChange={(e) => setForm({ ...form, teleponOrangTua: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Orang Tua (kosongkan jika sama dengan alamat siswa)
              </label>
              <input
                type="text"
                value={form.alamatOrangTua || ''}
                onChange={(e) => setForm({ ...form, alamatOrangTua: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Wali Siswa</label>
              <input
                type="text"
                value={form.namaWali || ''}
                onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pekerjaan Wali</label>
              <input
                type="text"
                value={form.pekerjaanWali || ''}
                onChange={(e) => setForm({ ...form, pekerjaanWali: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon Wali</label>
              <input
                type="text"
                value={form.teleponWali || ''}
                onChange={(e) => setForm({ ...form, teleponWali: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Wali Peserta Didik</label>
              <input
                type="text"
                value={form.alamatWali || ''}
                onChange={(e) => setForm({ ...form, alamatWali: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pas Foto 3×4 (Opsional)</label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setForm((prev) => ({ ...prev, fotoDataUrl: reader.result as string }));
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                />
                {form.fotoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, fotoDataUrl: '' }))}
                    className="text-[11px] font-medium text-red-700 hover:underline whitespace-nowrap"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-medium text-white hover:bg-blue-900"
            >
              Simpan Data Siswa
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
            <tr>
              <th className="px-5 py-3">NIS / NISN</th>
              <th className="px-4 py-3">Nama Peserta Didik</th>
              <th className="px-4 py-3">L/P</th>
              <th className="px-4 py-3">Kelas</th>
              <th className="px-4 py-3">Tempat, Tgl Lahir</th>
              <th className="px-4 py-3">Orang Tua (Ayah / Ibu)</th>
              <th className="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredSiswa.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">
                  <div className="font-medium text-slate-900">{s.nisn || '-'}</div>
                  <div className="text-slate-400">NIS: {s.nis || '-'}</div>
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{s.nama}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.jenisKelamin}</td>
                <td className="px-4 py-3 text-slate-700">{getKelasNama(s.kelasId)}</td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {s.tempatLahir}, {s.tanggalLahir}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {s.namaAyah} / {s.namaIbu}
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      title="Ubah biodata"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      title="Hapus siswa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredSiswa.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                  Tidak ada peserta didik yang sesuai dengan filter saat ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
