import { describe, expect, test } from '@jest/globals';

import { AWAY_MS, HEARTBEAT_MS, isAway, startTrack, trackSeen } from '../presence';

const T0 = 1_000_000;

describe('the other player', () => {
  test('is here while their heartbeat keeps changing', () => {
    let track = startTrack(5, T0);
    for (let i = 1; i <= 10; i++) {
      const now = T0 + i * HEARTBEAT_MS;
      track = trackSeen(track, 5 + i, now);
      expect(isAway(track, now)).toBe(false);
    }
  });

  test('is away once their heartbeat stops for AWAY_MS, and back with the next one', () => {
    const track = trackSeen(startTrack(5, T0), 5, T0 + HEARTBEAT_MS);
    expect(isAway(track, T0 + AWAY_MS)).toBe(false);
    expect(isAway(track, T0 + AWAY_MS + 1)).toBe(true);
    expect(isAway(trackSeen(track, 6, T0 + AWAY_MS + 2), T0 + AWAY_MS + 2)).toBe(false);
  });

  test('is judged by this device’s clock only, however far theirs is off', () => {
    // Their clock is an hour behind: a beat that moves still counts as fresh.
    const track = trackSeen(startTrack(T0 - 3_600_000, T0), T0 - 3_600_000 + HEARTBEAT_MS, T0 + HEARTBEAT_MS);
    expect(isAway(track, T0 + HEARTBEAT_MS)).toBe(false);
  });

  test('who has not beaten yet gets AWAY_MS from entering', () => {
    const track = startTrack(null, T0);
    expect(isAway(track, T0 + AWAY_MS)).toBe(false);
    expect(isAway(track, T0 + AWAY_MS + 1)).toBe(true);
  });

  test('misses three beats before showing as away', () => {
    expect(AWAY_MS).toBeGreaterThan(3 * HEARTBEAT_MS);
  });
});
