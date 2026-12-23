// What happened on a computer turn that was skipped (⏭, or the auto-skip setting): the player did
// not watch it, so its result is summed up in a few numbers instead of passing unseen. Worked out
// from the match as it stood before the skip and as it stands after, so it says what the skip did,
// whether it stopped at the player's penalty placement or handed the turn back.

import { MatchStats } from './matchStats';
import { MatchState, Team, standingIn } from './rules';

/** The match as the summary reads it, before or after a skipped turn. */
export interface SkipSnapshot {
  rules: MatchState;
  stats: MatchStats;
  /** The phase the match rests in; 'placing' after a skip means the player places a penalty kubb. */
  phase: string;
}

export interface CpuTurnSummary {
  /** Kubbs the computer's batons felled and the rules counted, over the skipped turn. */
  felled: number;
  /** The king decided it on the skipped turn: the computer felled it legally, or fouled on it. */
  king: 'win' | 'foul' | null;
  /** The match ended on the turn limit over the skipped turn. */
  limit: boolean;
  /** The skip stopped for the player to place the computer's penalty kubb. */
  penaltyPlacement: boolean;
  /** Kubbs still standing in the player's half after the skipped turn. */
  standing: number;
}

/** The summary of `cpu`'s skipped turn, from the match `before` the skip to the match `after` it. */
export function cpuTurnSummary(before: SkipSnapshot, after: SkipSnapshot, cpu: Team): CpuTurnSummary {
  const winner = after.rules.winner;
  const decided = winner !== null && before.rules.winner === null;
  const player: Team = cpu === 0 ? 1 : 0;
  return {
    felled: Math.max(0, after.stats[cpu].kubbsFelled - before.stats[cpu].kubbsFelled),
    king: decided && winner.by === 'king' ? 'win' : decided && winner.by === 'foul' ? 'foul' : null,
    limit: decided && winner.by === 'limit',
    penaltyPlacement: after.phase === 'placing',
    standing: standingIn(after.rules, player).length,
  };
}
