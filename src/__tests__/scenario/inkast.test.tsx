/**
 * @jest-environment jsdom
 */
// Scenario 7 (issue #340): インカスト. The computer fells the player's kubbs; the player's next turn opens with throwing
// them into the computer's half, each stood up where it came to rest (#331), and then the batons. A kubb thrown out is
// thrown again, and out twice it is a penalty kubb the defenders place (#114): the computer places the player's, the
// player the computer's.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { Aim, THROW } from '../../game/court';
import type { Match } from '../../game/Match';
import { inTargetHalf, standingIn } from '../../game/rules';
import { step } from './play';

/** An inkast kubb thrown as hard and as far aside as the thrower can: well out of the court. */
function mockOut(): Aim {
  return { x: THROW.maxStandX, yaw: THROW.maxYaw, pitch: THROW.maxPitch, power: 1 };
}

/** While set, the computer throws its inkast kubbs out (scenario: the player places its penalty kubb). */
let mockCpuInkastOut = false;
jest.mock('../../game/cpu', () => {
  const actual = jest.requireActual<typeof import('../../game/cpu')>('../../game/cpu');
  return {
    ...actual,
    planThrow: (match: Match, ...rest: []) => {
      if (!(mockCpuInkastOut && match.rules.turn === 1 && match.throwing === 'inkast')) return actual.planThrow(match, ...rest);
      return { aim: mockOut(), preview: { aim: mockOut(), spread: null } };
    },
  };
});
const { planThrow } = jest.requireActual<typeof import('../../game/cpu')>('../../game/cpu');

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(5);
  mockCpuInkastOut = false;
  d = await AppDriver.open();
  await d.press('ランダム対戦');
  await d.press('スタート');
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Plays on until the player is to throw kubbs in. */
async function untilPlayerInkast() {
  for (let i = 0; i < 2_000; i++) {
    const m = d.match;
    if (m.phase === 'over') throw new Error('the match ended before the player had a kubb to throw in');
    if (m.rules.turn === 0 && m.phase === 'aiming' && m.throwing === 'inkast') return;
    await step(d);
  }
  throw new Error('no inkast');
}

describe('インカスト (シナリオ7)', () => {
  it('倒されたクッブを相手陣地へ投げ入れ、止まった位置に立て、そのあと投擲へ', async () => {
    await untilPlayerInkast();
    const m = d.match;
    const toThrow = [...m.rules.inkast];
    expect(toThrow.length).toBeGreaterThan(0);
    expect(d.text).toContain('インカスト');
    expect(d.text).not.toContain('カストピンナ投擲');

    let landed = 0;
    while (d.match.throwing === 'inkast' && d.match.rules.turn === 0) {
      if (d.match.phase === 'placing') {
        // Out twice: the computer, defending, places it itself.
        await d.until(() => d.match.phase !== 'placing', 5_000, 'the computer placing the penalty kubb');
        continue;
      }
      const id = d.match.rules.inkast[0];
      let rest: { x: number; z: number } | null = null;
      d.beforeSettle = () => void (rest = d.match.world.positionOf(id));
      await d.throwAndWatch(planThrow(d.match).aim);
      d.beforeSettle = null;
      if (d.match.rules.inkast[0] === id) continue; // out once: thrown again
      landed += 1;
      // Stood up in the computer's half, upright, where it came to rest (moved no more than it takes to clear another).
      const at = d.match.world.positionOf(id);
      expect(inTargetHalf(at)).toBe(true);
      expect(d.match.world.knockedKubbs()).not.toContain(id);
      expect(standingIn(d.match.rules, 1)).toContain(id);
      if (d.match.notice === null) expect(Math.hypot(at.x - rest!.x, at.z - rest!.z)).toBeLessThanOrEqual(0.13 + 0.07);
    }
    expect(landed).toBeGreaterThan(0);
    for (const id of toThrow) expect(standingIn(d.match.rules, 1)).toContain(id);

    // Then the batons, at the field kubbs first.
    expect(d.match.throwing).toBe('baton');
    expect(d.text).toContain('カストピンナ投擲');
    const before = d.match.rules.batonsLeft;
    await d.throwAndWatch(planThrow(d.match).aim);
    expect(d.match.rules.batonsLeft).toBe(before - 1);
  }, 120_000);

  it('場外は1回だけ投げ直し、2回続けて場外ならCPUがペナルティクッブを置く', async () => {
    await untilPlayerInkast();
    const id = d.match.rules.inkast[0];
    await d.throwAndWatch(mockOut());
    expect(d.match.inkastTry).toBe(2);
    expect(d.text).toContain('場外！ もう一度投げ直し');
    expect(d.match.rules.inkast[0]).toBe(id);

    await d.throwAndWatch(mockOut());
    expect(d.match.phase).toBe('placing');
    expect(d.text).toContain('2回続けて場外');
    // The computer places it; the player has nothing to place.
    expect(d.has('ここに置く')).toBe(false);
    await d.until(() => d.match.phase !== 'placing', 5_000, 'the computer placing');
    expect(standingIn(d.match.rules, 1)).toContain(id);
  }, 120_000);

  it('CPUのインカストが2回続けて場外なら、自分がペナルティクッブを自陣に置く', async () => {
    mockCpuInkastOut = true;
    for (let i = 0; i < 2_000 && !(d.match.phase === 'placing' && d.match.placer === 0); i++) {
      if (d.match.phase === 'over') throw new Error('over before the computer threw a kubb in');
      if (d.match.rules.turn === 1) await d.frames(200);
      else await step(d);
    }
    expect(d.text).toContain('CPUのペナルティクッブを自陣に置く');
    expect(d.text).toContain('置く場所をタップ');
    const id = d.match.rules.inkast[0];
    // The court is seen from the side throwing, the computer: the player's half is the far one (-z). A tap outside it
    // is moved to the nearest allowed spot, and says so.
    await d.pickSpot({ x: 0.3, z: 1.5 });
    expect(d.text).toContain('置けない場所のため近くに寄せました');
    await d.pickSpot({ x: 0.3, z: -1.5 });
    expect(d.text).toContain('ドラッグで調整');
    await d.press('ここに置く');
    expect(standingIn(d.match.rules, 0)).toContain(id);
  }, 120_000);
});
