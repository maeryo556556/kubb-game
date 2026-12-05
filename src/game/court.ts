// Court layout in meters. The thrower stands behind the +Z baseline and throws toward -Z.

import type { RollModel } from './stages';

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
/** 0 throws first (先手), 1 second (後手). */
export type Team = 0 | 1;

export interface PieceSpec {
  id: string;
  kind: PieceKind;
  /** Whose baseline the piece starts on; null for the king. */
  team: Team | null;
  x: number;
  z: number;
}

/**
 * Starting layout, seen from team 0. The world is always kept in the frame of the team to throw,
 * so the thrower's own half is +Z and the half they throw at is -Z.
 */
export const PIECES: readonly PieceSpec[] = [
  ...BASELINE_XS.map((x, i) => ({ id: `a${i}`, kind: 'kubb' as const, team: 0 as const, x, z: PLAYER_BASELINE_Z })),
  ...BASELINE_XS.map((x, i) => ({ id: `b${i}`, kind: 'kubb' as const, team: 1 as const, x, z: TARGET_BASELINE_Z })),
  { id: 'king', kind: 'king', team: null, x: 0, z: 0 },
];

/** Hand height and how far behind the player's baseline the baton is held before a throw. */
export const HOLD = { y: 0.9, behind: 0.4 } as const;

export const THROW = {
  /** Furthest the thrower may step left or right along the baseline, meters. */
  maxStandX: COURT.width / 2 - 0.3,
  /** Max left/right aim, radians. */
  maxYaw: (25 * Math.PI) / 180,
  /** Launch elevation range, radians. Low skims the grass, high lobs. */
  minPitch: (0 * Math.PI) / 180,
  maxPitch: (45 * Math.PI) / 180,
  defaultPitch: (14 * Math.PI) / 180,
  minSpeed: 2,
  /**
   * Where a full-power throw first touches the grass, meters past the throwing line: just beyond the
   * far baseline, whatever the launch angle. Low throws need more speed to get there than lobs.
   */
  fullPowerReach: COURT.length + 1,
  /** Fastest any throw leaves the hand, m/s; enough for a flat 0° throw to reach `fullPowerReach`. */
  maxSpeed: 22,
  /** End-over-end spin, rad/s. */
  spin: 12,
} as const;

/**
 * Everything that decides a throw. `x` is where the thrower stands along the baseline (m),
 * `yaw` the left/right aim and `pitch` the launch elevation (rad), `power` in [0, 1].
 */
export interface Aim {
  x: number;
  yaw: number;
  pitch: number;
  power: number;
}

/** Starts in line with a kubb rather than the king, so a first throw straight ahead is not a foul. */
export const INITIAL_AIM: Aim = { x: 1, yaw: 0, pitch: THROW.defaultPitch, power: 0.6 };

/** How far a throw strays from what was meant. Each value is the largest error either way, drawn uniformly. */
export interface ThrowSpread {
  /** Left/right aim error, radians. */
  yaw: number;
  /** Power error, as a share of full power. */
  power: number;
  /** Launch angle error, radians. */
  pitch: number;
}

/**
 * A person's baton throws: enough that no two throws land alike, small enough that a good aim hits.
 * At full power a 1.5° yaw error puts the baton about 0.2 m to either side at the far baseline.
 */
export const PLAYER_SPREAD: ThrowSpread = { yaw: (1.5 * Math.PI) / 180, power: 0.025, pitch: (1.5 * Math.PI) / 180 };

/** `aim` as actually thrown: each of yaw, pitch and power off by up to `spread`, kept within range. */
export function scatter(aim: Aim, spread: ThrowSpread, random: () => number = Math.random): Aim {
  const off = (max: number) => (random() * 2 - 1) * max;
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    x: aim.x,
    yaw: clamp(aim.yaw + off(spread.yaw), -THROW.maxYaw, THROW.maxYaw),
    pitch: clamp(aim.pitch + off(spread.pitch), THROW.minPitch, THROW.maxPitch),
    power: clamp(aim.power + off(spread.power), 0, 1),
  };
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where the baton is held before a throw from stand position `x` on the throwing line at `lineZ`. */
export function throwOrigin(x: number, lineZ: number): Vec3 {
  return { x, y: HOLD.y, z: lineZ + HOLD.behind };
}

export const GRAVITY = 9.81;

/** Height above the grass at which the baton's tip can first touch it, from the hand. */
const DROP = HOLD.y - BATON.length / 2;

/**
 * Launch speed at full power for `pitch`: the speed whose drag-free arc from the hand comes down
 * `THROW.fullPowerReach` past the throwing line, up to `THROW.maxSpeed`. From y(x) = drop + x·tanθ −
 * g·x² / (2·v²·cos²θ) = 0 at the landing distance x.
 */
export function fullPowerSpeed(pitch: number): number {
  const x = THROW.fullPowerReach + HOLD.behind;
  const cos = Math.cos(pitch);
  const speed = (x / cos) * Math.sqrt(GRAVITY / (2 * (DROP + x * Math.tan(pitch))));
  return Math.min(THROW.maxSpeed, speed);
}

/** Power maps linearly from `THROW.minSpeed` to the full-power speed for the aim's launch angle. */
export function launchVelocity(aim: Aim): Vec3 {
  const speed = THROW.minSpeed + (fullPowerSpeed(aim.pitch) - THROW.minSpeed) * aim.power;
  const horizontal = speed * Math.cos(aim.pitch);
  return {
    x: horizontal * Math.sin(aim.yaw),
    y: speed * Math.sin(aim.pitch),
    z: -horizontal * Math.cos(aim.yaw),
  };
}

export interface Trajectory {
  /** Drag-free flight from the hand until the baton's tip can reach the ground. */
  flight: Vec3[];
  /** Estimated slide along the ground after landing, starting at the landing point. */
  roll: Vec3[];
  /** Seconds in the air, and sliding after landing. */
  flightTime: number;
  rollTime: number;
}

/**
 * Predicted path for the aim preview: the flight arc and a rough guide to the roll after it. After
 * landing the baton keeps a share of its horizontal speed that shrinks the steeper it comes down,
 * then decelerates like sliding friction; `roll` says how much for the ground it lands on.
 */
export function previewTrajectory(
  aim: Aim,
  lineZ: number,
  roll: RollModel,
  flightPoints = 24,
  rollPoints = 8,
): Trajectory {
  const v = launchVelocity(aim);
  const o = throwOrigin(aim.x, lineZ);
  const flightTime = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * DROP)) / GRAVITY;
  const flight = Array.from({ length: flightPoints }, (_, i) => {
    const t = (flightTime * (i + 1)) / flightPoints;
    return { x: o.x + v.x * t, y: o.y + v.y * t - 0.5 * GRAVITY * t * t, z: o.z + v.z * t };
  });

  const land = flight[flight.length - 1];
  const horizontal = Math.hypot(v.x, v.z);
  const impactVy = v.y - GRAVITY * flightTime;
  const steepness = Math.abs(impactVy) / Math.hypot(horizontal, impactVy);
  const slideSpeed = horizontal * roll.keep * (1 - steepness);
  const distance = (slideSpeed * slideSpeed) / (2 * roll.decel);
  const dir = { x: Math.sin(aim.yaw), z: -Math.cos(aim.yaw) };
  const slide = Array.from({ length: rollPoints + 1 }, (_, i) => {
    const d = (distance * i) / rollPoints;
    return { x: land.x + dir.x * d, y: 0, z: land.z + dir.z * d };
  });
  return { flight, roll: slide, flightTime, rollTime: slideSpeed / roll.decel };
}
