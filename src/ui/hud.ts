import { ROUTES } from '../config/constants';
import type { Card } from '../types/card';
import { el } from '../utils/dom';
import type { ErrorCopy } from './ar-errors';

export interface Hud {
  readonly element: HTMLElement;
  showLoading(): void;
  showReady(): void;
  showError(copy: ErrorCopy, onRetry: () => void): void;
  setCard(card: Card | null): void;
}

export function createHud(): Hud {
  let ready = false;
  let current: Card | null = null;
  let retryHandler: (() => void) | null = null;

  const nameEl = el('p', { class: 'hud-name', 'aria-live': 'polite' });
  const top = el('header', { class: 'hud-top' }, [
    el('a', { class: 'btn btn-panel', href: `#${ROUTES.landing}` }, ['Menu']),
    nameEl,
  ]);

  const hint = el('p', { class: 'hud-hint' }, ['Arahkan kamera ke kartu AstroCard dari jarak 15 sampai 30 cm.']);
  const factsButton = el(
    'button',
    { class: 'btn btn-primary', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'facts-panel' },
    ['Penjelasan dan fakta'],
  );
  const bottom = el('div', { class: 'hud-bottom' }, [hint, factsButton]);

  const panelTitle = el('h2', { class: 'panel-title', id: 'facts-title' });
  const closeButton = el('button', { class: 'btn btn-panel', type: 'button' }, ['Tutup']);
  const panelCategory = el('p', { class: 'panel-category' });
  const panelDesc = el('p', { class: 'panel-desc' });
  const panelList = el('dl', { class: 'facts' });
  const panelTrivia = el('p', { class: 'panel-trivia' });
  const panel = el(
    'section',
    { class: 'panel', id: 'facts-panel', 'aria-labelledby': 'facts-title', hidden: '' },
    [
      el('div', { class: 'panel-head' }, [el('div', {}, [panelTitle, panelCategory]), closeButton]),
      panelDesc,
      panelList,
      panelTrivia,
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

  const element = el('div', { class: 'hud' }, [top, bottom, panel, loading, errorBox]);

  function render(): void {
    nameEl.textContent = current?.name ?? '';
    factsButton.hidden = !ready || current === null;
    hint.hidden = !ready || current !== null;
  }

  function setPanelOpen(open: boolean): void {
    panel.hidden = !open;
    bottom.hidden = open;
    factsButton.setAttribute('aria-expanded', String(open));
    if (open) {
      closeButton.focus();
    } else if (!factsButton.hidden) {
      factsButton.focus();
    }
  }

  function fillPanel(card: Card): void {
    panelTitle.textContent = card.name;
    panelCategory.textContent = card.category;
    panelDesc.textContent = card.description;
    panelTrivia.replaceChildren(el('strong', {}, ['Tahukah kamu? ']), card.didYouKnow);
    panelList.replaceChildren(
      ...card.facts.map((fact) =>
        el('div', { class: 'fact' }, [el('dt', {}, [fact.label]), el('dd', {}, [fact.value])]),
      ),
    );
  }

  factsButton.addEventListener('click', () => {
    if (!current) return;
    fillPanel(current);
    setPanelOpen(true);
  });
  closeButton.addEventListener('click', () => setPanelOpen(false));

  render();

  return {
    element,
    showLoading() {
      ready = false;
      current = null;
      loading.hidden = false;
      errorBox.hidden = true;
      setPanelOpen(false);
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
  };
}
