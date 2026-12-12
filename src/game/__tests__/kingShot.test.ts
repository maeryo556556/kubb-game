import { describe, expect, test } from '@jest/globals';
import { kingShot, newMatch } from '../rules';

describe('kingShot', () => {
  test('false while opposing kubbs stand', () => {
    const s = { ...newMatch(), kubbs: { a: { half: 1 as const, role: 'base' as const } } };
    expect(kingShot(s)).toBe(false);
  });

  test('true once every opposing kubb is down', () => {
    const s = { ...newMatch(), kubbs: { a: { half: 0 as const, role: 'base' as const } } };
    expect(kingShot(s)).toBe(true);
  });

  test('false after the match is decided', () => {
    const s = { ...newMatch(), kubbs: {}, winner: { team: 0 as const, by: 'king' as const } };
    expect(kingShot(s)).toBe(false);
  });
});
