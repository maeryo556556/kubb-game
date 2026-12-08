// The timing of a throw and how deep a crouch goes, shared by the code-built throwers and the jointed models.

/** The arms' angle forward from hanging straight down, at rest. */
export const REST_ANGLE = 0.15;
/** How far up past the shoulder the throwing arm swings through after letting go, from hanging straight down. */
export const FOLLOW_THROUGH = 2.6;
/** The swing after letting go takes `SWING_S` seconds, and relaxing back down `RELAX_S` more. */
export const SWING_S = 0.18;
export const RELAX_S = 0.9;
/** Fully crouched, the hips drop `sink` m and the upper body leans `lean` rad forward from them. */
export const CROUCH_POSE = { sink: 0.2, lean: 0.4 } as const;

/**
 * How far through the follow-through the thrower is, `sinceThrow` seconds after letting go (null while still holding):
 * `swing` eases from 0 to 1 as the arm swings up, then `relax` from 0 to 1 as it comes back down.
 */
export function followThrough(sinceThrow: number | null): { swing: number; relax: number } {
  if (sinceThrow === null) return { swing: 0, relax: 0 };
  if (sinceThrow < SWING_S) return { swing: 1 - (1 - sinceThrow / SWING_S) ** 2, relax: 0 };
  const t = Math.min((sinceThrow - SWING_S) / RELAX_S, 1);
  return { swing: 1, relax: t * t * (3 - 2 * t) };
}

/**
 * The throwing arm's angle forward from hanging, `sinceThrow` seconds after letting go of a throw it `held` at
 * (null while still holding): up from there past the shoulder in an underarm follow-through, then relaxing back down to rest.
 */
export function swingAngle(held: number, sinceThrow: number | null): number {
  const { swing, relax } = followThrough(sinceThrow);
  const up = held + (FOLLOW_THROUGH - held) * swing;
  return up + (REST_ANGLE - up) * relax;
}

/**
 * How far the thrower is crouched, `sinceThrow` seconds after letting go of a throw made crouched by `crouch`
 * (null while still holding it): they stay down through the swing, then straighten up as the arm relaxes.
 */
export function shownCrouch(crouch: number, sinceThrow: number | null): number {
  return crouch * (1 - followThrough(sinceThrow).relax);
}
