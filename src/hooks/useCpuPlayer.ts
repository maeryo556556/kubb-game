import { useEffect, useState, useSyncExternalStore } from 'react';

import { hitEffectMs } from '../components/HitEffect';
import { Preview } from '../game/court';
import { CPU_SPREAD, CpuDifficulty, planPenaltyPlacement, planThrow } from '../game/cpu';
import { playToRest, skipThrow } from '../game/fastForward';
import { Match } from '../game/Match';
import { Hit, Team } from '../game/rules';
import { CpuTurnSummary, SkipSnapshot, cpuTurnSummary } from '../game/skipSummary';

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
 * While `skip` (issues #330, #371), the rest of its turn is skipped outright, not fast-forwarded: the whole
 * remainder — every throw, settle and hand-over — is played through in one go, synchronously, so no
 * intermediate throw, banner or camera move is ever shown. The same throws with the same aims, judged the
 * same way; only the result is seen.
 */
export function useCpuPlayer(
  match: Match,
  cpu: Team | null,
  skip = false,
  difficulty: CpuDifficulty = 'normal',
  onSkipped?: (summary: CpuTurnSummary) => void,
  /** The match as the computer's turn began, so the summary covers the whole turn, watched part included. */
  skipFrom?: () => SkipSnapshot | null,
): Preview | null {
  const version = useSyncExternalStore(match.subscribe, () => match.version);
  const [preview, setPreview] = useState<Preview | null>(null);
  const cpuActs = cpu !== null && (match.phase === 'placing' ? match.placer : match.rules.turn) === cpu;

  useEffect(() => {
    if (!cpuActs || cpu === null) return;
    if (skip) {
      // Nothing to skip once the match is over, and no summary for it: the turn the match ended on
      // is still the computer's, so without this the summary would come back as it is tapped away.
      if (match.phase === 'over') return;
      // Summed up from before and after, and told once the turn is over: the player did not watch
      // it, so what happened is shown as a summary instead of passing unseen.
      const before = skipFrom?.() ?? { rules: match.rules, stats: match.stats, phase: match.phase };
      skipRestOfTurn(match, cpu, difficulty);
      onSkipped?.(cpuTurnSummary(before, { rules: match.rules, stats: match.stats, phase: match.phase }, cpu));
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, act: () => void) => void timers.push(setTimeout(act, ms));
    switch (match.phase) {
      case 'aiming':
        after(CPU_MS.think, () => {
          const { aim, preview } = planThrow(match, CPU_SPREAD[difficulty]);
          match.world.standAt(aim.x);
          setPreview(preview);
          after(CPU_MS.showAim, () => match.throw(aim));
        });
        break;
      case 'flying':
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
  }, [match, cpu, cpuActs, version, skip, difficulty, onSkipped, skipFrom]);

  return preview;
}

/**
 * Skips the rest of the computer's turn in one synchronous pass (issue #371): throws what remains, settles
 * each throw, places any penalty kubb that is the computer's to place, and hands the turn over, until the
 * acting side is no longer the computer or the match is over. A penalty kubb left for the player to place
 * stops the skip there, as it should. The guard is far more steps than a turn can hold.
 */
function skipRestOfTurn(match: Match, cpu: Team, difficulty: CpuDifficulty): void {
  for (let guard = 0; guard < 200; guard++) {
    const acting = match.phase === 'placing' ? match.placer : match.rules.turn;
    if (acting !== cpu || match.phase === 'over') return;
    switch (match.phase) {
      case 'aiming': {
        const { aim } = planThrow(match, CPU_SPREAD[difficulty]);
        match.world.standAt(aim.x);
        skipThrow(match, aim);
        break;
      }
      case 'flying':
        playToRest(match);
        break;
      case 'placing':
        match.place(planPenaltyPlacement(match.king));
        break;
      case 'settled':
        match.nextThrow();
        break;
      case 'turnOver':
        match.nextTurn();
        break;
    }
  }
}
