// Fits each ground's RollModels to the physics: throws batons, and kubbs thrown in, down an empty court
// with a spread of powers and launch angles, measures where each lands and comes to rest, and fits
// `keep` and `decel` so `previewTrajectory` predicts the slide: `roll` from the batons, `inkastRoll` from
// the kubbs. Prints the fits and how far off the predictions are.
//
//   npx tsc -p scripts/tsconfig.json && node scripts/out/scripts/fit-roll.js

import { Body, Vec3 } from 'cannon-es';

import { BATON, GRAVITY, KUBB_SIZE, PIECES, launchVelocity, previewTrajectory } from '../src/game/court';
import { KubbWorld } from '../src/game/KubbWorld';
import { GROUNDS, GROUND_IDS, Ground, RollModel } from '../src/game/stages';

const DT = 1 / 60;
const UP = new Vec3(0, 1, 0);
const SETTLE_SPEED = 0.15;
const DEG = Math.PI / 180;
const POWERS = [0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
const PITCHES = [0, 5, 10, 14, 20, 30, 40].map((d) => d * DEG);

interface Sample {
  /** Horizontal landing speed before `keep` is applied: horizontal × (1 − steepness). */
  base: number;
  /** Measured slide from the predicted landing point to rest, and how long it took. */
  slide: number;
  time: number;
  /** Highest the baton's lowest point rose after it first touched the ground. */
  bounce: number;
}

type Thrown = 'baton' | 'kubb';

function sample(ground: Ground, thrown: Thrown, pitch: number, power: number): Sample {
  const world = new KubbWorld();
  world.setGround(ground);
  for (const p of PIECES) world.park(p.id);
  if (thrown === 'kubb') world.holdKubb(PIECES[0].id);
  const aim = { x: 0, yaw: 0, pitch, power };
  const path = previewTrajectory(aim, world.throwLine, thrown, { keep: 1, decel: 1 });
  const land = path.flight[path.flight.length - 1];
  const v = launchVelocity(aim);
  const horizontal = Math.hypot(v.x, v.z);
  const impactVy = v.y - GRAVITY * path.flightTime;
  const base = horizontal * (1 - Math.abs(impactVy) / Math.hypot(horizontal, impactVy));

  if (thrown === 'kubb') world.throwKubb(aim);
  else world.throwBaton(aim);
  let t = 0;
  let touched = false;
  let bounce = 0;
  let movingUntil = 0;
  const b = world.projectile;
  while (world.state === 'flying') {
    world.step(DT);
    t += DT;
    const low = thrown === 'kubb' ? lowestKubbPoint(b) : lowestBatonPoint(b);
    if (!touched && low < 0.01) touched = true;
    else if (touched) bounce = Math.max(bounce, low);
    if (b.velocity.length() >= SETTLE_SPEED) movingUntil = t;
  }
  return { base, slide: land.z - b.position.z, time: Math.max(0, movingUntil - path.flightTime), bounce };
}

/** The lowest point of the baton, whichever way it is turned. */
function lowestBatonPoint(b: Body): number {
  const tilt = Math.abs(b.quaternion.vmult(UP).y);
  return b.position.y - (BATON.length / 2) * tilt - BATON.radius * Math.sqrt(1 - tilt * tilt);
}

/** The lowest corner of a kubb. */
function lowestKubbPoint(b: Body): number {
  let low = Infinity;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new Vec3((sx * KUBB_SIZE.w) / 2, (sy * KUBB_SIZE.h) / 2, (sz * KUBB_SIZE.d) / 2);
        low = Math.min(low, b.pointToWorldFrame(corner).y);
      }
    }
  }
  return low;
}

/** slide = c · base² with c = keep² / (2 · decel), and time = base · keep / decel; least squares on each. */
function fit(samples: Sample[]): RollModel {
  const sum = (f: (s: Sample) => number) => samples.reduce((a, s) => a + f(s), 0);
  const c = Math.max(1e-4, sum((s) => s.slide * s.base ** 2) / sum((s) => s.base ** 4));
  // time = base · sqrt(2c) · u with u = 1 / sqrt(decel).
  const k = Math.sqrt(2 * c);
  const u = sum((s) => s.time * s.base * k) / sum((s) => (s.base * k) ** 2);
  const decel = 1 / (u * u);
  return { keep: Math.sqrt(2 * c * decel), decel };
}

const round = (v: number, d = 2) => Number(v.toFixed(d));
for (const [thrown, field] of [['baton', 'roll'], ['kubb', 'inkastRoll']] as const) {
  for (const id of GROUND_IDS) {
    const ground = GROUNDS[id];
    report(`${id} ${field}`, ground[field], POWERS.flatMap((power) => PITCHES.map((pitch) => sample(ground, thrown, pitch, power))));
  }
}

function report(name: string, current: RollModel, samples: Sample[]): void {
  const mean = (f: (s: Sample) => number) => round(samples.reduce((a, s) => a + f(s), 0) / samples.length);
  const error = (m: RollModel) => mean((s) => Math.abs((s.base * m.keep) ** 2 / (2 * m.decel) - s.slide));
  const model = fit(samples);
  console.log(
    [
      `${name}:`,
      `fit keep ${round(model.keep)} decel ${round(model.decel, 1)}`,
      `mean |error| fit ${error(model)} m / current ${error(current)} m`,
      `slide mean ${mean((s) => s.slide)} m max ${round(Math.max(...samples.map((s) => s.slide)))} m`,
      `bounce mean ${mean((s) => s.bounce)} m max ${round(Math.max(...samples.map((s) => s.bounce)))} m`,
    ].join(' | '),
  );
}
