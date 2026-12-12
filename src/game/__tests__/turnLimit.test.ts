import { describe, expect, test } from '@jest/globals';
import { endTurn, MatchState, newMatch, turnsLeft, TURN_LIMIT } from '../rules';

function atLimit(left0: number, left1: number, turnLimit: number | null = TURN_LIMIT): MatchState {
  const kubbs = {} as Record<string, MatchState['kubbs'][string]>;
  for (let i = 0; i < left0; i++) kubbs['a' + i] = { half: 0, role: 'base' };
  for (let i = 0; i < left1; i++) kubbs['b' + i] = { half: 1, role: 'base' };
  return { ...newMatch(turnLimit), turn: 1, turnNumber: TURN_LIMIT * 2, kubbs };
}

describe('turn limit', () => {
  test('fewer kubbs left wins at the limit', () => {
    expect(endTurn(atLimit(2, 4)).winner).toEqual({ team: 0, by: 'limit' });
    expect(endTurn(atLimit(5, 1)).winner).toEqual({ team: 1, by: 'limit' });
  });

  test('equal kubbs left is a draw', () => {
    expect(endTurn(atLimit(3, 3)).winner).toEqual({ team: null, by: 'limit' });
  });

  test('before the limit the turn simply passes', () => {
    const s = { ...atLimit(2, 4), turn: 0 as const, turnNumber: TURN_LIMIT * 2 - 1 };
    const next = endTurn(s);
    expect(next.winner).toBeNull();
    expect(next.turn).toBe(1);
    expect(next.turnNumber).toBe(TURN_LIMIT * 2);
  });

  test('no limit never decides on kubbs left', () => {
    const next = endTurn(atLimit(2, 4, null));
    expect(next.winner).toBeNull();
    expect(next.turnNumber).toBe(TURN_LIMIT * 2 + 1);
  });

  test('turnsLeft counts this turn for the team to move', () => {
    expect(turnsLeft(newMatch())).toBe(TURN_LIMIT);
    expect(turnsLeft({ ...newMatch(), turnNumber: 2 })).toBe(TURN_LIMIT);
    expect(turnsLeft({ ...newMatch(), turnNumber: TURN_LIMIT * 2 - 1 })).toBe(1);
    expect(turnsLeft({ ...newMatch(), turnNumber: TURN_LIMIT * 2 })).toBe(1);
    expect(turnsLeft(newMatch(null))).toBeNull();
  });
});
