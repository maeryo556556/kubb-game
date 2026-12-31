// Who throws first, decided by a coin at the start of every match: 表 is one side, 裏 the other, and the
// toss is shown spinning to the side it lands on. The result is drawn first and the coin only depicts
// it, so the depiction can never disagree with who actually starts.

import type { Team } from './court';

export type CoinSide = 'heads' | 'tails';

/** The side a toss of `random` lands on: 表 below a half, 裏 from a half up. */
export function tossCoin(random: () => number = Math.random): CoinSide {
  return random() < 0.5 ? 'heads' : 'tails';
}

/** 表 is team 0 and 裏 team 1, in a match against the computer as in a room (where team 0 is the first seat). */
export const firstTeamOf = (side: CoinSide): Team => (side === 'heads' ? 0 : 1);

/** The side that puts `team` first: the depiction of a first team already decided elsewhere (a room's first seat). */
export const coinSideOf = (team: Team): CoinSide => (team === 0 ? 'heads' : 'tails');
