import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three';

import { GroundId } from '../game/stages';

/** Pixels on a side of a ground tile, and how many metres of ground one tile covers. */
const SIZE = 256;
export const TILE_METRES = 1.6;

/** A colour as 0–255 channels, nudged per pixel by the ground's pattern. */
type Rgb = [number, number, number];

/** Brightness offset (about −1…1) and tint for one pixel; `x`, `y` in pixels. */
type Pattern = (x: number, y: number, n: Noise) => { shade: number; tint?: Rgb; mix?: number };

/**
 * A tile of ground in `color`, procedurally drawn and seamless, so it can repeat across any plane.
 * The pattern decides what the ground looks like close up: blades of grass, sand ripples, snow
 * drifts and sparkle, clods and pebbles of soil.
 */
export function makeGroundTexture(ground: GroundId, color: string, repeatX: number, repeatY: number): DataTexture {
  const base = hexToRgb(color);
  const noise = new Noise(SEEDS[ground]);
  const pattern = PATTERNS[ground];
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const { shade, tint, mix = 0 } = pattern(x, y, noise);
      const i = (y * SIZE + x) * 4;
      for (let c = 0; c < 3; c++) {
        const tinted = tint ? base[c] * (1 - mix) + tint[c] * mix : base[c];
        data[i + c] = clamp(tinted * (1 + shade));
      }
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const SEEDS: Record<GroundId, number> = { grass: 11, sand: 23, snow: 37, soil: 51 };

const TAU = Math.PI * 2;

const PATTERNS: Record<GroundId, Pattern> = {
  // Patches of lighter and darker turf, crossed by short blades leaning every which way.
  grass: (x, y, n) => {
    const patches = n.fbm(x, y, 8, 3) * 0.22;
    const blades = n.blades(x, y) * 0.32;
    const yellow = Math.max(0, n.fbm(x + 91, y + 17, 4, 2) - 0.25);
    return { shade: patches + blades + n.grain(x, y) * 0.05, tint: [170, 165, 70], mix: yellow * 0.6 };
  },
  // Wind ripples that wander across the tile, with fine grains of lighter and darker sand.
  sand: (x, y, n) => {
    const wobble = n.fbm(x, y, 4, 2) * 18;
    const ripple = Math.sin((TAU * 9 * (y + wobble)) / SIZE);
    const crest = ripple * 0.07 + Math.max(0, ripple) ** 6 * 0.08;
    const grain = n.grain(x, y);
    const dark = grain < -0.85 ? -0.25 : 0;
    const light = grain > 0.9 ? 0.15 : 0;
    return { shade: crest + n.fbm(x, y, 16, 2) * 0.08 + grain * 0.05 + dark + light };
  },
  // Soft drifts shaded blue in their hollows, with crystals glinting on top.
  snow: (x, y, n) => {
    const drift = n.fbm(x, y, 4, 3);
    const hollow = Math.max(0, -drift);
    const sparkle = n.grain(x, y) > 0.96 ? 0.12 : 0;
    return { shade: drift * 0.05 - hollow * 0.06 + n.grain(x, y) * 0.015 + sparkle, tint: [150, 180, 225], mix: hollow * 0.5 };
  },
  // Packed earth in clods, with cracks between them and pebbles scattered over it.
  soil: (x, y, n) => {
    const clods = n.fbm(x, y, 16, 3) * 0.2;
    const crack = Math.max(0, 1 - Math.abs(n.fbm(x + 40, y + 70, 6, 2)) * 18) * -0.18;
    const pebble = n.pebbles(x, y);
    const grain = n.grain(x, y) * 0.07;
    if (pebble > 0) return { shade: pebble * 0.15 + grain, tint: [175, 165, 150], mix: 0.7 };
    return { shade: clods + crack + grain };
  },
};

/** Seeded, tileable noise over a SIZE × SIZE tile. */
class Noise {
  private readonly lattice: Float32Array;
  private readonly white: Float32Array;
  /** Blade strokes and pebbles, scattered once per tile. */
  private readonly bladeMap: Float32Array;
  private readonly pebbleMap: Float32Array;

  constructor(seed: number) {
    const random = mulberry32(seed);
    this.lattice = Float32Array.from({ length: SIZE * SIZE }, () => random() * 2 - 1);
    this.white = Float32Array.from({ length: SIZE * SIZE }, () => random() * 2 - 1);
    this.bladeMap = new Float32Array(SIZE * SIZE);
    for (let k = 0; k < 9000; k++) {
      const angle = Math.PI / 2 + (random() - 0.5) * 1.4;
      const length = 4 + random() * 7;
      const value = random() * 2 - 1;
      let px = random() * SIZE;
      let py = random() * SIZE;
      for (let s = 0; s < length; s++) {
        this.bladeMap[wrap(Math.round(py)) * SIZE + wrap(Math.round(px))] = value * (1 - s / (length * 1.5));
        px += Math.cos(angle);
        py -= Math.sin(angle);
      }
    }
    this.pebbleMap = new Float32Array(SIZE * SIZE);
    for (let k = 0; k < 70; k++) {
      const cx = random() * SIZE;
      const cy = random() * SIZE;
      const r = 1.2 + random() * 2.8;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const d = Math.hypot(dx, dy) / r;
          // Lit from one side: brighter on top, darker underneath.
          if (d < 1) this.pebbleMap[wrap(Math.round(cy + dy)) * SIZE + wrap(Math.round(cx + dx))] = 0.3 - dy / r - d * 0.3;
        }
      }
    }
  }

  /** −1…1 per pixel. */
  grain(x: number, y: number): number {
    return this.white[y * SIZE + x];
  }

  blades(x: number, y: number): number {
    return this.bladeMap[y * SIZE + x];
  }

  /** Lit side of a pebble (positive) or its shadow (negative); 0 off every pebble. */
  pebbles(x: number, y: number): number {
    return this.pebbleMap[y * SIZE + x];
  }

  /** Smooth value noise with `cells` lattice cells across the tile, summed over `octaves`; about −1…1. */
  fbm(x: number, y: number, cells: number, octaves: number): number {
    let sum = 0;
    let amplitude = 1;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
      sum += this.value(x, y, cells << o) * amplitude;
      total += amplitude;
      amplitude *= 0.5;
    }
    return sum / total;
  }

  private value(x: number, y: number, cells: number): number {
    const fx = ((x / SIZE) * cells) % cells;
    const fy = ((y / SIZE) * cells) % cells;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const at = (i: number, j: number) => this.lattice[(j % cells) * SIZE + (i % cells)];
    const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
    const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE;
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

function hexToRgb(hex: string): Rgb {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
