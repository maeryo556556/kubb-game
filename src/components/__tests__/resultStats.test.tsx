import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { ResultStats } from '../ResultStats';

// Render through react-native-web, as the web build does.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Circle: none, Path: none };
});

const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ');

describe('結果画面の試合記録', () => {
  const html = renderToStaticMarkup(
    <ResultStats
      stats={{
        0: { kubbsFelled: 9, batonThrows: 14, batonHits: 7, bestThrow: 3 },
        1: { kubbsFelled: 5, batonThrows: 12, batonHits: 4, bestThrow: 2 },
      }}
      teamName={['あなた', 'CPU']}
      teamColor={['#e0662f', '#2f7fe0']}
    />,
  );

  it('両チームの倒したクッブ・命中（率つき）・ベストをアイコン見出しと数値で出す', () => {
    const text = textOf(html).replace(/\s+/g, ' ');
    expect(text).toContain('倒したクッブ');
    expect(text).toContain('命中');
    expect(text).toContain('ベスト');
    expect(text).toContain('あなた');
    expect(text).toContain('9');
    expect(text).toContain('7/14 50%');
    expect(text).toContain('3');
    expect(text).toContain('CPU');
    expect(text).toContain('5');
    expect(text).toContain('4/12 33%');
    expect(text).toContain('2');
  });

  it('読み上げでは各チームの記録が一文になる', () => {
    expect(html).toContain('aria-label="あなた 倒したクッブ9本、命中7/14（50%）、ベスト3本"');
    expect(html).toContain('aria-label="CPU 倒したクッブ5本、命中4/12（33%）、ベスト2本"');
  });

  it('一度も投げていないチームは命中0/0・0%', () => {
    const empty = renderToStaticMarkup(
      <ResultStats
        stats={{
          0: { kubbsFelled: 0, batonThrows: 0, batonHits: 0, bestThrow: 0 },
          1: { kubbsFelled: 0, batonThrows: 0, batonHits: 0, bestThrow: 0 },
        }}
        teamName={['あなた', 'CPU']}
        teamColor={['#e0662f', '#2f7fe0']}
      />,
    );
    expect(textOf(empty)).toContain('0/0');
    expect(textOf(empty)).toContain('0%');
  });
});
