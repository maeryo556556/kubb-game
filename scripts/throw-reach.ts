// Prints how far a straight baton throw from the baseline reaches, for a spread of launch angles and
// powers: where `previewTrajectory` says it first touches the grass and comes to rest, and where the
// physics on the 芝 (grass) ground actually puts it. Distances are meters past the thrower's own
// baseline; the far baseline is at COURT.length (8 m).
//
//   npx tsc -p scripts/tsconfig.json && node scripts/out/scripts/throw-reach.js

import { Vec3 } from 'cannon-es';

import { BATON, COURT, PIECES, PLAYER_BASELINE_Z, previewTrajectory } from '../src/game/court';
import { KubbWorld } from '../src/game/KubbWorld';
import { GROUNDS } from '../src/game/stages';

const DT = 1 / 450;
const UP = new Vec3(0, 1, 0);
const DEG = Math.PI / 180;
const PITCHES = [0, 5, 10, 14, 20, 25, 30, 35, 40, 45];
const POWERS = [0.5, 0.75, 1];

const past = (z: number) => PLAYER_BASELINE_Z - z;
const fmt = (v: number) => v.toFixed(1).padStart(5);

/** First touch and rest in the physics: the baton thrown down an empty grass court. */
function simulate(pitch: number, power: number): { land: number; rest: number } {
  const world = new KubbWorld();
  world.setGround(GROUNDS.grass);
  for (const p of PIECES) world.park(p.id);
  world.throwBaton({ x: 0, yaw: 0, pitch, power });
  const b = world.baton;
  let land = NaN;
  while (world.state === 'flying') {
    world.step(DT);
    const tilt = Math.abs(b.quaternion.vmult(UP).y);
    const low = b.position.y - (BATON.length / 2) * tilt - BATON.radius * Math.sqrt(1 - tilt * tilt);
    if (Number.isNaN(land) && low < 0.02) land = past(b.position.z);
  }
  return { land, rest: past(b.position.z) };
}

console.log(`far baseline: ${COURT.length} m past the thrower's baseline (grass)`);
console.log('pitch | power | preview land | preview rest | physics land | physics rest');
console.log('---: | ---: | ---: | ---: | ---: | ---:');
for (const deg of PITCHES) {
  for (const power of POWERS) {
    const aim = { x: 0, yaw: 0, pitch: deg * DEG, power };
    const { roll } = previewTrajectory(aim, PLAYER_BASELINE_Z, 'baton', GROUNDS.grass.roll);
    const sim = simulate(aim.pitch, power);
    console.log(
      [`${deg}°`, power.toFixed(2), fmt(past(roll[0].z)), fmt(past(roll[roll.length - 1].z)), fmt(sim.land), fmt(sim.rest)].join(
        ' | ',
      ),
    );
  }
}
