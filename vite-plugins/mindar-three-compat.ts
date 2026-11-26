/**
 * mind-ar 1.2.5 (dist/mindar-image-three.prod.js) masih mengimpor
 * `sRGBEncoding` dari "three". Export itu dihapus sejak three r162,
 * sedangkan proyek ini memakai three 0.187 (dengan SRGBColorSpace).
 *
 * Satu-satunya pemakaian di bundle mind-ar adalah
 * `renderer.outputEncoding = sRGBEncoding`, yang diabaikan three modern
 * (output default sudah sRGB). Jadi aman mengganti import itu dengan
 * konstanta lama (3001) tanpa mengubah perilaku render.
 *
 * Plugin ini dipasang di dua tempat (lihat vite.config.ts):
 * - `plugins`: untuk `vite build`.
 * - `optimizeDeps.rolldownOptions.plugins`: untuk pre-bundling saat `vite dev`,
 *   tempat error aslinya muncul.
 *
 * Jika mind-ar suatu saat dirilis ulang tanpa sRGBEncoding, plugin ini
 * otomatis tidak melakukan apa-apa dan boleh dihapus.
 */

const LEGACY_SRGB_ENCODING = 3001;
const THREE_NAMED_IMPORT = /import\s*\{([^}]*)\}\s*from\s*["']three["']\s*;?/g;
const SRGB_SPECIFIER = /^sRGBEncoding(?:\s+as\s+([\w$]+))?$/;

function patchThreeImport(code: string): string {
  return code.replace(THREE_NAMED_IMPORT, (statement, specList: string) => {
    const kept: string[] = [];
    const constants: string[] = [];

    for (const raw of specList.split(',')) {
      const spec = raw.trim();
      if (!spec) continue;
      const match = SRGB_SPECIFIER.exec(spec);
      if (match) {
        constants.push(`const ${match[1] ?? 'sRGBEncoding'}=${LEGACY_SRGB_ENCODING};`);
      } else {
        kept.push(spec);
      }
    }

    if (constants.length === 0) return statement;
    const rest = kept.length > 0 ? `import{${kept.join(',')}}from"three";` : '';
    return rest + constants.join('');
  });
}

export function mindarThreeCompat() {
  return {
    name: 'mindar-three-compat',
    transform(code: string, id: string) {
      const file = id.split('?')[0]?.replace(/\\/g, '/') ?? '';
      if (!file.includes('/node_modules/mind-ar/dist/')) return null;
      if (!code.includes('sRGBEncoding')) return null;

      const patched = patchThreeImport(code);
      return patched === code ? null : { code: patched, map: null };
    },
  };
}
