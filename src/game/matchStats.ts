// What each team did over the match, for the result card's look back at it. Counted as batons settle, kept
// only for the match (and in its snapshot, so an online match restored from the room still shows them), and
// never a score: the match is won by the king or the turn limit, as before. Issue #309 keeps numbers off the
// HUD while playing, where the icons are the count; after the match the numbers are the point, as a record.

import { Team } from './court';
import { Hit } from './rules';

/** One team's record over a match. Throws and hits count batons (カストピンナ) only, not inkast kubbs. */
export interface TeamStats {
  /** Kubbs this team's batons felled and the rules counted. A king felled is not a kubb. */
  kubbsFelled: number;
  /** Batons thrown and settled. */
  batonThrows: number;
  /** Batons that counted at least one kubb, or felled the king. */
  batonHits: number;
  /** The most kubbs one baton counted. */
  bestThrow: number;
}

export type MatchStats = Record<Team, TeamStats>;

const emptyTeam = (): TeamStats => ({ kubbsFelled: 0, batonThrows: 0, batonHits: 0, bestThrow: 0 });

export function emptyMatchStats(): MatchStats {
  return { 0: emptyTeam(), 1: emptyTeam() };
}

/**
 * `stats` with one settled baton by `team` added: it counted `counted` kubbs and achieved `hit`. A throw that
 * only stood baseline kubbs back up (`restand`) felled nothing that counts, so it is not a hit; felling the
 * king is, legal or foul, though it adds no kubb.
 */
export function recordBaton(stats: MatchStats, team: Team, counted: number, hit: Hit | null): MatchStats {
  const t = stats[team];
  const next: TeamStats = {
    kubbsFelled: t.kubbsFelled + counted,
    batonThrows: t.batonThrows + 1,
    batonHits: t.batonHits + (counted > 0 || hit?.kind === 'king' ? 1 : 0),
    bestThrow: Math.max(t.bestThrow, counted),
  };
  return team === 0 ? { 0: next, 1: stats[1] } : { 0: stats[0], 1: next };
}

/** Hits as a share of throws, 0 to 1; a team that never threw has no rate, read as 0. */
export function hitRate(t: TeamStats): number {
  return t.batonThrows === 0 ? 0 : t.batonHits / t.batonThrows;
}
