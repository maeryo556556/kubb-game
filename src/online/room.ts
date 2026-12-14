// The online room (issue #283): the shape of `rooms/{code}` and `rooms/{code}/moves/{seq}` in Firestore, and the
// pure rules both clients and firestore.rules agree on. Nothing here talks to Firebase; `firebase.ts` does, and
// converts Firestore Timestamps to and from the epoch milliseconds used here.
//
// Stage 1 (this file's first version) creates, joins and waits. The fields for the later stages are here already,
// so the document does not change shape when they arrive:
//   teams / ready          … each side picks its own squad and marks itself ready (stage 2)
//   turn / board / lastMoveSeq, moves/{seq}
//                          … the side to throw writes a move with its throw parameters, the other side replays the
//                            throw from them, then the thrower writes the settled board, which is authoritative
//   lastSeen               … heartbeat presence
//   rematch / result       … the end of a match and another one

import { Aim } from '../game/court';
import { Phase } from '../game/Match';
import { MatchState, Team } from '../game/rules';
import { Squad } from '../game/characters';
import { RoomCode, parseRoomCode } from './roomCode';

export type Seat = 'host' | 'guest';
export const SEATS: readonly Seat[] = ['host', 'guest'];
export const otherSeat = (seat: Seat): Seat => (seat === 'host' ? 'guest' : 'host');

/**
 * waiting: the host is alone, the code is out. teamSelect: both are in and pick their squads. playing: a match is
 * under way. finished: it was won; a rematch goes back to teamSelect. abandoned: someone left; the room is dead.
 */
export type RoomStatus = 'waiting' | 'teamSelect' | 'playing' | 'finished' | 'abandoned';

const NEXT_STATUS: Record<RoomStatus, readonly RoomStatus[]> = {
  waiting: ['teamSelect', 'abandoned'],
  teamSelect: ['playing', 'abandoned'],
  playing: ['finished', 'abandoned'],
  finished: ['teamSelect', 'abandoned'],
  abandoned: [],
};

export const canMoveTo = (from: RoomStatus, to: RoomStatus): boolean => NEXT_STATUS[from].includes(to);

/** How long a room lives from its creation; Firestore's TTL policy on `expiresAt` deletes it after that. */
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

/** A piece's pose on the board: position in metres and rotation as a quaternion. */
export interface PiecePose {
  /** The piece's id in KubbWorld: a kubb's id, 'king', or a baton's. */
  id: string;
  p: { x: number; y: number; z: number };
  q: { x: number; y: number; z: number; w: number };
}

/** The board after a throw settled, as the thrower's device saw it. Written over whatever the other side replayed. */
export interface BoardSnapshot {
  rules: MatchState;
  phase: Phase;
  inkastTry: 1 | 2;
  pieces: readonly PiecePose[];
}

/**
 * Enough to replay a throw on the other device. `released` is the aim the physics was given, after the thrower's
 * spread and any slip, so the replay does not draw its own random numbers.
 */
export type ThrowParams =
  | { kind: 'baton' | 'inkast'; thrower: number; aim: Aim; released: Aim; slipped: boolean }
  /** A penalty kubb stood by hand by the defending side. */
  | { kind: 'place'; at: { x: number; z: number } };

/** `rooms/{code}/moves/{seq}`: one throw. Created by the side to throw; `result` is filled in once it settles. */
export interface Move {
  seq: number;
  by: Seat;
  params: ThrowParams;
  result: BoardSnapshot | null;
  createdAt: number;
  /** The room's, so the same TTL policy sweeps the moves away with it. */
  expiresAt: number;
}

export interface Room {
  code: RoomCode;
  status: RoomStatus;
  hostUid: string;
  guestUid: string | null;
  createdAt: number;
  expiresAt: number;
  /** Goes up by one with every write, so two writes made from the same state cannot both land. */
  version: number;
  teams: Record<Seat, Squad | null>;
  ready: Record<Seat, boolean>;
  /** Which seat throws first (Team 0, 先手) in the current match. */
  first: Seat;
  /** The seat to act; null outside a match. */
  turn: Seat | null;
  board: BoardSnapshot | null;
  /** The seq of the last move written; 0 before the first. */
  lastMoveSeq: number;
  lastSeen: Record<Seat, number | null>;
  rematch: Record<Seat, boolean>;
  result: { winner: Seat | null } | null;
}

export function newRoom(code: RoomCode, hostUid: string, now: number): Room {
  return {
    code,
    status: 'waiting',
    hostUid,
    guestUid: null,
    createdAt: now,
    expiresAt: now + ROOM_TTL_MS,
    version: 1,
    teams: { host: null, guest: null },
    ready: { host: false, guest: false },
    first: 'host',
    turn: null,
    board: null,
    lastMoveSeq: 0,
    lastSeen: { host: now, guest: null },
    rematch: { host: false, guest: false },
    result: null,
  };
}

export const seatOf = (room: Room, uid: string): Seat | null =>
  room.hostUid === uid ? 'host' : room.guestUid !== null && room.guestUid === uid ? 'guest' : null;

export const isExpired = (room: Room, now: number): boolean => now >= room.expiresAt;

/** What happens when `uid` opens the room by its code. */
export type JoinVerdict =
  /** Takes the empty guest seat. */
  | { kind: 'join' }
  /** Already sits here (a reload, or the same anonymous user back): carries on from the room's state. */
  | { kind: 'rejoin'; seat: Seat }
  | { kind: 'full' }
  | { kind: 'expired' }
  | { kind: 'closed' };

export function joinVerdict(room: Room, uid: string, now: number): JoinVerdict {
  const seat = seatOf(room, uid);
  if (room.status === 'abandoned') return { kind: 'closed' };
  if (isExpired(room, now)) return { kind: 'expired' };
  if (seat) return { kind: 'rejoin', seat };
  if (room.guestUid !== null || room.status !== 'waiting') return { kind: 'full' };
  return { kind: 'join' };
}

/** The room after `uid` takes the guest seat. Only for a `join` verdict. */
export function withGuest(room: Room, uid: string, now: number): Room {
  return {
    ...room,
    guestUid: uid,
    status: 'teamSelect',
    version: room.version + 1,
    lastSeen: { ...room.lastSeen, guest: now },
  };
}

/** The room after `seat` leaves it: dead for both. */
export function abandoned(room: Room): Room {
  return { ...room, status: 'abandoned', turn: null, version: room.version + 1 };
}

/** The seat playing `team` in a match where `first` throws first. */
export const seatOfTeam = (first: Seat, team: Team): Seat => (team === 0 ? first : otherSeat(first));
export const teamOfSeat = (first: Seat, seat: Seat): Team => (seat === first ? 0 : 1);

/** Whether `uid` may write the move numbered `seq`: it plays the side to act, in a match, and the number is next. */
export function canWriteMove(room: Room, uid: string, seq: number): boolean {
  const seat = seatOf(room, uid);
  return seat !== null && room.status === 'playing' && room.turn === seat && seq === room.lastMoveSeq + 1;
}

/** Whether `uid` may write the board and the turn: only the side whose turn it is, during a match. */
export function canWriteBoard(room: Room, uid: string): boolean {
  const seat = seatOf(room, uid);
  return seat !== null && room.status === 'playing' && room.turn === seat;
}

/** The Firestore id of the move numbered `seq`: zero-padded, so the ids sort in throwing order. */
export const moveId = (seq: number): string => String(seq).padStart(6, '0');

// ---- Reading a document back --------------------------------------------------------------------------------
// The document comes from the network: it is checked here, once, and trusted as a Room from then on.

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isSeat = (v: unknown): v is Seat => v === 'host' || v === 'guest';
const STATUSES: readonly RoomStatus[] = ['waiting', 'teamSelect', 'playing', 'finished', 'abandoned'];
const isStatus = (v: unknown): v is RoomStatus => STATUSES.includes(v as RoomStatus);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function bySeat<T>(v: unknown, item: (x: unknown) => x is T): Record<Seat, T> | null {
  return isRecord(v) && item(v.host) && item(v.guest) ? { host: v.host, guest: v.guest } : null;
}
const isSquadOrNull = (v: unknown): v is Squad | null =>
  v === null || (Array.isArray(v) && v.every((id) => typeof id === 'string'));
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isNumOrNull = (v: unknown): v is number | null => v === null || isNum(v);

/**
 * `data` as a Room, or null if it is not one. Times must already be epoch milliseconds. `board` is taken as it is:
 * only the side whose turn it is can write it (firestore.rules), and later stages read it with the match code.
 */
export function parseRoom(data: unknown): Room | null {
  if (!isRecord(data)) return null;
  const code = typeof data.code === 'string' ? parseRoomCode(data.code) : null;
  const teams = bySeat(data.teams, isSquadOrNull);
  const ready = bySeat(data.ready, isBool);
  const lastSeen = bySeat(data.lastSeen, isNumOrNull);
  const rematch = bySeat(data.rematch, isBool);
  if (
    !code ||
    !isStatus(data.status) ||
    typeof data.hostUid !== 'string' ||
    !(data.guestUid === null || typeof data.guestUid === 'string') ||
    !isNum(data.createdAt) ||
    !isNum(data.expiresAt) ||
    !isNum(data.version) ||
    !teams ||
    !ready ||
    !isSeat(data.first) ||
    !(data.turn === null || isSeat(data.turn)) ||
    !isNum(data.lastMoveSeq) ||
    !lastSeen ||
    !rematch ||
    !(data.result === null || (isRecord(data.result) && (data.result.winner === null || isSeat(data.result.winner))))
  ) {
    return null;
  }
  return {
    code,
    status: data.status,
    hostUid: data.hostUid,
    guestUid: data.guestUid,
    createdAt: data.createdAt,
    expiresAt: data.expiresAt,
    version: data.version,
    teams,
    ready,
    first: data.first,
    turn: data.turn,
    board: isRecord(data.board) ? (data.board as unknown as BoardSnapshot) : null,
    lastMoveSeq: data.lastMoveSeq,
    lastSeen,
    rematch,
    result: data.result === null ? null : { winner: (data.result as { winner: Seat | null }).winner },
  };
}
