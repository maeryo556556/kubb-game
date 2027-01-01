import { describe, expect, test } from '@jest/globals';

import { coinSideOf, firstTeamOf, tossCoin } from '../coinToss';
import { Match } from '../Match';
import { endTurn, newMatch } from '../rules';

describe('the coin toss for who throws first', () => {
  test('表 below a half, 裏 from a half up', () => {
    expect(tossCoin(() => 0)).toBe('heads');
    expect(tossCoin(() => 0.49)).toBe('heads');
    expect(tossCoin(() => 0.5)).toBe('tails');
    expect(tossCoin(() => 0.99)).toBe('tails');
  });

  test('表 puts team 0 first and 裏 team 1, and the depiction round-trips', () => {
    expect(firstTeamOf('heads')).toBe(0);
    expect(firstTeamOf('tails')).toBe(1);
    expect(coinSideOf(0)).toBe('heads');
    expect(coinSideOf(1)).toBe('tails');
  });

  test('the team the coin put first throws 2, the other 4, whichever it is', () => {
    for (const first of [0, 1] as const) {
      const s = newMatch(undefined, first);
      expect(s).toMatchObject({ turn: first, turnNumber: 1, batonsLeft: 2 });
      expect(endTurn(s)).toMatchObject({ turn: first === 0 ? 1 : 0, turnNumber: 2, batonsLeft: 4 });
    }
  });

  test('a match opened by team 1 has the field turned round: its kubbs near, the targets far', () => {
    const m = new Match();
    m.restart(() => 0.99, undefined, 1);
    expect(m.rules.turn).toBe(1);
    expect(m.phase).toBe('aiming');
    // Team 1's own base kubbs stand on the near baseline, team 0's on the far one it throws at.
    expect(m.world.positionOf('b2').z).toBeCloseTo(4);
    expect(m.world.positionOf('a2').z).toBeCloseTo(-4);
    expect([...m.targets].sort()).toEqual(['a0', 'a1', 'a2', 'a3', 'a4']);
  });
});
