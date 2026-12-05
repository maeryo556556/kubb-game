// Issues #65 and #79: a person's baton, aimed exactly at an opposing base kubb with the right power and angle,
// should fell it about 30% of the time once PLAYER_SPREAD scatters it. Measured on the real physics.
import { afterEach, expect, jest, test } from '@jest/globals';

import { PLAYER_SPREAD } from '../court';
import { baseKubbHitRate } from './headless';

afterEach(() => {
  jest.restoreAllMocks();
});

test('an exact baton at a base kubb always fells it', () => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
  const { hits, throws } = baseKubbHitRate({ yaw: 0, power: 0, pitch: 0 }, 2, 1);
  expect(hits).toBe(throws);
});

test('a person’s baton aimed at a base kubb fells it about 30% of the time', () => {
  // Frozen clock: the physics never drops a substep, so the seed replays the same throws anywhere.
  jest.spyOn(performance, 'now').mockReturnValue(0);
  const { hits, throws } = baseKubbHitRate(PLAYER_SPREAD, 60, 1);
  expect(hits / throws).toBeGreaterThanOrEqual(0.25);
  expect(hits / throws).toBeLessThanOrEqual(0.35);
}, 120_000);
