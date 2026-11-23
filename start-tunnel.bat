@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "CLOUDFLARED_BIN="
where cloudflared >nul 2>&1
if not errorlevel 1 (
  set "CLOUDFLARED_BIN=cloudflared"
  goto :found_cloudflared
)
if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
  set "CLOUDFLARED_BIN=C:\Program Files (x86)\cloudflared\cloudflared.exe"
  goto :found_cloudflared
)
if exist "C:\Program Files\cloudflared\cloudflared.exe" (
  set "CLOUDFLARED_BIN=C:\Program Files\cloudflared\cloudflared.exe"
  goto :found_cloudflared
)

echo [ERROR] cloudflared tidak ditemukan di sistem.
echo Pasang lewat terminal dengan perintah:
echo   winget install Cloudflare.cloudflared
pause
exit /b 1

:found_cloudflared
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

set "SERVER_SPAWNED=0"
node -e "fetch('http://127.0.0.1:%PORT%/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >nul 2>&1
if errorlevel 1 (
  echo [INFO] Memulai server SPK Hotel Karawang di http://127.0.0.1:%PORT% ...
  start "SPK Hotel Karawang Server" cmd /c "node --disable-warning=ExperimentalWarning dist\server\index.js || pause"
  set "SERVER_SPAWNED=1"

  node -e "Promise.race([ (async()=>{ for(let i=0;i<50;i++){ try{ const r=await fetch('http://127.0.0.1:%PORT%/api/health'); if(r.ok) process.exit(0); }catch{} await new Promise(r=>setTimeout(r,200)); } process.exit(1); })() ])"
  if errorlevel 1 (
    echo [ERROR] Server gagal siap di port %PORT%. Cek jendela "SPK Hotel Karawang Server".
    pause
    exit /b 1
  )
) else (
  echo [INFO] Server lokal sudah aktif di http://127.0.0.1:%PORT%, langsung membuka tunnel publik...
)

echo.
echo ========================================================================
echo   Tunnel Publik SPK Hotel Karawang (Cloudflare Quick Tunnel)
echo   Server Lokal : http://127.0.0.1:%PORT%
echo   URL Publik   : Tunggu link https://....trycloudflare.com muncul di bawah
echo   Catatan      : Jendela ini dan jendela server harus tetap terbuka.
echo                  Jika link dibagikan ke umum, atur ADMIN_PASSWORD baru di .env.
echo   Tekan Ctrl+C untuk menutup tunnel publik.
echo ========================================================================
echo.

"%CLOUDFLARED_BIN%" tunnel --url http://127.0.0.1:%PORT%

if "!SERVER_SPAWNED!"=="1" (
  echo.
  echo [INFO] Tunnel selesai. Jika ingin menutup server lokal juga, tutup jendela "SPK Hotel Karawang Server".
)
pause
