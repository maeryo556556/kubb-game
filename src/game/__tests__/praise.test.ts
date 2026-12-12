import { describe, expect, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { INITIAL_AIM } from '../court';
import { Match } from '../Match';
import { KING_NEAR_MISS, inkastPraise, kingDodged } from '../praise';

/** Lays a piece on its side, so the world reports it as knocked down. */
function tip(match: Match, id: string): void {
  match.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
}

/** Moves a kubb, upright, to `x`, `z` in the frame of the team to throw. */
function moveTo(match: Match, id: string, x: number, z: number): void {
  match.world.piece(id).body.position.set(x, 0.075, z);
}

/** Throws, lets `effect` set the field up as the throw left it, and settles without stepping the physics. */
function throwWith(match: Match, effect: () => void = () => {}): void {
  match.throw(INITIAL_AIM);
  effect();
  match.settle();
}

/** Throws the rest of the turn's batons without felling anything. */
function missOut(match: Match): void {
  while (match.phase === 'aiming' || match.phase === 'settled') {
    if (match.phase === 'settled') match.nextThrow();
    throwWith(match);
  }
}

/** Team 0 fells b0 and b3, then hands over: team 1 has them to throw in. */
function toInkast(): Match {
  const m = new Match();
  throwWith(m, () => {
    tip(m, 'b0');
    tip(m, 'b3');
  });
  m.nextThrow();
  missOut(m);
  m.nextTurn();
  return m;
}

/** Stops the baton in flight `d` m beside the king, low, and lets the physics see it there for a step. */
function passKing(m: Match, d: number): void {
  const { baton } = m.world;
  const king = m.king;
  baton.position.set(king.x + d, 0.1, king.z);
  baton.velocity.set(0, 0, 0);
  baton.angularVelocity.set(0, 0, 0);
  m.world.step(1 / 60);
}

describe('praise for small feats (issue #235)', () => {
  test('a near miss counts only while the king may not be felled and stays up', () => {
    expect(kingDodged(true, false, KING_NEAR_MISS)).toBe(true);
    expect(kingDodged(true, false, KING_NEAR_MISS + 0.01)).toBe(false);
    expect(kingDodged(false, false, 0.1)).toBe(false);
    expect(kingDodged(true, true, 0.1)).toBe(false);
  });

  test('inkast: a rescue on the second try; a clean inkast once the last kubb is in', () => {
    expect(inkastPraise(2, false, true, 3)).toEqual({ kind: 'inkastSaved' });
    expect(inkastPraise(1, false, false, 3)).toBeNull();
    expect(inkastPraise(1, true, false, 3)).toEqual({ kind: 'inkastIn', count: 3 });
    expect(inkastPraise(1, true, true, 3)).toBeNull();
  });

  test('every kubb in at the first try: praised once, as the last lands', () => {
    const m = toInkast();
    throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
    expect(m.praise).toBeNull();
    throwWith(m, () => moveTo(m, 'b3', -1, -2));
    expect(m.praise).toEqual({ kind: 'inkastIn', count: 2 });
    const shown = m.praiseNo;
    // Gone as the next throw leaves the hand.
    m.throw(INITIAL_AIM);
    expect(m.praise).toBeNull();
    expect(m.praiseNo).toBe(shown);
  });

  test('a kubb out once and then in is a rescue, and the turn\'s inkast is no longer clean', () => {
    const m = toInkast();
    throwWith(m);
    expect(m.praise).toBeNull();
    throwWith(m, () => moveTo(m, 'b0', 1, -1.5));
    expect(m.praise).toEqual({ kind: 'inkastSaved' });
    throwWith(m, () => moveTo(m, 'b3', -1, -2));
    expect(m.praise).toBeNull();
  });

  test('a baton that passes close by the king while kubbs stand is praised', () => {
    const m = new Match();
    throwWith(m, () => passKing(m, 0.25));
    expect(m.world.kingKnocked()).toBe(false);
    expect(m.praise).toEqual({ kind: 'kingDodge' });
  });

  test('a baton that keeps well clear of the king is not', () => {
    const m = new Match();
    throwWith(m, () => passKing(m, 0.6));
    expect(m.praise).toBeNull();
  });

  test('no dodge to praise once the king is the target', () => {
    const m = new Match();
    throwWith(m, () => ['b0', 'b1', 'b2', 'b3', 'b4'].forEach((id) => tip(m, id)));
    m.nextThrow();
    throwWith(m, () => passKing(m, 0.25));
    expect(m.praise).toBeNull();
  });
});
