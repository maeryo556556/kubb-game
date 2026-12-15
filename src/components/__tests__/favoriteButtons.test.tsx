import { describe, expect, it, jest } from '@jest/globals';
import { renderToStaticMarkup } from 'react-dom/server';

import { favoriteActions } from '../../game/favorite';
import type { Squad } from '../../game/characters';
import { FavoriteButtons } from '../FavoriteButtons';

// Render through react-native-web, as the web build does.
jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none };
});

const A: Squad = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
const html = (squad: Squad, favorite: Squad | null) =>
  renderToStaticMarkup(
    <FavoriteButtons {...favoriteActions(squad, squad.length === 6, favorite)} onSave={() => {}} onRecall={() => {}} />,
  );
/** The button with `testId`, as markup, or undefined if it is not there. */
const button = (markup: string, testId: string) => markup.match(new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`))?.[0];

describe('FavoriteButtons (issue #328)', () => {
  it('says nothing in words: icons only', () => {
    expect(html(A, A).replace(/<[^>]+>/g, '')).toBe('');
  });

  it('without a favorite, shows no button to call one back', () => {
    const markup = html([], null);
    expect(button(markup, 'favorite-recall')).toBeUndefined();
    expect(button(markup, 'favorite-save')).toContain('aria-disabled="true"');
  });

  it('with a favorite, calls it back from an empty squad; saving waits for a full one', () => {
    const markup = html([], A);
    expect(button(markup, 'favorite-recall')).not.toContain('aria-disabled="true"');
    expect(button(markup, 'favorite-save')).toContain('aria-disabled="true"');
  });

  it('a full squad that is not the favorite can be saved over it', () => {
    const markup = html(['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'], A);
    expect(button(markup, 'favorite-save')).toContain('aria-label="お気に入りに保存"');
    expect(button(markup, 'favorite-save')).not.toContain('aria-disabled="true"');
  });

  it('the favorite itself picked shows as saved', () => {
    expect(button(html(A, A), 'favorite-save')).toContain('aria-label="お気に入りに保存済み"');
  });
});
