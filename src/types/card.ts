export interface Fact {
  readonly label: string;
  readonly value: string;
}

export interface SphereVisual {
  readonly type: 'sphere';
  readonly color: string;
  readonly texture?: string;
  readonly rings?: boolean;
  readonly unlit?: boolean;
  readonly tiltDeg?: number;
}

export interface GlbVisual {
  readonly type: 'glb';
  readonly src: string;
  readonly rotationDeg?: readonly [number, number, number];
}

export type CardVisual = SphereVisual | GlbVisual;

export interface Card {
  readonly id: string;
  readonly targetIndex: number;
  readonly name: string;
  readonly category: string;
  readonly image: string;
  readonly swatch: string;
  readonly visual: CardVisual;
  /** Penjelasan singkat dalam bahasa sederhana, tampil di panel AR dan koleksi. */
  readonly description: string;
  /** Satu fakta menarik, satu kalimat. */
  readonly didYouKnow: string;
  readonly facts: readonly Fact[];
}
