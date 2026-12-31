// Another match in the same room once one is over (issue #283, stage 4). Both have to want it: each side marks its own
// wish on the result screen, and the write that makes the second wish starts the next match's team select, in the
// same room under the same code. Pure: firebase.ts writes what these return, and firestore.rules holds the writes to
// the same rules (ownSide and rematchStart there).
//
//   finished, rematch {host, guest} … each side sets or takes back its own wish
//   both wish                       … teamSelect: the squads are kept but no one is ready, the coin is tossed again
//                                     for who throws first, the board and result go, and the next match's moves
//                                     are numbered on from `since`

import { Room, Seat, otherSeat } from './room';

/** The room with the next match's team select started; the version is left to the write that makes it. */
function restart(room: Room, random: () => number): Room {
  return {
    ...room,
    status: 'teamSelect',
    // Drawn in the write that starts the rematch, and kept in the room, so both devices toss the same coin.
    first: random() < 0.5 ? 'host' : 'guest',
    turn: null,
    board: null,
    result: null,
    ready: { host: false, guest: false },
    rematch: { host: false, guest: false },
    since: room.lastMoveSeq,
  };
}

/**
 * The room after `seat` asks for a rematch (`want`) or takes the wish back. The second wish starts the next match's
 * team select in the same write. Null if the match is not over or nothing would change.
 */
export function withRematch(
  room: Room,
  seat: Seat,
  want: boolean,
  random: () => number = Math.random,
): Room | null {
  if (room.status !== 'finished' || room.rematch[seat] === want) return null;
  const next: Room = { ...room, rematch: { ...room.rematch, [seat]: want }, version: room.version + 1 };
  return want && next.rematch[otherSeat(seat)] ? restart(next, random) : next;
}

/** The room with the rematch started, if both want one but it has not started (a write lost on the way); else null. */
export function rematched(room: Room, random: () => number = Math.random): Room | null {
  if (room.status !== 'finished' || !room.rematch.host || !room.rematch.guest) return null;
  return { ...restart(room, random), version: room.version + 1 };
}
