// Issue #235: a short word of praise for a small feat the hit effect does not cover. Looks only: none of it takes
// part in the physics or the rules.

import { BATON } from './court';

/**
 * inkastIn: every kubb the team threw in this turn landed in the opponent half at the first try; `count` of them.
 * inkastSaved: a kubb that went out landed in on its second try, short of becoming a penalty kubb.
 * kingDodge: a baton passed close by the king while kubbs still stood before it, and the king stayed up.
 */
export type Praise = { kind: 'inkastIn'; count: number } | { kind: 'inkastSaved' } | { kind: 'kingDodge' };

/** How near a baton must pass the king, centre to centre along the ground, to count as a near miss: one baton length. */
export const KING_NEAR_MISS = BATON.length;

/**
 * Whether a baton just dodged the king: felling it would have lost the match, as kubbs still stood in the opponent
 * half (`kingAtRisk`), it passed within KING_NEAR_MISS of it (`nearMiss`, m), and the king is still up.
 */
export function kingDodged(kingAtRisk: boolean, kingFelled: boolean, nearMiss: number): boolean {
  return kingAtRisk && !kingFelled && nearMiss <= KING_NEAR_MISS;
}

/**
 * The praise for an inkast kubb that just landed in on try `attempt`: a rescue on the second try; else, once the
 * last of the turn's `count` kubbs is in, a clean inkast if none of them went out (`missed`). Null in between, so
 * a team throwing many kubbs in hears it once.
 */
export function inkastPraise(attempt: 1 | 2, last: boolean, missed: boolean, count: number): Praise | null {
  if (attempt === 2) return { kind: 'inkastSaved' };
  return last && !missed ? { kind: 'inkastIn', count } : null;
}
