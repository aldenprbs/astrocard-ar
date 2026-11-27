import type { Card } from '../types/card';
import { assetUrl, thumbUrl } from '../utils/asset-url';
import { el } from '../utils/dom';
import { indexLabel } from './card-view';
import type { Cleanup } from './router';

/**
 * Rail kartu dengan momentum (port vanilla dari Momentum Rail, KokonutUI, lisensi MIT).
 *
 * - Mouse: seret dan lepas, kecepatan lepas menentukan kartu tujuan, pegas menarik ke tengah,
 *   ujung rail memantul pelan (rubber band).
 * - Sentuhan: scroll native dengan scroll-snap. Papan ketik: panah kiri/kanan, Home, End.
 * - Kedalaman kartu (miring dan mengecil di tepi) dijalankan CSS scroll-driven animation,
 *   lihat src/styles/rail.css. Tanpa dukungan browser, kartu tampil datar.
 */

const STIFFNESS = 170;
const DAMPING = 26; // sekitar 2 x akar(170): teredam kritis, tidak memantul di kartu tujuan
const DECELERATION = 0.997; // laju perlambatan UIScrollView per ms
const DRAG_THRESHOLD = 4;
const FACTS_SHOWN = 3;

type Mode = 'idle' | 'pressing' | 'dragging' | 'spring';

interface RailState {
  mode: Mode;
  pointerId: number;
  startX: number;
  startPos: number;
  pos: number;
  vel: number;
  target: number;
  samples: Array<{ t: number; x: number }>;
  raf: number;
  last: number;
  suppressClick: boolean;
  /** Tekan terjadi saat rail masih bergerak, jadi saat dilepas harus menetap di kartu terdekat. */
  caught: boolean;
}

export interface CardRail {
  readonly element: HTMLElement;
  readonly dispose: Cleanup;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const rubber = (overshoot: number, size: number): number =>
  Math.sign(overshoot) * (1 - 1 / ((Math.abs(overshoot) * 0.55) / size + 1)) * size;

function chevron(direction: 'left' | 'right'): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', direction === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6');
  svg.append(path);
  return svg;
}

export type OpenCard = (card: Card, source: HTMLElement) => void;

export function createCardRail(cards: readonly Card[], onOpen?: OpenCard): CardRail {
  const lastIndex = Math.max(0, cards.length - 1);
  let active = -1;

  /* ---------- DOM ---------- */

  const buttons = cards.map((card, i) => {
    const image = el('img', {
      class: 'rail-img',
      src: thumbUrl(card.id),
      alt: '',
      width: '640',
      height: '896',
      loading: i < 3 ? 'eager' : 'lazy',
      decoding: 'async',
      draggable: 'false',
    });
    // Jika versi kecil belum dibuat untuk sebuah kartu, pakai gambar penuh.
    image.addEventListener('error', () => {
      const full = assetUrl(card.image);
      if (image.getAttribute('src') !== full) image.src = full;
    });
    return el('button', { class: 'rail-card-btn', type: 'button', tabindex: '-1', 'data-rail-link': '' }, [
      image,
      el('span', { class: 'rail-card-index mono-label', 'aria-hidden': 'true' }, [indexLabel(card)]),
      el('span', { class: 'rail-card-name' }, [card.name]),
    ]);
  });

  const track = el(
    'ul',
    { class: 'rail-track' },
    buttons.map((button) => el('li', { class: 'rail-card' }, [el('div', { class: 'rail-tilt' }, [button])])),
  );

  const scroller = el(
    'div',
    {
      class: 'rail-scroller',
      role: 'group',
      'aria-roledescription': 'carousel',
      'aria-label': 'Daftar kartu. Gunakan tombol panah untuk berpindah.',
      tabindex: '0',
    },
    [track],
  );

  const counter = el('p', { class: 'rail-count mono-label', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const prev = el('button', { class: 'rail-arrow', type: 'button', 'aria-label': 'Kartu sebelumnya' }, [chevron('left')]);
  const next = el('button', { class: 'rail-arrow', type: 'button', 'aria-label': 'Kartu berikutnya' }, [chevron('right')]);
  const bar = el('div', { class: 'container rail-bar' }, [counter, el('div', { class: 'rail-arrows' }, [prev, next])]);

  const category = el('p', { class: 'mono-label' });
  const name = el('h3', { class: 'rail-name' });
  const specs = el('dl', { class: 'spec-list' });
  const more = el('button', { class: 'btn btn-ghost', type: 'button', 'aria-haspopup': 'dialog' }, ['Baca penjelasan lengkap']);
  const panel = el('div', { class: 'rail-panel' }, [category, name, specs, el('div', { class: 'actions' }, [more])]);
  const panelWrap = el('div', { class: 'container' }, [panel]);

  const element = el('div', { class: 'rail', 'data-reveal': '' }, [bar, scroller, panelWrap]);

  /* ---------- Kartu aktif ---------- */

  const setActive = (index: number): void => {
    const card = cards[index];
    if (!card || index === active) return;
    active = index;
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    prev.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === lastIndex));
    category.textContent = card.category;
    name.textContent = card.name;
    specs.replaceChildren(
      ...card.facts
        .slice(0, FACTS_SHOWN)
        .map((fact, i) => {
          const row = el('div', { class: 'spec-row' }, [el('dt', {}, [fact.label]), el('dd', {}, [fact.value])]);
          row.style.setProperty('--i', String(i));
          return row;
        }),
    );
    panel.classList.remove('is-switching');
    void panel.offsetWidth; // memulai ulang animasi CSS
    panel.classList.add('is-switching');
  };
  setActive(0);

  /* ---------- Momentum ---------- */

  const s: RailState = {
    mode: 'idle',
    pointerId: -1,
    startX: 0,
    startPos: 0,
    pos: 0,
    vel: 0,
    target: 0,
    samples: [],
    raf: 0,
    last: 0,
    suppressClick: false,
    caught: false,
  };

  const maxScroll = (): number => scroller.scrollWidth - scroller.clientWidth;

  const snapPoints = (): number[] => {
    const max = maxScroll();
    return Array.from(track.children, (child) => {
      const card = child as HTMLElement;
      const center = track.offsetLeft + card.offsetLeft + card.offsetWidth / 2;
      return clamp(center - scroller.clientWidth / 2, 0, max);
    });
  };

  const nearestIndex = (points: readonly number[], pos: number): number => {
    let best = 0;
    points.forEach((point, i) => {
      if (Math.abs(point - pos) < Math.abs((points[best] ?? 0) - pos)) best = i;
    });
    return best;
  };

  /** Posisi virtual: bagian di dalam rentang menggulir native, sisanya menjadi translate redam di track. */
  const apply = (pos: number): void => {
    const inRange = clamp(pos, 0, maxScroll());
    scroller.scrollLeft = inRange;
    const over = pos - inRange;
    track.style.transform =
      Math.abs(over) > 0.1 ? `translate3d(${(-rubber(over, scroller.clientWidth)).toFixed(2)}px,0,0)` : '';
  };

  // Scroll snap native dimatikan selama JS memegang posisi.
  const setFree = (free: boolean): void => {
    scroller.dataset['free'] = String(free);
  };

  const step = (now: number): void => {
    const dt = Math.min((now - s.last) / 1000, 1 / 30);
    s.last = now;
    // Substep Euler semi-implisit menjaga pegas stabil di frame rate berapa pun.
    const h = dt / 4;
    for (let i = 0; i < 4; i += 1) {
      s.vel += (-STIFFNESS * (s.pos - s.target) - DAMPING * s.vel) * h;
      s.pos += s.vel * h;
    }
    if (Math.abs(s.pos - s.target) < 0.5 && Math.abs(s.vel) < 8) {
      s.pos = s.target;
      s.vel = 0;
      s.mode = 'idle';
      apply(s.target);
      setFree(false);
      return;
    }
    apply(s.pos);
    s.raf = requestAnimationFrame(step);
  };

  const springTo = (target: number, velocity: number): void => {
    cancelAnimationFrame(s.raf);
    if (s.mode === 'idle') s.pos = scroller.scrollLeft;
    s.target = target;
    s.vel = velocity;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.mode = 'idle';
      s.pos = target;
      apply(target);
      setFree(false);
      return;
    }
    s.mode = 'spring';
    setFree(true);
    s.last = performance.now();
    s.raf = requestAnimationFrame(step);
  };

  const goTo = (index: number): void => {
    const points = snapPoints();
    const target = points[clamp(index, 0, points.length - 1)];
    if (target !== undefined) springTo(target, s.mode === 'spring' ? s.vel : 0);
  };

  const currentIndex = (): number => nearestIndex(snapPoints(), s.mode === 'spring' ? s.target : scroller.scrollLeft);

  // Kecepatan lepas (px/ms) dari sampel 100 ms terakhir. Jeda sebelum melepas berarti bukan lemparan.
  const releaseVelocity = (now: number): number => {
    const first = s.samples[0];
    const last = s.samples[s.samples.length - 1];
    if (!first || !last) return 0;
    const dt = last.t - first.t;
    if (dt <= 0 || now - last.t > 60) return 0;
    return -(last.x - first.x) / dt;
  };

  const suppressNextClick = (): void => {
    s.suppressClick = true;
    window.setTimeout(() => {
      s.suppressClick = false;
    }, 0);
  };

  /* ---------- Event ---------- */

  let scrollRaf = 0;
  const onScroll = (): void => {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = requestAnimationFrame(() => setActive(nearestIndex(snapPoints(), scroller.scrollLeft)));
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    cancelAnimationFrame(s.raf);
    // Menangkap rail yang sedang bergerak mempertahankan posisi virtualnya, termasuk overshoot.
    s.caught = s.mode === 'spring';
    s.pos = s.caught ? s.pos : scroller.scrollLeft;
    s.mode = 'pressing';
    s.pointerId = event.pointerId;
    s.startX = event.clientX;
    s.startPos = s.pos;
    s.samples = [{ t: event.timeStamp, x: event.clientX }];
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== s.pointerId) return;
    const dx = event.clientX - s.startX;
    if (s.mode === 'pressing' && Math.abs(dx) > DRAG_THRESHOLD) {
      s.mode = 'dragging';
      scroller.setPointerCapture(event.pointerId);
      scroller.dataset['dragging'] = 'true';
      setFree(true);
    }
    if (s.mode !== 'dragging') return;
    s.pos = s.startPos - dx;
    apply(s.pos);
    s.samples.push({ t: event.timeStamp, x: event.clientX });
    while (s.samples.length > 2 && event.timeStamp - (s.samples[0]?.t ?? event.timeStamp) > 100) s.samples.shift();
  };

  const onRelease = (event: PointerEvent): void => {
    if (event.pointerId !== s.pointerId) return;
    s.pointerId = -1;
    if (s.mode !== 'dragging') {
      if (s.caught) {
        // Rail yang ditangkap saat bergerak menetap di kartu terdekat. Seperti list native, ketukan
        // yang menghentikannya tidak ikut memilih kartu.
        suppressNextClick();
        const points = snapPoints();
        springTo(points[nearestIndex(points, s.pos)] ?? 0, 0);
        return;
      }
      s.mode = 'idle';
      setFree(false);
      return;
    }
    scroller.dataset['dragging'] = 'false';
    suppressNextClick();
    const velocity = releaseVelocity(event.timeStamp);
    const projected = s.pos + (velocity * DECELERATION) / (1 - DECELERATION);
    const points = snapPoints();
    springTo(points[nearestIndex(points, projected)] ?? 0, velocity * 1000);
  };

  // Seretan yang berakhir di atas kartu tidak boleh dihitung sebagai klik.
  const onClickCapture = (event: MouseEvent): void => {
    if (!s.suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    s.suppressClick = false;
  };

  // Roda mouse atau sentuhan mengambil alih dari pegas yang sedang berjalan.
  const onNativeInput = (): void => {
    if (s.mode !== 'spring') return;
    cancelAnimationFrame(s.raf);
    s.mode = 'idle';
    apply(clamp(s.pos, 0, maxScroll()));
    setFree(false);
  };

  const openActive = (): void => {
    const image = buttons[active]?.querySelector<HTMLElement>('.rail-img');
    const card = cards[active];
    if (image && card) onOpen?.(card, image);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.target !== scroller) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      openActive();
      return;
    }
    const index = currentIndex();
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = index - 1;
        break;
      case 'ArrowRight':
        nextIndex = index + 1;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = lastIndex;
        break;
      default:
        return;
    }
    event.preventDefault();
    goTo(nextIndex);
  };

  const onTrackClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('.rail-card-btn');
    const index = button ? buttons.indexOf(button) : -1;
    if (index < 0) return;
    if (index === currentIndex()) openActive();
    else goTo(index);
  };

  const onPrev = (): void => goTo(currentIndex() - 1);
  const onNext = (): void => goTo(currentIndex() + 1);

  scroller.addEventListener('keydown', onKeyDown);
  scroller.addEventListener('scroll', onScroll, { passive: true });
  scroller.addEventListener('pointerdown', onPointerDown);
  scroller.addEventListener('pointermove', onPointerMove);
  scroller.addEventListener('pointerup', onRelease);
  scroller.addEventListener('pointercancel', onRelease);
  scroller.addEventListener('lostpointercapture', onRelease);
  scroller.addEventListener('click', onClickCapture, true);
  scroller.addEventListener('wheel', onNativeInput, { passive: true });
  scroller.addEventListener('touchstart', onNativeInput, { passive: true });
  track.addEventListener('click', onTrackClick);
  prev.addEventListener('click', onPrev);
  next.addEventListener('click', onNext);
  more.addEventListener('click', openActive);

  const dispose: Cleanup = () => {
    cancelAnimationFrame(scrollRaf);
    cancelAnimationFrame(s.raf);
    scroller.removeEventListener('keydown', onKeyDown);
    scroller.removeEventListener('scroll', onScroll);
    scroller.removeEventListener('pointerdown', onPointerDown);
    scroller.removeEventListener('pointermove', onPointerMove);
    scroller.removeEventListener('pointerup', onRelease);
    scroller.removeEventListener('pointercancel', onRelease);
    scroller.removeEventListener('lostpointercapture', onRelease);
    scroller.removeEventListener('click', onClickCapture, true);
    scroller.removeEventListener('wheel', onNativeInput);
    scroller.removeEventListener('touchstart', onNativeInput);
    track.removeEventListener('click', onTrackClick);
    prev.removeEventListener('click', onPrev);
    next.removeEventListener('click', onNext);
    more.removeEventListener('click', openActive);
  };

  return { element, dispose };
}
