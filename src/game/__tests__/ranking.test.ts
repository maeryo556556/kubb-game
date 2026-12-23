import { describe, expect, it } from '@jest/globals';

import { CHARACTER_LIST } from '../characters';
import { PARAMETER_KEYS, sortByParameter } from '../ranking';
import { RATING_KEYS, ratingTotal } from '../stats';

describe('能力値一覧の並べ替え（ランキング廃止）', () => {
  it('項目は能力値6つ＋合計の7つ', () => {
    expect(PARAMETER_KEYS).toEqual([...RATING_KEYS, 'total']);
  });

  it.each(PARAMETER_KEYS)('%s: 全15キャラが値の高い順に並び、数値が付く', (key) => {
    const sorted = sortByParameter(key);
    expect(sorted).toHaveLength(CHARACTER_LIST.length);
    expect(sorted.map((r) => r.character.id).sort()).toEqual(CHARACTER_LIST.map((c) => c.id).sort());
    for (const { character, value } of sorted) {
      expect(value).toBe(key === 'total' ? ratingTotal(character.stats) : character.stats[key]);
    }
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1].value).toBeGreaterThanOrEqual(sorted[i].value);
    }
  });

  it('順位は付かない', () => {
    for (const row of sortByParameter('power')) {
      expect(row).not.toHaveProperty('rank');
    }
  });

  it('同値はキャラ一覧の順のまま', () => {
    const sorted = sortByParameter('luck');
    const roster = CHARACTER_LIST.map((c) => c.id);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].value === sorted[i - 1].value) {
        expect(roster.indexOf(sorted[i].character.id)).toBeGreaterThan(
          roster.indexOf(sorted[i - 1].character.id),
        );
      }
    }
  });

  it('合計も高い順に並ぶ', () => {
    const sorted = sortByParameter('total');
    expect(sorted[0].value).toBe(Math.max(...CHARACTER_LIST.map((c) => ratingTotal(c.stats))));
    expect(sorted[sorted.length - 1].value).toBe(Math.min(...CHARACTER_LIST.map((c) => ratingTotal(c.stats))));
  });

  it('パワー最上位は10のキャラたち', () => {
    const sorted = sortByParameter('power');
    expect(sorted[0].value).toBe(10);
    expect(sorted.filter((r) => r.value === 10).map((r) => r.character.id)).toEqual([
      'viking',
      'lumberjack',
      'slugger',
      'macho',
    ]);
  });
});
