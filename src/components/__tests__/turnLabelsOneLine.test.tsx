import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { resultReason } from '../../game/resultReason';
import { TurnBanner } from '../TurnBanner';
import { TurnHeader } from '../TurnHeader';

/** The longest names a team goes by: CPU戦's あなた, and online's 相手. */
const NAMES = { 0: 'あなた', 1: '相手' } as const;

// Render through react-native-web, as the web build does, to see the markup a label really gets.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

/** The text elements in `html`: their class list and their text. */
const textNodes = (html: string) =>
  [...html.matchAll(/<div dir="auto" class="([^"]*)"[^>]*>([^<]*)<\/div>/g)].map(([, cls, text]) => ({ cls, text }));
/** What react-native-web gives `numberOfLines={1}`: white-space and text-overflow set, one line cut short, never wrapped. */
const ONE_LINE = /(?=.*\br-whiteSpace-)(?=.*\br-textOverflow-)/;

describe('ターン表示は改行しない (issue #293)', () => {
  it.each([
    ['あなたのターン', 'ターン 1・あなたが投げる番です'],
    ['CPUのターン', 'ターン 12・CPUが投げます'],
    ['相手のターン', 'ターン 99・相手が投げます'],
  ])('TurnBanner「%s」「%s」', (title, sub) => {
    const nodes = textNodes(renderToStaticMarkup(<TurnBanner title={title} sub={sub} color="#3fa9f5" />));
    expect(nodes.map((n) => n.text)).toEqual([title, sub]);
    for (const n of nodes) expect(n.cls).toMatch(ONE_LINE);
  });

  it.each([1, 10, 100])('TurnHeader「あなたの番」「残り%iターン」', (left) => {
    const nodes = textNodes(renderToStaticMarkup(<TurnHeader color="#f00" team={NAMES[0]} turnsLeft={left} />));
    expect(nodes.map((n) => n.text.replace(/<!-- -->/g, ''))).toEqual(['あなたの番', `残り${left}ターン`]);
    for (const n of nodes) expect(n.cls).toMatch(ONE_LINE);
  });

  it('結果画面のキング勝ちは「ターン N」を割らずに1行に収まる', () => {
    // The result card: at most 340 wide less 24 a side, in 15px type. A full-width character is as wide as the type.
    const lineWidth = 340 - 24 * 2;
    for (const turn of [1, 12, 999]) {
      const text = resultReason({ team: 0, by: 'king' }, NAMES, turn);
      expect(text).toContain(`ターン ${turn}`);
      const width = [...text].reduce((w, c) => w + (/[\x20-\x7e]/.test(c) ? 0.6 : 1) * 15, 0);
      expect(width).toBeLessThanOrEqual(lineWidth);
    }
  });
});
