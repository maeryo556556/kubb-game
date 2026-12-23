/**
 * @jest-environment jsdom
 */
// Scenario 8 (issue #340): the ways a match against the computer ends, each played through the app to its result card:
// the king felled after the kubbs (a win), the king felled too soon (a foul, lost), and the turn limit (a draw). The
// computer is made to miss every baton here, so the player's throws alone decide the match; its inkast throws, and
// everything else, are its own.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { Aim, THROW } from '../../game/court';
import type { Match } from '../../game/Match';
import { TURN_LIMIT } from '../../game/rules';
import { step } from './play';

/** A baton that lands at the thrower's feet and fells nothing. */
function mockMiss(): Aim {
  return { x: 0.5, yaw: 0, pitch: THROW.defaultPitch, power: 0.05 };
}

jest.mock('../../game/cpu', () => {
  const actual = jest.requireActual<typeof import('../../game/cpu')>('../../game/cpu');
  return {
    ...actual,
    // The computer (team 1) misses with every baton; its inkast throws are as ever.
    planThrow: (match: Match, ...rest: []) =>
      match.rules.turn === 1 && match.throwing === 'baton'
        ? { aim: mockMiss(), preview: { aim: mockMiss(), spread: null } }
        : actual.planThrow(match, ...rest),
  };
});

const { aimAtKubb, planThrow } = jest.requireActual<typeof import('../../game/cpu')>('../../game/cpu');

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(4);
  d = await AppDriver.open();
  await d.press('ランダム対戦');
  await d.press('スタート');
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Plays the match out, the player throwing `aim` for each baton (and as the computer would for each inkast kubb). */
async function playWith(aim: (m: Match) => Aim, seen: (d: AppDriver) => void = () => {}) {
  for (let i = 0; i < 3_000 && d.match.phase !== 'over'; i++) {
    const m = d.match;
    seen(d);
    if (m.rules.turn === 0 && m.phase === 'aiming') await d.throwAndWatch(m.throwing === 'inkast' ? planThrow(m).aim : aim(m));
    else await step(d);
  }
  expect(d.match.phase).toBe('over');
  await d.frames(3000);
}

describe('試合終了に至る特殊ケース (シナリオ8)', () => {
  it('クッブを全部倒すと「キングを狙え」が出て、キングを倒して勝つ', async () => {
    let kingCue = false;
    await playWith(
      (m) => planThrow(m).aim,
      (dd) => void (kingCue ||= dd.has('👑 キングを狙え！')),
    );
    expect(kingCue).toBe(true);
    expect(d.match.rules.winner).toEqual({ team: 0, by: 'king' });
    expect(d.has('あなたの勝ち！')).toBe(true);
    expect(d.has('result-stamp')).toBe(true);
    expect(d.has('勝利')).toBe(true);
    expect(d.text).toContain(`キングを倒した（ターン ${d.match.rules.turnNumber}）`);
    // The match record is on the result card, beside the representatives.
    expect(d.has('result-stats')).toBe(true);
    expect(d.text).toContain('倒したクッブ');
    expect(d.text).toContain('ベスト');
    expect(d.match.stats[0].kubbsFelled).toBeGreaterThanOrEqual(5);
    expect(d.match.stats[0].batonHits).toBeGreaterThan(0);
  }, 180_000);

  it('クッブが残っているのにキングを倒すと反則負け', async () => {
    await playWith((m) => aimAtKubb(m, 'king'));
    expect(d.match.rules.winner).toEqual({ team: 1, by: 'foul' });
    expect(d.has('CPUの勝ち！')).toBe(true);
    expect(d.has('敗北')).toBe(true);
    expect(d.text).toContain('あなたがクッブを残したままキングを倒したため反則負け');
  }, 180_000);

  it('どちらも倒せないままターン上限に達すると、残りクッブ同数で引き分け', async () => {
    await playWith(mockMiss);
    expect(d.match.rules.winner).toEqual({ team: null, by: 'limit' });
    expect(d.match.rules.turnNumber).toBe(TURN_LIMIT * 2);
    expect(d.has('引き分け！')).toBe(true);
    expect(d.has('引分')).toBe(true);
    expect(d.text).toContain('ターン制限・残りクッブ同数');
    // Nobody felled anything: the record is all misses, 2-4-6 counted out over ten turns each.
    expect(d.has('result-stats')).toBe(true);
    expect(d.match.stats[0]).toEqual({ kubbsFelled: 0, batonThrows: 56, batonHits: 0, bestThrow: 0 });
    expect(d.match.stats[1]).toEqual({ kubbsFelled: 0, batonThrows: 58, batonHits: 0, bestThrow: 0 });
    expect(d.text).toContain('0/56');
    expect(d.text).toContain('0/58');
    // The result card stands alone: the match HUD does not show through behind it.
    expect(d.text).not.toContain('残り1ターン');
    expect(d.has('あなたの番')).toBe(false);
    expect(d.has('CPUの番')).toBe(false);
  }, 180_000);
});
