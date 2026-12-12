// The headline sizing for 3+ kubb hits (issue #189): it shrinks to the space it has, and only then.
import { expect, test } from '@jest/globals';

import { fittedFontSize, hitEffectMs } from '../HitEffect';

test('a headline that fits keeps its size', () => {
  expect(fittedFontSize(52, 300, 358)).toBe(52);
  expect(fittedFontSize(52, 358, 358)).toBe(52);
});

test('a headline too wide for the screen shrinks so it fits', () => {
  // TRIPPELTRÄFF! at 52px is 403px wide on the web; a 390px phone has 358px between the paddings.
  const size = fittedFontSize(52, 403, 358);
  expect(size).toBe(46);
  expect((403 * size) / 52).toBeLessThanOrEqual(358);
});

test('before anything is measured the headline keeps its size', () => {
  expect(fittedFontSize(60, 0, 358)).toBe(60);
  expect(fittedFontSize(60, 486, 0)).toBe(60);
  expect(fittedFontSize(60, 486, -32)).toBe(60);
});

// The result waits this long after the king falls (issue #223): the whole effect, fade-in, hold and fade-out.
test('the king effect, won or lost by a foul, lasts its fade-in, hold and fade-out', () => {
  expect(hitEffectMs({ kind: 'king', legal: true })).toBe(120 + 2200 + 400);
  expect(hitEffectMs({ kind: 'king', legal: false })).toBe(120 + 2200 + 400);
});
