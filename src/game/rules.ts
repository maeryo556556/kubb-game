// Match rules, free of physics and rendering. Positions are in the frame of the team to throw:
// its own half is +Z, the half it throws at is -Z.

import { BATON, BATONS_PER_TURN, COURT, KUBB_SIZE, PIECES, PLAYER_BASELINE_Z, STAKES, Team } from './court';

export type { Team };
export const other = (t: Team): Team => (t === 0 ? 1 : 0);

export interface Kubb {
  /** The team whose half the kubb stands in, i.e. the team defending it. */
  half: Team;
  role: 'base' | 'field';
}

export interface Winner {
  /** null only for a draw at the turn limit. */
  team: Team | null;
  /** `foul`: the other team felled the king before clearing every kubb in front of it. */
  by: 'king' | 'foul' | 'limit';
}

export interface MatchState {
  turn: Team;
  /** Counts from 1. */
  turnNumber: number;
  kubbs: Readonly<Record<string, Kubb>>;
  /** Kubbs the team to move must still throw into the opponent half before its batons, in order. */
  inkast: readonly string[];
  /** Target kubbs felled this turn. They stay on the grass until the turn ends. */
  down: readonly string[];
  batonsLeft: number;
  winner: Winner | null;
  /** Turns each team gets; null means no limit (tutorial). */
  turnLimit: number | null;
}

/** What one baton achieved, for the hit effect. */
export type Hit =
  | { kind: 'single' }
  | { kind: 'multi'; count: number; cleared: boolean }
  | { kind: 'king'; legal: boolean }
  /** Only baseline kubbs fell, and they were raised again because field kubbs still stood. */
  | { kind: 'restand' };

/**
 * Batons for each of the opening turns (issue #169): the 2-4-6 rule of the Japan Kubb Association's rules
 * (4-1) and the US national rules. 先手 throws 2 on its first turn, 後手 4 on its first, then both throw
 * BATONS_PER_TURN every turn.
 */
export const OPENING_BATONS: readonly number[] = [2, 4];

/** How many batons the team to move throws on turn `turnNumber` (from 1). */
export function batonsForTurn(turnNumber: number): number {
  return OPENING_BATONS[turnNumber - 1] ?? BATONS_PER_TURN;
}

/** Turns each team gets before the match is decided on kubbs left. */
export const TURN_LIMIT = 10;

/**
 * The opening position, with `first` to throw: the coin toss decides it each match, and the short
 * opening turns (2-4-6) follow whoever starts, so the first team throws 2 and the other 4.
 */
export function newMatch(turnLimit: number | null = TURN_LIMIT, first: Team = 0): MatchState {
  const kubbs: Record<string, Kubb> = {};
  for (const p of PIECES) if (p.kind === 'kubb' && p.team !== null) kubbs[p.id] = { half: p.team, role: 'base' };
  return { turn: first, turnNumber: 1, kubbs, inkast: [], down: [], batonsLeft: batonsForTurn(1), winner: null, turnLimit };
}

/** Kubbs standing in `team`'s half: not felled this turn and not waiting to be thrown in. */
export function standingIn(s: MatchState, team: Team): string[] {
  return Object.keys(s.kubbs).filter(
    (id) => s.kubbs[id].half === team && !s.inkast.includes(id) && !s.down.includes(id),
  );
}

export function countIn(s: MatchState, team: Team): { base: number; field: number } {
  const ids = standingIn(s, team);
  const field = ids.filter((id) => s.kubbs[id].role === 'field').length;
  return { base: ids.length - field, field };
}

/**
 * What the team to move must fell next, as piece ids: the opponent's standing field kubbs while any stand, since
 * base kubbs do not count until they are down (see `resolveBaton`); else its standing base kubbs; else, once every
 * kubb in the opponent half is down, the king (`'king'`).
 */
export function nextTargets(s: MatchState): string[] {
  const standing = standingIn(s, other(s.turn));
  if (standing.length === 0) return ['king'];
  const field = standing.filter((id) => s.kubbs[id].role === 'field');
  return field.length > 0 ? field : standing;
}

/**
 * The kubbs a throw felled, in the order they fell. Each entry is one moment: a single kubb, or the
 * kubbs that fell together at that moment.
 */
export type Falls = readonly (string | readonly string[])[];

export interface BatonResult {
  state: MatchState;
  /** Kubbs that fell but do not count and must be stood back up where they were. */
  restand: string[];
  hit: Hit | null;
}

/**
 * Applies one settled baton. `felled` are the kubbs that went down on this throw, in the order they fell.
 * Baseline kubbs count only once no field kubb is standing: either none stood before the throw, or the
 * throw felled the last of them strictly before the baseline kubb fell. A baseline kubb that fell before
 * or together with the last field kubb is stood back up. The king counts only if every kubb in the
 * opponent half was already down before the throw.
 */
export function resolveBaton(s: MatchState, felled: Falls, kingFelled: boolean): BatonResult {
  const targets = standingIn(s, other(s.turn));
  let fieldStanding = targets.filter((id) => s.kubbs[id].role === 'field').length;
  const counted: string[] = [];
  const restand: string[] = [];
  for (const entry of felled) {
    const moment = typeof entry === 'string' ? [entry] : entry;
    // Judged against the field as it stood just before this moment.
    const fieldClear = fieldStanding === 0;
    for (const id of moment) {
      if (counted.includes(id) || restand.includes(id)) continue;
      const ok = targets.includes(id) && (fieldClear || s.kubbs[id].role === 'field');
      (ok ? counted : restand).push(id);
      if (ok && s.kubbs[id].role === 'field') fieldStanding -= 1;
    }
  }
  const next: MatchState = { ...s, down: [...s.down, ...counted], batonsLeft: s.batonsLeft - 1 };

  if (kingFelled) {
    const legal = targets.length === 0;
    next.winner = legal ? { team: s.turn, by: 'king' } : { team: other(s.turn), by: 'foul' };
    return { state: next, restand, hit: { kind: 'king', legal } };
  }
  const cleared = counted.length > 0 && counted.length === targets.length;
  const hit: Hit | null =
    counted.length >= 2
      ? { kind: 'multi', count: counted.length, cleared }
      : counted.length === 1
        ? { kind: 'single' }
        : restand.length > 0
          ? { kind: 'restand' }
          : null;
  return { state: next, restand, hit };
}

/** The team to move has cleared every opposing kubb: only the king is left. */
export function kingShot(s: MatchState): boolean {
  return s.winner === null && standingIn(s, other(s.turn)).length === 0;
}

/** Turns the team to move still has, this one included; null when unlimited. */
export function turnsLeft(s: MatchState): number | null {
  if (s.turnLimit === null) return null;
  const taken = Math.ceil(s.turnNumber / 2);
  return Math.max(0, s.turnLimit - taken + 1);
}

/**
 * Hands the turn over. Every kubb felled this turn becomes a field kubb that its defenders,
 * who move next, throw into the half of the team that felled it.
 */
export function endTurn(s: MatchState): MatchState {
  if (s.turnLimit !== null && s.turnNumber >= s.turnLimit * 2) {
    const left: [number, number] = [standingIn(s, 0).length, standingIn(s, 1).length];
    const team: Team | null = left[0] === left[1] ? null : left[0] < left[1] ? 0 : 1;
    return { ...s, batonsLeft: 0, winner: { team, by: 'limit' } };
  }
  const kubbs = { ...s.kubbs };
  for (const id of s.down) kubbs[id] = { half: s.turn, role: 'field' };
  return {
    turn: other(s.turn),
    turnNumber: s.turnNumber + 1,
    kubbs,
    inkast: s.down,
    down: [],
    batonsLeft: batonsForTurn(s.turnNumber + 1),
    winner: null,
    turnLimit: s.turnLimit,
  };
}

/** The first kubb waiting to be thrown in has been placed. */
export function landInkast(s: MatchState): MatchState {
  return { ...s, inkast: s.inkast.slice(1) };
}

export interface Spot {
  x: number;
  z: number;
}

export type InkastVerdict =
  | { kind: 'in'; at: Spot }
  /** Out on the first try: throw it again. */
  | { kind: 'retry' }
  /**
   * Out twice in a row: a penalty kubb. The defending team places it by hand in its own half, clear of the
   * king and the stakes (see `placePenaltyKubb`).
   */
  | { kind: 'place' };

const HALF_W = COURT.width / 2;
const HALF_L = COURT.length / 2;
/**
 * Something on the field a kubb stood up must keep clear of (issue #331): its centre, and `r`, the radius of the circle
 * its footprint fits in. A standing kubb takes far less room than one lying on its side, or the king.
 */
export interface Obstacle extends Spot {
  r: number;
}

/** The radius of the circle a standing kubb's 7 by 7 cm footprint fits in. */
export const STANDING_KUBB_R = Math.hypot(KUBB_SIZE.w, KUBB_SIZE.d) / 2;
/** Room left between a kubb stood up and anything beside it, m: never touching, yet as close as it fell. */
const STAND_GAP = 0.01;
/** How far apart the rings are that are searched outward for a clear spot, m, and how many directions each tries. */
const RING_STEP = 0.01;
const RING_DIRECTIONS = 32;
/** The furthest from where it came to rest a kubb is looked for room, m: past that it stands where it fell. */
const MOST_NUDGE = 1;
/**
 * How far past the lines of its half a kubb pushed by a baton may end up and still be in play: one
 * baton length. Baseline kubbs start on the line, so a nudge back must not put them out.
 */
export const OUT_MARGIN = BATON.length;

/**
 * Whether `spot` lies in the half the team to move throws at (-Z): within the sidelines, between the
 * centre line and the far baseline, lines included, widened by `margin` on every side.
 */
export function inTargetHalf(spot: Spot, margin = 0): boolean {
  return Math.abs(spot.x) <= HALF_W + margin && spot.z <= margin && spot.z >= -HALF_L - margin;
}

/**
 * Judges where an inkast kubb came to rest. It is in when its centre lies inside the opponent half
 * (-Z, every line included, no margin); it is then stood up there, nudged sideways off any piece it landed on.
 */
export function judgeInkast(rest: Spot, attempt: 1 | 2, occupied: readonly Obstacle[]): InkastVerdict {
  if (inTargetHalf(rest)) return { kind: 'in', at: clearOf(rest, occupied) };
  return attempt === 1 ? { kind: 'retry' } : { kind: 'place' };
}

/**
 * How far a penalty kubb must stand from the king and from every stake: one baton length (issue #114,
 * as the VM i Kubb and US national rules have it). Measured between centres.
 */
export const PENALTY_CLEARANCE = BATON.length;

/** The points a penalty kubb must keep PENALTY_CLEARANCE from: the king, standing at `king`, and every stake. */
export function penaltyKeepOut(king: Spot): Spot[] {
  return [king, ...STAKES];
}

/** Whether a penalty kubb may stand at `spot`: its footprint inside the opponent half, clear of the king and the stakes. */
export function penaltyAllowed(spot: Spot, king: Spot): boolean {
  return (
    Math.abs(spot.x) <= MAX_X + 1e-9 &&
    spot.z <= MAX_Z + 1e-9 &&
    spot.z >= MIN_Z - 1e-9 &&
    penaltyKeepOut(king).every((p) => Math.hypot(spot.x - p.x, spot.z - p.z) >= PENALTY_CLEARANCE - 1e-9)
  );
}

/**
 * Where a penalty kubb the defenders picked `spot` for is stood: the nearest spot where `penaltyAllowed`, with
 * the king at `king`, nudged sideways off any piece in `occupied` without leaving the allowed area.
 * `clamped` says `spot` itself was not allowed and was moved.
 */
export function placePenaltyKubb(spot: Spot, occupied: readonly Obstacle[], king: Spot): { at: Spot; clamped: boolean } {
  const allowed = (s: Spot) => penaltyAllowed(s, king);
  return { at: clearOf(nearestAllowed(spot, king), occupied, allowed), clamped: !allowed(spot) };
}

/** Footprint of a kubb stood in the opponent half: the furthest its centre may be from the middle and the lines. */
const MAX_X = HALF_W - KUBB_SIZE.w / 2;
const MAX_Z = -KUBB_SIZE.d / 2;
const MIN_Z = -HALF_L + KUBB_SIZE.d / 2;

const toFootprint = (spot: Spot): Spot => ({
  x: Math.min(MAX_X, Math.max(-MAX_X, spot.x)),
  z: Math.min(MAX_Z, Math.max(MIN_Z, spot.z)),
});

/**
 * The nearest spot to `spot` where a penalty kubb may stand: kept on the half, then pushed straight out of the
 * circle around any keep-out point it falls in. The circles lie apart and the half is convex, so this settles.
 */
function nearestAllowed(spot: Spot, king: Spot): Spot {
  let at = toFootprint(spot);
  for (let i = 0; i < 8 && !penaltyAllowed(at, king); i++) {
    for (const p of penaltyKeepOut(king)) {
      const dx = at.x - p.x;
      const dz = at.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d >= PENALTY_CLEARANCE) continue;
      // Right on the point: head for the middle of the half.
      const [ux, uz] = d > 1e-9 ? [dx / d, dz / d] : unit(-p.x, -HALF_L / 2 - p.z);
      const out = PENALTY_CLEARANCE + 1e-6;
      at = toFootprint({ x: p.x + ux * out, z: p.z + uz * out });
    }
  }
  return at;
}

function unit(x: number, z: number): [number, number] {
  const d = Math.hypot(x, z);
  return [x / d, z / d];
}

/**
 * Where a kubb that came to rest at `spot` is stood up (issue #331): right there if it can be, its footprint kept on
 * the court, else the nearest spot clear of everything in `occupied` by its own size, searched outward ring by ring in
 * every direction, skipping any spot that is not `allowed`. It used to keep 15 cm from every centre whatever was there
 * and step only sideways, 15 cm at a time, so a kubb that fell beside another stood 15 to 30 cm off.
 */
function clearOf(spot: Spot, occupied: readonly Obstacle[], allowed: (s: Spot) => boolean = () => true): Spot {
  const base = toFootprint(spot);
  const clear = (at: Spot) =>
    Math.abs(at.x) <= MAX_X + 1e-9 &&
    at.z <= MAX_Z + 1e-9 &&
    at.z >= MIN_Z - 1e-9 &&
    allowed(at) &&
    occupied.every((o) => Math.hypot(o.x - at.x, o.z - at.z) >= o.r + STANDING_KUBB_R + STAND_GAP - 1e-9);
  if (clear(base)) return base;
  for (let ring = 1; ring * RING_STEP <= MOST_NUDGE + 1e-9; ring++) {
    const d = ring * RING_STEP;
    for (let i = 0; i < RING_DIRECTIONS; i++) {
      const a = (i / RING_DIRECTIONS) * 2 * Math.PI;
      const at = { x: base.x + d * Math.cos(a), z: base.z + d * Math.sin(a) };
      if (clear(at)) return at;
    }
  }
  return base;
}

/**
 * Advantage line: when the opponent left field kubbs standing in this team's half, it throws its batons
 * from the one nearest the centre line instead of from its baseline. `ownFieldZ` are their positions.
 */
export function throwLine(ownFieldZ: readonly number[]): number {
  return Math.max(0, Math.min(PLAYER_BASELINE_Z, ...ownFieldZ));
}
