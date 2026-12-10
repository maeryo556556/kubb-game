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

/**
 * The stakes marking the court: one at each corner and one at each end of the centre line. The layout is
 * symmetric, so these are the same spots in either team's frame.
 */
export const STAKES: readonly { x: number; z: number }[] = [-1, 1].flatMap((sx) =>
  [-1, 0, 1].map((sz) => ({ x: (sx * COURT.width) / 2, z: (sz * COURT.length) / 2 })),
);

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

/**
 * Where the opponent's baseline kubbs start, in the thrower's frame. The baseline is symmetric about the
 * centre, so these are the same spots whichever team throws, and they stay put however the kubbs fall or slide.
 */
export const TARGET_BASELINE_SPOTS: readonly { x: number; z: number }[] = BASELINE_XS.map((x) => ({
  x,
  z: TARGET_BASELINE_Z,
}));

/** Hand height standing, and how far behind the player's baseline the baton is held before a throw. */
export const HOLD = { y: 0.9, behind: 0.4 } as const;

/** What leaves the hand: a baton, or a kubb thrown in. */
export type Projectile = 'baton' | 'kubb';

/**
 * How a baton thrower crouches for a soft throw (issue #88). At or below `deepPower` they crouch fully and let
 * go `drop` m lower than standing; at or above `standPower` they stand. In between the crouch eases smoothly.
 */
export const CROUCH = { drop: 0.35, deepPower: 0.25, standPower: 0.7 } as const;

/**
 * How far the thrower crouches for a throw of `projectile` at `power`, from 0 standing to 1 fully crouched.
 * Only batons are thrown crouched: a kubb is thrown in standing, whatever the power.
 */
export function crouchFor(power: number, projectile: Projectile): number {
  if (projectile === 'kubb') return 0;
  const t = Math.min(1, Math.max(0, (CROUCH.standPower - power) / (CROUCH.standPower - CROUCH.deepPower)));
  return t * t * (3 - 2 * t);
}

/** Height of the hand at release for a thrower crouched by `crouch` (0 standing, 1 fully crouched), m. */
export function releaseHeight(crouch: number): number {
  return HOLD.y - CROUCH.drop * crouch;
}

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
  /**
   * The furthest a throw strays, as a share of the values above; 1 when left out. Whatever it is, a throw
   * strays half the way on average: below 1 the misses bunch up short of it, above 1 they bunch near the aim.
   */
  tail?: number;
}

/**
 * A person's baton throws. Tuned in the headless physics (issue #79) so that a baton aimed exactly at
 * one of the opponent's base kubbs fells it about 30% of the time; see accuracy.test.ts.
 * At full power a 1° yaw error puts the baton about 0.13 m to either side at the far baseline.
 */
export const PLAYER_SPREAD: ThrowSpread = { yaw: (1.29 * Math.PI) / 180, power: 0.0194, pitch: (1.29 * Math.PI) / 180 };

/** How far into its spread each of yaw, pitch and power is thrown, each in [-1, 1]. */
export interface SpreadShare {
  yaw: number;
  pitch: number;
  power: number;
}

/** `aim` off by `share` of `spread` in each of yaw, pitch and power, kept within range. */
export function offsetAim(aim: Aim, spread: ThrowSpread, share: SpreadShare): Aim {
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    x: aim.x,
    yaw: clamp(aim.yaw + share.yaw * spread.yaw, -THROW.maxYaw, THROW.maxYaw),
    pitch: clamp(aim.pitch + share.pitch * spread.pitch, THROW.minPitch, THROW.maxPitch),
    power: clamp(aim.power + share.power * spread.power, 0, 1),
  };
}

/**
 * One share of the spread, in [-tail, tail]: |share| is `tail` · u^(2·tail − 1) for u uniform in [0, 1], whose
 * mean is 1/2 for every tail. A tail of 1 is the uniform draw in [-1, 1].
 */
export function spreadShare(tail: number, random: () => number): number {
  const off = random() * 2 - 1;
  return Math.sign(off) * tail * Math.abs(off) ** (2 * tail - 1);
}

/** `aim` as actually thrown: each of yaw, pitch and power off by up to `spread`, kept within range. */
export function scatter(aim: Aim, spread: ThrowSpread, random: () => number = Math.random): Aim {
  const tail = spread.tail ?? 1;
  const off = () => spreadShare(tail, random);
  return offsetAim(aim, spread, { yaw: off(), pitch: off(), power: off() });
}

/**
 * A baton that slips from the hand (issues #195, #209): it leaves at a launch angle of its own, whatever was
 * aimed, but always forward: toward the king give or take `spread`, and never further than `maxYaw` from
 * straight ahead. It comes down short of or past the king's line by `reach`, a share of the way there, mostly
 * short, so it strikes the king only now and then (issue #230): about 3% of slips from the baseline and under 10%
 * from an advantage line, as `scripts/slip-king.ts` measures.
 */
export const SLIP = {
  /** Furthest left or right of the line to the king, radians; most slips go much closer to it. */
  spread: (25 * Math.PI) / 180,
  /** Furthest left or right of straight ahead, radians, wherever the king is: never sideways. */
  maxYaw: (30 * Math.PI) / 180,
  pitch: { min: (8 * Math.PI) / 180, max: (35 * Math.PI) / 180 },
  /** Where it first touches the grass, as a share of the way from the hand to the king's line. */
  reach: { min: 0.45, max: 1.05 },
} as const;

/**
 * `aim` as it goes once the baton slips, thrown from the line at `lineZ` with the king at `king`: from where the
 * thrower stands, toward the king off by an angle `random` picks, with the power that brings it down `random`'s
 * share of `SLIP.reach` of the way to the king's line.
 */
export function slipAim(
  aim: Aim,
  lineZ: number,
  king: { x: number; z: number },
  random: () => number = Math.random,
): Aim {
  const between = (range: { min: number; max: number }) => range.min + random() * (range.max - range.min);
  const hand = handSpot(aim.x, lineZ);
  const toKing = Math.atan2(king.x - hand.x, hand.z - king.z);
  const off = (random() + random() - 1) * SLIP.spread;
  const yaw = Math.min(SLIP.maxYaw, Math.max(-SLIP.maxYaw, toKing + off));
  const pitch = between(SLIP.pitch);
  const distance = ((hand.z - king.z) / Math.cos(yaw)) * between(SLIP.reach);
  return { x: aim.x, yaw, pitch, power: powerFor(distance, { x: aim.x, yaw, pitch, power: 0 }, lineZ) };
}

/** The power, in [0, 1], at which a baton thrown otherwise as `aim` first comes down `distance` from the hand. */
function powerFor(distance: number, aim: Aim, lineZ: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 30; i++) {
    const power = (low + high) / 2;
    if (throwDistance({ ...aim, power }, lineZ, 'baton') < distance) low = power;
    else high = power;
  }
  return (low + high) / 2;
}

/** Horizontal distance from the hand to where `aim` thrown with `projectile` first comes down, m. */
export function throwDistance(aim: Aim, lineZ: number, projectile: Projectile): number {
  const o = handSpot(aim.x, lineZ);
  const [land] = flightArc(aim, lineZ, projectile, 1);
  return Math.hypot(land.x - o.x, land.z - o.z);
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where on the grass the hand is over before a throw from stand position `x` on the throwing line at `lineZ`. */
export function handSpot(x: number, lineZ: number): { x: number; z: number } {
  return { x, z: lineZ + HOLD.behind };
}

/** Where the hand lets go of a throw from stand position `x` on the line at `lineZ`, crouched by `crouch`. */
export function throwOrigin(x: number, lineZ: number, crouch: number): Vec3 {
  return { ...handSpot(x, lineZ), y: releaseHeight(crouch) };
}

/** Where the hand lets go of `aim` thrown with `projectile`, crouched as its power calls for. */
export function releasePoint(aim: Aim, lineZ: number, projectile: Projectile): Vec3 {
  return throwOrigin(aim.x, lineZ, crouchFor(aim.power, projectile));
}

export const GRAVITY = 9.81;

/** Height above the grass at which the baton's tip can first touch it, from a hand at `y`. */
function dropFrom(y: number): number {
  return y - BATON.length / 2;
}

/**
 * Launch speed at full power for `pitch`: the speed whose drag-free arc from the standing hand comes down
 * `THROW.fullPowerReach` past the throwing line, up to `THROW.maxSpeed`. From y(x) = drop + x·tanθ −
 * g·x² / (2·v²·cos²θ) = 0 at the landing distance x.
 */
export function fullPowerSpeed(pitch: number): number {
  const x = THROW.fullPowerReach + HOLD.behind;
  const cos = Math.cos(pitch);
  const speed = (x / cos) * Math.sqrt(GRAVITY / (2 * (dropFrom(HOLD.y) + x * Math.tan(pitch))));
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

/** Seconds from a hand at height `y` until the baton's tip can first touch the grass, for launch velocity `v`. */
function timeAloft(v: Vec3, y: number): number {
  return (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * dropFrom(y))) / GRAVITY;
}

/**
 * `points` evenly timed points of the drag-free flight of `projectile` from the hand, the last where it comes
 * down. The hand lets go where `releasePoint` says, so soft baton throws start low.
 */
export function flightArc(aim: Aim, lineZ: number, projectile: Projectile, points: number): Vec3[] {
  const v = launchVelocity(aim);
  const o = releasePoint(aim, lineZ, projectile);
  const flightTime = timeAloft(v, o.y);
  return Array.from({ length: points }, (_, i) => {
    const t = (flightTime * (i + 1)) / points;
    return { x: o.x + v.x * t, y: o.y + v.y * t - 0.5 * GRAVITY * t * t, z: o.z + v.z * t };
  });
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
  projectile: Projectile,
  roll: RollModel,
  flightPoints = 24,
  rollPoints = 8,
): Trajectory {
  const v = launchVelocity(aim);
  const flightTime = timeAloft(v, releasePoint(aim, lineZ, projectile).y);
  const flight = flightArc(aim, lineZ, projectile, flightPoints);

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

/**
 * Where a scattered throw can come down, as an ellipse on the grass: centred at (`x`, `z`), with
 * half-lengths `along` the aim (turned `yaw` from -Z) and `across` it.
 */
export interface LandingArea {
  x: number;
  z: number;
  yaw: number;
  along: number;
  across: number;
}

/**
 * What to draw on a held throw: the full arc, landing and roll. An arc with a `spread` also shows the
 * band the throw may stray within and the area it may land in; one without is drawn as exact.
 */
export type Preview = { aim: Aim; spread: ThrowSpread | null };

/** What a throw with `spread` may do: the band its flight may take, and where it may land. */
export interface SpreadPreview {
  /** The flight arcs at the left and right edges of the yaw spread, each starting at the hand. */
  left: Vec3[];
  right: Vec3[];
  landing: LandingArea;
}

const SHARES = [-1, 0, 1] as const;

/**
 * The spread of a baton `aim` thrown with `spread`, for the aim preview. The band's edges are the flights
 * turned fully left and right. The landing ellipse is fitted to the landings of every throw off by
 * -1, 0 or 1 of the spread's furthest reach (the spread times its tail) in each of yaw, pitch and power,
 * measured along and across the aim; it is the ellipse through the corners of their bounding box, so it
 * holds every landing between them. Each throw lets go as low as its own power crouches the thrower.
 */
export function spreadPreview(aim: Aim, lineZ: number, spread: ThrowSpread, flightPoints: number): SpreadPreview {
  const o = releasePoint(aim, lineZ, 'baton');
  const tail = spread.tail ?? 1;
  const widest = { yaw: spread.yaw * tail, pitch: spread.pitch * tail, power: spread.power * tail };
  const edge = (yaw: number) => [
    o,
    ...flightArc(offsetAim(aim, widest, { yaw, pitch: 0, power: 0 }), lineZ, 'baton', flightPoints),
  ];

  const dir = { x: Math.sin(aim.yaw), z: -Math.cos(aim.yaw) };
  let minAlong = Infinity;
  let maxAlong = -Infinity;
  let minAcross = Infinity;
  let maxAcross = -Infinity;
  for (const yaw of SHARES) {
    for (const pitch of SHARES) {
      for (const power of SHARES) {
        const [land] = flightArc(offsetAim(aim, widest, { yaw, pitch, power }), lineZ, 'baton', 1);
        const dx = land.x - o.x;
        const dz = land.z - o.z;
        const along = dx * dir.x + dz * dir.z;
        const across = dx * -dir.z + dz * dir.x;
        minAlong = Math.min(minAlong, along);
        maxAlong = Math.max(maxAlong, along);
        minAcross = Math.min(minAcross, across);
        maxAcross = Math.max(maxAcross, across);
      }
    }
  }
  const midAlong = (minAlong + maxAlong) / 2;
  const midAcross = (minAcross + maxAcross) / 2;
  return {
    left: edge(-1),
    right: edge(1),
    landing: {
      x: o.x + dir.x * midAlong - dir.z * midAcross,
      z: o.z + dir.z * midAlong + dir.x * midAcross,
      yaw: aim.yaw,
      along: (Math.SQRT2 * (maxAlong - minAlong)) / 2,
      across: (Math.SQRT2 * (maxAcross - minAcross)) / 2,
    },
  };
}
