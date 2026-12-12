// Issue #233: the physics reports the moments of a baton throw worth feeling, and reporting them changes nothing.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';

import { Aim, INITIAL_AIM, KUBB_SIZE } from '../court';
import { aimAtKubb } from '../cpu';
import { Impact } from '../KubbWorld';
import { Match } from '../Match';
import { batonsForTurn, endTurn, newMatch, resolveBaton } from '../rules';
import { runToRest } from './headless';

/** Freezes cannon-es's clock so it never drops substeps: the same throw plays out the same on any machine. */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Throws `aimFor(match)` in a fresh match to rest; returns the impacts reported and how the pieces ended up. */
function play(aimFor: (match: Match) => Aim, listen: boolean) {
  const match = new Match();
  const impacts: Impact[] = [];
  const stop = listen ? match.world.onImpact((e) => impacts.push(e)) : () => {};
  match.throw(aimFor(match));
  runToRest(match);
  stop();
  const pieces = match.world.pieces.map(({ body: { position: p, quaternion: q } }) => [p.x, p.y, p.z, q.x, q.y, q.z, q.w]);
  return { match, impacts, pieces, falls: match.world.fallOrder() };
}

const atB2 = (m: Match) => aimAtKubb(m, 'b2');

test('a baton striking a kubb reports where it struck, once per piece, then the kubbs it felled', () => {
  const { match, impacts, falls } = play(atB2, true);
  const strikes = impacts.filter((e) => e.kind === 'strike');
  expect(strikes.length).toBeGreaterThan(0);
  const first = strikes[0];
  if (first.kind !== 'strike') throw new Error('unreachable');
  expect(first.piece).toBe('kubb');
  expect(first.struck).toBe(1);
  expect(first.strength).toBeGreaterThan(0);
  expect(first.strength).toBeLessThanOrEqual(1);
  // The point struck is on the kubb: within its half-height of b2's centre, as it stood.
  const b2 = new Match().world.piece('b2').body.position;
  expect(Math.hypot(first.at.x - b2.x, first.at.y - b2.y, first.at.z - b2.z)).toBeLessThan(KUBB_SIZE.h / 2 + 0.02);
  expect(strikes.map((e) => (e.kind === 'strike' ? e.struck : 0))).toEqual(strikes.map((_, i) => i + 1));

  const downs = impacts.filter((e) => e.kind === 'down');
  const felled = falls.flat().length;
  expect(felled).toBeGreaterThan(0);
  expect(downs.at(-1)).toEqual({ kind: 'down', kubbs: felled, kingFell: match.world.kingKnocked() });
  const counts = downs.map((e) => (e.kind === 'down' ? e.kubbs : 0));
  expect(counts).toEqual([...counts].sort((a, b) => a - b));
});

test('listening for impacts leaves the throw exactly as it plays without', () => {
  const heard = play(atB2, true);
  const unheard = play(atB2, false);
  expect(heard.pieces).toEqual(unheard.pieces);
  expect(heard.falls).toEqual(unheard.falls);
  expect(heard.match.hit).toEqual(unheard.match.hit);
});

test('a baton striking the king reports the king, and its fall', () => {
  const { impacts } = play((m) => aimAtKubb(m, 'king'), true);
  expect(impacts.find((e) => e.kind === 'strike')).toMatchObject({ piece: 'king', struck: 1 });
  expect(impacts.some((e) => e.kind === 'down' && e.kingFell)).toBe(true);
});

test('a kubb thrown in reports nothing: it passes through the pieces', () => {
  let s = resolveBaton(newMatch(), ['b0'], false).state;
  for (let i = 1; i < batonsForTurn(1); i++) s = resolveBaton(s, [], false).state;
  const match = new Match();
  match.load({ rules: endTurn(s), moved: {}, off: ['b0'] });
  expect(match.throwing).toBe('inkast');
  const impacts: Impact[] = [];
  match.world.onImpact((e) => impacts.push(e));
  match.throw({ ...INITIAL_AIM, power: 0.8 });
  runToRest(match);
  expect(impacts).toEqual([]);
});
