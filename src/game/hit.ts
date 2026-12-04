import { PIECES } from './court';

export interface Knocked {
  kubbs: number;
  king: boolean;
}

export const TARGET_KUBBS = PIECES.filter((p) => p.kind === 'kubb' && p.side === 'target').length;

/** What a single throw achieved, judged once the baton has come to rest. */
export type Hit =
  | { kind: 'single' }
  | { kind: 'multi'; count: number }
  /** `legal` is true only when every target kubb was already down before this throw. */
  | { kind: 'king'; legal: boolean; kubbs: number };

/** Compares the knocked state before and after a throw. Returns null when nothing new fell. */
export function classifyHit(before: Knocked, after: Knocked): Hit | null {
  const kubbs = Math.max(0, after.kubbs - before.kubbs);
  if (after.king && !before.king) {
    return { kind: 'king', legal: before.kubbs >= TARGET_KUBBS, kubbs };
  }
  if (kubbs >= 2) return { kind: 'multi', count: kubbs };
  if (kubbs === 1) return { kind: 'single' };
  return null;
}
