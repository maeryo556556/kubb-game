import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { CHARACTERS, CHARACTER_LIST } from '../../game/characters';
import { ratingLines } from '../../game/formation';
import { RADAR_CATCH, StatsRadar, radarAxis, radarCatch, radarPoints, strongestKeys } from '../StatsRadar';

// Render through react-native-web, as the web build does; the chart itself is drawn, so SVG is stood in for.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Circle: none, Line: none, Polygon: none, Text: none, TSpan: none };
});

describe('能力レーダー', () => {
  it('軸は6つ、最初は真上、時計回り', () => {
    expect(radarAxis(0, 6).x).toBeCloseTo(0);
    expect(radarAxis(0, 6).y).toBeCloseTo(-1);
    expect(radarAxis(1, 6).x).toBeGreaterThan(0);
    expect(radarAxis(3, 6).y).toBeCloseTo(1);
  });

  it('頂点は値に比例する（満点は外周、0は中心）', () => {
    const full = radarPoints([10, 10, 10, 10, 10, 10], 36).split(' ');
    expect(full).toHaveLength(6);
    expect(full[0]).toBe('0.00,-36.00');
    const half = radarPoints([5, 0, 0, 0, 0, 0], 36).split(' ');
    expect(half[0]).toBe('0.00,-18.00');
    expect(half[1]).toBe('0.00,0.00');
  });

  it('全キャラの形が違う（個性が形で分かる）', () => {
    const shapes = CHARACTER_LIST.map((c) => radarPoints(ratingLines(c.stats).map((l) => l.value)));
    expect(new Set(shapes).size).toBe(CHARACTER_LIST.length);
  });

  it('得意能力は最高値のもの、同点は全部', () => {
    expect(strongestKeys(CHARACTERS.viking.stats)).toEqual(['power']);
    expect(strongestKeys(CHARACTERS.robot.stats)).toEqual(['accuracy', 'stability']);
    expect(strongestKeys(CHARACTERS.mama.stats)).toEqual(['inkast']);
    for (const c of CHARACTER_LIST) {
      const best = Math.max(...ratingLines(c.stats).map((l) => l.value));
      for (const key of strongestKeys(c.stats)) expect(c.stats[key]).toBe(best);
    }
  });

  it('一言キャッチは得意能力から決まる', () => {
    expect(radarCatch(CHARACTERS.viking.stats)).toBe(RADAR_CATCH.power);
    expect(radarCatch(CHARACTERS.mama.stats)).toBe('置き場所名人');
    for (const c of CHARACTER_LIST) expect(radarCatch(c.stats).length).toBeGreaterThan(0);
  });

  it('読み上げでは全能力値が一文になる', () => {
    const html = renderToStaticMarkup(
      <StatsRadar name="ヴァイキング" stats={CHARACTERS.viking.stats} color="#e0662f" size={130} />,
    );
    expect(html).toContain('data-testid="stats-radar"');
    expect(html).toContain('aria-label="ヴァイキングの能力値 投擲精度 5、パワー 10、回転 4、安定感 7、インカスト精度 2、運 9"');
  });
});
