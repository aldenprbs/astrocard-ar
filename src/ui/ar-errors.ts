export interface ErrorCopy {
  readonly title: string;
  readonly hint: string;
}

export function describeUnsupported(): ErrorCopy | null {
  if (!window.isSecureContext) {
    return {
      title: 'Kamera membutuhkan koneksi aman',
      hint: 'Buka aplikasi lewat alamat yang diawali https://.',
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      title: 'Browser belum mendukung kamera',
      hint: 'Coba Chrome di Android atau Safari di iOS dengan versi terbaru.',
    };
  }
  return null;
}

export function describeStartError(error: unknown): ErrorCopy {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError') {
    return {
      title: 'Izin kamera ditolak',
      hint: 'Izinkan akses kamera pada pengaturan browser, lalu coba lagi.',
    };
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return {
      title: 'Kamera tidak ditemukan',
      hint: 'Pastikan perangkat memiliki kamera belakang yang tidak dipakai aplikasi lain.',
    };
  }
  return {
    title: 'AR belum bisa dimulai',
    hint: 'Periksa koneksi internet, lalu coba lagi.',
  };
}
