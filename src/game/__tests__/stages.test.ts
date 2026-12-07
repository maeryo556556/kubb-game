// Issue #180: the scenery behind the screens before a match is any one of the stages, at random.
import { describe, expect, test } from '@jest/globals';

import { STAGE_IDS, randomStage } from '../stages';

describe('randomStage', () => {
  test('every stage comes up, one for each quarter of the random range', () => {
    expect(STAGE_IDS.map((_, i) => randomStage(() => (i + 0.5) / STAGE_IDS.length))).toEqual([...STAGE_IDS]);
  });

  test('the ends of the random range still name a stage', () => {
    expect(randomStage(() => 0)).toBe(STAGE_IDS[0]);
    expect(randomStage(() => 1 - Number.EPSILON)).toBe(STAGE_IDS[STAGE_IDS.length - 1]);
  });

  test('with Math.random, all four stages turn up', () => {
    const seen = new Set(Array.from({ length: 400 }, () => randomStage()));
    expect(seen).toEqual(new Set(STAGE_IDS));
  });
});
