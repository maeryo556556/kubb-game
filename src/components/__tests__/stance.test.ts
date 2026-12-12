// The stance a thrower takes as a pull starts (issue #234).
import { expect, test } from '@jest/globals';

import { RELAX_S, STANCE, SWING_S, Stance } from '../thrower/motion';

const FRAME = 1 / 60;

test('the whole stance shows on the first frame of a pull, popping past it and settling', () => {
  const stance = new Stance();
  expect(stance.update(0, false, null, FRAME)).toBe(0);
  const first = stance.update(FRAME, true, null, FRAME);
  expect(first).toBeCloseTo(1 + STANCE.pop);
  expect(stance.update(FRAME + STANCE.popS / 2, true, null, FRAME)).toBeLessThan(first);
  expect(stance.update(FRAME + STANCE.popS, true, null, FRAME)).toBe(1);
  expect(stance.update(2, true, null, FRAME)).toBe(1);
});

test('a pull let go of without throwing eases out of the stance', () => {
  const stance = new Stance();
  stance.update(0, true, null, FRAME);
  stance.update(1, true, null, FRAME);
  const easing = stance.update(1 + FRAME, false, null, FRAME);
  expect(easing).toBeGreaterThan(0.5);
  expect(easing).toBeLessThan(1);
  let level = easing;
  for (let t = 1 + 2 * FRAME; t < 1 + STANCE.easeS + 2 * FRAME; t += FRAME) level = stance.update(t, false, null, FRAME);
  expect(level).toBe(0);
});

test('a throw carries the stance into the follow-through, and lets it go as the arm relaxes', () => {
  const stance = new Stance();
  stance.update(0, true, null, FRAME);
  expect(stance.update(0.02, true, 0, FRAME)).toBe(1);
  expect(stance.update(0.1, false, SWING_S, FRAME)).toBe(1);
  expect(stance.update(2, false, SWING_S + RELAX_S, FRAME)).toBe(0);
  // Picked up again for the next throw, it starts out of the stance until the next pull.
  expect(stance.update(3, false, null, FRAME)).toBe(0);
  expect(stance.update(3 + FRAME, true, null, FRAME)).toBeCloseTo(1 + STANCE.pop);
});
