import type { Phase } from './Match';

/**
 * Whether ☰ or メニュー throws the match away for the title menu, rather than opening the menu over it (issue #296).
 * A match still going is paused under the menu, so ゲーム再開 can pick it up; a match played to its end has nothing to
 * go back to, and left under the menu its result card would show through behind it.
 */
export const menuLeavesMatch = (phase: Phase, inMatch: boolean): boolean => inMatch && phase === 'over';
