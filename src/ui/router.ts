import { ROUTES, type RoutePath } from '../config/constants';
import { scrollToSection } from '../utils/scroll';

export type Cleanup = () => void;
export type PageRenderer = (root: HTMLElement) => Cleanup;

const KNOWN_PATHS: readonly string[] = Object.values(ROUTES);
const SECTION_ID = /^[a-z0-9-]+$/;

interface RouteLocation {
  readonly path: RoutePath;
  readonly section: string | null;
}

function isRoutePath(value: string): value is RoutePath {
  return KNOWN_PATHS.includes(value);
}

/** Format hash: `#/koleksi` untuk halaman, `#/#cara-kerja` untuk section di dalam halaman. */
function readLocation(): RouteLocation {
  const raw = window.location.hash.replace(/^#/, '');
  const [pathPart = '', sectionPart = ''] = raw.split('#');
  const path = pathPart || ROUTES.landing;
  return {
    path: isRoutePath(path) ? path : ROUTES.landing,
    section: SECTION_ID.test(sectionPart) ? sectionPart : null,
  };
}

export function currentPath(): RoutePath {
  return readLocation().path;
}

let rerender: (() => void) | null = null;

/** Logo: dari halaman lain pindah ke landing, dari landing menyegarkan tampilan dari atas. */
export function goHome(): void {
  if (readLocation().path !== ROUTES.landing) {
    window.location.hash = `#${ROUTES.landing}`;
    return;
  }
  history.replaceState(null, '', `#${ROUTES.landing}`);
  rerender?.();
}

export function startRouter(root: HTMLElement, routes: Record<RoutePath, PageRenderer>): void {
  let cleanup: Cleanup | null = null;

  // Browser memulihkan posisi scroll lama untuk halaman SPA. Posisi itu milik halaman
  // sebelumnya, jadi dimatikan dan diatur eksplisit di render().
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const render = (): void => {
    const { path, section } = readLocation();
    cleanup?.();
    root.replaceChildren();
    cleanup = routes[path](root);

    // Pindah halaman di SPA tidak memicu pembacaan ulang oleh screen reader,
    // jadi fokus dipindah ke judul halaman.
    const heading = root.querySelector('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }

    // Halaman baru selalu dimulai dari atas, kecuali tautan menunjuk section tertentu.
    if (!section || !scrollToSection(section, false)) {
      window.scrollTo(0, 0);
    }
  };

  rerender = render;
  window.addEventListener('hashchange', render);
  render();
}
