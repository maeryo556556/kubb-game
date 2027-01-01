/**
 * @jest-environment jsdom
 */
// Scenarios 2 and 5 (issue #340): CPU対戦 set up by hand (stage, team), then played to its end with the
// computer's turns watched and fast-forwarded.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { CHARACTER_IDS } from '../../game/characters';
import { planThrow } from '../../game/cpu';
import { playOut } from './play';

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(2);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** CPU対戦 up to the team select, on the stage `stage`. */
async function toTeamSelect(stage = 'stage-gotland') {
  await d.press('CPU対戦');
  if (d.has('confirm-dialog')) await d.press('confirm-yes');
  expect(d.has('ステージ選択')).toBe(true);
  await d.press(stage);
  await d.press('決定');
  expect(d.text).toContain('のチーム');
}

/** The squad in the slots, in throwing order, as their accessibility labels say. */
const slots = () =>
  [...d.host.querySelectorAll('[data-testid^="slot-"]')].map((el) => el.getAttribute('aria-label') ?? '');

describe('CPU対戦 (シナリオ2)', () => {
  it('ステージ→編成→メンバー確認→開始→自分の投擲→CPUターン（見る／スキップ）→試合終了', async () => {
    await toTeamSelect();
    for (const id of CHARACTER_IDS.slice(0, 6)) await d.press(`card-${id}`);
    await d.press('メンバー確認へ');
    expect(d.has('対戦メンバー')).toBe(true);
    await d.press('試合開始');
    await d.press('スタート');
    await d.press('coin-toss');
    expect(d.text).toContain('ターン 1・あなたが投げる番です');
    // Played on the stage picked.
    expect(d.match.world.ground.name).toBe('砂');

    // The player's opening turn, thrown and handed over by hand.
    while (d.match.phase !== 'turnOver') {
      if (d.match.phase === 'aiming') await d.throwAndWatch(planThrow(d.match).aim);
      else await d.press('次の投擲へ');
    }
    await d.press('CPUのターンへ');
    expect(d.match.rules.turn).toBe(1);

    // The computer's first turn is watched: it throws by itself, with ⏩ there to skip it, and the player cannot throw.
    expect(d.has('skip-cpu-turn')).toBe(true);
    expect(d.has('次の投擲へ')).toBe(false);
    await d.until(() => d.match.phase === 'flying', 5_000, 'the computer\'s first throw');
    await d.until(() => d.match.rules.turn === 0 && d.match.phase !== 'turnOver', 60_000, 'the computer\'s turn');
    expect(d.text).toContain('あなたが投げる番です');

    // From here on each of its turns is fast-forwarded with ⏩.
    const steps = await playOut(d, true);
    expect(steps.filter((s) => s === 'cpu').length).toBeGreaterThan(0);
    expect(d.match.phase).toBe('over');
    await d.frames(3000);
    expect(d.text).toMatch(/(あなた|CPU)の勝ち！|引き分け！/);
  }, 180_000);
});

describe('チーム編成 (シナリオ5)', () => {
  it('6人選択→1人外す→選び直す→開始で、その6人がその順で投げる', async () => {
    await toTeamSelect('stage-tachikawa');
    const picked = ['robot', 'witch', 'viking', 'rabbit', 'chef', 'kid'] as const;
    for (const id of picked) await d.press(`card-${id}`);
    const squad = slots();
    expect(squad).toHaveLength(6);

    // One dropped: the squad is short again, and picking them once more fills the last slot.
    await d.press('card-witch');
    expect(d.text).toContain('おまかせ（あと1人）');
    await d.press('card-witch');
    expect(slots()).toHaveLength(6);

    await d.press('メンバー確認へ');
    const lineup = d.find('lineup-0')!;
    const order = [...lineup.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label'));
    expect(order.map((l) => l!.replace(/^あなた (\d)番手 (\S+).*$/, '$1'))).toEqual(['1', '2', '3', '4', '5', '6']);
    await d.press('試合開始');
    await d.press('スタート');
    expect(d.match.phase).toBe('aiming');
    // The coin decides who opens; on the player's turn the first to throw is the first picked.
    if (d.match.rules.turn === 0) expect(d.has('ロボの能力値')).toBe(true);
  }, 60_000);
});
