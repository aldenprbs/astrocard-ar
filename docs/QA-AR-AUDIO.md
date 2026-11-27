# QA audio, bottom sheet, dan popup detail

Implementasi sudah diubah dan ditinjau secara statis. Semua item di bawah **belum dijalankan** (NOT CHECKED) sampai diverifikasi manual di perangkat.

## Perintah verifikasi

Jalankan dari root project, di terminal Anda sendiri.

```powershell
npm run typecheck
npm run build
npm run preview
```

`npm run build` sudah mencakup typecheck. Kamera hanya jalan lewat HTTPS, jadi uji di HP lewat port forwarding Chrome (`chrome://inspect`) atau preview deployment HTTPS.

## Checklist manual (Aksi, hasil yang diharapkan)

| No | Aksi | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka `/ar`, izinkan kamera, belum ada kartu | Hanya petunjuk di bawah dan tombol mute di kanan atas. Tidak ada suara |
| 2 | Arahkan kamera ke kartu | Model 3D muncul, bottom sheet naik halus, tinggi tidak melewati sekitar 30% layar, area tengah bebas. Tidak ada audio otomatis |
| 3 | Ketuk Putar audio | Audio mulai. Tombol berubah jadi Jeda |
| 4 | Ketuk Jeda lalu Lanjutkan | Berhenti, lalu lanjut. Dengan suara perangkat, lanjut dari awal |
| 5 | Ketuk Ulang | Audio mulai dari awal |
| 6 | Ketuk mute saat audio jalan | File audio tetap berjalan tanpa suara, ikon berubah. Ketuk lagi: suara kembali |
| 7 | Putar audio, lalu tutup kartu dari kamera | Audio berhenti, sheet turun, tombol kembali ke Putar audio |
| 8 | Putar audio kartu A, lalu arahkan cepat ke kartu B | Audio A berhenti, tidak pernah ada dua suara. Sheet berganti ke B dan state kembali ke Putar audio |
| 9 | Ganti kartu bolak-balik cepat 10 kali | Tidak ada suara bertumpuk, tidak ada error di konsol |
| 10 | Hapus sementara `public/audio/<id>.mp3` lalu putar | Suara perangkat dipakai dari naskah. Jika browser tidak punya suara, muncul pesan singkat, bukan diam |
| 11 | Taruh file bukan audio bernama `<id>.mp3` lalu putar | Pesan "File audio gagal dimuat" tampil, tekan putar lagi memakai suara perangkat |
| 12 | Ketuk gambar kartu di sheet atau Detail 3D | Popup terbuka dengan fade dan scale ringan (sekitar 250 ms). Skeleton muncul, lalu model |
| 13 | Di popup: seret satu jari, dua jari, cubit, gulir mouse | Memutar, menggeser, zoom. Zoom berhenti di batas dekat dan jauh, model tidak hilang dari layar |
| 14 | Di popup: ketuk Tampilkan Audio | Audio jalan, state sama dengan sheet. Setelah popup ditutup, state di sheet tetap sinkron |
| 15 | Tab berulang di popup | Fokus berputar di dalam popup saja. Escape menutup dan fokus kembali ke tombol pemicu |
| 16 | Scroll di dalam popup dan di luar viewer | Hanya isi popup yang bergulir, halaman di belakang tidak |
| 17 | Buka dan tutup popup 20 kali | Tidak ada peringatan konteks WebGL di konsol, memori tab tidak naik terus (cek DevTools Memory). Render AR lanjut normal setelah ditutup |
| 18 | Matikan jaringan lalu buka popup kartu yang belum pernah dimuat | Pesan error dan tombol Coba lagi. Setelah jaringan hidup, Coba lagi memuat model |
| 19 | Rotasi layar saat sheet dan saat popup terbuka | Sheet landscape pindah ke kolom kanan, popup tetap utuh, viewer menyesuaikan ukuran |
| 20 | Aktifkan reduced motion di OS | Sheet dan popup muncul tanpa transisi |
| 21 | Pindah tab browser saat audio jalan | Audio berhenti sendiri |
| 22 | Keluar dari `/ar` saat popup terbuka | Popup, audio, dan kamera berhenti. Scroll halaman lain normal |
| 23 | Uji di Chrome Android dan Safari iOS | Semua di atas berlaku. Di iOS pastikan audio baru jalan setelah ketukan tombol |

## Risiko yang perlu dicek di perangkat

- Tracking MindAR tetap berjalan saat popup terbuka karena build `mind-ar` yang dipakai tidak punya API jeda yang terverifikasi. Yang dijeda hanya render Three.js. Ukur beban di HP menengah (poin 17).
- Suara bawaan perangkat bergantung pada suara bahasa Indonesia di HP. Jika tidak ada, pelafalan mengikuti suara default.
- Safari iOS membatasi jumlah konteks WebGL aktif. Popup memakai satu konteks tambahan yang dilepas saat ditutup (poin 17).
