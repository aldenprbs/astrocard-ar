# QA landing page

Status verifikasi terhadap General Website Quality Standard. Implementasi sudah diubah dan ditinjau secara statis. Semua item di bawah **belum dijalankan** di browser atau perangkat nyata (NOT CHECKED) sampai diverifikasi manual.

## Perbaikan bug

| Bug | Penyebab | Perbaikan | Status |
|---|---|---|---|
| Klik logo tidak melakukan apa-apa | Tautan `#/` ke hash yang sama tidak memicu `hashchange` | `goHome()` di `router.ts`: dari landing render ulang dan kembali ke atas, dari halaman lain pindah ke landing | NOT CHECKED |
| Halaman baru terbuka dari bawah | Posisi scroll halaman sebelumnya terbawa karena router hanya mengganti isi `#app` | Router mereset scroll ke atas setiap render, `scrollRestoration` manual, tautan `#/#id` menggulir ke section | NOT CHECKED |
| Section tertutup header | Offset ganda atau tidak ada | `scroll-padding-top` tunggal di `html` | NOT CHECKED |
| Navigasi hilang di HP | Menu disembunyikan di bawah 720 px tanpa pengganti | Menu disclosure di bawah 860 px | NOT CHECKED |

## Checklist manual (Aksi, hasil yang diharapkan)

1. Scroll landing ke FAQ, klik logo: halaman kembali ke atas dan animasi hero main ulang.
2. Scroll landing ke bawah, klik "Lihat dan unduh semua kartu": halaman koleksi mulai dari atas.
3. Dari halaman koleksi, klik "Cara kerja" di header: pindah ke landing dan berhenti di section Cara kerja.
4. Klik tiap tautan header di landing: menggulir halus, judul section tidak tertutup header, tautan aktif bertanda aria-current.
5. HP lebar 360 px: tombol menu terbuka dan tertutup, Escape menutup, klik di luar menutup, tidak ada scroll horizontal.
6. Keyboard saja: Tab melewati "Lewati ke konten", pemilih kartu bisa digeser dengan panah, Home, End, FAQ terbuka dengan Enter atau Spasi.
7. OS dengan reduced motion aktif: tidak ada animasi GSAP, semua konten tetap terlihat.
8. Matikan JavaScript hanya untuk bagian GSAP (blokir `motion` chunk): konten tetap tampil utuh.
9. Lighthouse mobile pada landing: catat LCP (gambar kartu tengah di hero), CLS, INP.
10. Kontras: gunakan WebAIM Contrast Checker untuk `--color-muted` (#8a8f99) pada `--color-surface-elevated`, target 4.5:1.

## Tumpukan kartu hero (belum diverifikasi)

Implementasi di `src/ui/bounce-cards.ts` (port vanilla TypeScript dari BounceCards, React Bits), dipakai di `landing.ts`. Kartu 5:7 tanpa outline putih, ukuran dari `--card-w`. Semua status: NOT CHECKED.

1. Muat landing: tiga kartu (Mars, Saturnus, Jupiter) muncul bergantian dengan efek memantul, kartu tengah di atas.
2. Hover satu kartu: kartu itu lurus, sedikit membesar, naik ke depan, dua kartu lain bergeser menjauh. Gerakkan pointer di tepi dua kartu yang bertumpuk: tidak berkedip bolak-balik.
3. Keluarkan pointer dari area kartu: semua kembali ke posisi awal.
4. HP (sentuh): ketuk kartu melebarkan tumpukan, scroll vertikal lewat area kartu tetap jalan.
5. Lebar 360 px dan 1440 px: kartu terluar tidak terpotong dan tidak ada scroll horizontal. Ubah ukuran jendela saat tumpukan melebar: posisi menyesuaikan.
6. Reduced motion aktif: kartu langsung tampil tanpa efek memantul, hover tetap bergeser tanpa overshoot.
7. Scroll ke bawah dari hero: tumpukan bergeser pelan ke atas (parallax), cincin orbit tetap berputar.
8. Tab di DevTools Performance: setelah animasi selesai tidak ada frame yang berjalan terus.

## Latar bintang hero (belum diverifikasi)

Implementasi di `src/ui/galaxy.ts` (port vanilla TypeScript dari Galaxy, React Bits), dipasang di `landing.ts`. Menggantikan cincin orbit yang sebelumnya menabrak tombol dan teks. Semua status: NOT CHECKED.

1. Muat landing: bintang menembus keluar dari kecepatan warp sekitar 2 detik, lalu melaju pelan. Tidak ada garis atau titik yang melintasi judul, paragraf, atau tombol.
2. Judul, paragraf, dan dua tombol tetap terbaca jelas di atas bintang (cek kontras di layar terang dan gelap).
3. Gerakkan mouse di hero: bintang di sekitar kursor menyingkir halus. Klik di area kosong hero: bintang melesat sebentar (warp) lalu tenang.
4. Klik tombol "Mulai scan AR": tetap berpindah ke halaman AR dengan normal.
5. Scroll melewati hero: dasar hero memudar menyatu dengan section berikutnya, tanpa garis potong keras.
6. Pindah tab atau scroll jauh dari hero: animasi berhenti (cek DevTools Performance, tidak ada frame berjalan).
7. Reduced motion aktif: bintang tampil statis, tanpa intro, tanpa respons kursor.
8. Blokir WebGL (`chrome://flags` atau DevTools): hero memakai titik bintang statis lama, tidak kosong dan tidak ada error di console.
9. HP lebar 360 px: tidak ada scroll horizontal, animasi tetap lancar. Catat frame rate di HP kelas menengah.
10. Pindah ke halaman lain lalu kembali ke landing beberapa kali: tidak ada peringatan WebGL context di console.

## Judul hero bermask gambar (belum diverifikasi)

Implementasi di `src/ui/masked-heading.ts` (port vanilla TypeScript dari MaskedHeading, React Bits), gambar `public/hero/heading-nebula.webp`. Semua status: NOT CHECKED.

1. Muat landing: judul langsung tampil rapi (tanpa animasi pembuka) dengan isi gambar nebula di dalam huruf, tidak menimpa paragraf di bawahnya, tidak ada kedipan teks putih lebih dulu.
2. Gerakkan mouse di area hero: gambar di dalam huruf bergeser pelan berlawanan arah pointer. Diam: gambar bergerak sangat pelan.
3. Ubah lebar jendela dan zoom 200 persen: huruf tetap pas dengan teks, tidak ada huruf bergeser, ekor huruf p dan y tidak terpotong.
4. Blokir `hero/heading-nebula.webp` di DevTools lalu muat ulang: judul putih biasa muncul (paling lambat sekitar 3 detik), tidak kosong.
5. Reduced motion aktif: gambar di dalam huruf diam, tanpa parallax dan drift.
6. Windows High Contrast (forced colors): judul terbaca sebagai teks sistem.
7. Pembaca layar atau seleksi teks: judul tetap terbaca dan bisa diseleksi sebagai teks biasa.
8. Pindah ke halaman lain dan kembali ke landing: judul bermask tampil lagi, tidak ada error di konsol.
9. Lighthouse mobile: bandingkan LCP dan CLS sebelum dan sesudah perubahan ini.

## Rail koleksi kartu (belum diverifikasi)

Implementasi di `src/ui/card-rail.ts` dan `src/styles/rail.css` (port vanilla dari Momentum Rail, KokonutUI, MIT) menggantikan pemilih kartu lama. Semua status: NOT CHECKED.

1. Desktop: seret rail dengan mouse lalu lepas: rail meluncur sesuai kecepatan dan menetap tepat di tengah sebuah kartu, tidak berhenti di antara dua kartu.
2. Tarik melewati kartu pertama atau terakhir: rail meregang pelan lalu kembali.
3. Klik kartu yang tidak di tengah: kartu itu bergeser ke tengah. Seretan yang berakhir di atas kartu tidak dianggap klik.
4. Klik tombol panah kiri dan kanan: pindah satu kartu, tombol meredup di ujung. Panah keyboard, Home, dan End bekerja saat rail fokus.
5. HP: geser dengan jari, kartu selalu menetap di tengah, halaman tidak ikut tergeser horizontal.
6. Panel di bawah rail dan penghitung 01 / 13 selalu mengikuti kartu yang di tengah.
7. Reduced motion aktif: tidak ada efek miring, pindah kartu langsung tanpa pegas.
8. Browser tanpa scroll-driven animation (mis. Firefox lama): kartu tampil datar dan tetap bisa dipakai.
9. Layar 360 px: tidak ada scroll horizontal pada halaman, kartu tidak terpotong aneh.

## Pemetaan ke standar (ringkas)

- HERO-01 sampai 10: satu headline, satu kalimat pendukung, satu CTA utama, satu CTA sekunder yang lebih lemah, visual kartu nyata, angka yang benar (13 kartu, 13 model 3D).
- STRUCT-09, 13 sampai 15: satu section satu pertanyaan, pemilik pesan: tanpa instal tersirat di hero, langkah di Cara kerja, kamera di FAQ, jarak scan di Tips.
- CTA-05, 11, 13: CTA utama "Mulai scan AR" di hero dan penutup dengan label sama, header memakai "Mulai scan".
- TYPE-05: body 16 px. CONTRAST-01: `--color-muted` dinaikkan dari 4.0:1 ke 6.1:1 (pada bg).
- IMG-05, 07, 09: semua gambar kartu punya width dan height, versi WebP kecil, gambar hero tengah tidak lazy dan `fetchpriority=high`.
- NAV-03, 07: aria-current mengikuti section, menu seluler dengan aria-expanded.
- A11Y-13: tautan lewati ke konten. A11Y-11: reduced motion dihormati di CSS dan GSAP.

## Belum tercakup (butuh keputusan atau konten)

- Analytics dan persetujuan cookie (MEASURE-01 sampai 03): belum ada, perlu keputusan pemilik.
- Halaman kebijakan privasi (TECH-11): belum ada.
- Canonical, sitemap, robots, gambar Open Graph (SEO-03, 04, 08): butuh domain produksi.
- 404 khusus (TECH-04): router saat ini mengarahkan hash tidak dikenal ke landing.
