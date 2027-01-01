import { describe, expect, test } from '@jest/globals';

import {
  ROOM_TTL_MS,
  Room,
  RoomStatus,
  abandoned,
  canMoveTo,
  canWriteBoard,
  canWriteMove,
  joinVerdict,
  moveId,
  newRoom,
  parseRoom,
  seatOf,
  seatOfTeam,
  teamOfSeat,
  withGuest,
} from '../room';
import { RoomCode } from '../roomCode';

const CODE = 'ABC234' as RoomCode;
const T0 = 1_800_000_000_000;

const waiting = () => newRoom(CODE, 'host-uid', T0, () => 0);
const joined = () => withGuest(waiting(), 'guest-uid', T0 + 1000);
const playing = (patch: Partial<Room> = {}): Room => ({ ...joined(), status: 'playing', turn: 'host', lastMoveSeq: 3, ...patch });

describe('a new room', () => {
  test('waits for its guest, with the host seated', () => {
    const room = waiting();
    expect(room.status).toBe('waiting');
    expect(room.guestUid).toBeNull();
    expect(seatOf(room, 'host-uid')).toBe('host');
    expect(room.expiresAt - room.createdAt).toBe(ROOM_TTL_MS);
    expect(room.lastMoveSeq).toBe(0);
    expect(room.turn).toBeNull();
  });

  test('who throws first is drawn by coin: 表 the host, 裏 the guest', () => {
    expect(newRoom(CODE, 'host-uid', T0, () => 0.49).first).toBe('host');
    expect(newRoom(CODE, 'host-uid', T0, () => 0.5).first).toBe('guest');
  });
});

describe('joining', () => {
  test('a stranger takes the empty guest seat', () => {
    expect(joinVerdict(waiting(), 'guest-uid', T0)).toEqual({ kind: 'join' });
    const room = joined();
    expect(room.status).toBe('teamSelect');
    expect(seatOf(room, 'guest-uid')).toBe('guest');
    expect(room.version).toBe(waiting().version + 1);
    expect(room.lastSeen.guest).toBe(T0 + 1000);
  });

  test('either player coming back gets their seat back', () => {
    expect(joinVerdict(waiting(), 'host-uid', T0)).toEqual({ kind: 'rejoin', seat: 'host' });
    expect(joinVerdict(joined(), 'guest-uid', T0)).toEqual({ kind: 'rejoin', seat: 'guest' });
    expect(joinVerdict(playing(), 'host-uid', T0)).toEqual({ kind: 'rejoin', seat: 'host' });
  });

  test('a third user finds the room full', () => {
    expect(joinVerdict(joined(), 'third', T0)).toEqual({ kind: 'full' });
    expect(joinVerdict(playing(), 'third', T0)).toEqual({ kind: 'full' });
  });

  test('an expired room takes no one, not even its players', () => {
    const late = T0 + ROOM_TTL_MS;
    expect(joinVerdict(waiting(), 'guest-uid', late)).toEqual({ kind: 'expired' });
    expect(joinVerdict(joined(), 'guest-uid', late)).toEqual({ kind: 'expired' });
  });

  test('a closed room takes no one', () => {
    expect(joinVerdict(abandoned(waiting()), 'guest-uid', T0)).toEqual({ kind: 'closed' });
    expect(joinVerdict(abandoned(joined()), 'host-uid', T0)).toEqual({ kind: 'closed' });
  });

  test('an empty uid is no one’s seat', () => {
    expect(seatOf(waiting(), 'nobody')).toBeNull();
  });
});

describe('status steps', () => {
  const ALL: RoomStatus[] = ['waiting', 'teamSelect', 'playing', 'finished', 'abandoned'];

  test('go forward one at a time, and a finished match can go round again', () => {
    expect(canMoveTo('waiting', 'teamSelect')).toBe(true);
    expect(canMoveTo('teamSelect', 'playing')).toBe(true);
    expect(canMoveTo('playing', 'finished')).toBe(true);
    expect(canMoveTo('finished', 'teamSelect')).toBe(true);
    expect(canMoveTo('waiting', 'playing')).toBe(false);
    expect(canMoveTo('playing', 'teamSelect')).toBe(false);
    expect(canMoveTo('teamSelect', 'waiting')).toBe(false);
  });

  test('any live room can be abandoned, and an abandoned one goes nowhere', () => {
    for (const s of ALL.filter((s) => s !== 'abandoned')) expect(canMoveTo(s, 'abandoned')).toBe(true);
    for (const s of ALL) expect(canMoveTo('abandoned', s)).toBe(false);
  });

  test('leaving closes the room and ends the turn', () => {
    const room = abandoned(playing());
    expect(room.status).toBe('abandoned');
    expect(room.turn).toBeNull();
    expect(room.version).toBe(playing().version + 1);
  });
});

describe('whose turn it is', () => {
  test('only the side to act writes the next move', () => {
    const room = playing();
    expect(canWriteMove(room, 'host-uid', 4)).toBe(true);
    expect(canWriteMove(room, 'guest-uid', 4)).toBe(false);
    expect(canWriteMove(room, 'third', 4)).toBe(false);
  });

  test('a move is numbered one past the last', () => {
    const room = playing();
    expect(canWriteMove(room, 'host-uid', 3)).toBe(false);
    expect(canWriteMove(room, 'host-uid', 5)).toBe(false);
  });

  test('no move or board outside a match', () => {
    for (const status of ['teamSelect', 'finished', 'abandoned'] as const) {
      expect(canWriteMove(playing({ status }), 'host-uid', 4)).toBe(false);
      expect(canWriteBoard(playing({ status }), 'host-uid')).toBe(false);
    }
  });

  test('the board goes to the side to act', () => {
    expect(canWriteBoard(playing({ turn: 'guest' }), 'guest-uid')).toBe(true);
    expect(canWriteBoard(playing({ turn: 'guest' }), 'host-uid')).toBe(false);
  });

  test('seats map to the match’s teams by who throws first', () => {
    expect(seatOfTeam('host', 0)).toBe('host');
    expect(seatOfTeam('host', 1)).toBe('guest');
    expect(seatOfTeam('guest', 0)).toBe('guest');
    expect(teamOfSeat('guest', 'host')).toBe(1);
    for (const first of ['host', 'guest'] as const)
      for (const team of [0, 1] as const) expect(teamOfSeat(first, seatOfTeam(first, team))).toBe(team);
  });

  test('move ids sort in throwing order', () => {
    expect(moveId(1)).toBe('000001');
    const ids = [12, 3, 100].map(moveId);
    expect([...ids].sort()).toEqual([3, 12, 100].map(moveId));
  });
});

describe('reading a room back', () => {
  test('a room parses back to itself', () => {
    for (const room of [waiting(), joined(), playing(), abandoned(playing())]) {
      expect(parseRoom(JSON.parse(JSON.stringify(room)))).toEqual(room);
    }
  });

  test('a room made before rematches (no since) reads as its first match', () => {
    const { since: _, ...old } = playing();
    expect(parseRoom(JSON.parse(JSON.stringify(old)))).toEqual(playing());
    expect(parseRoom({ ...playing(), since: 'ten' })).toBeNull();
  });

  test('anything else is not a room', () => {
    expect(parseRoom(null)).toBeNull();
    expect(parseRoom('room')).toBeNull();
    expect(parseRoom({ ...waiting(), code: 'ABC230' })).toBeNull();
    expect(parseRoom({ ...waiting(), status: 'lost' })).toBeNull();
    expect(parseRoom({ ...waiting(), turn: 'third' })).toBeNull();
    expect(parseRoom({ ...waiting(), teams: { host: null } })).toBeNull();
    expect(parseRoom({ ...waiting(), createdAt: { seconds: 1 } })).toBeNull();
  });
});
