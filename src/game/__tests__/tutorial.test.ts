import { afterEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { BATONS_PER_TURN, INITIAL_AIM, PLAYER_BASELINE_Z } from '../court';
import { planThrow } from '../cpu';
import { Match } from '../Match';
import { countIn } from '../rules';
import { LESSONS, Lesson, progress } from '../tutorial';
import { runToRest, seeded } from './headless';

const lesson = (title: string): Lesson => {
  const found = LESSONS.find((l) => l.title === title);
  if (!found) throw new Error(`no lesson ${title}`);
  return found;
};

function start(l: Lesson): Match {
  const m = new Match();
  m.load(l.position());
  return m;
}

const tip = (m: Match, id: string) =>
  m.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);

/** Throws and settles without the physics; `effect` says what the throw did to the field. */
function throwWith(m: Match, effect: () => void = () => {}): void {
  m.throw(INITIAL_AIM);
  effect();
  m.settle();
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('each lesson', () => {
  test.each(LESSONS.map((l) => [l.title, l] as const))('%s starts with the player to aim, not yet cleared', (_, l) => {
    const m = start(l);
    expect(m.rules.turn).toBe(0);
    expect(m.phase).toBe('aiming');
    expect(progress(l, m)).toEqual({ kind: 'playing' });
  });
});

describe('judging', () => {
  test('バトンを投げてみよう clears after any baton comes to rest', () => {
    const l = lesson('バトンを投げてみよう');
    const m = start(l);
    m.throw(INITIAL_AIM);
    expect(progress(l, m)).toEqual({ kind: 'playing' });
    m.settle();
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('クッブを倒そう clears on a felled kubb, and fails once the batons run out without one', () => {
    const l = lesson('クッブを倒そう');
    const m = start(l);
    throwWith(m);
    expect(progress(l, m)).toEqual({ kind: 'playing' });
    m.nextThrow();
    throwWith(m, () => tip(m, 'b1'));
    expect(progress(l, m)).toEqual({ kind: 'cleared' });

    const missed = start(l);
    for (let i = 0; i < BATONS_PER_TURN; i++) {
      if (missed.phase === 'settled') missed.nextThrow();
      throwWith(missed);
    }
    expect(progress(l, missed)).toEqual({ kind: 'failed', reason: 'バトンを使い切りました' });
  });

  test('felling the king with kubbs standing fails even a lesson whose goal it reached', () => {
    const l = lesson('クッブを倒そう');
    const m = start(l);
    throwWith(m, () => {
      tip(m, 'b1');
      tip(m, 'king');
    });
    expect(progress(l, m).kind).toBe('failed');
  });

  test('インカスト holds two kubbs off the field, and clears once both are in', () => {
    const l = lesson('インカスト');
    const m = start(l);
    expect(m.throwing).toBe('inkast');
    expect(m.rules.inkast).toEqual(['a0', 'a1']);
    expect(m.world.projectile).toBe(m.world.piece('a0').body);
    for (const id of ['a0', 'a1']) {
      throwWith(m, () => m.world.piece(id).body.position.set(1, 0.075, -1.5));
    }
    expect(m.rules.inkast).toEqual([]);
    expect(countIn(m.rules, 1)).toEqual({ base: 5, field: 2 });
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('インカスト fails when a kubb goes out twice', () => {
    const l = lesson('インカスト');
    const m = start(l);
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    expect(progress(l, m)).toEqual({ kind: 'playing' });
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    expect(progress(l, m).kind).toBe('failed');
  });

  test('フィールドクッブから倒す throws from the advantage line; a base kubb felled first is stood back up', () => {
    const l = lesson('フィールドクッブから倒す');
    const m = start(l);
    expect(m.world.throwLine).toBeLessThan(PLAYER_BASELINE_Z);
    expect(m.world.positionOf('a2')).toEqual({ x: 1.2, z: -1.6 });

    throwWith(m, () => tip(m, 'b0'));
    expect(m.rules.down).toEqual([]);
    expect(m.world.knockedKubbs()).toEqual([]);
    expect(progress(l, m)).toEqual({ kind: 'playing' });

    m.nextThrow();
    throwWith(m, () => tip(m, 'a2'));
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('キングを倒して勝つ starts with the opponent half cleared, and clears on a legal king', () => {
    const l = lesson('キングを倒して勝つ');
    const m = start(l);
    expect(countIn(m.rules, 1)).toEqual({ base: 0, field: 0 });
    throwWith(m, () => tip(m, 'king'));
    expect(m.rules.winner).toEqual({ team: 0, by: 'king' });
    expect(progress(l, m)).toEqual({ kind: 'cleared' });
  });

  test('loading a lesson again starts it over', () => {
    const l = lesson('インカスト');
    const m = start(l);
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    throwWith(m, () => m.world.piece('a0').body.position.set(0, 0.075, 2));
    m.load(l.position());
    expect(m.inkastPlacements).toBe(0);
    expect(m.rules.inkast).toEqual(['a0', 'a1']);
    expect(progress(l, m)).toEqual({ kind: 'playing' });
  });
});

// Every lesson can be cleared on the real physics: the CPU's throws, with its usual spread, get
// through each within a few tries.
test.each(LESSONS.map((l) => [l.title, l] as const))('%s can be cleared on the real physics', (_, l) => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
  const random = seeded(7);
  const m = new Match();
  for (let tries = 0; tries < 5; tries++) {
    m.load(l.position());
    while (progress(l, m).kind === 'playing') {
      if (m.phase === 'settled') m.nextThrow();
      const aim = planThrow(m, undefined, random).aim;
      m.world.standAt(aim.x);
      m.throw(aim);
      runToRest(m);
    }
    if (progress(l, m).kind === 'cleared') return;
  }
  throw new Error(`${l.title} not cleared in 5 tries`);
}, 60_000);
