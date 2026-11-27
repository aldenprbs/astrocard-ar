export const TIPS = [
  { label: 'Jarak', text: '15 sampai 30 cm dari kartu.' },
  { label: 'Cahaya', text: 'Ruangan terang, hindari pantulan di permukaan kartu.' },
  { label: 'Posisi', text: 'Kartu rata di meja, seluruh gambar masuk layar.' },
  { label: 'Stabil', text: 'Pegang HP dengan dua tangan, gerakkan pelan.' },
] as const;

/** Bagian landing yang bisa dituju dari navigasi. `id` harus sama dengan id section di landing.ts. */
export const NAV_ITEMS = [
  { id: 'cara-kerja', label: 'Cara kerja' },
  { id: 'koleksi', label: 'Koleksi' },
  { id: 'tips', label: 'Tips scan' },
  { id: 'faq', label: 'FAQ' },
] as const;

export const STEPS = [
  { title: 'Buka link', text: 'Scan QR atau buka alamat situs di Chrome atau Safari.' },
  { title: 'Izinkan kamera', text: 'Browser akan meminta izin kamera. Izinkan agar kartu bisa dikenali.' },
  { title: 'Arahkan ke kartu', text: 'Model 3D muncul di atas kartu dan berputar. Ketuk Putar audio untuk mendengar penjelasan, atau Detail 3D untuk membaca lengkap dan memutar modelnya.' },
] as const;

export const FAQ = [
  {
    question: 'Kapan kamera menyala?',
    answer: 'Kamera hanya aktif di halaman AR dan langsung mati saat kamu keluar dari halaman itu.',
  },
  {
    question: 'Dari mana saya mendapat kartunya?',
    answer: 'Semua kartu bisa diunduh sebagai gambar dari halaman koleksi, lalu dicetak. Kertas doff paling aman karena tidak memantulkan cahaya.',
  },
  {
    question: 'Browser apa yang didukung?',
    answer: 'Chrome atau Safari di HP. Kamera browser hanya berfungsi lewat koneksi HTTPS, jadi buka alamat situs yang resmi.',
  },
  {
    question: 'Model 3D tidak muncul, apa yang harus dicek?',
    answer: 'Cek tips scan di atas, lalu muat ulang halaman AR. Jika kamera ditolak, izinkan akses kamera lewat pengaturan situs di browser.',
  },
] as const;

export const AUDIO_COPY = {
  unavailable: 'Audio belum tersedia untuk kartu ini.',
  fileFailedUseSpeech: 'File audio gagal dimuat. Tekan putar untuk memakai suara perangkat.',
  fileFailed: 'Audio gagal dimuat. Periksa koneksi, lalu coba lagi.',
  speechFailed: 'Suara perangkat gagal diputar. Coba lagi.',
  blocked: 'Browser menahan audio. Tekan tombol putar sekali lagi.',
} as const;
