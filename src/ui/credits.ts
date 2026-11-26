import { APP_NAME } from '../config/constants';
import { CREDITS, type Credit } from '../config/credits';
import { el } from '../utils/dom';
import { MAIN_ID, buildFooter, createHeader } from './chrome';
import type { PageRenderer } from './router';

function createItem(credit: Credit): HTMLElement {
  const suffix = credit.license ? ` (${credit.license})` : '';
  return el('li', { class: 'credit' }, [
    el('a', { href: credit.url, target: '_blank', rel: 'noopener noreferrer' }, [credit.name]),
    el('p', {}, [`${credit.use}${suffix}`]),
  ]);
}

export const renderCredits: PageRenderer = (root) => {
  document.title = `Kredit | ${APP_NAME}`;

  const header = createHeader();
  root.append(
    header.element,
    el('main', { class: 'container subpage', id: MAIN_ID, tabindex: '-1' }, [
      el('h1', { class: 'section-title' }, ['Kredit dan atribusi']),
      el('p', { class: 'lead' }, ['Aset dan pustaka yang dipakai dalam AstroCard AR.']),
      el('ul', { class: 'credits' }, CREDITS.map(createItem)),
    ]),
    buildFooter(),
  );

  return () => header.dispose();
};
