export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Menggulir ke section berdasarkan id. scroll-padding-top di html (main.css) menjaga posisi agar tidak tertutup header. */
export function scrollToSection(id: string, smooth: boolean): boolean {
  const target = document.getElementById(id);
  if (!target) return false;
  target.scrollIntoView({ behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto', block: 'start' });
  return true;
}

let scrollLocks = 0;

/** Mengunci scroll halaman. Dihitung per pemanggil agar dua overlay bersamaan tidak saling membuka kunci. */
export function lockScroll(): () => void {
  scrollLocks += 1;
  if (scrollLocks === 1) document.documentElement.classList.add('scroll-locked');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLocks -= 1;
    if (scrollLocks === 0) document.documentElement.classList.remove('scroll-locked');
  };
}
