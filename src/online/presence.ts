// Whether the other player is still connected (issue #283). Each device writes its own lastSeen every HEARTBEAT_MS
// while it is in the room. The two devices' clocks need not agree, so the other side's lastSeen is never compared
// with this device's clock: what counts is when this device last saw it change.

import type { RoomStatus } from './room';

/** How often a device in a room writes its heartbeat. */
export const HEARTBEAT_MS = 10_000;
/** Without a new heartbeat for this long the other player shows as away: three beats missed. */
export const AWAY_MS = 3 * HEARTBEAT_MS + 5_000;

/** The other side's last heartbeat as read, and when this device saw it change, by this device's clock. */
export interface SeenTrack {
  seen: number | null;
  at: number;
}

/** A track started on entering the room: the other side has a fresh AWAY_MS to show up. */
export const startTrack = (seen: number | null, now: number): SeenTrack => ({ seen, at: now });

/** The track after reading `seen` at `now`: restarted if it moved, else as it was. */
export const trackSeen = (track: SeenTrack, seen: number | null, now: number): SeenTrack =>
  seen === track.seen ? track : { seen, at: now };

export const isAway = (track: SeenTrack, now: number): boolean => now - track.at > AWAY_MS;

/** The other player as this device sees them: here, gone quiet (a reload, a dropped network), or out of the room. */
export type Peer = 'here' | 'away' | 'left';

/** Where the other player is, from the room (closed: they left) and when their heartbeat last moved. */
export function peerOf(status: RoomStatus, track: SeenTrack | null, now: number): Peer {
  if (status === 'abandoned') return 'left';
  return track !== null && isAway(track, now) ? 'away' : 'here';
}
