// Issue #51: full power reaches the far baseline at any launch angle, and the aim preview still shows
// where the physics puts the baton down.
import { expect, test } from '@jest/globals';
import { Vec3 } from 'cannon-es';

import { BATON, CROUCH, HOLD, PIECES, PLAYER_BASELINE_Z, TARGET_BASELINE_Z, previewTrajectory } from '../court';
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
  [14, 0.3],
  [5, 0.2],
  [30, 1],
  [45, 1],
])('at %i° and power %f the baton comes down where the preview says', (deg, power) => {
  const aim = { x: 0, yaw: 0, pitch: (deg * Math.PI) / 180, power };
  const predicted = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', GROUNDS.grass.roll).roll[0].z;
  expect(Math.abs(firstTouchZ(aim.pitch, power) - predicted)).toBeLessThan(0.7);
});

test.each([0, 5, 10])('a flat full-power throw at %i° reaches the far baseline in the physics', (deg) => {
  expect(firstTouchZ((deg * Math.PI) / 180, 1)).toBeLessThan(TARGET_BASELINE_Z + 0.3);
});

// Issue #88: a soft throw is let go from a crouch, low; a hard one from standing, as before.
test.each([
  [0.2, HOLD.y - CROUCH.drop],
  [1, HOLD.y],
])('a baton thrown at power %f leaves the hand %f m up in the physics', (power, y) => {
  const world = new KubbWorld();
  world.throwBaton({ x: 0, yaw: 0, pitch: 0.2, power });
  expect(world.baton.position.y).toBeCloseTo(y);
  expect(world.crouch).toBeCloseTo(power < CROUCH.deepPower ? 1 : 0);
});

test('the baton in hand drops with the crouch while a pull is set, and is back up for the next throw', () => {
  const world = new KubbWorld();
  world.crouchFor(0.2);
  expect(world.baton.position.y).toBeCloseTo(HOLD.y - CROUCH.drop);
  world.crouchFor(0.9);
  expect(world.baton.position.y).toBeCloseTo(HOLD.y);
  world.throwBaton({ x: 0, yaw: 0, pitch: 0.2, power: 0.2 });
  world.returnBaton();
  expect(world.crouch).toBe(0);
  expect(world.baton.position.y).toBeCloseTo(HOLD.y);
});
