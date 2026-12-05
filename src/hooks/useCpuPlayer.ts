import { useEffect, useState, useSyncExternalStore } from 'react';

import { Aim } from '../game/court';
import { planPlacement, planThrow } from '../game/cpu';
import { Match } from '../game/Match';
import { Team } from '../game/rules';

/** Pauses, so a person can follow what the computer does. */
const THINK_MS = 700;
const SHOW_AIM_MS = 900;
const NEXT_THROW_MS = 1200;
const HAND_OVER_MS = 1600;

/**
 * Plays `cpu`'s turns on `match`: aims and throws each inkast kubb and baton, places a kubb that went
 * out twice, picks up the baton after each throw, and hands the turn back. Returns the aim the computer is about to throw, for the
 * preview, or null. Pass null as `cpu` for a game between two people.
 */
export function useCpuPlayer(match: Match, cpu: Team | null): Aim | null {
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const [aim, setAim] = useState<Aim | null>(null);
  const cpuTurn = cpu !== null && match.rules.turn === cpu;

  useEffect(() => {
    if (!cpuTurn) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, act: () => void) => void timers.push(setTimeout(act, ms));
    switch (match.phase) {
      case 'aiming':
        after(THINK_MS, () => {
          const next = planThrow(match);
          match.world.standAt(next.x);
          setAim(next);
          after(SHOW_AIM_MS, () => match.throw(next));
        });
        break;
      case 'placing':
        after(THINK_MS, () => match.place(planPlacement()));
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
      setAim(null);
    };
  }, [match, cpuTurn, version]);

  return aim;
}
