export const APP_NAME = 'AstroCard AR';
export const APP_TAGLINE = 'Eksplorasi Tata Surya dan Wahana Antariksa dalam genggamanmu.';

export const ROUTES = {
  landing: '/',
  gallery: '/koleksi',
  ar: '/ar',
  credits: '/kredit',
} as const;

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES];

export const TARGETS_PATH = 'targets/targets.mind';

export const AR_CONFIG = {
  maxTrack: 2,
  // Nilai bawaan MindAR. Disetel eksplisit agar mudah dituning saat uji
  // lapangan: filterMinCF lebih kecil = lebih stabil, filterBeta lebih besar
  // = lebih responsif.
  filterMinCF: 0.001,
  filterBeta: 1000,
  warmupTolerance: 5,
  missTolerance: 5,
  maxPixelRatio: 2,
  spinRadPerSec: 0.6,
  assetTimeoutMs: 30_000,
} as const;

export const SCENE_UNITS = {
  // Satuan MindAR: lebar kartu = 1.
  sphereRadius: 0.3,
  modelMaxSize: 0.7,
  liftAboveCard: 0.4,
} as const;

export const AUDIO_CONFIG = {
  probeTimeoutMs: 4_000,
  // Perangkat tanpa mesin suara yang jalan membuat tombol macet di "Memuat".
  // Batas ini mengubahnya menjadi pesan error.
  speechStartTimeoutMs: 4_000,
  speechLang: 'id-ID',
  speechRate: 1,
} as const;

// Dipakai juga sebagai --modal-ms di CSS agar animasi dan penundaan sembunyi tidak berselisih.
export const MODAL_CONFIG = {
  animMs: 250,
} as const;

export const VIEWER_CONFIG = {
  fovDeg: 40,
  maxPixelRatio: 2,
  fitMargin: 1.25,
  minZoomFactor: 0.5,
  maxZoomFactor: 2.5,
  dampingFactor: 0.08,
} as const;
