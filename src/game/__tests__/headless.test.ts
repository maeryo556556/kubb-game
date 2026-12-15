// Whole matches between two CPUs on the real cannon-es physics, driven through `Match` the way the
// UI drives it. Ported from the headless runs done by hand for PRs #21, #22 and #38.
import { describe, expect, test } from '@jest/globals';

import { Match } from '../Match';
import { OUT_MARGIN, Team, inTargetHalf, other, standingIn } from '../rules';
import { playCpuMatch } from './headless';

// Matches that end with the king felled. Seed 3 did until issue #331 stood inkast kubbs where they fall: its match now
// runs to the turn limit, a legal end of its own, so seed 7 stands in for it.
const SEEDS = [1, 2, 4, 5, 6, 7];

/**
 * Frames of a device drawing only 10 a second: one frame's 20 physics substeps cover 0.044 s of its 0.1 s, so the
 * physics runs at under half speed.
 */
const SLOW_FRAME = 0.1;

/** What must hold after every throw comes to rest; returns the first thing that does not. */
function violation(match: Match, thrown: { kind: 'inkast' | 'baton'; id: string | undefined }): string | null {
  const { rules, world } = match;
  const knocked = new Set(world.knockedKubbs());
  if (Object.keys(rules.kubbs).length !== 10) return 'kubbs lost or added';
  for (const team of [0, 1] as const) {
    for (const id of standingIn(rules, team)) {
      if (knocked.has(id)) return `${id} lies on the grass but counts as standing`;
    }
  }
  if (thrown.kind === 'inkast' && thrown.id !== undefined && !rules.inkast.includes(thrown.id)) {
    // Landed (in, or placed after going out twice): it must stand inside the opponent half.
    if (!inTargetHalf(world.positionOf(thrown.id))) return `inkast ${thrown.id} stood outside the half`;
    if (knocked.has(thrown.id)) return `inkast ${thrown.id} not stood up`;
  }
  if (thrown.kind === 'baton' && !rules.winner) {
    // PR #38: a kubb pushed out of the half, even upright, must not stay in play.
    for (const id of standingIn(rules, other(rules.turn))) {
      if (!inTargetHalf(world.positionOf(id), OUT_MARGIN)) return `${id} left standing outside the half`;
    }
  }
  return null;
}

function playChecked(seed: number, frame?: number): { match: Match; problems: string[] } {
  const problems: string[] = [];
  const { match } = playCpuMatch(
    seed,
    (m, thrown) => {
      const v = violation(m, thrown);
      if (v) problems.push(`turn ${m.rules.turnNumber}: ${v}`);
    },
    undefined,
    frame,
  );
  return { match, problems };
}

describe.each(SEEDS)('CPU vs CPU, seed %i', (seed) => {
  test('ends in a legal king win, with the rules holding after every throw', () => {
    const { match, problems } = playChecked(seed);
    expect(problems).toEqual([]);
    expect(match.phase).toBe('over');
    expect(match.rules.winner?.by).toBe('king');
    expect(match.hit).toEqual({ kind: 'king', legal: true });
    // The winner cleared the loser's half before felling the king.
    expect(standingIn(match.rules, other(match.rules.winner!.team as Team))).toEqual([]);
    expect(match.rules.turnNumber).toBeGreaterThan(1);
  }, 60_000);
});

// Issue #45: on a slow device the physics runs slower than the frames. KubbWorld once timed the rest
// in frames, so the baton "came to rest" while a kubb it hit was still falling and the turn was judged
// with that kubb standing. Settling now waits, in simulated time, for every piece to stop.
test('on a slow device, a kubb still falling when the baton settles is not counted as standing (seed 3)', () => {
  expect(playChecked(3, SLOW_FRAME).problems).toEqual([]);
}, 120_000);
