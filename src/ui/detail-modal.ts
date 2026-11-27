import type { ModelCache } from '../ar/visuals';
import type { Narrator } from '../audio/narrator';
import { MODAL_CONFIG } from '../config/constants';
import type { Card } from '../types/card';
import { el } from '../utils/dom';
import { logError } from '../utils/logger';
import { lockScroll, prefersReducedMotion } from '../utils/scroll';
import type { ModelViewer } from '../viewer/model-viewer';
import { createAudioMessage, createPlayButton, createReplayButton, type Control } from './audio-controls';
import { icon } from './icons';
import { MORPH_EASE, insetOf, isVisible } from './morph';

export interface DetailModal {
  readonly element: HTMLElement;
  open(card: Card, trigger: HTMLElement): void;
  close(): void;
  isOpen(): boolean;
  dispose(): void;
}

export interface DetailModalOptions {
  readonly narrator: Narrator;
  /** Cache model milik sesi AR. Null jika sesi belum siap atau sudah berhenti. */
  readonly getCache: () => ModelCache | null;
  /** Elemen latar yang harus tidak bisa difokus selama popup terbuka. */
  readonly inertTargets: () => readonly HTMLElement[];
  readonly onOpen: () => void;
  readonly onClose: () => void;
}

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export function createDetailModal(options: DetailModalOptions): DetailModal {
  const { narrator, getCache, inertTargets, onOpen, onClose } = options;

  const title = el('h2', { class: 'modal-title', id: 'detail-title' });
  const category = el('p', { class: 'modal-category' });
  const closeButton = el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': 'Tutup detail' }, [
    icon('close'),
  ]);

  const stage = el('div', { class: 'viewer-stage' });
  const viewerState = el('div', { class: 'viewer-state' });
  const retryButton = el('button', { class: 'btn btn-primary', type: 'button' }, ['Coba lagi']);
  const viewerBox = el('div', { class: 'viewer' }, [stage, viewerState]);
  const viewerHint = el('p', { class: 'modal-hint' }, [
    'Seret untuk memutar. Cubit atau gulir untuk zoom. Dua jari untuk menggeser.',
  ]);

  const play = createPlayButton(narrator, 'Tampilkan Audio', 'btn btn-primary');
  const replay = createReplayButton(narrator);
  const message = createAudioMessage(narrator);
  const controls: Control[] = [play, replay, message];

  const description = el('p', { class: 'modal-desc' });
  const trivia = el('p', { class: 'modal-trivia' });
  const factList = el('dl', { class: 'facts' });

  const body = el('div', { class: 'modal-body' }, [
    el('div', { class: 'modal-visual' }, [
      viewerBox,
      viewerHint,
      el('div', { class: 'modal-audio' }, [play.element, replay.element]),
      message.element,
    ]),
    el('div', { class: 'modal-info' }, [
      description,
      trivia,
      el('h3', { class: 'modal-subtitle' }, ['Spesifikasi singkat']),
      factList,
    ]),
  ]);

  const panel = el('div', { class: 'modal-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'detail-title', tabindex: '-1' }, [
    el('header', { class: 'modal-head' }, [el('div', {}, [title, category]), closeButton]),
    body,
  ]);

  const root = el('div', { class: 'modal', 'data-open': 'false', hidden: '' }, [panel]);
  root.style.setProperty('--modal-ms', `${MODAL_CONFIG.animMs}ms`);

  let opened = false;
  let currentCard: Card | null = null;
  let returnFocus: HTMLElement | null = null;
  let unlockScroll: (() => void) | null = null;
  let activeViewer: ModelViewer | null = null;
  // Naik saat popup ditutup atau viewer dimuat ulang, supaya hasil pemuatan lama dibuang.
  let viewerToken = 0;
  let hideTimer = 0;

  function setViewerState(kind: 'loading' | 'ready' | 'error'): void {
    viewerState.hidden = kind === 'ready';
    if (kind === 'loading') {
      viewerState.setAttribute('role', 'status');
      viewerState.replaceChildren(
        el('div', { class: 'skeleton skeleton-title' }),
        el('p', {}, ['Memuat model 3D...']),
      );
    } else if (kind === 'error') {
      viewerState.setAttribute('role', 'alert');
      viewerState.replaceChildren(el('p', {}, ['Model 3D gagal dimuat. Periksa koneksi, lalu coba lagi.']), retryButton);
    }
  }

  async function mountViewer(card: Card): Promise<void> {
    activeViewer?.dispose();
    activeViewer = null;
    viewerToken += 1;
    const token = viewerToken;
    setViewerState('loading');

    try {
      const cache = getCache();
      if (!cache) throw new Error('Sesi AR belum siap');
      // Dimuat lazy: kode viewer dan OrbitControls tidak ikut dimuat sebelum popup pertama dibuka.
      const { createModelViewer } = await import('../viewer/model-viewer');
      const created = await createModelViewer({ container: stage, card, cache });
      if (token !== viewerToken) {
        created.dispose();
        return;
      }
      activeViewer = created;
      setViewerState('ready');
    } catch (error) {
      if (token !== viewerToken) return;
      logError('viewer-failed', error, { card: card.id });
      setViewerState('error');
    }
  }

  function fill(card: Card): void {
    title.textContent = card.name;
    category.textContent = card.category;
    description.textContent = card.description;
    trivia.replaceChildren(el('strong', {}, ['Tahukah kamu? ']), card.didYouKnow);
    factList.replaceChildren(
      ...card.facts.map((fact) => el('div', { class: 'fact' }, [el('dt', {}, [fact.label]), el('dd', {}, [fact.value])])),
    );
    body.scrollTop = 0;
  }

  function focusables(): HTMLElement[] {
    return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((node) => node.getClientRects().length > 0);
  }

  // Dipasang di document, bukan di panel: fokus yang jatuh ke body (klik area kosong) tetap tertangkap.
  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;

    const items = focusables();
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (!(active instanceof Node) || !panel.contains(active)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const panelRadius = (): number => Number.parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0;

  // Panel dibuka dari bingkai tombol pemicu lewat clip-path, jadi isi tidak melar. Arah dibalik saat ditutup.
  function morphIn(from: DOMRect): void {
    panel.getAnimations().forEach((animation) => animation.cancel());
    if (prefersReducedMotion() || !isVisible(from)) return;
    const box = panel.getBoundingClientRect();
    const options = { duration: MODAL_CONFIG.animMs, easing: MORPH_EASE };
    panel.animate([{ clipPath: insetOf(from, box, 8) }, { clipPath: insetOf(box, box, panelRadius()) }], options);
    body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 140, easing: MORPH_EASE, fill: 'backwards' });
  }

  function morphOut(to: DOMRect | undefined): void {
    if (prefersReducedMotion() || !to || !isVisible(to)) return;
    const box = panel.getBoundingClientRect();
    panel.animate([{ clipPath: insetOf(box, box, panelRadius()) }, { clipPath: insetOf(to, box, 8) }], {
      duration: MODAL_CONFIG.animMs,
      easing: MORPH_EASE,
      fill: 'forwards',
    });
  }

  function open(card: Card, trigger: HTMLElement): void {
    if (opened) return;
    const from = trigger.getBoundingClientRect();
    opened = true;
    currentCard = card;
    returnFocus = trigger;
    window.clearTimeout(hideTimer);

    narrator.bind(card);
    fill(card);
    root.hidden = false;
    // Paksa reflow supaya transisi pembuka berangkat dari keadaan tertutup.
    void root.offsetWidth;
    root.dataset.open = 'true';
    morphIn(from);

    unlockScroll = lockScroll();
    for (const target of inertTargets()) target.setAttribute('inert', '');
    document.addEventListener('keydown', onKeydown);
    closeButton.focus();

    onOpen();
    void mountViewer(card);
  }

  function close(notify = true): void {
    if (!opened) return;
    opened = false;
    currentCard = null;
    // Resource viewer dilepas saat ditutup, bukan setelah animasi, agar AR bisa lanjut tanpa dua renderer hidup.
    viewerToken += 1;
    activeViewer?.dispose();
    activeViewer = null;

    document.removeEventListener('keydown', onKeydown);
    unlockScroll?.();
    unlockScroll = null;
    for (const target of inertTargets()) target.removeAttribute('inert');

    morphOut(returnFocus?.getBoundingClientRect());
    root.dataset.open = 'false';
    hideTimer = window.setTimeout(() => {
      root.hidden = true;
      panel.getAnimations().forEach((animation) => animation.cancel());
    }, prefersReducedMotion() ? 0 : MODAL_CONFIG.animMs);

    returnFocus?.focus({ preventScroll: true });
    returnFocus = null;
    if (notify) onClose();
  }

  closeButton.addEventListener('click', () => close());
  retryButton.addEventListener('click', () => {
    if (currentCard) void mountViewer(currentCard);
  });

  return {
    element: root,
    open,
    close: () => close(),
    isOpen: () => opened,
    dispose() {
      close(false);
      window.clearTimeout(hideTimer);
      for (const control of controls) control.dispose();
      root.remove();
    },
  };
}
