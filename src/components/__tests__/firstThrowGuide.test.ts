import { describe, expect, it, jest } from '@jest/globals';

import { firstThrowGuideShown } from '../FirstThrowGuide';

jest.mock('react-native-svg', () => {
  const none = () => null;
  return { __esModule: true, default: none, Svg: none, Path: none, Circle: none, Ellipse: none, Rect: none };
});

const aiming = { done: false, canThrow: true, inkast: false, practice: false, pitchOpen: false };

describe('初回投擲ガイド', () => {
  it('試合で最初のカストピンナを狙う間だけ出る', () => {
    expect(firstThrowGuideShown(aiming)).toBe(true);
  });

  it('一度投げたら二度と出ない', () => {
    expect(firstThrowGuideShown({ ...aiming, done: true })).toBe(false);
  });

  it('インカスト・練習・射角ファン表示中・投げられない間は出ない', () => {
    expect(firstThrowGuideShown({ ...aiming, inkast: true })).toBe(false);
    expect(firstThrowGuideShown({ ...aiming, practice: true })).toBe(false);
    expect(firstThrowGuideShown({ ...aiming, pitchOpen: true })).toBe(false);
    expect(firstThrowGuideShown({ ...aiming, canThrow: false })).toBe(false);
  });
});
