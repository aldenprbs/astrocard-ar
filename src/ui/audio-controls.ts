import type { Narrator, NarratorState, NarratorStatus } from '../audio/narrator';
import { el } from '../utils/dom';
import { icon, type IconName } from './icons';

export interface Control {
  readonly element: HTMLElement;
  dispose(): void;
}

interface PlayView {
  readonly label: string;
  readonly icon: IconName;
}

function playView(status: NarratorStatus, idleLabel: string): PlayView {
  switch (status) {
    case 'loading':
      return { label: 'Memuat...', icon: 'pause' };
    case 'playing':
      return { label: 'Jeda', icon: 'pause' };
    case 'paused':
      return { label: 'Lanjutkan', icon: 'play' };
    case 'error':
      return { label: 'Coba lagi', icon: 'play' };
    case 'idle':
      return { label: idleLabel, icon: 'play' };
  }
}

function mount(narrator: Narrator, render: (state: NarratorState) => void): () => void {
  render(narrator.getState());
  return narrator.subscribe(render);
}

/** Tombol Putar/Jeda. Dipakai di bottom sheet dan popup, keduanya membaca state narator yang sama. */
export function createPlayButton(narrator: Narrator, idleLabel: string, className: string): Control {
  const iconSlot = el('span', { class: 'icon-slot', 'aria-hidden': 'true' });
  const label = el('span');
  const button = el('button', { class: className, type: 'button' }, [iconSlot, label]);
  let shown: IconName | null = null;

  button.addEventListener('click', () => narrator.toggle());
  const unsubscribe = mount(narrator, (state) => {
    const view = playView(state.status, idleLabel);
    label.textContent = view.label;
    if (shown !== view.icon) {
      iconSlot.replaceChildren(icon(view.icon));
      shown = view.icon;
    }
    button.setAttribute('aria-busy', String(state.status === 'loading'));
  });
  return { element: button, dispose: unsubscribe };
}

export function createReplayButton(narrator: Narrator): Control {
  const button = el('button', { class: 'btn btn-ghost btn-icon', type: 'button', 'aria-label': 'Ulangi audio' }, [
    icon('replay'),
  ]);
  button.addEventListener('click', () => narrator.replay());
  return { element: button, dispose: () => undefined };
}

/** Mute global. Label tetap, keadaan lewat aria-pressed supaya pembaca layar tidak mendengar dua label berbeda. */
export function createMuteButton(narrator: Narrator): Control {
  const button = el('button', { class: 'btn btn-panel btn-icon', type: 'button', 'aria-label': 'Bisukan audio' });
  let shown: IconName | null = null;

  button.addEventListener('click', () => narrator.toggleMute());
  const unsubscribe = mount(narrator, (state) => {
    button.setAttribute('aria-pressed', String(state.muted));
    const next: IconName = state.muted ? 'volume-off' : 'volume';
    if (shown !== next) {
      button.replaceChildren(icon(next));
      shown = next;
    }
  });
  return { element: button, dispose: unsubscribe };
}

export function createAudioMessage(narrator: Narrator): Control {
  const message = el('p', { class: 'audio-msg', role: 'status' });
  const unsubscribe = mount(narrator, (state) => {
    message.textContent = state.message ?? '';
    message.hidden = state.message === null;
  });
  return { element: message, dispose: unsubscribe };
}
