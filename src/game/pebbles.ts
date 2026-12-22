// Pebbles on the court (issue #103): small stones fixed in the ground that a baton or a kubb can strike.

import { COURT, PIECES } from './court';

export interface Pebble {
  x: number;
  z: number;
  /** Radius of the stone, m. Most of it lies above the ground; see `PEBBLE.sunk`. */
  radius: number;
  /** Shapes the stone's irregular outline, so no two look alike. */
  seed: number;
}

export const PEBBLE = {
  /** Pebbles a match is played with: each match draws `fewest` to `most`, every count as likely. */
  fewest: 2,
  most: 6,
  minRadius: 0.035,
  maxRadius: 0.06,
  /** How deep the stone's centre lies under the ground, as a share of its radius. */
  sunk: 0.25,
  /** Least distance from a pebble's centre to the court's lines, m. */
  edge: 0.3,
  /** Least distance from a pebble's centre to where a kubb or the king starts, m. */
  pieceGap: 0.4,
  /** Least distance between two pebbles' centres, m. */
  apart: 0.5,
} as const;

/** Tries to find room for one pebble before giving up on it. Room is plentiful, so this never runs out in practice. */
const TRIES = 100;

/**
 * The pebbles for one match: `PEBBLE.fewest` to `PEBBLE.most` of them, each at a random spot inside the court and clear of
 * the court's lines, of every piece's starting spot and of each other. The court and starting layout are
 * symmetric about the centre, so the same pebbles serve whichever team's frame they are laid out in.
 */
export function scatterPebbles(random: () => number = Math.random): Pebble[] {
  const count = PEBBLE.fewest + Math.floor(random() * (PEBBLE.most - PEBBLE.fewest + 1));
  const halfW = COURT.width / 2 - PEBBLE.edge;
  const halfL = COURT.length / 2 - PEBBLE.edge;
  const pebbles: Pebble[] = [];
  for (let i = 0; i < count; i++) {
    for (let t = 0; t < TRIES; t++) {
      const x = (random() * 2 - 1) * halfW;
      const z = (random() * 2 - 1) * halfL;
      const clear =
        PIECES.every((p) => Math.hypot(p.x - x, p.z - z) >= PEBBLE.pieceGap) &&
        pebbles.every((p) => Math.hypot(p.x - x, p.z - z) >= PEBBLE.apart);
      if (!clear) continue;
      const radius = PEBBLE.minRadius + random() * (PEBBLE.maxRadius - PEBBLE.minRadius);
      pebbles.push({ x, z, radius, seed: random() });
      break;
    }
  }
  return pebbles;
}
