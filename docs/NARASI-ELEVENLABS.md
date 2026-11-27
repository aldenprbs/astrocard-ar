# Naskah narasi untuk ElevenLabs

Sumber kebenaran naskah adalah field `narration` di `src/data/cards.json`. Dokumen ini salinan untuk memudahkan copy-paste ke ElevenLabs. Jika naskah diubah, ubah di `cards.json` lebih dulu, lalu samakan dokumen ini.

## Cara pakai

1. Buka ElevenLabs, pilih Text to Speech.
2. Pilih model multibahasa dan suara yang mendukung bahasa Indonesia. Dengarkan satu kartu dulu sebelum generate semuanya, terutama pelafalan nama (Olympus Mons, New Horizons, Kuiper, ISS).
3. Pakai suara dan pengaturan yang sama untuk ke-13 kartu supaya konsisten.
4. Tempel naskah satu kartu per generate, unduh sebagai MP3.
5. Simpan dengan nama `<id>.mp3` di `public/audio/` (contoh `public/audio/sun.mp3`). Nama harus sama dengan field `audio` di `cards.json`.
6. Target ukuran di bawah 500 KB per file. Naskah sekitar 50 sampai 70 kata menghasilkan durasi kira-kira 20 sampai 30 detik.

Angka dan satuan sengaja ditulis dengan huruf agar pelafalannya benar. Tanpa file audio, aplikasi memakai suara bawaan perangkat dari naskah yang sama.

## Daftar naskah

| No | File | Kartu |
|---|---|---|
| 1 | `sun.mp3` | Matahari |
| 2 | `mercury.mp3` | Merkurius |
| 3 | `venus.mp3` | Venus |
| 4 | `earth.mp3` | Bumi |
| 5 | `moon.mp3` | Bulan |
| 6 | `mars.mp3` | Mars |
| 7 | `jupiter.mp3` | Jupiter |
| 8 | `saturn.mp3` | Saturnus |
| 9 | `uranus.mp3` | Uranus |
| 10 | `neptune.mp3` | Neptunus |
| 11 | `pluto.mp3` | Pluto |
| 12 | `rocket.mp3` | Roket Peluncur |
| 13 | `iss.mp3` | ISS |

### 1. Matahari (`sun.mp3`, 57 kata)

Ini Matahari, bintang yang menjadi pusat Tata Surya. Gravitasinya yang sangat besar menahan semua planet agar tetap mengorbit. Cahayanya adalah sumber energi utama bagi kehidupan di Bumi. Di bagian dalamnya, hidrogen terus bergabung menjadi helium dan melepaskan energi yang luar biasa besar. Tahukah kamu? Cahaya Matahari butuh sekitar delapan menit dua puluh detik untuk sampai ke Bumi.

### 2. Merkurius (`mercury.mp3`, 60 kata)

Ini Merkurius, planet terkecil dan paling dekat dengan Matahari. Karena hampir tidak punya atmosfer, panas siang hari tidak tertahan dan langsung hilang saat malam. Akibatnya, suhunya sangat ekstrem, dari sekitar minus seratus delapan puluh derajat Celsius sampai empat ratus tiga puluh derajat Celsius. Permukaannya penuh kawah, mirip Bulan. Tahukah kamu? Satu hari di Merkurius berlangsung lebih lama daripada satu tahunnya.

### 3. Venus (`venus.mp3`, 56 kata)

Ini Venus, planet yang ukurannya hampir sama dengan Bumi. Namun kondisinya sangat berbeda. Atmosfernya tebal dan kaya karbon dioksida, sehingga menahan panas dengan kuat. Karena itu Venus adalah planet terpanas di Tata Surya, dengan suhu rata-rata sekitar empat ratus enam puluh lima derajat Celsius. Tahukah kamu? Satu hari di Venus berlangsung lebih lama daripada satu tahunnya.

### 4. Bumi (`earth.mp3`, 72 kata)

Ini Bumi, satu-satunya tempat yang sejauh ini diketahui mendukung kehidupan. Sekitar tujuh puluh satu persen permukaannya tertutup air. Atmosfernya yang kaya nitrogen dan oksigen melindungi makhluk hidup dan menjaga suhu tetap stabil. Sumbu Bumi miring dua puluh tiga setengah derajat, dan kemiringan inilah yang menghasilkan pergantian musim. Tahukah kamu? Di khatulistiwa, permukaan Bumi bergerak sekitar seribu enam ratus tujuh puluh kilometer per jam, tetapi kita tidak merasakannya karena semuanya ikut bergerak bersama.

### 5. Bulan (`moon.mp3`, 51 kata)

Ini Bulan, satu-satunya satelit alami Bumi. Gravitasinya menarik air laut dan menyebabkan pasang surut. Bulan selalu menampakkan sisi yang sama ke Bumi, karena waktu berputarnya sama dengan waktu mengorbitnya. Permukaannya berupa kawah dan dataran gelap bekas lava purba. Tahukah kamu? Bulan menjauh dari Bumi sekitar tiga koma delapan sentimeter setiap tahun.

### 6. Mars (`mars.mp3`, 59 kata)

Ini Mars, yang dijuluki planet merah. Warna merahnya berasal dari besi oksida, atau karat, di permukaannya. Atmosfernya tipis dan dingin, dengan suhu rata-rata sekitar minus enam puluh lima derajat Celsius. Jejak aliran air di masa lalu membuat Mars menjadi target utama penjelajahan robot. Tahukah kamu? Gunung berapi tertingginya, Olympus Mons, sekitar dua setengah kali lebih tinggi daripada Gunung Everest.

### 7. Jupiter (`jupiter.mp3`, 53 kata)

Ini Jupiter, planet terbesar di Tata Surya. Planet gas raksasa ini hampir seluruhnya terdiri dari hidrogen dan helium, dan tidak punya permukaan padat. Bintik Merah Raksasa di permukaannya adalah badai yang sudah teramati selama ratusan tahun, dan lebarnya melebihi Bumi. Tahukah kamu? Massa Jupiter sekitar dua setengah kali massa semua planet lain digabungkan.

### 8. Saturnus (`saturn.mp3`, 57 kata)

Ini Saturnus, planet yang terkenal dengan cincinnya yang megah. Cincin itu tersusun dari bongkahan es dan batuan, dari butiran kecil sampai sebesar rumah. Saturnus adalah planet gas raksasa dengan atmosfer hidrogen dan helium, dan sangat ringan untuk ukurannya. Tahukah kamu? Kepadatan rata-ratanya lebih kecil daripada air. Jika ada bak mandi yang cukup besar, planet ini akan mengapung.

### 9. Uranus (`uranus.mp3`, 60 kata)

Ini Uranus, planet raksasa es yang berputar dengan sumbu miring sekitar sembilan puluh delapan derajat. Karena itu, Uranus tampak seperti menggelinding di orbitnya. Warna biru kehijauannya berasal dari gas metana di atmosfer. Uranus juga punya cincin yang tipis dan gelap. Tahukah kamu? Tiap kutubnya mengalami siang terus-menerus selama sekitar empat puluh dua tahun, lalu malam terus-menerus selama waktu yang sama.

### 10. Neptunus (`neptune.mp3`, 58 kata)

Ini Neptunus, planet yang paling jauh dari Matahari. Warna birunya berasal dari metana di atmosfernya. Meski sangat jauh dari sumber panas, Neptunus punya angin tercepat di Tata Surya, yang bisa mencapai sekitar dua ribu seratus kilometer per jam. Tahukah kamu? Neptunus ditemukan pada tahun seribu delapan ratus empat puluh enam lewat perhitungan matematika, sebelum benar-benar terlihat lewat teleskop.

### 11. Pluto (`pluto.mp3`, 61 kata)

Ini Pluto, planet kerdil yang berada di Sabuk Kuiper, wilayah benda-benda es di tepi Tata Surya. Sejak tahun dua ribu enam, Pluto tidak lagi digolongkan sebagai planet. Suhu permukaannya sekitar minus dua ratus tiga puluh derajat Celsius. Wahana New Horizons memotret hamparan nitrogen beku berbentuk hati di sana. Tahukah kamu? Wahana itu butuh hampir sepuluh tahun perjalanan untuk sampai ke Pluto.

### 12. Roket Peluncur (`rocket.mp3`, 66 kata)

Ini roket peluncur. Roket bergerak dengan menyemburkan gas panas ke belakang. Menurut hukum ketiga Newton, semburan itu menghasilkan dorongan ke arah sebaliknya. Roket membawa bahan bakar dan pengoksidasinya sendiri, jadi tetap bisa bekerja di ruang hampa. Tahukah kamu? Agar bisa mengorbit Bumi, roket harus melaju sekitar tujuh koma delapan kilometer per detik, dan sekitar sebelas koma dua kilometer per detik agar benar-benar lepas dari gravitasi Bumi.

### 13. ISS (`iss.mp3`, 67 kata)

Ini Stasiun Luar Angkasa Internasional, atau ISS. Stasiun ini adalah laboratorium yang mengorbit Bumi dan dihuni astronot dari berbagai negara. Pembangunannya melibatkan badan antariksa Amerika Serikat, Rusia, Eropa, Jepang, dan Kanada. Di sana para astronot meneliti pengaruh gravitasi yang sangat kecil pada tubuh manusia, bahan, dan tanaman. Tahukah kamu? ISS mengelilingi Bumi sekitar enam belas kali sehari, jadi astronot melihat sekitar enam belas matahari terbit setiap hari.
