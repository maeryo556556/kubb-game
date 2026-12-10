// Issue #230: how often a baton that slips from the hand fells the king, per slip, thrown from the baseline and
// from advantage lines nearer the centre, with the thrower standing anywhere along the line.
//
//   npx tsc -p scripts/tsconfig.json && node scripts/out/scripts/slip-king.js [slips per line]

import { PLAYER_BASELINE_Z, THROW } from '../src/game/court';
import { Match } from '../src/game/Match';
import { STANDARD_STATS } from '../src/game/stats';

const DT = 1 / 60;
const LINES = [PLAYER_BASELINE_Z, 3, 2, 1];
const SLIPS = Number(process.argv[2] ?? 2000);

/** Deterministic PRNG (mulberry32), so every run measures the same slips. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whether one slipped baton, thrown from the line at `lineZ` standing at `x`, fells the king. */
function fellsKing(lineZ: number, x: number, random: () => number): boolean {
  let slipped = false;
  // The first draw decides the slip: always. The rest shape where the slipped baton goes.
  const m = new Match(() => 1, () => (slipped ? random() : ((slipped = true), 0)));
  m.setTeams({ 0: [STANDARD_STATS], 1: [STANDARD_STATS] });
  m.world.setThrowLine(lineZ);
  m.world.standAt(x);
  m.throw({ x, yaw: 0, pitch: 0.3, power: 1 });
  if (!m.slipped) throw new Error('the baton did not slip');
  for (let i = 0; i < 4500; i++) {
    if (m.world.step(DT)) return m.world.kingKnocked();
  }
  throw new Error('throw never came to rest');
}

for (const lineZ of LINES) {
  for (const stance of ['anywhere', 'in line with the king'] as const) {
    const random = seeded(230 + lineZ);
    let felled = 0;
    for (let i = 0; i < SLIPS; i++) {
      const x = stance === 'anywhere' ? (random() * 2 - 1) * THROW.maxStandX : 0;
      if (fellsKing(lineZ, x, random)) felled += 1;
    }
    const rate = felled / SLIPS;
    const ci = 1.96 * Math.sqrt((rate * (1 - rate)) / SLIPS);
    console.log(`line z=${lineZ}, ${stance}: ${(rate * 100).toFixed(1)}% ± ${(ci * 100).toFixed(1)}% (${felled}/${SLIPS})`);
  }
}
