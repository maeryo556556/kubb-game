/**
 * @jest-environment jsdom
 */
// Every button a player can reach from the title, pressed once: settings, help, stage and team picking (the stat
// ranking included, which crashed on iOS as a portrait-only Modal in a landscape-only app), and the friend lobby.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(3);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ボタン一通り', () => {
  it('設定と遊び方を開いて閉じる', async () => {
    await d.press('設定');
    expect(d.has('設定')).toBe(true);
    await d.press('CPUの強さ 強い');
    await d.press('CPUの強さ 弱い');
    await d.press('初期設定にもどす');
    await d.press('閉じる');
    expect(d.has('ランダム対戦')).toBe(true);

    await d.press('遊び方');
    expect(d.has('やめる')).toBe(true);
    await d.press('やめる');
    expect(d.has('ランダム対戦')).toBe(true);
  });

  it('CPU対戦: ステージ選択と地面の説明、編成と性能ランキング', async () => {
    await d.press('CPU対戦');
    expect(d.has('ステージ選択')).toBe(true);
    await d.press('地面について');
    expect(d.has('地面について')).toBe(true);
    await d.press('閉じる');
    await d.press('決定');

    // Team picking: the ranking opens over it, its tabs switch, and closing keeps the picks.
    await d.press('性能ランキングを見る');
    expect(d.has('性能ランキング')).toBe(true);
    for (const tab of ['合計', '投擲精度', 'パワー', 'インカスト精度', '運', '回転', '安定感']) {
      if (d.has(tab)) await d.press(tab);
      expect(d.has('性能ランキング')).toBe(true);
    }
    await d.press('閉じる');
    expect(d.has('性能ランキング')).toBe(false);

    await d.press('おまかせ（あと6人）');
    await d.press('favorite-save');
    await d.press('メンバー確認へ');
    expect(d.has('対戦メンバー')).toBe(true);
    await d.press('試合開始');
    expect(d.match.phase).toBe('aiming');
  });

  it('試合中のメニュー・設定を開いて戻り、メニューに戻って再開できる', async () => {
    await d.press('ランダム対戦');
    expect(d.match.phase).toBe('aiming');
    await d.press('設定');
    expect(d.has('設定')).toBe(true);
    await d.press('閉じる');
    await d.press('メニュー');
    expect(d.has('メニューに戻る')).toBe(true);
    await d.press('メニューに戻る');
    expect(d.has('ランダム対戦')).toBe(true);
  });

  it('フレンド対戦のロビーを開いて戻る', async () => {
    await d.press('フレンド対戦');
    expect(d.has('フレンド対戦')).toBe(true);
    await d.press('閉じる');
    expect(d.has('ランダム対戦')).toBe(true);
  });
});
