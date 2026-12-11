# SPK Rekomendasi Hotel Kabupaten Karawang: Metode MOORA

Sistem Pendukung Keputusan (SPK) berbasis web untuk memilih hotel terbaik di Kabupaten Karawang menggunakan metode **MOORA** (*Multi-Objective Optimization on the Basis of Ratio Analysis*). Sistem ini mengimplementasikan sekaligus menyempurnakan kajian akademik **Kelompok 4 SI24A (Universitas Buana Perjuangan Karawang)** dalam [Artikel_Kelompok4_SI24A.pdf](Artikel_Kelompok4_SI24A.pdf).

## Fitur Utama (3 Permukaan)

1. **Wisatawan (`/`)**
   - **Asisten Preferensi Bertahap (`5 Langkah`) & Pop-up Hasil Rekomendasi:** Menyambut pengunjung baru lewat dialog bertahap (tujuan menginap, kapasitas tamu & tipe kamar, batas tarif, gerbang tol, kelas bintang/fasilitas wajib) dengan latar belakang *blur* terang, lalu menampilkan pop-up hasil rekomendasi `#01` beserta alasan matematis MOORA-nya.
   - **Panduan / Tutorial Web Interaktif (`7 Langkah`):** Sorotan *spotlight* langkah demi langkah (`Oke, Lanjut`) untuk menjelaskan fungsi tiap fitur utama kepada pengguna maupun penguji.
   - **Kapasitas Tamu & Tipe Kamar Nyata (`Ber-2`, `Bawa Anak`, `Isi 4 Orang`):** Evaluasi tarif `C1` di halaman Wisatawan otomatis menyesuaikan kebutuhan kamar (kamar standar, *Family Suite / Extra Bed / Apartment Suite*, hingga opsi 2 kamar *connecting*) beserta kebijakan anak dari referensi resmi/OTA, sementara baseline artikel tetap utuh di Audit MOORA.
   - Simulasi bobot prioritas dinamis (5 slider kriteria + 4 preset perjalanan: *Standar Aktif*, *Hemat Biaya*, *Bisnis & Akses Tol*, *Kenyamanan & Fasilitas*).
   - Filter ketat (kapasitas & tipe unit kamar, batas tarif menginap, Gerbang Tol Karawang Barat/Timur, minimal bintang, serta 8 checklist fasilitas).
   - Pilihan lingkup normalisasi vektor MOORA: **Global Context** (anti *rank reversal*) atau **Subset Renormalize** (dengan deteksi otomatis pembalikan peringkat).
   - Peta skematik koridor Tol Jakarta–Cikampek offline (SVG) + rincian kontribusi nilai $Y_i$ per hotel.
2. **Audit MOORA (`/audit`)**
   - Inspeksi lengkap **4 matriks**: Matriks Keputusan ($X$) + Pembagi Vektor ($\sqrt{\sum x_{ij}^2}$), Matriks Normalisasi ($R$), Matriks Terbobot ($V$), serta Nilai Optimasi ($Y_i$) & Peringkat Akhir.
   - Beralih sumber audit secara langsung: **Data Aktif Sistem**, **Baseline Artikel (`A1–A10`, `25/20/15/25/15%`)**, atau **Simulasi Slider Wisatawan Saat Ini**.
   - Grafik *diverging bar* $Y_i$ (mendukung skor bernilai negatif seperti `A7`), ekspor **CSV** aman dari *formula injection* (pilihan pemisah `,` atau `;` dengan UTF-8 BOM), dan format cetak **A4 Lanskap**.
3. **Admin (`/admin`)**
   - Autentikasi 1-akun (`scryptSync` + cookie `HttpOnly` yang tersimpan di SQLite).
   - CRUD alternatif hotel beserta validasi geografis Karawang, pratinjau langsung indeks fasilitas `C4` (skala 0–100) & baris Matriks $X$, serta pengaman minimal 2 hotel aktif.
   - Editor bobot kriteria global atomik (5 kriteria harus berjumlah tepat `100%`), riwayat revisi + *checksum*, serta tombol **Reset ke Baseline Artikel**.

## Arsitektur Teknis

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, Lucide Icons, font lokal `@fontsource/fraunces` dan `@fontsource/plus-jakarta-sans` (100% offline tanpa CDN eksternal).
- **Backend:** Hono + `@hono/node-server` menyajikan API `/api/*` sekaligus bundle SPA `dist/client` pada port tunggal (`127.0.0.1:3001`).
- **Database:** SQLite bawaan **Node.js `node:sqlite` (`DatabaseSync`)** dalam mode WAL dan `foreign_keys = ON` di `data/spk_hotel.db` (tanpa kompilasi addon C++ / Python `node-gyp`).

## Prasyarat & Menjalankan Aplikasi

- **Node.js `>= 24.0.0`** (wajib untuk modul bawaan `node:sqlite`).

### Cara Tercepat Demo Produksi Lokal (Windows)

Klik dua kali atau jalankan dari Command Prompt / PowerShell:

```bat
start-demo.cmd
```

Script ini otomatis memeriksa Node.js v24+, membangun `dist/client` dan `dist/server` jika belum tersedia, lalu membuka server pada `http://127.0.0.1:3001`.

### Akses Publik Sementara (Tunnel Internet via Cloudflare)

Untuk membagikan aplikasi ke dosen, tim, atau perangkat lain lewat internet tanpa deploy server:

```bat
start-tunnel.bat
```

Script ini memakai `cloudflared` yang terpasang di Windows, menjalankan server lokal bila belum menyala (atau memakai server `start-demo.cmd` yang sudah berjalan), lalu menampilkan tautan publik HTTPS sementara (`https://....trycloudflare.com`). Jika dibagikan ke banyak orang, Anda dapat mengganti `ADMIN_PASSWORD` dan menyetel `NODE_ENV=production` di file `.env` terlebih dahulu.

### Perintah Pengembangan & Pengujian

```powershell
# 1. Pasang dependensi (sekali di awal)
npm.cmd install

# 2. Jalankan mode pengembangan (Backend :3001 + Vite HMR :5173)
npm.cmd run dev

# 3. Verifikasi TypeScript client & server
npm.cmd run typecheck

# 4. Jalankan unit test MOORA & integration test API/SQLite
npm.cmd test

# 5. Build client (Vite) dan server bundle (esbuild)
npm.cmd run build

# 6. Jalankan server hasil build secara langsung
npm.cmd start

# 7. Reset database ke baseline A1-A10 & bobot artikel (opsional)
npm.cmd run db:reset-seed
```

> **Catatan PowerShell Windows:** Jika script `npm` PowerShell diblokir oleh *ExecutionPolicy*, gunakan `npm.cmd` secara eksplisit.

## Konfigurasi & Kredensial Demo

Salin `.env.example` menjadi `.env` bila ingin mengubah konfigurasi default:

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `PORT` | `3001` | Port HTTP server |
| `DB_PATH` | `data/spk_hotel.db` | Lokasi file database SQLite |
| `ADMIN_USERNAME` | `admin` | Username akun Admin awal |
| `ADMIN_PASSWORD` | `karawang-spk-admin` | Password akun Admin awal |
| `SESSION_TTL_HOURS` | `24` | Masa berlaku sesi login Admin (jam) |
| `COOKIE_SECURE` | `false` | Set `true` jika disajikan di balik HTTPS |

> **Kredensial Demo Panel Admin (`/admin`):**
> - **Username:** `admin`
> - **Password:** `karawang-spk-admin`

## Spesifikasi Kriteria & Baseline Artikel (`A1–A10`)

| Kode | Kriteria | Atribut | Bobot Artikel | Satuan |
| :--- | :--- | :--- | :---: | :--- |
| `C1` | Tarif Kamar per Malam | Cost (`-`) | `25%` | Rupiah |
| `C2` | Jarak ke Gerbang Tol Terdekat | Cost (`-`) | `20%` | km |
| `C3` | Rating Ulasan Pengunjung | Benefit (`+`) | `15%` | Skor 1,0–5,0 |
| `C4` | Kelengkapan Fasilitas Hotel | Benefit (`+`) | `25%` | Indeks 0–100 (8 item) |
| `C5` | Kelas Bintang Hotel | Benefit (`+`) | `15%` | Bintang 1–5 |

Hasil peringkat *golden baseline* (`A1–A10`, bobot `25/20/15/25/15%`):
`#1 A3 Novotel (+0,1136)` > `#2 A6 Favehotel (+0,0773)` > `#3 A8 Delonix (+0,0603)` > `#4 A4 Brits (+0,0310)` > `#5 A2 Mercure (+0,0255)` > `#6 A5 Swiss-Belhotel (+0,0248)` > `#7 A9 Batiqa (+0,0177)` > `#8 A10 Front One Boutique (+0,0136)` > `#9 A1 Resinda (+0,0119)` > `#10 A7 Front One Akshaya (-0,0246)`.

## Tampilan Aplikasi

### 1. Dashboard Wisatawan & Podium Peringkat (`#01` Baseline)
![Dashboard Wisatawan dan Podium Peringkat MOORA](screenshots/01-wisatawan-dashboard.png)

### 2. Modal Detail Hotel, Foto Fasilitas & Peta Rute Gerbang Tol
![Modal Detail Hotel dan Peta Rute ke Gerbang Tol](screenshots/02-detail-hotel-rute.png)

### 3. Peta Koridor Tol Jakarta–Cikampek & Grafik Diverging Skor `Yi`
![Peta Koridor Tol dan Grafik Diverging Skor Yi](screenshots/03-peta-koridor-dan-skor-yi.png)

### 4. Grafik Perbandingan Kontribusi `Benefit (+)` vs `Cost (-)`
![Grafik Butterfly Benefit vs Cost MOORA](screenshots/04-grafik-benefit-vs-cost.png)

### 5. Fluktuasi Peringkat & Skor MOORA Antar-Bulan
![Panel Fluktuasi Peringkat MOORA Antar-Bulan](screenshots/05-fluktuasi-bulanan.png)

### 6. Halaman Audit Matematis MOORA (Matriks `X`, `R`, `V`, dan Pembagi Vektor)
![Halaman Audit Matriks MOORA](screenshots/06-audit-moora.png)

### 7. Panel Administrasi Katalog Hotel & Bobot Global
![Panel Administrasi Katalog Hotel dan Bobot MOORA](screenshots/07-admin-panel.png)

### 8. Asisten Pertanyaan Bertahap Sebelum Masuk Halaman Utama
![Asisten Preferensi Wisatawan Bertahap](screenshots/08-asisten-preferensi-wisatawan.png)

### 9. Pop-up Hasil Rekomendasi MOORA & Penjelasan Alasan
![Hasil Rekomendasi MOORA dan Alasannya](screenshots/09-hasil-rekomendasi-dan-alasan.png)

### 10. Panduan / Tutorial Interaktif Website (Spotlight Blur)
![Panduan Interaktif Fitur Website](screenshots/10-panduan-interaktif-web.png)


