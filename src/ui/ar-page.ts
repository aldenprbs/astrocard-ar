import { APP_NAME, ROUTES } from '../config/constants';
import { CARDS } from '../data/cards';
import { el } from '../utils/dom';
import { logError } from '../utils/logger';
import type { ArSession } from '../ar/session';
import { describeStartError, describeUnsupported } from './ar-errors';
import { createHud } from './hud';
import type { PageRenderer } from './router';

export const renderArPage: PageRenderer = (root) => {
  document.title = `Pindai Kartu | ${APP_NAME}`;

  const stage = el('div', { class: 'ar-stage' });
  const hud = createHud();
  root.append(
    el('main', { class: 'ar-page' }, [
      el('h1', { class: 'sr-only' }, ['Pemindaian kartu AR']),
      stage,
      hud.element,
    ]),
  );

  let disposed = false;
  let session: ArSession | null = null;

  async function start(): Promise<void> {
    hud.showLoading();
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
        onTargetChange: (card) => hud.setCard(card),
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
    session?.stop();
    session = null;
  };
};
