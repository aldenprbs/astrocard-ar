import { el } from '../utils/dom';
import type { Cleanup } from './router';

/**
 * Judul yang hurufnya menjadi "jendela" ke sebuah gambar (port vanilla dari MaskedHeading, React Bits).
 *
 * Cara kerja: teks asli tetap ada di DOM (transparan) sebagai sumber tata letak dan teks aksesibel.
 * Posisi tiap huruf diukur, lalu digambar ulang sebagai <text> di dalam <clipPath>. Clip-path itu
 * dipakai untuk memotong lapisan gambar, sehingga gambar hanya terlihat di dalam huruf.
 * Tidak ada animasi pembuka: judul langsung tampil. Gerak yang ada hanya parallax dan drift gambar.
 */

export interface MaskedHeadingOptions {
  readonly src: string;
  /** Area yang mendengarkan pointer untuk parallax. Default: elemen judul itu sendiri. */
  readonly pointerArea?: HTMLElement | null;
  /** Seberapa jauh gambar diperbesar melewati judul. Ruang lebih ini dipakai parallax dan drift. */
  readonly fillScale?: number;
  /** Jarak geser gambar mengikuti pointer, dalam px. */
  readonly parallax?: number;
  /** Amplitudo gerak pelan saat diam, dalam px. 0 menahan gambar diam. */
  readonly drift?: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const FONT_WAIT_MS = 2000;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

let instanceCount = 0;

const clamp = (value: number, min: number, max: number): number => (value < min ? min : value > max ? max : value);

function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  return image.decode().then(() => image);
}

/** Menunggu font web siap, tetapi tidak lebih dari FONT_WAIT_MS agar judul tidak tertahan. */
function waitForFonts(): Promise<void> {
  if (!('fonts' in document)) return Promise.resolve();
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, FONT_WAIT_MS));
  return Promise.race([document.fonts.ready.then(() => undefined), timeout]);
}

function svgElement<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, tag);
}

interface Structure {
  readonly wordEls: HTMLElement[];
  readonly baseEls: HTMLElement[];
  readonly glyphs: SVGTextElement[];
  readonly media: HTMLElement;
  readonly nodes: Node[];
}

function buildStructure(words: readonly string[], image: HTMLImageElement): Structure {
  const clipId = `mh-clip-${(instanceCount += 1)}`;
  const wordEls: HTMLElement[] = [];
  const baseEls: HTMLElement[] = [];
  const glyphs: SVGTextElement[] = [];

  const measure = el(
    'span',
    { class: 'mh-measure' },
    words.map((word) => {
      const base = el('i', { class: 'mh-baseline' });
      const box = el('span', { class: 'mh-word' }, [word, base]);
      wordEls.push(box);
      baseEls.push(base);
      return box;
    }),
  );

  const clipPath = svgElement('clipPath');
  clipPath.setAttribute('id', clipId);
  clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');
  words.forEach((word) => {
    for (const char of Array.from(word)) {
      const glyph = svgElement('text');
      glyph.textContent = char;
      clipPath.append(glyph);
      glyphs.push(glyph);
    }
  });
  const defs = svgElement('defs');
  defs.append(clipPath);
  const svg = svgElement('svg');
  svg.setAttribute('class', 'mh-defs');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.append(defs);

  image.className = 'mh-source';
  image.alt = '';
  image.draggable = false;
  const media = el('span', { class: 'mh-media' }, [image]);
  const clip = el('span', { class: 'mh-clip' }, [media]);
  clip.style.clipPath = `url(#${clipId})`;
  const reveal = el('span', { class: 'mh-reveal' }, [clip]);

  return { wordEls, baseEls, glyphs, media, nodes: [measure, svg, reveal] };
}

/**
 * Mengubah `heading` menjadi judul bermask gambar. Melempar error jika gambar gagal dimuat,
 * dan pemanggil harus menampilkan teks biasa dalam kasus itu (judul tidak diubah sebelum gambar siap).
 */
export async function initMaskedHeading(heading: HTMLElement, options: MaskedHeadingOptions): Promise<Cleanup> {
  const { src, fillScale = 1.3, parallax = 26, drift = 18 } = options;
  const original = heading.textContent ?? '';
  const words = original.split(/\s+/).filter(Boolean);
  if (words.length === 0) throw new Error('masked-heading: teks kosong');

  const [image] = await Promise.all([loadImage(src), waitForFonts()]);

  const reduced = !!window.matchMedia?.(REDUCED_MOTION).matches;
  const area = options.pointerArea ?? heading;
  const { wordEls, baseEls, glyphs, media, nodes } = buildStructure(words, image);
  heading.replaceChildren(...nodes);

  const offset = { x: 0, y: 0, tx: 0, ty: 0 };
  let alive = true;
  let raf = 0;
  let syncRaf = 0;
  let last = 0;
  let clock = 0;
  let visible = true;

  const place = (): void => {
    const maxX = Math.max(0, ((fillScale - 1) / 2) * heading.clientWidth);
    const maxY = Math.max(0, ((fillScale - 1) / 2) * heading.clientHeight);
    const x = clamp(offset.x, -maxX, maxX).toFixed(2);
    const y = clamp(offset.y, -maxY, maxY).toFixed(2);
    media.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${fillScale})`;
  };

  /** Mengukur posisi tiap huruf pada teks asli, lalu menempatkan <text> clip-path di titik yang sama. */
  const sync = (): void => {
    const rootRect = heading.getBoundingClientRect();
    const ratio = heading.offsetWidth ? rootRect.width / heading.offsetWidth || 1 : 1;
    const range = document.createRange();
    let index = 0;

    words.forEach((word, w) => {
      const box = wordEls[w];
      const base = baseEls[w];
      const node = box?.firstChild;
      if (!box || !base || !(node instanceof Text)) {
        index += Array.from(word).length;
        return;
      }
      const boxRect = box.getBoundingClientRect();
      const baseline = base.offsetTop;
      let from = 0;
      for (const char of Array.from(node.data)) {
        range.setStart(node, from);
        range.setEnd(node, from + char.length);
        from += char.length;
        const rect = range.getBoundingClientRect();
        const glyph = glyphs[index];
        if (glyph) {
          glyph.setAttribute('x', (box.offsetLeft + (rect.left - boxRect.left) / ratio).toFixed(2));
          glyph.setAttribute('y', String(baseline));
        }
        index += 1;
      }
    });
    place();
  };

  const scheduleSync = (): void => {
    if (syncRaf || !alive) return;
    syncRaf = requestAnimationFrame(() => {
      syncRaf = 0;
      sync();
    });
  };

  sync();

  // Judul asli baru disembunyikan setelah semua siap, jadi tidak ada kedipan kosong.
  heading.classList.remove('is-pending');
  heading.classList.add('is-masked');

  // Gerak gambar (parallax dan drift) tidak dijalankan jika pengguna meminta pengurangan gerak.
  const frame = (now: number): void => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    const ease = 1 - Math.exp(-dt / 0.18);
    offset.x += (offset.tx + Math.sin(clock * 0.21) * drift - offset.x) * ease;
    offset.y += (offset.ty + Math.cos(clock * 0.17) * drift * 0.6 - offset.y) * ease;
    place();
    if (visible && alive) raf = requestAnimationFrame(frame);
  };

  const wake = (): void => {
    if (raf || !alive || reduced) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const rect = area.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
    const ny = ((event.clientY - rect.top) / (rect.height || 1)) * 2 - 1;
    offset.tx = clamp(nx, -1, 1) * -Math.max(0, parallax);
    offset.ty = clamp(ny, -1, 1) * -Math.max(0, parallax);
    wake();
  };

  const onLeave = (): void => {
    offset.tx = 0;
    offset.ty = 0;
    wake();
  };

  const resizeObserver = new ResizeObserver(scheduleSync);
  resizeObserver.observe(heading);
  const intersectionObserver = new IntersectionObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  intersectionObserver.observe(heading);

  if (!reduced) {
    area.addEventListener('pointermove', onMove);
    area.addEventListener('pointerleave', onLeave);
    wake();
  }
  // Jika font datang setelah batas tunggu, ukuran huruf berubah dan posisi dihitung ulang.
  if ('fonts' in document) void document.fonts.ready.then(scheduleSync);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(syncRaf);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    area.removeEventListener('pointermove', onMove);
    area.removeEventListener('pointerleave', onLeave);
    heading.classList.remove('is-masked');
    heading.replaceChildren(original);
  };
}
