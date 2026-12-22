// The computer opponent: decides each throw from the field as it stands, then throws it with the same
// Aim a person would set, so it plays by the same physics and rules.

import { Aim, COURT, Preview, Projectile, THROW, ThrowSpread, handSpot, previewTrajectory, scatter } from './court';
import type { Match } from './Match';
import { PENALTY_CLEARANCE, Spot, nextTargets } from './rules';
import type { RollModel } from './stages';

const DEG = Math.PI / 180;

/** How far a CPU's throw strays from what it meant. */
export const CPU_NORMAL: ThrowSpread = { yaw: 1.2 * DEG, power: 0.02, pitch: 1 * DEG };

/** How strong the computer opponent is (issue #377): the player picks in settings, normal is the old CPU. */
export type CpuDifficulty = 'weak' | 'normal' | 'strong';

export const CPU_DIFFICULTIES: readonly CpuDifficulty[] = ['weak', 'normal', 'strong'];

/**
 * How far each difficulty's throw strays (issue #377). Weak strays about twice as far as normal, so it
 * misses often enough for a beginner to win; strong strays about half as far, so its aim is hard to beat.
 * The same spread covers inkast kubbs, so a weak CPU also throws them in loosely.
 */
export const CPU_SPREAD: Record<CpuDifficulty, ThrowSpread> = {
  weak: { yaw: 2.6 * DEG, power: 0.045, pitch: 2.2 * DEG },
  normal: CPU_NORMAL,
  strong: { yaw: 0.55 * DEG, power: 0.009, pitch: 0.45 * DEG },
};

/** The game's default launch angle; in simulation it hits kubbs at every distance on the court. */
const BATON_PITCH = 14 * DEG;
/** Where a baton should first touch the grass: just short of the target, so it strikes on landing. */
const BATON_SHORT = 0.05;
/** Keeps a baton's line this far from the king until the king is the target. */
const KING_CLEARANCE = 0.45;
/** Inkast kubbs go this deep into the opponent half: inside it, close to the centre line. */
const INKAST_Z = { min: -1.6, max: -0.7 };
const INKAST_MAX_X = 1.8;
/** Inkast kubbs stay clear of the king's file so batons aimed at them need not pass close to it. */
const INKAST_KING_GAP = 0.6;
const INKAST_PITCH = 25 * DEG;
const STAND_STEP = 0.1;

type Random = () => number;

/** A throw the CPU is about to make: the `aim` it throws, and what is shown of it beforehand. */
export interface CpuThrow {
  aim: Aim;
  /**
   * A baton's is the throw it meant, with the band and area its spread covers, as a person's pull shows
   * (issue #193); an inkast kubb's is the exact arc of `aim`, as a person's is.
   */
  preview: Preview;
}

/**
 * The throw the side to move makes next: an inkast kubb or a baton, as `match.throwing` says. `skill` is how
 * far a standard thrower strays; a baton strays by that as the thrower's ratings change it, as a person's does.
 */
export function planThrow(match: Match, skill: ThrowSpread = CPU_NORMAL, random: Random = Math.random): CpuThrow {
  const lineZ = match.world.throwLine;
  if (match.throwing === 'inkast') {
    const aim = scatter(planInkast(lineZ, match.world.roll, random), skill, random);
    return { aim, preview: { aim, spread: null } };
  }
  const intended = planBaton(match, lineZ);
  const spread = match.throwSpread(intended, skill);
  return { aim: scatter(intended, spread, random), preview: { aim: intended, spread } };
}

interface Stand {
  x: number;
  yaw: number;
  /** How far the baton's line passes from the king; Infinity when the king is the target. */
  clearance: number;
}

/**
 * Field kubbs come first, since base kubbs do not count while one stands, and the king once every kubb
 * is down. Of those, the nearest one whose line keeps clear of the king; failing that, the safest line.
 */
function planBaton(match: Match, lineZ: number): Aim {
  const { rules, world } = match;
  const king = world.positionOf('king');
  const pick = nextTargets(rules);
  const kingTargeted = pick[0] === 'king';
  const choices = pick.map((id) => world.positionOf(id)).map((spot) => ({
    spot,
    stand: standFor(spot, lineZ, kingTargeted ? null : king),
  }));
  const safe = choices.filter((c) => c.stand.clearance >= KING_CLEARANCE);
  const { spot, stand } =
    safe.length > 0
      ? safe.reduce((a, b) => (b.spot.z > a.spot.z ? b : a))
      : choices.reduce((a, b) => (b.stand.clearance > a.stand.clearance ? b : a));
  return batonAim(spot, stand, lineZ, world.ground.roll);
}

/**
 * The exact baton throw at kubb `id`, as the CPU would make it if that kubb were its pick: stood to
 * keep clear of the king, power to land just short of it. No spread is applied.
 */
export function aimAtKubb(match: Match, id: string): Aim {
  const { world } = match;
  const lineZ = world.throwLine;
  const spot = world.positionOf(id);
  return batonAim(spot, standFor(spot, lineZ, world.positionOf('king')), lineZ, world.ground.roll);
}

function batonAim(spot: Spot, stand: Stand, lineZ: number, roll: RollModel): Aim {
  const o = handSpot(stand.x, lineZ);
  const distance = Math.hypot(spot.x - o.x, spot.z - o.z) - BATON_SHORT;
  const aim = { x: stand.x, yaw: stand.yaw, pitch: BATON_PITCH };
  return { ...aim, power: powerFor(aim, lineZ, 'baton', roll, distance, 'landing') };
}

/**
 * Where to stand to hit `target`: as square-on as possible while the line keeps KING_CLEARANCE from
 * the king, or the line furthest from it when none does. `king` is null when the king is the target.
 */
function standFor(target: Spot, lineZ: number, king: Spot | null): Stand {
  let best: Stand = { x: 0, yaw: 0, clearance: -Infinity };
  const rank = (s: Stand) => [Math.min(s.clearance, KING_CLEARANCE), -Math.abs(s.x - target.x)];
  for (let x = -THROW.maxStandX; x <= THROW.maxStandX + 1e-9; x += STAND_STEP) {
    const o = handSpot(x, lineZ);
    const yaw = Math.atan2(target.x - o.x, o.z - target.z);
    if (Math.abs(yaw) > THROW.maxYaw) continue;
    const stand = { x, yaw, clearance: king ? distanceToSegment(king, o, target) : Infinity };
    const [c, near] = rank(stand);
    const [bestC, bestNear] = rank(best);
    if (c > bestC || (c === bestC && near > bestNear)) best = stand;
  }
  return best;
}

/** Where the CPU wants an inkast kubb it throws in: what it aims the throw at. */
export function planPlacement(random: Random = Math.random): Spot {
  const side = random() < 0.5 ? -1 : 1;
  return {
    x: side * (INKAST_KING_GAP + random() * (INKAST_MAX_X - INKAST_KING_GAP)),
    z: INKAST_Z.min + random() * (INKAST_Z.max - INKAST_Z.min),
  };
}

/** How much further than the clearance the CPU keeps a penalty kubb from the king or a stake, m. */
const PENALTY_SLACK = 0.05;

/**
 * Where the CPU, defending, places the other team's penalty kubb in its own half (issue #114): where it is
 * hardest to hit. Either right behind the king, so a baton thrown at it risks felling the king first and
 * losing on a foul, or deep in a far corner, as far from the thrower as the rules allow. `king` is where the
 * king stands; the spot keeps clear of it and of the stakes, as the rules require.
 */
export function planPenaltyPlacement(king: Spot, random: Random = Math.random): Spot {
  const gap = PENALTY_CLEARANCE + PENALTY_SLACK;
  if (random() < 0.5) return { x: king.x + (random() - 0.5) * 0.2, z: king.z - gap - random() * 0.1 };
  const side = random() < 0.5 ? -1 : 1;
  // Clear of the corner stake along the diagonal, so the baseline and sideline are both near.
  const inset = gap / Math.SQRT2 + random() * 0.1;
  return { x: side * (COURT.width / 2 - inset), z: -COURT.length / 2 + inset };
}

function planInkast(lineZ: number, roll: RollModel, random: Random): Aim {
  const target = planPlacement(random);
  const x = clamp(target.x, -THROW.maxStandX, THROW.maxStandX);
  const o = handSpot(x, lineZ);
  const aim = { x, yaw: Math.atan2(target.x - o.x, o.z - target.z), pitch: INKAST_PITCH };
  return { ...aim, power: powerFor(aim, lineZ, 'kubb', roll, Math.hypot(target.x - o.x, target.z - o.z), 'rest') };
}

/**
 * The power at which the path of `projectile` predicted on ground `roll` reaches `distance` from the hand, measured to
 * where it first touches the grass or to where it comes to rest. Both grow with power, so a bisection finds it.
 */
function powerFor(
  aim: Omit<Aim, 'power'>,
  lineZ: number,
  projectile: Projectile,
  roll: RollModel,
  distance: number,
  to: 'landing' | 'rest',
): number {
  const o = handSpot(aim.x, lineZ);
  const reach = (power: number) => {
    const slide = previewTrajectory({ ...aim, power }, lineZ, projectile, roll, 2, 1).roll;
    const p = to === 'landing' ? slide[0] : slide[slide.length - 1];
    return Math.hypot(p.x - o.x, p.z - o.z);
  };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (reach(mid) < distance) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function distanceToSegment(p: Spot, a: { x: number; z: number }, b: Spot): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
