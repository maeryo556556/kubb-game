// The match in an online room (issue #283, stage 3): who may act, what each move does to the room, how both devices
// start from the same field, and what the device not throwing does with the moves it is sent. Pure: firebase.ts writes
// what these return, OnlineGame drives the match with them, and firestore.rules holds the writes to the same rules.
//
// One throw, on the two devices:
//   thrower  … lets go: move `seq` with how it left the hand (`release`), lastMoveSeq → seq
//            … it comes to rest: the move's result and the room's board, and the turn to whoever acts next (`settle`)
//   other    … sees the move: throws it again from the same field to show it (`replay`)
//            … once that comes to rest and the result is in: puts the thrower's board over its own (`apply`)
// A penalty kubb stood by hand is one write with its result (`place`); nothing is replayed for it.
//
// A throw whose result never came (its device reloaded, or lost the network, while it was in the air) is undone by
// that device once it is back: it writes the board from before the throw as the move's result (`void`), the other
// device puts that over its replay as over any other, and the thrower throws again.

import { STAGE_IDS, StageId } from '../game/stages';
import { MatchSnapshot, RestPhase } from '../game/Match';
import { Pebble, scatterPebbles } from '../game/pebbles';
import { MatchState, Team, Winner, endTurn, other } from '../game/rules';
import { Squad } from '../game/characters';
import { Move, ThrowParams } from './board';
import { Room, Seat, canWriteBoard, canWriteMove, otherSeat, seatOfTeam, teamOfSeat } from './room';
import { parseSquad } from './teamSelect';

/**
 * The team whose input the match waits on: the one to throw, the defenders placing a penalty kubb, the next team once
 * a turn is over (both devices move on to it by themselves); null once the match is decided.
 */
export function actingTeam(phase: RestPhase | 'flying', rules: MatchState): Team | null {
  if (rules.winner) return null;
  switch (phase) {
    case 'placing':
    case 'turnOver':
      return other(rules.turn);
    case 'over':
      return null;
    default:
      return rules.turn;
  }
}

/** Who has won once `snap` stands, the turn limit included: it decides as the last turn ends (endTurn). */
export function winnerOf(snap: MatchSnapshot): Winner | null {
  if (snap.rules.winner) return snap.rules.winner;
  return snap.phase === 'turnOver' ? endTurn(snap.rules).winner : null;
}

/** The seat whose input the match waits on after `snap`, or null once it is decided. */
export function seatToAct(first: Seat, snap: MatchSnapshot): Seat | null {
  if (winnerOf(snap)) return null;
  const team = actingTeam(snap.phase, snap.rules);
  return team === null ? null : seatOfTeam(first, team);
}

/** The room once `uid` lets go of move `seq`; null if it is not theirs to make. */
export function afterRelease(room: Room, uid: string, seq: number): Room | null {
  if (!canWriteMove(room, uid, seq)) return null;
  return { ...room, lastMoveSeq: seq, version: room.version + 1 };
}

/**
 * The room once move `seq`, the last one written, has settled into `snap` on `uid`'s device: the board, the turn to
 * whoever acts next, and the end of the match if it is won. Null if it is not theirs to write.
 */
export function afterSettle(room: Room, uid: string, seq: number, snap: MatchSnapshot): Room | null {
  if (!canWriteBoard(room, uid) || seq !== room.lastMoveSeq) return null;
  const won = winnerOf(snap);
  return {
    ...room,
    board: { seq, match: snap },
    turn: seatToAct(room.first, snap),
    status: won ? 'finished' : 'playing',
    result: won ? { winner: won.team === null ? null : seatOfTeam(room.first, won.team) } : null,
    version: room.version + 1,
  };
}

/** The room once `uid` stands a penalty kubb, move `seq`, and the match settles into `snap`: one write. */
export function afterPlace(room: Room, uid: string, seq: number, snap: MatchSnapshot): Room | null {
  const released = afterRelease(room, uid, seq);
  return released && afterSettle({ ...released, version: room.version }, uid, seq, snap);
}

// ---- Starting both devices alike -------------------------------------------------------------------------------

/** A small deterministic generator (mulberry32), so both devices draw the same from the same seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number both devices work out alike from the room: its code, which match in it, and the squads (FNV-1a). */
export function matchSeed(room: Room): number {
  const text = [room.code, room.first, room.since, ...(room.teams.host ?? []), ...(room.teams.guest ?? [])].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Where the match is played and the pebbles it starts with: drawn from the room, so both devices draw the same. */
export function openingOf(room: Room): { stage: StageId; pebbles: Pebble[] } {
  const random = seededRandom(matchSeed(room));
  const stage = STAGE_IDS[Math.min(STAGE_IDS.length - 1, Math.floor(random() * STAGE_IDS.length))];
  return { stage, pebbles: scatterPebbles(random) };
}

/** The team each seat plays: the first seat throws first, as Team 0. */
export const myTeam = (room: Room, seat: Seat): Team => teamOfSeat(room.first, seat);

/** Each team's squad in the match, or null if a side has none (the match cannot have started). */
export function squadsOf(room: Room): Record<Team, Squad> | null {
  const first = parseSquad(room.teams[room.first]);
  const second = parseSquad(room.teams[otherSeat(room.first)]);
  return first && second ? { 0: first, 1: second } : null;
}

// ---- The device not throwing -----------------------------------------------------------------------------------

/** Where this device is in following the moves. */
export interface Follow {
  /** The last move whose board this device stands on: one it made itself, or one it put over its own. */
  applied: number;
  /** The other side's throw being thrown again here, and whether it has come to rest. */
  replaying: { seq: number; resting: boolean } | null;
}

/** Where a device entering the match starts following: the room's board, or the opening if no move has settled. */
export const startFollow = (room: Room): Follow => ({ applied: room.board?.seq ?? room.since, replaying: null });

export type FollowStep =
  | { kind: 'wait' }
  /** This device's own throw, not in the air here, has no result: undo it with the board it stands on. */
  | { kind: 'void'; seq: number }
  /** Throw move `move` again here, from the board of the move before. */
  | { kind: 'replay'; seq: number; params: Extract<ThrowParams, { kind: 'baton' | 'inkast' }> }
  /** Put the board after move `seq` over this device's own. */
  | { kind: 'apply'; seq: number; board: MatchSnapshot };

/**
 * What to do next with `moves`, the room's moves as last read, for the device playing `me`, whose own throw `inAir`
 * (its seq) is in the air here, if any. A throw of the other side is thrown again to be seen and then overwritten by
 * its result; a penalty kubb, a move of this device's own (read back after a reload), or a move this device has
 * fallen behind on is overwritten straight away. A throw of this device's own that has no result and is not in the air
 * here was lost with the page or the network: it is voided.
 */
export function nextFollow(follow: Follow, moves: readonly Move[], me: Seat, inAir: number | null = null): FollowStep {
  const bySeq = new Map(moves.map((m) => [m.seq, m]));
  if (follow.replaying) {
    const result = bySeq.get(follow.replaying.seq)?.result;
    return follow.replaying.resting && result ? { kind: 'apply', seq: follow.replaying.seq, board: result } : { kind: 'wait' };
  }
  const next = bySeq.get(follow.applied + 1);
  if (!next) return { kind: 'wait' };
  const behind = bySeq.has(next.seq + 1);
  if (next.result && (next.by === me || next.params.kind === 'place' || behind)) {
    return { kind: 'apply', seq: next.seq, board: next.result };
  }
  if (next.by === me && !next.result && next.seq !== inAir && !behind) return { kind: 'void', seq: next.seq };
  if (next.by === me || next.params.kind === 'place') return { kind: 'wait' };
  return { kind: 'replay', seq: next.seq, params: next.params };
}

/** The follow once `step` has been carried out. */
export function followed(follow: Follow, step: FollowStep): Follow {
  switch (step.kind) {
    case 'wait':
      return follow;
    case 'replay':
      return { ...follow, replaying: { seq: step.seq, resting: false } };
    case 'void':
    case 'apply':
      return { applied: step.seq, replaying: null };
  }
}

