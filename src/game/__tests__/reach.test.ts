// Issue #51: full power reaches the far baseline at any launch angle, and the aim preview still shows
// where the physics puts the baton down.
import { expect, test } from '@jest/globals';
import { Vec3 } from 'cannon-es';

import { BATON, PIECES, PLAYER_BASELINE_Z, TARGET_BASELINE_Z, previewTrajectory } from '../court';
import { KubbWorld } from '../KubbWorld';
import { GROUNDS } from '../stages';

const UP = new Vec3(0, 1, 0);

/** Z where the thrown baton's lowest point first comes within 2 cm of the grass. */
function firstTouchZ(pitch: number, power: number): number {
  const world = new KubbWorld();
  world.setGround(GROUNDS.grass);
  for (const p of PIECES) world.park(p.id);
  world.throwBaton({ x: 0, yaw: 0, pitch, power });
  const b = world.baton;
  while (world.state === 'flying') {
    world.step(1 / 450);
    const tilt = Math.abs(b.quaternion.vmult(UP).y);
    const low = b.position.y - (BATON.length / 2) * tilt - BATON.radius * Math.sqrt(1 - tilt * tilt);
    if (low < 0.02) return b.position.z;
  }
  throw new Error('the baton settled without touching the grass');
}

test.each([
  [0, 1],
  [5, 1],
  [14, 1],
  [14, 0.5],
  [30, 1],
  [45, 1],
])('at %i° and power %f the baton comes down where the preview says', (deg, power) => {
  const aim = { x: 0, yaw: 0, pitch: (deg * Math.PI) / 180, power };
  const predicted = previewTrajectory(aim, PLAYER_BASELINE_Z, GROUNDS.grass.roll).roll[0].z;
  expect(Math.abs(firstTouchZ(aim.pitch, power) - predicted)).toBeLessThan(0.7);
});

test.each([0, 5, 10])('a flat full-power throw at %i° reaches the far baseline in the physics', (deg) => {
  expect(firstTouchZ((deg * Math.PI) / 180, 1)).toBeLessThan(TARGET_BASELINE_Z + 0.3);
});
