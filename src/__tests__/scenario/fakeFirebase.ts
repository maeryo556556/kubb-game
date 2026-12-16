// An in-memory stand-in for src/online/firebase.ts (the scenario tests' online flow, issue #340): the same functions,
// over rooms and moves kept here instead of in Firestore. Every write goes through the same transitions firebase.ts
// writes (room.ts, teamSelect.ts, play.ts), and what is read back has been through JSON and the boundary parsers, as a
// document read from Firestore would be. Watchers hear of a change after the write, asynchronously, as onSnapshot does.
// The real Firebase project is never reached: nothing here imports Firebase.

import { MatchSnapshot } from '../../game/Match';
import { Move, ThrowParams, parseMove } from '../../online/board';
import { Channel } from '../../online/OnlineGame';
import { afterPlace, afterRelease, afterSettle } from '../../online/play';
import { Room, Seat, abandoned, joinVerdict, newRoom, parseRoom, withGuest } from '../../online/room';
import { RoomCode } from '../../online/roomCode';

const wire = <T>(v: T): unknown => JSON.parse(JSON.stringify(v));
const later = (f: () => void) => void Promise.resolve().then(f);

type RoomReader = (room: Room | null) => void;
interface MovesReader {
  since: number;
  read: (moves: Move[]) => void;
}

/** The server's state, and who this device signs in as. */
export const fakeStore = {
  /** The uid this device (the app under test) signs in as. */
  uid: 'device-uid',
  /** The code the next room created gets. */
  nextCode: 'KBB234' as RoomCode,
  rooms: new Map<RoomCode, Room>(),
  moves: new Map<RoomCode, Map<number, Move>>(),
  roomReaders: new Map<RoomCode, Set<RoomReader>>(),
  moveReaders: new Map<RoomCode, Set<MovesReader>>(),
  /** Every write refused, for the tests to check none was. */
  refused: [] as string[],

  reset(): void {
    this.uid = 'device-uid';
    this.rooms.clear();
    this.moves.clear();
    this.roomReaders.clear();
    this.moveReaders.clear();
    this.refused.length = 0;
  },

  room(code: RoomCode): Room {
    const room = this.rooms.get(code);
    if (!room) throw new Error(`no room ${code}`);
    return room;
  },

  /** Writes `room` and tells everyone reading it. */
  write(room: Room): void {
    this.rooms.set(room.code, room);
    const read = parseRoom(wire(room));
    for (const reader of this.roomReaders.get(room.code) ?? []) later(() => reader(read));
  },

  writeMove(code: RoomCode, move: Move): void {
    const moves = this.moves.get(code) ?? new Map<number, Move>();
    moves.set(move.seq, move);
    this.moves.set(code, moves);
    for (const reader of this.moveReaders.get(code) ?? []) {
      const read = this.movesSince(code, reader.since);
      later(() => reader.read(read));
    }
  },

  movesSince(code: RoomCode, since: number): Move[] {
    return [...(this.moves.get(code)?.values() ?? [])]
      .filter((m) => m.seq > since)
      .sort((a, b) => a.seq - b.seq)
      .map((m) => parseMove(wire(m))!);
  },

  /** Applies `change` to the room as `changeRoom` does. */
  change(code: RoomCode, change: (room: Room) => Room | null): Room | null {
    const room = this.rooms.get(code);
    const next = room && change(room);
    if (!room || !next) return null;
    this.write(next);
    return next;
  },

  /** The moves channel of `seat` in room `code`, writing as `uid`. */
  channel(code: RoomCode, seat: Seat, uid: string): Channel {
    const refuse = (what: string): never => {
      this.refused.push(what);
      throw new Error(`refused: ${what}`);
    };
    return {
      release: async (seq: number, params: ThrowParams) => {
        const next = afterRelease(this.room(code), uid, seq);
        if (!next || this.moves.get(code)?.has(seq)) return refuse(`${seat} release ${seq}`);
        this.writeMove(code, { seq, by: seat, params, result: null });
        this.write(next);
      },
      settle: async (seq: number, board: MatchSnapshot) => {
        const move = this.moves.get(code)?.get(seq);
        const next = afterSettle(this.room(code), uid, seq, board);
        if (!next || !move || move.by !== seat || move.result) return refuse(`${seat} settle ${seq}`);
        this.writeMove(code, { ...move, result: board });
        this.write(next);
      },
      place: async (seq: number, params: ThrowParams, board: MatchSnapshot) => {
        const next = afterPlace(this.room(code), uid, seq, board);
        if (!next || this.moves.get(code)?.has(seq)) return refuse(`${seat} place ${seq}`);
        this.writeMove(code, { seq, by: seat, params, result: board });
        this.write(next);
      },
    };
  },
};

// ---- firebase.ts' functions ---------------------------------------------------------------------------------------

export async function signIn(): Promise<string> {
  return fakeStore.uid;
}

export async function createRoom(): Promise<Room> {
  const room = newRoom(fakeStore.nextCode, fakeStore.uid, Date.now());
  fakeStore.write(room);
  return room;
}

export async function enterRoom(code: RoomCode) {
  const room = fakeStore.rooms.get(code);
  if (!room) return { kind: 'notFound' as const };
  const now = Date.now();
  const verdict = joinVerdict(room, fakeStore.uid, now);
  switch (verdict.kind) {
    case 'rejoin':
      return { kind: 'entered' as const, room, seat: verdict.seat };
    case 'join': {
      const joined = withGuest(room, fakeStore.uid, now);
      fakeStore.write(joined);
      return { kind: 'entered' as const, room: joined, seat: 'guest' as const };
    }
    default:
      return verdict;
  }
}

export function watchRoom(code: RoomCode, onRoom: RoomReader): () => void {
  const readers = fakeStore.roomReaders.get(code) ?? new Set<RoomReader>();
  fakeStore.roomReaders.set(code, readers);
  readers.add(onRoom);
  const room = fakeStore.rooms.get(code);
  later(() => onRoom(room ? parseRoom(wire(room)) : null));
  return () => void readers.delete(onRoom);
}

export async function changeRoom(code: RoomCode, change: (room: Room) => Room | null): Promise<Room | null> {
  return fakeStore.change(code, change);
}

export async function leaveRoom(room: Room): Promise<void> {
  fakeStore.change(room.code, (r) => (r.status === 'abandoned' ? null : abandoned(r)));
}

export function moveChannel(code: RoomCode, seat: Seat): Channel {
  return fakeStore.channel(code, seat, fakeStore.uid);
}

export function watchMoves(code: RoomCode, since: number, onMoves: (moves: Move[]) => void): () => void {
  const readers = fakeStore.moveReaders.get(code) ?? new Set<MovesReader>();
  fakeStore.moveReaders.set(code, readers);
  const reader = { since, read: onMoves };
  readers.add(reader);
  const now = fakeStore.movesSince(code, since);
  later(() => onMoves(now));
  return () => void readers.delete(reader);
}
