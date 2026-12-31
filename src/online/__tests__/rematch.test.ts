import { describe, expect, test } from '@jest/globals';

import { Match } from '../../game/Match';
import { startFollow } from '../play';
import { rematched, withRematch } from '../rematch';
import { Room } from '../room';
import { withReady } from '../teamSelect';
import { GUEST_SQUAD, HOST_SQUAD, startedRoom } from './fakeServer';

/** A room whose match the host won after 37 moves. */
function finishedRoom(): Room {
  const room = startedRoom();
  return {
    ...room,
    status: 'finished',
    turn: null,
    lastMoveSeq: 37,
    board: { seq: 37, match: new Match().snapshot()! },
    result: { winner: 'host' },
  };
}

describe('a rematch', () => {
  test('waits for both: one wish alone changes only that side', () => {
    const room = finishedRoom();
    const asked = withRematch(room, 'guest', true)!;
    expect(asked).toMatchObject({ status: 'finished', rematch: { host: false, guest: true }, version: room.version + 1 });
    expect(withRematch(asked, 'guest', true)).toBeNull();
    expect(withRematch(asked, 'guest', false)).toMatchObject({ rematch: { host: false, guest: false } });
  });

  test('starts with the second wish, in the same write: team select again, the squads kept, no one ready', () => {
    const asked = withRematch(finishedRoom(), 'host', true)!;
    const next = withRematch(asked, 'guest', true)!;
    expect(next).toMatchObject({
      status: 'teamSelect',
      teams: { host: HOST_SQUAD, guest: GUEST_SQUAD },
      ready: { host: false, guest: false },
      rematch: { host: false, guest: false },
      turn: null,
      board: null,
      result: null,
      version: asked.version + 1,
    });
  });

  test('tosses the coin again for who throws first, and numbers the next match\'s moves on from the last', () => {
    const room = finishedRoom();
    // 裏: the guest throws first this time, whatever the last match's toss said.
    const next = withRematch(withRematch(room, 'host', true)!, 'guest', true, () => 0.9)!;
    expect(next.first).toBe('guest');
    expect(next.since).toBe(37);
    expect(next.lastMoveSeq).toBe(37);
    expect(startFollow(next)).toEqual({ applied: 37, replaying: null });
    // Each rematch is its own toss, not an alternation: 表 and 裏 are both possible again.
    expect(
      withRematch(withRematch({ ...next, status: 'finished' }, 'guest', true)!, 'host', true, () => 0.1)!.first,
    ).toBe('host');
    expect(
      withRematch(withRematch({ ...next, status: 'finished' }, 'guest', true)!, 'host', true, () => 0.9)!.first,
    ).toBe('guest');
  });

  test('the kept squads can go ready straight away, and the second ready starts the match', () => {
    let room = withRematch(withRematch(finishedRoom(), 'host', true)!, 'guest', true, () => 0.9)!;
    room = withReady(room, 'host', true)!;
    room = withReady(room, 'guest', true)!;
    expect(room).toMatchObject({ status: 'playing', turn: 'guest' });
  });

  test('only once the match is over', () => {
    expect(withRematch(startedRoom(), 'host', true)).toBeNull();
    expect(withRematch({ ...finishedRoom(), status: 'abandoned' }, 'host', true)).toBeNull();
  });

  test('both wishes left standing (a write lost on the way) are started by whoever sees them', () => {
    const stuck: Room = { ...finishedRoom(), rematch: { host: true, guest: true } };
    expect(rematched(stuck)).toMatchObject({ status: 'teamSelect', since: 37, version: stuck.version + 1 });
    expect(rematched(finishedRoom())).toBeNull();
  });
});
