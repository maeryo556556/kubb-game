import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { THROW_KIND, ThrowKindBanner } from '../ThrowKindBanner';

// Render through react-native-web, as the web build does, to read the text the banner really shows.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

/** All the text in `html`, tags stripped. */
const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '');

describe('ThrowKindBanner', () => {
  it.each([0, 1, 6])('カストピンナ投擲は本数を出さない（残り%i個のインカストがあっても）(issue #295)', (inkastLeft) => {
    const text = textOf(renderToStaticMarkup(<ThrowKindBanner kind="baton" inkastLeft={inkastLeft} />));
    expect(text).toBe(THROW_KIND.baton.title);
    expect(text).not.toMatch(/\d|本/);
  });

  it('インカストは残りの個数を出す', () => {
    const text = textOf(renderToStaticMarkup(<ThrowKindBanner kind="inkast" inkastLeft={3} />));
    expect(text).toBe(`${THROW_KIND.inkast.title}  残り 3個`);
  });
});
