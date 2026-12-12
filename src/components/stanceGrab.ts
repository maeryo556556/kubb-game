/** Pixels of slack around the thrower's screen box that still count as grabbing them. */
export const GRAB_SLOP = 12;

/**
 * Extra slack on the court-centre side of the thrower, growing as they near
 * the edge. At the edge half the grab box hangs off the screen, so the only
 * place left to grab is the finger-width strip at the very edge — and from
 * there there is no room left to drag further out. Reaching in from the
 * centre side instead leaves the whole drag ahead of the finger.
 */
export const EDGE_GRAB_EXTRA = 108;

export function grabSlop(setupX: number, maxStandX: number): { left: number; right: number } {
  const edge = maxStandX > 0 ? Math.min(1, Math.abs(setupX) / maxStandX) : 0;
  const extra = EDGE_GRAB_EXTRA * edge * edge;
  return setupX >= 0
    ? { left: GRAB_SLOP + extra, right: GRAB_SLOP }
    : { left: GRAB_SLOP, right: GRAB_SLOP + extra };
}
