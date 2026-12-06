// Issue #98: the watching opponent team applauds each hit for a short while, then stands as before.
import { describe, expect, test } from '@jest/globals';

import { APPLAUSE, applausePose, applauds } from '../applause';

describe('applauds', () => {
  test('kubbs knocked down and a winning king are applauded', () => {
    expect(applauds({ kind: 'single' })).toBe(true);
    expect(applauds({ kind: 'multi', count: 3, cleared: false })).toBe(true);
    expect(applauds({ kind: 'king', legal: true })).toBe(true);
  });

  test('a miss, a losing king and kubbs raised again are not', () => {
    expect(applauds(null)).toBe(false);
    expect(applauds({ kind: 'king', legal: false })).toBe(false);
    expect(applauds({ kind: 'restand' })).toBe(false);
  });
});

describe('applausePose', () => {
  test('lasts between one and two seconds, then they stand as usual', () => {
    expect(APPLAUSE.seconds).toBeGreaterThanOrEqual(1);
    expect(APPLAUSE.seconds).toBeLessThanOrEqual(2);
    expect(applausePose(-0.01)).toBeNull();
    expect(applausePose(APPLAUSE.seconds)).toBeNull();
    expect(applausePose(APPLAUSE.seconds + 1)).toBeNull();
  });

  test('raises the hands from hanging and lowers them back, held up in between', () => {
    expect(applausePose(0)?.lift).toBeCloseTo(0);
    expect(applausePose(APPLAUSE.seconds / 2)?.lift).toBe(1);
    expect(applausePose(APPLAUSE.seconds - 1e-6)?.lift).toBeCloseTo(0);
  });

  test('the hands meet the set number of times while held up', () => {
    let meetings = 0;
    let wasTogether = false;
    for (let s = 0; s < APPLAUSE.seconds; s += 0.005) {
      const pose = applausePose(s);
      const together = pose !== null && pose.closed > 0.95 && pose.lift === 1;
      if (together && !wasTogether) meetings += 1;
      wasTogether = together;
    }
    expect(meetings).toBe(APPLAUSE.claps);
  });
});
