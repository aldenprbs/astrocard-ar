export const MORPH_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Potongan panel yang tepat menutupi `rect`. Dianimasikan ke inset(0) agar elemen kecil terlihat membesar menjadi panel. */
export const insetOf = (rect: DOMRect, panel: DOMRect, radius: number): string =>
  `inset(${rect.top - panel.top}px ${panel.right - rect.right}px ${panel.bottom - rect.bottom}px ${rect.left - panel.left}px round ${radius}px)`;

export const flipOf = (from: DOMRect, to: DOMRect): string =>
  `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;

export const isVisible = (rect: DOMRect): boolean => rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
