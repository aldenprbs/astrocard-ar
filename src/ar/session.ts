import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { AmbientLight, DirectionalLight, Group, type Object3D } from 'three';
import { AR_CONFIG, SCENE_UNITS, TARGETS_PATH } from '../config/constants';
import type { Card } from '../types/card';
import { assetUrl } from '../utils/asset-url';
import { logError } from '../utils/logger';
import { withTimeout } from '../utils/timeout';
import { buildFallbackVisual, buildVisual, createModelCache, type ModelCache, type Visual3D } from './visuals';

export interface ArSession {
  /** Cache model milik sesi ini. Popup detail memakainya agar GLB yang sama tidak diunduh dan diurai dua kali. */
  readonly cache: ModelCache;
  stop(): void;
  /** Menghentikan render Three.js saja. Kamera dan tracking MindAR tetap berjalan. */
  pause(): void;
  resume(): void;
}

export interface ArSessionOptions {
  readonly container: HTMLElement;
  readonly cards: readonly Card[];
  readonly onTargetChange: (card: Card | null) => void;
}

async function loadVisual(card: Card, cache: ModelCache): Promise<Visual3D> {
  try {
    return await withTimeout(buildVisual(card.visual, cache), AR_CONFIG.assetTimeoutMs, `Aset ${card.id}`);
  } catch (error) {
    // Satu aset gagal tidak boleh menggagalkan seluruh sesi.
    logError('visual-load-failed', error, { card: card.id });
    return buildFallbackVisual();
  }
}

// Model glTF berorientasi Y-atas, sedangkan anchor MindAR memakai sumbu Z
// sebagai arah keluar dari kartu. Rotasi 90 derajat pada X menegakkan model
// di atas kartu.
function mountOnAnchor(anchorGroup: Group, visual: Visual3D): void {
  const lift = new Group();
  lift.position.z = SCENE_UNITS.liftAboveCard;
  const pivot = new Group();
  pivot.rotation.x = Math.PI / 2;
  pivot.add(visual.root);
  lift.add(pivot);
  anchorGroup.add(lift);
}

export async function startArSession(options: ArSessionOptions): Promise<ArSession> {
  const { container, cards, onTargetChange } = options;

  const mindar = new MindARThree({
    container,
    imageTargetSrc: assetUrl(TARGETS_PATH),
    maxTrack: AR_CONFIG.maxTrack,
    filterMinCF: AR_CONFIG.filterMinCF,
    filterBeta: AR_CONFIG.filterBeta,
    warmupTolerance: AR_CONFIG.warmupTolerance,
    missTolerance: AR_CONFIG.missTolerance,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
  });
  const { renderer, scene, camera } = mindar;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, AR_CONFIG.maxPixelRatio));

  scene.add(new AmbientLight(0xffffff, 1.2));
  const sun = new DirectionalLight(0xffffff, 2);
  sun.position.set(1, 1, 2);
  scene.add(sun);

  const cache = createModelCache();
  const tracked: Card[] = [];
  const notify = (): void => onTargetChange(tracked.at(-1) ?? null);
  const anchorGroups = new Map<string, Group>();

  for (const card of cards) {
    const anchor = mindar.addAnchor(card.targetIndex);
    anchorGroups.set(card.id, anchor.group);
    anchor.onTargetFound = () => {
      ensureMounted(card);
      if (!tracked.includes(card)) tracked.push(card);
      notify();
    };
    anchor.onTargetLost = () => {
      const at = tracked.indexOf(card);
      if (at >= 0) tracked.splice(at, 1);
      notify();
    };
  }

  const visuals: Visual3D[] = [];
  const spinners: Object3D[] = [];
  let stopped = false;

  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    renderer.setAnimationLoop(null);
    try {
      mindar.stop();
    } catch (error) {
      logError('ar-stop-failed', error);
    }
    for (const visual of visuals) visual.dispose();
    cache.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };

  // Model dimuat saat kartunya pertama kali terbaca, bukan semuanya di awal:
  // dengan 13 kartu, memuat semua sekaligus memboroskan data dan memori HP.
  const requested = new Set<string>();
  const ensureMounted = (card: Card): void => {
    if (requested.has(card.id)) return;
    requested.add(card.id);
    void mountWhenReady(card).catch((error: unknown) => logError('visual-mount-failed', error, { card: card.id }));
  };

  async function mountWhenReady(card: Card): Promise<void> {
    const visual = await loadVisual(card, cache);
    const group = anchorGroups.get(card.id);
    if (stopped || !group) {
      visual.dispose();
      return;
    }
    mountOnAnchor(group, visual);
    visuals.push(visual);
    spinners.push(visual.spinner);
  }

  let last = 0;
  const startLoop = (): void => {
    // Reset agar jeda panjang (popup terbuka) tidak terbaca sebagai satu frame raksasa.
    last = 0;
    renderer.setAnimationLoop((time: number) => {
      // Batas 0,1 detik mencegah lompatan rotasi setelah tab sempat di-background.
      const delta = last === 0 ? 0 : Math.min((time - last) / 1000, 0.1);
      last = time;
      for (const spinner of spinners) spinner.rotation.y += AR_CONFIG.spinRadPerSec * delta;
      renderer.render(scene, camera);
    });
  };

  try {
    await mindar.start();
    startLoop();
  } catch (error) {
    stop();
    throw error;
  }

  return {
    cache,
    stop,
    pause() {
      if (!stopped) renderer.setAnimationLoop(null);
    },
    resume() {
      if (!stopped) startLoop();
    },
  };
}
