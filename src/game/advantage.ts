// Issue #235: who is ahead, for the HUD. Read off the rules only.

import { MatchState, Team, other } from './rules';

/**
 * How many kubbs each team must still fell before it may go for the king: those standing in the other team's
 * half or waiting to be thrown in there. A kubb felled this turn counts where it goes next, into the half of the
 * team that felled it, so a hit shifts the balance at once rather than at the end of the turn.
 */
export function kubbsToFell(s: MatchState): Record<Team, number> {
  const left: Record<Team, number> = { 0: 0, 1: 0 };
  for (const [id, kubb] of Object.entries(s.kubbs)) {
    const half = s.down.includes(id) ? other(kubb.half) : kubb.half;
    left[other(half)] += 1;
  }
  return left;
}

/** The team with fewer kubbs left to fell, or null when they are level. */
export function leader(left: Record<Team, number>): Team | null {
  if (left[0] === left[1]) return null;
  return left[0] < left[1] ? 0 : 1;
}
