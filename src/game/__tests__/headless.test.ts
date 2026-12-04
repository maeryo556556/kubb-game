// Whole matches between two CPUs on the real cannon-es physics, driven through `Match` the way the
// UI drives it. Ported from the headless runs done by hand for PRs #21, #22 and #38.
import { afterEach, describe, expect, jest, test } from '@jest/globals';

import { Match } from '../Match';
import { OUT_MARGIN, inTargetHalf, other, standingIn } from '../rules';
import { playCpuMatch } from './headless';

const SEEDS = [1, 2, 3, 4, 5, 6];

/**
 * cannon-es's `World.step` stops catching up on substeps once a frame has taken longer than one
 * substep by `performance.now()`, so the physics depends on how fast the machine is. A frozen clock
 * is a device fast enough to never drop one: the same seed then plays the same match on any machine.
 */
function fastDevice(): void {
  jest.spyOn(performance, 'now').mockReturnValue(0);
}

/** A device that manages one physics substep per frame: the physics runs at a quarter speed. */
function slowDevice(): void {
  let t = 0;
  jest.spyOn(performance, 'now').mockImplementation(() => (t += 10));
}

afterEach(() => {
  jest.restoreAllMocks();
});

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

function playChecked(seed: number): { match: Match; problems: string[] } {
  const problems: string[] = [];
  const { match } = playCpuMatch(seed, (m, thrown) => {
    const v = violation(m, thrown);
    if (v) problems.push(`turn ${m.rules.turnNumber}: ${v}`);
  });
  return { match, problems };
}

describe.each(SEEDS)('CPU vs CPU, seed %i', (seed) => {
  test('ends in a legal king win, with the rules holding after every throw', () => {
    fastDevice();
    const { match, problems } = playChecked(seed);
    expect(problems).toEqual([]);
    expect(match.phase).toBe('over');
    expect(match.rules.winner?.by).toBe('king');
    expect(match.hit).toEqual({ kind: 'king', legal: true });
    // The winner cleared the loser's half before felling the king.
    expect(standingIn(match.rules, other(match.rules.winner!.team))).toEqual([]);
    expect(match.rules.turnNumber).toBeGreaterThan(1);
  }, 60_000);
});

// Known bug, not fixed here. KubbWorld.step counts SETTLE_HOLD in frame time, but on a slow device the
// physics runs slower than the frames, so the baton "comes to rest" while a kubb it hit is still falling
// (tilted, but not yet past KNOCKED_UP_Y). The turn is judged with that kubb standing; it finishes falling
// afterwards and, lying before every later throw, can never be counted again. This test asserts the
// correct behaviour and is expected to fail until the bug is fixed: then turn `test.failing` into `test`.
test.failing('on a slow device, a kubb still falling when the baton settles is counted as standing (seed 3)', () => {
  slowDevice();
  expect(playChecked(3).problems).toEqual([]);
}, 120_000);
