import { APP_NAME, ROUTES } from '../config/constants';
import { FAQ, STEPS } from '../config/content';
import { CARDS } from '../data/cards';
import type { Card } from '../types/card';
import { assetUrl, thumbUrl } from '../utils/asset-url';
import { el } from '../utils/dom';
import { logError } from '../utils/logger';
import { createBounceCards, type BounceCards } from './bounce-cards';
import { createCardDialog } from './card-dialog';
import { createCardRail, type CardRail } from './card-rail';
import { createGalaxy, type Galaxy } from './galaxy';
import { createTips, sectionHead } from './card-view';
import { MAIN_ID, buildFooter, createHeader, handleSectionLink, isPlainClick, sectionHref } from './chrome';
import type { Cleanup, PageRenderer } from './router';

const HERO_IDS = ['mars', 'saturn', 'jupiter'] as const;
const HEADING_IMAGE = 'hero/heading-nebula.webp';

/** Palet bintang latar hero: putih mendominasi, aksen lime dan biru muda mengikuti warna merek. */
const GALAXY_COLORS = ['#ffffff', '#ffffff', '#d9f94b', '#9cc2f5'] as const;

const pick = (ids: readonly string[]): Card[] =>
  ids.flatMap((id) => CARDS.filter((card) => card.id === id));

function createHeroCards(): BounceCards {
  const cards = pick(HERO_IDS);
  const centerIndex = Math.floor(cards.length / 2);
  return createBounceCards({
    images: cards.map((card, i) => ({
      src: thumbUrl(card.id),
      // Hanya kartu tengah yang punya alt. Dua lainnya dekoratif.
      alt: i === centerIndex ? `Contoh kartu AstroCard: ${card.name}` : '',
      width: 640,
      height: 896,
      priority: i === centerIndex,
    })),
  });
}

/** Redup dan lambat supaya tidak bersaing dengan judul, tombol, dan kartu. null jika WebGL2 tidak ada. */
function createHeroGalaxy(): Galaxy | null {
  return createGalaxy({
    colors: GALAXY_COLORS,
    density: 1.1,
    glowIntensity: 0.22,
    flareIntensity: 0.5,
    twinkleIntensity: 0.3,
    starSpeed: 0.3,
    rotationSpeed: 0.04,
    repulsionStrength: 1.6,
    opacity: 0.9,
  });
}

function buildHero(heroCards: BounceCards, galaxy: Galaxy | null): HTMLElement {
  return el('section', { class: galaxy ? 'hero hero--galaxy' : 'hero', id: 'beranda' }, [
    ...(galaxy ? [galaxy.element] : []),
    el('div', { class: 'container hero-inner' }, [
      el('div', { class: 'hero-copy' }, [
        // is-pending menyembunyikan judul sampai efek mask siap (atau gagal). CSS punya batas waktu sendiri sebagai pengaman.
        el('h1', { class: 'hero-title is-pending' }, ['Pindai kartu, lihat Tata Surya di atasnya.']),
        el('p', { class: 'hero-lead' }, [
          'Arahkan kamera HP ke kartu AstroCard. Planet, bulan, roket, atau ISS muncul sebagai model 3D di atas kartu, langsung dari browser.',
        ]),
        el('div', { class: 'actions' }, [
          el('a', { class: 'btn btn-primary btn-lg', href: `#${ROUTES.ar}` }, ['Mulai scan AR']),
          el('a', { class: 'btn btn-ghost btn-lg', href: sectionHref('koleksi'), 'data-section': 'koleksi' }, ['Lihat koleksi']),
        ]),
      ]),
      el('div', { class: 'hero-visual' }, [heroCards.element]),
    ]),
  ]);
}

function buildSteps(): HTMLElement {
  return el('section', { class: 'section', id: 'cara-kerja', 'aria-labelledby': 'h-cara' }, [
    el('div', { class: 'container' }, [
      sectionHead('Tiga langkah dari link sampai 3D', 'h-cara', 'Dari membuka situs sampai model muncul di atas kartu.'),
      el(
        'ol',
        { class: 'steps' },
        STEPS.map((step, i) =>
          el('li', { class: 'step' }, [
            el('p', { class: 'step-num' }, [`0${i + 1}`]),
            el('h3', {}, [step.title]),
            el('p', { class: 'step-text' }, [step.text]),
          ]),
        ),
      ),
    ]),
  ]);
}

/** Rail sengaja berada di luar .container agar kartu mengalir sampai tepi layar. */
function buildCollection(rail: CardRail): HTMLElement {
  return el('section', { class: 'section', id: 'koleksi', 'aria-labelledby': 'h-koleksi' }, [
    el('div', { class: 'container' }, [
      sectionHead('Kenali objeknya sebelum dipindai', 'h-koleksi', `${CARDS.length} kartu dengan fakta ringkas. Penjelasan lengkap tiap objek muncul di layar saat kartu dipindai.`),
    ]),
    rail.element,
    el('div', { class: 'container' }, [
      el('div', { class: 'actions section-actions' }, [
        el('a', { class: 'btn btn-ghost', href: `#${ROUTES.gallery}` }, ['Lihat dan unduh semua kartu']),
      ]),
    ]),
  ]);
}

function buildTips(): HTMLElement {
  return el('section', { class: 'section', id: 'tips', 'aria-labelledby': 'h-tips' }, [
    el('div', { class: 'container' }, [
      sectionHead('Supaya tracking stabil', 'h-tips'),
      createTips(),
    ]),
  ]);
}

function buildFaq(): HTMLElement {
  return el('section', { class: 'section', id: 'faq', 'aria-labelledby': 'h-faq' }, [
    el('div', { class: 'container' }, [
      sectionHead('Pertanyaan yang sering muncul', 'h-faq'),
      el(
        'div',
        { class: 'faq' },
        FAQ.map((item, i) =>
          el('div', { class: 'faq-item', 'data-open': 'false' }, [
            el('h3', { class: 'faq-h' }, [
              el('button', { class: 'faq-q', type: 'button', id: `faq-q-${i}`, 'aria-expanded': 'false', 'aria-controls': `faq-a-${i}` }, [item.question]),
            ]),
            el('div', { class: 'faq-a', id: `faq-a-${i}`, role: 'region', 'aria-labelledby': `faq-q-${i}` }, [
              el('div', { class: 'faq-a-inner' }, [el('p', {}, [item.answer])]),
            ]),
          ]),
        ),
      ),
    ]),
  ]);
}

function buildCta(): HTMLElement {
  return el('section', { class: 'section', id: 'mulai', 'aria-labelledby': 'h-cta' }, [
    el('div', { class: 'container' }, [
      el('div', { class: 'cta', 'data-reveal': '' }, [
        el('h2', { class: 'section-title', id: 'h-cta' }, ['Siap memindai kartu pertamamu?']),
        el('a', { class: 'btn btn-primary btn-lg', href: `#${ROUTES.ar}` }, ['Mulai scan AR']),
      ]),
    ]),
  ]);
}

/** Menandai tautan navigasi dengan aria-current sesuai section yang sedang berada di tengah layar. */
function trackActiveSection(root: HTMLElement, main: HTMLElement): Cleanup {
  const links = Array.from(root.querySelectorAll<HTMLElement>('.nav-link[data-section], .drawer-link[data-section]'));
  const setActive = (id: string): void => {
    for (const link of links) {
      if (link.dataset['section'] === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id);
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  // Hero dan CTA akhir ikut diamati agar penanda hilang saat berada di luar section navigasi.
  main.querySelectorAll('section[id]').forEach((section) => observer.observe(section));
  return () => observer.disconnect();
}

export const renderLanding: PageRenderer = (root) => {
  document.title = `${APP_NAME} | Pindai kartu, lihat Tata Surya`;

  const header = createHeader();
  const dialog = createCardDialog();
  const rail = createCardRail(CARDS, (card, source) => dialog.open(card, source));
  const heroCards = createHeroCards();
  const galaxy = createHeroGalaxy();
  const main = el('main', { class: 'landing', id: MAIN_ID, tabindex: '-1' }, [
    buildHero(heroCards, galaxy),
    buildSteps(),
    buildCollection(rail),
    buildTips(),
    buildFaq(),
    buildCta(),
  ]);
  root.append(header.element, main, buildFooter(), dialog.element);

  const onMainClick = (event: Event): void => {
    if (!(event.target instanceof Element) || !isPlainClick(event)) return;
    const question = event.target.closest<HTMLElement>('.faq-q');
    const item = question?.closest<HTMLElement>('.faq-item');
    if (question && item) {
      const open = item.dataset['open'] !== 'true';
      item.dataset['open'] = String(open);
      question.setAttribute('aria-expanded', String(open));
      return;
    }
    const link = event.target.closest<HTMLElement>('a[data-section]');
    if (link) handleSectionLink(event, link);
  };
  main.addEventListener('click', onMainClick);
  const stopTracking = trackActiveSection(root, main);

  // GSAP dimuat lazy supaya konten tampil dulu. Tanpa GSAP halaman tetap utuh, hanya tanpa animasi.
  let disposed = false;
  let stopMotion: Cleanup | null = null;
  void import('./motion')
    .then(({ initLandingMotion }) => {
      if (!disposed) stopMotion = initLandingMotion(main);
    })
    .catch((error: unknown) => logError('landing-motion-failed', error, { route: ROUTES.landing }));

  // Judul hero: huruf menjadi jendela ke gambar. Jika gagal, teks biasa ditampilkan.
  let stopHeading: Cleanup | null = null;
  const title = main.querySelector<HTMLElement>('.hero-title');
  if (title) {
    void import('./masked-heading')
      .then(({ initMaskedHeading }) =>
        initMaskedHeading(title, { src: assetUrl(HEADING_IMAGE), pointerArea: main.querySelector<HTMLElement>('.hero') }),
      )
      .then((stop) => {
        if (disposed) stop();
        else stopHeading = stop;
      })
      .catch((error: unknown) => {
        title.classList.remove('is-pending');
        logError('masked-heading-failed', error, { route: ROUTES.landing });
      });
  }

  return () => {
    disposed = true;
    stopHeading?.();
    dialog.dispose();
    rail.dispose();
    heroCards.dispose();
    galaxy?.dispose();
    stopMotion?.();
    stopTracking();
    header.dispose();
    main.removeEventListener('click', onMainClick);
  };
};
