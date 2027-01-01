/**
 * @jest-environment jsdom
 */
// Scenario 6 (issue #340) and issue #341: a match left for the menu mid-way is picked up again with ▶ where it was, and
// nothing of it shows on the title menu meanwhile; a new game throws it away.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { planThrow } from '../../game/cpu';

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  // This seed's coin lands 表: the player throws first, as these scenarios play it.
  seedRandom(6);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** The buttons and cues of a match in play: none may be on the title menu (issue #341). */
const MATCH_CONTROLS = ['次の投擲へ', 'CPUのターンへ', 'ここに置く', 'skip-cpu-turn', 'キングを狙え！'];
const matchControlsShown = () => MATCH_CONTROLS.filter((label) => d.has(label));

/** ☰ → メニューに戻る: the match is left, kept for ▶. */
async function leaveForTitle() {
  await d.press('メニュー');
  expect(d.has('ゲーム再開')).toBe(true);
  await d.press('メニューに戻る');
  expect(d.has('ランダム対戦')).toBe(true);
}

describe('試合の再開 (シナリオ6)', () => {
  it('「次の投擲へ」待ちでメニューに戻ると、メニューに同ボタンは残らず、▶で続きから遊べる (#341)', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.throwAndWatch(planThrow(d.match).aim);
    expect(d.match.phase).toBe('settled');
    expect(d.has('次の投擲へ')).toBe(true);
    const left = d.match.rules.batonsLeft;
    const board = JSON.stringify(d.match.rules);

    // The pause menu over the match: only its own two buttons take a tap.
    await d.press('メニュー');
    expect(d.has('ゲーム再開')).toBe(true);
    expect(matchControlsShown()).toEqual([]);

    await d.press('メニューに戻る');
    expect(d.has('resume-kept')).toBe(true);
    expect(matchControlsShown()).toEqual([]);
    // Time goes by on the title menu; the match under it stays as it was.
    await d.frames(2000);
    expect(matchControlsShown()).toEqual([]);
    expect(d.match.phase).toBe('settled');

    await d.press('resume-kept');
    expect(d.match.rules.batonsLeft).toBe(left);
    expect(JSON.stringify(d.match.rules)).toBe(board);
    expect(d.has('次の投擲へ')).toBe(true);
    await d.press('次の投擲へ');
    expect(d.match.phase).toBe('aiming');
    await d.throwAndWatch(planThrow(d.match).aim);
    expect(d.match.rules.batonsLeft).toBe(left - 1);
  }, 60_000);

  it('ターン終わり（「CPUのターンへ」待ち）で戻っても、メニューには何も残らず、▶で続きから', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    while (d.match.phase !== 'turnOver') {
      if (d.match.phase === 'aiming') await d.throwAndWatch(planThrow(d.match).aim);
      else await d.press('次の投擲へ');
    }
    expect(d.has('CPUのターンへ')).toBe(true);
    await leaveForTitle();
    expect(matchControlsShown()).toEqual([]);
    await d.press('resume-kept');
    await d.press('CPUのターンへ');
    expect(d.match.rules.turn).toBe(1);
  }, 60_000);

  it('投擲フェーズで戻って▶で再開すると、同じ投擲から続く', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.throwAndWatch(planThrow(d.match).aim);
    await d.press('次の投擲へ');
    const left = d.match.rules.batonsLeft;
    await leaveForTitle();
    expect(matchControlsShown()).toEqual([]);
    await d.press('resume-kept');
    expect(d.match.phase).toBe('aiming');
    expect(d.match.rules.batonsLeft).toBe(left);
    expect(d.text).toContain('カストピンナ投擲');
  }, 60_000);

  it('新しく始めると確認の上で残しておいた試合は破棄され、新しい試合が1ターン目から始まる', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.throwAndWatch(planThrow(d.match).aim);
    await leaveForTitle();
    expect(d.has('resume-kept')).toBe(true);

    await d.press('ランダム対戦');
    // Starting a new game discards the kept match, and asks first.
    expect(d.has('中断中の試合を破棄して開始？')).toBe(true);
    await d.press('confirm-yes');
    await d.press('スタート');
    expect(d.match.phase).toBe('aiming');
    expect(d.match.rules.turnNumber).toBe(1);
    expect(d.match.world.knockedKubbs()).toEqual([]);
    const fresh = d.match.rules.batonsLeft;

    // The match left before is gone: leaving this one, ▶ brings back this one, not the other.
    await leaveForTitle();
    await d.press('resume-kept');
    expect(d.match.rules.batonsLeft).toBe(fresh);
    expect(d.match.phase).toBe('aiming');
  }, 60_000);
});
