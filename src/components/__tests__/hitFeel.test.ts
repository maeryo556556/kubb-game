// Issue #233: hit stop, screen shake and hit marks, worked out from the impacts of a baton throw.
import { describe, expect, test } from '@jest/globals';

import type { Impact } from '../../game/KubbWorld';
import { FRAME_S, HIT_MARK, HitStop, Shake, hitStopFrames, kickOf, markLook } from '../hitFeel';

const strike = (piece: 'kubb' | 'king', struck = 1, strength = 0.8): Impact => ({
  kind: 'strike',
  piece,
  at: { x: 0, y: 0, z: 0 },
  strength,
  struck,
});
const down = (kubbs: number, kingFell = false): Impact => ({ kind: 'down', kubbs, kingFell });

describe('hit stop frames', () => {
  test('every hit stops the picture 2 to 6 frames', () => {
    const impacts = [strike('kubb', 1, 0.05), strike('kubb'), strike('kubb', 9), strike('king'), down(2), down(10), down(0, true)];
    for (const e of impacts) {
      expect(hitStopFrames(e)).toBeGreaterThanOrEqual(2);
      expect(hitStopFrames(e)).toBeLessThanOrEqual(6);
    }
  });

  test('longer the more the baton strikes and fells, longest for the king', () => {
    expect(hitStopFrames(strike('kubb', 1, 0.05))).toBeLessThan(hitStopFrames(strike('kubb')));
    expect(hitStopFrames(strike('kubb', 2))).toBeGreaterThan(hitStopFrames(strike('kubb', 1)));
    expect(hitStopFrames(down(3))).toBeGreaterThan(hitStopFrames(down(2)));
    expect(hitStopFrames(strike('king'))).toBe(6);
    expect(hitStopFrames(down(1, true))).toBe(6);
  });

  test('a single kubb going down adds no stop to the one its strike made', () => {
    expect(hitStopFrames(down(1))).toBe(0);
  });
});

describe('HitStop', () => {
  /** Which of the frames drawn at `times` hold still. */
  const held = (stop: HitStop, times: number[]) => times.map((t) => stop.holds(t));

  test('stops for the frames asked, then lets the picture go', () => {
    const stop = new HitStop();
    expect(stop.holds(9)).toBe(false);
    stop.request(3, 10);
    expect(held(stop, [10, 10 + FRAME_S, 10 + 2.9 * FRAME_S, 10 + 3.1 * FRAME_S])).toEqual([true, true, true, false]);
  });

  test('a frame slower than the stop still holds once', () => {
    const stop = new HitStop();
    stop.request(3, 0);
    expect(held(stop, [0.1, 0.12])).toEqual([true, false]);
  });

  test('stops asked for together hold no longer than 8 frames', () => {
    const stop = new HitStop();
    stop.request(6, 0);
    stop.request(6, 5 * FRAME_S);
    expect(held(stop, [0, 7.9 * FRAME_S, 8.1 * FRAME_S])).toEqual([true, true, false]);
  });

  test('a stop asked for right after one ends is skipped, so the throw never stutters', () => {
    const stop = new HitStop();
    stop.request(3, 0);
    expect(held(stop, [0, 3.5 * FRAME_S])).toEqual([true, false]);
    stop.request(3, 4 * FRAME_S);
    expect(stop.holds(4 * FRAME_S)).toBe(false);
    stop.request(3, 7 * FRAME_S);
    expect(stop.holds(7 * FRAME_S)).toBe(true);
  });
});

describe('screen shake', () => {
  test('only for more than one kubb, or the king, going down; harder for more, hardest for the king', () => {
    expect(kickOf(strike('kubb'))).toBeNull();
    expect(kickOf(strike('king'))).toBeNull();
    expect(kickOf(down(1))).toBeNull();
    expect(kickOf(down(3))!.size).toBeGreaterThan(kickOf(down(2))!.size);
    expect(kickOf(down(1, true))!.size).toBeGreaterThan(kickOf(down(10))!.size);
  });

  test('strongest at first, dying away to nothing, and never more than 5 cm', () => {
    const shake = new Shake();
    const kick = kickOf(down(1, true))!;
    shake.start(kick, 0);
    const out = { x: 0, y: 0 };
    const reach = (from: number, to: number) => {
      let most = 0;
      for (let t = from; t < to; t += 0.001) {
        shake.offset(t, out);
        most = Math.max(most, Math.hypot(out.x, out.y));
      }
      return most;
    };
    expect(reach(0, 0.05)).toBeLessThanOrEqual(0.05 * Math.hypot(1, 0.7));
    expect(reach(0, 0.1)).toBeGreaterThan(reach(0.2, 0.3));
    expect(reach(0.2, 0.3)).toBeGreaterThan(reach(0.35, kick.seconds));
    expect(shake.offset(kick.seconds, out)).toEqual({ x: 0, y: 0 });
  });

  test('a softer kick does not cut short a harder shake', () => {
    const shake = new Shake();
    shake.start(kickOf(down(1, true))!, 0);
    shake.start(kickOf(down(2))!, 0.01);
    expect(shake.offset(0.4, { x: 0, y: 0 }).x).not.toBe(0);
  });
});

describe('hit marks', () => {
  test('come and go within a third of a second, growing as they fade', () => {
    for (const piece of ['kubb', 'king'] as const) {
      const { seconds, radius } = HIT_MARK[piece];
      expect(seconds).toBeLessThanOrEqual(0.3);
      const start = markLook(piece, 1, 0)!;
      const later = markLook(piece, 1, seconds * 0.8)!;
      expect(later.ring).toBeGreaterThan(start.ring);
      expect(later.opacity).toBeLessThan(start.opacity);
      expect(start.opacity).toBe(1);
      expect(Math.max(later.ring, later.sparks)).toBeLessThanOrEqual(radius);
      expect(markLook(piece, 1, seconds)).toBeNull();
    }
  });

  test('a softer strike makes a smaller mark', () => {
    expect(markLook('kubb', 0.1, 0.1)!.ring).toBeLessThan(markLook('kubb', 1, 0.1)!.ring);
  });
});
