# Desain kartu

- Ukuran 1000 x 1400 px (rasio 5:7). Objek di tengah kartu adalah render satu sisi dari GLB aslinya, semua teks memakai font Inter (sans). Kartu dibuat oleh alat `tools/render-cards.html`, bukan diekspor manual dari SVG.
- Alur membuat ulang kartu: jalankan `npm run dev`, buka `http://localhost:5173/tools/render-cards.html`, atur Putar/Miring/Roll/Zoom tiap model, klik Unduh ZIP, ekstrak ke folder `public/` (menimpa `cards/` dan `cards/thumb/`). Latar, bintang, bracket, dan barcode ada di `tools/card-bg/`. Teks diambil dari `src/data/cards.json` (nama, kategori, dua fakta pertama).
- `docs/cards-src/` adalah sumber lama berilustrasi datar, hanya arsip. Jangan dipakai untuk ekspor.
- Latar gelap dengan medan bintang acak per kartu, objek ilustrasi asimetris, bracket aksen lime di sudut berbeda tiap kartu, dan barcode unik. Ini sengaja: titik fitur yang kaya dan tidak berulang membantu tracking MindAR.
- Urutan target di `targets.mind`: 0 sun, 1 mercury, 2 venus, 3 earth, 4 moon, 5 mars, 6 jupiter, 7 saturn, 8 uranus, 9 neptune, 10 pluto, 11 rocket, 12 iss.
- Setelah mengubah desain: ekspor ulang PNG ke `public/cards/`, lalu kompilasi ulang semua gambar (urutan di atas) lewat compiler web MindAR dan timpa `public/targets/targets.mind`.
- Cetak dengan kertas doff (bukan glossy) agar tidak ada pantulan.
