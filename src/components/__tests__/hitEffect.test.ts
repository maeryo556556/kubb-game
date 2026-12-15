// The headline sizing for 3+ kubb hits (issue #189): it shrinks to the space it has, and only then.
import { describe, expect, test } from '@jest/globals';

import { resultReason } from '../../game/resultReason';
import { LESSONS, practiceMatch, progress } from '../../game/tutorial';
import { fittedFontSize, hitEffectMs, lookOf } from '../HitEffect';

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

// Issue #315: why a foul loses is said in one place only, so the effect says no more than that it was one.
describe('a foul king is explained once', () => {
  const teams = { 0: '青', 1: '赤' } as const;
  const foul = lookOf({ kind: 'king', legal: false });

  test('the effect says it was a foul, and no more', () => {
    expect(foul.sub).toBe('反則！');
    expect(foul.note).toBeUndefined();
    expect(foul.title).not.toBe('');
  });

  test('the result card says why, and who loses by it', () => {
    const reason = resultReason({ team: 1, by: 'foul' }, teams, 4);
    expect(reason).toContain('青');
    expect(reason).toContain('キング');
    expect(reason).toContain('反則負け');
  });

  test('no word of the reason is said again by the effect', () => {
    for (const word of ['キング', 'クッブ', '先に', '負け']) expect(foul.sub + (foul.note ?? '')).not.toContain(word);
  });

  test('the practice says why in its own note as the lesson starts over', () => {
    const m = practiceMatch();
    m.load(LESSONS[1].position());
    m.rules = { ...m.rules, winner: { team: 1, by: 'foul' } };
    const p = progress(LESSONS[1], m);
    expect(p).toEqual({ kind: 'failed', note: expect.stringContaining('キング') });
  });

  test('a legal king and the other hits keep their captions', () => {
    expect(lookOf({ kind: 'king', legal: true }).sub).toBe('キング撃破！');
    expect(lookOf({ kind: 'single' }).sub).toBe('ヒット！');
  });
});
