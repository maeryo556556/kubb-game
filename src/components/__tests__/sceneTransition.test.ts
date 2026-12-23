// Scene changes swing the camera round the court instead of cutting.
import { expect, test } from '@jest/globals';

import { SWING_ARC, isSceneEntry, isTurnJump, swingOffset } from '../sceneTransition';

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

test('entering a match or the practice from the backdrop snaps the camera; playing on does not', () => {
  const game = {};
  const practice = {};
  // The first frame of play, and leaving the title backdrop for a match.
  expect(isSceneEntry(null, { landscapeOnly: false, world: game })).toBe(true);
  expect(isSceneEntry({ landscapeOnly: true, world: game }, { landscapeOnly: false, world: game })).toBe(true);
  // The practice has its own world: entering it, and coming back to the game, are entries too.
  expect(isSceneEntry({ landscapeOnly: true, world: game }, { landscapeOnly: false, world: practice })).toBe(true);
  expect(isSceneEntry({ landscapeOnly: false, world: practice }, { landscapeOnly: false, world: game })).toBe(true);
  // Playing on in the same world, and going back behind the backdrop, are not.
  expect(isSceneEntry({ landscapeOnly: false, world: game }, { landscapeOnly: false, world: game })).toBe(false);
  expect(isSceneEntry({ landscapeOnly: false, world: game }, { landscapeOnly: true, world: game })).toBe(false);
});
