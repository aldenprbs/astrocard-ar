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
  /** Satu sampai dua kalimat untuk bottom sheet AR. Dijaga pendek agar sheet tidak melewati 30% layar. */
  readonly summary: string;
  /** Penjelasan lengkap dalam bahasa sederhana, tampil di popup detail. */
  readonly description: string;
  /** Satu fakta menarik, satu kalimat. */
  readonly didYouKnow: string;
  readonly facts: readonly Fact[];
  /** Naskah suara. Sumber teks ElevenLabs dan bahan suara bawaan perangkat saat file audio belum ada. */
  readonly narration: string;
  /** Path file audio narasi relatif terhadap public/. */
  readonly audio: string;
}
