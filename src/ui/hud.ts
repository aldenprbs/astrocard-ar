import type { Narrator } from '../audio/narrator';
import { ROUTES } from '../config/constants';
import type { Card } from '../types/card';
import { assetUrl, thumbUrl } from '../utils/asset-url';
import { el } from '../utils/dom';
import type { ErrorCopy } from './ar-errors';
import {
  createAudioMessage,
  createMuteButton,
  createPlayButton,
  createReplayButton,
  type Control,
} from './audio-controls';
import { icon } from './icons';

export interface HudOptions {
  readonly narrator: Narrator;
  readonly onOpenDetail: (card: Card, trigger: HTMLElement) => void;
}

export interface Hud {
  readonly element: HTMLElement;
  showLoading(): void;
  showReady(): void;
  showError(copy: ErrorCopy, onRetry: () => void): void;
  setCard(card: Card | null): void;
  dispose(): void;
}

export function createHud(options: HudOptions): Hud {
  const { narrator, onOpenDetail } = options;
  let ready = false;
  let current: Card | null = null;
  // Kartu yang isinya sedang tergambar di sheet. Tetap terisi saat sheet memudar keluar, supaya teks tidak kosong mendadak.
  let rendered: Card | null = null;
  let triedFullImage = false;
  let retryHandler: (() => void) | null = null;

  const mute = createMuteButton(narrator);
  const top = el('header', { class: 'hud-top' }, [
    el('a', { class: 'btn btn-panel', href: `#${ROUTES.landing}` }, ['Menu']),
    mute.element,
  ]);

  const hint = el('p', { class: 'hud-hint' }, ['Arahkan kamera ke kartu AstroCard dari jarak 15 sampai 30 cm.']);
  const bottom = el('div', { class: 'hud-bottom' }, [hint]);

  const thumbImage = el('img', { alt: '', width: '640', height: '896', decoding: 'async' });
  const thumbButton = el('button', { class: 'sheet-thumb', type: 'button' }, [thumbImage]);
  const title = el('h2', { class: 'sheet-title', id: 'sheet-title', 'aria-live': 'polite' });
  const summary = el('p', { class: 'sheet-summary' });
  const detailButton = el('button', { class: 'btn btn-ghost btn-detail', type: 'button' }, [
    icon('expand'),
    'Detail 3D',
  ]);

  const play = createPlayButton(narrator, 'Putar audio', 'btn btn-primary');
  const replay = createReplayButton(narrator);
  const message = createAudioMessage(narrator);
  const controls: Control[] = [mute, play, replay, message];

  const sheet = el(
    'section',
    { class: 'sheet', 'aria-labelledby': 'sheet-title', 'data-open': 'false', inert: '' },
    [
      el('div', { class: 'sheet-main' }, [thumbButton, el('div', {}, [title, summary])]),
      message.element,
      el('div', { class: 'sheet-actions' }, [play.element, replay.element, detailButton]),
    ],
  );

  const loading = el('div', { class: 'overlay', role: 'status' }, [
    el('div', { class: 'skeleton skeleton-title' }),
    el('div', { class: 'skeleton skeleton-line' }),
    el('p', {}, ['Menyiapkan kamera dan kartu...']),
  ]);

  const errorTitle = el('h2', { class: 'panel-title' });
  const errorHint = el('p', {});
  const retryButton = el('button', { class: 'btn btn-primary', type: 'button' }, ['Coba lagi']);
  const errorBox = el('div', { class: 'overlay', role: 'alert', hidden: '' }, [
    errorTitle,
    errorHint,
    el('div', { class: 'actions' }, [
      retryButton,
      el('a', { class: 'btn btn-panel', href: `#${ROUTES.landing}` }, ['Kembali ke menu']),
    ]),
  ]);
  retryButton.addEventListener('click', () => retryHandler?.());
  sheet.addEventListener('animationend', (event) => {
    if (event.target !== sheet) sheet.classList.remove('is-switching');
  });

  const element = el('div', { class: 'hud' }, [top, bottom, sheet, loading, errorBox]);

  function fillSheet(card: Card): void {
    rendered = card;
    title.textContent = card.name;
    summary.textContent = card.summary;
    triedFullImage = false;
    thumbImage.hidden = false;
    thumbImage.src = thumbUrl(card.id);
    thumbButton.setAttribute('aria-label', `Lihat detail ${card.name} dalam 3D`);
  }

  function render(): void {
    const open = ready && current !== null;
    hint.hidden = !ready || current !== null;
    const changed = current !== null && current.id !== rendered?.id;
    if (current && changed) fillSheet(current);
    const wasOpen = sheet.dataset.open === 'true';
    sheet.dataset.open = String(open);
    if (open && (changed || !wasOpen)) {
      sheet.classList.remove('is-switching');
      void sheet.offsetWidth; // memulai ulang animasi CSS
      sheet.classList.add('is-switching');
    }
    sheet.toggleAttribute('inert', !open);
  }

  // Thumbnail WebP bisa belum ada. Coba PNG penuh sekali, lalu sembunyikan gambar (tombol tetap bisa dipakai).
  thumbImage.addEventListener('error', () => {
    if (!rendered) return;
    if (!triedFullImage) {
      triedFullImage = true;
      thumbImage.src = assetUrl(rendered.image);
      return;
    }
    thumbImage.hidden = true;
  });

  const openDetail = (trigger: HTMLElement): void => {
    if (rendered) onOpenDetail(rendered, trigger);
  };
  thumbButton.addEventListener('click', () => openDetail(thumbButton));
  detailButton.addEventListener('click', () => openDetail(detailButton));

  render();

  return {
    element,
    showLoading() {
      ready = false;
      current = null;
      loading.hidden = false;
      errorBox.hidden = true;
      render();
    },
    showReady() {
      ready = true;
      loading.hidden = true;
      errorBox.hidden = true;
      render();
    },
    showError(copy, onRetry) {
      ready = false;
      retryHandler = onRetry;
      errorTitle.textContent = copy.title;
      errorHint.textContent = copy.hint;
      loading.hidden = true;
      errorBox.hidden = false;
      render();
    },
    setCard(card) {
      current = card;
      render();
    },
    dispose() {
      for (const control of controls) control.dispose();
    },
  };
}
