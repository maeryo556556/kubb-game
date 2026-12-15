// The one favorite team (issue #328): a squad, in its throwing order, kept on the device to pick again in one tap.

import { Squad } from './characters';
import { readFavoriteFile, writeFavoriteFile } from './favoriteFile';
import { parseSquad } from '../online/teamSelect';

/** The favorite team as saved, or null if there is none or what is kept is not a squad (a character since renamed). */
export function readFavorite(): Squad | null {
  const text = readFavoriteFile();
  if (text === null) return null;
  try {
    return parseSquad(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Keeps `squad` as the favorite team, in place of any before it. */
export function saveFavorite(squad: Squad): void {
  writeFavoriteFile(JSON.stringify(squad));
}

/** The same members in the same throwing order. */
export const sameSquad = (a: Squad | null, b: Squad | null): boolean =>
  a !== null && b !== null && a.length === b.length && a.every((id, i) => b[i] === id);

/**
 * What the favorite buttons offer for the squad being picked: saving it once it is full (`saved` when it already is the
 * favorite), and calling the favorite back, only when there is one and it is not already what is picked.
 */
export function favoriteActions(squad: Squad, full: boolean, favorite: Squad | null) {
  const saved = sameSquad(squad, favorite);
  return { canSave: full && !saved, saved, canRecall: favorite !== null && !saved, hasFavorite: favorite !== null };
}
