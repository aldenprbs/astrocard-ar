import { APP_NAME, ROUTES } from '../config/constants';
import { CARDS } from '../data/cards';
import { createNarrator } from '../audio/narrator';
import type { Card } from '../types/card';
import { el } from '../utils/dom';
import { logError } from '../utils/logger';
import type { ArSession } from '../ar/session';
import { describeStartError, describeUnsupported } from './ar-errors';
import { createDetailModal } from './detail-modal';
import { createHud, type Hud } from './hud';
import type { PageRenderer } from './router';

export const renderArPage: PageRenderer = (root) => {
  document.title = `Pindai Kartu | ${APP_NAME}`;

  const narrator = createNarrator();
  const stage = el('div', { class: 'ar-stage' });

  let disposed = false;
  let session: ArSession | null = null;
  let tracked: Card | null = null;

  const modal = createDetailModal({
    narrator,
    getCache: () => session?.cache ?? null,
    inertTargets: () => [stage, hud.element],
    onOpen: () => session?.pause(),
    onClose: () => {
      session?.resume();
      // Selama popup terbuka perubahan marker tidak menyentuh audio. Disinkronkan di sini setelah popup ditutup.
      narrator.bind(tracked);
    },
  });
  // Anotasi tipe eksplisit memutus sirkularitas inferensi: modal memakai hud lewat closure, hud memakai modal.
  const hud: Hud = createHud({
    narrator,
    onOpenDetail: (card, trigger) => modal.open(card, trigger),
  });

  root.append(
    el('main', { class: 'ar-page' }, [
      el('h1', { class: 'sr-only' }, ['Pemindaian kartu AR']),
      stage,
      hud.element,
      modal.element,
    ]),
  );

  const handleTargetChange = (card: Card | null): void => {
    tracked = card;
    hud.setCard(card);
    // Marker hilang atau berganti menghentikan audio dan mereset state, kecuali popup sedang membukanya.
    if (!modal.isOpen()) narrator.bind(card);
  };

  async function start(): Promise<void> {
    hud.showLoading();
    narrator.bind(null);
    tracked = null;
    stage.replaceChildren();

    const unsupported = describeUnsupported();
    if (unsupported) {
      hud.showError(unsupported, () => void start());
      return;
    }

    try {
      // Dimuat lazy: bundle AR (TensorFlow.js) tidak ikut membebani landing.
      const { startArSession } = await import('../ar/session');
      const next = await startArSession({
        container: stage,
        cards: CARDS,
        onTargetChange: handleTargetChange,
      });
      if (disposed) {
        next.stop();
        return;
      }
      session = next;
      hud.showReady();
    } catch (error) {
      if (disposed) return;
      logError('ar-start-failed', error, { route: ROUTES.ar });
      hud.showError(describeStartError(error), () => void start());
    }
  }

  void start();

  return () => {
    disposed = true;
    // Popup ditutup dulu: viewer-nya memakai cache milik sesi yang akan dihentikan.
    modal.dispose();
    session?.stop();
    session = null;
    hud.dispose();
    narrator.dispose();
  };
};
