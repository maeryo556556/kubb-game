import { describe, expect, it } from '@jest/globals';

import { faceCrop } from '../CharacterIcon';

describe('face crop of a small character icon (issue #281)', () => {
  it.each([22, 26, 30, 40])('fills a %ipx icon to its edges, the picture zoomed in', (size) => {
    const { picture, left, top } = faceCrop(size);
    expect(picture).toBeGreaterThan(size);
    expect(left).toBeLessThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(0);
    expect(left + picture).toBeGreaterThanOrEqual(size);
    expect(top + picture).toBeGreaterThanOrEqual(size);
  });

  it('puts the face, a little above the middle of the picture, at the middle of the icon', () => {
    const size = 40;
    const { picture, left, top } = faceCrop(size);
    expect(left + picture / 2).toBeCloseTo(size / 2);
    expect(top + picture / 2).toBeGreaterThan(size / 2);
  });
});
