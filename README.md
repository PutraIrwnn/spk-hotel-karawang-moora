# Rute Inap — SPK Rekomendasi Hotel Karawang (Metode MOORA)

<p align="center">
  <img src="client/public/favicon.svg" alt="Logo Rute Inap" width="72" height="72" />
</p>

<p align="center">
  <strong>Temukan hotel terbaik di koridor Karawang secara cepat, visual, dan transparan.</strong><br />
  Sistem Pendukung Keputusan (SPK) berbasis web menggunakan metode <strong>MOORA</strong> (<em>Multi-Objective Optimization on the Basis of Ratio Analysis</em>), mengimplementasikan kajian akademik <strong>Kelompok 4 SI24A (Universitas Buana Perjuangan Karawang)</strong> dalam <a href="Artikel_Kelompok4_SI24A.pdf">Artikel_Kelompok4_SI24A.pdf</a>.
</p>

---

## Fitur Utama (3 Permukaan Terpisah + Context Bridge)

1. **Cari Hotel (`/`) — Pengalaman Traveler**
   - **Branding & Animasi Intro:** Logo monoline **Pin-Bed Menyatu** (`RuteInapMark`), splash intro penuh layar dengan animasi loncat elastis + bayangan + ripple, serta hover lift halus di navbar.
   - **Pencarian Cepat Real-Time (`Ctrl+K`):** Cari nama hotel, kawasan (`Galuh Mas`, `Suryacipta`, `KIIC`), atau gerbang tol langsung menyaring daftar dan peta.
   - **Peta Jalan Interaktif (Leaflet + OpenStreetMap / Esri):** Tanpa API key & bebas watermark, koordinat GPS asli 10 hotel (`A1–A10`) dan 2 gerbang tol (`GT Karawang Barat` & `GT Karawang Timur`), animasi *fly-to* zoom-in, **beacon radar + pin logo `RuteInap`** yang memantul menunjuk ke hotel terpilih, garis rute putus-putus mengalir, serta *anti-overlap* penanda.
   - **Hover Sync Dua Arah:** Arahkan kursor ke kartu hotel untuk menyorot pin di peta, dan sebaliknya.
   - **Asisten Preferensi Interaktif (`5 Langkah`):** Transisi geser kiri/kanan, stepper yang bisa diklik, bar preview kecocokan langsung, transisi *matching*, dan halaman hasil `#1` lengkap dengan alternatif `#2/#3` yang dapat diklik.
   - **Simpan & Bandingkan Hingga 3 Hotel:** Ikon hati pada setiap kartu tersimpan di `localStorage` + *floating compare tray* + drawer perbandingan berdampingan (tarif, bintang/rating, jarak tol, dan matriks 8 fasilitas).
   - **Detail Hotel Lengkap:** Foto properti asli resolusi tinggi (HD) dengan **galeri carousel** & lightbox layar penuh, **jadwal check-in/out, landmark terdekat & tips akses tol**, **kontak & reservasi resmi terverifikasi** (WhatsApp, telepon, email, Instagram, situs resmi + tombol salin), opsi kapasitas kamar (`Ber-2`, `Bawa Anak`, `Isi 4 Orang`), peta rute interaktif, dan accordion rincian MOORA.
   - **Bagikan Rekomendasi:** Tombol *Bagikan* menyalin pesan siap kirim beserta tautan lengkap dengan filter, prioritas, periode, dan hotel terpilih (`?open=1` langsung membuka modal detail hotel).

2. **Analisis & Audit MOORA (`/moora` & `/audit`) — Laboratorium Teknis**
   - 4 tab terfokus: **Ringkasan & Grafik**, **Matriks X, R, V**, **Fluktuasi Bulanan**, dan **Ekspor & Cetak**.
   - Terhubung 1-klik dari halaman `/` dengan mempertahankan konteks prioritas, periode, dan hotel yang sedang dilihat.
   - Animasi pertumbuhan halus pada grafik *Diverging Yi* & *Butterfly Benefit (+) vs Cost (−)*, uji *Global Context* vs *Subset Renormalize*, ekspor **CSV** aman dari *formula injection* (UTF-8 BOM, pemisah `,` atau `;`), serta cetak **A4 Lanskap** otomatis mencakup seluruh 4 matriks.

3. **Panel Admin (`/admin`)**
   - Autentikasi 1-akun (`scryptSync` + cookie `HttpOnly` tersimpan di SQLite).
   - 3 sub-tab: **Katalog Hotel**, **Bobot Default**, dan **Periode & Revisi**.
   - Form Tambah/Edit hotel via *Slide-Over Drawer* dengan validasi koordinat Karawang, pratinjau langsung indeks fasilitas `C4` (0–100), editor bobot atomik (jumlah wajib `100%`), riwayat revisi + *checksum*, dan tombol **Reset Baseline**.

---

## Arsitektur Teknis

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, Leaflet, Lucide Icons, font lokal `@fontsource/plus-jakarta-sans`.
- **Backend:** Hono + `@hono/node-server` menyajikan API `/api/*` sekaligus bundle SPA `dist/client` pada port tunggal (`127.0.0.1:3001`).
- **Database:** SQLite bawaan **Node.js `node:sqlite` (`DatabaseSync`)** mode WAL (`foreign_keys = ON`) di `data/spk_hotel.db` (tanpa kompilasi addon C++ / `node-gyp`).

## Prasyarat & Menjalankan Aplikasi

- **Node.js `>= 24.0.0`** (wajib untuk modul bawaan `node:sqlite`).

### Cara Tercepat Demo Produksi Lokal (Windows)

```bat
start-demo.cmd
```

Script ini otomatis memeriksa Node.js v24+, membangun `dist/client` dan `dist/server` bila belum tersedia, lalu membuka server pada `http://127.0.0.1:3001`.

### Akses Publik Sementara (Tunnel Cloudflare)

```bat
start-tunnel.bat
```

Menjalankan server lokal bila belum menyala lalu menampilkan tautan HTTPS sementara (`https://....trycloudflare.com`) untuk demo/presentasi.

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

> **Catatan PowerShell Windows:** Jika script `npm` PowerShell diblokir oleh *ExecutionPolicy*, gunakan `npm.cmd`.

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

---

## Tampilan Aplikasi Terbaru (**Rute Inap**)

### 1. Animasi Intro Splash (`Pin-Bed Menyatu` 4A)
![Intro Splash Rute Inap](screenshots/00-intro-splash.png)

### 2. Halaman Cari Hotel, Pencarian `Ctrl+K` & Peta Leaflet Interaktif
![Dashboard Cari Hotel dan Peta Leaflet Rute Inap](screenshots/01-cari-hotel-dashboard.png)

### 3. Modal Detail Hotel — Foto HD, Kontak Resmi & Peta Rute Tol
![Modal Detail Hotel dan Peta Rute ke Gerbang Tol](screenshots/02-detail-hotel-modal.png)

### 4. Drawer Bandingkan hingga 3 Hotel Berdampingan
![Drawer Bandingkan Hotel](screenshots/03-bandingkan-hotel.png)

### 5. Asisten Preferensi Interaktif (5 Langkah)
![Asisten Preferensi Rute Inap](screenshots/04-asisten-preferensi.png)

### 6. Hasil Rekomendasi Pilihan Terbaik & Alternatif
![Hasil Rekomendasi Rute Inap](screenshots/05-hasil-rekomendasi.png)

### 7. Analisis & Audit MOORA (`/moora`) — Ringkasan & Bobot
![Analisis MOORA Ringkasan](screenshots/06-analisis-moora-grafik.png)

### 8. Grafik Distribusi Nilai Optimasi MOORA (`Yi`)
![Grafik Distribusi Nilai Optimasi MOORA](screenshots/07-grafik-benefit-vs-cost.png)

### 9. Inspeksi Matriks `X`, `R`, `V` & Pembagi Vektor
![Halaman Matriks MOORA](screenshots/08-matriks-moora.png)

### 10. Fluktuasi Peringkat & Skor MOORA Antar-Bulan
![Panel Fluktuasi Peringkat MOORA Antar-Bulan](screenshots/09-fluktuasi-bulanan.png)

### 11. Panel Admin — Katalog Hotel, Bobot Default & Periode
![Panel Admin Rute Inap](screenshots/10-admin-panel.png)
