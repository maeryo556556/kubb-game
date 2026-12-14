// Issue #282: every throw is judged within a bounded time on any device, and the match moves on, whatever the
// physics, the sound or the felled kubbs do meanwhile.
import { afterEach, describe, expect, jest, test } from '@jest/globals';

import { aimAtKubb, planPenaltyPlacement, planThrow } from '../cpu';
import { Match } from '../Match';
import { newMatch } from '../rules';
import { seeded } from './headless';

const DT = 1 / 60;
/** KubbWorld's last resort: a throw is judged after this many 1/60 s frames whatever still moves. */
const BACKSTOP_FRAMES = 12 * 60;

afterEach(() => {
  jest.restoreAllMocks();
});

/**
 * A phone, whose JavaScript engine takes `ms` of wall time over each physics substep. cannon-es's own catch-up
 * gives up on a frame's substeps once they have taken longer than one substep lasts (1/450 s, 2.2 ms), so on such a
 * device the physics ran at a fraction of real time and every throw crawled towards the 12 s backstop.
 */
function phone(ms: number): void {
  let t = 0;
  jest.spyOn(performance, 'now').mockImplementation(() => (t += ms));
}

function fastMachine(): void {
  jest.spyOn(performance, 'now').mockReturnValue(0);
}

/**
 * Plays CPU against CPU, driving `Match` as the scene's frame loop does, for `throws` throws; returns how many
 * frames each took to be judged. A frame that throws is lost, as in the frame loop, and the next one runs.
 */
function framesPerThrow(seed: number, throws: number, setUp: (m: Match) => void = () => {}): number[] {
  const random = seeded(seed);
  const match = new Match(seeded(seed + 1), seeded(seed + 2));
  setUp(match);
  const frames: number[] = [];
  // A call, so TypeScript does not hold the phase narrowed across the throw.
  const flying = () => match.phase === 'flying';
  while (frames.length < throws && match.phase !== 'over') {
    if (match.phase === 'aiming') {
      const aim = planThrow(match, undefined, random).aim;
      match.world.standAt(aim.x);
      match.throw(aim);
      expect(flying()).toBe(true);
      let f = 1;
      for (; f <= BACKSTOP_FRAMES + 60 && flying(); f++) {
        let judged = false;
        try {
          judged = match.world.step(DT);
        } catch {
          // Lost, as the frame loop loses a frame whose callback throws.
        }
        if (judged) match.settle();
      }
      frames.push(flying() ? Infinity : f - 1);
    } else if (match.phase === 'placing') match.place(planPenaltyPlacement(match.king, random));
    else if (match.phase === 'settled') match.nextThrow();
    else if (match.phase === 'turnOver') match.nextTurn();
  }
  return frames;
}

describe('the physics keeps real time on a device slower than cannon-es expects (issue #282)', () => {
  test.each([1.5, 3])('a phone taking %f ms a substep judges every throw as quickly as a fast machine', (ms) => {
    fastMachine();
    const fast = framesPerThrow(5, 24);
    jest.restoreAllMocks();
    phone(ms);
    const slow = framesPerThrow(5, 24);
    // The same physics frame for frame, so the same throws judged on the same frames.
    expect(slow).toEqual(fast);
    // None of them leans on the backstop.
    expect(Math.max(...slow)).toBeLessThan(6 * 60);
  }, 60_000);
});

describe('a throw is judged even when what listens to the physics fails (issue #282)', () => {
  test('a sound and an impact listener that throw on every event never hold up the match', () => {
    const frames = framesPerThrow(7, 12, (m) => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      m.world.onSound(() => {
        throw new Error('the sound failed');
      });
      m.world.onImpact(() => {
        throw new Error('the hit effect failed');
      });
    });
    expect(frames).toHaveLength(12);
    for (const f of frames) expect(f).toBeLessThan(6 * 60);
  });
});

describe('a felled field kubb sinking away does not hold up the judging (issue #282)', () => {
  test('the throw is judged as soon as the field is still, and the felled kubb sinks away after', () => {
    const s = newMatch();
    const m = new Match();
    m.load({
      rules: { ...s, kubbs: { ...s.kubbs, a0: { half: 1, role: 'field' } } },
      moved: { a0: { x: 1.2, z: -1.5 } },
      off: [],
    });
    const aim = aimAtKubb(m, 'a0');
    m.world.standAt(aim.x);
    m.throw(aim);
    let frames = 0;
    while (m.phase === 'flying' && frames < BACKSTOP_FRAMES) {
      frames += 1;
      if (m.world.step(DT)) m.settle();
    }
    expect(m.rules.down).toEqual(['a0']);
    const a0 = m.world.piece('a0').body;
    // Judged with the felled kubb still on its way out of sight.
    expect(a0.position.y).toBeGreaterThan(0);
    m.nextThrow();
    for (let i = 0; i < 3 * 60; i++) m.world.step(DT);
    expect(a0.position.y).toBeLessThan(0);
    // Gone, and still counted down.
    expect(m.world.knockedKubbs()).toContain('a0');
    expect(m.world.occupiedSpots()).not.toContainEqual(expect.objectContaining({ x: a0.position.x, z: a0.position.z }));
  });
});
