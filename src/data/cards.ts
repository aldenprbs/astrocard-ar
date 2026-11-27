import type { Card, CardVisual, Fact } from '../types/card';
import raw from './cards.json';

type Rec = Record<string, unknown>;

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(where: string, reason: string): never {
  throw new Error(`cards.json ${where}: ${reason}`);
}

function str(rec: Rec, key: string, where: string): string {
  const value = rec[key];
  if (typeof value !== 'string' || value.length === 0) {
    fail(where, `"${key}" harus berupa teks tidak kosong`);
  }
  return value;
}

function optNumber(rec: Rec, key: string, where: string): number | undefined {
  const value = rec[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(where, `"${key}" harus berupa angka`);
  }
  return value;
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((n) => typeof n === 'number');
}

function parseRotation(value: unknown, where: string): readonly [number, number, number] | undefined {
  if (value === undefined) return undefined;
  if (!isNumberArray(value) || value.length !== 3) {
    fail(where, '"rotationDeg" harus berupa [x, y, z] dalam derajat');
  }
  const [x = 0, y = 0, z = 0] = value;
  return [x, y, z];
}

function parseVisual(value: unknown, where: string): CardVisual {
  if (!isRec(value)) fail(where, '"visual" harus berupa objek');
  const type = str(value, 'type', where);
  if (type === 'glb') {
    return { type: 'glb', src: str(value, 'src', where), rotationDeg: parseRotation(value['rotationDeg'], where) };
  }
  if (type === 'sphere') {
    const texture = value['texture'];
    return {
      type: 'sphere',
      color: str(value, 'color', where),
      texture: typeof texture === 'string' ? texture : undefined,
      rings: value['rings'] === true,
      unlit: value['unlit'] === true,
      tiltDeg: optNumber(value, 'tiltDeg', where),
    };
  }
  return fail(where, `tipe visual tidak dikenal: "${type}"`);
}

function parseFacts(value: unknown, where: string): Fact[] {
  if (!Array.isArray(value) || value.length === 0) fail(where, '"facts" harus berisi minimal satu item');
  return value.map((item: unknown, i) => {
    if (!isRec(item)) fail(where, `facts[${i}] harus berupa objek`);
    return { label: str(item, 'label', `${where}.facts[${i}]`), value: str(item, 'value', `${where}.facts[${i}]`) };
  });
}

function parseCard(value: unknown, index: number): Card {
  const where = `[${index}]`;
  if (!isRec(value)) fail(where, 'item harus berupa objek');
  const targetIndex = value['targetIndex'];
  if (typeof targetIndex !== 'number' || !Number.isInteger(targetIndex) || targetIndex < 0) {
    fail(where, '"targetIndex" harus berupa bilangan bulat >= 0');
  }
  return {
    id: str(value, 'id', where),
    targetIndex,
    name: str(value, 'name', where),
    category: str(value, 'category', where),
    image: str(value, 'image', where),
    swatch: str(value, 'swatch', where),
    visual: parseVisual(value['visual'], where),
    summary: str(value, 'summary', where),
    description: str(value, 'description', where),
    didYouKnow: str(value, 'didYouKnow', where),
    facts: parseFacts(value['facts'], where),
    narration: str(value, 'narration', where),
    audio: str(value, 'audio', where),
  };
}

export function parseCards(input: unknown): readonly Card[] {
  if (!Array.isArray(input)) fail('', 'isi file harus berupa array');
  const cards = input.map(parseCard);
  const ids = new Set<string>();
  const targets = new Set<number>();
  for (const card of cards) {
    if (ids.has(card.id)) fail(card.id, 'id duplikat');
    if (targets.has(card.targetIndex)) fail(card.id, `targetIndex ${card.targetIndex} duplikat`);
    ids.add(card.id);
    targets.add(card.targetIndex);
  }
  return cards;
}

export const CARDS: readonly Card[] = parseCards(raw);
