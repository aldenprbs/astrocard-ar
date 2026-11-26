import { el } from '../utils/dom';
import type { Cleanup } from './router';

/**
 * Tumpukan kartu yang muncul memantul dan melebar saat di-hover (port vanilla TypeScript dari
 * BounceCards, React Bits). Beda dari versi aslinya:
 * - Kartu berukuran 5:7 mengikuti gambar kartu, bukan persegi, dan ukurannya dibaca dari CSS
 *   (--card-w) sehingga responsif. Semua posisi dihitung dalam satuan lebar kartu.
 * - Tanpa outline putih. Bingkai tipis memakai token border proyek.
 * - Kartu tengah selalu di atas saat diam.
 */

const CARD_RATIO = 1.4;
// Kartu yang bersentuhan di tepi tidak boleh berpindah target hover hanya karena selisih kecil.
const HOVER_HYSTERESIS = 0.03;
const MAX_STEP = 1 / 240;
const SETTLE_THRESHOLD = 0.0001;

export interface BounceCardImage {
  readonly src: string;
  readonly alt?: string;
  readonly width: number;
  readonly height: number;
  readonly priority?: boolean;
}

export interface BounceCardsOptions {
  readonly images: readonly BounceCardImage[];
  /** Jarak antar-kartu, dalam lebar kartu. */
  readonly spread?: number;
  /** Kemiringan awal tiap kartu (derajat), dari kiri ke kanan. */
  readonly rotations?: readonly number[];
  /** Kartu terluar turun sejauh ini (lebar kartu) agar kipas melengkung. */
  readonly arc?: number;
  /** Seberapa jauh kartu lain bergeser saat satu kartu di-hover, dalam lebar kartu. */
  readonly pushDistance?: number;
  readonly hoverScale?: number;
  /** 0 sampai 1: seberapa jauh kartu melewati ukuran akhir saat muncul. */
  readonly bounciness?: number;
  readonly animationDelay?: number;
  readonly animationStagger?: number;
}

export interface BounceCards {
  readonly element: HTMLElement;
  readonly dispose: Cleanup;
}

interface Axis {
  value: number;
  velocity: number;
}

interface Body {
  readonly x: Axis;
  readonly y: Axis;
  readonly rotate: Axis;
  readonly scale: Axis;
  born: number;
}

interface Slot {
  readonly x: number;
  readonly y: number;
  readonly rotate: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const axis = (value: number): Axis => ({ value, velocity: 0 });

/** Satu langkah pegas teredam (Euler semi-implisit). */
function step(a: Axis, target: number, stiffness: number, damping: number, dt: number): void {
  a.velocity += ((target - a.value) * stiffness - a.velocity * damping) * dt;
  a.value += a.velocity * dt;
}

const energy = (a: Axis, target: number, weight = 1): number =>
  (Math.abs(a.velocity) + Math.abs(target - a.value)) * weight;

export function createBounceCards(options: BounceCardsOptions): BounceCards {
  const {
    images,
    spread = 0.58,
    rotations = [-8, 0, 8],
    arc = 0.1,
    pushDistance = 0.26,
    hoverScale = 1.06,
    animationDelay = 0.25,
    animationStagger = 0.08,
  } = options;
  const bounciness = clamp(options.bounciness ?? 0.6, 0, 1);

  const count = images.length;
  const middle = (count - 1) / 2;
  const reach = Math.max(1, middle);
  const slots: Slot[] = images.map((_, i) => {
    const offset = i - middle;
    return { x: offset * spread, y: arc * (offset / reach) ** 2, rotate: rotations[i] ?? 0 };
  });
  // Saat diam, kartu paling tengah berada paling atas.
  const restingLayer = (i: number): number => count - Math.round(Math.abs(i - middle));

  const cardEls = images.map((image, i) => {
    const img = el('img', {
      src: image.src,
      alt: image.alt ?? '',
      width: String(image.width),
      height: String(image.height),
      decoding: 'async',
      draggable: 'false',
      ...(image.priority ? { fetchpriority: 'high' } : {}),
    });
    const card = el('div', { class: 'bounce-card' }, [img]);
    card.style.zIndex = String(restingLayer(i));
    return card;
  });
  const element = el('div', { class: 'bounce-cards' }, cardEls);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bodies: Body[] = slots.map((slot) => ({
    x: axis(slot.x),
    y: axis(slot.y),
    rotate: axis(slot.rotate),
    scale: axis(reduceMotion ? 1 : 0),
    born: 0,
  }));

  const state = { hovered: -1, layer: -2, time: 0 };
  let raf = 0;
  let last = 0;
  let alive = true;
  let cardWidth = 0;

  const measure = (): void => {
    cardWidth = cardEls[0]?.offsetWidth ?? 0;
  };

  const popStiffness = 170;
  const popDamping = 2 * (1 - 0.85 * bounciness) * Math.sqrt(popStiffness);
  const moveStiffness = 210;
  const moveDamping = 2 * (reduceMotion ? 1 : 0.72) * Math.sqrt(moveStiffness);

  const applyLayers = (): void => {
    if (state.layer === state.hovered) return;
    state.layer = state.hovered;
    cardEls.forEach((card, i) => {
      card.style.zIndex = String(i === state.hovered ? count + 1 : restingLayer(i));
      card.toggleAttribute('data-active', i === state.hovered);
    });
  };

  const frame = (now: number): void => {
    raf = 0;
    if (!alive) return;
    if (cardWidth === 0) measure();

    const dt = clamp((now - last) / 1000, MAX_STEP, 1 / 30);
    last = now;
    state.time += dt;
    const substeps = Math.ceil(dt / MAX_STEP);
    const h = dt / substeps;
    let remaining = 0;

    cardEls.forEach((card, i) => {
      const body = bodies[i];
      const slot = slots[i];
      if (!body || !slot) return;

      const appeared = reduceMotion || state.time - body.born >= animationDelay + i * animationStagger;
      let targetX = slot.x;
      let targetY = slot.y;
      let targetRotate = slot.rotate;
      let targetScale = appeared ? 1 : 0;
      if (state.hovered >= 0 && appeared) {
        if (i === state.hovered) {
          targetY = slot.y - 0.03;
          targetRotate = 0;
          targetScale = hoverScale;
        } else {
          targetX = slot.x + Math.sign(i - state.hovered) * pushDistance;
        }
      }

      for (let k = 0; k < substeps; k += 1) {
        step(body.x, targetX, moveStiffness, moveDamping, h);
        step(body.y, targetY, moveStiffness, moveDamping, h);
        step(body.rotate, targetRotate, moveStiffness, moveDamping, h);
        if (reduceMotion) {
          body.scale.value = targetScale;
          body.scale.velocity = 0;
        } else {
          step(body.scale, targetScale, popStiffness, popDamping, h);
        }
      }

      remaining +=
        energy(body.x, targetX) +
        energy(body.y, targetY) +
        energy(body.rotate, targetRotate, 0.01) +
        energy(body.scale, targetScale, 100) +
        (appeared ? 0 : 1);

      const px = (value: number): string => (value * cardWidth).toFixed(2);
      card.style.transform =
        `translate(-50%, -50%) translate3d(${px(body.x.value)}px, ${px(body.y.value)}px, 0) ` +
        `rotate(${body.rotate.value.toFixed(3)}deg) scale(${Math.max(0, body.scale.value).toFixed(4)})`;
    });

    applyLayers();
    if (remaining > SETTLE_THRESHOLD) raf = requestAnimationFrame(frame);
  };

  const wake = (): void => {
    if (raf !== 0 || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  /** Kartu di bawah pointer, atau -1. Kandidat dipilih dari jarak horizontal ke pusat slot. */
  const pick = (event: PointerEvent): number => {
    if (cardWidth === 0) return -1;
    const rect = element.getBoundingClientRect();
    const px = (event.clientX - rect.left - rect.width / 2) / cardWidth;
    const py = (event.clientY - rect.top - rect.height / 2) / cardWidth;

    let best = -1;
    let distance = Infinity;
    slots.forEach((slot, i) => {
      const gap = Math.abs(px - slot.x);
      if (gap < distance) {
        distance = gap;
        best = i;
      }
    });
    const slot = slots[best];
    if (!slot) return -1;
    if (distance > 0.5 || Math.abs(py - slot.y) > CARD_RATIO / 2) return -1;

    // Histeresis: kartu yang sedang aktif dipertahankan sampai pointer jelas pindah.
    const current = slots[state.hovered];
    if (current && state.hovered !== best && Math.abs(px - current.x) - distance < HOVER_HYSTERESIS) {
      return state.hovered;
    }
    return best;
  };

  const setHovered = (next: number): void => {
    if (next === state.hovered) return;
    state.hovered = next;
    wake();
  };

  const onMove = (event: PointerEvent): void => setHovered(pick(event));
  const onLeave = (): void => setHovered(-1);

  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerdown', onMove);
  element.addEventListener('pointerleave', onLeave);
  element.addEventListener('pointercancel', onLeave);

  // Ukuran kartu berubah mengikuti CSS (viewport), jadi posisi piksel dihitung ulang.
  const observer = new ResizeObserver(() => {
    measure();
    wake();
  });
  observer.observe(element);

  wake();

  const dispose: Cleanup = () => {
    alive = false;
    cancelAnimationFrame(raf);
    observer.disconnect();
    element.removeEventListener('pointermove', onMove);
    element.removeEventListener('pointerdown', onMove);
    element.removeEventListener('pointerleave', onLeave);
    element.removeEventListener('pointercancel', onLeave);
  };

  return { element, dispose };
}
