import { describe, expect, test } from '@jest/globals';

import { Aim, BATON, PLAYER_BASELINE_Z, THROW, ThrowSpread, handSpot, previewTrajectory, scatter } from '../court';
import { CPU_NORMAL, CPU_SPREAD, planPenaltyPlacement, planThrow } from '../cpu';
import { Match } from '../Match';
import { Spot, inTargetHalf, penaltyAllowed } from '../rules';
import { GROUNDS, GROUND_IDS } from '../stages';
import { seeded } from './headless';

const EXACT: ThrowSpread = { yaw: 0, power: 0, pitch: 0 };
const B = ['b0', 'b1', 'b2', 'b3', 'b4'];

/** Where the aim's line, from the hand, passes closest to; and how far from `p` it passes. */
function missBy(aim: Aim, lineZ: number, p: Spot): number {
  const o = handSpot(aim.x, lineZ);
  const dir = { x: Math.sin(aim.yaw), z: -Math.cos(aim.yaw) };
  const along = (p.x - o.x) * dir.x + (p.z - o.z) * dir.z;
  return Math.hypot(p.x - (o.x + dir.x * along), p.z - (o.z + dir.z * along));
}

/** The piece the aim's line points straight at. */
function targetOf(match: Match, aim: Aim, ids: string[]): string {
  const lineZ = match.world.throwLine;
  return ids.reduce((a, b) =>
    missBy(aim, lineZ, match.world.positionOf(b)) < missBy(aim, lineZ, match.world.positionOf(a)) ? b : a,
  );
}

/** Where the predicted path first touches the grass, and where it comes to rest. */
function predicted(match: Match, aim: Aim): { landing: Spot; rest: Spot } {
  const roll = previewTrajectory(aim, match.world.throwLine, match.world.projectileKind, match.world.roll).roll;
  return { landing: roll[0], rest: roll[roll.length - 1] };
}

/** Distance from the hand along the ground. */
function reach(match: Match, aim: Aim, p: Spot): number {
  const o = handSpot(aim.x, match.world.throwLine);
  return Math.hypot(p.x - o.x, p.z - o.z);
}

describe('baton throws', () => {
  test('stays within what a person could set', () => {
    const aim = planThrow(new Match(), CPU_NORMAL, seeded(1)).aim;
    expect(Math.abs(aim.x)).toBeLessThanOrEqual(THROW.maxStandX + 1e-9);
    expect(Math.abs(aim.yaw)).toBeLessThanOrEqual(THROW.maxYaw);
    expect(aim.power).toBeGreaterThanOrEqual(0);
    expect(aim.power).toBeLessThanOrEqual(1);
  });

  test('aims straight at a base kubb, keeping clear of the king', () => {
    const m = new Match();
    const aim = planThrow(m, EXACT).aim;
    const target = targetOf(m, aim, B);
    expect(missBy(aim, m.world.throwLine, m.world.positionOf(target))).toBeLessThan(1e-6);
    expect(missBy(aim, m.world.throwLine, m.world.positionOf('king'))).toBeGreaterThanOrEqual(0.45);
  });

  test('power by bisection: the predicted path lands just short of the target', () => {
    const m = new Match();
    const aim = planThrow(m, EXACT).aim;
    const target = m.world.positionOf(targetOf(m, aim, B));
    const { landing } = predicted(m, aim);
    expect(reach(m, aim, target) - reach(m, aim, landing)).toBeCloseTo(0.05, 4);
  });

  test.each(GROUND_IDS)('power fits the ground it is thrown on (%s)', (id) => {
    const m = new Match();
    m.world.setGround(GROUNDS[id]);
    const aim = planThrow(m, EXACT).aim;
    const target = m.world.positionOf(targetOf(m, aim, B));
    expect(reach(m, aim, target) - reach(m, aim, predicted(m, aim).landing)).toBeCloseTo(0.05, 4);
  });

  test('throws harder at a farther kubb', () => {
    const near = new Match();
    const far = new Match();
    // Leave a single kubb standing in each, at different depths.
    near.rules = { ...near.rules, down: ['b0', 'b1', 'b2', 'b4'] };
    far.rules = { ...far.rules, down: ['b0', 'b1', 'b2', 'b4'] };
    near.world.piece('b3').body.position.set(1, 0.075, -1);
    expect(planThrow(near, EXACT).aim.power).toBeLessThan(planThrow(far, EXACT).aim.power);
  });

  test('a field kubb comes first, even behind a nearer base kubb', () => {
    const m = new Match();
    // a0, thrown in by team 1 earlier, stands as a field kubb in team 1's half, pushed back past the baseline.
    m.rules = { ...m.rules, kubbs: { ...m.rules.kubbs, a0: { half: 1, role: 'field' } } };
    m.world.piece('a0').body.position.set(1.5, 0.075, -4.2);
    const aim = planThrow(m, EXACT).aim;
    expect(targetOf(m, aim, [...B, 'a0'])).toBe('a0');
  });

  test('of the field kubbs, the one nearest the centre line', () => {
    const m = new Match();
    const kubbs = { ...m.rules.kubbs, a0: { half: 1 as const, role: 'field' as const }, a1: { half: 1 as const, role: 'field' as const } };
    m.rules = { ...m.rules, kubbs };
    m.world.piece('a0').body.position.set(-1.5, 0.075, -2.5);
    m.world.piece('a1').body.position.set(1.2, 0.075, -1.2);
    expect(targetOf(m, planThrow(m, EXACT).aim, ['a0', 'a1', ...B])).toBe('a1');
  });

  test('the king, once every kubb in the opponent half is down', () => {
    const m = new Match();
    m.rules = { ...m.rules, down: B };
    const aim = planThrow(m, EXACT).aim;
    expect(missBy(aim, m.world.throwLine, m.world.positionOf('king'))).toBeLessThan(1e-6);
  });

  test('throws from the advantage line when it has moved up', () => {
    const m = new Match();
    m.world.setThrowLine(1.5);
    const aim = planThrow(m, EXACT).aim;
    const target = m.world.positionOf(targetOf(m, aim, B));
    expect(reach(m, aim, target) - reach(m, aim, predicted(m, aim).landing)).toBeCloseTo(0.05, 4);
    expect(aim.power).toBeLessThan(planThrow(new Match(), EXACT).aim.power);
  });

  test('scatters the planned aim by its skill', () => {
    const m = new Match();
    const exact = planThrow(m, EXACT, () => 1).aim;
    const off = planThrow(m, CPU_NORMAL, () => 1).aim;
    expect(off.yaw - exact.yaw).toBeCloseTo(CPU_NORMAL.yaw);
    expect(off.power - exact.power).toBeCloseTo(CPU_NORMAL.power);
    expect(off.pitch - exact.pitch).toBeCloseTo(CPU_NORMAL.pitch);
    expect(off.x).toBe(exact.x);
  });

  test('previews the meant arc with its spread, as a pull does, not the scattered one (issue #193)', () => {
    const m = new Match();
    const meant = planThrow(m, EXACT).aim;
    const { aim, preview } = planThrow(m, CPU_NORMAL, () => 1);
    expect(preview.aim).toEqual(meant);
    expect(preview.spread).toEqual(m.throwSpread(meant, CPU_NORMAL));
    expect(aim).toEqual(scatter(meant, m.throwSpread(meant, CPU_NORMAL), () => 1));
    expect(aim).not.toEqual(preview.aim);
  });
});

describe('inkast throws', () => {
  /** Team 0 fells b0 with its first baton and misses with the rest: team 1 has b0 to throw in. */
  function inkastMatch(): Match {
    const m = new Match();
    const miss = { x: 0, yaw: 0, pitch: 0, power: 0 };
    m.throw(miss);
    m.world.piece('b0').body.quaternion.set(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    m.settle();
    while (m.phase === 'settled') {
      m.nextThrow();
      m.throw(miss);
      m.settle();
    }
    m.nextTurn();
    expect(m.rules.inkast).toEqual(['b0']);
    return m;
  }

  test.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i: comes to rest in the opponent half, off the king’s file', (seed) => {
    const m = inkastMatch();
    expect(m.world.throwLine).toBe(PLAYER_BASELINE_Z);
    const aim = planThrow(m, EXACT, seeded(seed)).aim;
    const { rest } = predicted(m, aim);
    expect(inTargetHalf(rest)).toBe(true);
    expect(rest.z).toBeGreaterThanOrEqual(-1.6 - 1e-6);
    expect(rest.z).toBeLessThanOrEqual(-0.7 + 1e-6);
    expect(Math.abs(rest.x)).toBeGreaterThanOrEqual(0.6 - 1e-6);
    expect(Math.abs(rest.x)).toBeLessThanOrEqual(1.8 + 1e-6);
    expect(aim.pitch).toBeCloseTo((25 * Math.PI) / 180);
  });

  test('keeps a safe distance from the far baseline even with a CPU’s error', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const m = inkastMatch();
      const { rest } = predicted(m, planThrow(m, CPU_NORMAL, seeded(seed)).aim);
      expect(inTargetHalf(rest, -BATON.length)).toBe(true);
    }
  });

  test('previews the exact arc thrown, as a person’s inkast does (issue #193)', () => {
    const { aim, preview } = planThrow(inkastMatch(), CPU_NORMAL, seeded(3));
    expect(preview).toEqual({ aim, spread: null });
  });
});

describe('planPenaltyPlacement (issue #114)', () => {
  const KING = { x: 0, z: 0 };

  test('always picks a spot the rules allow, so it is placed exactly there', () => {
    const random = seeded(114);
    for (let i = 0; i < 500; i++) {
      expect(penaltyAllowed(planPenaltyPlacement(KING, random), KING)).toBe(true);
    }
  });

  test('picks spots hard for the thrower: right behind the king, or deep in a far corner', () => {
    const random = seeded(3);
    const spots = Array.from({ length: 200 }, () => planPenaltyPlacement(KING, random));
    const behindKing = spots.filter((s) => Math.abs(s.x) < 0.15 && s.z > -0.5);
    const deepCorner = spots.filter((s) => Math.abs(s.x) > 2 && s.z < -3.5);
    expect(behindKing.length + deepCorner.length).toBe(spots.length);
    expect(behindKing.length).toBeGreaterThan(0);
    expect(deepCorner.length).toBeGreaterThan(0);
  });

  test('follows the king where it stands', () => {
    const king = { x: 0.3, z: -0.05 };
    const random = seeded(9);
    for (let i = 0; i < 200; i++) expect(penaltyAllowed(planPenaltyPlacement(king, random), king)).toBe(true);
  });
});

describe('CPU difficulty (issue #377)', () => {
  test('normal is the CPU as it was, weak strays further and strong strays less', () => {
    expect(CPU_SPREAD.normal).toEqual(CPU_NORMAL);
    for (const key of ['yaw', 'power', 'pitch'] as const) {
      expect(CPU_SPREAD.weak[key]).toBeGreaterThan(CPU_SPREAD.normal[key]);
      expect(CPU_SPREAD.strong[key]).toBeLessThan(CPU_SPREAD.normal[key]);
    }
  });

  test('the same luck throws a weak CPU further off its aim than a strong one', () => {
    const off = (spread: typeof CPU_NORMAL) => {
      const m = new Match();
      const exact = planThrow(m, EXACT, () => 1).aim;
      const aim = planThrow(m, spread, () => 1).aim;
      return Math.abs(aim.yaw - exact.yaw) + Math.abs(aim.power - exact.power);
    };
    expect(off(CPU_SPREAD.weak)).toBeGreaterThan(off(CPU_SPREAD.normal));
    expect(off(CPU_SPREAD.strong)).toBeLessThan(off(CPU_SPREAD.normal));
  });
});
