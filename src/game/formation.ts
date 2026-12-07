// Putting a team together (issue #94): tapping adds or drops a member, and the slots can then be dragged
// into another throwing order. The squad's order is the order its members throw in.

import { CHARACTERS, CharacterId, SQUAD_SIZE, Squad } from './characters';
import { GROUNDS } from './stages';
import { RANGE_NAME, RATING_NAME, RatingKey, Stats, inkastSpecialist } from './stats';

/** `squad` with `id` dropped if it is in it, else added at the end while there is room. */
export function toggleMember(squad: Squad, id: CharacterId): CharacterId[] {
  if (squad.includes(id)) return squad.filter((s) => s !== id);
  return squad.length < SQUAD_SIZE ? [...squad, id] : [...squad];
}

/** `squad` with the member at `from` taken out and put back in at `to`; the others close up around it. */
export function moveMember(squad: Squad, from: number, to: number): CharacterId[] {
  const out = [...squad];
  if (from < 0 || from >= out.length) return out;
  const [member] = out.splice(from, 1);
  out.splice(Math.min(Math.max(to, 0), out.length), 0, member);
  return out;
}

/**
 * The slot a member dragged from slot `from` lands in after moving `dy` pixels down (negative is up),
 * with slots `pitch` pixels apart. It goes no further than the first and last of the `filled` slots.
 */
export function dropSlot(from: number, dy: number, pitch: number, filled: number): number {
  return Math.min(Math.max(from + Math.round(dy / pitch), 0), filled - 1);
}

/**
 * How many slots the member in slot `i` moves (down positive) while the one in `from` is held over `to`:
 * the members between the two step aside to make room for it.
 */
export function slotShift(i: number, from: number, to: number): number {
  if (i === from) return 0;
  if (from < to && i > from && i <= to) return -1;
  if (to < from && i >= to && i < from) return 1;
  return 0;
}

export interface RatingLine {
  key: RatingKey;
  name: string;
  value: number;
}

/** The order a character's ratings are shown in, everywhere they are shown (issue #153). */
const SHOWN_ORDER: readonly RatingKey[] = ['accuracy', 'power', 'spin', 'stability', 'inkast', 'luck'];

/** A character's six ratings, named, in the order they are shown. */
export function ratingLines(stats: Stats): RatingLine[] {
  return SHOWN_ORDER.map((key) => ({ key, name: RATING_NAME[key], value: stats[key] }));
}

/** What a character's ratings panel says under the bars: their range and their favorite ground. */
export function statTags(stats: Stats): string[] {
  return [RANGE_NAME[stats.range], `得意：${stats.favorite ? GROUNDS[stats.favorite].name : 'なし'}`];
}

export interface LineupMember {
  /** Place in the throwing order, from 1. */
  order: number;
  id: CharacterId;
  /** Whether this member throws every kubb in (issue #95). */
  inkaster: boolean;
}

/** A team as the pre-match lineup shows it (issue #96): its members in throwing order, its inkaster marked. */
export function lineup(squad: Squad): LineupMember[] {
  const inkaster = inkastSpecialist(squad.map((id) => CHARACTERS[id].stats));
  return squad.map((id, i) => ({ order: i + 1, id, inkaster: i === inkaster }));
}
