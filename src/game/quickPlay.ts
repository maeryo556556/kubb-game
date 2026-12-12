// ランダム対戦 (issue #236): a match against the computer with nothing to set up first.
import { Squad, fillSquad } from './characters';
import { Team } from './court';

/** Both teams picked by おまかせ, the computer's kept apart from yours as far as the roster allows. */
export function quickPlaySquads(random: () => number = Math.random): Record<Team, Squad> {
  const you = fillSquad([], [], random);
  return { 0: you, 1: fillSquad([], you, random) };
}
