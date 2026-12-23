import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { StatList } from '../StatRanking';

// Render through react-native-web, as the web build does.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ');

describe('能力値一覧', () => {
  const html = renderToStaticMarkup(
    <StatList visible onClose={() => {}} picked={['viking', 'mama']} color="#e0662f" />,
  );
  const text = textOf(html).replace(/\s+/g, ' ');

  it('性能ランキングではなく能力値一覧で、タブは7項目', () => {
    expect(text).toContain('能力値一覧');
    expect(text).not.toContain('ランキング');
    for (const tab of ['投擲精度', 'パワー', 'インカスト精度', '運', '回転', '安定感', '合計']) {
      expect(text).toContain(tab);
    }
  });

  it('全15キャラが並び、初期タブ（投擲精度）の数値が付く', () => {
    expect(html.split('data-testid="stat-row-').length - 1).toBe(15);
    // Accuracy 10 first: ロボ and 博士, in roster order.
    expect(html.indexOf('stat-row-robot')).toBeLessThan(html.indexOf('stat-row-doctor'));
    expect(html.indexOf('stat-row-doctor')).toBeLessThan(html.indexOf('stat-row-ninja'));
    expect(text).toContain('ロボ');
    expect(html).toContain('aria-label="ロボ 10"');
    expect(html).toContain('aria-label="ヴァイキング 5 選択中 1番目"');
  });

  it('選択中のメンバーに投げる順の番号が付く', () => {
    expect(html).toContain('aria-label="ママ 8 選択中 2番目"');
  });

  it('閉じているときは何も出ない', () => {
    expect(renderToStaticMarkup(<StatList visible={false} onClose={() => {}} />)).toBe('');
  });
});
