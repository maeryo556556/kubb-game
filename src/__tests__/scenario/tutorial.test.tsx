/**
 * @jest-environment jsdom
 */
// Scenario 4 (issue #340): 「？ ルール」, the guided practice, played lesson by lesson to 「ルール習得！」 and back to the
// title menu. Each lesson is cleared by throwing on the practice field, as a player does.
import { AppDriver, seedRandom } from './appDriver';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { planThrow } from '../../game/cpu';
import { LESSONS, NEXT_MS } from '../../game/tutorial';

let d: AppDriver;
beforeEach(async () => {
  jest.useFakeTimers();
  seedRandom(6);
  d = await AppDriver.open();
});
afterEach(() => {
  d.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const cleared = () => d.has(`目標：${LESSONS[step()].goal}`) && d.text.includes('✓');
/** The lesson on screen, from its 「n / 5」. */
const step = () => Number(/(\d) \/ 5/.exec(d.text)?.[1] ?? 0) - 1;

/** Taps through the opening close-ups, one explanation per tap, into the lesson. */
async function tapThroughIntro(): Promise<void> {
  for (let taps = 0; taps < 10 && d.has('タップで次へ'); taps++) await d.press('タップで次へ');
  await d.frames(600);
}

/** Throws until the lesson on screen is cleared; returns how many throws it took. */
async function clearLesson(): Promise<number> {
  await tapThroughIntro();
  for (let throws = 0; throws < 40; ) {
    if (cleared()) return throws;
    const m = d.match;
    if (m.phase === 'aiming') {
      await d.throwAndWatch(planThrow(m).aim);
      throws += 1;
    } else if (m.phase === 'settled' && d.has('次の投擲へ')) {
      await d.press('次の投擲へ');
    } else {
      // A failed lesson starts over by itself once its note is read.
      await d.frames(500);
    }
  }
  throw new Error(`lesson ${step() + 1} not cleared: ${d.text}`);
}

describe('チュートリアル (シナリオ4)', () => {
  it('開始→各レッスン→ルール習得→おわりでタイトルへ', async () => {
    await d.press('ルール');
    expect(d.text).toContain(`1 / ${LESSONS.length}`);
    // The lesson opens on a close-up of the baton, named with its role, before any throw.
    expect(d.text).toContain('カストピンナ');
    expect(d.text).toContain('投げる棒');
    // The title menu is gone; the practice has its own panel, with やめる at every step.
    expect(d.has('ランダム対戦')).toBe(false);
    expect(d.has('やめる')).toBe(true);

    // Lesson 1 goes on by itself once cleared.
    await clearLesson();
    expect(d.text).toContain(`次は「${LESSONS[1].title}」`);
    await d.frames(NEXT_MS + 200);
    expect(d.text).toContain(`2 / ${LESSONS.length}`);

    // The others are tapped on at once.
    for (let i = 1; i < LESSONS.length - 1; i++) {
      await clearLesson();
      await d.press('次のレッスンへ');
      expect(d.text).toContain(`${i + 2} / ${LESSONS.length}`);
    }

    // The last one waits, with the way out.
    await clearLesson();
    expect(d.text).toContain('ルール習得！');
    await d.frames(NEXT_MS + 200);
    expect(d.text).toContain('ルール習得！');
    await d.press('おわり');
    expect(d.has('ランダム対戦')).toBe(true);
    expect(d.has('やめる')).toBe(false);
  }, 180_000);

  it('途中の「やめる」でタイトルへ戻る', async () => {
    await d.press('ルール');
    await d.press('やめる');
    expect(d.has('ランダム対戦')).toBe(true);
  });

  it('近接ショットはタップで進み、最後のタップで投げられる。もう一度見るで再生する', async () => {
    await d.press('ルール');
    expect(d.text).toContain('投げる棒');
    expect(d.text).not.toContain('タップで次へ');
    // Left alone, the explanation stays: nothing is missed by not tapping.
    await d.frames(6000);
    expect(d.text).toContain('投げる棒');
    expect(d.text).not.toContain('タップで次へ');
    // One tap, one explanation: the kubb is next, and it too waits.
    await d.press('タップで次へ');
    expect(d.text).toContain('倒す的');
    await d.frames(6000);
    expect(d.text).toContain('倒す的');
    // The last tap goes into the lesson and the goal comes back.
    await d.press('タップで次へ');
    await d.frames(600);
    expect(d.text).not.toContain('タップで次へ');
    expect(d.has(`目標：${LESSONS[0].goal}`)).toBe(true);
    // 👁 shows them again from the start, tap by tap.
    await d.press('もう一度見る');
    expect(d.text).toContain('投げる棒');
    await tapThroughIntro();
    expect(d.text).not.toContain('タップで次へ');
  });

  it('投擲者は再投・やり直しでもパパ固定', async () => {
    await d.press('ルール');
    await tapThroughIntro();
    // The scene draws パパ throwing throughout the practice, never the next in rotation.
    expect(d.throwerId).toBe('papa');
    // Throw again and again (a cleared lesson goes on into the next one's explanations): still パパ.
    for (let throws = 0; throws < 6; throws++) {
      await tapThroughIntro();
      if (d.match.phase === 'aiming' && !d.has('タップで次へ') && !cleared()) await d.throwAndWatch(planThrow(d.match).aim);
      if (d.match.phase === 'settled' && d.has('次の投擲へ')) await d.press('次の投擲へ');
      else if (d.match.phase !== 'aiming') await d.frames(500);
      expect(d.throwerId).toBe('papa');
    }
    // Retrying the lesson keeps パパ too.
    if (d.has('やり直す')) {
      await d.press('やり直す');
      await tapThroughIntro();
      expect(d.throwerId).toBe('papa');
    }
  }, 120_000);
});
