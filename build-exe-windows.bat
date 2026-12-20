@echo off
title Build Installer EXE Auto-Update - X-Degan Rapor
echo ==========================================================
echo   X-Degan Rapor - Pembuat Installer Windows (.exe NSIS)
echo   Mendukung Auto-Update Otomatis (electron-updater)
echo ==========================================================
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
echo [4/4] Membuat installer Windows (.exe NSIS + latest.yml)...
call npx electron-builder --config electron-builder.json --win nsis --publish never
if %errorlevel% neq 0 (
  echo [ERROR] Gagal membuat file .exe.
  pause
  exit /b 1
)

echo.
echo ==========================================================
echo   SELESAI! Unggah file berikut ke GitHub Releases:
echo   1. release\X-Degan-Rapor-Setup.exe (atau sesuai versi)
echo   2. release\*.blockmap
echo   3. release\latest.yml
echo ==========================================================
if exist "release" explorer "release"
pause
