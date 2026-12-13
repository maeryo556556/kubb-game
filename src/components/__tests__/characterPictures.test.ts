import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';

import { CHARACTER_LIST } from '../../game/characters';

/** Jest stands every bundled image in as the same module, so each is given an address of its own here. */
jest.mock('expo-asset', () => {
  let served = 0;
  return {
    Asset: {
      loadAsync: async (files: number[]) =>
        files.map(() => ({ uri: `/assets/picture-${(served += 1)}.png` })),
    },
  };
});

function load(prefetch: typeof import('react-native').Image.prefetch) {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports -- a module loaded afresh is reached by `require` alone */
  const { Image }: typeof import('react-native') = require('react-native');
  const spy = jest.spyOn(Image, 'prefetch').mockImplementation(prefetch);
  const fresh: typeof import('../characterPictures') = require('../characterPictures');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { ...fresh, spy };
}

describe('character pictures (issue #267)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('runs on the web', () => {
    expect(Platform.OS).toBe('web');
  });

  it('prefetches every icon from the address its card draws it by', async () => {
    const { characterPicture, loadCharacterPictures, spy } = load(async () => true);
    await loadCharacterPictures();
    const drawn = CHARACTER_LIST.map((c) => (characterPicture(c.id) as { uri: string }).uri);
    expect(new Set(drawn).size).toBe(CHARACTER_LIST.length);
    expect(spy.mock.calls.map(([uri]) => uri).sort()).toEqual([...drawn].sort());
  });

  it('still lets the game start when a picture fails to load', async () => {
    const { loadCharacterPictures } = load(async () => {
      throw new Error('offline');
    });
    await expect(loadCharacterPictures()).resolves.toBeUndefined();
  });
});
