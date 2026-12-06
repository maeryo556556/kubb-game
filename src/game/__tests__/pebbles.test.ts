// Issue #103: 0 to 2 pebbles strewn on the court for each match, fixed in place, that turn a baton or kubb aside.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { Aim, COURT, PIECES } from '../court';
import { KubbWorld } from '../KubbWorld';
import { Match } from '../Match';
import { PEBBLE, Pebble, scatterPebbles } from '../pebbles';
import { seeded } from './headless';

describe('scatterPebbles', () => {
  const draws = Array.from({ length: 600 }, (_, i) => scatterPebbles(seeded(i)));

  test('draws 0, 1 or 2 pebbles, each count about as often', () => {
    const counts = [0, 1, 2].map((n) => draws.filter((d) => d.length === n).length);
    expect(counts.reduce((a, b) => a + b)).toBe(draws.length);
    for (const c of counts) expect(c).toBeGreaterThan(draws.length / 3 - 60);
  });

  test('every pebble lies inside the court, clear of its lines, every starting piece and each other', () => {
    for (const pebbles of draws) {
      for (const p of pebbles) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(COURT.width / 2 - PEBBLE.edge);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(COURT.length / 2 - PEBBLE.edge);
        expect(p.radius).toBeGreaterThanOrEqual(PEBBLE.minRadius);
        expect(p.radius).toBeLessThanOrEqual(PEBBLE.maxRadius);
        for (const piece of PIECES) expect(Math.hypot(piece.x - p.x, piece.z - p.z)).toBeGreaterThanOrEqual(PEBBLE.pieceGap);
      }
      if (pebbles.length === 2) {
        const [a, b] = pebbles;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(PEBBLE.apart);
      }
    }
  });

  test('pebbles land all over the court, in both halves', () => {
    const all = draws.flat();
    expect(all.some((p) => p.z > 2)).toBe(true);
    expect(all.some((p) => p.z < -2)).toBe(true);
    expect(all.some((p) => p.x > 1.5)).toBe(true);
    expect(all.some((p) => p.x < -1.5)).toBe(true);
  });
});

describe('pebbles in the physics', () => {
  // A frozen clock: cannon-es then never drops a substep, so the same throw plays the same on any machine.
  beforeEach(() => {
    jest.spyOn(performance, 'now').mockReturnValue(0);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const DT = 1 / 60;

  /** A baton between the kubbs and wide of the king, coming down in the opponent half. */
  const BATON_AIM: Aim = { x: 0.5, yaw: 0, pitch: (12 * Math.PI) / 180, power: 0.5 };
  /** A kubb thrown in, lobbed into the opponent half. */
  const INKAST_AIM: Aim = { x: 0.5, yaw: 0, pitch: (20 * Math.PI) / 180, power: 0.45 };
  interface Run {
    world: KubbWorld;
    /** Where what was thrown first touched the ground, and where it came to rest. */
    landing: { x: number; z: number };
    rest: { x: number; z: number };
  }

  /** Throws from a fresh world laid with `pebbles`, as `start` sets up and lets go, until it rests. */
  function play(pebbles: Pebble[], start: (world: KubbWorld) => void): Run {
    const world = new KubbWorld();
    world.setPebbles(pebbles);
    start(world);
    const body = world.projectile;
    let landing: { x: number; z: number } | null = null;
    world.world.addEventListener('postStep', () => {
      for (const c of world.world.contacts) {
        if (landing || (c.bi !== body && c.bj !== body)) continue;
        const [self, r] = c.bi === body ? [c.bi, c.ri] : [c.bj, c.rj];
        landing = { x: self.position.x + r.x, z: self.position.z + r.z };
      }
    });
    for (let i = 0; i < 4000 && !world.step(DT); i++);
    expect(world.state).toBe('settled');
    expect(landing).not.toBeNull();
    return { world, landing: landing!, rest: { x: body.position.x, z: body.position.z } };
  }

  const throwBaton = (world: KubbWorld) => {
    world.standAt(BATON_AIM.x);
    world.throwBaton(BATON_AIM);
  };
  const throwKubb = (world: KubbWorld) => {
    world.holdKubb('b2');
    world.standAt(INKAST_AIM.x);
    world.throwKubb(INKAST_AIM);
  };

  test.each([
    ['a baton', throwBaton],
    ['a kubb thrown in, though it passes through the other kubbs,', throwKubb],
  ])('%s that comes down on a pebble bounces off it elsewhere, and the pebble stays put', (_, start) => {
    const clear = play([], start);
    const pebble = { ...clear.landing, radius: PEBBLE.maxRadius, seed: 0.5 };
    const struck = play([pebble], start);
    expect(Math.hypot(struck.rest.x - clear.rest.x, struck.rest.z - clear.rest.z)).toBeGreaterThan(0.3);
    expect(struck.world.pebbles).toEqual([{ ...pebble, y: -pebble.radius * PEBBLE.sunk }]);
  });

  test('a pebble off the path changes nothing', () => {
    const clear = play([], throwBaton);
    const { rest } = play([{ x: -2, z: 2, radius: PEBBLE.maxRadius, seed: 0.1 }], throwBaton);
    expect(rest.x).toBeCloseTo(clear.rest.x, 6);
    expect(rest.z).toBeCloseTo(clear.rest.z, 6);
  });

  test('pebbles turn with the field when the turn passes', () => {
    const world = new KubbWorld();
    world.setPebbles([{ x: 1.2, z: -2, radius: 0.04, seed: 0.3 }]);
    world.flip();
    expect(world.pebbles[0].x).toBeCloseTo(-1.2, 9);
    expect(world.pebbles[0].z).toBeCloseTo(2, 9);
  });

  test('no kubb is stood on a pebble: pebbles count as occupied spots', () => {
    const world = new KubbWorld();
    world.setPebbles([{ x: 1.2, z: -2, radius: 0.04, seed: 0.3 }]);
    expect(world.occupiedSpots()).toContainEqual({ x: 1.2, z: -2 });
  });

  test('laying pebbles again replaces the ones before', () => {
    const world = new KubbWorld();
    world.setPebbles([{ x: 1.2, z: -2, radius: 0.04, seed: 0.3 }]);
    world.setPebbles([]);
    expect(world.pebbles).toEqual([]);
    expect(world.world.bodies.some((b) => b.shapes.some((s) => s instanceof CANNON.Sphere))).toBe(false);
  });
});

describe('Match', () => {
  test('a new match draws its pebbles at the start and keeps them, turned with the field, all match long', () => {
    const m = new Match();
    // Seed 3 draws two pebbles.
    m.restart(seeded(3));
    const start = m.world.pebbles;
    expect(start).toEqual(scatterPebbles(seeded(3)).map((p) => ({ ...p, y: -p.radius * PEBBLE.sunk })));
    expect(start.length).toBe(2);

    const miss = { x: 0, yaw: 0, pitch: 0, power: 0 };
    while (m.phase !== 'turnOver') {
      m.throw(miss);
      m.settle();
      m.nextThrow();
    }
    m.nextTurn();
    const turned = m.world.pebbles;
    expect(turned.length).toBe(2);
    turned.forEach((p, i) => {
      expect(p.x).toBeCloseTo(-start[i].x, 9);
      expect(p.z).toBeCloseTo(-start[i].z, 9);
    });
  });

  test('each match draws again: the guided practice’s set positions and a fresh Match have none', () => {
    const m = new Match();
    expect(m.world.pebbles).toEqual([]);
    m.restart(seeded(3));
    expect(m.world.pebbles.length).toBe(2);
    m.load({ rules: m.rules, moved: {}, off: [] });
    expect(m.world.pebbles).toEqual([]);
    const counts = new Set(
      Array.from({ length: 30 }, (_, i) => {
        m.restart(seeded(100 + i));
        return m.world.pebbles.length;
      }),
    );
    expect(counts).toEqual(new Set([0, 1, 2]));
  });
});
