/**
 * @jest-environment jsdom
 */
// The match's outside, made kinder: the first baton's pull guide (gone after one throw), the buzz in the
// hand and its switch, and skipping the computer's turns by setting instead of by ⏭ each time.
import { AppDriver, mockUi, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { Aim, THROW } from '../../game/court';

/** A baton that lands at the thrower's feet and fells nothing. */
const miss = (): Aim => ({ x: 0.5, yaw: 0, pitch: THROW.defaultPitch, power: 0.05 });

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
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

describe('試合の外側の改善', () => {
  it('最初のカストピンナ照準で引く手のガイドが出て、1投したら消える。投擲で振動する', async () => {
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.press('coin-toss');
    expect(d.has('first-throw-guide')).toBe(true);
    expect(d.has('引いて離すと投げる')).toBe(true);
    // The button that started the match answered the finger.
    expect(mockUi.haptics).toContain('selection');

    await d.throwAim(miss());
    expect(mockUi.haptics).toContain('impact:medium');
    expect(d.has('first-throw-guide')).toBe(false);
    await d.until(() => d.match.phase !== 'flying', 15_000, 'the throw');
    await d.press('次の投擲へ');
    // The second baton is aimed without the guide: it taught by doing, once.
    expect(d.has('first-throw-guide')).toBe(false);
  });

  it('CPU自動スキップを入れると、⏭を押さなくてもCPUのターンがその場で終わる', async () => {
    await d.press('設定');
    expect(d.has('振動')).toBe(true);
    await d.press('CPU自動スキップ');
    expect(d.find('CPU自動スキップ')?.getAttribute('aria-checked')).toBe('true');
    await d.press('閉じる');

    await d.press('ランダム対戦');
    await d.press('スタート');
    await handOver();
    // No frames pass and no ⏭ is pressed: the computer's turn is already over, the player's third turn up.
    expect(d.match.rules.turn).toBe(0);
    expect(d.match.rules.turnNumber).toBe(3);
    expect(d.has('skip-cpu-turn')).toBe(false);
    // Its throws were still played and recorded.
    expect(d.match.stats[1].batonThrows).toBe(4);
  });

  it('振動を切ると、ボタンも投擲も振動しない', async () => {
    await d.press('設定');
    await d.press('振動');
    expect(d.find('振動')?.getAttribute('aria-checked')).toBe('false');
    const buzzes = mockUi.haptics.length;
    await d.press('閉じる');
    await d.press('ランダム対戦');
    await d.press('スタート');
    await d.throwAim(miss());
    expect(mockUi.haptics.length).toBe(buzzes);
  });
});
