import { BATONS_PER_TURN, ThrowSpread, scatter } from '../court';
import { STANDARD_STATS, Stats } from '../stats';
import { aimAtKubb, planPenaltyPlacement, planThrow } from '../cpu';
import { Match } from '../Match';

/** Deterministic PRNG (mulberry32), so a failing headless match can be replayed from its seed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DT = 1 / 60;
/**
 * Longer than any throw can take to settle. KubbWorld gives up 6 s of simulated time after the throw
 * lands; a slow device that manages one 1/450 s substep per frame needs 450 frames per simulated second.
 */
const MAX_STEPS_PER_THROW = 450 * 10;

/** Steps the physics until the throw in flight comes to rest, as the UI's frame loop does. */
export function runToRest(match: Match): void {
  for (let i = 0; i < MAX_STEPS_PER_THROW; i++) {
    if (match.world.step(DT)) {
      match.settle();
      return;
    }
  }
  throw new Error('throw never came to rest');
}

export interface MatchLog {
  turns: number;
  throws: number;
  inkastRetries: number;
  notices: string[];
}

/**
 * Plays a whole match with the CPU on both sides, driving `Match` exactly as the UI does.
 * `onSettle` sees the match after every throw comes to rest, with what was thrown.
 */
export function playCpuMatch(
  seed: number,
  onSettle: (match: Match, thrown: { kind: 'inkast' | 'baton'; id: string | undefined }) => void = () => {},
  maxTurns = 80,
): { match: Match; log: MatchLog } {
  const random = seeded(seed);
  const match = new Match();
  const log: MatchLog = { turns: 1, throws: 0, inkastRetries: 0, notices: [] };
  while (match.phase !== 'over') {
    if (match.rules.turnNumber > maxTurns) throw new Error(`seed ${seed}: no winner after ${maxTurns} turns`);
    switch (match.phase) {
      case 'aiming': {
        const thrown = { kind: match.throwing, id: match.rules.inkast[0] };
        const aim = planThrow(match, undefined, random).aim;
        match.world.standAt(aim.x);
        match.throw(aim);
        log.throws += 1;
        runToRest(match);
        onSettle(match, thrown);
        if (match.inkastTry === 2 && match.phase === 'aiming') log.inkastRetries += 1;
        if (match.notice) log.notices.push(match.notice);
        break;
      }
      case 'placing':
        match.place(planPenaltyPlacement(match.king, random));
        break;
      case 'settled':
        match.nextThrow();
        break;
      case 'turnOver':
        match.nextTurn();
        log.turns += 1;
        break;
      default:
        throw new Error(`unexpected phase ${match.phase}`);
    }
  }
  return { match, log };
}

export interface HitRate {
  hits: number;
  throws: number;
  /** Hits and throws for each target kubb. */
  byKubb: Record<string, { hits: number; throws: number }>;
}

/**
 * How often an opening baton aimed exactly at one of the opponent's base kubbs (as `aimAtKubb` aims it)
 * fells that kubb once thrown by a member rated `stats` with `spread`, the spread of a standard thrower, as
 * those ratings change it. Each target gets `perKubb` throws on a fresh court.
 */
export function baseKubbHitRate(
  spread: ThrowSpread,
  perKubb: number,
  seed: number,
  stats: Stats = STANDARD_STATS,
): HitRate {
  const random = seeded(seed);
  // Its own sequence, so a lucky roll never shifts the throws that follow it.
  const luck = seeded(seed + 1);
  const rate: HitRate = { hits: 0, throws: 0, byKubb: {} };
  for (const id of BASE_TARGETS) {
    const mine = { hits: 0, throws: 0 };
    for (let i = 0; i < perKubb; i++) {
      // Never slips (issue #195): this measures the aimed throw.
      const match = new Match(luck, () => 1);
      match.setTeams(everyone(stats));
      const meant = aimAtKubb(match, id);
      const aim = scatter(meant, match.throwSpread(meant, spread), random);
      match.world.standAt(aim.x);
      match.throw(aim);
      runToRest(match);
      mine.throws += 1;
      if (match.world.knockedKubbs().includes(id)) mine.hits += 1;
    }
    rate.byKubb[id] = mine;
    rate.hits += mine.hits;
    rate.throws += mine.throws;
  }
  return rate;
}

const BASE_TARGETS = ['b0', 'b1', 'b2', 'b3', 'b4'];

/** Both teams made up of members rated `stats`. */
export function everyone(stats: Stats): Record<0 | 1, readonly Stats[]> {
  const squad = Array.from({ length: BATONS_PER_TURN }, () => stats);
  return { 0: squad, 1: squad };
}
