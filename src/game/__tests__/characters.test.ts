// Issue #179: the roster is these fifteen, in this order.
import { describe, expect, test } from '@jest/globals';

import { CHARACTER_LIST } from '../characters';

const FIFTEEN = [
  'パパ',
  'ママ',
  'こども',
  'ヴァイキング',
  '木こり',
  'ロボ',
  '魔女',
  'コック',
  'ウサギ',
  '野球選手',
  '天使',
  'マッチョ',
  '博士',
  '忍者',
  'エイリアン',
];

describe('the roster', () => {
  test('is the fifteen of issue #179 in their order', () => {
    expect(CHARACTER_LIST).toHaveLength(15);
    expect(CHARACTER_LIST.map((c) => c.name)).toEqual(FIFTEEN);
  });

  test('has no two characters by the same id', () => {
    expect(new Set(CHARACTER_LIST.map((c) => c.id)).size).toBe(CHARACTER_LIST.length);
  });
});
