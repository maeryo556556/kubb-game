// Issue #236: ランダム対戦 fields two full squads without the player picking anyone.
import { describe, expect, test } from '@jest/globals';

import { CHARACTER_IDS, SQUAD_SIZE } from '../characters';
import { quickPlaySquads } from '../quickPlay';

describe('quickPlaySquads', () => {
  test('fields a full squad of distinct, known characters for each team', () => {
    const squads = quickPlaySquads();
    for (const squad of [squads[0], squads[1]]) {
      expect(squad).toHaveLength(SQUAD_SIZE);
      expect(new Set(squad).size).toBe(SQUAD_SIZE);
      for (const id of squad) expect(CHARACTER_IDS).toContain(id);
    }
  });

  test('keeps the two teams apart while the roster has enough characters', () => {
    expect(CHARACTER_IDS.length).toBeGreaterThanOrEqual(2 * SQUAD_SIZE);
    for (let i = 0; i < 50; i++) {
      const squads = quickPlaySquads();
      expect(squads[1].filter((id) => squads[0].includes(id))).toEqual([]);
    }
  });

  test('draws anew each time', () => {
    const draws = new Set(Array.from({ length: 20 }, () => quickPlaySquads()[0].join()));
    expect(draws.size).toBeGreaterThan(1);
  });
});
