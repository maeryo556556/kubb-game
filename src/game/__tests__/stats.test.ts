// Issue #87: every character's ratings, and what each rating does to a throw. Unit tests pin the factors;
// physics tests throw real batons and kubbs to show each rating changes what happens on the court.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { CHARACTERS, CHARACTER_IDS } from '../characters';
import { Aim, KUBB_SIZE, PLAYER_BASELINE_Z, PLAYER_SPREAD, ThrowSpread, scatter, spreadShare, throwDistance } from '../court';
import { CPU_NORMAL, aimAtKubb, planThrow } from '../cpu';
import { Match } from '../Match';
import { GROUNDS, GroundId } from '../stages';
import {
  RATING_KEYS,
  RATING_MAX,
  Rating,
  STANDARD_STATS,
  Stats,
  accuracyFactor,
  deflectionFactor,
  groundFactor,
  hitFactor,
  inkastBite,
  inkastRollFactor,
  inkastSpecialist,
  luckChance,
  rangeFactor,
  ratingTotal,
  stabilityTail,
  throwSpread,
} from '../stats';
import { baseKubbHitRate, everyone, runToRest, seeded } from './headless';

/** Freezes cannon-es's clock so it never drops substeps: the same throw plays out the same on any machine. */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const DEG = Math.PI / 180;
const rated = (changes: Partial<Stats>): Stats => ({ ...STANDARD_STATS, ...changes });
const RATINGS: Rating[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** The ratings that play exactly as the old 1-5 scale did, before issue #224 doubled it. */
const EVEN: Rating[] = [2, 4, 6, 8, 10];

/** A match whose every member, on both teams, is rated `stats`, whose batons never slip from the hand (issue #195). */
function matchFor(stats: Stats, random?: () => number): Match {
  const m = new Match(random, () => 1);
  m.setTeams(everyone(stats));
  return m;
}

describe('the roster', () => {
  // accuracy / power / inkast / luck / spin / stability, range, favorite ground: issue #268's weighted table (inkast polarised), with the papa,
  // mama, kid, angel, macho, doctor and alien of issue #179.
  const TABLE: Record<string, [number[], Stats['range'], GroundId | null]> = {
    papa: [[7, 9, 2, 5, 5, 8], 'allround', 'grass'],
    mama: [[8, 3, 10, 6, 3, 6], 'short', 'soil'],
    kid: [[4, 3, 3, 10, 9, 8], 'short', 'sand'],
    viking: [[5, 10, 2, 9, 4, 7], 'long', 'snow'],
    lumberjack: [[4, 10, 3, 7, 6, 7], 'allround', 'soil'],
    robot: [[10, 3, 3, 1, 7, 10], 'allround', null],
    witch: [[4, 5, 9, 10, 8, 3], 'short', 'snow'],
    chef: [[6, 8, 2, 9, 10, 3], 'short', 'sand'],
    ninja: [[9, 3, 8, 8, 7, 2], 'short', 'sand'],
    rabbit: [[6, 2, 3, 10, 6, 9], 'short', 'soil'],
    slugger: [[8, 10, 1, 10, 7, 2], 'long', 'grass'],
    angel: [[8, 2, 9, 10, 4, 4], 'allround', 'snow'],
    macho: [[4, 10, 2, 7, 3, 10], 'long', 'sand'],
    doctor: [[10, 2, 8, 6, 6, 4], 'long', 'grass'],
    alien: [[4, 8, 3, 10, 10, 4], 'short', 'soil'],
  };

  test.each(CHARACTER_IDS)('%s is rated as the issue’s table says', (id) => {
    const [ratings, range, favorite] = TABLE[id];
    const { stats } = CHARACTERS[id];
    expect(RATING_KEYS.map((k) => stats[k])).toEqual(ratings);
    expect(stats.range).toBe(range);
    expect(stats.favorite).toBe(favorite);
  });

  test('weighted totals stay close (issue #268), each rating between 1 and 10', () => {
    for (const id of CHARACTER_IDS) {
      const { stats } = CHARACTERS[id];
      const weighted = ratingTotal(stats) + 0.5 * (stats.accuracy + stats.stability);
      expect(weighted).toBeGreaterThanOrEqual(42.5);
      expect(weighted).toBeLessThanOrEqual(44);
      for (const k of RATING_KEYS) {
        expect(stats[k]).toBeGreaterThanOrEqual(1);
        expect(stats[k]).toBeLessThanOrEqual(RATING_MAX);
      }
    }
  });

  test('the standard profile is all 6s, all-round, no favorite ground', () => {
    expect(RATING_KEYS.map((k) => STANDARD_STATS[k])).toEqual([6, 6, 6, 6, 6, 6]);
    expect(STANDARD_STATS.range).toBe('allround');
    expect(STANDARD_STATS.favorite).toBeNull();
  });
});

describe('who throws with which ratings', () => {
  test('a match with no teams, as the practice is, throws with the standard profile', () => {
    expect(new Match().throwerStats).toBe(STANDARD_STATS);
  });

  test('each member throws with their own ratings, in throwing order', () => {
    const squad = (['robot', 'witch', 'chef', 'ninja', 'papa', 'rabbit'] as const).map((id) => CHARACTERS[id].stats);
    const m = new Match();
    m.setTeams({ 0: squad, 1: squad });
    expect(m.throwerStats).toBe(CHARACTERS.robot.stats);
    m.throw({ x: 0, yaw: 0, pitch: 0, power: 0 });
    m.settle();
    m.nextThrow();
    expect(m.throwerStats).toBe(CHARACTERS.witch.stats);
  });

  test('the standard profile throws a person’s baton with exactly PLAYER_SPREAD', () => {
    const m = new Match();
    expect(m.throwSpread(aimAtKubb(m, 'b2'), PLAYER_SPREAD)).toEqual({ ...PLAYER_SPREAD, tail: 1 });
  });
});

describe('accuracy', () => {
  test('scales the spread by about 6% a point: ×0.76 at 10, ×1.24 at 2', () => {
    expect(accuracyFactor(rated({ accuracy: 6 }))).toBe(1);
    expect(accuracyFactor(rated({ accuracy: 10 }))).toBeCloseTo(0.76, 10);
    expect(accuracyFactor(rated({ accuracy: 2 }))).toBeCloseTo(1.24, 10);
    expect(accuracyFactor(rated({ accuracy: 7 }))).toBeCloseTo(0.94, 10);
  });

  test('a more accurate thrower fells base kubbs more often', () => {
    const rate = (accuracy: Rating) => {
      const { hits, throws } = baseKubbHitRate(PLAYER_SPREAD, 20, 1, rated({ accuracy }));
      return hits / throws;
    };
    const sharp = rate(10);
    const wild = rate(2);
    expect(sharp).toBeGreaterThan(wild + 0.1);
  }, 120_000);

  test('the CPU’s batons stray by the same ratings', () => {
    const strays = (stats: Stats) => {
      const m = matchFor(stats);
      const exact = planThrow(m, { yaw: 0, power: 0, pitch: 0 }).aim;
      const random = seeded(7);
      let sum = 0;
      for (let i = 0; i < 200; i++) sum += Math.abs(planThrow(m, CPU_NORMAL, random).aim.yaw - exact.yaw);
      return sum / 200;
    };
    expect(strays(CHARACTERS.robot.stats)).toBeLessThan(strays(CHARACTERS.lumberjack.stats));
  });
});

describe('range', () => {
  test('all-rounders throw the same at every distance', () => {
    for (const d of [2, 5, 9]) expect(rangeFactor(rated({ range: 'allround' }), d)).toBe(1);
  });

  test('short-range throwers are truer near and wilder far; long-range ones the other way round', () => {
    const short = rated({ range: 'short' });
    const long = rated({ range: 'long' });
    expect(rangeFactor(short, 3)).toBeLessThan(1);
    expect(rangeFactor(short, 9)).toBeGreaterThan(1);
    expect(rangeFactor(long, 3)).toBeGreaterThan(1);
    expect(rangeFactor(long, 9)).toBeLessThan(1);
  });

  test('a match measures the distance of the throw: the far baseline from an advanced line is nearer', () => {
    const m = matchFor(rated({ range: 'long' }));
    const far = aimAtKubb(m, 'b2');
    const fromBaseline = m.throwSpread(far, PLAYER_SPREAD).yaw;
    m.world.setThrowLine(PLAYER_BASELINE_Z - 4);
    const near = aimAtKubb(m, 'b2');
    expect(throwDistance(near, m.world.throwLine, 'baton')).toBeLessThan(throwDistance(far, PLAYER_BASELINE_Z, 'baton'));
    expect(m.throwSpread(near, PLAYER_SPREAD).yaw).toBeGreaterThan(fromBaseline);
  });
});

describe('favorite ground', () => {
  test('cuts the spread and the inkast roll by 10% there, and nowhere else', () => {
    const fan = rated({ favorite: 'sand' });
    expect(groundFactor(fan, 'sand')).toBe(0.9);
    expect(groundFactor(fan, 'grass')).toBe(1);
    expect(inkastRollFactor(fan, 'sand')).toBeCloseTo(0.9, 10);

    const m = matchFor(fan);
    const aim = aimAtKubb(m, 'b2');
    const grass = m.throwSpread(aim, PLAYER_SPREAD).yaw;
    m.world.setGround(GROUNDS.sand);
    expect(m.throwSpread(aim, PLAYER_SPREAD).yaw).toBeCloseTo(grass * 0.9, 10);
  });
});

describe('stability', () => {
  /** The mean and largest |share| of many draws with `tail`. */
  function shares(tail: number): { mean: number; max: number; wide: number } {
    const random = seeded(3);
    let sum = 0;
    let max = 0;
    let wide = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const s = Math.abs(spreadShare(tail, random));
      sum += s;
      max = Math.max(max, s);
      if (s > 0.9) wide += 1;
    }
    return { mean: sum / n, max, wide: wide / n };
  }

  test('caps how far a throw strays: 0.8 of the spread at 10, 1.2 at 2', () => {
    expect(stabilityTail(rated({ stability: 6 }))).toBe(1);
    expect(stabilityTail(rated({ stability: 10 }))).toBeCloseTo(0.8, 10);
    expect(stabilityTail(rated({ stability: 2 }))).toBeCloseTo(1.2, 10);
    expect(stabilityTail(rated({ stability: 5 }))).toBeCloseTo(1.05, 10);
    expect(shares(0.8).max).toBeLessThanOrEqual(0.8);
    expect(shares(1.2).max).toBeGreaterThan(1);
  });

  test('cuts the wide misses without changing how far a throw strays on average', () => {
    const steady = shares(0.8);
    const shaky = shares(1.2);
    expect(steady.wide).toBe(0);
    expect(shaky.wide).toBeGreaterThan(0.05);
    for (const { mean } of [steady, shares(1), shaky]) expect(mean).toBeCloseTo(0.5, 1);
  });

  test('a tail of 1 is the plain uniform draw the standard thrower always had', () => {
    const a = seeded(9);
    const b = seeded(9);
    for (let i = 0; i < 100; i++) expect(spreadShare(1, a)).toBeCloseTo(b() * 2 - 1, 12);
  });

  test('scatter keeps every throw within the tail', () => {
    const aim: Aim = { x: 0, yaw: 0, pitch: 14 * DEG, power: 0.5 };
    const spread: ThrowSpread = { ...PLAYER_SPREAD, tail: 0.8 };
    const random = seeded(4);
    for (let i = 0; i < 2000; i++) {
      expect(Math.abs(scatter(aim, spread, random).yaw)).toBeLessThanOrEqual(PLAYER_SPREAD.yaw * 0.8 + 1e-12);
    }
  });

  test('the ratings combine into one spread', () => {
    const s = throwSpread(rated({ accuracy: 10, stability: 10, favorite: 'grass' }), PLAYER_SPREAD, 6, 'grass');
    expect(s.yaw).toBeCloseTo(PLAYER_SPREAD.yaw * 0.76 * 0.9, 12);
    expect(s.tail).toBeCloseTo(0.8, 12);
  });
});

/**
 * Soft knocks: a baton dropped from a line just in front of b2 tumbles into it at the slowest speed a throw
 * can have, `dx` m to the side of its centre. Returns how many of them felled b2, and how far b2 slid in all.
 * The slowest throw is let go from a crouch, low (issue #88), so the knocks that only just fell b2 lie in narrow
 * bands of distance: the line is stepped finely enough to sample them.
 */
function softKnocks(stats: Stats, dxs: readonly number[]): { felled: number; slid: number } {
  let felled = 0;
  let slid = 0;
  for (const dx of dxs) {
    for (let gap = 0.3; gap <= 1.0 + 1e-9; gap += 0.01) {
      const m = matchFor(stats);
      const b2 = m.world.positionOf('b2');
      m.world.setThrowLine(b2.z + gap - 0.4);
      const aim = { x: b2.x + dx, yaw: 0, pitch: 0, power: 0 };
      m.world.standAt(aim.x);
      m.throw(aim);
      runToRest(m);
      const at = m.world.positionOf('b2');
      slid += Math.hypot(at.x - b2.x, at.z - b2.z);
      if (m.world.knockedKubbs().includes('b2')) felled += 1;
    }
  }
  return { felled, slid };
}

describe('power', () => {
  test('scales what a strike does to a kubb: ×1.4 at 10, ×0.6 at 2', () => {
    expect(hitFactor(rated({ power: 6 }), 0)).toBe(1);
    expect(hitFactor(rated({ power: 10 }), 0)).toBeCloseTo(1.4, 10);
    expect(hitFactor(rated({ power: 2 }), 0)).toBeCloseTo(0.6, 10);
    expect(hitFactor(rated({ power: 9 }), 0)).toBeCloseTo(1.3, 10);
  });

  test('soft knocks fell more kubbs and push them further the more power', () => {
    const at = (power: Rating) => softKnocks(rated({ power }), [0, 0.02, 0.04, 0.05]);
    const weak = at(2);
    const standard = at(6);
    const strong = at(10);
    expect(weak.felled).toBeLessThan(standard.felled);
    expect(standard.felled).toBeLessThanOrEqual(strong.felled);
    expect(weak.slid).toBeLessThan(standard.slid);
    expect(standard.slid).toBeLessThan(strong.slid);
  }, 120_000);
});

describe('spin', () => {
  test('keeps the baton on line after a strike: 0.7 of the deflection at 10, 1.3 at 2', () => {
    expect(deflectionFactor(rated({ spin: 6 }))).toBe(1);
    expect(deflectionFactor(rated({ spin: 10 }))).toBeCloseTo(0.7, 10);
    expect(deflectionFactor(rated({ spin: 2 }))).toBeCloseTo(1.3, 10);
  });

  test('strikes from the side hit harder, head-on ones the same', () => {
    expect(hitFactor(rated({ spin: 10 }), 0)).toBe(1);
    expect(hitFactor(rated({ spin: 10 }), 1)).toBeCloseTo(1.5, 10);
    expect(hitFactor(rated({ spin: 2 }), 1)).toBeCloseTo(0.5, 10);
  });

  /** How fast the baton moves off its line just after it strikes b2, averaged over strikes across its face. */
  function deflection(spin: Rating): number {
    let sum = 0;
    let n = 0;
    for (let off = 0; off <= 0.06 + 1e-9; off += 0.005) {
      const m = matchFor(rated({ spin }));
      const meant = aimAtKubb(m, 'b2');
      const b2 = m.world.positionOf('b2');
      const aim = { ...meant, yaw: meant.yaw + off / Math.hypot(b2.x - meant.x, b2.z - PLAYER_BASELINE_Z) };
      m.world.standAt(aim.x);
      m.throw(aim);
      const d = { x: Math.sin(aim.yaw), z: -Math.cos(aim.yaw) };
      const kubb = m.world.piece('b2').body;
      let struckAt = -1;
      for (let i = 0; i < 2000; i++) {
        m.world.step(1 / 450);
        if (struckAt < 0 && kubb.velocity.length() > 0.1) struckAt = i;
        if (struckAt >= 0 && i === struckAt + 10) {
          const v = m.world.baton.velocity;
          sum += Math.abs(v.x * -d.z + v.z * d.x);
          n += 1;
          break;
        }
      }
    }
    expect(n).toBeGreaterThan(10);
    return sum / n;
  }

  test('the more spin, the less the baton glances off a kubb it strikes', () => {
    const low = deflection(2);
    const standard = deflection(6);
    const high = deflection(10);
    expect(high).toBeLessThan(standard);
    expect(standard).toBeLessThan(low);
  }, 60_000);

  test('strikes near the edge of a kubb fell more of them with high spin', () => {
    const at = (spin: Rating) => softKnocks(rated({ spin }), [0.04, 0.045, 0.05, 0.055]).felled;
    expect(at(10)).toBeGreaterThan(at(2));
  }, 120_000);
});

describe('inkast', () => {
  /** Team 1 to throw b0 in, every member rated `stats`, on `ground`. */
  function inkastMatch(stats: Stats, ground: GroundId = 'grass'): Match {
    const m = matchFor(stats);
    m.world.setGround(GROUNDS[ground]);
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

  /** The lowest corner of a kubb above the ground. */
  function lowestCorner(body: CANNON.Body): number {
    let low = Infinity;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner = new CANNON.Vec3((sx * KUBB_SIZE.w) / 2, (sy * KUBB_SIZE.h) / 2, (sz * KUBB_SIZE.d) / 2);
          low = Math.min(low, body.pointToWorldFrame(corner).y);
        }
      }
    }
    return low;
  }

  /** How far b0 rolls on after first touching the ground, thrown straight in with `aim`. */
  function rolled(stats: Stats, ground: GroundId, aim: Aim): number {
    const m = inkastMatch(stats, ground);
    const body = m.world.piece('b0').body;
    m.world.standAt(aim.x);
    m.throw(aim);
    let landed: { x: number; z: number } | null = null;
    for (let i = 0; i < 450 * 10; i++) {
      const done = m.world.step(1 / 60);
      if (landed === null && lowestCorner(body) < 0.01) landed = { x: body.position.x, z: body.position.z };
      if (done) return Math.hypot(body.position.x - landed!.x, body.position.z - landed!.z);
    }
    throw new Error('the inkast kubb never came to rest');
  }

  /**
   * A tumbling kubb is chaotic: one that comes down on an edge rather than a face can roll half as far, so a single
   * throw says little about a rating (issue #129). Average the same spread of nine throws as `inkast.test.ts` does.
   */
  const AIMS: Aim[] = [1.2, 1.5, 1.8].flatMap((x) => [0.38, 0.4, 0.42].map((power) => ({ x, yaw: 0, pitch: 5 * DEG, power })));
  const meanRoll = (stats: Stats, ground: GroundId = 'grass') =>
    AIMS.reduce((sum, aim) => sum + rolled(stats, ground, aim), 0) / AIMS.length;

  test('backspin sets how far it rolls: ×1.5 at 2, ×1 at 6, ×0.05 at 10, as the old 1-5 did', () => {
    const factors = EVEN.map((inkast) => inkastRollFactor(rated({ inkast }), 'grass'));
    expect(factors).toEqual([1.5, 1.25, 1, 0.5, 0.05]);
  });

  test('odd ratings roll halfway between their neighbours, and every point up rolls less', () => {
    const factors = RATINGS.map((inkast) => inkastRollFactor(rated({ inkast }), 'grass'));
    for (let i = 1; i < factors.length; i++) expect(factors[i]).toBeLessThan(factors[i - 1]);
    for (let i = 1; i < factors.length - 1; i += 2) expect(factors[i + 1]).toBeCloseTo((factors[i] + factors[i + 2]) / 2, 10);
  });

  test('backspin bites only above the standard, hardest at 10', () => {
    expect(EVEN.map((inkast) => inkastBite(rated({ inkast })))).toEqual([0, 0, 0, expect.closeTo(0.5, 10), expect.closeTo(0.95, 10)]);
    expect(inkastBite(rated({ inkast: 7 }))).toBeCloseTo(0.25, 10);
  });

  test('on the court the kubb rolls as far as its backspin says: ×1.5 at 2, ×0.05 at 10', () => {
    const standard = meanRoll(STANDARD_STATS);
    expect(meanRoll(rated({ inkast: 2 })) / standard).toBeCloseTo(1.5, 1);
    expect(meanRoll(rated({ inkast: 10 })) / standard).toBeCloseTo(0.05, 1);
  }, 60_000);

  // Issue #168: measured on every ground, inkast 10 stops dead, 2 rolls furthest, and each step rolls less.
  test.each(['grass', 'soil', 'sand', 'snow'] as const)('on %s each step of inkast rolls less, 10 stopping dead', (ground) => {
    const rolls = EVEN.map((inkast) => meanRoll(rated({ inkast }), ground));
    for (let i = 1; i < rolls.length; i++) expect(rolls[i]).toBeLessThan(rolls[i - 1]);
    expect(Math.min(...rolls)).toBe(rolls[4]);
    expect(Math.max(...rolls)).toBe(rolls[0]);
    expect(rolls[4]).toBeLessThan(0.2);
    expect(rolls[4] / rolls[2]).toBeLessThan(0.1);
  }, 120_000);

  test.each(['sand', 'snow'] as const)('on the court the kubb rolls ×0.9 on the thrower’s favorite ground (%s)', (ground) => {
    const fan = rated({ favorite: ground });
    expect(meanRoll(fan, ground) / meanRoll(STANDARD_STATS, ground)).toBeCloseTo(0.9, 1);
    expect(meanRoll(fan, 'grass')).toBe(meanRoll(STANDARD_STATS, 'grass'));
  }, 60_000);

  test('backspin and favorite ground multiply: inkast 2 on the favorite ground rolls ×1.35', () => {
    const ratio = meanRoll(rated({ inkast: 2, favorite: 'soil' }), 'soil') / meanRoll(STANDARD_STATS, 'soil');
    expect(ratio).toBeCloseTo(1.35, 1);
  }, 60_000);

  test('the favorite ground still takes a tenth off inkast 10’s roll', () => {
    const ace = rated({ inkast: 10 });
    expect(inkastRollFactor({ ...ace, favorite: 'soil' }, 'soil')).toBeCloseTo(0.045, 10);
    expect(meanRoll({ ...ace, favorite: 'soil' }, 'soil')).toBeLessThan(meanRoll(ace, 'soil'));
  }, 60_000);

  test('a baton never takes the backspin: it lands and rolls the same whatever the inkast rating', () => {
    const batonRestsAt = (inkast: Rating) => {
      const m = matchFor(rated({ inkast }));
      expect(m.throwing).toBe('baton');
      m.throw({ x: 0.5, yaw: 0, pitch: 20 * DEG, power: 0.5 });
      runToRest(m);
      const { x, y, z } = m.world.projectile.position;
      return { x, y, z };
    };
    expect(batonRestsAt(10)).toEqual(batonRestsAt(1));
    expect(matchFor(rated({ inkast: 10 })).world.roll).toEqual(GROUNDS.grass.roll);
  });

  test('the predicted roll, which the preview and the CPU use, shrinks with it', () => {
    const keep = (stats: Stats) => inkastMatch(stats).world.roll.keep;
    expect(keep(rated({ inkast: 10 }))).toBeLessThan(keep(STANDARD_STATS));
    expect(keep(STANDARD_STATS)).toBe(GROUNDS.grass.inkastRoll.keep);
  });
});

describe('luck', () => {
  test('is 3% a point: 6% at 2, 30% at 10, as the old 1 and 5 were', () => {
    expect(luckChance(rated({ luck: 2 }))).toBeCloseTo(0.06, 10);
    expect(luckChance(rated({ luck: 10 }))).toBeCloseTo(0.3, 10);
    expect(luckChance(rated({ luck: 1 }))).toBeCloseTo(0.03, 10);
  });

  /** Leans `ids` 30° toward the far baseline, short of going down, as a baton left them, then settles the throw. */
  function leanAndSettle(m: Match, ids: readonly string[]): void {
    m.throw({ x: 0, yaw: 0, pitch: 0, power: 0 });
    for (const id of ids) m.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(-1, 0, 0), 30 * DEG);
    m.settle();
  }

  test('a leaning kubb goes over, the way it leans, when the roll is under the chance', () => {
    const m = matchFor(rated({ luck: 10 }), () => 0.29);
    const before = m.world.positionOf('b1');
    leanAndSettle(m, ['b1']);
    expect(m.rules.down).toEqual(['b1']);
    expect(m.hit).toEqual({ kind: 'single' });
    expect(m.world.positionOf('b1').z).toBeLessThan(before.z);
  });

  test('and stays up when the roll is over it', () => {
    const m = matchFor(rated({ luck: 9 }), () => 0.29);
    leanAndSettle(m, ['b1']);
    expect(m.rules.down).toEqual([]);
    expect(m.world.leaningKubbs()).toEqual(['b1']);
  });

  test('kubbs standing upright never go over, however lucky', () => {
    const m = matchFor(rated({ luck: 10 }), () => 0);
    m.throw({ x: 0, yaw: 0, pitch: 0, power: 0 });
    m.settle();
    expect(m.rules.down).toEqual([]);
  });

  test('each leaning kubb gets its own roll, so a near multi-kubb hit can gain more than one', () => {
    const rolls = [0.1, 0.9, 0.2];
    const m = matchFor(rated({ luck: 10 }), () => rolls.shift()!);
    leanAndSettle(m, ['b1', 'b2', 'b3']);
    expect(m.rules.down).toEqual(['b1', 'b3']);
    expect(m.hit).toEqual({ kind: 'multi', count: 2, cleared: false });
  });

  test('goes over about luck × 3% of the time, replayable from a seed', () => {
    const rate = (luck: Rating, seed: number) => {
      const random = seeded(seed);
      let over = 0;
      const n = 300;
      for (let i = 0; i < n; i++) {
        const m = matchFor(rated({ luck }), random);
        leanAndSettle(m, ['b1']);
        if (m.rules.down.length > 0) over += 1;
      }
      return over / n;
    };
    expect(rate(10, 1)).toBeCloseTo(0.3, 1);
    expect(rate(2, 1)).toBeCloseTo(0.06, 1);
    expect(rate(6, 2)).toBe(rate(6, 2));
  });
});

describe('inkast ratings', () => {
  test('are polarised so the inkast thrower is obvious', () => {
    const ratings = Object.values(CHARACTERS).map((c) => c.stats.inkast);
    for (const rating of ratings) {
      expect(rating >= 8 || rating <= 3).toBe(true);
    }
    // Enough specialists that a team of six can field one.
    expect(ratings.filter((r) => r >= 8).length).toBeGreaterThanOrEqual(4);
  });
});

describe('inkast specialist (issue #95)', () => {
  const team = (...inkast: Rating[]): Stats[] => inkast.map((r) => ({ ...STANDARD_STATS, inkast: r }));

  test('the member with the best inkast rating', () => {
    expect(inkastSpecialist(team(6, 4, 10, 8, 2, 6))).toBe(2);
    expect(inkastSpecialist(team(2, 4, 6, 6, 6, 9))).toBe(5);
  });

  test('a tie goes to the earliest in throwing order', () => {
    expect(inkastSpecialist(team(6, 8, 4, 8, 8, 2))).toBe(1);
    expect(inkastSpecialist(team(6, 6, 6, 6, 6, 6))).toBe(0);
  });
});
