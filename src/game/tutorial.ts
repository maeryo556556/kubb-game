// The guided practice behind 「ルールを学ぶ」: short lessons played on a practice field with the real
// physics and throwing, each set up on its own position and cleared by doing what it teaches.

import { BATONS_PER_TURN } from './court';
import type { Match, Position } from './Match';
import { MatchState, OPENING_BATONS, newMatch, other, standingIn } from './rules';

export interface Lesson {
  title: string;
  /** What the lesson teaches, in one short sentence (issue #125). */
  line: string;
  /** What to do to clear it. */
  goal: string;
  /** The field the lesson starts on, always with team 0 (the player) to move. */
  position: () => Position;
  /** Whether the goal is reached, judged on the match as it stands. */
  reached: (match: Match) => boolean;
}

/**
 * The opening field, as a full turn of BATONS_PER_TURN batons: the practice is not a match, so the short
 * opening turns of the 2-4-6 rule (issue #169) do not apply. Every lesson's position starts from it.
 */
function practiceField(): MatchState {
  return { ...newMatch(), turnNumber: OPENING_BATONS.length + 1, batonsLeft: BATONS_PER_TURN };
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

/** In the order they are played; each builds on the ones before. */
export const LESSONS: readonly Lesson[] = [
  {
    title: 'バトンを投げてみよう',
    line: '画面を上へ引っ張って離すと投げます。長さがパワー、左右の傾きが向きです。',
    goal: 'バトンを1本投げる',
    position: opening,
    reached: (m) => m.rules.batonsLeft < BATONS_PER_TURN,
  },
  {
    title: 'クッブを倒そう',
    line: `奥の線に並ぶ相手のクッブを狙います（1ターン${BATONS_PER_TURN}本。試合の最初だけ先手${OPENING_BATONS[0]}本・後手${OPENING_BATONS[1]}本）。投げる人のドラッグで立ち位置、右のボタンで射角を変えられます。`,
    goal: 'クッブを1本倒す',
    position: opening,
    reached: (m) => m.rules.down.length > 0,
  },
  {
    title: 'インカスト',
    line: '倒された自分のクッブは、センターラインの向こうへ投げ入れます。',
    goal: '倒された2本を相手陣地に投げ入れる',
    // Two of the player's kubbs were felled last turn: they wait to be thrown into the opponent half.
    position: () => {
      const felled = ['a0', 'a1'];
      return { rules: { ...withField(practiceField(), 1, felled), inkast: felled }, moved: {}, off: felled };
    },
    reached: (m) => m.rules.inkast.length === 0,
  },
  {
    title: 'フィールドクッブから倒す',
    line: '投げ入れたクッブ（フィールドクッブ）が残っている間は、奥のクッブを倒しても数えられません。',
    goal: 'フィールドクッブを倒す',
    // One kubb the player threw in stands in the opponent half; one of theirs, left standing in the
    // player's half, moves the throwing line up.
    position: () => {
      const rules = withField(withField(practiceField(), 1, ['a2']), 0, ['b4']);
      return { rules, moved: { a2: { x: 1.2, z: -1.6 }, b4: { x: -1.2, z: 2 } }, off: [] };
    },
    reached: (m) => fieldTargets(m).length === 0,
  },
  {
    title: 'キングを倒して勝つ',
    line: 'クッブを全部倒したらキングを狙えます。クッブが残っているうちに倒すと反則負けです。',
    goal: 'キングを倒す',
    // Every kubb in the opponent half is down already.
    position: () => {
      const cleared = ['b0', 'b1', 'b2', 'b3', 'b4'];
      return { rules: { ...practiceField(), down: cleared }, moved: {}, off: cleared };
    },
    reached: (m) => m.rules.winner?.team === 0 && m.rules.winner.by === 'king',
  },
];

/** Where a lesson stands: still being played, cleared, or failed and to be tried again. */
export type Progress = { kind: 'playing' } | { kind: 'cleared' } | { kind: 'failed'; reason: string };

/**
 * Judges `match`, set up from `lesson`, as it stands. A foul or an inkast kubb going out twice in a row
 * fails the lesson even if it reached the goal; otherwise reaching it clears the lesson, and running
 * out of batons without reaching it fails.
 */
export function progress(lesson: Lesson, match: Match): Progress {
  if (match.rules.winner?.by === 'foul') {
    return { kind: 'failed', reason: 'クッブが残っているのにキングを倒したので反則負けです' };
  }
  if (match.inkastPlacements > 0) {
    return { kind: 'failed', reason: '2回続けて場外になりました。センターラインの向こうを狙いましょう' };
  }
  if (lesson.reached(match)) return { kind: 'cleared' };
  if (match.phase === 'turnOver') return { kind: 'failed', reason: 'バトンを使い切りました' };
  return { kind: 'playing' };
}
