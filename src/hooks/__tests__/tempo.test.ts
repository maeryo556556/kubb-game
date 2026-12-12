// How long the computer keeps a person waiting, and the turn banner with it (issue #234).
import { expect, test } from '@jest/globals';

import { hitEffectMs } from '../../components/HitEffect';
import { TURN_BANNER_MS } from '../../components/TurnBanner';
import { CPU_MS, waitAfter } from '../useCpuPlayer';

test('after a miss the computer goes on as soon as it is seen', () => {
  expect(waitAfter(null, CPU_MS.nextThrow)).toBe(CPU_MS.nextThrow);
  expect(waitAfter(null, CPU_MS.handOver)).toBe(CPU_MS.handOver);
});

test('after a hit the computer waits out its whole effect, which the next throw would take away', () => {
  for (const hit of [
    { kind: 'single' } as const,
    { kind: 'multi', count: 3, cleared: false } as const,
    { kind: 'restand' } as const,
  ]) {
    expect(waitAfter(hit, CPU_MS.nextThrow)).toBe(hitEffectMs(hit));
    expect(waitAfter(hit, CPU_MS.handOver)).toBe(hitEffectMs(hit));
  }
});

test("the turn banner is gone by the time the computer's first throw leaves the hand", () => {
  const banner = TURN_BANNER_MS.in + TURN_BANNER_MS.hold + TURN_BANNER_MS.out;
  expect(banner).toBeLessThanOrEqual(CPU_MS.think + CPU_MS.showAim);
});
