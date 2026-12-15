// Issue #190: each turn's start is signalled once, with the computer's turns told apart from the player's.
import { describe, expect, test } from '@jest/globals';

import { endTurn, kingShot, newMatch, resolveBaton } from '../rules';
import { LESSONS } from '../tutorial';
import { kingCue, turnStart } from '../turnStart';

test('against the computer the player hears their own chime and the computer its own', () => {
  const first = newMatch();
  expect(turnStart(first, 1, 1)).toMatchObject({ team: 0, turnNumber: 1, cue: 'turn' });
  expect(turnStart(endTurn(first), 1, 1)).toMatchObject({ team: 1, turnNumber: 2, cue: 'cpuTurn' });
});

test('between two people every turn is a person starting theirs', () => {
  const first = newMatch();
  expect(turnStart(first, 1, null)?.cue).toBe('turn');
  expect(turnStart(endTurn(first), 1, null)?.cue).toBe('turn');
});

test('a new turn is a new signal; batons thrown within a turn are not', () => {
  const first = newMatch();
  const thrown = resolveBaton(first, ['b0'], false).state;
  expect(turnStart(thrown, 1, 1)?.key).toBe(turnStart(first, 1, 1)?.key);
  expect(turnStart(endTurn(thrown), 1, 1)?.key).not.toBe(turnStart(first, 1, 1)?.key);
});

test('the first turn of the next match is signalled again', () => {
  expect(turnStart(newMatch(), 2, 1)?.key).not.toBe(turnStart(newMatch(), 1, 1)?.key);
});

test('no turn starts once the match is won', () => {
  expect(turnStart({ ...newMatch(), winner: { team: 0, by: 'king' } }, 1, 1)).toBeNull();
});

describe('キングの演出 (issue #312)', () => {
  const lastLesson = LESSONS[LESSONS.length - 1];

  test('チュートリアル最終レッスンは開始時から全クッブが倒れているが、キングの演出は出さない', () => {
    const { rules } = lastLesson.position();
    expect(kingShot(rules)).toBe(true);
    expect(kingCue(rules, true)).toBe(false);
  });

  test('試合では、全クッブを倒してキングだけが残ればキングの演出を出す（従来どおり）', () => {
    const { rules } = lastLesson.position();
    expect(kingCue(rules, false)).toBe(true);
  });

  test('クッブが残る試合では出さない', () => {
    expect(kingCue(newMatch(), false)).toBe(false);
  });

  test('どのレッスンも、開始時にキングの演出は出ない', () => {
    for (const l of LESSONS) expect(kingCue(l.position().rules, true)).toBe(false);
  });
});

