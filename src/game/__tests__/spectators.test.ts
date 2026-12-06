// Issue #113: two or three of the team not throwing watch, standing apart around the court, not in a row.
import { describe, expect, test } from '@jest/globals';

import { COURT } from '../court';
import { SQUAD_SIZE } from '../characters';
import { WATCHERS, chooseWatchers } from '../spectators';

/** A repeatable stand-in for Math.random. */
function seeded(seed: number): () => number {
  // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const DRAWS = Array.from({ length: 300 }, (_, i) => chooseWatchers(SQUAD_SIZE, seeded(i + 1)));

describe('chooseWatchers', () => {
  test('two or three watch, and both counts come up', () => {
    const counts = new Set(DRAWS.map((w) => w.length));
    expect([...counts].sort()).toEqual([WATCHERS.fewest, WATCHERS.most]);
    expect(WATCHERS).toEqual({ fewest: 2, most: 3 });
  });

  test('each watcher is a different member of the team', () => {
    for (const watchers of DRAWS) {
      const members = watchers.map((w) => w.member);
      expect(new Set(members).size).toBe(members.length);
      for (const m of members) {
        expect(Number.isInteger(m)).toBe(true);
        expect(m).toBeGreaterThanOrEqual(0);
        expect(m).toBeLessThan(SQUAD_SIZE);
      }
    }
  });

  test('they stand well apart from each other', () => {
    for (const watchers of DRAWS) {
      for (const a of watchers) {
        for (const b of watchers) {
          if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.5);
        }
      }
    }
  });

  test('one stands beyond the far baseline and one beside the court, never in a row across one end', () => {
    for (const watchers of DRAWS) {
      expect(watchers.some((w) => w.z < -COURT.length / 2)).toBe(true);
      expect(watchers.some((w) => Math.abs(w.x) > COURT.width / 2 && w.z > -COURT.length / 2)).toBe(true);
    }
  });

  test('nobody stands on the court, in the thrower\'s half or within reach of a throw down the lanes', () => {
    for (const watchers of DRAWS) {
      for (const { x, z } of watchers) {
        const offSide = Math.abs(x) > COURT.width / 2 + 0.5;
        const pastEnd = z < -COURT.length / 2 - 1.5;
        expect(offSide || pastEnd).toBe(true);
        expect(z).toBeLessThan(0);
      }
    }
  });

  test('a match draws the same watchers from the same random numbers', () => {
    expect(chooseWatchers(SQUAD_SIZE, seeded(7))).toEqual(chooseWatchers(SQUAD_SIZE, seeded(7)));
  });

  test('a smaller team never puts out more watchers than it has', () => {
    for (let seed = 1; seed < 50; seed++) {
      const watchers = chooseWatchers(2, seeded(seed));
      expect(watchers).toHaveLength(2);
      expect(new Set(watchers.map((w) => w.member)).size).toBe(2);
    }
  });
});
