import { describe, expect, test } from '@jest/globals';

import { kubbsToFell, leader } from '../advantage';
import { MatchState, endTurn, landInkast, newMatch } from '../rules';

describe('who is ahead (issue #235)', () => {
  test('level at the start: five kubbs each to fell', () => {
    const left = kubbsToFell(newMatch());
    expect(left).toEqual({ 0: 5, 1: 5 });
    expect(leader(left)).toBeNull();
  });

  test('a kubb felled this turn counts at once for the team that felled it', () => {
    const s: MatchState = { ...newMatch(), down: ['b0', 'b1'] };
    const left = kubbsToFell(s);
    expect(left).toEqual({ 0: 3, 1: 7 });
    expect(leader(left)).toBe(0);
  });

  test('the balance holds as the turn passes and the felled kubbs are thrown in', () => {
    let s: MatchState = endTurn({ ...newMatch(), down: ['b0', 'b1'] });
    expect(kubbsToFell(s)).toEqual({ 0: 3, 1: 7 });
    s = landInkast(landInkast(s));
    expect(kubbsToFell(s)).toEqual({ 0: 3, 1: 7 });
  });

  test('the team with fewer kubbs left to fell leads', () => {
    expect(leader({ 0: 6, 1: 2 })).toBe(1);
  });
});
