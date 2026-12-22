// How the character select fits on one screen however many characters there are (issue #161).

/**
 * Room around the icons: the gap between cells, and the room under each icon for the name, on one line or on two when
 * the icons are too narrow for a long name on one (issue #286), pixels.
 */
export const CELL = { gap: 6, label: 14, twoLineLabel: 22 } as const;
/** The icon size the grid aims for, and the smallest it shrinks to before the screen has to scroll, pixels. */
export const ICON = { max: 64, min: 40 } as const;

export interface FaceGrid {
  columns: number;
  rows: number;
  /** Width and height of each square icon, pixels. */
  icon: number;
  /** Height of the name under each icon, pixels. */
  label: number;
  /** Height of the whole grid, names included, pixels. */
  height: number;
}

function gridOf(names: readonly string[], width: number, columns: number): FaceGrid {
  const icon = (width - CELL.gap * (columns - 1)) / columns;
  const rows = Math.ceil(names.length / columns);
  const label = names.some((name) => oneLineSize(name, icon) < NAME_MIN_FONT) ? CELL.twoLineLabel : CELL.label;
  return { columns, rows, icon, label, height: rows * (icon + label) + (rows - 1) * CELL.gap };
}

/**
 * Lays an icon for each of `names` out `width` pixels wide in no more than `maxHeight` pixels if it can. Icons start
 * as large as ICON.max allows across the width; while the grid is too tall, one more column makes every icon smaller.
 * It stops at ICON.min, below which a face is too small to tell apart, and lets the grid run taller instead. When the
 * icons get too narrow for a long name on one line, every name gets room for two.
 */
export function faceGrid(names: readonly string[], width: number, maxHeight: number, columns?: number): FaceGrid {
  // A fixed column count (the landscape select's 5x3) is taken as given: the caller sized the width to fit.
  if (columns !== undefined) return gridOf(names, width, columns);
  let grid = gridOf(names, width, Math.max(1, Math.floor((width + CELL.gap) / (ICON.max + CELL.gap))));
  while (grid.height > maxHeight) {
    const next = gridOf(names, width, grid.columns + 1);
    if (next.icon < ICON.min) break;
    grid = next;
  }
  return grid;
}

/**
 * The smallest a name is drawn, pixels: smaller does not read on a phone, so a long name takes two lines instead
 * (issue #286).
 */
export const NAME_MIN_FONT = 8;
/** A name's line height as a share of its size: tight, so two lines fit under an icon. */
const NAME_LINE_HEIGHT = 1.15;
/** Kana that may not start a line: small kana and the long vowel mark belong to the kana before them. */
const NO_LINE_START = new Set([...'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶー']);

/**
 * The largest size, at most `max`, that keeps `text` on one line `width` pixels wide. Every character name is in
 * full-width Japanese, at most about one em a character, with a little room left for the font's side bearings.
 */
function oneLineSize(text: string, width: number, max = Infinity): number {
  return Math.min(max, Math.floor(((width * 0.92) / [...text].length) * 10) / 10);
}

/** `name` split into two lines as even as can be, the first the longer, with no line starting on a small kana. */
export function splitName(name: string): [string, string] {
  const chars = [...name];
  const breaks = chars
    .map((_, at) => at)
    .filter((at) => at > 0 && !NO_LINE_START.has(chars[at]))
    .sort((a, b) => Math.max(a, chars.length - a) - Math.max(b, chars.length - b) || b - a);
  const at = breaks[0] ?? chars.length;
  return [chars.slice(0, at).join(''), chars.slice(at).join('')];
}

export interface NameLabel {
  /** The name, with a line break in it when it takes two lines. */
  text: string;
  lines: 1 | 2;
  fontSize: number;
  lineHeight: number;
}

/**
 * How to draw `name` in a box `width` by `height` pixels, at most `max` pixels high: on one line if it is at least
 * `min` there, else broken onto two (issue #286). Every name keeps all its letters at NAME_MIN_FONT or more in a box as
 * narrow as a team slot on a small phone, rather than shrinking past reading or being cut off.
 */
export function nameLabel(name: string, width: number, height: number, max: number, min = NAME_MIN_FONT): NameLabel {
  const one = oneLineSize(name, width, Math.min(max, height / NAME_LINE_HEIGHT));
  if (one >= min) return { text: name, lines: 1, fontSize: one, lineHeight: height };
  const [first, second] = splitName(name);
  const longer = [...first].length >= [...second].length ? first : second;
  const fontSize = oneLineSize(longer, width, Math.min(max, height / 2 / NAME_LINE_HEIGHT));
  return { text: `${first}\n${second}`, lines: 2, fontSize, lineHeight: height / 2 };
}
