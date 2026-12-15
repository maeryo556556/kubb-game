import type { Phase } from './Match';

/**
 * Whether ☰ or メニュー throws the match away for the title menu, rather than opening the menu over it (issue #296).
 * A match still going is paused under the menu, so ゲーム再開 can pick it up; a match played to its end has nothing to
 * go back to, and left under the menu its result card would show through behind it.
 */
export const menuLeavesMatch = (phase: Phase, inMatch: boolean): boolean => inMatch && phase === 'over';

/**
 * What the open menu shows: over a match still going, the pause menu (ゲーム再開・メニューに戻る); otherwise the online
 * lobby while it is open, else the title menu. Leaving a match, online or not, closes the lobby (issue #307), so
 * 「メニュー」 lands on the title menu; only entering a room again for a rematch or a reconnection opens it.
 */
export type MenuScreen = 'pause' | 'lobby' | 'title';
export const menuScreen = (resumable: boolean, lobbyOpen: boolean): MenuScreen =>
  resumable ? 'pause' : lobbyOpen ? 'lobby' : 'title';

/**
 * What 「メニューに戻る」 on the pause menu does with the match under it (issue #332): a match still going against the
 * computer or between two people on this device is kept, out of sight, for ▶ on the title menu to pick up again; an
 * online one leaves its room, as ever; one played to its end has nothing to go back to and is cleared (issue #296).
 */
export type LeaveMatch = 'keep' | 'leave';
export const leaveMatch = (mode: 'cpu' | 'versus' | 'online', phase: Phase): LeaveMatch =>
  mode !== 'online' && phase !== 'over' ? 'keep' : 'leave';
