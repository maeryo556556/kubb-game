// Scene changes swing the camera round the court instead of cutting.
import { expect, test } from '@jest/globals';

import { SWING_ARC, isTurnJump, swingOffset } from '../sceneTransition';

test('a swing starts and ends at nothing and arcs widest in the middle', () => {
  expect(swingOffset(0, SWING_ARC.turn)).toEqual({ x: 0, y: 0 });
  expect(swingOffset(1, SWING_ARC.turn).x).toBeCloseTo(0);
  expect(swingOffset(0.5, SWING_ARC.turn)).toEqual({ x: SWING_ARC.turn.side, y: SWING_ARC.turn.rise });
  expect(swingOffset(0.25, SWING_ARC.kind).x).toBeGreaterThan(0);
  expect(swingOffset(0.25, SWING_ARC.kind).x).toBeLessThan(SWING_ARC.kind.side);
});

test('the camera home jumping to the other side is a turn passing; sliding along the line is not', () => {
  expect(isTurnJump({ x: 0, z: 7 }, { x: 0, z: -7 })).toBe(true);
  expect(isTurnJump({ x: -1, z: 7 }, { x: 1, z: 7 })).toBe(false);
});
