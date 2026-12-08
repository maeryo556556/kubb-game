// Proportions shared by every thrower model, in metres, feet at the origin, facing -Z.

import { BodyShape } from '../../game/characters';

export const LEG = { radius: 0.065, length: 0.55, spread: 0.09 } as const;
/** The leg bends at the knee: the shin from the ankle up to it, this long. */
export const SHIN = 0.3;
export const TORSO = { bottom: LEG.length, height: 0.55 } as const;
export const SHOULDER_Y = TORSO.bottom + TORSO.height - 0.06;
export const ARM = { radius: 0.045, length: 0.4, hand: 0.06 } as const;
export const HEAD = { radius: 0.17, y: TORSO.bottom + TORSO.height + 0.17 } as const;

/** Half the torso's width at the shoulders, per body shape. */
export const HALF_WIDTH: Record<BodyShape, number> = { barrel: 0.22, block: 0.21, slim: 0.16, round: 0.24 };

/**
 * How far in front of the body's axis the torso's surface is at height `y` (absolute, within the
 * torso), as a positive distance. The back is the same distance behind. Used to put things on the chest.
 */
export function torsoDepth(body: BodyShape, y: number): number {
  const half = HALF_WIDTH[body];
  // -1 at the bottom of the torso, 1 at the top.
  const t = Math.min(1, Math.max(-1, (y - TORSO.bottom - TORSO.height / 2) / (TORSO.height / 2)));
  const along = (bottom: number, top: number) => bottom + ((top - bottom) * (t + 1)) / 2;
  switch (body) {
    case 'barrel':
      return along(half * 1.15, half * 0.9) * 0.8;
    case 'block':
      return 0.13;
    case 'slim':
      return along(half * 0.8, half);
    case 'round':
      return half * 0.85 * Math.sqrt(1 - t * t);
  }
}
