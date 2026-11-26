import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Cleanup } from './router';

gsap.registerPlugin(ScrollTrigger);

// Semua animasi hanya aktif jika pengguna tidak meminta pengurangan gerak.
// Saat query berhenti cocok atau cleanup dipanggil, matchMedia mengembalikan semua elemen ke keadaan awal.
const NO_PREFERENCE = '(prefers-reduced-motion: no-preference)';

const all = (root: ParentNode, selector: string): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

/** Elemen [data-reveal] muncul bertahap saat masuk layar. Disembunyikan di sini, bukan di CSS, agar tanpa JS tetap terlihat. */
function animateReveals(main: HTMLElement): void {
  const items = all(main, '[data-reveal]');
  if (items.length === 0) return;

  gsap.set(items, { autoAlpha: 0, y: 28 });
  ScrollTrigger.batch(items, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.09, overwrite: true });
    },
  });
}

/** Hero: tumpukan kartu bergeser pelan saat scroll (parallax). Gerak kartu ada di bounce-cards.ts, latar bintang di galaxy.ts. */
function animateHero(main: HTMLElement): void {
  const hero = main.querySelector<HTMLElement>('.hero');
  const cards = hero?.querySelector<HTMLElement>('.bounce-cards');
  if (!hero || !cards) return;

  gsap.to(cards, {
    y: -60,
    ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 },
  });
}

export function initLandingMotion(main: HTMLElement): Cleanup {
  const mm = gsap.matchMedia();
  mm.add(NO_PREFERENCE, () => {
    animateHero(main);
    animateReveals(main);
  });

  // Font web yang terlambat dimuat dapat menggeser tata letak, jadi posisi trigger dihitung ulang.
  if ('fonts' in document) {
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  return () => mm.revert();
}
