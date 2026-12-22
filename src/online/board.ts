// What a move and a settled board look like in Firestore (online play, issue #283, stage 3), and how they are read
// back. A move is `rooms/{code}/moves/{seq}`: the thrower writes how its throw left the hand as it lets go, and the
// board as its own device saw the throw settle once it does. The other device throws it again from the first to show
// it, then puts the second over whatever its own physics made of it. Everything read from the network is checked here,
// once, and trusted from then on.

import { Aim, PIECES } from '../game/court';
import { MatchSnapshot, Release, RestPhase } from '../game/Match';
import { MatchStats, TeamStats, emptyMatchStats } from '../game/matchStats';
import { Kubb, MatchState, Spot, Winner } from '../game/rules';
import { PieceState, Pose, WorldSnapshot } from '../game/KubbWorld';
import { Pebble } from '../game/pebbles';
import type { Seat } from './room';

/** One move: a throw as it left the hand, or a penalty kubb stood by hand by the defenders at `at`. */
export type ThrowParams = { kind: 'baton' | 'inkast'; released: Release } | { kind: 'place'; at: Spot };

/** `rooms/{code}/moves/{seq}`. `result` is the board after it, as the side that made it saw it; null until it settles. */
export interface Move {
  seq: number;
  by: Seat;
  params: ThrowParams;
  result: MatchSnapshot | null;
}

/** The room's board: the match as it stood after move `seq` settled (0: before any move). */
export interface Board {
  seq: number;
  match: MatchSnapshot;
}

// ---- Reading back ----------------------------------------------------------------------------------------------

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isTeam = (v: unknown): v is 0 | 1 => v === 0 || v === 1;
const isStrList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const isSeat = (v: unknown): v is Seat => v === 'host' || v === 'guest';
const has = (r: Rec, keys: readonly string[], test: (v: unknown) => boolean) => keys.every((k) => test(r[k]));
const oneOf =
  <T>(values: readonly T[]) =>
  (v: unknown): v is T =>
    values.includes(v as T);

const PIECE_IDS = new Set(PIECES.map((p) => p.id));
const REST_PHASES: readonly RestPhase[] = ['aiming', 'placing', 'settled', 'turnOver', 'over'];
const HITS = ['single', 'multi', 'king', 'restand'] as const;
const PRAISES = ['inkastIn', 'inkastSaved', 'kingDodge'] as const;

const isPoint = (v: unknown) => isRec(v) && has(v, ['x', 'y', 'z'], isNum);
const isPose = (v: unknown): v is Pose & Rec => isRec(v) && isPoint(v.p) && isRec(v.q) && has(v.q, ['x', 'y', 'z', 'w'], isNum);
const isSpot = (v: unknown): v is Spot => isRec(v) && has(v, ['x', 'z'], isNum);
const isAim = (v: unknown): v is Aim => isRec(v) && has(v, ['x', 'yaw', 'pitch', 'power'], isNum);

const isKubb = (v: unknown): v is Kubb => isRec(v) && isTeam(v.half) && (v.role === 'base' || v.role === 'field');
const isWinner = (v: unknown): v is Winner =>
  isRec(v) && (v.team === null || isTeam(v.team)) && oneOf(['king', 'foul', 'limit'])(v.by);

function isRules(v: unknown): v is MatchState {
  return (
    isRec(v) &&
    isTeam(v.turn) &&
    isInt(v.turnNumber) &&
    isRec(v.kubbs) &&
    Object.entries(v.kubbs).every(([id, k]) => PIECE_IDS.has(id) && isKubb(k)) &&
    isStrList(v.inkast) &&
    isStrList(v.down) &&
    isInt(v.batonsLeft) &&
    (v.winner === null || isWinner(v.winner)) &&
    (v.turnLimit === null || isInt(v.turnLimit))
  );
}

const isTeamStats = (v: unknown): v is TeamStats =>
  isRec(v) && has(v, ['kubbsFelled', 'batonThrows', 'batonHits', 'bestThrow'], (n) => isInt(n) && n >= 0);
const isMatchStats = (v: unknown): v is MatchStats => isRec(v) && isTeamStats(v[0]) && isTeamStats(v[1]);

const isPieceState = (v: unknown): v is PieceState =>
  isRec(v) && isPose(v) && isStr(v.id) && PIECE_IDS.has(v.id) && oneOf(['field', 'felled', 'parked'])(v.place);
const isPebble = (v: unknown): v is Pebble => isRec(v) && has(v, ['x', 'z', 'radius', 'seed'], isNum);

function isWorld(v: unknown): v is WorldSnapshot {
  return (
    isRec(v) &&
    Array.isArray(v.pieces) &&
    v.pieces.length === PIECES.length &&
    v.pieces.every(isPieceState) &&
    new Set(v.pieces.map((p: PieceState) => p.id)).size === PIECES.length &&
    isRec(v.baton) &&
    isPose(v.baton) &&
    isBool(v.baton.loose) &&
    isNum(v.throwLine) &&
    isNum(v.standX) &&
    Array.isArray(v.pebbles) &&
    v.pebbles.every(isPebble)
  );
}

/** `v` as a settled match, or null if it is not one a match can be restored from. */
export function parseSnapshot(v: unknown): MatchSnapshot | null {
  if (
    !isRec(v) ||
    !isRules(v.rules) ||
    !oneOf(REST_PHASES)(v.phase) ||
    !(v.inkastTry === 1 || v.inkastTry === 2) ||
    !has(v, ['inkastPlacements', 'inkastCount'], isInt) ||
    !isBool(v.inkastMissed) ||
    !(v.hit === null || (isRec(v.hit) && oneOf(HITS)(v.hit.kind))) ||
    !(v.notice === null || isStr(v.notice)) ||
    !(v.praise === null || (isRec(v.praise) && oneOf(PRAISES)(v.praise.kind))) ||
    !isBool(v.slipped) ||
    // A board written before the match record existed has none; it reads back with an empty one.
    !(v.stats === undefined || isMatchStats(v.stats)) ||
    !isWorld(v.world)
  ) {
    return null;
  }
  const snap = v as unknown as MatchSnapshot;
  return { ...snap, stats: snap.stats ?? emptyMatchStats() };
}

export function parseThrowParams(v: unknown): ThrowParams | null {
  if (!isRec(v)) return null;
  if (v.kind === 'place') return isSpot(v.at) ? { kind: 'place', at: { x: v.at.x, z: v.at.z } } : null;
  if (v.kind !== 'baton' && v.kind !== 'inkast') return null;
  const r = v.released;
  if (!isRec(r) || !isAim(r.aim) || !isBool(r.slipped)) return null;
  const { x, yaw, pitch, power } = r.aim;
  return { kind: v.kind, released: { aim: { x, yaw, pitch, power }, slipped: r.slipped } };
}

/** `v` as a move, or null. A result that does not read as a board is a move not settled yet. */
export function parseMove(v: unknown): Move | null {
  if (!isRec(v) || !isInt(v.seq) || v.seq < 1 || !isSeat(v.by)) return null;
  const params = parseThrowParams(v.params);
  if (!params) return null;
  return { seq: v.seq, by: v.by, params, result: v.result === null ? null : parseSnapshot(v.result) };
}

export function parseBoard(v: unknown): Board | null {
  if (!isRec(v) || !isInt(v.seq) || v.seq < 0) return null;
  const match = parseSnapshot(v.match);
  return match && { seq: v.seq, match };
}
