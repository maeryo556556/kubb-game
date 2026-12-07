import { MatchState, Team } from './rules';

/** The chime for a turn starting: the player's (or, between two people, whoever holds the device) or the computer's. */
export type TurnCue = 'turn' | 'cpuTurn';

/** A turn that has just started, signalled once with a banner and a chime (issue #190). */
export interface TurnStart {
  /** Different for every turn of every match, so the same turn is never signalled twice. */
  key: string;
  team: Team;
  turnNumber: number;
  cue: TurnCue;
}

/**
 * The turn under way in match number `matchNo` of `rules`, to signal as it starts. `cpu` is the computer's team,
 * or null between two people, where every turn is a person's own. Null once the match is won: no turn starts.
 */
export function turnStart(rules: MatchState, matchNo: number, cpu: Team | null): TurnStart | null {
  if (rules.winner) return null;
  return {
    key: `${matchNo}:${rules.turnNumber}`,
    team: rules.turn,
    turnNumber: rules.turnNumber,
    cue: rules.turn === cpu ? 'cpuTurn' : 'turn',
  };
}
