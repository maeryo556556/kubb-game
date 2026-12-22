import { describe, expect, test } from '@jest/globals';

import { Match, MatchSnapshot } from '../../game/Match';
import { TURN_LIMIT, newMatch } from '../../game/rules';
import { Move, parseBoard, parseMove, parseSnapshot, parseThrowParams } from '../board';
import {
  actingTeam,
  afterPlace,
  afterRelease,
  afterSettle,
  followed,
  nextFollow,
  openingOf,
  seatToAct,
  startFollow,
  squadsOf,
  winnerOf,
} from '../play';
import { Room } from '../room';
import { GUEST_SQUAD, HOST_SQUAD, UID, startedRoom } from './fakeServer';

const fresh = (): MatchSnapshot => new Match().snapshot()!;
const at = (phase: MatchSnapshot['phase'], rules: Partial<MatchSnapshot['rules']> = {}): MatchSnapshot => {
  const snap = fresh();
  return { ...snap, phase, rules: { ...snap.rules, ...rules } };
};
const RELEASED = { aim: { x: 0, yaw: 0, pitch: 0.6, power: 0.6 }, slipped: false };
const move = (seq: number, by: Move['by'], result: MatchSnapshot | null = null, kind: 'baton' | 'place' = 'baton'): Move => ({
  seq,
  by,
  params: kind === 'place' ? { kind, at: { x: 0, z: -2 } } : { kind, released: RELEASED },
  result,
});

describe('who acts', () => {
  test('the team to throw while it aims or picks the next baton up', () => {
    expect(actingTeam('aiming', newMatch())).toBe(0);
    expect(actingTeam('settled', { ...newMatch(), turn: 1 })).toBe(1);
  });

  test('the defenders while a penalty kubb is placed, the next team once the turn is over', () => {
    expect(actingTeam('placing', newMatch())).toBe(1);
    expect(actingTeam('turnOver', newMatch())).toBe(1);
  });

  test('no one once the match is won', () => {
    expect(actingTeam('over', newMatch())).toBeNull();
    expect(actingTeam('aiming', { ...newMatch(), winner: { team: 0, by: 'king' } })).toBeNull();
  });

  test('maps to the seats by who throws first', () => {
    expect(seatToAct('host', at('aiming'))).toBe('host');
    expect(seatToAct('guest', at('aiming'))).toBe('guest');
    expect(seatToAct('host', at('placing'))).toBe('guest');
  });
});

describe('the winner', () => {
  test('is the rules\' once the king falls', () => {
    expect(winnerOf(at('over', { winner: { team: 1, by: 'foul' } }))).toEqual({ team: 1, by: 'foul' });
  });

  test('is decided by the turn limit as the last turn ends', () => {
    const last = at('turnOver', { turn: 1, turnNumber: TURN_LIMIT * 2, batonsLeft: 0 });
    expect(winnerOf(last)).toEqual({ team: null, by: 'limit' });
    expect(seatToAct('host', last)).toBeNull();
    expect(winnerOf(at('turnOver', { turnNumber: 3 }))).toBeNull();
  });
});

describe('writing a move', () => {
  const room = startedRoom();

  test('only the side to act lets go of the next move', () => {
    expect(afterRelease(room, UID.host, 1)).toMatchObject({ lastMoveSeq: 1, version: room.version + 1 });
    expect(afterRelease(room, UID.guest, 1)).toBeNull();
    expect(afterRelease(room, UID.host, 2)).toBeNull();
    expect(afterRelease({ ...room, status: 'finished' }, UID.host, 1)).toBeNull();
  });

  test('settling passes the turn to whoever acts next', () => {
    const released = afterRelease(room, UID.host, 1)!;
    expect(afterSettle(released, UID.host, 1, at('settled'))).toMatchObject({ turn: 'host', status: 'playing' });
    const handed = afterSettle(released, UID.host, 1, at('turnOver'))!;
    expect(handed).toMatchObject({ turn: 'guest', status: 'playing', board: { seq: 1 }, version: released.version + 1 });
    expect(afterSettle(released, UID.guest, 1, at('settled'))).toBeNull();
    // Only the move just written.
    expect(afterSettle(released, UID.host, 2, at('settled'))).toBeNull();
  });

  test('settling a won match finishes the room with the winner\'s seat', () => {
    const released = afterRelease({ ...room, first: 'guest', turn: 'guest' }, UID.guest, 1)!;
    const won = afterSettle(released, UID.guest, 1, at('over', { winner: { team: 0, by: 'king' } }))!;
    expect(won).toMatchObject({ status: 'finished', turn: null, result: { winner: 'guest' } });
    const drawn = afterSettle(released, UID.guest, 1, at('turnOver', { turn: 1, turnNumber: TURN_LIMIT * 2 }))!;
    expect(drawn).toMatchObject({ status: 'finished', result: { winner: null } });
  });

  test('a placement is let go and settled in one write', () => {
    const placing: Room = { ...room, turn: 'guest' };
    const placed = afterPlace(placing, UID.guest, 1, at('aiming'))!;
    expect(placed).toMatchObject({ lastMoveSeq: 1, turn: 'host', version: room.version + 1, board: { seq: 1 } });
    expect(afterPlace(placing, UID.host, 1, at('aiming'))).toBeNull();
  });
});

describe('following the other side', () => {
  const start = { applied: 0, replaying: null };

  test('throws the other side\'s throw again as soon as it is out', () => {
    const step = nextFollow(start, [move(1, 'guest')], 'host');
    expect(step).toEqual({ kind: 'replay', seq: 1, params: { kind: 'baton', released: RELEASED } });
    const replaying = followed(start, step);
    // Its board is in, but the replay is still in the air: wait for it.
    expect(nextFollow(replaying, [move(1, 'guest', fresh())], 'host')).toEqual({ kind: 'wait' });
    const resting = { ...replaying, replaying: { seq: 1, resting: true } };
    expect(nextFollow(resting, [move(1, 'guest')], 'host')).toEqual({ kind: 'wait' });
    const apply = nextFollow(resting, [move(1, 'guest', fresh())], 'host');
    expect(apply).toEqual({ kind: 'apply', seq: 1, board: fresh() });
    expect(followed(resting, apply)).toEqual({ applied: 1, replaying: null });
  });

  test('waits on its own throw while it is in the air here, and takes its own board back after a reload', () => {
    expect(nextFollow(start, [move(1, 'host')], 'host', 1)).toEqual({ kind: 'wait' });
    expect(nextFollow(start, [move(1, 'host', fresh())], 'host')).toMatchObject({ kind: 'apply', seq: 1 });
  });

  test('voids its own throw that has no result and is not in the air here (the page went mid-throw)', () => {
    const step = nextFollow({ applied: 4, replaying: null }, [move(5, 'host')], 'host', null);
    expect(step).toEqual({ kind: 'void', seq: 5 });
    expect(followed({ applied: 4, replaying: null }, step)).toEqual({ applied: 5, replaying: null });
    // Another throw of its own in the air here is not the one: that is the lost one still.
    expect(nextFollow({ applied: 4, replaying: null }, [move(5, 'host')], 'host', 6)).toEqual({ kind: 'void', seq: 5 });
    // The other side's throw without a result is theirs to void: here it is replayed and waited on.
    expect(nextFollow({ applied: 4, replaying: null }, [move(5, 'guest')], 'host')).toMatchObject({ kind: 'replay', seq: 5 });
  });

  test('starts from the room\'s board, or from where the current match started', () => {
    const room = startedRoom();
    expect(startFollow(room)).toEqual({ applied: 0, replaying: null });
    expect(startFollow({ ...room, since: 40, lastMoveSeq: 41 })).toEqual({ applied: 40, replaying: null });
    expect(startFollow({ ...room, since: 40, lastMoveSeq: 43, board: { seq: 42, match: fresh() } })).toEqual({ applied: 42, replaying: null });
  });

  test('puts a placement over without throwing anything', () => {
    expect(nextFollow(start, [move(1, 'guest', null, 'place')], 'host')).toEqual({ kind: 'wait' });
    expect(nextFollow(start, [move(1, 'guest', fresh(), 'place')], 'host')).toMatchObject({ kind: 'apply', seq: 1 });
  });

  test('catches up on moves it fell behind on without replaying them, then replays the latest', () => {
    const moves = [move(1, 'guest', fresh()), move(2, 'guest', fresh()), move(3, 'guest')];
    expect(nextFollow(start, moves, 'host')).toMatchObject({ kind: 'apply', seq: 1 });
    expect(nextFollow({ applied: 1, replaying: null }, moves, 'host')).toMatchObject({ kind: 'apply', seq: 2 });
    expect(nextFollow({ applied: 2, replaying: null }, moves, 'host')).toMatchObject({ kind: 'replay', seq: 3 });
    expect(nextFollow({ applied: 3, replaying: null }, moves, 'host')).toEqual({ kind: 'wait' });
  });
});

describe('the opening', () => {
  test('is the same on both devices for a room, and plays the first seat as 先手', () => {
    const room = startedRoom();
    expect(openingOf(room)).toEqual(openingOf(JSON.parse(JSON.stringify(room))));
    expect(squadsOf(room)).toEqual({ 0: HOST_SQUAD, 1: GUEST_SQUAD });
    expect(squadsOf({ ...room, first: 'guest' })).toEqual({ 0: GUEST_SQUAD, 1: HOST_SQUAD });
  });

  test('differs from match to match in the same room', () => {
    const room = startedRoom();
    const openings = new Set([0, 37, 81, 120, 166].map((since) => JSON.stringify(openingOf({ ...room, since }))));
    expect(openings.size).toBeGreaterThan(1);
  });

  test('differs from room to room', () => {
    const codes = ['ABC234', 'XYZ789', 'KMN456', 'PQR222', 'HJK333', 'STU999'];
    const openings = new Set(codes.map((c) => JSON.stringify(openingOf(startedRoom(c)))));
    expect(openings.size).toBeGreaterThan(1);
  });
});

describe('reading moves and boards back', () => {
  test('takes what was written', () => {
    const m = move(3, 'guest', fresh());
    expect(parseMove(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(parseBoard({ seq: 2, match: fresh() })).toEqual({ seq: 2, match: fresh() });
  });

  test('refuses what no device wrote', () => {
    expect(parseThrowParams({ kind: 'baton', released: { aim: { x: 0, yaw: 0, pitch: 0.6 }, slipped: false } })).toBeNull();
    expect(parseThrowParams({ kind: 'teleport', at: { x: 0, z: 0 } })).toBeNull();
    expect(parseThrowParams({ kind: 'place', at: { x: 'a', z: 0 } })).toBeNull();
    expect(parseMove({ ...move(1, 'host'), by: 'someone' })).toBeNull();
    expect(parseMove({ ...move(0, 'host') })).toBeNull();
    expect(parseSnapshot({ ...fresh(), phase: 'flying' })).toBeNull();
    expect(parseSnapshot({ ...fresh(), rules: { ...fresh().rules, kubbs: { zz: { half: 0, role: 'base' } } } })).toBeNull();
    const snap = fresh();
    expect(parseSnapshot({ ...snap, world: { ...snap.world, pieces: snap.world.pieces.slice(1) } })).toBeNull();
    expect(parseBoard({ seq: -1, match: fresh() })).toBeNull();
  });

  test('the match record rides the board; a board from before it reads back with an empty one', () => {
    const stats = {
      0: { kubbsFelled: 3, batonThrows: 6, batonHits: 2, bestThrow: 2 },
      1: { kubbsFelled: 1, batonThrows: 4, batonHits: 1, bestThrow: 1 },
    };
    expect(parseSnapshot({ ...fresh(), stats })?.stats).toEqual(stats);
    const { stats: _dropped, ...before } = fresh();
    expect(parseSnapshot(before)?.stats).toEqual({
      0: { kubbsFelled: 0, batonThrows: 0, batonHits: 0, bestThrow: 0 },
      1: { kubbsFelled: 0, batonThrows: 0, batonHits: 0, bestThrow: 0 },
    });
    expect(parseSnapshot({ ...fresh(), stats: { 0: stats[0] } })).toBeNull();
    expect(parseSnapshot({ ...fresh(), stats: { ...stats, 1: { ...stats[1], batonHits: -1 } } })).toBeNull();
  });

  test('a move whose board does not read is a move not settled yet', () => {
    expect(parseMove({ ...move(1, 'host'), result: { nonsense: true } })?.result).toBeNull();
  });
});
