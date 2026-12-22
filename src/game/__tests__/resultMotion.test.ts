// Issue #371: every character has a winning and a losing motion of their own, and the poses they
// compute stay bounded and readable.
import { expect, test } from '@jest/globals';

import { CHARACTER_LIST } from '../characters';
import { LOSE_MOTION, WIN_MOTION, resultPose } from '../resultMotion';

test('all fifteen characters have distinct win and lose motions', () => {
  expect(CHARACTER_LIST).toHaveLength(15);
  for (const { id } of CHARACTER_LIST) {
    expect(WIN_MOTION[id].label).not.toBe('');
    expect(LOSE_MOTION[id].label).not.toBe('');
    expect(WIN_MOTION[id]).not.toEqual(LOSE_MOTION[id]);
  }
  const winLabels = CHARACTER_LIST.map(({ id }) => WIN_MOTION[id].label);
  const loseLabels = CHARACTER_LIST.map(({ id }) => LOSE_MOTION[id].label);
  expect(new Set(winLabels).size).toBe(15);
  expect(new Set(loseLabels).size).toBe(15);
});

test('winners bounce higher and lean back more than losers, on the whole', () => {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const win = CHARACTER_LIST.map(({ id }) => WIN_MOTION[id]);
  const lose = CHARACTER_LIST.map(({ id }) => LOSE_MOTION[id]);
  expect(mean(win.map((m) => m.bounce))).toBeGreaterThan(mean(lose.map((m) => m.bounce)) * 2);
  expect(mean(win.map((m) => m.lean))).toBeLessThan(mean(lose.map((m) => m.lean)));
  expect(mean(win.map((m) => m.raise))).toBeGreaterThan(mean(lose.map((m) => m.raise)));
});

test('poses stay bounded through the loop', () => {
  for (const { id } of CHARACTER_LIST) {
    for (const motion of [WIN_MOTION[id], LOSE_MOTION[id]]) {
      for (let t = 0; t < 4; t += 0.05) {
        const pose = resultPose(motion, t);
        expect(pose.lift).toBeGreaterThanOrEqual(0);
        expect(pose.lift).toBeLessThan(0.3);
        expect(pose.scaleY).toBeGreaterThan(0.8);
        expect(pose.scaleY).toBeLessThanOrEqual(1);
        expect(Number.isFinite(pose.tilt)).toBe(true);
      }
    }
  }
});
