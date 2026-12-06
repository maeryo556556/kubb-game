// Times the physics of a baton throw frame by frame, as the scene's frame loop drives it: one
// `world.step(1/60)` per frame, from a few frames of holding through the flight, the strike and the
// settle. Prints the frame time of each phase, so a change to the physics can be checked against it.
//
//   npx tsc -p scripts/tsconfig.json && node scripts/out/scripts/bench-throw.js

import { performance } from 'node:perf_hooks';

import { aimAtKubb } from '../src/game/cpu';
import { Match } from '../src/game/Match';

const DT = 1 / 60;
const HOLD_FRAMES = 60;
const TARGETS = ['b0', 'b1', 'b2', 'b3', 'b4'];
const ROUNDS = 6;

type Phase = 'holding' | 'flight' | 'strike' | 'settle';

function throwOnce(id: string, times: Record<Phase, number[]>): void {
  const match = new Match();
  const { world } = match;
  // Let the opening layout come to rest, as it has by the time anyone throws.
  for (let i = 0; i < 120; i++) world.step(DT);
  for (let i = 0; i < HOLD_FRAMES; i++) {
    const t = performance.now();
    world.step(DT);
    times.holding.push(performance.now() - t);
  }
  const aim = aimAtKubb(match, id);
  world.standAt(aim.x);
  match.throw(aim);
  let struck = false;
  for (let i = 0; i < 4000; i++) {
    const t = performance.now();
    const done = world.step(DT);
    const ms = performance.now() - t;
    const moving = world.pieces.some((p) => p.body.velocity.length() > 0.05);
    if (moving) struck = true;
    times[moving ? 'strike' : struck ? 'settle' : 'flight'].push(ms);
    if (done) return;
  }
  throw new Error('throw never settled');
}

function stats(ms: number[]): string {
  const sorted = [...ms].sort((a, b) => a - b);
  const mean = ms.reduce((s, v) => s + v, 0) / ms.length;
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  return `n=${String(ms.length).padStart(5)}  mean ${mean.toFixed(3)} ms  p95 ${p95.toFixed(3)} ms  max ${sorted[sorted.length - 1].toFixed(3)} ms`;
}

// Warm the JIT before timing.
throwOnce('b2', { holding: [], flight: [], strike: [], settle: [] });
const times: Record<Phase, number[]> = { holding: [], flight: [], strike: [], settle: [] };
for (let r = 0; r < ROUNDS; r++) for (const id of TARGETS) throwOnce(id, times);
for (const phase of Object.keys(times) as Phase[]) console.log(`${phase.padEnd(8)} ${stats(times[phase])}`);
