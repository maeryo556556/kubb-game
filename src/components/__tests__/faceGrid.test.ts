// Issue #161: the select's face grid fits one screen as the roster grows. Issue #286: no name is cut off or shrunk
// past reading, in the grid or in the team slots.
import { describe, expect, test } from '@jest/globals';

import { CHARACTER_LIST } from '../../game/characters';
import { CELL, ICON, NAME_MIN_FONT, faceGrid, nameLabel, splitName } from '../faceGrid';

const WIDTH = 346;
const NAMES = CHARACTER_LIST.map((c) => c.name);
/** `count` names, for rosters larger than today's. */
const roster = (count: number) => Array.from({ length: count }, (_, i) => NAMES[i % NAMES.length]);

describe('the face grid', () => {
  test('the fifteen of issue #179 sit in three rows of large icons across a phone', () => {
    expect(CHARACTER_LIST).toHaveLength(15);
    const grid = faceGrid(NAMES, WIDTH, 260);
    expect(grid).toMatchObject({ columns: 5, rows: 3 });
    expect(grid.icon).toBeGreaterThan(60);
    expect(grid.icon).toBeLessThanOrEqual(ICON.max + 1);
  });

  test('the icons fill the width exactly', () => {
    const { columns, icon } = faceGrid(roster(10), WIDTH, 260);
    expect(columns * icon + (columns - 1) * CELL.gap).toBeCloseTo(WIDTH);
  });

  test('a larger roster gets more, smaller columns so it still fits the height', () => {
    // Short names, so each keeps one line under the smaller icons.
    const grid = faceGrid(Array<string>(24).fill('ロボ'), WIDTH, 260);
    expect(grid.height).toBeLessThanOrEqual(260);
    expect(grid.columns).toBeGreaterThan(5);
    expect(grid.icon).toBeGreaterThanOrEqual(ICON.min);
  });

  test('a fixed five columns is taken as given, for the landscape 5x3 grid', () => {
    const grid = faceGrid(NAMES, 334, 240, 5);
    expect(grid).toMatchObject({ columns: 5, rows: 3 });
    expect(grid.height).toBeLessThanOrEqual(240);
  });

  test('icons stop shrinking at the smallest size and the grid runs taller instead', () => {
    const grid = faceGrid(roster(200), WIDTH, 260);
    expect(grid.icon).toBeGreaterThanOrEqual(ICON.min);
    expect(grid.height).toBeGreaterThan(260);
  });
});

/** How wide a line of `text` is drawn at `fontSize`: at most one em a letter in the app's typeface. */
const lineWidth = (text: string, fontSize: number) =>
  Math.max(...text.split('\n').map((l) => [...l].length)) * fontSize;

describe('names', () => {
  test('a short name keeps the largest size on one line', () => {
    expect(nameLabel('ロボ', 60, 14, 11)).toMatchObject({ text: 'ロボ', lines: 1, fontSize: 11 });
  });

  // A team slot on a 360-pixel-wide phone leaves a name about 39 pixels: ヴァイキング was 6.6 pixels high there.
  test('ヴァイキング in a narrow team slot takes two readable lines rather than shrinking past reading', () => {
    const label = nameLabel('ヴァイキング', 39, 21, 10);
    expect(label).toMatchObject({ text: 'ヴァイ\nキング', lines: 2 });
    expect(label.fontSize).toBeGreaterThanOrEqual(NAME_MIN_FONT);
  });

  // The lineup's names, beside a 30-pixel face, keep 10 pixels or more on one line and otherwise take two.
  test('a name takes two lines sooner when asked to stay larger on one', () => {
    expect(nameLabel('ヴァイキング', 55, 30, 12, 10)).toMatchObject({ text: 'ヴァイ\nキング', lines: 2, fontSize: 12 });
    expect(nameLabel('ヴァイキング', 70, 30, 12, 10)).toMatchObject({ text: 'ヴァイキング', lines: 1 });
  });

  test('a two-line name breaks evenly and never starts a line on a small kana', () => {
    expect(splitName('ヴァイキング')).toEqual(['ヴァイ', 'キング']);
    expect(splitName('エイリアン')).toEqual(['エイリ', 'アン']);
    expect(splitName('マッチョ')).toEqual(['マッ', 'チョ']);
    expect(splitName('コック')).toEqual(['コッ', 'ク']);
  });

  // Team slots from a 320-pixel phone to the widest card, and grid icons from the smallest to the largest.
  const boxes = [
    { where: 'a team slot', widths: [33, 39, 44, 47], height: 21, max: 10 },
    { where: 'the grid', widths: [ICON.min, 44, 52, 64], height: CELL.twoLineLabel, max: 11 },
  ];
  for (const { where, widths, height, max } of boxes) {
    test(`every character’s name is whole and readable in ${where}`, () => {
      for (const { name } of CHARACTER_LIST) {
        for (const width of widths) {
          const label = nameLabel(name, width, height, max);
          expect(label.text.replace('\n', '')).toBe(name);
          expect(label.fontSize).toBeGreaterThanOrEqual(NAME_MIN_FONT);
          expect(lineWidth(label.text, label.fontSize)).toBeLessThanOrEqual(width);
          expect(label.lines * label.lineHeight).toBeLessThanOrEqual(height);
          expect(label.lineHeight).toBeGreaterThanOrEqual(label.fontSize);
        }
      }
    });
  }

  test('the grid makes room for two lines only when its icons are too narrow for a long name on one', () => {
    expect(faceGrid(NAMES, WIDTH, 260).label).toBe(CELL.label);
    const narrow = faceGrid(roster(200), WIDTH, 260);
    expect(narrow.label).toBe(CELL.twoLineLabel);
    expect(nameLabel('ヴァイキング', narrow.icon, narrow.label, 11).lines).toBe(2);
  });

  test('the baseball player is called 野球選手', () => {
    expect(CHARACTER_LIST.find((c) => c.id === 'slugger')?.name).toBe('野球選手');
  });
});
