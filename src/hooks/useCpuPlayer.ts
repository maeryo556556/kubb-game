import { useEffect, useState, useSyncExternalStore } from 'react';

import { hitEffectMs } from '../components/HitEffect';
import { Preview } from '../game/court';
import { planPenaltyPlacement, planThrow } from '../game/cpu';
import { playToRest, skipThrow } from '../game/fastForward';
import { Match } from '../game/Match';
import { Hit, Team } from '../game/rules';

/**
 * Pauses, so a person can follow what the computer does, and no longer than that (issue #234), ms. Before aiming,
 * while the camera comes back behind the thrower; then with its aim on screen, long enough to see where it goes.
 */
export const CPU_MS = {
  think: 400,
  showAim: 700,
  /** After a throw comes to rest with more to throw: a miss is seen at a glance. */
  nextThrow: 600,
  /** After the last baton comes to rest, with 「CPUのターン終了」 on screen. */
  handOver: 900,
} as const;

/** How long the computer waits after a throw that achieved `hit` comes to rest: at least `least`, and a hit's whole effect. */
export function waitAfter(hit: Hit | null, least: number): number {
  return hit ? Math.max(least, hitEffectMs(hit)) : least;
}

/**
 * Plays `cpu`'s part in `match`: on its turns, aims and throws each inkast kubb and baton, picks up the baton
 * after each throw, and hands the turn back; on the other team's turns, places their penalty kubbs in its
 * own half, as the defenders do (issue #114). A penalty kubb of its own is left to the other team to place.
 * Returns what to preview of the throw the computer is about to make, or null. Pass null as `cpu` for a game
 * between two people.
 *
 * While `skip` (issue #330), its turn goes by at once: no pauses, no aim shown, and each throw played to rest in an
 * instant (`playToRest`), the same throw with the same aim, judged the same way.
 */
export function useCpuPlayer(match: Match, cpu: Team | null, skip = false): Preview | null {
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const [preview, setPreview] = useState<Preview | null>(null);
  const cpuActs = cpu !== null && (match.phase === 'placing' ? match.placer : match.rules.turn) === cpu;

  useEffect(() => {
    if (!cpuActs) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, act: () => void) => void timers.push(setTimeout(act, skip ? 0 : ms));
    switch (match.phase) {
      case 'aiming':
        after(CPU_MS.think, () => {
          const { aim, preview } = planThrow(match);
          match.world.standAt(aim.x);
          if (skip) return skipThrow(match, aim);
          setPreview(preview);
          after(CPU_MS.showAim, () => match.throw(aim));
        });
        break;
      // Skipped while a throw is in the air: it comes to rest at once.
      case 'flying':
        if (skip) after(0, () => playToRest(match));
        break;
      case 'placing':
        after(CPU_MS.think, () => match.place(planPenaltyPlacement(match.king)));
        break;
      // The next throw clears the hit, and its effect with it: a hit is left on screen until its effect is over.
      case 'settled':
        after(waitAfter(match.hit, CPU_MS.nextThrow), () => match.nextThrow());
        break;
      case 'turnOver':
        after(waitAfter(match.hit, CPU_MS.handOver), () => match.nextTurn());
        break;
    }
    return () => {
      timers.forEach(clearTimeout);
      setPreview(null);
    };
  }, [match, cpuActs, version, skip]);

  return preview;
}
