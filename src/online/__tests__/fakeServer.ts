// An in-memory stand-in for the room in Firestore, for two OnlineGames to play through: each write goes through the
// same transitions firebase.ts writes (play.ts) and is refused as the rules refuse it, and what each device reads back
// has been through JSON and the boundary parsers, as a document read from Firestore would be.

import { Squad } from '../../game/characters';
import { MatchSnapshot } from '../../game/Match';
import { Move, ThrowParams, parseMove } from '../board';
import { Channel } from '../OnlineGame';
import { afterPlace, afterRelease, afterSettle } from '../play';
import { Room, Seat, newRoom, parseRoom, withGuest } from '../room';
import { RoomCode } from '../roomCode';
import { withReady, withSquad } from '../teamSelect';

export const HOST_SQUAD: Squad = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
export const GUEST_SQUAD: Squad = ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'];
export const UID: Record<Seat, string> = { host: 'host-uid', guest: 'guest-uid' };

/** A room whose match has just started: both squads in, both ready. */
export function startedRoom(code = 'ABC234'): Room {
  // The coin is pinned to 表 (the host first) here; the toss itself is tested in room.test.ts.
  let room = withGuest(newRoom(code as RoomCode, UID.host, 1_800_000_000_000, () => 0), UID.guest, 1_800_000_001_000);
  for (const step of [
    (r: Room) => withSquad(r, 'host', HOST_SQUAD),
    (r: Room) => withSquad(r, 'guest', GUEST_SQUAD),
    (r: Room) => withReady(r, 'host', true),
    (r: Room) => withReady(r, 'guest', true),
  ]) {
    room = step(room)!;
  }
  return room;
}

const wire = <T>(v: T): unknown => JSON.parse(JSON.stringify(v));

export class FakeServer {
  room: Room;
  readonly moves = new Map<number, Move>();
  readonly refused: string[] = [];
  /** Writes still to be dropped on the way, as by a lost network: nothing is written, and the writer hears so. */
  drops = 0;
  /** Writes still to land whose answer is lost on the way back: written, but the writer hears it failed. */
  lostAnswers = 0;
  private readonly readers = new Set<(room: Room, moves: Move[]) => void>();

  constructor(room: Room) {
    this.room = room;
  }

  /** Calls `read` with the room and its moves as read back, after every write, until the returned function is called. */
  watch(read: (room: Room, moves: Move[]) => void): () => void {
    this.readers.add(read);
    return () => this.readers.delete(read);
  }

  /** A change to the room outside the match (a rematch wish, ready), as firebase.ts' changeRoom makes it. */
  change(change: (room: Room) => Room | null): void {
    const next = change(this.room);
    if (next) this.room = next;
  }

  channel(seat: Seat): Channel {
    const uid = UID[seat];
    return {
      release: async (seq: number, params: ThrowParams) => {
        this.dropped();
        const next = afterRelease(this.room, uid, seq);
        if (!next || this.moves.has(seq)) return this.refuse(`${seat} release ${seq}`);
        this.commit(next, { seq, by: seat, params, result: null });
      },
      settle: async (seq: number, board: MatchSnapshot) => {
        this.dropped();
        const move = this.moves.get(seq);
        const next = afterSettle(this.room, uid, seq, board);
        if (!next || !move || move.by !== seat || move.result) return this.refuse(`${seat} settle ${seq}`);
        this.commit(next, { ...move, result: board });
      },
      place: async (seq: number, params: ThrowParams, board: MatchSnapshot) => {
        this.dropped();
        const next = afterPlace(this.room, uid, seq, board);
        if (!next || this.moves.has(seq)) return this.refuse(`${seat} place ${seq}`);
        this.commit(next, { seq, by: seat, params, result: board });
      },
    };
  }

  private refuse(what: string): never {
    this.refused.push(what);
    throw new Error(`refused: ${what}`);
  }

  private dropped(): void {
    if (this.drops <= 0) return;
    this.drops -= 1;
    throw new Error('dropped');
  }

  private commit(room: Room, move: Move): void {
    this.room = room;
    this.moves.set(move.seq, move);
    if (this.lostAnswers <= 0) return;
    this.lostAnswers -= 1;
    throw new Error('answer lost');
  }

  /** Hands every reader the room and the moves as they would read them from Firestore. */
  deliver(): void {
    const room = parseRoom(wire(this.room));
    if (!room) throw new Error('the room does not read back');
    const moves = [...this.moves.values()].map((m) => {
      const read = parseMove(wire(m));
      if (!read) throw new Error(`move ${m.seq} does not read back`);
      return read;
    });
    for (const read of this.readers) read(room, moves);
  }
}
