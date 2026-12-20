@echo off
title Build Installer MSI - X-Degan Rapor
echo ======================================================
echo   X-Degan Rapor - Pembuat Installer Windows (.msi)
echo ======================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js belum terpasang di komputer ini.
  echo Silakan unduh dan pasang Node.js LTS dari https://nodejs.org
  pause
  exit /b 1
)

echo [1/4] Memasang dependensi proyek...
call npm install
if %errorlevel% neq 0 (
  echo [ERROR] Gagal menjalankan npm install.
  pause
  exit /b 1
)

echo.
echo [2/4] Memeriksa paket Electron dan electron-builder...
if not exist "node_modules\electron" (
  call npm install -D electron electron-builder
  if %errorlevel% neq 0 (
    echo [ERROR] Gagal memasang electron / electron-builder.
    pause
    exit /b 1
  )
) else if not exist "node_modules\electron-builder" (
  call npm install -D electron-builder
  if %errorlevel% neq 0 (
    echo [ERROR] Gagal memasang electron-builder.
    pause
    exit /b 1
  )
)

echo.
echo [3/4] Membangun aplikasi web (dist)...
call npm run build
if %errorlevel% neq 0 (
  echo [ERROR] Build gagal. Periksa pesan error di atas.
  pause
  exit /b 1
)

echo.
echo [4/4] Membuat installer Windows (.msi)...
call npx electron-builder --config electron-builder.json --win msi
if %errorlevel% neq 0 (
  echo [ERROR] Gagal membuat file .msi.
  pause
  exit /b 1
)

echo.
echo ======================================================
echo   SELESAI! File .msi tersedia di folder: release\
echo ======================================================
if exist "release" explorer "release"
pause
