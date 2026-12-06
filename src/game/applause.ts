// Issue #98: the opponent team's watchers applaud a hit (issue #113 has just a few of them watch). Looks only:
// none of it takes part in the physics or the rules.

import type { Hit } from './rules';

/**
 * How the watching team applauds: `seconds` in all, raising the hands over `rise` s, clapping `claps`
 * times, then lowering them over `fall` s back to standing with arms folded.
 */
export const APPLAUSE = { seconds: 1.5, rise: 0.2, fall: 0.3, claps: 5 } as const;

/** Whether `hit` is worth applause: kubbs that stay down, or the king felled to win. */
export function applauds(hit: Hit | null): boolean {
  if (!hit) return false;
  switch (hit.kind) {
    case 'single':
    case 'multi':
      return true;
    case 'king':
      return hit.legal;
    case 'restand':
      return false;
  }
}

/** Where applauding arms are: `lift` 0 folded to 1 held out in front, `closed` 0 hands apart to 1 together. */
export interface ApplausePose {
  lift: number;
  closed: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** The arms `since` seconds into the applause; null before it starts or once it is over, arms folded as usual. */
export function applausePose(since: number): ApplausePose | null {
  if (since < 0 || since >= APPLAUSE.seconds) return null;
  const { seconds, rise, fall, claps } = APPLAUSE;
  const lift = smooth(clamp01(Math.min(since / rise, (seconds - since) / fall)));
  // The hands meet `claps` times while held up, starting and ending apart.
  const t = clamp01((since - rise) / (seconds - rise - fall));
  const closed = (1 - Math.cos(2 * Math.PI * claps * t)) / 2;
  return { lift, closed };
}
