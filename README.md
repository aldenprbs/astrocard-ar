# AstroCard AR - Project B (PB-2)

**AstroCard AR: Media Edukasi Interaktif Tata Surya dan Wahana Antariksa Berbasis Augmented Reality Card**

Aplikasi WebAR edukasi untuk mata kuliah **Realitas Terkembang (Kelas A)**, Departemen Teknik Informatika, Universitas Brawijaya. Pengguna memindai kartu fisik atau digital melalui kamera browser untuk memunculkan objek 3D benda langit dan wahana antariksa lengkap dengan animasi rotasi serta panel fakta ilmiah.

---

## Informasi Proyek

| Item | Keterangan |
|---|---|
| **Nama Proyek** | AstroCard AR |
| **Tahap** | Project B, PB-2 (Presentasi & Demo Aplikasi) |
| **Mata Kuliah** | Realitas Terkembang (Kelas A) |
| **Dosen Pengampu** | Dr.Eng. Ir. Herman Tolle, S.T., M.T. |
| **Platform** | WebAR (browser smartphone Android/iOS & desktop dengan kamera) |
| **Tech Stack** | Vite, TypeScript, Three.js, MindAR.js (image tracking), GSAP |

---

## Anggota Tim & Peran

| No | Nama Lengkap | NIM | Peran |
|---|---|---|---|
| 1 | **Farras Fadhila Akbar** | 235150200111004 | Project Manager & Dokumentasi |
| 2 | **Naufan Ahnaf** | 235150200111016 | AR Developer |
| 3 | **Muhammad Alden Prabaswara** | 235150201111014 | UI/UX & Card Designer |
| 4 | **Muhammad Rifki Akbar** | 235150201111046 | Content & 3D Asset Researcher |

---

## Progres Implementasi (PB-2)

Dari rancangan awal 6 kartu pada PB-1, prototipe aplikasi saat ini telah diperluas menjadi **13 kartu edukasi** yang sudah memiliki aset kartu (`.png` dan thumbnail `.webp`), model 3D (`.glb`), dan target image tracking (`public/targets/targets.mind`).

Urutan di bawah sama dengan `targetIndex` di `src/data/cards.json` (0 sampai 12):

| Indeks | Kartu | Kategori |
|---|---|---|
| 0 | Matahari (Sun) | Bintang pusat |
| 1 | Merkurius (Mercury) | Planet terestrial |
| 2 | Venus | Planet terestrial |
| 3 | Bumi (Earth) | Planet terestrial |
| 4 | Bulan (Moon) | Satelit alami |
| 5 | Mars | Planet terestrial |
| 6 | Jupiter | Planet raksasa gas |
| 7 | Saturnus (Saturn) | Planet raksasa gas |
| 8 | Uranus | Planet raksasa es |
| 9 | Neptunus (Neptune) | Planet raksasa es |
| 10 | Pluto | Planet kerdil |
| 11 | Roket Peluncur (Rocket) | Wahana antariksa |
| 12 | ISS (International Space Station) | Stasiun orbit |

### Fitur yang Sudah Tersedia

- **Landing page** (`/`): halaman pembuka dengan animasi GSAP (`src/ui/motion.ts`, dimuat lazy dan nonaktif jika pengguna memilih reduced motion) serta navigasi ke pemindaian AR dan koleksi kartu. Tumpukan kartu hero (`src/ui/bounce-cards.ts`) muncul memantul dan melebar saat di-hover atau diketuk, di atas latar medan bintang WebGL (`src/ui/galaxy.ts`) yang berhenti saat di luar layar dan jatuh ke bintang statis jika WebGL2 tidak ada.
- **Koleksi kartu** (`/koleksi`, `src/ui/gallery.ts`, `src/ui/card-view.ts`): pratinjau 13 kartu dan tombol unduh PNG untuk dicetak.
- **Pemindaian WebAR** (`/ar`, `src/ar/session.ts`, `src/ar/visuals.ts`): deteksi kartu real-time dengan MindAR.js dan rendering model 3D Three.js di atas kartu. Model dimuat saat kartunya pertama kali terbaca, bukan semuanya di awal. Mendukung hingga 2 kartu sekaligus (`maxTrack`). Jika satu model gagal dimuat, diganti bola abu-abu agar sesi tetap jalan.
- **Bottom sheet penjelasan** (`src/ui/hud.ts`): saat kartu terbaca, sheet setinggi maksimal 30% layar muncul di bawah dengan nama, ringkasan 1 sampai 2 kalimat, tombol audio, dan tombol Detail 3D. Area tengah layar tetap bebas untuk model AR. Tombol mute global ada di pojok kanan atas.
- **Audio narasi** (`src/audio/narrator.ts`, `src/ui/audio-controls.ts`): Putar, Jeda, Ulang, dan Mute. Audio tidak pernah jalan otomatis (kebijakan autoplay browser), hanya setelah tombol ditekan. Audio berhenti dan state di-reset saat kartu hilang atau berganti. Sumber suara: file `public/audio/<id>.mp3`, atau suara bawaan perangkat (Web Speech) dari field `narration` jika file belum ada.
- **Popup detail** (`src/ui/detail-modal.ts`, `src/viewer/model-viewer.ts`): ketuk gambar kartu atau tombol Detail 3D untuk membuka popup berisi viewer GLB (putar satu jari, geser dua jari, zoom cubit atau gulir dengan batas min dan maks), penjelasan lengkap, spesifikasi, dan tombol audio yang berbagi state dengan sheet. Escape menutup, fokus terkunci di dalam popup, scroll halaman terkunci. Render AR dijeda saat popup terbuka. Model memakai cache yang sama dengan AR, jadi GLB tidak diunduh dua kali.
- **Halaman kredit** (`/kredit`, `src/ui/credits.ts`): atribusi aset 3D dan pustaka yang tercatat di `src/config/credits.ts`.

### Catatan Progres / Sisa Pekerjaan

- Geometri semua model planet sudah dikompresi Draco (saturn.glb turun dari sekitar 10,9 MiB ke sekitar 0,55 MiB). Tekstur belum dioptimasi, `sun.glb` (sekitar 1,8 MiB) dan `jupiter.glb` (sekitar 0,9 MiB) masih memuat tekstur PNG besar. Tampilan model hasil kompresi belum diuji langsung di perangkat.
- Kode audio sudah terpasang, tetapi file MP3 narasi belum dibuat. Selama `public/audio/` kosong, aplikasi memakai suara bawaan perangkat. Naskah siap generate ada di `docs/NARASI-ELEVENLABS.md`.
- Fitur lanjutan sesuai rancangan PB-1 (interaksi multi-kartu atau perbandingan skala, kuis) dapat dilanjutkan pada tahap menuju PB-3.
- Hasil uji scan di perangkat nyata belum didokumentasikan. Status verifikasi landing page ada di `docs/QA-LANDING.md`, dan checklist audio, bottom sheet, serta popup ada di `docs/QA-AR-AUDIO.md`.

---

## Cara Menjalankan Proyek

### 1. Instalasi & Development Server

```powershell
npm install
npm run dev
```

> **Catatan `.npmrc`:** file `.npmrc` berisi `ignore-scripts=true` agar modul native `canvas` (dependensi MindAR yang hanya dipakai compiler Node) tidak dikompilasi. Jangan dihapus.

### 2. Pengujian Kamera di Smartphone

Kamera browser di HP hanya berfungsi melalui **HTTPS** (`http://IP-LAN:5173` tidak cukup). Gunakan salah satu cara berikut:

- **USB port forwarding** melalui Chrome DevTools (`chrome://inspect`) dari desktop ke Android, atau
- **Preview deployment** yang sudah mendukung HTTPS.

### 3. Build & Typecheck

```powershell
npm run typecheck
npm run build
npm run preview
```

---

## Mengelola Aset Kartu dan Target Tracking

`public/targets/targets.mind` berisi fitur tracking dari 13 gambar di `public/cards/*.png`. Kartu hanya bisa dikenali jika isi file ini cocok dengan gambar kartunya.

**Setiap kali PNG kartu berubah, `targets.mind` wajib dikompilasi ulang.** Jika tidak, kartu tidak terdeteksi dan model 3D tidak muncul.

Alur membuat ulang kartu:

1. Jalankan `npm run dev`, lalu buka `http://localhost:5173/tools/render-cards.html`.
2. Atur Putar, Miring, Roll, dan Zoom tiap model, lalu klik Unduh ZIP.
3. Ekstrak ke folder `public/` (menimpa `cards/` dan `cards/thumb/`).
4. Kompilasi ulang semua gambar kartu dengan compiler web MindAR, **dengan urutan sama seperti tabel `targetIndex` di atas**, lalu timpa `public/targets/targets.mind`.

Detail desain kartu (ukuran 1000x1400 px, rasio 5:7, saran cetak kertas doff) ada di `docs/KARTU.md`.

Aset lain yang dibutuhkan:

| Lokasi | Isi |
|---|---|
| `public/models/*.glb` | 13 model sesuai `cards.json`. Semua memakai kompresi Draco geometri |
| `public/draco/gltf/` | Decoder Draco (salinan dari three). Wajib untuk semua model |
| `public/fonts/` | Inter variabel subset latin (self-host) dan lisensi OFL. Nama file memuat versi karena di-cache permanen |
| `public/cards/*.png` | Gambar kartu 1000x1400 px untuk galeri, unduhan, dan cetak |
| `public/cards/thumb/*.webp` | Versi kecil 640x896 untuk landing dan galeri. Jika tidak ada, tampilan memakai PNG penuh |
| `public/textures/*.webp` | Tekstur planet untuk visual bertipe `sphere` (opsional, folder belum ada, tanpa file jatuh ke warna dasar) |

---

## Catatan Teknis MindAR & Three.js

MindAR `1.2.5` masih mengimpor `sRGBEncoding` dari `three`, padahal export tersebut sudah dihapus sejak Three.js r162. Proyek ini menggunakan Three.js modern (`^0.187.0`), sehingga plugin `vite-plugins/mindar-three-compat.ts` mengganti import tersebut dengan konstanta yang kompatibel saat dev maupun build. Perilaku render tidak berubah karena Three.js modern sudah menghasilkan output sRGB secara default.

Jika dev server masih memakai cache pre-bundling lama, jalankan:

```powershell
npm run dev -- --force
```

---

## Struktur Direktori

```text
astrocard-ar/
├── docs/                  # KARTU.md, QA-LANDING.md, dan cards-src/ (SVG lama, hanya arsip)
├── public/
│   ├── _headers           # Header keamanan dan cache untuk hosting statis
│   ├── audio/             # Narasi per kartu: <id>.mp3 (nama sama dengan field audio di cards.json)
│   ├── cards/             # 13 kartu (1000x1400 px) dan thumb/ (WebP)
│   ├── draco/gltf/        # Decoder Draco (wajib untuk semua .glb)
│   ├── fonts/             # Inter variabel subset latin + lisensi OFL
│   ├── hero/              # Gambar judul landing
│   ├── models/            # Model 3D (.glb) untuk 13 objek
│   └── targets/           # targets.mind hasil kompilasi MindAR
├── src/
│   ├── ar/                # Sesi MindAR (session.ts), visual 3D dan cache model (visuals.ts)
│   ├── audio/             # Pengendali audio narasi (narrator.ts)
│   ├── config/            # Konstanta, konten, dan kredit aset (credits.ts)
│   ├── data/              # Sumber data tunggal 13 kartu (cards.json, cards.ts)
│   ├── styles/            # tokens.css, main.css, landing.css, rail.css
│   ├── types/             # Definisi tipe TypeScript
│   ├── ui/                # Halaman dan komponen UI (landing, gallery, ar-page, hud, detail-modal, credits)
│   ├── utils/             # Utilitas (asset-url, dom, logger, scroll, timeout)
│   └── viewer/            # Viewer GLB untuk popup detail (model-viewer.ts)
├── tools/                 # render-cards.html, render-cards.js, dan card-bg/ (latar kartu)
└── vite-plugins/          # Plugin kompatibilitas MindAR + Three.js
```

## Konten Kartu dan Audio

Semua teks per kartu ada di satu file, `src/data/cards.json`: `summary` (bottom sheet), `description`, `didYouKnow`, dan `facts` (popup), `narration` (naskah suara), dan `audio` (path file MP3). Alur membuat suara dengan ElevenLabs ada di `docs/NARASI-ELEVENLABS.md`.

Setiap aset berlisensi **CC BY** yang ditambahkan wajib dicantumkan di `src/config/credits.ts`.
