import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { TitleMenu, titleCardHeight } from '../TitleMenu';

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none };
});

const noop = () => {};
/** The labels of the menu's buttons, top to bottom. */
const labels = (html: string) =>
  [...html.replace(/<!-- -->/g, '').matchAll(/<div dir="auto"[^>]*>([^<]*)<\/div>/g)].map(([, t]) => t);

describe('タイトルメニュー (issue #333)', () => {
  it('2人対戦は無く、ランダム対戦・CPU対戦・フレンド対戦だけ', () => {
    const html = renderToStaticMarkup(<TitleMenu onResume={null} onQuick={noop} onCpu={noop} onOnline={noop} onHistory={noop} />);
    const all = labels(html);
    expect(all.slice(0, 6).filter((_, i) => i % 2 === 0)).toEqual(['ランダム対戦', 'CPU対戦', 'フレンド対戦']);
    // Each card's band carries one short line under the mode's name, no explanation to read.
    expect(all.slice(0, 6).filter((_, i) => i % 2 === 1)).toEqual(['すぐ遊ぶ', '選んで遊ぶ', '部屋番号で']);
    // 戦績 sits quietly under the cards, not as a fourth way to start.
    expect(all[6]).toBe('戦績');
    expect(html).not.toContain('2人対戦');
    expect(html).not.toContain('端末を交互');
  });

  it('残してある試合があれば、▶ ゲーム再開が先頭に出る（#332 を維持）', () => {
    const kept = renderToStaticMarkup(<TitleMenu onResume={noop} onQuick={noop} onCpu={noop} onOnline={noop} onHistory={noop} />);
    expect(kept).toContain('data-testid="resume-kept"');
    expect(labels(kept)[0]).toBe('ゲーム再開');
    const none = renderToStaticMarkup(<TitleMenu onResume={null} onQuick={noop} onCpu={noop} onOnline={noop} onHistory={noop} />);
    expect(none).not.toContain('resume-kept');
  });
});

describe('モードカードの高さは画面に収まる', () => {
  it('中断中の試合があっても、横画面の高さからはみ出さない', () => {
    // A phone in landscape: the resume button used to push the cards past the foot of the screen.
    expect(titleCardHeight(393, true, 21)).toBeLessThan(393 - 220);
    expect(titleCardHeight(393, true, 21)).toBeGreaterThanOrEqual(132);
  });

  it('再開ボタンが無ければその分高く、背の高い画面では上限で止まる', () => {
    expect(titleCardHeight(393, false, 21)).toBeGreaterThan(titleCardHeight(393, true, 21));
    expect(titleCardHeight(800, false)).toBe(272);
  });
});
