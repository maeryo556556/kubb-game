import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { Squad } from '../characters';
import { favoriteActions, readFavorite, saveFavorite, sameSquad } from '../favorite';

// The device's storage, in memory: what favoriteFile reads and writes, on a phone or in a browser alike.
let mockKept: string | null = null;
jest.mock('../favoriteFile', () => ({
  readFavoriteFile: () => mockKept,
  writeFavoriteFile: (text: string) => void (mockKept = text),
}));

const A: Squad = ['papa', 'mama', 'kid', 'viking', 'lumberjack', 'robot'];
const B: Squad = ['witch', 'chef', 'rabbit', 'slugger', 'angel', 'macho'];

beforeEach(() => void (mockKept = null));

describe('the favorite team is mockKept on the device (issue #328)', () => {
  test('there is none until one is saved', () => {
    expect(readFavorite()).toBeNull();
  });

  test('a saved squad comes back as it was, throwing order and all', () => {
    const order: Squad = [...A].reverse();
    saveFavorite(order);
    expect(readFavorite()).toEqual(order);
  });

  test('saving again puts the new squad in place of the old: there is only one', () => {
    saveFavorite(A);
    saveFavorite(B);
    expect(readFavorite()).toEqual(B);
  });

  test('what is mockKept but is not a squad reads as none', () => {
    for (const bad of ['not json', '[]', JSON.stringify([...A.slice(0, 5), 'ghost']), JSON.stringify(A.slice(0, 5)), '{"a":1}']) {
      mockKept = bad;
      expect(readFavorite()).toBeNull();
    }
  });
});

describe('what the favorite buttons offer', () => {
  test('with no favorite: nothing to call back, and saving waits for a full squad', () => {
    expect(favoriteActions([], false, null)).toEqual({ canSave: false, saved: false, canRecall: false, hasFavorite: false });
    expect(favoriteActions(A.slice(0, 3), false, null).canSave).toBe(false);
    expect(favoriteActions(A, true, null)).toEqual({ canSave: true, saved: false, canRecall: false, hasFavorite: false });
  });

  test('with a favorite: it can be called back over an empty, part or other squad', () => {
    expect(favoriteActions([], false, A)).toMatchObject({ canRecall: true, hasFavorite: true, canSave: false });
    expect(favoriteActions(A.slice(0, 2), false, A).canRecall).toBe(true);
    expect(favoriteActions(B, true, A)).toEqual({ canSave: true, saved: false, canRecall: true, hasFavorite: true });
  });

  test('the favorite itself picked: the star is filled, with nothing to save or call back', () => {
    expect(favoriteActions(A, true, A)).toEqual({ canSave: false, saved: true, canRecall: false, hasFavorite: true });
  });

  test('the same members in another order are another team', () => {
    const order: Squad = [...A].reverse();
    expect(sameSquad(order, A)).toBe(false);
    expect(favoriteActions(order, true, A)).toMatchObject({ canSave: true, saved: false, canRecall: true });
  });
});
