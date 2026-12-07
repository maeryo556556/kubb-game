// Issue #161: the select's face grid fits one screen as the roster grows, and names stay on one line.
import { describe, expect, test } from '@jest/globals';

import { CHARACTER_LIST } from '../../game/characters';
import { CELL, ICON, faceGrid, oneLineFontSize } from '../faceGrid';

const WIDTH = 346;

describe('the face grid', () => {
  test('today’s roster, and the fifteen of issue #179, sit in three rows of large icons across a phone', () => {
    for (const count of [CHARACTER_LIST.length, 15]) {
      const grid = faceGrid(count, WIDTH, 260);
      expect(grid).toMatchObject({ columns: 5, rows: 3 });
      expect(grid.icon).toBeGreaterThan(60);
      expect(grid.icon).toBeLessThanOrEqual(ICON.max + 1);
    }
  });

  test('the icons fill the width exactly', () => {
    const { columns, icon } = faceGrid(10, WIDTH, 260);
    expect(columns * icon + (columns - 1) * CELL.gap).toBeCloseTo(WIDTH);
  });

  test('a larger roster gets more, smaller columns so it still fits the height', () => {
    const grid = faceGrid(24, WIDTH, 260);
    expect(grid.height).toBeLessThanOrEqual(260);
    expect(grid.columns).toBeGreaterThan(5);
    expect(grid.icon).toBeGreaterThanOrEqual(ICON.min);
  });

  test('icons stop shrinking at the smallest size and the grid runs taller instead', () => {
    const grid = faceGrid(200, WIDTH, 260);
    expect(grid.icon).toBeGreaterThanOrEqual(ICON.min);
    expect(grid.height).toBeGreaterThan(260);
  });
});

describe('one-line names', () => {
  test('a short name keeps the largest size', () => {
    expect(oneLineFontSize('ロボ', 60, 11)).toBe(11);
  });

  test('every character’s name fits its box at the size it gets', () => {
    for (const { name } of CHARACTER_LIST) {
      for (const width of [44, 52, 64]) {
        expect(oneLineFontSize(name, width, 11) * [...name].length).toBeLessThanOrEqual(width);
      }
    }
  });

  test('the baseball player is called 野球選手', () => {
    expect(CHARACTER_LIST.find((c) => c.id === 'slugger')?.name).toBe('野球選手');
  });
});
