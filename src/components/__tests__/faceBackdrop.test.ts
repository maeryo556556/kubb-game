import { describe, expect, test } from '@jest/globals';
import { CHARACTER_LIST } from '../../game/characters';
import { faceBackdrop, lighten } from '../faceBackdrop';

describe('faceBackdrop', () => {
  test('lighten keeps hue and moves toward white', () => {
    expect(lighten('#000000', 0)).toBe('#000000');
    expect(lighten('#000000', 1)).toBe('#ffffff');
    expect(lighten('#ff0000', 0.5)).toBe('#ff8080');
  });

  test('every character gets a disc lighter than its outfit', () => {
    const lum = (hex: string) =>
      [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
    for (const c of CHARACTER_LIST) {
      const { disc, ring } = faceBackdrop(c);
      expect(lum(disc)).toBeGreaterThanOrEqual(lum(c.colors.body));
      expect(lum(disc)).toBeGreaterThan(300);
      expect(ring).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  test('discs are distinct enough to tell characters apart by colour', () => {
    const discs = CHARACTER_LIST.map((c) => faceBackdrop(c).disc);
    expect(new Set(discs).size).toBe(CHARACTER_LIST.length);
  });
});
