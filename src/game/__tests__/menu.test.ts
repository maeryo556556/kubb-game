import { describe, expect, it } from '@jest/globals';

import { Match } from '../Match';
import { menuLeavesMatch, menuScreen } from '../menu';
import { playCpuMatch } from './headless';

describe('試合後のメニュー (issue #296)', () => {
  it('終わった試合からメニューへ行くと試合を片付け、片付けた後には勝者も終了状態も残らない', () => {
    const { match } = playCpuMatch(1);
    expect(match.phase).toBe('over');
    expect(match.rules.winner).not.toBeNull();
    expect(menuLeavesMatch(match.phase, true)).toBe(true);

    // What clearing the match does to it: the result card reads the winner of a match in phase 'over', and has none.
    match.restart();
    expect(match.phase).not.toBe('over');
    expect(match.rules.winner).toBeNull();
  });

  it('続いている試合は片付けず、メニューの下で一時停止する（ゲーム再開できる）', () => {
    expect(menuLeavesMatch(new Match().phase, true)).toBe(false);
  });

  it('試合の前（ステージ選択・練習中）は片付けるものがない', () => {
    const { match } = playCpuMatch(1);
    expect(menuLeavesMatch(match.phase, false)).toBe(false);
  });
});

describe('メニューに出る画面 (issue #307)', () => {
  it('続いている試合の上では、オンラインでも一時停止メニュー', () => {
    expect(menuScreen(true, true)).toBe('pause');
    expect(menuScreen(true, false)).toBe('pause');
  });

  it('試合を離れてロビーが閉じていれば、オンライン対戦の後でもタイトルメニュー', () => {
    expect(menuScreen(false, false)).toBe('title');
  });

  it('再戦・再接続で部屋に入り直すときだけロビー', () => {
    expect(menuScreen(false, true)).toBe('lobby');
  });
});
