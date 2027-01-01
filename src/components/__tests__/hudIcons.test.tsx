import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { BatonIcons, InkastIcons, InkastMark, KUBB_ICON, KubbIcons, batonsLeftShown } from '../HudIcons';

// Render through react-native-web, as the web build does, to read what the icons really show and say.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
// The real svg package cannot load under jest; stand it in with elements that keep their fills,
// so a test can read which colours an icon is drawn in.
jest.mock('react-native-svg', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const shape = (tag: string) => {
    const Shape = (props: Record<string, unknown>) => React.createElement(tag, props);
    Shape.displayName = tag;
    return Shape;
  };
  return { __esModule: true, default: shape('svg'), Svg: shape('svg'), Path: shape('path'), Circle: shape('circle'), Ellipse: shape('ellipse') };
});

/** All the text in `html`, tags stripped. */
const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '');
const ariaLabel = (html: string) => html.match(/aria-label="([^"]*)"/)?.[1];

describe('HUDのアイコンは数字を横に出さず、数は読み上げに残す (issue #309)', () => {
  it.each([
    [2, 2],
    [4, 6],
    [0, 6],
  ])('バトン 残り%i/%i本', (left, total) => {
    const html = renderToStaticMarkup(<BatonIcons left={left} total={total} />);
    expect(textOf(html)).toBe('');
    expect(ariaLabel(html)).toBe(`カストピンナ 残り${left}本`);
  });

  it('インカストのクッブ', () => {
    const html = renderToStaticMarkup(<InkastIcons count={3} color="#8e44c9" />);
    expect(textOf(html)).toBe('');
    expect(ariaLabel(html)).toBe('インカスト 残り3個');
  });

  it('インカスト担当の印は青い翼の木クッブで、紫の矩形ではない', () => {
    const html = renderToStaticMarkup(<InkastMark />);
    expect(html).toContain('data-testid="inkast-mark"');
    expect(html).toContain('#8cc8fa');
    expect(html).toContain('#3478d8');
    expect(html).toContain('#c48d52');
    expect(html).not.toContain('#8e44c9');
  });

  it('陣地のクッブは陣地名だけを出す', () => {
    const html = renderToStaticMarkup(<KubbIcons base={4} field={1} down={1} label="自陣" color="#e0662f" />);
    expect(textOf(html)).toBe('自陣');
    expect(ariaLabel(html)).toBe('自陣 ベース4・フィールド1・倒れた1');
  });
});

describe('陣地のクッブは見た目でベース・フィールド・倒れたを見分けられる (issue #311)', () => {
  const count = (html: string, id: string) => html.split(`data-testid="${id}"`).length - 1;

  it.each([
    [5, 0, 0],
    [3, 2, 0],
    [2, 3, 2],
    [0, 2, 3],
    [0, 0, 0],
  ])('ベース%i・フィールド%i・倒れた%i', (base, field, down) => {
    const html = renderToStaticMarkup(<KubbIcons base={base} field={field} down={down} label="自陣" color="#e0662f" />);
    expect(count(html, 'kubb-base')).toBe(base);
    expect(count(html, 'kubb-field')).toBe(field);
    expect(count(html, 'kubb-down')).toBe(down);
    // Only base kubbs stand on the baseline: the line is there exactly when there are base kubbs.
    expect(count(html, 'kubb-baseline')).toBe(base > 0 ? 1 : 0);
    const onLine = html.match(/data-testid="kubb-baseline"[\s\S]*?<\/div><\/div>/)?.[0] ?? '';
    expect(count(onLine, 'kubb-field') + count(onLine, 'kubb-down')).toBe(0);
    expect(textOf(html)).toBe('自陣');
  });

  it('立っているクッブは縦長、倒れたクッブは横に寝ている', () => {
    expect(KUBB_ICON.standing.height).toBeGreaterThan(KUBB_ICON.standing.width);
    expect(KUBB_ICON.lying.width).toBeGreaterThan(KUBB_ICON.lying.height);
  });
});

describe('残り投擲はカストピンナ棒アイコンの本数', () => {
  const count = (html: string, id: string) => html.split(`data-testid="${id}"`).length - 1;

  it.each([
    [6, 6],
    [4, 6],
    [1, 6],
    [0, 6],
    [2, 2],
  ])('残り%i/%i本: 残りと使用済みの本数が合う', (left, total) => {
    const html = renderToStaticMarkup(<BatonIcons left={left} total={total} color="#e0662f" />);
    expect(count(html, 'baton-left')).toBe(left);
    expect(count(html, 'baton-spent')).toBe(total - left);
  });

  it('残りの棒にはチーム色の帯が付く', () => {
    const html = renderToStaticMarkup(<BatonIcons left={2} total={3} color="#2f7fe0" />);
    expect(html.match(/47,\s*127,\s*224/g)).toHaveLength(2);
  });
});

describe('カストピンナの残数表示は投げた瞬間に消費される', () => {
  it('飛んでいる1本は残りから引く。判定後は二重に引かない', () => {
    expect(batonsLeftShown(6, false)).toBe(6);
    expect(batonsLeftShown(6, true)).toBe(5);
    // Once it settles the rules have counted it, so the display shows the counted number as it is.
    expect(batonsLeftShown(5, false)).toBe(5);
    expect(batonsLeftShown(0, true)).toBe(0);
  });
});
