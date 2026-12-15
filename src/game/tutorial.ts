// The guided practice behind 「ルールを学ぶ」: short lessons played on a practice field with the real
// physics and throwing, each set up on its own position and cleared by doing what it teaches.

import { BATONS_PER_TURN, COURT, ThrowSpread } from './court';
import type { KubbWorld } from './KubbWorld';
import { Match, Position } from './Match';
import type { Spot } from './rules';
import { MatchState, OPENING_BATONS, newMatch, other, standingIn } from './rules';

/**
 * What a name points at (issue #314): a piece by its id, whatever is in the thrower's hand (`'held'`: the baton, or
 * the kubb to throw in), or a spot on the ground.
 */
export type Anchor = string | Spot;

/** A name said by a bubble over the thing it names, not by a sentence (issue #314). */
export interface Callout {
  name: string;
  at: Anchor;
}

/**
 * The move a lesson is played with, shown by a hand doing it until the first throw (issue #314): `pull` drags up to
 * throw, `slide` drags the thrower along the line.
 */
export type Gesture = 'pull' | 'slide';

/** How far above a piece's centre its bubble points, m: just over the top of a kubb, at the king's crown. */
const ABOVE = 0.12;

export type Point = { x: number; y: number; z: number };

/**
 * The point in the world `at` names, or null when there is nothing there to point at: a piece out of play waits under
 * the grass.
 */
export function anchorPoint(world: Pick<KubbWorld, 'pieces' | 'projectile'>, at: Anchor): Point | null {
  if (typeof at !== 'string') return { x: at.x, y: 0, z: at.z };
  const body = at === 'held' ? world.projectile : world.pieces.find((p) => p.spec.id === at)?.body;
  if (!body || body.position.y < 0) return null;
  const { x, y, z } = body.position;
  return { x, y: y + ABOVE, z };
}

export interface Lesson {
  /** The lesson's name: said only as the one before it is cleared, 「次は「…」」. */
  title: string;
  /** What to do to clear it, in a few words: all the panel says (issue #314). */
  goal: string;
  /** The things the lesson names, each by a bubble pointing at it. */
  names: readonly Callout[];
  /** The move the lesson is played with, shown by a hand; none for a move already learnt. */
  gesture?: Gesture;
  /** The field the lesson starts on, always with team 0 (the player) to move. */
  position: () => Position;
  /** Whether the goal is reached, judged on the match as it stands. */
  reached: (match: Match) => boolean;
  /**
   * The share of the thrower's usual spread a baton strays by here (issue #241): the first lessons are made easy
   * to hit, so felling a kubb comes at once. Practice only; a match throws with the full spread.
   */
  spread: number;
  /** Whether the dotted lines down the opponent's baseline columns are drawn: not when its kubbs stand elsewhere. */
  columns: boolean; /** No court lines at all: the opening lesson is played on an open plaza. */ courtless?: boolean;
}

/**
 * The opening field, as a full turn of BATONS_PER_TURN batons: the practice is not a match, so the short
 * opening turns of the 2-4-6 rule (issue #169) do not apply. Every lesson's position starts from it.
 */
function practiceField(): MatchState {
  return { ...newMatch(null), turnNumber: OPENING_BATONS.length + 1, batonsLeft: BATONS_PER_TURN };
}

const opening = (): Position => ({ rules: practiceField(), moved: {}, off: [] });

/** `rules` with the kubbs in `field` made field kubbs standing in `half`. */
function withField(rules: MatchState, half: 0 | 1, field: readonly string[]): MatchState {
  const kubbs = { ...rules.kubbs };
  for (const id of field) kubbs[id] = { half, role: 'field' };
  return { ...rules, kubbs };
}

/** Field kubbs still standing in the half the player throws at. */
const fieldTargets = (match: Match) =>
  standingIn(match.rules, other(match.rules.turn)).filter((id) => match.rules.kubbs[id].role === 'field');

/** Where the first lesson's targets stand: a tight row just past the centre line, clear of the king (issue #241). */
export const NEAR_ROW: Readonly<Record<string, Spot>> = Object.fromEntries(
  ['b0', 'b1', 'b2', 'b3', 'b4'].map((id, i) => [id, { x: 0.6 + 0.2 * i, z: -0.6 }]),
);

/** In the order they are played; each builds on the ones before. */
export const LESSONS: readonly Lesson[] = [
  {
    // The first throw already fells something (issue #241): the targets stand close and in a tight row.
    title: 'Kubbってどんなゲーム？',
    goal: 'クッブを倒す',
    names: [
      { name: 'クッブ', at: 'b2' },
      { name: 'カストピンナ', at: 'held' },
    ],
    gesture: 'pull',
    position: () => ({ rules: practiceField(), moved: { b2: { x: 0, z: -0.6 } }, off: ['a0', 'a1', 'a2', 'a3', 'a4', 'b0', 'b1', 'b3', 'b4', 'king'] }),
    reached: (m) => m.rules.down.length > 0,
    spread: 0.3,
    columns: false, courtless: true,
  },
  {
    title: '奥の列を狙おう',
    goal: 'クッブを倒す',
    names: [],
    gesture: 'slide',
    position: opening,
    reached: (m) => m.rules.down.length > 0,
    spread: 0.5,
    columns: true,
  },
  {
    title: 'インカスト',
    goal: '相手陣へ投げ入れる',
    names: [{ name: '相手陣', at: { x: 0, z: -COURT.length / 4 } }],
    // Two of the player's kubbs were felled last turn: they wait to be thrown into the opponent half.
    position: () => {
      const felled = ['a0', 'a1'];
      return { rules: { ...withField(practiceField(), 1, felled), inkast: felled }, moved: {}, off: felled };
    },
    reached: (m) => m.rules.inkast.length === 0,
    spread: 0.75,
    columns: true,
  },
  {
    title: 'フィールドクッブから倒す',
    goal: 'フィールドクッブを倒す',
    names: [
      { name: 'フィールドクッブ', at: 'a2' },
      { name: 'ベースクッブ', at: 'b2' },
    ],
    // One kubb the player threw in stands in the opponent half; one of theirs, left standing in the
    // player's half, moves the throwing line up.
    position: () => {
      const rules = withField(withField(practiceField(), 1, ['a2']), 0, ['b4']);
      return { rules, moved: { a2: { x: 1.2, z: -1.6 }, b4: { x: -1.2, z: 2 } }, off: [] };
    },
    reached: (m) => fieldTargets(m).length === 0,
    spread: 0.75,
    columns: true,
  },
  {
    title: 'キングを倒して勝つ',
    goal: 'キングを倒す',
    names: [{ name: 'キング', at: 'king' }],
    // Every kubb in the opponent half is down already.
    position: () => {
      const cleared = ['b0', 'b1', 'b2', 'b3', 'b4'];
      return { rules: { ...practiceField(), down: cleared }, moved: {}, off: cleared };
    },
    reached: (m) => m.rules.winner?.team === 0 && m.rules.winner.by === 'king',
    spread: 0.75,
    columns: true,
  },
];

/**
 * The practice's own match, on the practice's rules: its batons never run out (issue #298) and an inkast kubb thrown
 * out is thrown again (issue #313), so a lesson is played on until it is done.
 */
export function practiceMatch(): Match {
  const match = new Match();
  match.practiceRules = true;
  return match;
}

/**
 * Where a lesson stands: still being played, cleared, or failed. A failed lesson is not held on a card: it starts
 * over by itself after RETRY_MS, with `note` said in a word meanwhile (issue #241).
 */
export type Progress = { kind: 'playing' } | { kind: 'cleared' } | { kind: 'failed'; note: string };

/** How long a failed lesson shows its note before it starts over, ms. */
export const RETRY_MS = 1200;
/** How long a cleared lesson is celebrated before the next one starts by itself, ms; a tap goes on at once. */
export const NEXT_MS = 2400;

/**
 * Judges `match`, set up from `lesson`, as it stands. A foul fails the lesson even if it reached the goal; otherwise
 * reaching it clears the lesson. Running out of batons or throwing an inkast kubb out never fails one: the practice's
 * rules let play go on (`practiceMatch`).
 */
export function progress(lesson: Lesson, match: Match): Progress {
  if (match.rules.winner?.by === 'foul') return { kind: 'failed', note: '反則！キングはクッブのあとで' };
  if (lesson.reached(match)) return { kind: 'cleared' };
  return { kind: 'playing' };
}

/** `spread` as the lesson throws with it: each part scaled by the lesson's share. */
export function lessonSpread(lesson: Lesson, spread: ThrowSpread): ThrowSpread {
  const k = lesson.spread;
  return { ...spread, yaw: spread.yaw * k, power: spread.power * k, pitch: spread.pitch * k };
}
