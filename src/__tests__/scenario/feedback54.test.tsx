/**
 * @jest-environment jsdom
 */
// Build 54 feedback: the HUD stays off the menu/settings/result, the computer's strength and the
// turn count are chosen as a match starts (not in the settings), ⏭ asks before skipping and the
// skipped turn is summed up, and a new game asks before discarding a kept match.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { Aim, THROW } from '../../game/court';
import { planThrow } from '../../game/cpu';
import { getSettings } from '../../audio/sound';

/** A baton that lands at the thrower's feet and fells nothing. */
const miss = (): Aim => ({ x: 0.5, yaw: 0, pitch: THROW.defaultPitch, power: 0.05 });

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  // This seed's coin lands 表: the player throws first, as these scenarios play it.
  seedRandom(7);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Throws the player's opening turn away, two misses, and hands over to the computer. */
async function handOver(): Promise<void> {
  await d.throwAndWatch(miss());
  await d.press('次の投擲へ');
  await d.throwAndWatch(miss());
  await d.press('CPUのターンへ');
}

describe('build 54 フィードバック', () => {
  it('メニュー・設定ではHUDが出ず、ランダム対戦はターン数だけ選んで始まる', async () => {
    expect(d.has('あなたの番')).toBe(false);
    await d.press('ランダム対戦');
    // No strength to pick here: that is CPU対戦's choice at its start.
    expect(d.has('match-setup')).toBe(true);
    expect(d.has('CPUの強さ')).toBe(false);
    expect(d.has('ターン数 5ターン')).toBe(true);
    await d.press('ターン数 5ターン');
    await d.press('スタート');
    await d.press('coin-toss');
    expect(d.match.rules.turnLimit).toBe(5);
    expect(d.has('あなたの番')).toBe(true);
    expect(d.has('残り5ターン')).toBe(true);
    expect(getSettings().turnLimit).toBe(5);

    // The pause menu and the settings cover the match without its HUD showing through.
    await d.press('メニュー');
    expect(d.has('ゲーム再開')).toBe(true);
    expect(d.has('あなたの番')).toBe(false);
    await d.press('ゲーム再開');
    expect(d.has('あなたの番')).toBe(true);
    await d.press('設定');
    expect(d.has('あなたの番')).toBe(false);
    expect(d.has('CPUの強さ')).toBe(false);
    await d.press('閉じる');
    expect(d.has('あなたの番')).toBe(true);
  }, 60_000);

  it('CPU対戦は開始時に強さとターン数（無制限）を選べ、次回用に保持される', async () => {
    await d.press('CPU対戦');
    await d.press('決定');
    await d.press('おまかせ（あと6人）');
    await d.press('メンバー確認へ');
    await d.press('試合開始');
    expect(d.has('CPUの強さ 強い')).toBe(true);
    await d.press('CPUの強さ 強い');
    await d.press('ターン数 無制限');
    await d.press('スタート');
    await d.press('coin-toss');
    expect(d.match.phase).toBe('aiming');
    expect(d.match.rules.turnLimit).toBeNull();
    // No limit, no turns-left in the HUD.
    expect(d.has('あなたの番')).toBe(true);
    expect(d.text).not.toContain('残り');
    expect(getSettings().cpuDifficulty).toBe('strong');
    expect(getSettings().turnLimit).toBeNull();
  }, 60_000);

  it('⏭は止めて確認し、キャンセルで続き、確認でスキップしてサマリが出る', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await handOver();
    expect(d.match.rules.turn).toBe(1);
    expect(d.has('skip-cpu-turn')).toBe(true);

    await d.press('skip-cpu-turn');
    expect(d.has('CPUのターンをスキップ？')).toBe(true);
    // The game stands still behind the question: time passes, the computer does not throw.
    await d.frames(2000);
    expect(d.match.rules.turn).toBe(1);
    expect(d.match.phase).toBe('aiming');
    expect(d.match.stats[1].batonThrows).toBe(0);

    await d.press('confirm-no');
    expect(d.has('confirm-dialog')).toBe(false);
    expect(d.has('skip-cpu-turn')).toBe(true);

    // Watch one of its throws, then skip the rest: the summary covers the whole turn.
    await d.until(() => d.match.stats[1].batonThrows >= 1, 30_000, 'the computer\'s first throw');
    await d.press('skip-cpu-turn');
    await d.press('confirm-yes');
    // The skipped turn is summed up before play goes on.
    expect(d.has('skip-summary')).toBe(true);
    expect(d.text).toContain('倒したクッブ');
    expect(d.text).toContain('自陣クッブ残り');
    // The first CPU turn of the match: everything it felled this turn is the summary's count.
    expect(d.text).toContain(`倒したクッブ ${d.match.stats[1].kubbsFelled}`);
    await d.press('skip-summary');
    expect(d.has('skip-summary')).toBe(false);
    expect(d.match.rules.turn === 0 || d.match.phase === 'placing' || d.match.phase === 'over').toBe(true);
  }, 60_000);

  it('自動スキップは確認なしでスキップし、サマリは出る', async () => {
    await d.press('設定');
    await d.press('CPU自動スキップ');
    await d.press('閉じる');
    await d.press('ランダム対戦');
    await d.press('スタート');
    await handOver();
    expect(d.has('confirm-dialog')).toBe(false);
    expect(d.has('skip-summary')).toBe(true);
    expect(d.match.rules.turn).toBe(0);
    expect(d.match.rules.turnNumber).toBe(3);
    await d.press('skip-summary');
    expect(d.has('skip-summary')).toBe(false);
  }, 60_000);

  it('中断ゲームがあると新規開始で破棄確認が出て、キャンセルで再開できる', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.throwAndWatch(planThrow(d.match).aim);
    await d.press('メニュー');
    await d.press('メニューに戻る');
    expect(d.has('resume-kept')).toBe(true);

    await d.press('フレンド対戦');
    expect(d.has('中断中の試合を破棄して開始？')).toBe(true);
    await d.press('confirm-no');
    // Nothing started, and the kept match is still there to resume.
    expect(d.has('resume-kept')).toBe(true);
    expect(d.has('ランダム対戦')).toBe(true);

    await d.press('CPU対戦');
    expect(d.has('confirm-dialog')).toBe(true);
    await d.press('confirm-no');
    await d.press('resume-kept');
    expect(d.match.phase).toBe('settled');
    expect(d.has('次の投擲へ')).toBe(true);
  }, 60_000);
});
