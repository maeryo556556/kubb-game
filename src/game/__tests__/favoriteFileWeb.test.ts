import { afterEach, expect, test } from '@jest/globals';

import { readFavoriteFile, writeFavoriteFile } from '../favoriteFile.web';

// The browser's storage, as the web build keeps the favorite team in it (issue #328).
const store = new Map<string, string>();
const g = globalThis as { localStorage?: unknown };

afterEach(() => {
  store.clear();
  delete g.localStorage;
});

test('the web build keeps the favorite in the browser, under a key of its own', () => {
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  expect(readFavoriteFile()).toBeNull();
  writeFavoriteFile('["papa"]');
  expect(readFavoriteFile()).toBe('["papa"]');
  expect([...store.keys()]).toEqual(['kubb-game.favorite-team']);
});

test('storage that cannot be used (private browsing) neither throws nor keeps anything', () => {
  g.localStorage = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    },
  };
  expect(() => writeFavoriteFile('x')).not.toThrow();
  expect(readFavoriteFile()).toBeNull();
});
