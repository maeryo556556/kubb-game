// Issue #233: what makes a baton's hit felt, worked out from the impacts KubbWorld reports. Only the picture is
// touched: the physics is held back during a hit stop, never changed, so every throw plays out as it would without.

import type { Impact } from '../game/KubbWorld';
import type { PieceKind } from '../game/court';

/** One frame at the 60 fps the game is drawn at, s. Hit stops are counted in these frames. */
export const FRAME_S = 1 / 60;

/**
 * Hit stop, in frames. A baton striking a kubb stops the picture `kubb` frames, one more for each further piece it
 * strikes in the same throw up to `kubbMost`, and only `glancing` for a touch softer than `glancingBelow`; striking
 * the king stops it `king`. When the second or a later kubb of a throw goes down the picture stops again, two frames
 * more than the kubbs down so far, up to `downMost`; the king going down stops it `king`.
 */
export const HIT_STOP = { glancing: 2, glancingBelow: 0.15, kubb: 3, kubbMost: 5, king: 6, downMost: 6 } as const;
/** The longest a run of hit stops holds the picture, frames, and how long after one ends no new one starts, s. */
const LONGEST_STOP_FRAMES = 8;
const REST_AFTER_STOP_S = 3 * FRAME_S;

/** How many frames `impact` stops the picture for; 0 for none. */
export function hitStopFrames(impact: Impact): number {
  if (impact.kind === 'strike') {
    if (impact.piece === 'king') return HIT_STOP.king;
    if (impact.strength < HIT_STOP.glancingBelow) return HIT_STOP.glancing;
    return Math.min(HIT_STOP.kubbMost, HIT_STOP.kubb + impact.struck - 1);
  }
  if (impact.kingFell) return HIT_STOP.king;
  return impact.kubbs >= 2 ? Math.min(HIT_STOP.downMost, impact.kubbs + 2) : 0;
}

/** When the picture stands still for a hit. Times are the frame clock's, s. */
export class HitStop {
  private since = -Infinity;
  private until = -Infinity;
  /** A stop was asked for and no frame has been held for it yet. */
  private owed = false;

  /**
   * Stops the picture `frames` frames from `now`. Asked again while stopped, the stop lasts until the later of the
   * two ends, but never more than LONGEST_STOP_FRAMES from its start; asked just after one ends, it is ignored, so
   * stops in quick succession never make the throw stutter.
   */
  request(frames: number, now: number): void {
    if (frames <= 0) return;
    if (now < this.until) {
      this.until = Math.min(Math.max(this.until, now + frames * FRAME_S), this.since + LONGEST_STOP_FRAMES * FRAME_S);
      return;
    }
    if (now < this.until + REST_AFTER_STOP_S) return;
    this.since = now;
    this.until = now + frames * FRAME_S;
    this.owed = true;
  }

  /**
   * Whether the frame drawn at `now` holds the picture still; ask once a frame. A stop holds at least one frame, so
   * a frame slower than the stop does not swallow it.
   */
  holds(now: number): boolean {
    const owed = this.owed;
    this.owed = false;
    return owed || now < this.until;
  }
}

/** A screen shake: how far the view moves at first, m, and for how long it shakes, s. */
export interface Kick {
  size: number;
  seconds: number;
}

/**
 * The view shakes only when a throw fells more than one kubb, or the king: harder the more go down, hardest for
 * the king. The camera is about 3 m from what it follows, so 0.02 m moves the picture about 0.4°.
 */
export function kickOf(impact: Impact): Kick | null {
  if (impact.kind !== 'down') return null;
  if (impact.kingFell) return { size: 0.05, seconds: 0.45 };
  if (impact.kubbs < 2) return null;
  return { size: 0.02 + 0.01 * (Math.min(impact.kubbs, 4) - 2), seconds: 0.35 };
}

/** Shake frequencies across and up the screen, Hz: different, so the view does not swing along one line. */
const SHAKE_HZ = { x: 23, y: 17 } as const;

/** The view's shake: strongest the moment it is kicked, dying away to nothing. Times are the frame clock's, s. */
export class Shake {
  private kick: Kick = { size: 0, seconds: 1 };
  private since = -Infinity;

  /** Shakes the view from `now`, unless it is already shaking harder than `kick` would. */
  start(kick: Kick, now: number): void {
    if (this.envelope(now) * this.kick.size > kick.size) return;
    this.kick = kick;
    this.since = now;
  }

  /** How far the view is moved at `now`, m, across and up the screen. */
  offset(now: number, out: { x: number; y: number }): { x: number; y: number } {
    const size = this.kick.size * this.envelope(now);
    if (size === 0) {
      out.x = 0;
      out.y = 0;
      return out;
    }
    const t = now - this.since;
    out.x = size * Math.cos(2 * Math.PI * SHAKE_HZ.x * t);
    out.y = size * 0.7 * Math.sin(2 * Math.PI * SHAKE_HZ.y * t + 1.3);
    return out;
  }

  /** 1 the moment it is kicked, falling quadratically to 0 at its end. */
  private envelope(now: number): number {
    const p = (now - this.since) / this.kick.seconds;
    return p < 0 || p >= 1 ? 0 : (1 - p) ** 2;
  }
}

/** How long a hit mark is shown, s, and its outer radius at full size, m: a kubb is 7 cm wide. */
export const HIT_MARK = {
  kubb: { seconds: 0.2, radius: 0.16 },
  king: { seconds: 0.28, radius: 0.22 },
} as const;

export interface MarkLook {
  /** Scale of the shock ring and of the sparks, as shares of the mark's radius. */
  ring: number;
  sparks: number;
  opacity: number;
}

/** A hit mark `age` s after it appeared on a `piece` struck at `strength`, or null once it is gone. */
export function markLook(piece: PieceKind, strength: number, age: number): MarkLook | null {
  const { seconds, radius } = HIT_MARK[piece];
  const p = age / seconds;
  if (p < 0 || p >= 1) return null;
  const grow = 1 - (1 - p) ** 3;
  const size = radius * (0.7 + 0.3 * Math.min(1, Math.max(0, strength)));
  return { ring: size * (0.35 + 0.65 * grow), sparks: size * (0.6 + 0.4 * grow), opacity: 1 - p * p };
}
