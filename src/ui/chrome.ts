import { APP_NAME, ROUTES } from '../config/constants';
import { NAV_ITEMS } from '../config/content';
import { el } from '../utils/dom';
import { logError } from '../utils/logger';
import { scrollToSection } from '../utils/scroll';
import { currentPath, goHome, type Cleanup } from './router';

export interface Header {
  readonly element: HTMLElement;
  readonly dispose: Cleanup;
}

const DESKTOP_QUERY = '(min-width: 860px)';

export const MAIN_ID = 'konten';

/** Router memakai hash, jadi tautan ke section memakai format `#/#id`. */
export function sectionHref(id: string): string {
  return `#${ROUTES.landing}#${id}`;
}

/** Tautan section saat sudah di landing: gulir saja tanpa render ulang, URL tetap bisa dibagikan. */
export function handleSectionLink(event: Event, link: HTMLElement): void {
  const section = link.dataset['section'];
  if (!section || currentPath() !== ROUTES.landing) return;
  event.preventDefault();
  if (scrollToSection(section, true)) history.replaceState(null, '', sectionHref(section));
}

function navLinks(className: string): HTMLElement[] {
  return NAV_ITEMS.map((item) =>
    el('a', { class: className, href: sectionHref(item.id), 'data-section': item.id }, [item.label]),
  );
}

export function isPlainClick(event: Event): boolean {
  return !(event instanceof MouseEvent) || (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey);
}

/** Animasi scroll-reveal untuk halaman selain landing. GSAP dimuat lazy, tanpa GSAP halaman tetap utuh. */
export function startPageMotion(main: HTMLElement, route: string): Cleanup {
  let disposed = false;
  let stop: Cleanup | null = null;
  void import('./motion')
    .then(({ initLandingMotion }) => {
      if (!disposed) stop = initLandingMotion(main);
    })
    .catch((error: unknown) => logError('page-motion-failed', error, { route }));
  return () => {
    disposed = true;
    stop?.();
  };
}

export function createHeader(): Header {
  const skip = el('a', { class: 'skip-link', href: `#${MAIN_ID}` }, ['Lewati ke konten']);
  const brand = el('a', { class: 'brand', href: `#${ROUTES.landing}`, 'aria-label': `${APP_NAME}, kembali ke awal` }, [
    el('span', { class: 'brand-mark', 'aria-hidden': 'true' }),
    el('span', {}, ['AstroCard']),
  ]);
  const nav = el('nav', { class: 'nav-links', 'aria-label': 'Menu utama' }, navLinks('nav-link'));
  const indicator = el('span', { class: 'nav-indicator', 'aria-hidden': 'true' });
  nav.append(indicator);
  const cta = el('a', { class: 'btn btn-primary btn-sm', href: `#${ROUTES.ar}` }, ['Mulai scan']);
  const menuButton = el(
    'button',
    { class: 'menu-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu-drawer', 'aria-label': 'Buka menu' },
    [el('span', { class: 'menu-bars', 'aria-hidden': 'true' })],
  );
  const drawer = el('nav', { class: 'menu-drawer', id: 'menu-drawer', 'aria-label': 'Menu seluler', hidden: '' }, navLinks('drawer-link'));

  const header = el('header', { class: 'site-header' }, [
    skip,
    el('div', { class: 'container header-inner' }, [brand, nav, el('div', { class: 'header-actions' }, [cta, menuButton])]),
    drawer,
  ]);

  function setMenu(open: boolean, restoreFocus = false): void {
    drawer.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    if (!open && restoreFocus) menuButton.focus();
  }

  const onHeaderClick = (event: Event): void => {
    if (!(event.target instanceof Element) || !isPlainClick(event)) return;
    const link = event.target.closest('a');
    if (!link) return;

    if (link === skip) {
      event.preventDefault();
      document.getElementById(MAIN_ID)?.focus();
      return;
    }
    if (link === brand) {
      event.preventDefault();
      setMenu(false);
      goHome();
      return;
    }

    setMenu(false);
    handleSectionLink(event, link);
  };

  const onDocumentClick = (event: Event): void => {
    if (!drawer.hidden && event.target instanceof Node && !header.contains(event.target)) setMenu(false);
  };
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !drawer.hidden) setMenu(false, true);
  };
  const desktop = window.matchMedia(DESKTOP_QUERY);
  const onBreakpoint = (event: MediaQueryListEvent): void => {
    if (event.matches) setMenu(false);
  };
  const onScroll = (): void => {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };

  // Satu indikator berpindah dan menyesuaikan ukuran ke tautan aktif, bukan tiap tautan berganti latar sendiri.
  const placeIndicator = (): void => {
    const active = nav.querySelector<HTMLElement>('.nav-link[aria-current]');
    if (!active || active.offsetWidth === 0) {
      indicator.style.opacity = '0';
      return;
    }
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.height = `${active.offsetHeight}px`;
    indicator.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    indicator.style.opacity = '1';
    // Penempatan pertama langsung, supaya indikator tidak meluncur dari pojok.
    requestAnimationFrame(() => {
      indicator.dataset['ready'] = 'true';
    });
  };
  const navObserver = new MutationObserver(placeIndicator);
  navObserver.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  window.addEventListener('resize', placeIndicator);
  if ('fonts' in document) void document.fonts.ready.then(placeIndicator);

  header.addEventListener('click', onHeaderClick);
  menuButton.addEventListener('click', () => setMenu(drawer.hidden === true));
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
  desktop.addEventListener('change', onBreakpoint);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  return {
    element: header,
    dispose() {
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onKeydown);
      desktop.removeEventListener('change', onBreakpoint);
      navObserver.disconnect();
      window.removeEventListener('resize', placeIndicator);
      window.removeEventListener('scroll', onScroll);
    },
  };
}

export function buildFooter(): HTMLElement {
  return el('footer', { class: 'site-footer' }, [
    el('div', { class: 'container footer-inner' }, [
      el('p', { class: 'footer-note' }, [`${APP_NAME} · Universitas Brawijaya`]),
      el('nav', { class: 'footer-links', 'aria-label': 'Tautan footer' }, [
        el('a', { href: `#${ROUTES.gallery}` }, ['Koleksi kartu']),
        el('a', { href: `#${ROUTES.credits}` }, ['Kredit dan atribusi aset']),
      ]),
    ]),
  ]);
}
