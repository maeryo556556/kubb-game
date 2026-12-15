import { describe, expect, it } from '@jest/globals';

import { aimHint } from '../aimHint';

describe('aimHint (issue #306)', () => {
  it('言うことがない普通の狙いではヒントを出さない（空のピルを描かない）', () => {
    expect(aimHint({ pitchOpen: false, inkast: false, advanced: false })).toBeNull();
  });

  it.each([
    [{ pitchOpen: true, inkast: false, advanced: false }, '扇形を閉じると投げられます'],
    [{ pitchOpen: true, inkast: true, advanced: true }, '扇形を閉じると投げられます'],
    [{ pitchOpen: false, inkast: true, advanced: false }, '相手陣へ投げ入れる'],
    [{ pitchOpen: false, inkast: true, advanced: true }, '相手陣へ投げ入れる'],
    [{ pitchOpen: false, inkast: false, advanced: true }, '黄線から投げられる'],
  ])('%o では「%s」', (state, text) => {
    expect(aimHint(state)).toBe(text);
  });
});
