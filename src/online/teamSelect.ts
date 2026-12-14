// Team select in an online room (issue #283, stage 2): each player picks their own squad, the other sees it as it is
// shared, and the match starts once both are ready. Pure: firebase.ts writes what these return, and firestore.rules
// holds every write to the same rules (validSquad, ownSide and startMatch there).
//
// A side goes picking → picked → ready:
//   picking … no squad shared (teams[seat] is null), or one being changed: the editor clears it while open
//   picked  … a full squad shared, not ready
//   ready   … a full squad, ready. Changing the squad always clears ready, so ready always means "this squad".
// When the second side goes ready, the same write starts the match: status playing, the first seat to throw.

import { CHARACTER_IDS, CharacterId, SQUAD_SIZE, Squad } from '../game/characters';
import { Room, Seat, otherSeat } from './room';

const KNOWN = new Set<string>(CHARACTER_IDS);

/** `v` as a squad the match can be played with: SQUAD_SIZE known characters, none twice. Null if it is not one. */
export function parseSquad(v: unknown): Squad | null {
  if (!Array.isArray(v) || v.length !== SQUAD_SIZE) return null;
  if (!v.every((id): id is CharacterId => typeof id === 'string' && KNOWN.has(id))) return null;
  return new Set(v).size === v.length ? v : null;
}

export type SideState = 'absent' | 'picking' | 'picked' | 'ready';

/** Where `seat` is in picking its squad, as the other player sees it. */
export function sideState(room: Room, seat: Seat): SideState {
  if (seat === 'guest' && room.guestUid === null) return 'absent';
  if (!parseSquad(room.teams[seat])) return 'picking';
  return room.ready[seat] ? 'ready' : 'picked';
}

/** Both sides have a full squad and are ready: the match can start. */
export const bothReady = (room: Room): boolean => sideState(room, 'host') === 'ready' && sideState(room, 'guest') === 'ready';

/** The room with the match started, if both are ready in team select; null otherwise. */
export function started(room: Room): Room | null {
  if (room.status !== 'teamSelect' || !bothReady(room)) return null;
  return { ...room, status: 'playing', turn: room.first, version: room.version + 1 };
}

/**
 * The room after `seat` shares `squad`, or null to clear it while editing. Ready is cleared either way. Null if the
 * room is not in team select or the squad is not a full one.
 */
export function withSquad(room: Room, seat: Seat, squad: Squad | null): Room | null {
  if (room.status !== 'teamSelect') return null;
  const shared = squad === null ? null : parseSquad(squad);
  if (squad !== null && !shared) return null;
  return {
    ...room,
    teams: { ...room.teams, [seat]: shared },
    ready: { ...room.ready, [seat]: false },
    version: room.version + 1,
  };
}

/**
 * The room after `seat` marks itself ready or not. Going ready needs a full squad shared, and starts the match if
 * the other side is ready already. Null if nothing would change or the move is not allowed.
 */
export function withReady(room: Room, seat: Seat, ready: boolean): Room | null {
  if (room.status !== 'teamSelect' || room.ready[seat] === ready) return null;
  if (ready && sideState(room, seat) !== 'picked') return null;
  const next: Room = { ...room, ready: { ...room.ready, [seat]: ready }, version: room.version + 1 };
  if (!ready || sideState(next, otherSeat(seat)) !== 'ready') return next;
  // One write: the second ready and the start together, so the match cannot be left unstarted between them.
  return { ...next, status: 'playing', turn: next.first };
}

/** The room after `seat`'s heartbeat at `now`. */
export function withHeartbeat(room: Room, seat: Seat, now: number): Room | null {
  if (room.status === 'abandoned') return null;
  return { ...room, lastSeen: { ...room.lastSeen, [seat]: now }, version: room.version + 1 };
}
