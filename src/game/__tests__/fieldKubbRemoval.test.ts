// Issue #244: a field kubb leaves the field the moment it goes down, out of the physics and out of sight, and still
// counts as felled exactly as one lying on the grass did. Base kubbs and the king stay where they fall.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { INITIAL_AIM } from '../court';
import { aimAtKubb } from '../cpu';
import { Match } from '../Match';
import { countIn, newMatch } from '../rules';
import { runToRest } from './headless';

/** Freezes cannon-es's clock so it never drops substeps: the same throw plays out the same on any machine. */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** A baton that drops just past the throwing line, far from every kubb and the king. */
const SHORT = { ...INITIAL_AIM, power: 0.05 };
const STEP = 1 / 450;

const tip = (m: Match, id: string) =>
  m.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);

/** What is drawn of a piece is its body, so a body under the grass that collides with nothing is gone from both. */
function cleared(m: Match, id: string): boolean {
  const { body } = m.world.piece(id);
  return body.position.y < 0 && !body.collisionResponse && body.type === CANNON.Body.KINEMATIC;
}

/**
 * Team 0 to throw at two field kubbs in team 1's half, a0 and a1, with b0 turned into a field kubb standing in team
 * 0's own half (where only a slipped baton reaches).
 */
function withFieldKubbs(): Match {
  const s = newMatch();
  const m = new Match();
  m.load({
    rules: {
      ...s,
      kubbs: {
        ...s.kubbs,
        a0: { half: 1, role: 'field' },
        a1: { half: 1, role: 'field' },
        b0: { half: 0, role: 'field' },
      },
    },
    moved: { a0: { x: 1.2, z: -1.5 }, a1: { x: -1.2, z: -1.5 }, b0: { x: 1.2, z: 1.5 } },
    off: [],
  });
  return m;
}

describe('a felled field kubb leaves the field at once (issue #244)', () => {
  test('on the very physics step it goes down, out of every collision and under the grass', () => {
    const m = withFieldKubbs();
    m.throw(SHORT);
    m.world.step(STEP);
    expect(cleared(m, 'a0')).toBe(false);
    tip(m, 'a0');
    m.world.step(STEP);
    expect(cleared(m, 'a0')).toBe(false);
    // Still down, and noted as going down on that step.
    expect(m.world.knockedKubbs()).toContain('a0');
    expect(m.world.fallOrder()).toEqual([['a0']]);
    for (let i = 0; i < 600; i++) m.world.step(STEP);
    expect(cleared(m, 'a0')).toBe(true);
    // Off the field: nothing can be thrown in onto it, and the field still has its other kubbs.
    expect(m.world.occupiedSpots()).not.toContainEqual({ x: 1.2, z: -1.5 });
    expect(cleared(m, 'a1')).toBe(false);
  });

  test('a field kubb a real baton fells lies until it stops, then sinks away', () => {
    const m = withFieldKubbs();
    const aim = aimAtKubb(m, 'a0');
    m.world.standAt(aim.x);
    m.throw(aim);
    let wentDown = false;
    let sawLying = false;
    for (let i = 0; i < 4500 && m.phase === 'flying'; i++) {
      if (m.world.step(1 / 60)) m.settle();
      if (m.world.knockedKubbs().includes('a0')) {
        wentDown = true;
        if (!cleared(m, 'a0')) sawLying = true;
      }
    }
    expect(wentDown).toBe(true);
    expect(sawLying).toBe(true);
    expect(m.rules.down).toContain('a0');
    expect(cleared(m, 'a0')).toBe(true);
  });

  test('base kubbs and the king are left lying where they fall', () => {
    const m = withFieldKubbs();
    m.throw(SHORT);
    tip(m, 'b3');
    m.world.step(STEP);
    expect(m.world.knockedKubbs()).toContain('b3');
    expect(cleared(m, 'b3')).toBe(false);
    expect(m.world.piece('b3').body.position.y).toBeGreaterThan(0);

    const k = withFieldKubbs();
    k.throw(SHORT);
    tip(k, 'king');
    k.world.step(STEP);
    expect(k.world.kingKnocked()).toBe(true);
    expect(cleared(k, 'king')).toBe(false);
  });

  test('a field kubb in the thrower own half, knocked by a stray baton, is stood back up where it stood', () => {
    const m = withFieldKubbs();
    m.throw(SHORT);
    tip(m, 'b0');
    m.world.step(STEP);
    expect(cleared(m, 'b0')).toBe(false);
    runToRest(m);
    // As before: it does not count for the thrower, and stands again on its spot.
    expect(m.rules.down).not.toContain('b0');
    expect(cleared(m, 'b0')).toBe(false);
    expect(m.world.knockedKubbs()).not.toContain('b0');
    expect(m.world.positionOf('b0').x).toBeCloseTo(1.2);
    expect(m.world.positionOf('b0').z).toBeCloseTo(1.5);
  });
});

describe('a cleared field kubb is judged as one left lying was (issue #244)', () => {
  /**
   * Plays the same throw twice: once as the game now does, once with the field kubbs left lying where they fall
   * until the throw is judged, as before. The baton drops short and the kubbs stand apart, so nothing but the
   * clearing tells the two apart.
   */
  function both(play: (m: Match) => void, keepLying: boolean): Match {
    const m = withFieldKubbs();
    m.throw(SHORT);
    if (keepLying) m.world.setFieldKubbs([]);
    play(m);
    return m;
  }
  const judged = (m: Match) => ({
    rules: m.rules,
    hit: m.hit,
    phase: m.phase,
    left0: countIn(m.rules, 0),
    left1: countIn(m.rules, 1),
    knocked: m.world.knockedKubbs().sort(),
    lineAfter: (() => {
      m.nextThrow();
      return m.world.throwLine;
    })(),
  });

  test('one field kubb felled: counted, the same hit, the same kubbs left and the same advantage line', () => {
    const play = (m: Match) => {
      tip(m, 'a0');
      runToRest(m);
    };
    const now = both(play, false);
    const before = both(play, true);
    expect(now.rules.down).toEqual(['a0']);
    expect(now.hit).toEqual({ kind: 'single' });
    expect(judged(now)).toEqual(judged(before));
  });

  test('both field kubbs and then a base kubb in one throw: all three count, as before', () => {
    const play = (m: Match) => {
      tip(m, 'a0');
      m.world.step(STEP);
      tip(m, 'a1');
      m.world.step(STEP);
      tip(m, 'b3');
      runToRest(m);
    };
    const now = both(play, false);
    const before = both(play, true);
    expect(now.rules.down).toEqual(['a0', 'a1', 'b3']);
    expect(now.hit).toEqual({ kind: 'multi', count: 3, cleared: false });
    expect(judged(now)).toEqual(judged(before));
  });

  test('a base kubb felled while a field kubb stands is stood up again, as before', () => {
    const play = (m: Match) => {
      tip(m, 'b3');
      runToRest(m);
    };
    const now = both(play, false);
    const before = both(play, true);
    expect(now.rules.down).toEqual([]);
    expect(now.hit).toEqual({ kind: 'restand' });
    expect(judged(now)).toEqual(judged(before));
  });

  test('at the end of the turn the felled field kubbs are the ones to throw in, as before', () => {
    const play = (m: Match) => {
      tip(m, 'a0');
      runToRest(m);
      while (m.phase === 'settled') {
        m.nextThrow();
        m.throw(SHORT);
        runToRest(m);
      }
      m.nextTurn();
    };
    const now = both(play, false);
    const before = both(play, true);
    expect(now.rules.inkast).toEqual(['a0']);
    expect(now.rules).toEqual(before.rules);
    expect(now.world.knockedKubbs()).toEqual(before.world.knockedKubbs());
  });
});
