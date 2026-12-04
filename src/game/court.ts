// Court layout in meters. The thrower stands behind the +Z baseline and throws toward -Z.

export const COURT = {
  width: 5,
  length: 8,
} as const;

export const KUBB_SIZE = { w: 0.07, h: 0.15, d: 0.07 } as const;
export const KING_SIZE = { w: 0.09, h: 0.3, d: 0.09 } as const;
export const BATON = { radius: 0.022, length: 0.3 } as const;

export const BATONS_PER_TURN = 6;

export const PLAYER_BASELINE_Z = COURT.length / 2;
export const TARGET_BASELINE_Z = -COURT.length / 2;

const BASELINE_XS = [-2, -1, 0, 1, 2];

export type PieceKind = 'kubb' | 'king';
export type Side = 'player' | 'target';

export interface PieceSpec {
  id: string;
  kind: PieceKind;
  side: Side | null;
  x: number;
  z: number;
}

export const PIECES: readonly PieceSpec[] = [
  ...BASELINE_XS.map((x, i) => ({
    id: `target-${i}`,
    kind: 'kubb' as const,
    side: 'target' as const,
    x,
    z: TARGET_BASELINE_Z,
  })),
  ...BASELINE_XS.map((x, i) => ({
    id: `player-${i}`,
    kind: 'kubb' as const,
    side: 'player' as const,
    x,
    z: PLAYER_BASELINE_Z,
  })),
  { id: 'king', kind: 'king', side: null, x: 0, z: 0 },
];

/** Where the baton is held before a throw: just behind the player's baseline, at hand height. */
export const THROW_ORIGIN = { x: 0, y: 0.9, z: PLAYER_BASELINE_Z + 0.4 } as const;

export const THROW = {
  /** Max left/right aim, radians. */
  maxYaw: (25 * Math.PI) / 180,
  /** Launch elevation, radians. */
  pitch: (14 * Math.PI) / 180,
  minSpeed: 4,
  maxSpeed: 12,
  /** End-over-end spin, rad/s. */
  spin: 12,
} as const;

/** Aim is left/right in [-1, 1] and power in [0, 1]. */
export interface Aim {
  yaw: number;
  power: number;
}

export function launchVelocity(aim: Aim): { x: number; y: number; z: number } {
  const yaw = aim.yaw * THROW.maxYaw;
  const speed = THROW.minSpeed + (THROW.maxSpeed - THROW.minSpeed) * aim.power;
  const horizontal = speed * Math.cos(THROW.pitch);
  return {
    x: horizontal * Math.sin(yaw),
    y: speed * Math.sin(THROW.pitch),
    z: -horizontal * Math.cos(yaw),
  };
}

export const GRAVITY = 9.81;

/** Drag-free flight path from the throw origin until the baton's tip can reach the ground, for the aim preview. */
export function previewArc(aim: Aim, points = 24): { x: number; y: number; z: number }[] {
  const v = launchVelocity(aim);
  const o = THROW_ORIGIN;
  const drop = o.y - BATON.length / 2;
  const flightTime = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * drop)) / GRAVITY;
  return Array.from({ length: points }, (_, i) => {
    const t = (flightTime * (i + 1)) / points;
    return { x: o.x + v.x * t, y: o.y + v.y * t - 0.5 * GRAVITY * t * t, z: o.z + v.z * t };
  });
}
