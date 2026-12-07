// How the character select fits on one screen however many characters there are (issue #161).

/** Room around the icons: the gap between cells and the line under each icon for the name, pixels. */
export const CELL = { gap: 6, label: 14 } as const;
/** The icon size the grid aims for, and the smallest it shrinks to before the screen has to scroll, pixels. */
export const ICON = { max: 64, min: 40 } as const;

export interface FaceGrid {
  columns: number;
  rows: number;
  /** Width and height of each square icon, pixels. */
  icon: number;
  /** Height of the whole grid, names included, pixels. */
  height: number;
}

function gridOf(count: number, width: number, columns: number): FaceGrid {
  const icon = (width - CELL.gap * (columns - 1)) / columns;
  const rows = Math.ceil(count / columns);
  return { columns, rows, icon, height: rows * (icon + CELL.label) + (rows - 1) * CELL.gap };
}

/**
 * Lays `count` icons out `width` pixels wide in no more than `maxHeight` pixels if it can. Icons start as large as
 * ICON.max allows across the width; while the grid is too tall, one more column makes every icon smaller. It stops at
 * ICON.min, below which a face is too small to tell apart, and lets the grid run taller instead.
 */
export function faceGrid(count: number, width: number, maxHeight: number): FaceGrid {
  let grid = gridOf(count, width, Math.max(1, Math.floor((width + CELL.gap) / (ICON.max + CELL.gap))));
  while (grid.height > maxHeight) {
    const next = gridOf(count, width, grid.columns + 1);
    if (next.icon < ICON.min) break;
    grid = next;
  }
  return grid;
}

/**
 * The font size, at most `max`, that keeps `text` on one line `width` pixels wide. Every character name is in
 * full-width Japanese, about one em a character, with a little room left for the font's side bearings.
 */
export function oneLineFontSize(text: string, width: number, max: number): number {
  return Math.min(max, Math.floor(((width * 0.92) / [...text].length) * 10) / 10);
}
