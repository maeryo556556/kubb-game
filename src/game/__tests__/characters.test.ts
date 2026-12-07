// Issue #179: the roster grows to fifteen, in this order. It is drawn in parts; those still to come are left out.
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
  test('is the fifteen of issue #179 in their order, but for those not drawn yet', () => {
    expect(CHARACTER_LIST.map((c) => c.name)).toEqual(
      FIFTEEN.filter((name) => !['天使', 'マッチョ', '博士', 'エイリアン'].includes(name)),
    );
  });

  test('has no two characters by the same id', () => {
    expect(new Set(CHARACTER_LIST.map((c) => c.id)).size).toBe(CHARACTER_LIST.length);
  });
});
