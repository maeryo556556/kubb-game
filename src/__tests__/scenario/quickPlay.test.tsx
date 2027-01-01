/**
 * @jest-environment jsdom
 */
// Scenario 1 (issue #340): ランダム対戦, from the title menu through a whole match to its result and back.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { planThrow } from '../../game/cpu';
import { playOut } from './play';

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(1);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ランダム対戦 (シナリオ1)', () => {
  it('開始→投擲→ターン進行→試合終了→結果→メニュー', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    // Straight into the match against the computer: no stage or team to pick.
    expect(d.has('ステージ選択')).toBe(false);
    expect(d.has('対戦メンバー')).toBe(false);
    // The coin opens the match: 表 is the player, 裏 the computer, and this seed lands 表.
    expect(d.text).toContain('コイントス');
    expect(d.text).toContain('表：あなた');
    expect(d.text).toContain('裏：CPU');
    expect(d.text).toContain('表！ あなたが先攻');
    await d.press('coin-toss');
    expect(d.text).toContain('ターン 1・あなたが投げる番です');
    expect(d.match.phase).toBe('aiming');

    // The first baton: thrown, it comes to rest, and the next is a tap away.
    await d.throwAndWatch(planThrow(d.match).aim);
    expect(d.match.phase).toBe('settled');
    expect(d.has('次の投擲へ')).toBe(true);

    const steps = await playOut(d);
    // The turns went round: the player handed over to the computer and back.
    expect(steps).toContain('handOver');
    expect(steps).toContain('cpu');
    expect(d.match.rules.turnNumber).toBeGreaterThan(2);
    expect(d.match.phase).toBe('over');

    // The result comes once the last hit has played, with the way the match was won.
    await d.frames(3000);
    const winner = d.match.rules.winner!;
    expect(d.has(winner.team === null ? '引き分け！' : winner.team === 0 ? 'あなたの勝ち！' : 'CPUの勝ち！')).toBe(true);
    expect(d.has('もう一試合')).toBe(true);
    expect(d.has('次の投擲へ')).toBe(false);

    await d.press('メニュー');
    expect(d.has('ランダム対戦')).toBe(true);
    // A finished match is not offered to pick up again (#296), and nothing of it is left on the title menu.
    expect(d.has('resume-kept')).toBe(false);
    expect(d.has('もう一試合')).toBe(false);
  }, 120_000);

  it('結果の「もう一試合」は同じチームでメンバー確認へ', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await playOut(d);
    await d.frames(3000);
    await d.press('もう一試合');
    expect(d.has('対戦メンバー')).toBe(true);
    await d.press('試合開始');
    await d.press('スタート');
    expect(d.match.phase).toBe('aiming');
    expect(d.match.rules.turnNumber).toBe(1);
    expect(d.match.rules.winner).toBeNull();
  }, 120_000);
});
