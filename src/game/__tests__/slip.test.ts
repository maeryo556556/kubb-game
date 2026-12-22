// Issues #195 and #209: a baton can slip from the thrower's hand, by their stability, and go off toward the king
// by a direction and a distance of its own, where it can fell whatever it comes down on, the king included.

import { describe, expect, test } from '@jest/globals';

import { Aim, INITIAL_AIM, PLAYER_BASELINE_Z, SLIP, flightArc, handSpot, slipAim } from '../court';
import { Match } from '../Match';
import { other } from '../rules';
import { Rating, STANDARD_STATS, Stats, slipChance } from '../stats';
import { everyone, runToRest, seeded } from './headless';

const withStability = (stability: Rating): Stats => ({
  ...STANDARD_STATS,
  stability,
});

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
  test('about 30% at stability 2, all but never at 10, as the old 1-5 did', () => {
    const chances = ([2, 4, 6, 8, 10] as const).map((s) => slipChance(withStability(s)));
    expect(chances).toEqual([0.3, 0.15, 0.06, 0.02, 0.005]);
  });

  test('odd stabilities fall halfway between their neighbours, and every point up slips less', () => {
    const chances = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).map((s) => slipChance(withStability(s)));
    for (let i = 1; i < chances.length; i++) expect(chances[i]).toBeLessThan(chances[i - 1]);
    for (let i = 1; i < chances.length - 1; i += 2) expect(chances[i + 1]).toBeCloseTo((chances[i] + chances[i + 2]) / 2, 10);
  });

  test('over many throws, matches the chance for each stability', () => {
    for (const stability of [2, 6, 10] as const) {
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
  const king = { x: 0, z: 0 };

  test('forward toward the king, coming down around its line, whatever was aimed and wherever the line is', () => {
    const random = seeded(209);
    const aims: Aim[] = [
      INITIAL_AIM,
      { x: -2.2, yaw: 0.3, pitch: 0.7, power: 1 },
      { x: 2.2, yaw: 0, pitch: 0, power: 0 },
    ];
    for (const lineZ of [PLAYER_BASELINE_Z, 2, 1]) {
      for (const aim of aims) {
        for (let i = 0; i < 200; i++) {
          const slip = slipAim(aim, lineZ, king, random);
          expect(slip.x).toBe(aim.x);
          expect(Math.abs(slip.yaw)).toBeLessThanOrEqual(SLIP.maxYaw);
          const hand = handSpot(aim.x, lineZ);
          const [land] = flightArc(slip, lineZ, 'baton', 1);
          // Ahead of the thrower, and more ahead than to either side.
          expect(hand.z - land.z).toBeGreaterThan(Math.abs(land.x - hand.x));
          const share = (hand.z - land.z) / (hand.z - king.z);
          expect(share).toBeGreaterThan(SLIP.reach.min - 0.01);
          expect(share).toBeLessThan(SLIP.reach.max + 0.01);
        }
      }
    }
  });

  test('to either side of the king, and both short of its line and past it', () => {
    const random = seeded(7);
    const lands = Array.from(
      { length: 500 },
      () => flightArc(slipAim(INITIAL_AIM, PLAYER_BASELINE_Z, king, random), PLAYER_BASELINE_Z, 'baton', 1)[0],
    );
    // The line from the thrower at x = 1 to the king crosses x = 0 at the king's line.
    const sides = lands.map((l) => l.x - l.z / handSpot(1, PLAYER_BASELINE_Z).z);
    expect(Math.min(...sides)).toBeLessThan(-0.3);
    expect(Math.max(...sides)).toBeGreaterThan(0.3);
    expect(lands.some((l) => l.z > 0.5)).toBe(true);
    expect(lands.some((l) => l.z < -0.1)).toBe(true);
  });

  test('scattered across the front, not centred on the king', () => {
    const random = seeded(11);
    const yaws = Array.from({ length: 2000 }, () => slipAim({ ...INITIAL_AIM, x: 0 }, PLAYER_BASELINE_Z, king, random).yaw);
    // From x = 0 the king is straight ahead; only a small share of slips head within 5 degrees of it.
    const nearKing = yaws.filter((y) => Math.abs(y) < (5 * Math.PI) / 180).length / yaws.length;
    expect(nearKing).toBeLessThan(0.2);
    // And the outer parts of the front are well used.
    const wide = yaws.filter((y) => Math.abs(y) > (25 * Math.PI) / 180).length / yaws.length;
    expect(wide).toBeGreaterThan(0.25);
  });
});

describe('a slip in the match', () => {
  test('throws the slipped baton instead of the aimed one, and says so until the next throw is up', () => {
    // Slips (0 < 30%), then 25° right of the king, the lowest pitch and the shortest reach.
    const m = matchWith(2, sequence(0, 1, 1, 0, 0));
    const aim: Aim = { x: 0, yaw: 0, pitch: INITIAL_AIM.pitch, power: 1 };
    m.throw(aim);
    expect(m.slipped).toBe(true);
    runToRest(m);
    const baton = m.world.baton.position;
    // Far short of the far baseline the full-power aim was headed for, and off to the right.
    expect(baton.z).toBeGreaterThan(-2);
    expect(baton.x).toBeGreaterThan(0.2);
    expect(m.slipped).toBe(true);
    m.nextThrow();
    expect(m.slipped).toBe(false);
  });

  test('not at stability 10 when the roll is above its 0.5% chance', () => {
    const m = matchWith(10, () => 0.01);
    m.throw(INITIAL_AIM);
    expect(m.slipped).toBe(false);
  });

  test('never in the practice, whose match has no teams', () => {
    const m = new Match(() => 1, () => 0);
    m.throw(INITIAL_AIM);
    expect(m.slipped).toBe(false);
  });

  test('a slipped baton that comes down on the king fells it: a foul that loses the match', () => {
    // Slips, then straight at the king, a 21.5° launch, and comes down on it at 101.6% of the way to its line.
    const m = matchWith(2, sequence(0, 0.5, 0.5, 0.5, 0.943));
    const king = m.king;
    m.world.standAt(king.x);
    m.throw({ ...INITIAL_AIM, x: king.x });
    expect(m.slipped).toBe(true);
    runToRest(m);
    expect(m.world.kingKnocked()).toBe(true);
    expect(m.rules.winner).toEqual({ team: other(m.rules.turn), by: 'foul' });
  });

  test('fells the king now and then, down to luck: neither never nor always', () => {
    const throws = 150;
    let felled = 0;
    for (let i = 0; i < throws; i++) {
      const random = seeded(209 + i);
      const m = matchWith(2, sequence(0, ...Array.from({ length: 4 }, random)));
      m.world.standAt(INITIAL_AIM.x);
      m.throw(INITIAL_AIM);
      runToRest(m);
      if (m.world.kingKnocked()) felled += 1;
    }
    expect(felled / throws).toBeGreaterThan(0.002);
    expect(felled / throws).toBeLessThan(0.25);
  });
});
