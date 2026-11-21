@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js tidak ditemukan di PATH. Silakan pasang Node.js v24 atau lebih baru.
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%A in ('node -p "process.versions.node"') do set "NODE_MAJOR=%%A"
if !NODE_MAJOR! LSS 24 (
  echo [ERROR] Aplikasi membutuhkan Node.js v24.0.0 ke atas untuk modul bawaan node:sqlite.
  for /f "delims=" %%V in ('node -v') do echo Versi Node terdeteksi: %%V
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] Folder node_modules belum ada. Menjalankan npm.cmd install...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] npm.cmd install gagal.
    pause
    exit /b 1
  )
)

set "NEED_BUILD=0"
if not exist "dist\client\index.html" set "NEED_BUILD=1"
if not exist "dist\server\index.js" set "NEED_BUILD=1"

if "!NEED_BUILD!"=="1" (
  echo [INFO] Hasil build belum lengkap. Menjalankan npm.cmd run build...
  call npm.cmd run build
  if errorlevel 1 (
    echo [ERROR] Proses build gagal.
    pause
    exit /b 1
  )
)

if "%PORT%"=="" set "PORT=3001"

echo.
echo ========================================================================
echo   SPK Rekomendasi Hotel Kabupaten Karawang - Metode MOORA
echo   Alamat Web  : http://127.0.0.1:%PORT%
echo   Akun Admin  : admin / karawang-spk-admin  (halaman /admin)
echo   Tekan Ctrl+C di jendela ini untuk menghentikan server dengan aman.
echo ========================================================================
echo.

node --disable-warning=ExperimentalWarning dist\server\index.js
if errorlevel 1 (
  echo.
  echo [ERROR] Server berhenti dengan kode kesalahan.
  pause
  exit /b 1
)
