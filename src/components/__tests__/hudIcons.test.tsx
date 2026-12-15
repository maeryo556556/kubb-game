import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { BatonIcons, InkastIcons, KubbIcons } from '../HudIcons';

// Render through react-native-web, as the web build does, to read what the icons really show and say.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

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

  it('陣地のクッブは陣地名だけを出す', () => {
    const html = renderToStaticMarkup(<KubbIcons base={4} field={1} down={1} label="自陣" color="#e0662f" />);
    expect(textOf(html)).toBe('自陣');
    expect(ariaLabel(html)).toBe('自陣 5個');
  });
});
