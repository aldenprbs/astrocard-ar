import { APP_NAME, ROUTES } from '../config/constants';
import { CARDS } from '../data/cards';
import type { Card } from '../types/card';
import { assetUrl, thumbUrl } from '../utils/asset-url';
import { el } from '../utils/dom';
import { createCard, createTips, sectionHead } from './card-view';
import { MAIN_ID, buildFooter, createHeader } from './chrome';
import type { PageRenderer } from './router';

function createTile(card: Card): HTMLElement {
  const full = assetUrl(card.image);
  const preview = el('div', { class: 'tile-preview' });
  const download = el('a', { class: 'tile-download', href: full, download: `astrocard-${card.id}.png` }, [
    `Unduh kartu ${card.name}`,
  ]);

  const showFallback = (): void => {
    preview.replaceChildren(createCard(card));
    download.hidden = true;
  };

  // Pratinjau memakai versi kecil. Jika belum ada, coba gambar penuh, lalu kartu CSS.
  const image = el('img', { src: thumbUrl(card.id), alt: `Kartu ${card.name}`, width: '640', height: '896', loading: 'lazy', decoding: 'async' });
  let triedFull = false;
  image.addEventListener('error', () => {
    if (triedFull) {
      showFallback();
      return;
    }
    triedFull = true;
    image.src = full;
  });
  preview.append(image);

  return el('li', { class: 'tile' }, [preview, download]);
}

export const renderGallery: PageRenderer = (root) => {
  document.title = `Koleksi dan Panduan | ${APP_NAME}`;

  const header = createHeader();
  root.append(
    header.element,
    el('main', { class: 'landing', id: MAIN_ID, tabindex: '-1' }, [
      el('section', { class: 'container subpage', 'aria-labelledby': 'h-koleksi' }, [
        el('h1', { class: 'sr-only' }, ['Koleksi dan Panduan AstroCard']),
        sectionHead('Kartu AstroCard', 'h-koleksi', 'Unduh gambar kartu untuk dicetak, lalu pindai lewat kamera AR.'),
        el('ul', { class: 'card-grid', 'aria-label': 'Daftar kartu' }, CARDS.map(createTile)),
      ]),
      el('section', { class: 'section container', 'aria-labelledby': 'h-panduan' }, [
        sectionHead('Supaya tracking stabil', 'h-panduan'),
        createTips(),
        el('div', { class: 'actions subpage-cta' }, [
          el('a', { class: 'btn btn-primary btn-lg', href: `#${ROUTES.ar}` }, ['Buka kamera AR']),
        ]),
      ]),
    ]),
    buildFooter(),
  );

  return () => header.dispose();
};
