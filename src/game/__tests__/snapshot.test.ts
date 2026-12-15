import { describe, expect, test } from '@jest/globals';

import { planThrow } from '../cpu';
import { Match, MatchSnapshot } from '../Match';
import { TURN_LIMIT, newMatch } from '../rules';
import { runToRest, seeded } from './headless';

/** A match `throws` throws into play with the computer on both sides, left at rest. */
function played(seed: number, throws: number): Match {
  const random = seeded(seed);
  const match = new Match(seeded(seed + 1), seeded(seed + 2));
  for (let n = 0; n < throws; n++) {
    if (match.phase === 'settled') match.nextThrow();
    if (match.phase === 'turnOver') match.nextTurn();
    if (match.phase !== 'aiming') break;
    match.throw(planThrow(match, undefined, random).aim);
    runToRest(match);
  }
  return match;
}

/** Firestore keeps what JSON keeps: a snapshot must come through it unchanged. */
const overTheWire = (snap: MatchSnapshot): MatchSnapshot => JSON.parse(JSON.stringify(snap));

describe('a match snapshot', () => {
  test('is null while a throw is in the air', () => {
    const match = new Match();
    match.throw({ x: 0, yaw: 0, pitch: 0.6, power: 0.6 });
    expect(match.snapshot()).toBeNull();
  });

  test.each([1, 3, 7, 12])('restored into another match after %i throws, stands exactly as the first', (throws) => {
    const first = played(throws * 31, throws);
    const snap = first.snapshot()!;
    expect(overTheWire(snap)).toEqual(snap);
    // Firestore refuses a document with an undefined value anywhere in it, where JSON would drop it.
    expect(JSON.stringify(snap, (_, v) => (v === undefined ? 'UNDEFINED' : v))).not.toContain('UNDEFINED');

    const second = new Match();
    second.restore(overTheWire(snap));
    expect(second.snapshot()).toEqual(snap);
    expect(second.phase).toBe(first.phase);
    expect(second.thrower).toBe(first.thrower);
    expect(second.world.knockedKubbs().sort()).toEqual(first.world.knockedKubbs().sort());
    expect(second.world.throwLine).toBe(first.world.throwLine);
  });

  test('restored, plays on as the first does: the next baton, the next turn', () => {
    const first = played(5, 2);
    const second = new Match();
    second.restore(first.snapshot()!);
    for (const m of [first, second]) {
      if (m.phase === 'settled') m.nextThrow();
      else if (m.phase === 'turnOver') m.nextTurn();
    }
    expect(second.snapshot()).toEqual(first.snapshot());
  });

  test('carries what the last throw achieved, so the other device shows it too', () => {
    const first = played(11, 4);
    const second = new Match();
    second.restore(first.snapshot()!);
    expect(second.hit).toEqual(first.hit);
    expect(second.notice).toBe(first.notice);
    expect(second.praise).toEqual(first.praise);
  });
});

describe('replaying a throw made elsewhere', () => {
  test('launches exactly as the throw it copies, slip and all, from the same field', () => {
    // Slips every time: the replay must take the slipped aim as it was, without a chance of its own.
    const thrower = new Match(() => 1, () => 0);
    thrower.setTeams({ 0: Array(6).fill({ ...thrower.throwerStats }), 1: Array(6).fill({ ...thrower.throwerStats }) });
    const before = thrower.snapshot()!;
    thrower.throw({ x: 0.3, yaw: 0.02, pitch: 0.6, power: 0.7 });
    expect(thrower.released?.slipped).toBe(true);

    const watcher = new Match(() => 0.5, () => 0.99);
    watcher.restore(before);
    watcher.replay(thrower.released!);
    expect(watcher.phase).toBe('flying');
    expect(watcher.slipped).toBe(true);
    for (let i = 0; i < 5; i++) {
      thrower.world.step(1 / 60);
      watcher.world.step(1 / 60);
    }
    const at = (m: Match) => m.world.baton.position;
    expect(at(watcher).x).toBeCloseTo(at(thrower).x, 6);
    expect(at(watcher).y).toBeCloseTo(at(thrower).y, 6);
    expect(at(watcher).z).toBeCloseTo(at(thrower).z, 6);
  });

  test('does nothing unless something is in hand', () => {
    const match = played(3, 1);
    expect(match.phase).not.toBe('aiming');
    match.replay({ aim: { x: 0, yaw: 0, pitch: 0.6, power: 0.6 }, slipped: false });
    expect(match.phase).not.toBe('flying');
  });
});

describe('the turn limit', () => {
  test('ends the match as the last turn is handed over, with nothing left to throw', () => {
    const match = new Match();
    match.load({ rules: { ...newMatch(), turn: 1, turnNumber: TURN_LIMIT * 2, batonsLeft: 0 }, moved: {}, off: [] });
    // Load starts the turn; play it out as a turn with no batons left.
    match.restore({ ...match.snapshot()!, phase: 'turnOver' });
    match.nextTurn();
    expect(match.rules.winner).toEqual({ team: null, by: 'limit' });
    expect(match.phase).toBe('over');
  });
});
