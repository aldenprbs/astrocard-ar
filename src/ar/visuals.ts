import {
  Box3,
  Color,
  DoubleSide,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneModel } from 'three/addons/utils/SkeletonUtils.js';
import { SCENE_UNITS } from '../config/constants';
import type { CardVisual, GlbVisual, SphereVisual } from '../types/card';
import { assetUrl } from '../utils/asset-url';
import { logError } from '../utils/logger';

export interface Visual3D {
  // Dipasang di anchor, memuat kemiringan sumbu (jika ada).
  readonly root: Object3D;
  // Diputar oleh animation loop. Terpisah dari root agar kemiringan sumbu
  // tidak ikut berputar (jika ikut, planet akan tampak goyang).
  readonly spinner: Object3D;
  // Melepas resource milik visual ini. Model GLB tidak dilepas di sini karena
  // geometri dan materialnya dimiliki ModelCache dan dipakai bersama AR dan popup.
  dispose(): void;
}

export interface ModelCache {
  /** Memuat GLB sekali per path. Pemanggil wajib meng-clone hasilnya, bukan memakainya langsung. */
  load(src: string): Promise<Object3D>;
  dispose(): void;
}

const degToRad = (deg: number): number => (deg * Math.PI) / 180;

const textureLoader = new TextureLoader();
// Model NASA (roket, ISS) memakai kompresi Draco. Decoder disajikan dari
// public/draco/gltf (salinan dari three/examples/jsm/libs/draco/gltf).
const dracoLoader = new DRACOLoader().setDecoderPath(assetUrl('draco/gltf/'));
const gltfLoader = new GLTFLoader().setDRACOLoader(dracoLoader);

async function loadTexture(path: string): Promise<Texture | null> {
  try {
    const texture = await textureLoader.loadAsync(assetUrl(path));
    texture.colorSpace = SRGBColorSpace;
    return texture;
  } catch (error) {
    // Tekstur opsional: tanpa file, planet tetap tampil dengan warna dasar.
    logError('texture-load-failed', error, { path });
    return null;
  }
}

function createRing(): Mesh {
  const radius = SCENE_UNITS.sphereRadius;
  const geometry = new RingGeometry(radius * 1.3, radius * 2.1, 96);
  const material = new MeshBasicMaterial({
    color: '#cdb88a',
    side: DoubleSide,
    transparent: true,
    opacity: 0.75,
  });
  const ring = new Mesh(geometry, material);
  // RingGeometry berdiri di bidang XY. Sumbu model adalah Y, jadi cincin
  // harus direbahkan ke bidang XZ.
  ring.rotation.x = Math.PI / 2;
  return ring;
}

async function buildSphere(spec: SphereVisual): Promise<Visual3D> {
  const map = spec.texture ? await loadTexture(spec.texture) : null;
  const tint = map ? new Color(0xffffff) : new Color(spec.color);
  const material = spec.unlit
    ? new MeshBasicMaterial({ color: tint, map })
    : new MeshStandardMaterial({ color: tint, map, roughness: 1, metalness: 0 });

  const spinner = new Group();
  spinner.add(new Mesh(new SphereGeometry(SCENE_UNITS.sphereRadius, 48, 32), material));
  if (spec.rings) spinner.add(createRing());

  const root = new Group();
  root.rotation.z = degToRad(spec.tiltDeg ?? 0);
  root.add(spinner);
  return { root, spinner, dispose: () => disposeObject(root) };
}

async function buildGlb(spec: GlbVisual, cache: ModelCache): Promise<Visual3D> {
  const model = cloneModel(await cache.load(spec.src));
  const [rx, ry, rz]: readonly [number, number, number] = spec.rotationDeg ?? [0, 0, 0];
  model.rotation.set(degToRad(rx), degToRad(ry), degToRad(rz));

  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  if (longest === 0) throw new Error(`Model "${spec.src}" tidak memiliki dimensi`);

  // Pusatkan model ke titik asal supaya berputar di porosnya sendiri.
  model.position.sub(box.getCenter(new Vector3()));

  const spinner = new Group();
  spinner.scale.setScalar(SCENE_UNITS.modelMaxSize / longest);
  spinner.add(model);

  const root = new Group();
  root.add(spinner);
  return { root, spinner, dispose: () => undefined };
}

export function createModelCache(): ModelCache {
  const entries = new Map<string, Promise<Object3D>>();
  return {
    load(src) {
      const existing = entries.get(src);
      if (existing) return existing;
      const pending = gltfLoader.loadAsync(assetUrl(src)).then((gltf) => gltf.scene);
      entries.set(src, pending);
      // Entri gagal dibuang agar percobaan berikutnya memuat ulang, bukan mengulang error lama.
      void pending.catch(() => entries.delete(src));
      return pending;
    },
    dispose() {
      for (const pending of entries.values()) void pending.then(disposeObject, () => undefined);
      entries.clear();
    },
  };
}

export function buildVisual(visual: CardVisual, cache: ModelCache): Promise<Visual3D> {
  return visual.type === 'glb' ? buildGlb(visual, cache) : buildSphere(visual);
}

export function buildFallbackVisual(): Promise<Visual3D> {
  return buildSphere({ type: 'sphere', color: '#8a8f98' });
}

export function disposeObject(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
