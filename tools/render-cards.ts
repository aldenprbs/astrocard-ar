/**
 * Alat lokal (hanya untuk `npm run dev`, tidak ikut build) yang membuat gambar kartu
 * dari model GLB asli. Latar, bintang, bracket, dan barcode berasal dari
 * tools/card-bg/*.svg. Semua teks digambar dengan font sans (Inter).
 *
 * Keluaran: cards/<id>.png (1000x1400) dan cards/thumb/<id>.webp (640x896).
 */
import { AmbientLight, DirectionalLight, Group, type Mesh, type Object3D, PerspectiveCamera, Scene, Box3, Vector3, WebGLRenderer } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CARDS } from '../src/data/cards';
import type { Card } from '../src/types/card';
import { assetUrl } from '../src/utils/asset-url';

const CARD_W = 1000;
const CARD_H = 1400;
const THUMB_W = 640;
const THUMB_H = 896;
const GL_SIZE = 1200;
const ART_SIZE = 600;
const ART_CENTER = { x: 500, y: 640 } as const;
const FOV = 28;

const SANS = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
const COLOR = { accent: '#d9f94b', text: '#f4f4f5', soft: '#8a8f98' } as const;

interface View {
  yaw: number;
  pitch: number;
  zoom: number;
}

/** Sudut awal per kartu. Atur lewat slider di halaman, nilai ini hanya titik mulai. */
const START_VIEW: Readonly<Record<string, View>> = {
  saturn: { yaw: 0, pitch: 14, zoom: 1 },
  rocket: { yaw: 30, pitch: 12, zoom: 1.05 },
  iss: { yaw: 30, pitch: 14, zoom: 1.05 },
};
const startView = (id: string): View => ({ ...(START_VIEW[id] ?? { yaw: 0, pitch: 0, zoom: 1 }) });

const BG_URLS = import.meta.glob<string>('./card-bg/*.svg', { query: '?url', import: 'default', eager: true });
const bgUrlOf = (card: Card): string | undefined =>
  BG_URLS[`./card-bg/${String(card.targetIndex).padStart(2, '0')}-${card.id}.svg`];

const gltfLoader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(assetUrl('draco/gltf/')));

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(GL_SIZE, GL_SIZE, false);
renderer.setClearColor(0x000000, 0);

const scene = new Scene();
scene.add(new AmbientLight(0xffffff, 1.0));
const key = new DirectionalLight(0xffffff, 2.8);
key.position.set(-3, 2.5, 4);
scene.add(key);
const rim = new DirectionalLight(0x9db8ff, 0.6);
rim.position.set(4, -1, -3);
scene.add(rim);

const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);

const degToRad = (deg: number): number => (deg * Math.PI) / 180;

/** Radius bola terkecil (berpusat di titik asal) yang memuat seluruh vertex model. */
function tightRadius(root: Object3D): number {
  root.updateMatrixWorld(true);
  const point = new Vector3();
  let max = 0;
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      max = Math.max(max, point.length());
    }
  });
  return max;
}

async function loadModel(card: Card): Promise<Group | null> {
  if (card.visual.type !== 'glb') return null;
  const gltf = await gltfLoader.loadAsync(assetUrl(card.visual.src));
  const model = gltf.scene;
  const [rx, ry, rz] = card.visual.rotationDeg ?? [0, 0, 0];
  model.rotation.set(degToRad(rx), degToRad(ry), degToRad(rz));
  model.position.sub(new Box3().setFromObject(model).getCenter(new Vector3()));

  const radius = tightRadius(model);
  if (radius === 0) throw new Error(`Model ${card.id} kosong`);
  const holder = new Group();
  holder.scale.setScalar(1 / radius);
  holder.add(model);
  return holder;
}

function renderModel(holder: Group, view: View): void {
  const pivot = new Group();
  pivot.rotation.set(degToRad(view.pitch), degToRad(view.yaw), 0, 'XYZ');
  pivot.add(holder);
  scene.add(pivot);

  camera.position.set(0, 0, 1 / Math.sin(degToRad(FOV / 2)) / view.zoom);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);

  scene.remove(pivot);
  pivot.remove(holder);
}

function drawText(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
  spacing = '0px',
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.letterSpacing = spacing;
  ctx.fillText(value, x, y);
}

function drawLabels(ctx: CanvasRenderingContext2D, card: Card): void {
  const serial = `#${String(card.targetIndex + 1).padStart(2, '0')} / ${String(CARDS.length).padStart(2, '0')}`;
  drawText(ctx, serial, 60, 190, `600 26px ${SANS}`, COLOR.accent, 'left', '1px');
  drawText(ctx, card.category.toUpperCase(), 940, 190, `500 22px ${SANS}`, COLOR.soft, 'right', '1.5px');
  drawText(ctx, card.name, 60, 1100, `700 92px ${SANS}`, COLOR.text, 'left', '-3px');

  card.facts.slice(0, 2).forEach((fact, i) => {
    const y = 1196 + i * 34;
    drawText(ctx, fact.label, 60, y, `400 24px ${SANS}`, COLOR.soft);
    drawText(ctx, fact.value, 940, y, `600 24px ${SANS}`, COLOR.text, 'right');
  });
  drawText(ctx, 'AstroCard AR', 840, 1326, `500 20px ${SANS}`, COLOR.soft, 'right', '0.5px');
}

interface Slot {
  readonly card: Card;
  readonly canvas: HTMLCanvasElement;
  readonly view: View;
  holder: Group | null;
  background: HTMLImageElement | null;
}

async function loadBackground(card: Card): Promise<HTMLImageElement> {
  const url = bgUrlOf(card);
  if (!url) throw new Error(`Latar kartu ${card.id} tidak ditemukan di tools/card-bg`);
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function drawCard(slot: Slot): void {
  const ctx = slot.canvas.getContext('2d');
  if (!ctx || !slot.background) return;
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.drawImage(slot.background, 0, 0, CARD_W, CARD_H);
  if (slot.holder) {
    renderModel(slot.holder, slot.view);
    ctx.drawImage(
      renderer.domElement,
      ART_CENTER.x - ART_SIZE / 2,
      ART_CENTER.y - ART_SIZE / 2,
      ART_SIZE,
      ART_SIZE,
    );
  }
  drawLabels(ctx, slot.card);
}

function slider(label: string, min: number, max: number, step: number, value: number, onInput: (next: number) => void): HTMLElement {
  const row = document.createElement('label');
  const name = document.createElement('span');
  name.textContent = label;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const out = document.createElement('output');
  out.textContent = String(value);
  input.addEventListener('input', () => {
    const next = Number(input.value);
    out.textContent = String(next);
    onInput(next);
  });
  row.append(name, input, out);
  return row;
}

function createSlot(card: Card, grid: HTMLElement): Slot {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const slot: Slot = { card, canvas, view: startView(card.id), holder: null, background: null };

  let queued = false;
  const redraw = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      drawCard(slot);
    });
  };

  const caption = document.createElement('figcaption');
  caption.textContent = `${card.name} (${card.id})`;
  const figure = document.createElement('figure');
  figure.append(
    canvas,
    caption,
    slider('Putar', -180, 180, 5, slot.view.yaw, (v) => { slot.view.yaw = v; redraw(); }),
    slider('Miring', -80, 80, 5, slot.view.pitch, (v) => { slot.view.pitch = v; redraw(); }),
    slider('Zoom', 0.5, 1.6, 0.05, slot.view.zoom, (v) => { slot.view.zoom = v; redraw(); }),
  );
  grid.append(figure);
  return slot;
}

/* ZIP tanpa kompresi (metode store): cukup untuk PNG/WebP yang sudah terkompresi. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of data) c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  readonly name: string;
  readonly data: Uint8Array;
}

function buildZip(entries: readonly ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const body: BlobPart[] = [];
  const directory: BlobPart[] = [];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let offset = 0;
  let directorySize = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const size = entry.data.length;
    const crc = crc32(entry.data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    body.push(local.buffer, name, entry.data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(12, time, true);
    central.setUint16(14, date, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, size, true);
    central.setUint32(24, size, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, name);

    offset += 30 + name.length + size;
    directorySize += 46 + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...directory, end.buffer], { type: 'application/zip' });
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Gagal membuat ${type}`));
          return;
        }
        void blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)));
      },
      type,
      quality,
    );
  });
}

async function exportZip(slots: readonly Slot[]): Promise<void> {
  const thumb = document.createElement('canvas');
  thumb.width = THUMB_W;
  thumb.height = THUMB_H;
  const thumbCtx = thumb.getContext('2d');
  if (!thumbCtx) throw new Error('Canvas 2D tidak tersedia');
  thumbCtx.imageSmoothingQuality = 'high';

  const entries: ZipEntry[] = [];
  for (const slot of slots) {
    drawCard(slot);
    entries.push({ name: `cards/${slot.card.id}.png`, data: await canvasBlob(slot.canvas, 'image/png') });
    thumbCtx.clearRect(0, 0, THUMB_W, THUMB_H);
    thumbCtx.drawImage(slot.canvas, 0, 0, THUMB_W, THUMB_H);
    entries.push({ name: `cards/thumb/${slot.card.id}.webp`, data: await canvasBlob(thumb, 'image/webp', 0.9) });
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(buildZip(entries));
  link.download = 'astrocard-kartu.zip';
  link.click();
  URL.revokeObjectURL(link.href);
}

async function main(): Promise<void> {
  const grid = document.getElementById('grid');
  const status = document.getElementById('status');
  const download = document.getElementById('download');
  if (!grid || !status || !(download instanceof HTMLButtonElement)) throw new Error('Elemen halaman tidak lengkap');

  // Font harus siap sebelum teks digambar ke canvas.
  await Promise.all(['400 24px Inter', '500 22px Inter', '600 26px Inter', '700 92px Inter'].map((font) => document.fonts.load(font)));

  const slots = [...CARDS].sort((a, b) => a.targetIndex - b.targetIndex).map((card) => createSlot(card, grid));
  let done = 0;
  for (const slot of slots) {
    try {
      slot.background = await loadBackground(slot.card);
      slot.holder = await loadModel(slot.card);
      drawCard(slot);
    } catch (error) {
      console.error(`Kartu ${slot.card.id} gagal dirender`, error);
      status.textContent = `Gagal pada ${slot.card.name}, lihat console.`;
      return;
    }
    done += 1;
    status.textContent = `Memuat ${done} dari ${slots.length}...`;
  }

  status.textContent = `${slots.length} kartu siap.`;
  download.disabled = false;
  download.addEventListener('click', () => {
    download.disabled = true;
    status.textContent = 'Menyusun ZIP...';
    exportZip(slots)
      .then(() => { status.textContent = 'ZIP terunduh. Ekstrak ke folder public/.'; })
      .catch((error: unknown) => {
        console.error(error);
        status.textContent = 'Gagal membuat ZIP, lihat console.';
      })
      .finally(() => { download.disabled = false; });
  });
}

void main();
