# Panduan Membuat Installer Windows (`.msi`) — X-Degan Rapor

Konfigurasi desktop **Electron** sudah disiapkan lengkap dengan **jembatan server lokal Dapodik (`/api/dapodik/proxy`)** di dalam aplikasi. Saat diinstal di laptop operator, aplikasi berjalan di alamat lokal tetap (`http://127.0.0.1:47321`) sehingga:

- Koneksi ke **WebService Dapodik (`http://localhost:5774`)** berjalan langsung melalui **Mode Server Bridge PC (Proxy)** tanpa terblokir CORS maupun Mixed Content HTTPS.
- Data offline di **IndexedDB (`ERaporSD_OfflineDB`)** tetap tersimpan permanen setiap kali aplikasi ditutup dan dibuka kembali.
- Bekerja 100% offline setelah dipasang (termasuk cetak PDF rapor/cover dan import/export Excel).

---

## Persiapan di Komputer Windows

1. Pasang **Node.js LTS** dari [https://nodejs.org](https://nodejs.org) (versi 20 atau lebih baru).
2. Ekspor / unduh seluruh folder proyek ini ke komputer Windows, lalu ekstrak (misalnya ke `D:\x-degan-rapor`).

---

## Cara 1: Otomatis (Klik Ganda)

1. Buka folder proyek di Windows Explorer.
2. Klik ganda file **`build-msi-windows.bat`**.
3. Tunggu proses selesai (pertama kali perlu koneksi internet untuk mengunduh Electron & WiX Toolset).
4. Folder **`release\`** akan terbuka otomatis berisi file installer **`X-Degan-Rapor-0.0.0-Setup.msi`**.

---

## Cara 2: Manual via Terminal / Command Prompt

```bash
npm install
npm install -D electron electron-builder
npm run desktop:msi
```

Perintah lain yang tersedia:
- `npm run desktop:dev` → Build lalu langsung uji jalankan aplikasi desktop di komputer Anda.
- `npm run desktop:exe` → Membuat installer `.exe` (NSIS) selain `.msi`.

---

## Setelah File `.msi` Terpasang di Laptop Operator

1. Buka **X-Degan Rapor** dari shortcut Desktop / Start Menu.
2. Pastikan aplikasi **Dapodik** sudah berjalan di laptop yang sama dan WebService aktif.
3. Buka menu **Koneksi Dapodik**:
   - **URL Host Dapodik:** `http://localhost:5774`
   - **NPSN Sekolah:** NPSN sekolah Anda
   - **Mode Jaringan:** **Server Bridge PC (Proxy)**
   - **Token WebService:** salin dari *Pengaturan → Web Service* di Dapodik
4. Klik **Uji Koneksi WebService** → **Tarik Semua (Sekolah + Rombel + Siswa)**.

---

## Catatan & Troubleshooting

- Jika Windows SmartScreen menampilkan peringatan karena installer belum ditandatangani (*code-signed certificate*), klik **More info → Run anyway**.
- Sebelum memperbarui atau memasang ulang versi baru, disarankan mengunduh cadangan melalui menu **Database Offline → Backup JSON**.
- Jangan ubah port Dapodik dari `5774` kecuali di aplikasi Dapodik memang menggunakan port lain.
- Jika saat `npm run desktop:msi` muncul error WiX / unduhan timeout, pastikan koneksi internet stabil lalu jalankan ulang perintahnya.

---

## Auto-Update Otomatis (`.exe` NSIS + `electron-updater`)

Agar sekolah **tidak perlu mengunduh atau memasang ulang installer secara manual** setiap ada versi baru:

1. Repository auto-update sudah tertanam ke **`https://github.com/ojan26/xdeganrapor`** (`electron-builder.json`, `package.json`, dan server desktop Electron).
2. Untuk merilis versi baru (misalnya `1.2.7`):
   - Naikkan `"version"` di **`package.json`** menjadi `"1.2.7"`.
   - **Cara Otomatis (GitHub Actions):** Push kode ke branch `main`, lalu buat tag `v1.2.7` (`git tag v1.2.7 && git push origin v1.2.7`). Workflow `.github/workflows/release-desktop.yml` otomatis membangun `.exe`, `.blockmap`, dan `latest.yml` lalu mempublikasikannya ke GitHub Releases `ojan26/xdeganrapor`.
   - **Cara Manual (Windows):** Klik ganda **`build-exe-windows.bat`**, lalu unggah ketiga file dari folder `release\` (`.exe`, `.blockmap`, dan `latest.yml`) ke GitHub Releases `ojan26/xdeganrapor`.
3. Di komputer sekolah yang sudah memasang installer `.exe`, aplikasi otomatis mengecek pembaruan saat dibuka, mengunduhnya di latar belakang, lalu menampilkan tombol **Pasang & Restart** (data rapor offline tetap aman).

