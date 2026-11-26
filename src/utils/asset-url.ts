export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
}

/**
 * Versi kecil (WebP 640x896) dari gambar kartu untuk landing dan galeri.
 * File ada di public/cards/thumb/<id>.webp dan harus dibuat ulang saat gambar kartu berubah.
 */
export function thumbUrl(cardId: string): string {
  return assetUrl(`cards/thumb/${cardId}.webp`);
}
