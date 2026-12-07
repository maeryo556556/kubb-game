import { useEffect, useState, useSyncExternalStore } from 'react';

import { Preview } from '../game/court';
import { planPenaltyPlacement, planThrow } from '../game/cpu';
import { Match } from '../game/Match';
import { Team } from '../game/rules';

/** Pauses, so a person can follow what the computer does. */
const THINK_MS = 700;
const SHOW_AIM_MS = 900;
const NEXT_THROW_MS = 1200;
const HAND_OVER_MS = 1600;

/**
 * Plays `cpu`'s part in `match`: on its turns, aims and throws each inkast kubb and baton, picks up the baton
 * after each throw, and hands the turn back; on the other team's turns, places their penalty kubbs in its
 * own half, as the defenders do (issue #114). A penalty kubb of its own is left to the other team to place.
 * Returns what to preview of the throw the computer is about to make, or null. Pass null as `cpu` for a game
 * between two people.
 */
export function useCpuPlayer(match: Match, cpu: Team | null): Preview | null {
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const [preview, setPreview] = useState<Preview | null>(null);
  const cpuActs = cpu !== null && (match.phase === 'placing' ? match.placer : match.rules.turn) === cpu;

  useEffect(() => {
    if (!cpuActs) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, act: () => void) => void timers.push(setTimeout(act, ms));
    switch (match.phase) {
      case 'aiming':
        after(THINK_MS, () => {
          const { aim, preview } = planThrow(match);
          match.world.standAt(aim.x);
          setPreview(preview);
          after(SHOW_AIM_MS, () => match.throw(aim));
        });
        break;
      case 'placing':
        after(THINK_MS, () => match.place(planPenaltyPlacement(match.king)));
        break;
      case 'settled':
        after(NEXT_THROW_MS, () => match.nextThrow());
        break;
      case 'turnOver':
        after(HAND_OVER_MS, () => match.nextTurn());
        break;
    }
    return () => {
      timers.forEach(clearTimeout);
      setPreview(null);
    };
  }, [match, cpuActs, version]);

  return preview;
}
