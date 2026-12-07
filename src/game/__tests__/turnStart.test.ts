// Issue #190: each turn's start is signalled once, with the computer's turns told apart from the player's.
import { expect, test } from '@jest/globals';

import { endTurn, newMatch, resolveBaton } from '../rules';
import { turnStart } from '../turnStart';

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
