// Issue #80: a baseline kubb felled by the same baton just after the last field kubb stays down. The
// order comes from the physics: KubbWorld notes the step each kubb goes down on.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { INITIAL_AIM, PIECES } from '../court';
import { aimAtKubb } from '../cpu';
import { Match } from '../Match';
import { countIn, newMatch } from '../rules';
import { runToRest } from './headless';

/** Freezes cannon-es's clock so it never drops substeps: the same throw plays out the same on any machine. */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const tip = (m: Match, id: string) =>
  m.world.piece(id).body.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);

const B3 = PIECES.find((p) => p.id === 'b3')!;

/** Team 0 to throw, with a0 thrown in as the only field kubb in team 1's half, at `z` in line with b3. */
function lastFieldKubbAt(z: number): Match {
  const s = newMatch();
  const m = new Match();
  m.load({
    rules: { ...s, kubbs: { ...s.kubbs, a0: { half: 1, role: 'field' } } },
    moved: { a0: { x: B3.x, z } },
    off: [],
  });
  return m;
}

/** Throws a baton straight at `id` and runs the physics until everything comes to rest. */
function throwAt(m: Match, id: string): void {
  const aim = aimAtKubb(m, id);
  m.world.standAt(aim.x);
  m.throw(aim);
  runToRest(m);
}

describe('KubbWorld.fallOrder', () => {
  test('lists the kubbs that go down during a baton throw, one group per physics step', () => {
    const m = new Match();
    m.throw(INITIAL_AIM);
    tip(m, 'b1');
    m.world.step(1 / 450);
    tip(m, 'b3');
    tip(m, 'b4');
    m.world.step(1 / 450);
    expect(m.world.fallOrder()).toEqual([['b1'], ['b3', 'b4']]);
  });

  test('starts afresh with each baton and leaves out kubbs already down', () => {
    const m = new Match();
    tip(m, 'b0');
    m.throw(INITIAL_AIM);
    tip(m, 'b2');
    m.world.step(1 / 450);
    expect(m.world.fallOrder()).toEqual([['b2']]);
  });
});

describe('the last field kubb and a base kubb felled by one baton (real physics)', () => {
  test('field kubb first: it falls back into the base kubb behind it, which stays down and counts', () => {
    const m = lastFieldKubbAt(B3.z + 0.15);
    throwAt(m, 'a0');
    expect(m.world.fallOrder()).toEqual([['a0'], ['b3']]);
    expect(m.rules.down).toEqual(['a0', 'b3']);
    expect(m.world.knockedKubbs()).toEqual(expect.arrayContaining(['a0', 'b3']));
    expect(m.hit).toEqual({ kind: 'multi', count: 2, cleared: false });
    expect(m.notice).toBe('最後のフィールドクッブを先に倒したので、ベースクッブも有効');
    // No field kubb stands in team 1's half any more, so later batons count base kubbs as usual.
    expect(countIn(m.rules, 1)).toEqual({ base: 4, field: 0 });
  });

  test('base kubb first: it falls back into the field kubb behind it, and is stood back up', () => {
    const m = lastFieldKubbAt(B3.z - 0.2);
    throwAt(m, 'b3');
    expect(m.world.fallOrder()).toEqual([['b3'], ['a0']]);
    expect(m.rules.down).toEqual(['a0']);
    expect(m.world.knockedKubbs()).toEqual(['a0']);
    expect(m.world.positionOf('b3')).toEqual({ x: B3.x, z: B3.z });
    expect(m.hit).toEqual({ kind: 'single' });
    expect(m.notice).toBe('フィールドクッブが残っているので、倒れたベースクッブは立て直し');
    expect(countIn(m.rules, 1)).toEqual({ base: 5, field: 0 });
  });

  test('field kubb first: both are thrown in next turn, b3 as a field kubb of team 0’s half', () => {
    const m = lastFieldKubbAt(B3.z + 0.15);
    throwAt(m, 'a0');
    while (m.phase === 'settled') {
      m.nextThrow();
      m.throw({ ...INITIAL_AIM, power: 0 });
      m.settle();
    }
    m.nextTurn();
    expect(m.rules.inkast).toEqual(['a0', 'b3']);
    expect(m.rules.kubbs.b3).toEqual({ half: 0, role: 'field' });
  });
});
