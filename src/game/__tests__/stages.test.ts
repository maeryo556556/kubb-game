import { describe, expect, it } from '@jest/globals';

import { STAGES, stageName } from '../stages';

describe('stageName', () => {
  it('follows the place with its country in English, as 「… in Japan」', () => {
    expect(stageName(STAGES.tachikawa)).toBe('立川・昭和記念公園 in Japan');
    expect(stageName(STAGES.gotland)).toBe('ゴットランド・フォーレ島 in Sweden');
    expect(stageName(STAGES.snowfield)).toBe('リレハンメル in Norway');
    expect(stageName(STAGES.garden)).toBe('金沢・兼六園 in Japan');
  });
});
