// Scene changes are animated, never cut: as the turn passes the camera swings round to the other
// side of the court, and between inkast and baton throws it makes a smaller swing. Both ride on top
// of the camera's usual easing and block nothing, so the tempo of play is unchanged.

/** Seconds a swing lasts: a turn change gets the full swing, a throw-kind change a shorter one. */
export const SWING_S = { turn: 0.9, kind: 0.55 } as const;
/** How far, metres, the camera arcs sideways and rises at the middle of each swing. */
export const SWING_ARC = { turn: { side: 2.4, rise: 0.9 }, kind: { side: 0.9, rise: 0.35 } } as const;

/** A home position jumping further than this, metres, is the turn passing to the other side. */
export const TURN_JUMP_M = 4;

/**
 * Where the camera is pushed at `progress` 0–1 through a swing: out to the side and up, back to
 * nothing at both ends, so the swing joins the positions before and after it without a step.
 */
export function swingOffset(progress: number, arc: { side: number; rise: number }): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, progress));
  const lift = Math.sin(Math.PI * p);
  return { x: lift * arc.side, y: lift * arc.rise };
}

/** Whether moving the camera's home from `from` to `to` is a turn passing, worth the full swing. */
export function isTurnJump(from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  return Math.hypot(to.x - from.x, to.z - from.z) > TURN_JUMP_M;
}

/** What the scene was showing last frame, for telling a match starting from a turn passing. */
export interface SceneEntry {
  /** Only the title backdrop's landscape was shown, with the match hidden behind it. */
  landscapeOnly: boolean;
  /** The world being played; the practice has its own, apart from the game's. */
  world: unknown;
}

/**
 * Whether this frame enters a match or the practice from the title backdrop (or from the other
 * world): the camera then snaps to its home instead of easing and swinging there from wherever
 * the backdrop left it, which showed the backdrop's stage flowing past for a moment as play began.
 */
export function isSceneEntry(prev: SceneEntry | null, next: SceneEntry): boolean {
  if (next.landscapeOnly) return false;
  return prev === null || prev.landscapeOnly || prev.world !== next.world;
}
