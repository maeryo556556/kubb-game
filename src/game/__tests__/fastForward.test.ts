// Issue #330: a CPU turn skipped plays out exactly as it does watched.
import { describe, expect, it } from '@jest/globals';

import { planPenaltyPlacement, planThrow } from '../cpu';
import { playToRest, skipThrow } from '../fastForward';
import { Match } from '../Match';
import { GROUNDS } from '../stages';
import { seeded } from './headless';

/** Frames as a phone draws them: uneven, now and then a long one, and pauses for the hit stop with no step at all. */
function watched(match: Match, frames: () => number): void {
  for (let i = 0; i < 60 * 60; i++) {
    const r = frames();
    const dt = r < 0.05 ? 0 : r < 0.1 ? 0.1 : 1 / 120 + r * (1 / 30 - 1 / 120);
    if (match.world.step(dt)) return match.settle();
  }
  throw new Error('never came to rest');
}

/** Two copies of a CPU match on `ground`, from the same seeds, as far as `throws` throws, one watched and one skipped. */
function twin(seed: number, ground: (typeof GROUNDS)[keyof typeof GROUNDS], throws: number) {
  const make = () => {
    const m = new Match(seeded(seed + 1), seeded(seed + 2));
    m.world.setGround(ground);
    m.restart(seeded(seed + 3));
    return m;
  };
  const a = make();
  const b = make();
  const planA = seeded(seed);
  const planB = seeded(seed);
  const frames = seeded(seed + 4);
  const steps: { a: string; b: string }[] = [];
  const state = (m: Match) =>
    JSON.stringify({ phase: m.phase, rules: m.rules, hit: m.hit, knocked: m.world.knockedKubbs().sort(), placements: m.inkastPlacements });
  for (let n = 0; n < throws && a.phase !== 'over'; ) {
    switch (a.phase) {
      case 'aiming': {
        const aimA = planThrow(a, undefined, planA).aim;
        const aimB = planThrow(b, undefined, planB).aim;
        a.world.standAt(aimA.x);
        b.world.standAt(aimB.x);
        a.throw(aimA);
        watched(a, frames);
        skipThrow(b, aimB);
        steps.push({ a: state(a), b: state(b) });
        n++;
        break;
      }
      case 'placing': {
        const at = planPenaltyPlacement(a.king, planA);
        planPenaltyPlacement(b.king, planB);
        a.place(at);
        b.place(at);
        break;
      }
      case 'settled':
        a.nextThrow();
        b.nextThrow();
        break;
      case 'turnOver':
        a.nextTurn();
        b.nextTurn();
        break;
      default:
        throw new Error(a.phase);
    }
  }
  return { a, b, steps };
}

describe('CPUのターンを飛ばしても結果は同じ (issue #330)', () => {
  it.each(Object.values(GROUNDS).map((g) => [g.id, g] as const))('%s: 判定・残りクッブ・勝敗が一投ごとに一致する', (_, ground) => {
    const { a, b, steps } = twin(ground.id.length * 7, ground, 40);
    expect(steps.length).toBeGreaterThan(10);
    for (const { a: watchedState, b: skippedState } of steps) expect(skippedState).toBe(watchedState);
    for (const id of ['king', 'a0', 'b0', 'b4']) {
      const pa = a.world.positionOf(id);
      const pb = b.world.positionOf(id);
      expect(Math.abs(pa.x - pb.x)).toBeLessThan(1e-3);
      expect(Math.abs(pa.z - pb.z)).toBeLessThan(1e-3);
    }
  });

  it('飛ばした投擲は音も衝撃も鳴らさない（まとめて鳴らない）', () => {
    const m = new Match();
    const heard: string[] = [];
    m.world.onSound((e) => heard.push(e.sound));
    m.world.onImpact((e) => heard.push(e.kind));
    const aim = planThrow(m, undefined, seeded(5)).aim;
    m.world.standAt(aim.x);
    skipThrow(m, aim);
    expect(heard).toEqual([]);
    expect(m.phase === 'settled' || m.phase === 'turnOver').toBe(true);
  });

  it('飛ばしたあとの投擲は普段どおり音が鳴る', () => {
    const m = new Match();
    const heard: string[] = [];
    m.world.onSound((e) => heard.push(e.sound));
    let aim = planThrow(m, undefined, seeded(5)).aim;
    skipThrow(m, aim);
    m.nextThrow();
    aim = planThrow(m, undefined, seeded(6)).aim;
    m.throw(aim);
    watched(m, seeded(7));
    expect(heard).toContain('swish');
  });

  it('飛んでいる途中で飛ばしても、見ていた場合と同じところに止まる', () => {
    const make = () => new Match(seeded(1), seeded(2));
    const a = make();
    const b = make();
    const aim = planThrow(a, undefined, seeded(3)).aim;
    a.throw(aim);
    b.throw(aim);
    for (let i = 0; i < 20; i++) b.world.step(1 / 60);
    watched(a, seeded(4));
    playToRest(b);
    expect(b.rules).toEqual(a.rules);
    expect(b.world.knockedKubbs().sort()).toEqual(a.world.knockedKubbs().sort());
  });

  it('投擲中でなければ何もしない', () => {
    const m = new Match();
    playToRest(m);
    expect(m.phase).toBe('aiming');
  });
});
