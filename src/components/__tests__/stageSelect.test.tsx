import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { StageSelect } from '../StageSelect';
import { GROUNDS } from '../../game/stages';

// Render through react-native-web, as the web build does.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('../stagePictures', () => ({
  STAGE_PICTURES: {
    tachikawa: { uri: 'tachikawa.jpg' },
    gotland: { uri: 'gotland.jpg' },
    snowfield: { uri: 'snowfield.jpg' },
    garden: { uri: 'garden.jpg' },
  },
}));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Circle: none, Rect: none };
});

const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ');

describe('ステージカード（旅行ポストカード風）', () => {
  const html = renderToStaticMarkup(<StageSelect stage="tachikawa" onChange={() => {}} onDone={() => {}} onBack={() => {}} />);
  const text = textOf(html).replace(/\s+/g, ' ');

  it('地名・字間英字・地面の一言を出す', () => {
    expect(text).toContain('立川・昭和記念公園');
    expect(text).toContain('TACHIKAWA · JAPAN');
    expect(text).toContain('芝の地面 — 標準');
    expect(text).toContain('ゴットランド・フォーレ島');
    expect(text).toContain('GOTLAND · SWEDEN');
    expect(text).toContain('砂の地面 — よく転がる');
    expect(text).toContain('リレハンメル');
    expect(text).toContain('LILLEHAMMER · NORWAY');
    expect(text).toContain('雪の地面 — よく滑る');
    expect(text).toContain('金沢・兼六園');
    expect(text).toContain('KANAZAWA · JAPAN');
    expect(text).toContain('土の地面 — よく跳ねる');
  });

  it('雪の透かし・下端バーは白地で見える色にする（コート色の白を使わない）', () => {
    expect(GROUNDS.snow.accent).not.toBe(GROUNDS.snow.colors.court);
    // Steel blue, dark enough against the white card.
    expect(GROUNDS.snow.accent).toBe('#6f9cc4');
    expect(html).toContain('rgba(111,156,196');
  });
});
