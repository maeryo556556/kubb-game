import { useEffect, useState, useSyncExternalStore } from 'react';

import { hitEffectMs } from '../components/HitEffect';
import { OnlineGame } from '../online/OnlineGame';
import { HEARTBEAT_MS, Peer, SeenTrack, peerOf, startTrack, trackSeen } from '../online/presence';
import { rematched } from '../online/rematch';
import { otherSeat } from '../online/room';
import { withHeartbeat } from '../online/teamSelect';
import { CPU_MS } from './useCpuPlayer';

const firebase = () => import('../online/firebase');

export interface OnlineView {
  /** The other player: here, gone quiet (waited for), or out of the room. */
  peer: Peer;
  /** A write of this device's did not go through: it is being tried again, or the match is put back as the room has it. */
  syncing: boolean;
  /**
   * closed: the room is gone or was closed, and the match cannot go on. lost: the room can no longer be read from here;
   * entering it again (by its code) picks the match up where the room has it.
   */
  broken: 'closed' | 'lost' | null;
}

/**
 * Keeps `game` in step with its room while the match is on screen: reads the room and its moves as they change, beats
 * this device's heartbeat, and moves on to the next turn by itself once a turn is over and its last hit has been seen,
 * on both devices alike. Pass null outside an online match.
 */
export function useOnlineMatch(game: OnlineGame | null): OnlineView {
  useSyncExternalStore(game?.subscribe ?? noSubscribe, () => game?.version ?? 0);
  const match = game?.match ?? null;
  useSyncExternalStore(match?.subscribe ?? noSubscribe, () => match?.version ?? 0);
  // Kept with the game they were read for, so a new match never starts from the last one's.
  const [seenBy, setSeen] = useState<{ game: OnlineGame; track: SeenTrack } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [lostBy, setLost] = useState<{ game: OnlineGame; why: 'closed' | 'lost' } | null>(null);
  const seen = seenBy && seenBy.game === game ? seenBy.track : null;
  const lost = lostBy !== null && lostBy.game === game ? lostBy.why : null;

  const code = game?.room.code ?? null;
  const seat = game?.seat ?? null;
  const since = game?.room.since ?? 0;
  useEffect(() => {
    if (!game || !code || !seat) return;
    let live = true;
    const stops: (() => void)[] = [];
    void firebase().then(({ watchRoom, watchMoves, changeRoom }) => {
      if (!live) return;
      const fail = () => setLost({ game, why: 'lost' });
      stops.push(
        watchRoom(
          code,
          (room) => {
            if (!room) return setLost({ game, why: 'closed' });
            game.setRoom(room);
            const at = Date.now();
            const theirs = room.lastSeen[otherSeat(seat)];
            setSeen((s) => ({ game, track: s && s.game === game ? trackSeen(s.track, theirs, at) : startTrack(theirs, at) }));
            // Both asked for a rematch but it did not start (a write lost on the way): whoever sees it starts it.
            if (rematched(room)) void changeRoom(code, rematched).catch(() => undefined);
          },
          fail,
        ),
        watchMoves(code, since, (moves) => game.setMoves(moves), fail),
      );
      const beat = () => void changeRoom(code, (r) => withHeartbeat(r, seat, Date.now())).catch(() => undefined);
      beat();
      const id = setInterval(beat, HEARTBEAT_MS);
      stops.push(() => clearInterval(id));
    });
    const tick = setInterval(() => setNow(Date.now()), HEARTBEAT_MS / 2);
    return () => {
      live = false;
      clearInterval(tick);
      stops.forEach((stop) => stop());
    };
  }, [game, code, seat, since]);

  // A turn over: both devices hand over by themselves, once the last hit's effect has played.
  const handOver = match?.phase === 'turnOver' && !game?.replaying;
  const hit = match?.hit ?? null;
  useEffect(() => {
    if (!handOver || !match) return;
    const timer = setTimeout(() => match.nextTurn(), hit ? Math.max(CPU_MS.handOver, hitEffectMs(hit)) : CPU_MS.handOver);
    return () => clearTimeout(timer);
  }, [handOver, match, hit]);

  if (!game) return { peer: 'here', syncing: false, broken: null };
  const { status } = game.room;
  return {
    peer: peerOf(status, seen, now),
    syncing: game.failed,
    broken: status === 'abandoned' ? 'closed' : lost,
  };
}

const noSubscribe = () => () => {};
