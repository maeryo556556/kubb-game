// The hit classification shown by HitEffect. It lived in src/game/hit.ts until it was folded into
// rules.ts (PR #21); it is the `hit` that `resolveBaton` reports for each baton.
import { expect, test } from '@jest/globals';

import { BATONS_PER_TURN } from '../court';
import { MatchState, endTurn, landInkast, newMatch, resolveBaton } from '../rules';

/** Team 1 to throw, with b0 and b1 standing as field kubbs in team 0's half. */
function withFieldKubbs(): MatchState {
  let s = resolveBaton(newMatch(), ['b0', 'b1'], false).state;
  for (let i = 1; i < BATONS_PER_TURN; i++) s = resolveBaton(s, [], false).state;
  s = endTurn(s);
  while (s.inkast.length > 0) s = landInkast(s);
  return s;
}

test('a miss is no hit', () => {
  expect(resolveBaton(newMatch(), [], false).hit).toBeNull();
});

test('one kubb: single', () => {
  expect(resolveBaton(newMatch(), ['b0'], false).hit).toEqual({ kind: 'single' });
});

test.each([2, 3, 4])('%i kubbs at once: multi, not cleared while some stand', (n) => {
  const felled = ['b0', 'b1', 'b2', 'b3', 'b4'].slice(0, n);
  expect(resolveBaton(newMatch(), felled, false).hit).toEqual({ kind: 'multi', count: n, cleared: false });
});

test('every kubb in the half at once: multi and cleared', () => {
  const hit = resolveBaton(newMatch(), ['b0', 'b1', 'b2', 'b3', 'b4'], false).hit;
  expect(hit).toEqual({ kind: 'multi', count: 5, cleared: true });
});

test('the last kubbs standing felled together: cleared', () => {
  const s = resolveBaton(newMatch(), ['b0', 'b1', 'b2'], false).state;
  expect(resolveBaton(s, ['b3', 'b4'], false).hit).toEqual({ kind: 'multi', count: 2, cleared: true });
});

test('the last kubb alone is a single, not a clear', () => {
  const s = resolveBaton(newMatch(), ['b0', 'b1', 'b2', 'b3'], false).state;
  expect(resolveBaton(s, ['b4'], false).hit).toEqual({ kind: 'single' });
});

test('only base kubbs fell while a field kubb stands: restand', () => {
  expect(resolveBaton(withFieldKubbs(), ['a0', 'a1'], false).hit).toEqual({ kind: 'restand' });
});

test('only the thrower’s own kubbs fell: restand', () => {
  expect(resolveBaton(newMatch(), ['a2'], false).hit).toEqual({ kind: 'restand' });
});

test('a counted kubb outranks restood ones', () => {
  expect(resolveBaton(withFieldKubbs(), ['b0', 'a0'], false).hit).toEqual({ kind: 'single' });
  expect(resolveBaton(withFieldKubbs(), [['b0', 'b1', 'a0']], false).hit).toEqual({ kind: 'multi', count: 2, cleared: false });
});

test('the king outranks everything felled with it', () => {
  expect(resolveBaton(newMatch(), ['b0', 'b1'], true).hit).toEqual({ kind: 'king', legal: false });
  const cleared = resolveBaton(newMatch(), ['b0', 'b1', 'b2', 'b3', 'b4'], false).state;
  expect(resolveBaton(cleared, [], true).hit).toEqual({ kind: 'king', legal: true });
});
