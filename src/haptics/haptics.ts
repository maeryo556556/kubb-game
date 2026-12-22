// The buzz in the hand (expo-haptics), beside the tap sound: a button answers the finger, a throw leaves it,
// and a hit lands in it, stronger the more it felled. The settings' 振動 switch silences all of it. A device
// that refuses — no motor, a browser without one — simply does not buzz; nothing here may break a throw.

import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';

import { getSettings } from '../audio/sound';
import type { Hit } from '../game/rules';

/** What one buzz feels like, strongest last within each kind. */
export type Buzz =
  | { kind: 'selection' }
  | { kind: 'impact'; style: 'light' | 'medium' | 'heavy' }
  | { kind: 'notification'; type: 'success' | 'warning' | 'error' };

const IMPACT = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
  heavy: Haptics.ImpactFeedbackStyle.Heavy,
} as const;
const NOTIFICATION = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
  error: Haptics.NotificationFeedbackType.Error,
} as const;

/** Buzzes `buzz`, unless the player switched the buzz off. */
export function buzz(buzz: Buzz): void {
  if (!getSettings().hapticsOn) return;
  try {
    const done =
      buzz.kind === 'selection'
        ? Haptics.selectionAsync()
        : buzz.kind === 'impact'
          ? Haptics.impactAsync(IMPACT[buzz.style])
          : Haptics.notificationAsync(NOTIFICATION[buzz.type]);
    done.catch(() => {});
  } catch {
    // No motor to buzz with: the game goes on without it.
  }
}

/** A button answering the finger, as its tap sounds. */
export function tapBuzz(): void {
  buzz({ kind: 'selection' });
}

/** A throw leaving the hand: a baton firmer than a kubb thrown in. */
export function releaseBuzz(inkast: boolean): void {
  buzz({ kind: 'impact', style: inkast ? 'light' : 'medium' });
}

/**
 * The buzz for a settled throw's `hit`, or null for none. Only the player's own throws buzz as hits — the
 * computer's or the other device's feats are watched, not felt — except a king falling either way, which is
 * the match ending in the hand: success for a legal king of one's own, error for one's own foul, and a heavy
 * thud when the other side fells it.
 */
export function hitBuzz(hit: Hit | null, ownThrow: boolean): Buzz | null {
  if (!hit) return null;
  if (hit.kind === 'king') {
    if (!ownThrow) return { kind: 'impact', style: 'heavy' };
    return { kind: 'notification', type: hit.legal ? 'success' : 'error' };
  }
  if (!ownThrow) return null;
  if (hit.kind === 'restand') return { kind: 'notification', type: 'warning' };
  if (hit.kind === 'multi') return { kind: 'impact', style: hit.count >= 3 ? 'heavy' : 'medium' };
  return { kind: 'impact', style: 'light' };
}

/**
 * Buzzes each new `hit` as it settles. `key` tells one hit from the next — the match's version, which moves
 * on every change — so a re-render, or the same hit restored from the room, does not buzz twice.
 */
export function useHitBuzz(hit: Hit | null, ownThrow: boolean, key: number): void {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!hit || last.current === key) return;
    last.current = key;
    const b = hitBuzz(hit, ownThrow);
    if (b) buzz(b);
  }, [hit, ownThrow, key]);
}
