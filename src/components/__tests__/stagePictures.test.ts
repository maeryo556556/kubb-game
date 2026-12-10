import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Image, Platform } from 'react-native';

import { STAGE_LIST } from '../../game/stages';

/** Jest stands every bundled image in as the same module, so each is given an address of its own here. */
jest.mock('expo-asset', () => {
  let served = 0;
  return { Asset: { fromModule: () => ({ uri: `/assets/picture-${(served += 1)}.jpg` }) } };
});

/**
 * The module loaded afresh, so it starts with nothing loaded, with the web `Image.prefetch` it calls
 * answering as `prefetch` does.
 */
function load(prefetch: typeof Image.prefetch) {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports -- a module loaded afresh is reached by `require` alone */
  const { Image: image }: typeof import('react-native') = require('react-native');
  const spy = jest.spyOn(image, 'prefetch').mockImplementation(prefetch);
  const fresh: typeof import('../stagePictures') = require('../stagePictures');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { ...fresh, prefetch: spy };
}

describe('stage pictures (issue #229)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('runs on the web', () => {
    expect(Platform.OS).toBe('web');
  });

  it('prefetches every card picture from the address its card draws it by', async () => {
    const { STAGE_PICTURES, loadStagePictures, prefetch } = load(async () => true);
    await loadStagePictures();
    const drawn = STAGE_LIST.map((s) => (STAGE_PICTURES[s.id] as { uri: string }).uri);
    expect(new Set(drawn).size).toBe(STAGE_LIST.length);
    expect(prefetch.mock.calls.map(([uri]) => uri).sort()).toEqual([...drawn].sort());
  });

  it('prefetches them once however often it is asked', async () => {
    const { loadStagePictures, prefetch } = load(async () => true);
    await Promise.all([loadStagePictures(), loadStagePictures()]);
    await loadStagePictures();
    expect(prefetch).toHaveBeenCalledTimes(STAGE_LIST.length);
  });

  it('still lets the game start when a picture fails to load', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { loadStagePictures } = load(async () => {
      throw new Error('offline');
    });
    await expect(loadStagePictures()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(STAGE_LIST.length);
  });
});
