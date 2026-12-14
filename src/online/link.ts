// The share URL in the address bar (issue #283): on the web, a page opened from `…/?room=ABC234` goes straight to
// that room. A native build opens no URLs yet, so it has no code to start from.

import { Platform } from 'react-native';

import { DEFAULT_SHARE_BASE } from './config';
import { ROOM_QUERY_KEY, RoomCode, roomCodeFromUrl, roomShareUrl } from './roomCode';

const onWeb = Platform.OS === 'web' && typeof window !== 'undefined';

/** The room code the page was opened with, if any. */
export function launchRoomCode(): RoomCode | null {
  return onWeb ? roomCodeFromUrl(window.location.href) : null;
}

/** The URL that opens room `code`: this page on the web, the GitHub Pages build elsewhere. */
export function shareUrlFor(code: RoomCode): string {
  return roomShareUrl(onWeb ? window.location.origin + window.location.pathname : DEFAULT_SHARE_BASE, code);
}

/** Puts room `code` in the address bar, or takes it out with null, so a reload comes back to the room (or not). */
export function showRoomInAddress(code: RoomCode | null): void {
  if (!onWeb) return;
  const url = new URL(window.location.href);
  if (code) url.searchParams.set(ROOM_QUERY_KEY, code);
  else url.searchParams.delete(ROOM_QUERY_KEY);
  window.history.replaceState(window.history.state, '', url.toString());
}
