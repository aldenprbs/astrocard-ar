import { ROUTES } from '../config/constants';
import type { Card } from '../types/card';
import { thumbUrl } from '../utils/asset-url';
import { el } from '../utils/dom';
import { lockScroll, prefersReducedMotion } from '../utils/scroll';
import { icon } from './icons';
import { MORPH_EASE, flipOf, insetOf, isVisible } from './morph';

export interface CardDialog {
  readonly element: HTMLDialogElement;
  open(card: Card, source: HTMLElement): void;
  dispose(): void;
}

const OPEN_MS = 520;
const CLOSE_MS = 360;
const EASE = MORPH_EASE;
// Sama dengan --radius-xl dan --radius-2xl, dipakai di keyframe karena var() tidak bisa dihitung di sini.
const CARD_RADIUS = 16;
const PANEL_RADIUS = 24;


/**
 * Popup penjelasan kartu. Gambar kartu di rail terbang ke posisinya di popup (FLIP), sementara panel
 * dibuka dari bingkai kartu lewat clip-path sehingga isi teks tidak ikut melar. Saat ditutup arahnya dibalik.
 * Reduced motion: muncul dan hilang tanpa gerak.
 */
export function createCardDialog(): CardDialog {
  const image = el('img', { class: 'cdialog-img', alt: '', width: '640', height: '896', decoding: 'async' });
  const category = el('p', { class: 'mono-label' });
  const title = el('h2', { class: 'cdialog-title', id: 'cdialog-title' });
  const description = el('p', { class: 'cdialog-desc', id: 'cdialog-desc' });
  const trivia = el('p', { class: 'cdialog-trivia' });
  const facts = el('dl', { class: 'cdialog-facts' });
  const closeButton = el('button', { class: 'cdialog-close', type: 'button', 'aria-label': 'Tutup penjelasan' }, [icon('close')]);
  const head = el('div', { class: 'cdialog-head' }, [category, title]);
  const content = el('div', { class: 'cdialog-content' }, [
    description,
    trivia,
    facts,
    el('div', { class: 'actions' }, [el('a', { class: 'btn btn-primary', href: `#${ROUTES.ar}` }, ['Coba scan kartu ini'])]),
  ]);
  // Scroll hanya terjadi di dalam scroller (layar sangat pendek). Tombol tutup tetap di sudut panel.
  const scroller = el('div', { class: 'cdialog-scroll' }, [el('figure', { class: 'cdialog-media' }, [image]), head, content]);
  const panel = el('div', { class: 'cdialog-panel' }, [closeButton, scroller]);
  const dialog = el('dialog', { class: 'cdialog', 'aria-labelledby': 'cdialog-title', 'aria-describedby': 'cdialog-desc' }, [panel]);

  let source: HTMLElement | null = null;
  let unlock: (() => void) | null = null;
  let closing = false;

  const reset = (): void => dialog.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  const run = (target: Element, frames: Keyframe[], duration: number, delay = 0): Animation =>
    target.animate(frames, { duration, delay, easing: EASE, fill: 'both' });

  function fill(card: Card): void {
    image.src = thumbUrl(card.id);
    image.alt = `Kartu ${card.name}`;
    category.textContent = card.category;
    title.textContent = card.name;
    description.textContent = card.description;
    trivia.replaceChildren(el('strong', {}, ['Tahukah kamu? ']), card.didYouKnow);
    facts.replaceChildren(
      ...card.facts.map((fact) => el('div', { class: 'cdialog-fact' }, [el('dt', {}, [fact.label]), el('dd', {}, [fact.value])])),
    );
    scroller.scrollTop = 0;
  }

  function open(card: Card, origin: HTMLElement): void {
    if (dialog.open) return;
    source = origin;
    closing = false;
    reset();
    fill(card);

    const from = origin.getBoundingClientRect();
    dialog.dataset['open'] = 'false';
    dialog.showModal();
    unlock = lockScroll();
    void dialog.offsetWidth; // memulai transisi backdrop dari keadaan tertutup
    dialog.dataset['open'] = 'true';

    if (prefersReducedMotion() || !isVisible(from)) return;
    origin.style.visibility = 'hidden';
    const to = image.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    run(panel, [{ clipPath: insetOf(from, box, CARD_RADIUS) }, { clipPath: insetOf(box, box, PANEL_RADIUS) }], OPEN_MS);
    run(image, [{ transform: flipOf(from, to) }, { transform: 'none' }], OPEN_MS);
    for (const part of [head, content]) run(part, [{ opacity: 0 }, { opacity: 1 }], 320, 180);
    run(closeButton, [{ opacity: 0 }, { opacity: 1 }], 240, 260);
  }

  async function close(): Promise<void> {
    if (!dialog.open || closing) return;
    closing = true;
    dialog.dataset['open'] = 'false';

    const target = source;
    const to = target?.getBoundingClientRect();
    if (!prefersReducedMotion()) {
      const box = panel.getBoundingClientRect();
      const here = image.getBoundingClientRect();
      const animations =
        to && isVisible(to)
          ? [
              run(panel, [{ clipPath: insetOf(box, box, PANEL_RADIUS) }, { clipPath: insetOf(to, box, CARD_RADIUS) }], CLOSE_MS),
              run(image, [{ transform: 'none' }, { transform: flipOf(to, here) }], CLOSE_MS),
              ...[head, content].map((part) => run(part, [{ opacity: 1 }, { opacity: 0 }], 140)),
              run(closeButton, [{ opacity: 1 }, { opacity: 0 }], 120),
            ]
          : [run(panel, [{ opacity: 1 }, { opacity: 0 }], 180)];
      await Promise.allSettled(animations.map((animation) => animation.finished));
    }

    dialog.close();
    reset();
    if (target) target.style.visibility = '';
    unlock?.();
    unlock = null;
    (target?.closest<HTMLElement>('button') ?? target)?.focus({ preventScroll: true });
    source = null;
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void close();
  });
  // Klik di luar panel (area dialog transparan) menutup. Popup ini hanya membaca, tidak ada input yang bisa hilang.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) void close();
  });
  closeButton.addEventListener('click', () => void close());

  return {
    element: dialog,
    open,
    dispose() {
      if (dialog.open) dialog.close();
      if (source) source.style.visibility = '';
      unlock?.();
      unlock = null;
      dialog.remove();
    },
  };
}
