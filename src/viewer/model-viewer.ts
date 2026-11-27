import { AmbientLight, Box3, DirectionalLight, MathUtils, PerspectiveCamera, Scene, Sphere, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildVisual, type ModelCache } from '../ar/visuals';
import { AR_CONFIG, VIEWER_CONFIG } from '../config/constants';
import type { Card } from '../types/card';
import { withTimeout } from '../utils/timeout';

export interface ModelViewer {
  dispose(): void;
}

export interface ModelViewerOptions {
  readonly container: HTMLElement;
  readonly card: Card;
  readonly cache: ModelCache;
}

/**
 * Viewer 3D terpisah dari sesi AR. Model dibangun lewat buildVisual dan cache yang sama dengan AR,
 * jadi aset tidak diunduh dua kali dan orientasi serta skalanya konsisten.
 */
export async function createModelViewer(options: ModelViewerOptions): Promise<ModelViewer> {
  const { container, card, cache } = options;
  // Model dimuat sebelum renderer dibuat: jika gagal atau timeout, belum ada konteks WebGL yang bocor.
  const visual = await withTimeout(buildVisual(card.visual, cache), AR_CONFIG.assetTimeoutMs, `Model ${card.id}`);

  let renderer: WebGLRenderer | null = null;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, VIEWER_CONFIG.maxPixelRatio));
    container.append(renderer.domElement);

    const scene = new Scene();
    scene.add(new AmbientLight(0xffffff, 1.2));
    scene.add(visual.root);

    const camera = new PerspectiveCamera(VIEWER_CONFIG.fovDeg, 1, 0.01, 100);
    // Lampu utama menempel di kamera agar sisi yang sedang terlihat selalu terang saat model diputar.
    const key = new DirectionalLight(0xffffff, 2);
    key.position.set(1, 1, 2);
    camera.add(key);
    scene.add(camera);

    const bounds = new Box3().setFromObject(visual.root).getBoundingSphere(new Sphere());
    const radius = Math.max(bounds.radius, 0.01);
    const fitDistance = (radius / Math.sin(MathUtils.degToRad(VIEWER_CONFIG.fovDeg) / 2)) * VIEWER_CONFIG.fitMargin;
    camera.position.copy(bounds.center).add(new Vector3(0, fitDistance * 0.2, fitDistance));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(bounds.center);
    controls.enableDamping = true;
    controls.dampingFactor = VIEWER_CONFIG.dampingFactor;
    controls.screenSpacePanning = true;
    // Batas zoom mencegah kamera masuk ke dalam model atau menjauh sampai objek hilang.
    controls.minDistance = Math.max(fitDistance * VIEWER_CONFIG.minZoomFactor, radius * 1.1);
    controls.maxDistance = fitDistance * VIEWER_CONFIG.maxZoomFactor;
    controls.update();

    const clampPan = (): void => {
      const offset = controls.target.clone().sub(bounds.center);
      if (offset.length() <= radius) return;
      // Kamera ikut digeser sebesar koreksi, jika tidak sudut pandang ikut berubah saat target ditahan.
      const correction = offset.setLength(radius).add(bounds.center).sub(controls.target);
      controls.target.add(correction);
      camera.position.add(correction);
    };
    controls.addEventListener('change', clampPan);

    const resize = (): void => {
      const { clientWidth, clientHeight } = container;
      if (clientWidth === 0 || clientHeight === 0) return;
      renderer?.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    renderer.setAnimationLoop(() => {
      controls.update();
      renderer?.render(scene, camera);
    });

    let disposed = false;
    return {
      dispose() {
        if (disposed) return;
        disposed = true;
        const active = renderer;
        renderer = null;
        observer.disconnect();
        controls.removeEventListener('change', clampPan);
        controls.dispose();
        visual.dispose();
        if (!active) return;
        active.setAnimationLoop(null);
        active.dispose();
        // Melepas konteks WebGL segera. Browser HP membatasi jumlah konteks aktif.
        active.forceContextLoss();
        active.domElement.remove();
      },
    };
  } catch (error) {
    visual.dispose();
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    }
    throw error;
  }
}
