import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { THROW_KIND, ThrowKindBanner } from '../ThrowKindBanner';

// Render through react-native-web, as the web build does, to read the text the banner really shows.
jest.mock('react-native', () => jest.requireActual('react-native-web'));

/** All the text in `html`, tags stripped. */
const textOf = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '');

describe('ThrowKindBanner', () => {
  it.each(['baton', 'inkast'] as const)('%s の帯は投擲の名前だけで、本数・個数を出さない (issues #295, #309)', (kind) => {
    const text = textOf(renderToStaticMarkup(<ThrowKindBanner kind={kind} />));
    expect(text).toBe(THROW_KIND[kind].title);
    expect(text).not.toMatch(/\d|本|個/);
  });
});
