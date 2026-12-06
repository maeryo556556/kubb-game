import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as CANNON from 'cannon-es';

import { Aim, HOLD, KUBB_SIZE } from '../court';
import { Match } from '../Match';
import { Spot, inTargetHalf } from '../rules';
import { GROUNDS, GroundId } from '../stages';

const DT = 1 / 60;
const DEG = Math.PI / 180;
const UP = new CANNON.Vec3(0, 1, 0);

/**
 * Freezes cannon-es's clock. `World.step` stops catching up on substeps once one takes longer than a substep by
 * `performance.now()`, which moves the frames this file samples landings and rests at, so on a busy CI runner the same
 * throw could land and roll differently (issue #119). Frozen, it plays out the same on any machine.
 */
beforeEach(() => {
  jest.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Team 0 fells b0 with its first baton and misses with the rest: team 1 has b0 to throw in. */
function inkastMatch(ground: GroundId = 'grass'): Match {
  const m = new Match();
  m.world.setGround(GROUNDS[ground]);
  const miss = { x: 0, yaw: 0, pitch: 0, power: 0 };
  m.throw(miss);
  m.world.piece('b0').body.quaternion.set(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  m.settle();
  while (m.phase === 'settled') {
    m.nextThrow();
    m.throw(miss);
    m.settle();
  }
  m.nextTurn();
  expect(m.rules.inkast).toEqual(['b0']);
  return m;
}

/** The lowest corner of a kubb above the grass. */
function lowestCorner(body: CANNON.Body): number {
  let low = Infinity;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new CANNON.Vec3((sx * KUBB_SIZE.w) / 2, (sy * KUBB_SIZE.h) / 2, (sz * KUBB_SIZE.d) / 2);
        low = Math.min(low, body.pointToWorldFrame(corner).y);
      }
    }
  }
  return low;
}

interface Flight {
  /** Where the kubb first touched the grass. */
  landing: Spot;
  /** Where it lay when the throw came to rest, before the rules judged it. */
  rest: Spot;
  /** Whether it turned past lying flat before it first touched the grass. */
  tumbledInAir: boolean;
  /** How far it went after first touching the grass. */
  rolled: number;
}

/** Throws b0 in with `aim`, stepping the physics as the UI does, and settles the throw once it comes to rest. */
function throwIn(m: Match, aim: Aim): Flight {
  const body = m.world.piece('b0').body;
  m.world.standAt(aim.x);
  m.throw(aim);
  let landing: Spot | null = null;
  let tumbledInAir = false;
  let rolled = 0;
  let last: Spot | null = null;
  for (let i = 0; i < 450 * 10; i++) {
    const done = m.world.step(DT);
    const at = { x: body.position.x, z: body.position.z };
    if (landing === null) {
      if (body.quaternion.vmult(UP).y < 0) tumbledInAir = true;
      if (lowestCorner(body) < 0.01) landing = at;
    } else if (last) {
      rolled += Math.hypot(at.x - last.x, at.z - last.z);
    }
    last = at;
    if (done) {
      expect(body.velocity.length()).toBeLessThan(0.15);
      m.settle();
      return { landing: landing!, rest: at, tumbledInAir, rolled };
    }
  }
  throw new Error('the inkast kubb never came to rest');
}

const straight = (x: number, power: number): Aim => ({ x, yaw: 0, pitch: 5 * DEG, power });

describe('an inkast kubb tumbles and rolls', () => {
  test('turns end over end in the air, rolls on after landing, and is stood where it came to rest', () => {
    const m = inkastMatch();
    const f = throwIn(m, straight(1.5, 0.45));
    expect(f.tumbledInAir).toBe(true);
    expect(f.rolled).toBeGreaterThan(0.5);
    // Landed short, in the thrower's own half, and rolled on into the opponent half.
    expect(inTargetHalf(f.landing)).toBe(false);
    expect(inTargetHalf(f.rest)).toBe(true);
    expect(m.rules.inkast).toEqual([]);
    expect(m.inkastTry).toBe(1);
    expect(m.world.positionOf('b0').x).toBeCloseTo(f.rest.x, 6);
    expect(m.world.positionOf('b0').z).toBeCloseTo(f.rest.z, 6);
    expect(m.world.knockedKubbs()).not.toContain('b0');
  });

  test('landing inside the opponent half but rolling out of it is out', () => {
    const m = inkastMatch();
    const f = throwIn(m, straight(1.5, 0.65));
    expect(inTargetHalf(f.landing)).toBe(true);
    expect(inTargetHalf(f.rest)).toBe(false);
    expect(m.notice).toBe('場外！ もう一度投げ直し');
    expect(m.inkastTry).toBe(2);
    expect(m.rules.inkast).toEqual(['b0']);
    expect(m.phase).toBe('aiming');
  });

  test('rolls through standing pieces without moving or felling them', () => {
    const m = inkastMatch();
    const king = m.world.positionOf('king');
    const kubbs = ['b1', 'b2', 'b3', 'b4'].map((id) => [id, m.world.positionOf(id)] as const);
    // Straight down the middle: lands short of the king and rolls on past it.
    const f = throwIn(m, straight(0, 0.45));
    expect(f.landing.z).toBeGreaterThan(king.z);
    expect(f.rest.z).toBeLessThan(king.z);
    expect(m.world.kingKnocked()).toBe(false);
    // Left where they stood, to the millimetre: resting pieces settle by a fraction of that.
    const unmoved = (at: Spot, was: Spot) => expect(Math.hypot(at.x - was.x, at.z - was.z)).toBeLessThan(1e-3);
    unmoved(m.world.positionOf('king'), king);
    for (const [id, at] of kubbs) unmoved(m.world.positionOf(id), at);
    expect(m.world.knockedKubbs()).toEqual([]);
  });

  test('the ground changes how far it rolls: furthest on snow, least on sand', () => {
    // A tumbling kubb is chaotic: one that comes down on an edge rather than a face can roll half as far, so a single
    // throw does not tell the grounds apart (issue #119). Average a spread of throws and ask for a clear lead.
    const aims = [1.2, 1.5, 1.8].flatMap((x) => [0.38, 0.4, 0.42].map((power) => straight(x, power)));
    const rolled = (ground: GroundId) =>
      aims.reduce((sum, aim) => sum + throwIn(inkastMatch(ground), aim).rolled, 0) / aims.length;
    const sand = rolled('sand');
    const grass = rolled('grass');
    const snow = rolled('snow');
    expect(grass).toBeGreaterThan(sand * 1.2);
    expect(snow).toBeGreaterThan(grass * 1.3);
  });
});

test('a kubb is thrown in standing, however soft the throw (issue #88)', () => {
  const m = inkastMatch();
  m.world.crouchFor(0.1);
  expect(m.world.crouch).toBe(0);
  m.throw({ x: 0, yaw: 0, pitch: 25 * DEG, power: 0.1 });
  expect(m.world.piece('b0').body.position.y).toBeCloseTo(HOLD.y);
  expect(m.world.crouch).toBe(0);
});
