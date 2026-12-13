import * as CANNON from 'cannon-es';
import { describe, expect, it } from '@jest/globals';

import { BATON } from '../court';
import { KubbWorld } from '../KubbWorld';
import { GROUND_IDS, GROUNDS } from '../stages';

const DT = 1 / 60;

/** Steps `world` until its throw is judged; returns the frames that took, or Infinity past `frames`. */
function framesToSettle(world: KubbWorld, frames: number, dt = DT): number {
  for (let i = 1; i <= frames; i++) if (world.step(dt)) return i;
  return Infinity;
}

/**
 * A baton thrown, then stood on the rim of its end in open ground, leaning `tilt` rad, spinning about the vertical at
 * `twist` rad/s: as one that lands on its end in sand comes to stand.
 */
function standingBaton(ground: (typeof GROUND_IDS)[number], tilt: number, twist: number): KubbWorld {
  const world = new KubbWorld();
  world.setGround(GROUNDS[ground]);
  world.throwBaton({ x: 0, yaw: 0, pitch: 0.5, power: 0.1 });
  const b = world.baton;
  b.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), tilt);
  b.position.set(2, (BATON.length / 2) * Math.cos(tilt) + BATON.radius * Math.sin(tilt) + 0.0005, 0);
  b.velocity.setZero();
  b.angularVelocity.set(0, twist, 0);
  return world;
}

describe('a baton left standing on its end (issue #279)', () => {
  it.each(GROUND_IDS)('stops twisting and is judged within 2 s on %s, still standing', (ground) => {
    // Before the fix the twist died away by angular damping alone: on sand it ran into the 6 s timeout.
    const world = standingBaton(ground, 0.15, 5);
    expect(framesToSettle(world, 120)).toBeLessThan(120);
    expect(world.baton.quaternion.vmult(new CANNON.Vec3(0, 1, 0)).y).toBeGreaterThan(0.95);
  });

  it.each([0, 0.1, 0.2])('is judged within a second on sand leaning %f rad', (tilt) => {
    expect(framesToSettle(standingBaton('sand', tilt, 5), 60)).toBeLessThan(60);
  });

  it('is judged after 12 s of frames even when the physics falls behind and something never stops', () => {
    const world = new KubbWorld();
    world.throwBaton({ x: 0, yaw: 0, pitch: 0.5, power: 0.6 });
    const king = world.piece('king').body;
    world.world.addEventListener('preStep', () => king.angularVelocity.set(0, 3, 0));
    // 0.1 s frames, as a slow device gives them: 20 substeps of 1/450 s simulate only 0.044 s of each.
    const frames = framesToSettle(world, 200, 0.1);
    expect(frames).toBeGreaterThanOrEqual(119);
    expect(frames).toBeLessThanOrEqual(121);
  });
});
