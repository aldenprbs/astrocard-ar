import { defineConfig } from 'vite';
import { mindarThreeCompat } from './vite-plugins/mindar-three-compat.ts';

export default defineConfig({
  plugins: [mindarThreeCompat()],
  optimizeDeps: {
    // Pre-bundling dev memakai rolldown, jadi patch juga harus dipasang di sini.
    rolldownOptions: { plugins: [mindarThreeCompat()] },
  },
  build: {
    target: 'es2022',
    // MindAR membawa TensorFlow.js, jadi chunk AR memang besar. Chunk ini
    // di-load lazy hanya saat halaman kamera dibuka, bukan di landing.
    chunkSizeWarningLimit: 3000,
  },
  server: { host: true },
});
