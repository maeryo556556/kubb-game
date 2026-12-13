import { describe, expect, it } from '@jest/globals';

import { CHARACTER_LIST } from '../characters';
import { rankCharacters } from '../ranking';
import { RATING_KEYS, ratingTotal } from '../stats';

describe('stat ranking (issue #269)', () => {
  it('ranks all 15 characters by total, highest first', () => {
    const ranked = rankCharacters('total');
    expect(ranked).toHaveLength(CHARACTER_LIST.length);
    expect(ranked.map((r) => r.character.id).sort()).toEqual(CHARACTER_LIST.map((c) => c.id).sort());
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1].value).toBeGreaterThanOrEqual(ranked[i].value);
    }
    expect(ranked[0].value).toBe(Math.max(...CHARACTER_LIST.map((c) => ratingTotal(c.stats))));
  });

  it.each(RATING_KEYS)('ranks by %s with shared ranks for ties', (key) => {
    const ranked = rankCharacters(key);
    expect(ranked[0].rank).toBe(1);
    for (let i = 1; i < ranked.length; i++) {
      if (ranked[i].value === ranked[i - 1].value) {
        expect(ranked[i].rank).toBe(ranked[i - 1].rank);
      } else {
        expect(ranked[i].rank).toBe(i + 1);
        expect(ranked[i].value).toBeLessThan(ranked[i - 1].value);
      }
    }
  });
});
