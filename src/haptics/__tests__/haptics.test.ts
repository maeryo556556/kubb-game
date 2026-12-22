import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { buzz, hitBuzz, releaseBuzz, tapBuzz } from '../haptics';

const mockCalls: string[] = [];
let mockHapticsOn = true;

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  selectionAsync: async () => void mockCalls.push('selection'),
  impactAsync: async (style: string) => void mockCalls.push(`impact:${style}`),
  notificationAsync: async (type: string) => void mockCalls.push(`notification:${type}`),
}));
jest.mock('../../audio/sound', () => ({ getSettings: () => ({ hapticsOn: mockHapticsOn }) }));

beforeEach(() => {
  mockCalls.length = 0;
  mockHapticsOn = true;
});

describe('the buzz in the hand', () => {
  it('taps tick, batons leave firmer than kubbs thrown in', () => {
    tapBuzz();
    releaseBuzz(false);
    releaseBuzz(true);
    expect(mockCalls).toEqual(['selection', 'impact:medium', 'impact:light']);
  });

  it('the 振動 switch silences everything', () => {
    mockHapticsOn = false;
    tapBuzz();
    releaseBuzz(false);
    buzz({ kind: 'notification', type: 'success' });
    expect(mockCalls).toEqual([]);
  });

  it('a hit buzzes stronger the more it felled', () => {
    expect(hitBuzz(null, true)).toBeNull();
    expect(hitBuzz({ kind: 'single' }, true)).toEqual({ kind: 'impact', style: 'light' });
    expect(hitBuzz({ kind: 'multi', count: 2, cleared: false }, true)).toEqual({ kind: 'impact', style: 'medium' });
    expect(hitBuzz({ kind: 'multi', count: 4, cleared: true }, true)).toEqual({ kind: 'impact', style: 'heavy' });
    expect(hitBuzz({ kind: 'restand' }, true)).toEqual({ kind: 'notification', type: 'warning' });
  });

  it("the other side's hits are watched, not felt — except the king falling", () => {
    expect(hitBuzz({ kind: 'multi', count: 3, cleared: false }, false)).toBeNull();
    expect(hitBuzz({ kind: 'single' }, false)).toBeNull();
    expect(hitBuzz({ kind: 'king', legal: true }, false)).toEqual({ kind: 'impact', style: 'heavy' });
  });

  it("one's own king is success, one's own foul is error", () => {
    expect(hitBuzz({ kind: 'king', legal: true }, true)).toEqual({ kind: 'notification', type: 'success' });
    expect(hitBuzz({ kind: 'king', legal: false }, true)).toEqual({ kind: 'notification', type: 'error' });
  });
});
