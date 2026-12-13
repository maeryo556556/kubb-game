import { CHARACTER_LIST, type Character } from './characters';
import { ratingTotal, type RatingKey } from './stats';

/** ランキングの項目。能力値6つと、ウエイトなしの単純合計。 */
export type RankingKey = RatingKey | 'total';

export interface RankedCharacter {
  character: Character;
  value: number;
  /** 同値は同順位（1, 2, 2, 4 の数え方）。 */
  rank: number;
}

/** 全キャラを値の高い順に並べる。同値の並びはキャラ一覧の順。 */
export function rankCharacters(key: RankingKey): RankedCharacter[] {
  const valueOf = (c: Character) => (key === 'total' ? ratingTotal(c.stats) : c.stats[key]);
  const sorted = [...CHARACTER_LIST].sort((a, b) => valueOf(b) - valueOf(a));
  let rank = 0;
  let previous: number | null = null;
  return sorted.map((character, index) => {
    const value = valueOf(character);
    if (value !== previous) rank = index + 1;
    previous = value;
    return { character, value, rank };
  });
}
