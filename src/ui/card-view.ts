import { TIPS } from '../config/content';
import { CARDS } from '../data/cards';
import type { Card } from '../types/card';
import { el } from '../utils/dom';

const serial = (card: Card): string =>
  `#${String(card.targetIndex + 1).padStart(2, '0')} / ${String(CARDS.length).padStart(2, '0')}`;

export const indexLabel = (card: Card): string => `#${String(card.targetIndex + 1).padStart(2, '0')}`;

/** Kartu CSS murni, dipakai sebagai cadangan saat gambar kartu gagal dimuat. */
export function createCard(card: Card, extraClass = ''): HTMLElement {
  const orb = el('span', { class: 'ccard-orb', 'aria-hidden': 'true' });
  orb.style.setProperty('--swatch', card.swatch);
  return el('article', { class: `ccard ${extraClass}`.trim() }, [
    el('p', { class: 'mono-label' }, [serial(card)]),
    orb,
    el('h3', { class: 'ccard-name' }, [card.name]),
    el('p', { class: 'ccard-cat' }, [card.category]),
  ]);
}

export function sectionHead(title: string, id: string, description?: string): HTMLElement {
  return el('header', { class: 'section-head', 'data-reveal': '' }, [
    el('h2', { class: 'section-title', id }, [title]),
    ...(description ? [el('p', { class: 'section-desc' }, [description])] : []),
  ]);
}

export function createTips(): HTMLElement {
  return el(
    'ul',
    { class: 'tips' },
    TIPS.map((tip) =>
      el('li', { class: 'tip' }, [
        el('strong', { class: 'tip-label' }, [tip.label]),
        el('p', {}, [tip.text]),
      ]),
    ),
  );
}
