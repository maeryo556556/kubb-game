// Putting a team together (issues #94, #159, #163): tapping a card adds or drops a member, and the slots can be
// dragged sideways into another throwing order. The squad's order is the order its
// members throw in, and a new member takes the first empty slot.

import { CHARACTERS, CharacterId, SQUAD_SIZE, Squad } from './characters';
import { Team } from './court';
import { GROUNDS, GroundId } from './stages';
import { RANGE_NAME, RATING_NAME, Range, RatingKey, Stats, inkastSpecialist } from './stats';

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
 * The slot a member dragged from slot `from` lands in after moving `d` pixels along the row of slots (towards
 * later slots positive), with slots `pitch` pixels apart. It goes no further than the first and last of the
 * `filled` slots.
 */
export function dropSlot(from: number, d: number, pitch: number, filled: number): number {
  return Math.min(Math.max(from + Math.round(d / pitch), 0), filled - 1);
}

/**
 * How many slots the member in slot `i` moves (towards later slots positive) while the one in `from` is held over `to`:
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

/** A label under the bars, and what it names, which picks its color (issue #163). */
export type StatTag = { label: string } & (
  | { kind: 'range'; range: Range }
  | { kind: 'ground'; ground: GroundId | null }
);

/** What a character's ratings panel says under the bars: their range and their favorite ground. */
export function statTags(stats: Stats): StatTag[] {
  return [
    { kind: 'range', range: stats.range, label: RANGE_NAME[stats.range] },
    {
      kind: 'ground',
      ground: stats.favorite,
      label: `得意：${stats.favorite ? GROUNDS[stats.favorite].name : 'なし'}`,
    },
  ];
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

/**
 * The SQUAD_SIZE throwing-order slots the select shows (issue #159): the members picked so far in order, the one
 * best at throwing kubbs in among them marked, then null for each slot still empty.
 */
export function orderSlots(squad: Squad): (LineupMember | null)[] {
  const members = squad.length > 0 ? lineup(squad) : [];
  return Array.from({ length: SQUAD_SIZE }, (_, i) => members[i] ?? null);
}

/** One member of one team in a match: the team, and their place in its throwing order from 0. */
export interface MemberRef {
  team: Team;
  member: number;
}

/**
 * The ratings card a match shows over the court (issue #225): closed; open on whoever is throwing, following them from
 * throw to throw; or open on a member picked from either team's row on it.
 */
export type RatingsCard = 'closed' | 'thrower' | MemberRef;

/** Whose ratings `card` shows while `thrower` throws, or null while it is closed. */
export function cardMember(card: RatingsCard, thrower: MemberRef): MemberRef | null {
  if (card === 'closed') return null;
  return card === 'thrower' ? thrower : card;
}

/**
 * The card after the thrower's own icon in the HUD is tapped: it opens on them, or closes if it is already showing
 * them, so the one icon opens and closes it.
 */
export function toggleThrowerCard(card: RatingsCard, thrower: MemberRef): RatingsCard {
  const shown = cardMember(card, thrower);
  return shown && sameMember(shown, thrower) ? 'closed' : 'thrower';
}

/** Whether `a` and `b` are the same member of the same team. */
export function sameMember(a: MemberRef, b: MemberRef): boolean {
  return a.team === b.team && a.member === b.member;
}
