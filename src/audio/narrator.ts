import { AUDIO_CONFIG } from '../config/constants';
import { AUDIO_COPY } from '../config/content';
import type { Card } from '../types/card';
import { assetUrl } from '../utils/asset-url';
import { logError } from '../utils/logger';
import { withTimeout } from '../utils/timeout';

export type NarratorStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface NarratorState {
  readonly status: NarratorStatus;
  readonly muted: boolean;
  readonly message: string | null;
}

export interface Narrator {
  getState(): NarratorState;
  subscribe(listener: (state: NarratorState) => void): () => void;
  /** Mengikat narator ke kartu yang sedang terbaca. Kartu berbeda atau null menghentikan audio dan mereset state. */
  bind(card: Card | null): void;
  toggle(): void;
  replay(): void;
  toggleMute(): void;
  dispose(): void;
}

type Source = 'file' | 'speech';

function isSpeechSupported(): boolean {
  return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
}

// Regex tanpa lookbehind: Safari iOS sebelum 16.4 gagal mem-parse seluruh bundle jika memakainya.
function splitSentences(text: string): string[] {
  const parts = (text.match(/[^.!?]+[.!?]*/g) ?? [text]).map((part) => part.trim()).filter((part) => part.length > 0);
  return parts.length > 0 ? parts : [text];
}

// HEAD dipakai agar tahu sumber audio sebelum user menekan putar. Keputusan harus sudah ada saat
// klik, karena iOS hanya mengizinkan speechSynthesis.speak() di dalam gesture user.
async function fileExists(url: string): Promise<boolean> {
  try {
    const response = await withTimeout(fetch(url, { method: 'HEAD' }), AUDIO_CONFIG.probeTimeoutMs, 'Cek file audio');
    // Hosting SPA membalas 200 berisi index.html untuk path yang tidak ada, jadi status saja tidak cukup.
    const type = response.headers.get('content-type') ?? '';
    return response.ok && !type.includes('text/html');
  } catch (error) {
    logError('audio-probe-failed', error, { url });
    return false;
  }
}

export function createNarrator(): Narrator {
  // Satu elemen untuk semua kartu: mustahil ada dua audio berjalan bersamaan.
  const audio = new Audio();
  audio.preload = 'none';

  const speechOk = isSpeechSupported();
  const listeners = new Set<(state: NarratorState) => void>();
  const sources = new Map<string, Source | 'none'>();

  let card: Card | null = null;
  let status: NarratorStatus = 'idle';
  let muted = false;
  let message: string | null = null;
  let activeSource: Source | null = null;
  // Naik setiap sesi putar dibatalkan, supaya callback promise dan utterance lama diabaikan.
  let session = 0;
  let startTimer = 0;
  let disposed = false;

  function emit(): void {
    const state: NarratorState = { status, muted, message };
    for (const listener of listeners) listener(state);
  }

  function setStatus(next: NarratorStatus, nextMessage: string | null = null): void {
    status = next;
    message = nextMessage;
    emit();
  }

  function halt(): void {
    session += 1;
    window.clearTimeout(startTimer);
    audio.pause();
    if (audio.getAttribute('src') !== null) {
      audio.removeAttribute('src');
      audio.load();
    }
    // cancel() tepat sebelum speak() membuat Chrome kadang membuang utterance baru, jadi hanya dipanggil jika perlu.
    if (speechOk && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
    activeSource = null;
  }

  function handleFileError(): void {
    const current = card;
    if (!current) return;
    logError('audio-file-failed', new Error(audio.error?.message || 'File audio gagal dimuat'), {
      card: current.id,
      code: audio.error?.code,
    });
    halt();
    if (speechOk) {
      sources.set(current.id, 'speech');
      setStatus('error', AUDIO_COPY.fileFailedUseSpeech);
      return;
    }
    setStatus('error', AUDIO_COPY.fileFailed);
  }

  function playFile(current: Card, resume: boolean): void {
    const mine = session;
    activeSource = 'file';
    audio.muted = muted;
    if (!resume) audio.src = assetUrl(current.audio);
    setStatus('loading');
    audio.play().catch((error: unknown) => {
      if (mine !== session) return;
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'AbortError') return;
      if (name === 'NotAllowedError') {
        halt();
        setStatus('error', AUDIO_COPY.blocked);
        return;
      }
      handleFileError();
    });
  }

  function playSpeech(current: Card): void {
    const synth = window.speechSynthesis;
    const mine = session;
    activeSource = 'speech';
    // Web Speech tidak bisa dibisukan andal di semua browser. Menekan putar dianggap niat untuk mendengar.
    muted = false;
    setStatus('loading');

    startTimer = window.setTimeout(() => {
      if (mine !== session || status !== 'loading') return;
      logError('speech-start-timeout', new Error('Suara perangkat tidak mulai'), { card: current.id });
      halt();
      setStatus('error', AUDIO_COPY.speechFailed);
    }, AUDIO_CONFIG.speechStartTimeoutMs);

    // Kalimat diantrekan terpisah: Chrome desktop memotong utterance panjang di tengah jalan.
    const parts = splitSentences(current.narration);
    parts.forEach((text, index) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = AUDIO_CONFIG.speechLang;
      utterance.rate = AUDIO_CONFIG.speechRate;
      if (index === 0) {
        utterance.onstart = () => {
          if (mine !== session) return;
          window.clearTimeout(startTimer);
          setStatus('playing');
        };
      }
      if (index === parts.length - 1) {
        utterance.onend = () => {
          if (mine !== session) return;
          activeSource = null;
          setStatus('idle');
        };
      }
      utterance.onerror = (event) => {
        if (mine !== session) return;
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        logError('speech-failed', new Error(event.error), { card: current.id });
        halt();
        setStatus('error', AUDIO_COPY.speechFailed);
      };
      synth.speak(utterance);
    });
  }

  function startPlayback(): void {
    const current = card;
    if (!current) return;
    halt();
    // Sumber belum diketahui (probe belum selesai) dicoba sebagai file, error-nya ditangani di playFile.
    const source = sources.get(current.id) ?? 'file';
    if (source === 'none') {
      setStatus('error', AUDIO_COPY.unavailable);
      return;
    }
    if (source === 'file') {
      playFile(current, false);
      return;
    }
    playSpeech(current);
  }

  function pausePlayback(): void {
    if (activeSource === 'file') {
      audio.pause();
      setStatus('paused');
      return;
    }
    if (activeSource === 'speech') {
      // pause() milik speechSynthesis tidak didukung di Android Chrome, jadi jeda berarti berhenti dan lanjut dari awal.
      session += 1;
      window.clearTimeout(startTimer);
      window.speechSynthesis.cancel();
      setStatus('paused');
    }
  }

  function resumePlayback(): void {
    const current = card;
    if (!current) return;
    if (activeSource === 'file') {
      playFile(current, true);
      return;
    }
    startPlayback();
  }

  function toggle(): void {
    if (!card) return;
    switch (status) {
      case 'idle':
      case 'error':
        startPlayback();
        return;
      case 'loading':
      case 'playing':
        pausePlayback();
        return;
      case 'paused':
        resumePlayback();
        return;
    }
  }

  function toggleMute(): void {
    muted = !muted;
    audio.muted = muted;
    if (muted && activeSource === 'speech' && (status === 'playing' || status === 'loading')) {
      pausePlayback();
      return;
    }
    emit();
  }

  async function probe(target: Card): Promise<void> {
    if (sources.has(target.id)) return;
    if (await fileExists(assetUrl(target.audio))) {
      sources.set(target.id, 'file');
      return;
    }
    sources.set(target.id, speechOk ? 'speech' : 'none');
  }

  function bind(next: Card | null): void {
    if (disposed) return;
    if ((next?.id ?? null) === (card?.id ?? null)) return;
    halt();
    card = next;
    setStatus('idle');
    if (next) void probe(next);
  }

  const onPlaying = (): void => {
    if (activeSource === 'file') setStatus('playing');
  };
  const onWaiting = (): void => {
    if (activeSource === 'file' && status === 'playing') setStatus('loading');
  };
  const onPause = (): void => {
    // Jeda dari sistem (panggilan masuk, headset dicabut). Jeda dari tombol sudah mengatur state sendiri.
    if (activeSource === 'file' && status === 'playing' && !audio.ended) setStatus('paused');
  };
  const onEnded = (): void => {
    if (activeSource !== 'file') return;
    activeSource = null;
    setStatus('idle');
  };
  const onError = (): void => {
    if (activeSource === 'file') handleFileError();
  };
  const onVisibility = (): void => {
    if (document.hidden && (status === 'playing' || status === 'loading')) pausePlayback();
  };

  audio.addEventListener('playing', onPlaying);
  audio.addEventListener('waiting', onWaiting);
  audio.addEventListener('pause', onPause);
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', onError);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    getState: () => ({ status, muted, message }),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    bind,
    toggle,
    replay() {
      if (card) startPlayback();
    },
    toggleMute,
    dispose() {
      if (disposed) return;
      halt();
      disposed = true;
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onVisibility);
      listeners.clear();
    },
  };
}
