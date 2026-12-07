// Issue #195: a baton can slip from the thrower's hand, by their stability, and go off short in a direction of
// its own, where it can still fell whatever it comes down on, the king included.

import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { Aim, INITIAL_AIM, SLIP, slipAim, throwDistance } from '../court';
import { Match } from '../Match';
import { other } from '../rules';
import { Rating, STANDARD_STATS, Stats, slipChance } from '../stats';
import { everyone, runToRest, seeded } from './headless';

beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const withStability = (stability: Rating): Stats => ({ ...STANDARD_STATS, stability });

/** Hands out `values` in turn, then 1 (no slip) for ever. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => (i < values.length ? values[i++] : 1);
}

/** A match whose members are all rated `stability`, with `slipRandom` deciding slips. */
function matchWith(stability: Rating, slipRandom: () => number): Match {
  const m = new Match(() => 1, slipRandom);
  m.setTeams(everyone(withStability(stability)));
  return m;
}

describe('how often a baton slips', () => {
  test('about 30% at stability 1, all but never at 5, less at every step up', () => {
    const chances = ([1, 2, 3, 4, 5] as const).map((s) => slipChance(withStability(s)));
    expect(chances).toEqual([0.3, 0.15, 0.06, 0.02, 0.005]);
  });

  test('over many throws, matches the chance for each stability', () => {
    for (const stability of [1, 3, 5] as const) {
      const random = seeded(stability);
      let slips = 0;
      const throws = 2000;
      for (let i = 0; i < throws; i++) {
        const m = matchWith(stability, random);
        m.throw(INITIAL_AIM);
        if (m.slipped) slips += 1;
      }
      expect(slips / throws).toBeCloseTo(slipChance(withStability(stability)), 1);
    }
  });
});

describe('where a slipped baton goes', () => {
  test('a short way in front of the thrower, whatever was aimed', () => {
    const random = seeded(195);
    const aims: Aim[] = [INITIAL_AIM, { x: -1.5, yaw: 0.3, pitch: 0.7, power: 1 }, { x: 0, yaw: 0, pitch: 0, power: 0 }];
    for (const aim of aims) {
      for (let i = 0; i < 200; i++) {
        const slip = slipAim(aim, random);
        expect(slip.x).toBe(aim.x);
        expect(Math.abs(slip.yaw)).toBeLessThanOrEqual(SLIP.maxYaw);
        const distance = throwDistance(slip, 4, 'baton');
        expect(distance).toBeGreaterThan(0.3);
        expect(distance).toBeLessThan(3.5);
      }
    }
  });

  test('off to either side, well past where a person can aim', () => {
    const random = seeded(7);
    const yaws = Array.from({ length: 500 }, () => slipAim(INITIAL_AIM, random).yaw);
    expect(Math.min(...yaws)).toBeLessThan(-SLIP.maxYaw * 0.9);
    expect(Math.max(...yaws)).toBeGreaterThan(SLIP.maxYaw * 0.9);
  });
});

describe('a slip in the match', () => {
  test('throws the slipped baton instead of the aimed one, and says so until the next throw is up', () => {
    // Slips (0 < 30%), then yaw 0.9 → 48° to the right, the lowest pitch and the softest power.
    const m = matchWith(1, sequence(0, 0.9, 0, 0));
    const aim: Aim = { x: 0, yaw: 0, pitch: INITIAL_AIM.pitch, power: 1 };
    m.throw(aim);
    expect(m.slipped).toBe(true);
    runToRest(m);
    const baton = m.world.baton.position;
    // Far short of the far baseline the full-power aim was headed for, and off to the right.
    expect(baton.z).toBeGreaterThan(m.world.throwLine - 3);
    expect(baton.x).toBeGreaterThan(0.2);
    expect(m.slipped).toBe(true);
    m.nextThrow();
    expect(m.slipped).toBe(false);
  });

  test('not at stability 5 when the roll is above its 0.5% chance', () => {
    const m = matchWith(5, () => 0.01);
    m.throw(INITIAL_AIM);
    expect(m.slipped).toBe(false);
  });

  test('never in the practice, whose match has no teams', () => {
    const m = new Match(() => 1, () => 0);
    m.throw(INITIAL_AIM);
    expect(m.slipped).toBe(false);
  });

  test('a slipped baton that comes down on the king fells it: a foul that loses the match', () => {
    // Slips, then yaw 0 (straight ahead), a 22.5° launch and 22.5% power.
    const m = matchWith(1, sequence(0, 0.5, 0.5, 0.5));
    const king = m.king;
    const slip = slipAim({ ...INITIAL_AIM, x: king.x }, sequence(0.5, 0.5, 0.5));
    // Stand so that the slipped baton comes down just short of the king, and strikes it on landing.
    const reach = throwDistance(slip, 0, 'baton');
    m.world.setThrowLine(king.z + reach - 0.2);
    m.world.standAt(king.x);
    m.throw({ ...INITIAL_AIM, x: king.x });
    expect(m.slipped).toBe(true);
    runToRest(m);
    expect(m.world.kingKnocked()).toBe(true);
    expect(m.rules.winner).toEqual({ team: other(m.rules.turn), by: 'foul' });
  });
});
