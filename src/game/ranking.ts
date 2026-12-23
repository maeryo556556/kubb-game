// The character list by parameter: every character sorted by one parameter, highest first, with the
// value itself. There is no rank any more — the list is for comparing values. Ties keep the
// roster's order, so the list only moves where
// the parameter says it should.

import { CHARACTER_LIST, type Character } from './characters';
import { RATING_KEYS, ratingTotal, type RatingKey } from './stats';

/** 一覧の項目。能力値6つと、ウエイトなしの単純合計。 */
export type ParameterKey = RatingKey | 'total';

/** Every parameter the list can sort by, in tab order: the six ratings, then the total. */
export const PARAMETER_KEYS: readonly ParameterKey[] = [...RATING_KEYS, 'total'];

export interface SortedCharacter {
  character: Character;
  value: number;
}

/** 全キャラを `key` の値の高い順に並べる。同値はキャラ一覧の順。 */
export function sortByParameter(key: ParameterKey): SortedCharacter[] {
  const valueOf = (c: Character) => (key === 'total' ? ratingTotal(c.stats) : c.stats[key]);
  return [...CHARACTER_LIST]
    .sort((a, b) => valueOf(b) - valueOf(a))
    .map((character) => ({ character, value: valueOf(character) }));
}
